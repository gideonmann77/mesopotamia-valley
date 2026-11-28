// Static files: the server's `GET /` and static paths (engine §17.1), and `bin/ur serve-static`
// (docs/static/README.md §4), which serves a directory and nothing else, as a static host does.

import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { extname, resolve, sep } from "node:path";

export const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf",
  ".otf": "font/otf", ".ico": "image/x-icon", ".map": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8",
};

/** Send the file at `path` under `root` (`index.html` for `/`). False when there is none to send:
 *  not GET/HEAD, a bad encoding, a path outside `root`, a directory, or a missing file. */
export function sendFile(req: IncomingMessage, res: ServerResponse, path: string, root: string): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return false;
  }
  const rel = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const base = resolve(root);
  const file = resolve(base, rel);
  if (decoded.includes("\0") || !(file === base || file.startsWith(base + sep)) || !existsSync(file) || !statSync(file).isFile()) return false;
  const data = readFileSync(file);
  res.writeHead(200, { "content-type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream", "content-length": data.length });
  res.end(req.method === "HEAD" ? undefined : data);
  return true;
}

export interface StaticServer {
  server: Server;
  url: string;
  close(): Promise<void>;
}

/** Serve the files of `dir` (no API, no listing). */
export async function startStaticServer(o: { dir: string; host?: string; port?: number }): Promise<StaticServer> {
  const host = o.host ?? "127.0.0.1";
  const server = createServer((req, res) => {
    const path = (req.url ?? "/").split("?")[0];
    if (!sendFile(req, res, path, o.dir)) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("not found");
    }
  });
  await new Promise<void>((ok, fail) => {
    server.once("error", fail);
    server.listen(o.port ?? 8741, host, () => { server.off("error", fail); ok(); });
  });
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : o.port ?? 8741;
  return {
    server,
    url: `http://${host.includes(":") ? `[${host}]` : host}:${port}`,
    close: () => new Promise<void>((ok) => { server.closeAllConnections?.(); server.close(() => ok()); }),
  };
}
