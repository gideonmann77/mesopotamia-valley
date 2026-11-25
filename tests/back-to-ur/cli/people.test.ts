// bin/ur people (docs/engine/README.md §2, §24.8): the operator's reading of the cast from content alone.
import { describe, expect, it } from "vitest";
import { run } from "../../../src/back-to-ur/cli/main.ts";

async function cli(...argv: string[]) {
  let out = "";
  let err = "";
  const code = await run(argv, { out: (s) => (out += s + "\n"), err: (s) => (err += s + "\n"), env: {} });
  return { code, out, err };
}

describe("cli: bin/ur people (§2, §24.8)", () => {
  it("is listed in --help", async () => {
    expect((await cli("--help")).out).toMatch(/^\s+people\s/m);
  });

  it("prints who is where at each watch of a district on a day, with the current beat", async () => {
    const r = await cli("people", "--district", "karum", "--day", "1/VIII/10");
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^The Quay \(district\.karum\), 1\/VIII\/Si 10/m);
    for (const w of ["dawn", "morning", "midday", "afternoon", "evening", "night"]) expect(r.out).toMatch(new RegExp(`^${w}`, "m"));
    expect(r.out).toContain("Ilum-mālik");
    expect(r.out).toMatch(/greet: "/);
    expect(r.out).toMatch(/\[(attested|inferred|invented)\]/);
  });

  it("--person prints one person's whole storyline, hours and ties", async () => {
    const r = await cli("people", "--person", "person.ilum_malik");
    expect(r.code).toBe(0);
    expect(r.out).toMatch(/^Ilum-mālik/m);
    expect(r.out).toMatch(/^hours/m);
    expect(r.out).toMatch(/^beat 1 /m);
    expect(r.out).toMatch(/^ties/m);
  });

  it("--json gives the same reading as data", async () => {
    const r = await cli("people", "--district", "district.karum", "--json");
    expect(r.code).toBe(0);
    const j = JSON.parse(r.out);
    expect(j.day).toBe(0);
    expect(j.districts[0].id).toBe("district.karum");
    const dawn = j.districts[0].watches.dawn as { id: string; where: string; beat: { situation: string | null } | null }[];
    expect(dawn.length).toBeGreaterThan(0);
    expect(dawn[0]).toHaveProperty("where");
  });

  it("a principal is named by his heading's title, not his system role (Sîn-mudammiq, courier and agent)", async () => {
    const r = await cli("people", "--district", "karum", "--day", "1/VIII/10");
    expect(r.out).toContain("Sîn-mudammiq, courier and agent");
    expect(r.out).not.toContain("Sîn-mudammiq, collector");
  });

  it("shows each request's kind, label and where its thing or target is (§24.8)", async () => {
    const r = await cli("people", "--person", "person.damu_eribam");
    expect(r.out).toMatch(/hook: bring — Bring him 2 flat breads/);
    expect(r.out).toMatch(/sold at .*The Cook-Shop/);
    const d = await cli("people", "--person", "person.ilum_malik");
    expect(d.out).toMatch(/hook: deliver — Carry 3 dried fish to the house of the General .*to: .*House of the General/);
    const day = await cli("people", "--district", "karum", "--day", "1/VIII/10");
    expect(day.out).toMatch(/hook: [a-z]+ — /);
  });

  it("hook lines name people and goods, never their ids, and say what trust and raising they need (#55, §24.8)", async () => {
    const r = await cli("people", "--district", "karum");
    const hooks = r.out.split("\n").filter((l) => /^\s+hook: /.test(l));
    expect(hooks.length).toBeGreaterThan(5);
    for (const l of hooks) expect(l, l).not.toMatch(/\b(person|good|item|place|spot)\.[a-z0-9_]+/);
    expect(r.out).toMatch(/hook: witness — .*needs: met 1 day before/);
    expect(r.out).toMatch(/raised: on approach/);
  });

  it("an unknown district, person or date exits 1", async () => {
    expect((await cli("people", "--district", "atlantis")).code).toBe(1);
    expect((await cli("people", "--person", "person.nobody")).code).toBe(1);
    expect((await cli("people", "--day", "40/XIV/10")).code).toBe(1);
  });
});
