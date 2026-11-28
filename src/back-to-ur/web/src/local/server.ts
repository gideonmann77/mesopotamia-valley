// The in-page server of the static build (docs/static/README.md §2). It answers the routes of
// engine §17.1 inside the page, with the same bodies, status codes and errors (§21.2) as
// `bin/ur serve`, and keeps saves in a Storage (localStorage) in the save format of §21.1.

import { buildBundle } from "../../../content/bundle.ts";
import { originalsAfterEnding } from "../../../content/artifact-index.ts";
import { dayLabel } from "../../../engine/calendar.ts";
import { ActionRejected, ENGINE_VERSION, apply, viewOf, type ContentIndex } from "../../../engine/index.ts";
import type { GameEvent } from "../../../engine/types/events.ts";
import { SaveError, createGame, rejectionStatus, restoreSave, saveFileOf, type Game } from "../../../server/save-format.ts";

/** The localStorage key prefix of a save: `mesopotamia-valley:save:{game_id}`. */
export const SAVE_PREFIX = "mesopotamia-valley:save:";

export interface LocalReply {
  status: number;
  body?: unknown;
}

class Fault extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

const ID = /^[0-9a-f]{16}$/;

function randomU32(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function randomId(): string {
  return [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export class LocalServer {
  private games = new Map<string, Game>();
  private queues = new Map<string, Promise<unknown>>();
  private bundle: unknown;
  private warned = false;

  constructor(readonly idx: ContentIndex, private storage: Storage) {
    this.bundle = { ...buildBundle(idx.set), engine_version: ENGINE_VERSION, content_digest: idx.set.digest };
  }

  /** Answer one request. Never throws: faults become §21.2 error bodies. */
  async handle(method: string, path: string, body?: unknown): Promise<LocalReply> {
    try {
      return await this.route(method, path, body ?? {});
    } catch (e) {
      if (e instanceof Fault) return { status: e.status, body: { error: { code: e.code, message: e.message } } };
      if (e instanceof SaveError) return { status: e.code === "game_not_found" ? 404 : 409, body: { error: { code: e.code, message: e.message } } };
      console.warn("mesopotamia-valley: internal error", e);
      return { status: 500, body: { error: { code: "internal", message: "internal error" } } };
    }
  }

  private async route(method: string, path: string, body: unknown): Promise<LocalReply> {
    const idx = this.idx;
    if (method === "GET" && path === "/api/health") {
      return { status: 200, body: { ok: true, engine_version: ENGINE_VERSION, content_digest: idx.set.digest, trace: false, film: false, data_dir: null } };
    }
    if (method === "GET" && path === "/api/content") return { status: 200, body: this.bundle };
    if (method === "GET" && path === "/api/games") return { status: 200, body: this.list() };
    if (method === "POST" && path === "/api/games") return this.create(body);

    const side = /^\/api\/games\/([^/]+)\/(trace|film)$/.exec(path);
    if (side && method === "POST") {
      if (!this.exists(side[1])) throw new Fault(404, "game_not_found", `no game ${side[1]}`);
      return { status: 204 };
    }
    const om = /^\/api\/games\/([^/]+)\/originals$/.exec(path);
    if (om && method === "GET") {
      return this.serialize(om[1], () => ({ status: 200, body: originalsAfterEnding(idx.set, this.bundle as never, this.get(om[1]).state.phase === "ended") }));
    }
    const m = /^\/api\/games\/([^/]+)(\/actions)?$/.exec(path);
    if (m && method === "GET" && !m[2]) {
      return this.serialize(m[1], () => {
        const g = this.get(m[1]);
        return { status: 200, body: { game_id: g.id, seq: g.state.seq, view: viewOf(idx, g.state, { verbs: true }) } };
      });
    }
    if (m && method === "POST" && m[2]) return this.serialize(m[1], () => this.act(m[1], body));
    throw new Fault(404, "not_found", `no route ${method} ${path}`);
  }

  private create(body: unknown): LocalReply {
    if (!isObject(body)) throw new Fault(400, "bad_params", "body must be an object");
    let seed: number;
    if (body.seed === undefined || body.seed === null) seed = randomU32();
    else if (typeof body.seed === "number" && Number.isSafeInteger(body.seed) && body.seed >= 0 && body.seed < 2 ** 32) seed = body.seed;
    else throw new Fault(400, "bad_params", "seed must be an integer 0 ≤ seed < 2^32");
    if (body.name !== undefined && typeof body.name !== "string") throw new Fault(400, "bad_params", "name must be a string");
    let made: { game: Game; events: GameEvent[] };
    try {
      made = createGame(this.idx, randomId(), seed, new Date().toISOString(), body.name as string | undefined);
    } catch (e) {
      if (e instanceof ActionRejected) throw new Fault(400, e.code, e.message);
      throw e;
    }
    this.save(made.game);
    const g = made.game;
    return { status: 201, body: { game_id: g.id, seq: 0, view: viewOf(this.idx, g.state, { verbs: true }), events: made.events } };
  }

  private act(id: string, body: unknown): LocalReply {
    const g = this.get(id);
    if (!isObject(body)) throw new Fault(400, "bad_params", "body must be an object");
    const extra = Object.keys(body).filter((k) => !["type", "params", "expect_seq"].includes(k));
    if (extra.length) throw new Fault(400, "bad_params", `unknown field ${extra[0]}`);
    const { type, params, expect_seq } = body;
    if (expect_seq !== undefined && expect_seq !== null && expect_seq !== g.state.seq) {
      throw new Fault(409, "stale", `expected seq ${String(expect_seq)}, the game is at ${g.state.seq}`);
    }
    const action = { type: type as string, params: (params ?? {}) as Record<string, unknown> };
    let result;
    try {
      result = apply(this.idx, g.state, action);
    } catch (e) {
      if (e instanceof ActionRejected) throw new Fault(rejectionStatus(e.code), e.code, e.message);
      throw e;
    }
    const next: Game = { ...g, actions: [...g.actions, action], state: result.state };
    this.save(next);
    return { status: 200, body: { game_id: id, seq: next.state.seq, view: viewOf(this.idx, next.state, { verbs: true }), events: result.events } };
  }

  /** Run fn for one game after every earlier call for that game has finished (engine §21.3). */
  private serialize<T>(id: string, fn: () => T): Promise<T> {
    const prev = this.queues.get(id) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    this.queues.set(id, next.catch(() => undefined));
    return next;
  }

  private exists(id: string): boolean {
    return this.games.has(id) || (ID.test(id) && this.storage.getItem(SAVE_PREFIX + id) !== null);
  }

  private get(id: string): Game {
    const mem = this.games.get(id);
    if (mem) return mem;
    const text = ID.test(id) ? this.storage.getItem(SAVE_PREFIX + id) : null;
    if (text === null) throw new SaveError("game_not_found", `no game ${id}`);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new SaveError("save_incompatible", "the save cannot be read");
    }
    const g = restoreSave(this.idx, id, parsed);
    this.games.set(id, g);
    return g;
  }

  /** Write the save; when storage is full, without its snapshot; when still full, keep it in memory (§2). */
  private save(g: Game) {
    this.games.set(g.id, g);
    const key = SAVE_PREFIX + g.id;
    for (const snapshot of [true, false]) {
      try {
        this.storage.setItem(key, JSON.stringify({ ...saveFileOf(this.idx, g, snapshot), updated: new Date().toISOString() }));
        return;
      } catch {
        /* full: try smaller, then give up */
      }
    }
    if (!this.warned) {
      this.warned = true;
      console.warn("mesopotamia-valley: browser storage is full; this game is kept only until the page is closed");
    }
  }

  private list() {
    const out: { game_id: string; day_label: string; phase: string; updated: string }[] = [];
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i);
      if (!key?.startsWith(SAVE_PREFIX)) continue;
      const id = key.slice(SAVE_PREFIX.length);
      try {
        const s = JSON.parse(this.storage.getItem(key)!) as { created: string; updated?: string; snapshot?: { state: { t: number; phase: string } } };
        const st = this.games.get(id)?.state ?? s.snapshot?.state;
        if (!st) continue;
        out.push({ game_id: id, day_label: dayLabel(Math.floor(st.t / 36)), phase: st.phase, updated: s.updated ?? s.created });
      } catch {
        /* skip unreadable saves */
      }
    }
    return out.sort((a, b) => b.updated.localeCompare(a.updated));
  }
}

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8" };

