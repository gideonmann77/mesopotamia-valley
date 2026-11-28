// bin/ur playtest (engine §2, client §11 Playtests): the scripts and the command's refusals.
// The browser run itself is exercised by `bin/ur playtest` in client.validation.md section C.
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { durationProblem, loadScript, PLAYTEST_DIR, playtestCommand, SERVER_STEPS, STEP_KINDS } from "../../../src/back-to-ur/cli/playtest.ts";

const io = { out: () => undefined, err: () => undefined, env: {} } as never;

describe("bin/ur playtest", () => {
  it("ships scripts covering client.validation.md C-F, each one well formed", () => {
    const files = readdirSync(PLAYTEST_DIR).filter((f) => f.endsWith(".json")).sort();
    expect(files.length).toBeGreaterThanOrEqual(7);
    for (const f of files) {
      const s = loadScript(join(PLAYTEST_DIR, f));
      expect(f.replace(/^\d+-/, "").replace(/\.json$/, "")).toBe(s.name);
      expect(s.steps.length).toBeGreaterThan(3);
    }
  });
  it("refuses a script with an unknown step, naming it", () => {
    const dir = mkdtempSync(join(tmpdir(), "pt-"));
    writeFileSync(join(dir, "x.json"), JSON.stringify({ name: "x", steps: [{ do: "teleport" }] }));
    expect(() => loadScript(join(dir, "x.json"))).toThrow(/step 1: unknown step "teleport"/);
  });
  it("needs --out and a known script name", async () => {
    await expect(playtestCommand({ positional: [], flags: {} } as never, io)).rejects.toThrow(/--out DIR is required/);
    await expect(playtestCommand({ positional: ["no-such"], flags: { out: mkdtempSync(join(tmpdir(), "pt-")) } } as never, io)).rejects.toThrow(/no playtest named no-such/);
  });
  it("has steps to stop and restart its server (client.validation.md step 34)", () => {
    expect(STEP_KINDS.has("server_stop")).toBe(true);
    expect(STEP_KINDS.has("server_start")).toBe(true);
  });
  it("checks a step's duration when the script bounds it (min_ms, max_ms)", () => {
    expect(durationProblem({ do: "click", min_ms: 2800, max_ms: 4500 }, 3100)).toBeNull();
    expect(durationProblem({ do: "click", min_ms: 2800 }, 900)).toMatch(/took 900 ms; expected at least 2800/);
    expect(durationProblem({ do: "click", max_ms: 1000 }, 1500)).toMatch(/took 1500 ms; expected at most 1000/);
    expect(durationProblem({ do: "click" }, 99999)).toBeNull();
  });
  it("together the scripts cover every live step of the three workflows they name (covers)", () => {
    const covered = new Set<string>();
    for (const f of readdirSync(PLAYTEST_DIR).filter((x) => x.endsWith(".json"))) for (const c of loadScript(join(PLAYTEST_DIR, f)).covers ?? []) covered.add(c);
    // (client 36–38 are the first day's and 41–43 the townspeople's playtests; 39–40 are judged from screenshots)
    const want = [...Array.from({ length: 24 }, (_, i) => `client:${i + 12}`), "client:41", "client:42", "client:43", "world:6", "world:7", "world:8"];
    expect(want.filter((w) => !covered.has(w))).toEqual([]);
  });
  it("--static DIR and --url URL play without a game server (docs/static §4)", async () => {
    const out = mkdtempSync(join(tmpdir(), "pt-"));
    await expect(playtestCommand({ positional: ["opening"], flags: { out, static: out, url: "http://x" } } as never, io)).rejects.toThrow(/either --static or --url/);
    await expect(playtestCommand({ positional: ["opening"], flags: { out, static: "/no/such/dir" } } as never, io)).rejects.toThrow(/no static build at \/no\/such\/dir/);
    expect([...SERVER_STEPS].sort()).toEqual(["game", "server_start", "server_stop", "simulated"]);
  });
});
