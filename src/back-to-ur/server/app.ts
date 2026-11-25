// The HTTP server (docs/engine/README.md §17.1, §21): Node's http module, JSON API, static files
// from web/, per-game action queue, saves on disk, error model and logging.

import { originalsAfterEnding } from "../content/artifact-index.ts";
import { randomBytes, randomInt } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildBundle } from "../content/bundle.ts";
import { loadContent, DEFAULT_CONTENT_DIR } from "../content/loader.ts";
import { ActionRejected, ENGINE_VERSION, apply, buildIndex, viewOf, type ContentIndex } from "../engine/index.ts";
import type { GameEvent } from "../engine/types/events.ts";
import { createLogger, type Logger } from "./logs.ts";
import { GameStore, SaveError } from "./saves.ts";
import { FilmError, FilmStore, MAX_FILM_BODY } from "./film.ts";

const here = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_WEB_DIR = resolve(here, "..", "web");
export const MAX_BODY = 64 * 1024;

class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details?: unknown) {
    super(message);
  }
}

/** HTTP status of an action rejection (§21.2). */
export function rejectionStatus(code: string): number {
  return code === "bad_params" || code === "unknown_action" ? 400 : 409;
}

export interface ServerOptions {
  host?: string;
  port?: number;
  contentDir?: string;
  dataDir: string;
  webDir?: string;
  logToStderr?: boolean;
  /** the session trace (§21.5); on unless false (`serve --no-trace`) */
  trace?: boolean;
  /** the session film (§21.7); on unless false (`serve --no-film`) */
  film?: boolean;
  /** bytes of film kept per game before walking frames are thinned (§21.7) */
  filmCap?: number;
}

export interface RunningServer {
  server: Server;
  url: string;
  store: GameStore;
  logger: Logger;
  close(): Promise<void>;
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf",
  ".otf": "font/otf", ".ico": "image/x-icon", ".map": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8",
};

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "content-length": Buffer.byteLength(text), ...headers });
  res.end(text);
}

function sendError(res: ServerResponse, e: HttpError) {
  const error: Record<string, unknown> = { code: e.code, message: e.message };
  if (e.details !== undefined) error.details = e.details;
  send(res, e.status, { error });
}

async function readBody(req: IncomingMessage, max = MAX_BODY): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  let tooLarge = false;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > max) tooLarge = true;
    else chunks.push(chunk as Buffer);
  }
  if (tooLarge) throw new HttpError(413, "body_too_large", `request bodies are limited to ${max} bytes`);
  const text = Buffer.concat(chunks).toString("utf8");
  if (text.trim() === "") return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "bad_json", "the request body is not valid JSON");
  }
}

/** At most this many records in one trace batch (§17.1). */
export const MAX_TRACE_RECORDS = 500;

