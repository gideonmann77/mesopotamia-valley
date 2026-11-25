import { describe, expect, it } from "vitest";
import { auditText, auditValue, FORBIDDEN_KEYS } from "../../../src/back-to-ur/engine/leak.ts";

describe("engine/leak: the hidden-state leak check (§17.5)", () => {
  it("lists the forbidden key names of the spec", () => {
    expect([...FORBIDDEN_KEYS].sort()).toEqual([
      "authenticity", "climate", "crown_review", "domain", "edict_at_ur", "end_day", "factor", "forged", "heaven",
      "honesty", "household", "job_truths", "legally_void", "paid", "pending_omen", "piety", "rebel_dates", "renewals",
      "secrets", "setup", "tells", "temper", "traits", "truth", "truth_weights", "variants",
    ].sort());
  });

  it("passes a clean view", () => {
    expect(auditValue({ phase: "play", player: { standing: { ward: "unknown" } }, codex: { unlocked: ["codex.evidence_marks"] } })).toEqual([]);
  });

  it("fails on a forbidden key at any depth", () => {
    expect(auditValue({ a: { b: [{ heaven: "silent" }] } })).toEqual(["forbidden key \"heaven\" at $.a.b[0].heaven"]);
    expect(auditValue({ traits: {} })[0]).toMatch(/traits/);
  });

  it("allows secrets only under discovered", () => {
    expect(auditValue({ person: { discovered: { secrets: ["x"] } } })).toEqual([]);
    expect(auditValue({ person: { secrets: ["x"] } })).not.toEqual([]);
  });

  it("fails on report ids, domain ids, spoiler codex entries and sentinels anywhere in the text", () => {
    expect(auditText('{"rumours":["report.marsh_lights"]}')[0]).toMatch(/report id/);
    expect(auditText('{"x":"sickness_enki"}')[0]).toMatch(/domain id/);
    expect(auditText('{"x":"codex.coda"}', { spoilerCodex: [{ id: "codex.coda", body: "The city emptied." }] })[0]).toMatch(/spoiler/);
    expect(auditText('{"x":"The city emptied."}', { spoilerCodex: [{ id: "codex.coda", body: "The city emptied." }] })[0]).toMatch(/spoiler/);
    expect(auditText('{"x":"codex.coda"}', { spoilerCodex: [{ id: "codex.coda", body: "b" }], ending: true })).toEqual([]);
    expect(auditText('{"x":"SENTINEL_1"}', { sentinels: ["SENTINEL_1"] })[0]).toMatch(/sentinel/);
  });

  it("fails on the literal end day in day_number form", () => {
    expect(auditValue({ day_number: 71 }, { endDay: 71 })[0]).toMatch(/end day/);
    expect(auditValue({ day_number: 70 }, { endDay: 71 })).toEqual([]);
  });
});
