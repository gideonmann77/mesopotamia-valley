// bin/ur simulate (§2, §20) and bin/ur replay (§2): summaries, coverage, --json, --repeat, --save-to,
// --reveal; replay ok / mismatch / incompatible. One real game (seed 1) is played and reused.
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { run } from "../../../src/back-to-ur/cli/main.ts";
import { SYSTEMS } from "../../../src/back-to-ur/engine/simulate.ts";

async function cli(...argv: string[]) {
  let out = "";
  let err = "";
  const code = await run(argv, { out: (s) => (out += s + "\n"), err: (s) => (err += s + "\n"), env: {} });
  return { code, out, err };
}

describe("bin/ur simulate and replay", () => {
  const dir = mkdtempSync(join(tmpdir(), "ur-sim-"));
  let saved: { code: number; out: string; err: string };
  beforeAll(async () => {
    saved = await cli("simulate", "--seed", "1", "--save-to", dir);
  }, 120_000);

  it("plays seed 1 to an ending with full coverage, prints the summary and saves the game", () => {
    expect(saved.code, saved.out + saved.err).toBe(0);
    expect(saved.out).toMatch(/seed 1: \d+ days, \d+ actions, ended by (flight|death_wound|death_sentence), hash [0-9a-f]{64}/);
    for (const s of SYSTEMS) expect(saved.out).toContain(s);
    expect(saved.out).not.toMatch(/heaven|end day|legal climate [{"]/i); // the system list names "edict and legal climate"
    expect(saved.out).toMatch(/saved [0-9a-f]{16}/);
  });

  it("the saved game replays to its hash", async () => {
    const id = /saved ([0-9a-f]{16})/.exec(saved.out)![1];
    const r = await cli("replay", join(dir, "saves", `${id}.json`));
    expect(r.code, r.err).toBe(0);
    const hash = /hash ([0-9a-f]{64})/.exec(saved.out)![1];
    expect(r.out.trim()).toBe(`replay ok ${hash}`);
  });

  it("replay reports a mismatch (exit 3) and an incompatible save (exit 7)", async () => {
    const file = join(dir, "saves", readdirSync(join(dir, "saves"))[0]);
    const save = JSON.parse(readFileSync(file, "utf8"));
    save.snapshot.state_hash = "0".repeat(64);
    const bad = join(dir, "mismatch.json");
    writeFileSync(bad, JSON.stringify(save));
    const r = await cli("replay", bad);
    expect(r.code).toBe(3);
    expect(r.out + r.err).toMatch(/diverg|mismatch/);
    const old = join(dir, "old.json");
    writeFileSync(old, JSON.stringify({ ...save, version: 99 }));
    expect((await cli("replay", old)).code).toBe(7);
    writeFileSync(old, "not json");
    expect((await cli("replay", old)).code).toBe(7);
  });

  it("--json, --repeat and --reveal", async () => {
    const r = await cli("simulate", "--seed", "1", "--repeat", "2", "--json", "--reveal");
    expect(r.code, r.err).toBe(0);
    const j = JSON.parse(r.out);
    expect(j.games).toHaveLength(1);
    const g = j.games[0];
    expect(g.seed).toBe(1);
    expect(g.repeats_match).toBe(true);
    expect(Object.keys(g.coverage).sort()).toEqual([...SYSTEMS].sort());
    expect(g.heaven).toBeTruthy();
    expect(typeof g.end_day).toBe("number");
    expect(g.climate).toBeTruthy();
    expect(g.hash).toBe(/hash ([0-9a-f]{64})/.exec(saved.out)![1]);
  }, 120_000);

  it("rejects bad arguments", async () => {
    expect((await cli("simulate")).code).toBe(1);
    expect((await cli("simulate", "--seeds", "5-1")).code).toBe(1);
    expect((await cli("replay")).code).toBe(1);
  });
});
