// §2.1 the scripted-setup mechanism: engine.setup.apply(idx, state, setup) on the real content, for
// every field the spec lists and every setup in web/shots.json; recorded in hidden.setup (never in
// a view); deterministic, so a save that records it replays to the same hash.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { setup as engineSetup, stateHash, viewOf, apply as engineApply } from "../../../src/back-to-ur/engine/index.ts";
import { SetupError } from "../../../src/back-to-ur/engine/setup.ts";
import { idx, start } from "../fixtures/systems-c/world.ts";

const apply = (seed: number, s: Record<string, unknown>) => engineSetup.apply(idx, start(seed), s);

describe("setup.apply (§2.1)", () => {
  it("start_day, watch, place (district follows), weather", () => {
    const s = apply(1, { start_day: 9, watch: "midday", place: "place.lane_of_booths", weather: { rain: true } });
    expect(Math.floor(s.t / 36)).toBe(9);
    expect(s.t % 36).toBe(12);
    expect(s.player.place).toBe("place.lane_of_booths");
    expect(s.player.district).toBe("district.old_quarter");
    expect(s.weather).toMatchObject({ day: 9, rain: true });
  });

  it("known_signs: a list or tier:N", () => {
    expect(apply(1, { known_signs: ["sign.n1"] }).literacy.known_signs).toEqual(["sign.n1"]);
    const t = apply(1, { known_signs: "tier:2" }).literacy.known_signs;
    expect(t.length).toBe(idx.set.signs.filter((x) => x.tier <= 2).length);
  });

  it("heaven, end_day, climate, standing", () => {
    const s = apply(1, { heaven: "personal_god", end_day: 72, standing: { merchants: 40 }, climate: { edict_at_ur: true, rebel_dates: "doubted", renewals: "look_through", crown_review: "left" } });
    expect(s.hidden.heaven).toBe("personal_god");
    expect(s.hidden.end_day).toBe(72);
    expect(s.player.standing.merchants).toBe(40);
    expect(s.hidden.climate).toEqual({ edict_at_ur: true, rebel_dates: "doubted", renewals: "look_through", crown_review: "left" });
  });

  it("start_day = end_day starts in the flight phase", () => {
    const s = apply(1, { start_day: 70, end_day: 70 });
    expect(s.phase).toBe("flight");
    expect(viewOf(idx, s).flight).not.toBeNull();
  });

  it("grant: silver, goods, tablets (§3.16 specs, missing slots filled), donkey, conditions; ledger balanced", () => {
    const s = apply(1, {
      grant: {
        silver_grains: 500, goods: [{ good: "good.textile", qty: 4 }, { good: "good.barley", qty: 30 }], donkey: true, conditions: [{ kind: "fever", days: 3 }],
        tablets: [{ template: "tablet.silver_loan", slots: {}, condition: "damaged", envelope: { present: true, intact: true }, kept: "carried" }],
      },
    });
    const before = start(1);
    expect(s.player.silver_grains - before.player.silver_grains).toBe(500);
    expect(s.inventory.some((l) => l.good === "good.textile" && l.qty === 4)).toBe(true);
    expect(s.player.donkey?.owned).toBe(true);
    expect(s.player.conditions.map((c) => c.kind)).toContain("fever");
    const t = Object.values(s.tablets).filter((x) => !before.tablets[x.id]);
    expect(t).toHaveLength(1);
    expect(t[0].condition).toBe("damaged");
    expect(t[0].envelope.present).toBe(true);
    expect(t[0].lines.length).toBeGreaterThan(0);
    for (const b of [s.ledger.silver, s.ledger.barley]) expect(Object.values(b).reduce((a, x) => a + x, 0)).toBe(0);
  });

  it("offer_jobs with job_truths: the jobs are offered and drawn with the forced truth", () => {
    const s = apply(1, { offer_jobs: ["job.sin_mustal_arrears", "job.fish_debt"], job_truths: { "job.sin_mustal_arrears": "sound", "job.fish_debt": "void" } });
    const insts = Object.values(s.jobs);
    expect(insts.map((j) => j.job).sort()).toEqual(["job.fish_debt", "job.sin_mustal_arrears"]);
    const fish = insts.find((j) => j.job === "job.fish_debt")!;
    const r = engineApply(idx, s, { type: "accept_job", params: { job: fish.id } });
    expect(r.state.jobs[fish.id].truth).toBe("void");
  });

  it("cases: an oath ordered to the player, with the statement's truth fixed", () => {
    for (const truth of [true, false]) {
      const s = apply(1, { cases: [{ against: "person.sin_remeni", claim: { kind: "silver", grains: 540 }, stage: "oath_ordered", swearer: "player", statement_true: truth }] });
      const c = Object.values(s.cases)[0];
      expect(c.stage).toBe("oath_ordered");
      expect(c.oath_to).toBe("player");
      expect(c.statement).toBeTruthy();
      expect(viewOf(idx, s).cases[0].options).toEqual(expect.arrayContaining(["swear"]));
    }
  });

  it("rejects unknown fields and bad values", () => {
    expect(() => apply(1, { nonsense: 1 })).toThrow(SetupError);
    expect(() => apply(1, { place: "place.nowhere" })).toThrow(SetupError);
    expect(() => apply(1, { heaven: "zeus" })).toThrow(SetupError);
    expect(() => apply(1, { known_signs: "tier:x" })).toThrow(SetupError);
    expect(() => apply(1, { grant: { tablets: [{ template: "tablet.silver_loan", slots: {}, where: "carried" }] } })).toThrow(SetupError);
  });

  it("is recorded in hidden.setup, never in a view, and is deterministic", () => {
    const set = { start_day: 5, place: "place.quay_market", grant: { goods: [{ good: "good.textile", qty: 2 }] } };
    const a = apply(4, set), b = apply(4, set);
    expect(stateHash(a)).toBe(stateHash(b));
    expect(a.hidden.setup).toEqual(set);
    expect(JSON.stringify(viewOf(idx, a))).not.toContain("setup");
  });

  it("every setup in web/shots.json applies on its seed", () => {
    const m = JSON.parse(readFileSync(new URL("../../../src/back-to-ur/web/shots.json", import.meta.url), "utf8")) as { shots: { name: string; seed: number; setup?: Record<string, unknown> }[] };
    for (const shot of m.shots) if (shot.setup) expect(() => apply(shot.seed, shot.setup!), shot.name).not.toThrow();
  });
});