export function createApp(opts: { idx: ContentIndex; dataDir: string; webDir: string; logger: Logger; trace?: boolean; film?: boolean; filmCap?: number }) {
  const { idx, logger, webDir } = opts;
  const tracing = opts.trace !== false;
  const filming = opts.film !== false;
  const films = new FilmStore(join(opts.dataDir, "film"), opts.filmCap);
  const traceDir = join(opts.dataDir, "traces");
  const store = new GameStore(idx, opts.dataDir, (id, seq) => logger.log({ event: "loaded", game_id: id, seq }));
  const bundle = { ...buildBundle(idx.set), engine_version: ENGINE_VERSION, content_digest: idx.set.digest };
  const bundleText = JSON.stringify(bundle);
  const etag = `"${idx.set.digest}"`;

  const game = (id: string) => {
    try {
      return store.get(id);
    } catch (e) {
      if (e instanceof SaveError) throw new HttpError(e.code === "game_not_found" ? 404 : 409, e.code, e.message);
      throw e;
    }
  };

  const reply = (id: string, seq: number, view: unknown, events?: GameEvent[]) =>
    events === undefined ? { game_id: id, seq, view } : { game_id: id, seq, view, events };

  async function api(req: IncomingMessage, res: ServerResponse, path: string): Promise<void> {
    const method = req.method ?? "GET";
    if (method === "GET" && path === "/api/health") return send(res, 200, { ok: true, engine_version: ENGINE_VERSION, content_digest: idx.set.digest, trace: tracing, film: filming, data_dir: resolve(opts.dataDir) });
    if (method === "GET" && path === "/api/content") {
      if (req.headers["if-none-match"] === etag) {
        res.writeHead(304, { etag });
        res.end();
        return;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8", etag, "content-length": Buffer.byteLength(bundleText) });
      res.end(bundleText);
      return;
    }
    if (method === "GET" && path === "/api/games") return send(res, 200, store.list());
    if (method === "POST" && path === "/api/games") {
      const body = (await readBody(req)) as { seed?: unknown; name?: unknown };
      if (typeof body !== "object" || body === null || Array.isArray(body)) throw new HttpError(400, "bad_params", "body must be an object");
      let seed: number;
      if (body.seed === undefined || body.seed === null) seed = randomInt(0, 2 ** 32);
      else if (typeof body.seed === "number" && Number.isSafeInteger(body.seed) && body.seed >= 0 && body.seed < 2 ** 32) seed = body.seed;
      else throw new HttpError(400, "bad_params", "seed must be an integer 0 ≤ seed < 2^32");
      if (body.name !== undefined && typeof body.name !== "string") throw new HttpError(400, "bad_params", "name must be a string");
      const id = randomBytes(8).toString("hex");
      try {
        const { game: g, events } = store.create(id, seed, body.name as string | undefined);
        logger.log({ event: "saved", game_id: id, seq: 0 });
        return send(res, 201, reply(id, 0, viewOf(idx, g.state, { verbs: true }), events));
      } catch (e) {
        if (e instanceof ActionRejected) throw new HttpError(400, e.code, e.message);
        throw e;
      }
    }
    const tm = /^\/api\/games\/([^/]+)\/trace$/.exec(path);
    if (tm && method === "POST") {
      // §21.5: the client's session trace, appended line by line; never touches the game
      const body = (await readBody(req)) as { session?: unknown; records?: unknown };
      const id = tm[1];
      if (!/^[0-9a-f]{16}$/.test(id) || !store.exists(id)) throw new HttpError(404, "game_not_found", `no game ${id}`);
      if (typeof body !== "object" || body === null || !Array.isArray(body.records) || typeof body.session !== "string") throw new HttpError(400, "bad_params", "a trace batch is {session, records: [...]}");
      if (body.records.length > MAX_TRACE_RECORDS) throw new HttpError(400, "bad_params", `at most ${MAX_TRACE_RECORDS} records a batch`);
      if (body.records.some((r) => typeof r !== "object" || r === null || Array.isArray(r))) throw new HttpError(400, "bad_params", "each record is an object");
      if (tracing && body.records.length) {
        const recv = new Date().toISOString();
        const session = body.session.slice(0, 64);
        const text = (body.records as Record<string, unknown>[]).map((r) => JSON.stringify({ ...r, session, recv }) + "\n").join("");
        try {
          mkdirSync(traceDir, { recursive: true });
          appendFileSync(join(traceDir, `${id}.jsonl`), text);
        } catch {
          /* a trace never breaks the game */
        }
      }
      res.writeHead(204);
      res.end();
      return;
    }
    const fm = /^\/api\/games\/([^/]+)\/film$/.exec(path);
    if (fm && method === "POST") {
      // §21.7: the client's session film, frames and raw input; never touches the game
      const body = await readBody(req, MAX_FILM_BODY);
      const id = fm[1];
      if (!/^[0-9a-f]{16}$/.test(id) || !store.exists(id)) throw new HttpError(404, "game_not_found", `no game ${id}`);
      let batch;
      try {
        batch = FilmStore.check(body);
      } catch (e) {
        if (e instanceof FilmError) throw new HttpError(400, "bad_params", e.message);
        throw e;
      }
      if (filming) {
        try {
          films.write(id, batch);
        } catch {
          /* a film never breaks the game */
        }
      }
      res.writeHead(204);
      res.end();
      return;
    }
    const om = /^\/api\/games\/([^/]+)\/originals$/.exec(path);
    if (om && method === "GET") {
      // §17.1, §3.22: the spoiler originals, only after the game's ending
      return store.serialize(om[1], () => send(res, 200, originalsAfterEnding(idx.set, bundle, game(om[1]).state.phase === "ended")));
    }
    const m = /^\/api\/games\/([^/]+)(\/actions)?$/.exec(path);
    if (m) {
      const id = m[1];
      if (method === "GET" && !m[2]) {
        return store.serialize(id, () => {
          const g = game(id);
          send(res, 200, reply(id, g.state.seq, viewOf(idx, g.state, { verbs: true })));
        });
      }
      if (method === "POST" && m[2]) {
        const body = await readBody(req);
        return store.serialize(id, () => {
          const g = game(id);
          if (typeof body !== "object" || body === null || Array.isArray(body)) throw new HttpError(400, "bad_params", "body must be an object");
          const { type, params, expect_seq } = body as { type?: unknown; params?: unknown; expect_seq?: unknown };
          const extra = Object.keys(body).filter((k) => !["type", "params", "expect_seq"].includes(k));
          if (extra.length) throw new HttpError(400, "bad_params", `unknown field ${extra[0]}`);
          if (expect_seq !== undefined && expect_seq !== null && expect_seq !== g.state.seq) {
            throw new HttpError(409, "stale", `expected seq ${String(expect_seq)}, the game is at ${g.state.seq}`);
          }
          const action = { type: type as string, params: (params ?? {}) as Record<string, unknown> };
          let result;
          try {
            result = apply(idx, g.state, action);
          } catch (e) {
            if (e instanceof ActionRejected) {
              logger.log({ event: "rejected", game_id: id, seq: g.state.seq, action_type: String(type), status: e.code, params: params ?? {}, message: e.message });
              throw new HttpError(rejectionStatus(e.code), e.code, e.message);
            }
            throw e;
          }
          const next = { ...g, actions: [...g.actions, action], state: result.state };
          store.save(next);
          logger.log({ event: "action", game_id: id, seq: next.state.seq, action_type: action.type });
          logger.log({ event: "saved", game_id: id, seq: next.state.seq });
          send(res, 200, reply(id, next.state.seq, viewOf(idx, next.state, { verbs: true }), result.events));
        });
      }
    }
    throw new HttpError(404, "not_found", `no route ${method} ${path}`);
  }

  function serveStatic(req: IncomingMessage, res: ServerResponse, path: string) {
    if (req.method !== "GET" && req.method !== "HEAD") throw new HttpError(404, "not_found", "not found");
    let decoded: string;
    try {
      decoded = decodeURIComponent(path);
    } catch {
      throw new HttpError(404, "not_found", "not found");
    }
    const rel = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
    const root = resolve(webDir);
    const file = resolve(root, rel);
    if (decoded.includes("\0") || !(file === root || file.startsWith(root + sep)) || !existsSync(file) || !statSync(file).isFile()) {
      throw new HttpError(404, "not_found", "not found");
    }
    const data = readFileSync(file);
    res.writeHead(200, { "content-type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream", "content-length": data.length });
    res.end(req.method === "HEAD" ? undefined : data);
  }

  async function handler(req: IncomingMessage, res: ServerResponse) {
    const start = performance.now();
    const rawPath = (req.url ?? "/").split("?")[0];
    try {
      if (rawPath === "/api" || rawPath.startsWith("/api/")) await api(req, res, rawPath);
      else serveStatic(req, res, rawPath);
    } catch (e) {
      if (e instanceof HttpError) sendError(res, e);
      else {
        logger.log({ level: "error", event: "error", path: rawPath, message: e instanceof Error ? e.message : String(e) });
        if (!res.headersSent) sendError(res, new HttpError(500, "internal", "internal error"));
        else res.end();
      }
    } finally {
      logger.log({ event: "request", method: req.method, path: rawPath, status: res.statusCode, ms: Math.round(performance.now() - start) });
    }
  }

  return { handler, store };
}

/** Load content (throws with the problems if it does not load cleanly), then listen. */
export async function startServer(opts: ServerOptions): Promise<RunningServer> {
  const { content, problems } = loadContent(opts.contentDir ?? DEFAULT_CONTENT_DIR);
  if (problems.length) throw new Error(`content has ${problems.length} problems; run bin/ur check-content`);
  const idx = buildIndex(content);
  const logger = createLogger({ dataDir: opts.dataDir, stderr: opts.logToStderr ?? true });
  const { handler, store } = createApp({ idx, dataDir: opts.dataDir, webDir: opts.webDir ?? DEFAULT_WEB_DIR, logger, trace: opts.trace, film: opts.film, filmCap: opts.filmCap });
  const server = createServer((req, res) => void handler(req, res));
  await new Promise<void>((ok, fail) => {
    server.once("error", fail);
    server.listen(opts.port ?? 8740, opts.host ?? "127.0.0.1", () => {
      server.off("error", fail);
      ok();
    });
  });
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : opts.port ?? 8740;
  const host = opts.host ?? "127.0.0.1";
  const url = `http://${host.includes(":") ? `[${host}]` : host}:${port}`;
  return {
    server, url, store, logger,
    close: () => new Promise<void>((ok) => {
      server.closeAllConnections?.();
      server.close(() => ok());
    }),
  };
}
