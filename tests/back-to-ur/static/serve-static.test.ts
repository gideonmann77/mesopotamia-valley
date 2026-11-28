// bin/ur serve-static (docs/static/README.md §4): the files of a directory and nothing else.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startStaticServer } from "../../../src/back-to-ur/server/static.ts";

let srv: Awaited<ReturnType<typeof startStaticServer>>;
beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), "ur-serve-static-"));
  writeFileSync(join(dir, "index.html"), "<!doctype html><title>t</title>");
  mkdirSync(join(dir, "dist"));
  writeFileSync(join(dir, "dist", "static.js"), "export {}");
  srv = await startStaticServer({ dir, host: "127.0.0.1", port: 0 });
});
afterAll(async () => { await srv.close(); });

describe("serve-static", () => {
  it("serves index.html at / and files with their types", async () => {
    const r = await fetch(srv.url + "/");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toMatch(/text\/html/);
    const js = await fetch(srv.url + "/dist/static.js");
    expect(js.headers.get("content-type")).toMatch(/javascript/);
  });
  it("has no API and no paths outside the directory", async () => {
    expect((await fetch(srv.url + "/api/health")).status).toBe(404);
    expect((await fetch(srv.url + "/%2e%2e/%2e%2e/etc/passwd")).status).toBe(404);
    expect((await fetch(srv.url + "/dist")).status).toBe(404);
  });
});

describe("serve-static command", () => {
  const io = () => { const lines: string[] = []; return { lines, io: { out: (s: string) => lines.push(s), err: (s: string) => lines.push(s), env: {} } }; };
  it("needs a directory that exists (usage, exit 1)", async () => {
    const { run } = await import("../../../src/back-to-ur/cli/main.ts");
    const a = io();
    expect(await run(["serve-static"], a.io)).toBe(1);
    expect(a.lines.join("\n")).toMatch(/serve-static: DIR is required/);
    const b = io();
    expect(await run(["serve-static", "/no/such/dir"], b.io)).toBe(1);
    expect(b.lines.join("\n")).toMatch(/no directory/);
  });
});
