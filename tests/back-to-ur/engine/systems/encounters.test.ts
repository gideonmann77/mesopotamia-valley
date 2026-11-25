// §20 coverage encounters: at dawn of day 60, for each of combat, courts and commissions that has not
// occurred in the game (courts and oaths: no oath ordered in any case), the scenario places one scripted encounter — a robbery on the road (the next
// journey between districts), a summons over a debt, a job offer. None is placed if the system occurred.
import { describe, expect, it } from "vitest";
import { placeEnterable } from "../../../../src/back-to-ur/engine/schedule.ts";
import type { Watch } from "../../../../src/back-to-ur/engine/calendar.ts";
import { act, at, idx, start, types, view } from "../../fixtures/systems-c/world.ts";

const DAY = 60;
const eve = (seed = 1) => at(start(seed, "silent"), { place: "place.family_house", day: DAY - 1, watch: "night" });

describe("§20 coverage encounters at day 60", () => {
  it("places a summons over a debt and a job offer when no case and no commission has occurred", () => {
    const r = act(eve(), "sleep", {});
    const v = view(r.state);
    expect(types(r.events)).toContain("summons");
    expect(v.cases.some((c) => c.role === "defendant")).toBe(true);
    expect(types(r.events)).toContain("job_offered");
    expect(v.jobs.some((j) => j.status === "offered")).toBe(true);
  });

  it("the summons is set before a court that is open (not closed by a festival) at its session", () => {
    const r = act(eve(), "sleep", {});
    const c = Object.values(r.state.cases)[0];
    const place = idx.set.places.find((p) => p.terms?.court?.venue === c.venue)!;
    const watch = (place.terms!.court!.watches ?? ["morning"])[0] as Watch;
    expect(placeEnterable(idx, r.state, place.id, c.session_day!, watch)).toBe(true);
    // with two clear days to prepare (the robbery may fall on the road in between)
    expect(c.session_day!).toBeGreaterThanOrEqual(DAY + 3);
  });

  it("arms a robbery that falls on the next journey between districts", () => {
    let s = act(eve(), "sleep", {}).state;
    expect(s.combat).toBeFalsy();
    s = at(s, { place: null, district: "district.old_quarter", watch: "morning", day: DAY });
    const r = act(s, "travel", { district: "district.rampart" });
    expect(types(r.events)).toContain("combat_began");
    expect(r.state.combat).toBeTruthy();
    // only once
    const s2 = at(r.state, {});
    s2.combat = null;
    s2.player.detained = null;
    const again = act(s2, "travel", { district: "district.old_quarter" });
    expect(types(again.events)).not.toContain("combat_began");
  });

  it("places nothing for systems that already occurred", () => {
    const s = eve();
    s.record.fought = 1;
    s.cases.case_x = { id: "case_x", oath_to: "player" } as never;
    s.jobs.job_x = { id: "job_x", status: "accepted", job: "job.fish_debt" } as never;
    const r = act(s, "sleep", {});
    expect(types(r.events)).not.toContain("summons");
    expect(types(r.events)).not.toContain("job_offered");
    const t = at(r.state, { place: null, district: "district.old_quarter", watch: "morning", day: DAY });
    expect(types(act(t, "travel", { district: "district.rampart" }).events)).not.toContain("combat_began");
  });

  it("a case that never reached an oath still leaves courts and oaths uncovered: the summons is placed", () => {
    const s = eve();
    s.cases.case_x = { id: "case_x", oath_to: null, stage: "decided", claimant: "player", defendant: "person.sin_remeni" } as never;
    const r = act(s, "sleep", {});
    expect(types(r.events)).toContain("summons");
  });

  it("standing bands: if no band has changed, word of the player's unwitnessed deeds reaches each faction", () => {
    const s = eve();
    s.player.standing.temple = 18;
    s.deeds.deed_x = { id: "deed_x", kind: "rite", actor: "player", victim: null, place: "place.enki_temple", district: "district.rampart", t: 100, witnesses: [], known_by: [], public_in: [], deltas: { temple: 1 } } as never;
    s.deeds.deed_y = { id: "deed_y", kind: "rite", actor: "player", victim: null, place: "place.enki_temple", district: "district.rampart", t: 101, witnesses: [], known_by: [], public_in: [], deltas: { temple: 1 } } as never;
    const r = act(s, "sleep", {});
    expect(r.state.player.standing.temple).toBe(20);
    expect(types(r.events)).toContain("standing_band");
  });

  it("does nothing before day 60", () => {
    const s = at(start(1, "silent"), { place: "place.family_house", day: 30, watch: "night" });
    const r = act(s, "sleep", {});
    expect(types(r.events)).not.toContain("summons");
  });
});
