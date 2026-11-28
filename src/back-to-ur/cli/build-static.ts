// bin/ur build-static --out DIR (docs/static/README.md §1, §4): the game as a static site, with
// the engine running in the page. Exit 0 ok; 1 usage; 2 content errors.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { checkContent, formatProblem, summaryLine } from "../content/check.ts";
import { DEFAULT_CONTENT_DIR, loadContent } from "../content/loader.ts";
import { startStaticServer } from "../server/static.ts";
import { WEB_DIR } from "./build-web.ts";
import { flag, UsageError, type Args, type Io } from "./main.ts";

export const STATIC_ENTRY = join(WEB_DIR, "src", "static-main.ts");
/** The folders of web/ the page loads, copied as they are. */
const ASSETS = ["styles", "fonts", "artifacts"];

function sizeOf(dir: string): { files: number; bytes: number } {
  let files = 0, bytes = 0;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    const s = statSync(p);
    if (s.isDirectory()) { const r = sizeOf(p); files += r.files; bytes += r.bytes; } else { files++; bytes += s.size; }
  }
  return { files, bytes };
}

export async function buildStatic(out: string, contentDir: string): Promise<void> {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, "dist"), { recursive: true });
  const { build } = await import("esbuild");
  await build({ entryPoints: [STATIC_ENTRY], bundle: true, format: "esm", target: "es2022", outfile: join(out, "dist", "static.js"), minify: true, legalComments: "none", logLevel: "warning" });
  const { content } = loadContent(contentDir);
  writeFileSync(join(out, "content-set.json"), JSON.stringify(content));
  const html = readFileSync(join(WEB_DIR, "index.html"), "utf8");
  if (!html.includes('src="dist/main.js"')) throw new Error("web/index.html does not load dist/main.js");
  writeFileSync(join(out, "index.html"), html.replace('src="dist/main.js"', 'src="dist/static.js"'));
  for (const a of ASSETS) cpSync(join(WEB_DIR, a), join(out, a), { recursive: true });
  writeFileSync(join(out, ".nojekyll"), "");
}

export async function buildStaticCommand(args: Args, io: Io): Promise<number> {
  const outArg = flag(args, "out");
  if (!outArg) throw new UsageError("--out DIR is required");
  const out = resolve(outArg);
  const contentDir = flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR;
  const report = checkContent(contentDir);
  if (report.errors.length) {
    for (const p of report.errors) io.err(formatProblem(p));
    io.err(summaryLine(report));
    io.err("build-static: refusing to build on content errors");
    return 2;
  }
  await buildStatic(out, contentDir);
  const { files, bytes } = sizeOf(out);
  io.out(`build-static: ${files} files, ${(bytes / 1e6).toFixed(1)} MB in ${out}`);
  return 0;
}

/** bin/ur serve-static DIR (docs/static §4): serve the static build's files, until interrupted. */
export async function serveStaticCommand(args: Args, io: Io): Promise<number> {
  const dirArg = args.positional[0];
  if (!dirArg) throw new UsageError("DIR is required (usage: bin/ur serve-static DIR [--host 127.0.0.1] [--port 8741])");
  const dir = resolve(dirArg);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new UsageError(`no directory ${dir}`);
  const portText = flag(args, "port") ?? "8741";
  const port = Number(portText);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new UsageError(`bad --port ${portText}`);
  const srv = await startStaticServer({ dir, host: flag(args, "host") ?? "127.0.0.1", port });
  io.out(`serving ${dir}`);
  io.out(`listening on ${srv.url}/`);
  return await new Promise<number>((done) => {
    const stop = () => void srv.close().then(() => done(0));
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
}
