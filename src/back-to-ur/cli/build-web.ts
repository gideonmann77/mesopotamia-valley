// npm run build:web (§1): bundle the client (web/src/main.ts) into web/dist/ with esbuild.
// Until the client exists (its own stage), there is nothing to bundle and this is a no-op.
// `serve` calls buildWebIfStale() before listening.

import { existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const WEB_DIR = resolve(here, "..", "web");
export const WEB_ENTRY = join(WEB_DIR, "src", "main.ts");
export const WEB_DIST = join(WEB_DIR, "dist");

function newest(dir: string): number {
  let t = 0;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    const s = statSync(p);
    t = Math.max(t, s.isDirectory() ? newest(p) : s.mtimeMs);
  }
  return t;
}

/** "built" | "fresh" (dist up to date) | "no-client" (nothing to bundle yet). */
export async function buildWebIfStale(force = false): Promise<"built" | "fresh" | "no-client"> {
  if (!existsSync(WEB_ENTRY)) return "no-client";
  const out = join(WEB_DIST, "main.js");
  if (!force && existsSync(out) && statSync(out).mtimeMs >= newest(join(WEB_DIR, "src"))) return "fresh";
  const { build } = await import("esbuild");
  await build({ entryPoints: [WEB_ENTRY], bundle: true, format: "esm", target: "es2022", outfile: out, sourcemap: true, logLevel: "warning" });
  return "built";
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildWebIfStale(true).then((r) => {
    process.stdout.write(r === "no-client" ? "build:web: no client sources yet (web/src/main.ts); nothing to bundle\n" : `build:web: ${r}\n`);
  }, (e) => {
    process.stderr.write(`build:web failed: ${e instanceof Error ? e.message : String(e)}\n`);
    process.exitCode = 1;
  });
}