describe("a game set up past the toll (#48, §2.1)", () => {
  it("counts arrival, the royal pass and the first silver weighed as fired, silently", async () => {
    const { buildIndex: bi, newGame: ng, setup: su, apply: ap } = await import("../../../src/back-to-ur/engine/index.ts");
    const { loadContent: lc } = await import("../../../src/back-to-ur/content/loader.ts");
    const { REAL_CONTENT_DIR: dir } = await import("../helpers.ts");
    const ix = bi(lc(dir).content);
    const s = su.apply(ix, ng(ix, 7).state, { place: "place.quay_market", watch: "dawn" });
    for (const t of ["arrival", "royal_pass_shown", "first_silver_weighed"]) expect(s.lessons.fired).toContain(t);
    expect(s.lessons.pending.map((l) => l.trigger)).not.toContain("arrival");
    const r = ap(ix, s, { type: "buy", params: { good: "item.bread", qty: 1, haggle: 0, weights: "theirs" } } as never);
    expect(r.events.some((e) => (e.type === "lesson" && (e.data as { lesson?: string }).lesson === "lesson.weigh_silver") || e.type === "job_offered")).toBe(false);
    // a game that begins at the toll keeps them
    const t0 = ng(ix, 7).state;
    expect(t0.lessons.fired).not.toContain("first_silver_weighed");
  });
});
