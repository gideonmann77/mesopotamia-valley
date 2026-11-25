import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { run, defaultDataDir } from "../../../src/back-to-ur/cli/main.ts";
import { FIXTURE_DIR, brokenFixture } from "../helpers.ts";

const ROOT = join(import.meta.dirname, "../../..");

async function cli(...argv: string[]) {
  let out = "";
  let err = "";
  const code = await run(argv, { out: (s) => (out += s + "\n"), err: (s) => (err += s + "\n"), env: {} });
  return { code, out, err };
}

const children: ChildProcess[] = [];
afterAll(() => {
  for (const c of children) c.kill("SIGTERM");
});

/** Start `bin/ur serve` as a real process and wait for its listening line. */
function serve(args: string[]): Promise<{ child: ChildProcess; url: string | null; code: number | null; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(join(ROOT, "bin/ur"), ["serve", ...args], { cwd: ROOT, env: { ...process.env, UR_DATA_DIR: "" } });
    children.push(child);
    let output = "";
    const onData = (d: Buffer) => {
      output += d.toString();
      const m = /^listening on (http:\/\/\S+)/m.exec(output);
      if (m) resolve({ child, url: m[1], code: null, output });
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", (code) => resolve({ child, url: null, code, output }));
  });
}

describe("cli: bin/ur (§2)", () => {
  it("--help lists the subcommands", async () => {
    const r = await cli("--help");
    expect(r.code).toBe(0);
    for (const s of ["serve", "simulate", "screenshots", "check-content", "play", "replay"]) expect(r.out).toContain(s);
  });

  it("serve --help prints its usage and exits 0 without starting a server (#60)", async () => {
    const r = await cli("serve", "--help", "--port", "8879");
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/serve .*--port/);
    expect(r.out).not.toMatch(/listening on/);
  });

  it("an unknown subcommand is an error", async () => {
    expect((await cli("dance")).code).not.toBe(0);
  });

  it("check-content passes the fixture world and prints the summary line", async () => {
    const r = await cli("check-content", "--content-dir", FIXTURE_DIR);
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^WARN lessons\.json - trigger: triggers without a lesson/m);
    expect(r.out).toMatch(/checked 23 files, \d+ entities: 0 errors, 1 warnings\n$/);
  });

  it("check-content exits 1 on errors and prints each problem line", async () => {
    const dir = brokenFixture("districts.json", (d) => { d[0].map[3] = d[0].map[3] + "."; });
    const r = await cli("check-content", "--content-dir", dir);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/^ERROR districts\.json district\.karum map: row 3 has width 17, not 16$/m);
  });

  it("texts lists every player-visible string with its source id (§3.19)", async () => {
    const r = await cli("texts");
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^job\.errand_weigh_silver#claim_text\tscene\t/m);
    expect(r.out).toMatch(/^engine\/systems\/talk\.ts:\d+\tengine\tPeace be upon you\.$/m);
    expect(r.out).toMatch(/^\d+ texts \(\d+ content, \d+ engine\): 0 findings\n$/m);
  });

  it("texts --check prints only findings and exits 1 when a text reads as a designer's note", async () => {
    const dir = brokenFixture("events.json", (d) => { d[0].text = "The player loses a sheep."; });
    const r = await cli("texts", "--check", "--content-dir", dir);
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/^speaks of the player\t[a-z0-9_.]+#text\t"player"\tThe player loses a sheep\.$/m);
    const j = JSON.parse((await cli("texts", "--json")).out);
    expect(Object.keys(j)).toEqual(["texts", "findings"]);
    expect(j.findings).toEqual([]);
  });

  it("check-content --json prints the §3.18 shape", async () => {
    const r = await cli("check-content", "--json", "--content-dir", FIXTURE_DIR);
    expect(r.code).toBe(0);
    const j = JSON.parse(r.out);
    expect(Object.keys(j)).toEqual(["files", "entities", "counts", "errors", "warnings", "checks"]);
    expect(Object.values(j.counts as Record<string, number>).reduce((a, b) => a + b, 0)).toBe(j.entities);
    expect(Object.keys(j.checks)).toEqual(["schema", "references", "unicode", "maps", "schedules", "marks", "goods", "templates", "jobs", "coverage", "townspeople", "artifacts"]);
    expect(j.warnings[0]).toMatchObject({ level: "WARN", file: "lessons.json" });
  });

  it("check-content passes the real content directory", async () => {
    const r = await cli("check-content");
    expect(r.code, r.out).toBe(0);
  });

  it("screenshots requires --out", async () => {
    const r = await cli("screenshots");
    expect(r.code).toBe(1);
    expect(r.err).toContain("--out DIR is required");
  });

  it("the data dir defaults to $UR_DATA_DIR, else /data/back-to-ur if it exists, else ./var", () => {
    expect(defaultDataDir({ UR_DATA_DIR: "/x" }, () => true)).toBe("/x");
    expect(defaultDataDir({}, () => true)).toBe("/data/back-to-ur");
    expect(defaultDataDir({}, () => false)).toMatch(/var$/);
  });

  it("serve starts, play creates a game, views it, acts, lists, audits and the save persists", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "ur-cli-"));
    const s = await serve(["--port", "0", "--data-dir", dataDir]);
    expect(s.url, s.output).not.toBeNull();
    const url = s.url!;
    const created = await cli("play", "--url", url, "new", "--seed", "5");
    expect(created.code, created.err).toBe(0);
    const id = /game ([0-9a-f]{16})/.exec(created.out)![1];
    expect(created.out).toContain("1/VIII/Si 10, dawn");
    const view = await cli("play", "--url", url, "view", id);
    expect(view.out).toContain("Nūr-Sîn");
    expect(view.out).toContain("place.toll_station");
    const raw = JSON.parse((await cli("play", "--url", url, "view", id, "--raw")).out);
    expect(raw.seq).toBe(0);
    const act = await cli("play", "--url", url, "act", id, '{"type":"wait","params":{"watches":1}}');
    expect(act.code, act.err).toBe(0);
    expect(act.out).toMatch(/time_passed/);
    const rejected = await cli("play", "--url", url, "act", id, '{"type":"enter","params":{"place":"place.no_such_place"}}');
    expect(rejected.code).toBe(5);
    expect(rejected.out + rejected.err).toContain("not_here");
    const list = await cli("play", "--url", url, "list");
    expect(list.out).toContain(id);
    const content = await cli("play", "--url", url, "content");
    expect(content.out).toMatch(/signs\s+75/);
    const audit = await cli("play", "--url", url, "audit", id);
    expect(audit.out.trim()).toBe("audit ok");
    expect(audit.code).toBe(0);
    expect(readdirSync(join(dataDir, "saves"))).toEqual([`${id}.json`]);
    s.child.kill("SIGTERM");
    // a new server on the same data dir serves the saved game
    const s2 = await serve(["--port", "0", "--data-dir", dataDir]);
    const again = JSON.parse((await cli("play", "--url", s2.url!, "view", id, "--raw")).out);
    expect(again.seq).toBe(1);
    s2.child.kill("SIGTERM");
  }, 60000);

  it("serve exits 3 when the port is in use and 2 on content errors", async () => {
    const blocker = createServer();
    await new Promise<void>((ok) => blocker.listen(0, "127.0.0.1", () => ok()));
    const port = String((blocker.address() as { port: number }).port);
    const dataDir = mkdtempSync(join(tmpdir(), "ur-cli-"));
    const busy = await serve(["--port", port, "--data-dir", dataDir]);
    expect(busy.code).toBe(3);
    blocker.close();
    const broken = brokenFixture("signs.json", (s) => { s[0].unicode_names = ["NOT A NAME"]; });
    const bad = await serve(["--port", "0", "--data-dir", dataDir, "--content-dir", broken]);
    expect(bad.code).toBe(2);
    expect(bad.output).toMatch(/ERROR signs\.json sign\.n1 unicode_names/);
  }, 60000);

  it("serve prints its data dir, says when the trace is off, and names another instance on its port (§2)", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "ur-cli-"));
    const first = await serve(["--port", "0", "--data-dir", dataDir, "--no-trace"]);
    expect(first.url, first.output).not.toBeNull();
    expect(first.output).toContain(`data dir ${dataDir}`);
    expect(first.output).toContain("session trace off");
    const port = new URL(first.url!).port;
    const second = await serve(["--port", port, "--data-dir", mkdtempSync(join(tmpdir(), "ur-cli-"))]);
    expect(second.code).toBe(3);
    expect(second.output).toContain(`another bin/ur serve is already listening on http://127.0.0.1:${port} (data dir ${dataDir})`);
    expect(second.output).toContain(`lsof -nP -iTCP:${port} -sTCP:LISTEN`);
    first.child.kill("SIGTERM");
    const blocker = createServer();
    await new Promise<void>((ok) => blocker.listen(0, "127.0.0.1", () => ok()));
    const bport = String((blocker.address() as { port: number }).port);
    const third = await serve(["--port", bport, "--data-dir", dataDir]);
    expect(third.code).toBe(3);
    expect(third.output).toContain(`port ${bport} on 127.0.0.1 is in use by another program`);
    blocker.close();
  }, 60000);

  it("play exits 5 with the body when the API answers an error", async () => {
    const r = await cli("play", "--url", "http://127.0.0.1:9", "list");
    expect(r.code).toBe(5);
  });
});
