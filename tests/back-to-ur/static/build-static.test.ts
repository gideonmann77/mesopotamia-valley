// bin/ur build-static (docs/static/README.md §1, §4): the static site's layout.
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { run } from "../../../src/back-to-ur/cli/main.ts";
import { FIXTURE_DIR, brokenFixture } from "../helpers.ts";

const io = () => { const out: string[] = []; const err: string[] = []; return { out, err, io: { out: (s: string) => out.push(s), err: (s: string) => err.push(s), env: {} } }; };

describe("build-static", () => {
  let dir: string;
  let lines: string[];
  let code: number;
  beforeAll(async () => {
    dir = join(mkdtempSync(join(tmpdir(), "ur-static-")), "site");
    mkdirSync(dir);
    writeFileSync(join(dir, "stale.txt"), "left from before");
    const o = io();
    code = await run(["build-static", "--out", dir, "--content-dir", FIXTURE_DIR], o.io);
    lines = [...o.out, ...o.err];
  }, 120_000);

  it("exits 0 and prints one summary line", () => {
    expect(code).toBe(0);
    expect(lines.join("\n")).toMatch(/^build-static: \d+ files, [\d.]+ MB in .*site$/m);
  });
  it("writes the page, the bundle with the engine, the content set and the assets", () => {
    for (const p of ["index.html", "dist/static.js", "content-set.json", ".nojekyll", "styles/base.css", "fonts", "artifacts"]) expect(existsSync(join(dir, p)), p).toBe(true);
    const html = readFileSync(join(dir, "index.html"), "utf8");
    expect(html).toContain('src="dist/static.js"');
    expect(html).not.toContain("dist/main.js");
    const set = JSON.parse(readFileSync(join(dir, "content-set.json"), "utf8"));
    expect(set.digest).toMatch(/^sha256:/);
    expect(Array.isArray(set.signs)).toBe(true);
  });
  it("copies nothing else and empties the directory first", () => {
    expect(existsSync(join(dir, "playtests"))).toBe(false);
    expect(existsSync(join(dir, "shots.json"))).toBe(false);
    expect(existsSync(join(dir, "stale.txt"))).toBe(false);
    expect(readdirSync(join(dir, "dist"))).toEqual(["static.js"]);
  });
  it("uses only relative paths in the page", () => {
    const html = readFileSync(join(dir, "index.html"), "utf8");
    expect(html).not.toMatch(/(src|href)="\//);
  });
});

describe("build-static refusals", () => {
  it("needs --out", async () => {
    const o = io();
    expect(await run(["build-static"], o.io)).toBe(1);
  });
  it("refuses content with errors (exit 2)", async () => {
    const bad = brokenFixture("places.json", (d) => { d[0].name = 7; return d; });
    const o = io();
    expect(await run(["build-static", "--out", join(mkdtempSync(join(tmpdir(), "ur-static-")), "x"), "--content-dir", bad], o.io)).toBe(2);
  });
});
