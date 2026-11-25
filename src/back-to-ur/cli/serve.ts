// bin/ur serve (§2): validate content (exit 2 on errors, printing them), bundle the client if
// stale, then serve the API and web/ until interrupted. Prints `listening on http://HOST:PORT`.
// Exit 0 on clean shutdown; 2 content errors; 3 port in use.

import { resolve } from "node:path";
import { checkContent, formatProblem, summaryLine } from "../content/check.ts";
import { DEFAULT_CONTENT_DIR } from "../content/loader.ts";
import { startServer } from "../server/app.ts";
import { buildWebIfStale } from "./build-web.ts";
import { defaultDataDir, flag, UsageError, type Args, type Io } from "./main.ts";

export const SERVE_USAGE = "usage: bin/ur serve [--host 127.0.0.1] [--port 8740] [--data-dir DIR] [--content-dir DIR] [--log-level info] [--no-trace] [--no-film]";

export async function serveCommand(args: Args, io: Io): Promise<number> {
  // #60: asking for help never binds a port
  if (args.flags.help === true) { io.out(SERVE_USAGE); return 0; }
  const contentDir = flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR;
  const host = flag(args, "host") ?? "127.0.0.1";
  const portText = flag(args, "port") ?? "8740";
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new UsageError(`bad --port ${portText}`);
  const dataDir = resolve(flag(args, "data-dir") ?? defaultDataDir(io.env));
  const trace = args.flags["no-trace"] !== true;
  const film = args.flags["no-film"] !== true;
  const level = flag(args, "log-level") ?? "info";
  const report = checkContent(contentDir);
  if (report.errors.length) {
    for (const p of report.errors) io.err(formatProblem(p));
    io.err(summaryLine(report));
    io.err("serve: refusing to start on content errors");
    return 2;
  }
  try {
    await buildWebIfStale();
  } catch (e) {
    io.err(`serve: build:web failed: ${e instanceof Error ? e.message : String(e)}`);
  }
  let srv;
  try {
    srv = await startServer({ host, port, contentDir, dataDir, logToStderr: level !== "quiet", trace, film });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EADDRINUSE") {
      io.err(await portInUse(host, port));
      io.err(`serve: find it with: lsof -nP -iTCP:${port} -sTCP:LISTEN`);
      return 3;
    }
    throw e;
  }
  io.out(`data dir ${dataDir}`);
  if (!trace) io.out("session trace off");
  if (!film) io.out("session film off");
  io.out(`listening on ${srv.url}`);
  return await new Promise<number>((resolveExit) => {
    const stop = () => {
      void srv.close().then(() => resolveExit(0));
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
}

/** §2: name the other instance when it is a bin/ur serve (its health reply names its data dir). */
async function portInUse(host: string, port: number): Promise<string> {
  const url = `http://${host.includes(":") ? `[${host}]` : host}:${port}`;
  try {
    const res = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(1500) });
    const body = (await res.json()) as { ok?: boolean; data_dir?: string };
    if (body?.ok) return `serve: another bin/ur serve is already listening on ${url}${body.data_dir ? ` (data dir ${body.data_dir})` : ""}`;
  } catch {
    /* not ours */
  }
  return `serve: port ${port} on ${host} is in use by another program`;
}