/** The path of a request the in-page server answers (`/api` or `/api/…`), or null. */
function apiPath(input: RequestInfo | URL): string | null {
  const s = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!(s === "/api" || s.startsWith("/api/"))) return null;
  return s.split("?")[0];
}

/** Answer the page's own `/api/…` requests with `server` (docs/static §2): `fetch` is wrapped,
 *  and beacons to `/api/…` (trace, film) are dropped. Everything else goes to the host. */
export function installLocalServer(server: LocalServer, win: Window & typeof globalThis = window) {
  const hostFetch = win.fetch.bind(win);
  win.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = apiPath(input);
    if (path === null) return hostFetch(input, init);
    const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
    let body: unknown;
    if (init?.body !== undefined && init.body !== null) {
      const text = typeof init.body === "string" ? init.body : "";
      if (text.trim() !== "") {
        try {
          body = JSON.parse(text);
        } catch {
          return new Response(JSON.stringify({ error: { code: "bad_json", message: "the request body is not valid JSON" } }), { status: 400, headers: JSON_HEADERS });
        }
      }
    }
    const r = await server.handle(method, path, body);
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status, headers: JSON_HEADERS });
  };
  const nav = win.navigator;
  if (nav?.sendBeacon) {
    const hostBeacon = nav.sendBeacon.bind(nav);
    nav.sendBeacon = (url: string | URL, data?: BodyInit | null) => (apiPath(url) !== null ? true : hostBeacon(url, data));
  }
}
