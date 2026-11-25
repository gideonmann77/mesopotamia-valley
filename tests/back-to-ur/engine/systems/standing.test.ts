// §12 standing and knowledge: bands and what they open or close, witnessed deeds, the dawn spread of
// knowledge between people by district and faction, factions learning a deed, unwitnessed acts and
// identification, the player hearing of his own deeds in talk.
import { describe, expect, it } from "vitest";
import { idx, start, at, act, rejectCode, ctxOf, types, lessons, view, waitW } from "./harness_b.ts";
import { stream } from "../../../../src/back-to-ur/engine/rng.ts";
import { recordDeed } from "../../../../src/back-to-ur/engine/systems/deeds.ts";
import { firstContact, identifyBase, identifyPlayer, band, STANDING_DEEDS, gateDelay } from "../../../../src/back-to-ur/engine/systems/standing.ts";
import { registerOddsModifier } from "../../../../src/back-to-ur/engine/odds.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";

/** A deed known by the given people, created at day 0. */
function deedKnownBy(s: GameState, known: string[], deltas = {}) {
  const ctx = ctxOf(s);
  return recordDeed(ctx, { kind: "test", deltas, witnesses: known });
}

/** Cross the dawn of `day` (from the night before). */
function toDawn(s: GameState, day: number): GameState {
  at(s, { day: day - 1, watch: "night" });
  return act(s, "wait", { watches: 1 }).state;
}

describe("standing deltas of §12.2 (the rows these systems add)", () => {
  it("carries the table's numbers", () => {
    expect(STANDING_DEEDS.wrongful_seizure).toEqual({ ward: -10, merchants: -5, temple: -3, garrison: -5 });
    expect(STANDING_DEEDS.lawful_seizure_person).toEqual({ ward: -3, merchants: 1 });
    expect(STANDING_DEEDS.win_case).toEqual({ merchants: 2 });
    expect(STANDING_DEEDS.lose_case).toEqual({ ward: -2, merchants: -3 });
    expect(STANDING_DEEDS.settle).toEqual({ ward: 2, merchants: 1, temple: 1 });
    expect(STANDING_DEEDS.false_oath).toEqual({ ward: -15, merchants: -15, temple: -20, garrison: -5 });
    expect(STANDING_DEEDS.forgery_exposed).toEqual({ ward: -20, merchants: -25, temple: -10, garrison: -5 });
    expect(STANDING_DEEDS.wound).toEqual({ ward: -10, merchants: -5, temple: -3, garrison: -8 });
    expect(STANDING_DEEDS.kill).toEqual({ ward: -30, merchants: -20, temple: -10, garrison: -20 });
    expect(STANDING_DEEDS.robber_beaten).toEqual({ ward: 5, garrison: 3 });
    expect(STANDING_DEEDS.denounce).toEqual({ ward: 3, merchants: 5, temple: 2 });
  });

  it("bands follow the scores (§12.1)", () => {
    const s = start();
    s.player.standing.ward = -50;
    expect(band(ctxOf(s), "ward")).toBe("shunned");
    s.player.standing.ward = 20;
    expect(band(ctxOf(s), "ward")).toBe("known");
  });
});

describe("knowledge spread (§12.3)", () => {
  it("the first contact is the first person by id sharing the knower's home district or faction who does not know", () => {
    const s = start();
    const d = deedKnownBy(s, ["person.wit_a"]);
    // wit_a lives at the scribe's house in the old quarter, ward faction
    const c = firstContact(ctxOf(s), d, "person.wit_a");
    const candidates = idx.set.people
      .map((p) => p.id)
      .filter((id) => id !== "person.wit_a")
      .sort()
      .filter((id) => {
        const p = idx.people.get(id)!;
        return idx.places.get(p.home)!.district === "district.old_quarter" || p.faction === "ward";
      });
    expect(c).toBe(candidates[0]);
  });

  it("each dawn each knower tells one contact with 3000 bp on spread/<d>/<deed>, in knower order", () => {
    // find a day whose first draw for this deed succeeds
    let s = start(7);
    const d = deedKnownBy(s, ["person.wit_a"]);
    let day = 1;
    while (!stream(7, `spread/${day}/${d.id}`).chance(3000)) day++;
    s.deeds[d.id].t = (day - 1) * 36;
    const contact = firstContact(ctxOf(s), s.deeds[d.id], "person.wit_a")!;
    s = toDawn(s, day);
    expect(s.deeds[d.id].known_by).toContain(contact);
  });

  it("a failed draw tells no one", () => {
    let s = start(7);
    const d = deedKnownBy(s, ["person.wit_a"]);
    let day = 1;
    while (stream(7, `spread/${day}/${d.id}`).chance(3000)) day++;
    s.deeds[d.id].t = (day - 1) * 36;
    s = toDawn(s, day);
    expect(s.deeds[d.id].known_by).toEqual(["person.wit_a"]);
  });

  it("deeds 30 days old or more no longer spread", () => {
    let s = start(7);
    const d = deedKnownBy(s, ["person.wit_a"]);
    let day = 31;
    while (!stream(7, `spread/${day}/${d.id}`).chance(3000)) day++;
    s.deeds[d.id].t = (day - 30) * 36;
    s = toDawn(s, day);
    expect(s.deeds[d.id].known_by).toEqual(["person.wit_a"]);
  });

  it("a faction learns a deed when two members or one leader know it; its deltas apply once (public_in)", () => {
    const s = start();
    const d = deedKnownBy(s, ["person.wit_a"], { ward: -10 });
    expect(s.player.standing.ward).toBe(0);
    const ctx = ctxOf(s);
    recordDeed; // (deeds.ts learnDeed is the primitive)
    expect(d.public_in).toEqual([]);
    const d2 = deedKnownBy(s, ["person.wit_a", "person.wit_b"], { ward: -10 });
    expect(d2.public_in).toEqual(["ward"]);
    expect(s.player.standing.ward).toBe(-10);
    const d3 = deedKnownBy(s, ["person.general"], { garrison: 4 });
    expect(d3.public_in).toEqual(["garrison"]);
    expect(ctx.state.player.standing.garrison).toBe(4);
  });
});

describe("unwitnessed acts (§12.3)", () => {
  it("identification: 2000 bp + 1000 per person who saw the player in the district that watch, cap 8000", () => {
    const s = at(start(), { place: "place.ruin", day: 0, watch: "morning" });
    const ctx = ctxOf(s);
    const seen = view(s).district.people.length;
    expect(identifyBase(ctx)).toBe(Math.min(8000, 2000 + 1000 * seen));
  });

  it("the identification roll goes through the odds hook (deeds.identify_player) and makes the victim a knower", () => {
    let flag = false;
    registerOddsModifier("test.identify", (_c, key, v) => (flag && key === "deeds.identify_player" ? 10000 : v));
    const s = at(start(), { place: "place.ruin", day: 0, watch: "morning" });
    const d = recordDeed(ctxOf(s), { kind: "test", deltas: {}, witnesses: [] });
    flag = true;
    const ctx = ctxOf(s);
    expect(identifyPlayer(ctx, d, "person.thug")).toBe(true);
    expect(s.deeds[d.id].known_by).toContain("person.thug");
    flag = false;
  });
});

describe("hearing of one's own deeds (§12.3)", () => {
  it("an NPC who knows mentions it in talk, once per deed per person; the player hears it as rumour", () => {
    let s = at(start(), { place: "place.scribe_house", day: 1, watch: "morning" });
    const d = deedKnownBy(s, ["person.wit_a"]);
    s.deeds[d.id].kind = "wrongful_seizure";
    const r = act(s, "talk", { person: "person.wit_a", topic: "news" });
    expect(r.events.some((e) => e.type === "rumour")).toBe(true);
    expect(lessons(r.events)).toEqual(expect.arrayContaining(["lesson.first_rumour_about_player", "lesson.first_rumour_heard"]));
    expect(r.state.rumours_heard.length).toBe(1);
    const again = act(r.state, "talk", { person: "person.wit_a", topic: "news" });
    expect(again.events.some((e) => e.type === "rumour")).toBe(false);
    expect(again.state.rumours_heard.length).toBe(1);
    // the rumour text names no number and no hidden fact
    expect(r.state.rumours_heard[0].text).not.toMatch(/\d/);
    s = r.state;
  });
});

describe("what bands open and close (§12.1)", () => {
  it("garrison suspect: stopped and questioned at the gate, +6 moments when crossing the walls", () => {
    const s = at(start(), { place: null, district: "district.karum", day: 0, watch: "morning" });
    const t0 = s.t;
    const plain = act(s, "travel", { district: "district.old_quarter" }).state;
    s.player.standing.garrison = -30;
    const stopped = act(s, "travel", { district: "district.old_quarter" }).state;
    expect(stopped.t - t0).toBe(plain.t - t0 + 6);
    expect(gateDelay(ctxOf(s), "district.karum", "district.old_quarter")).toBe(6);
    expect(gateDelay(ctxOf(s), "district.old_quarter", "district.fields")).toBe(6);
    s.player.standing.garrison = 0;
    expect(gateDelay(ctxOf(s), "district.karum", "district.old_quarter")).toBe(0);
  });

  it("garrison shunned: a false charge 1000 bp a visit through the gate", () => {
    let charged = 0;
    for (let seed = 0; seed < 40; seed++) {
      const s = at(start(seed), { place: null, district: "district.karum", day: 0, watch: "morning" });
      s.player.standing.garrison = -60;
      const r = act(s, "travel", { district: "district.old_quarter" });
      if (Object.values(r.state.cases).some((c) => c.claim.kind === "false_charge")) charged++;
    }
    expect(charged).toBeGreaterThan(0);
    expect(charged).toBeLessThan(15);
  });

  it("ward shunned: the elders deny certificates", () => {
    const s = at(start(), { place: "place.gate_of_nanna", day: 0, watch: "morning" });
    s.player.standing.ward = -60;
    expect(rejectCode(s, "request_certificate", { tablet_ref: "tab_1", witnesses: ["person.elder_a", "person.elder_b"] })).toBe("refused");
  });

  it("temple known: a priest lends god's silver as a simple loan without a pledge; suspect: no temple loans", () => {
    // Awil-ilim (the fixture's scribe) is of the temple faction
    const s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    const loan = { person: "person.awil_ilim", kind: "silver" as const, amount: 180, loan_type: "simple" as const, due: { month: 10, year: 10 }, witnesses: ["person.wit_a", "person.wit_b"] };
    expect(rejectCode(s, "borrow", loan)).toBe("refused");
    s.player.standing.temple = 25;
    const r = act(s, "borrow", loan);
    expect(Object.values(r.state.debts)[0]).toMatchObject({ creditor: "person.awil_ilim", debtor: "player", loan_type: "simple", principal: 180 });
    s.player.standing.temple = -30;
    expect(rejectCode(s, "borrow", { ...loan, pledge: { lot: "lot_1" } })).toBe("refused");
    expect(rejectCode(s, "borrow", { ...loan, loan_type: "hubullum" })).toBe("refused");
  });

  it("ward suspect: neighbours and water carriers refuse to witness at the scribe's", () => {
    const s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    s.player.standing.ward = -30;
    expect(rejectCode(s, "lend", { person: "person.ubar", kind: "silver", amount: 360, loan_type: "hubullum", due: { month: 10, year: 10 } })).toBe("no_witnesses");
  });

  it("ward known: neighbours witness free (no witness fee at the scribe's)", () => {
    const s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    s.player.standing.ward = 25;
    const r = act(s, "lend", { person: "person.ubar", kind: "silver", amount: 360, loan_type: "hubullum", due: { month: 10, year: 10 } });
    expect(r.state.player.silver_grains).toBe(5760 - 360 - 18);
  });
});

describe("spread is deterministic and silent in the view", () => {
  it("knowledge, deeds and who knows them never reach the view", () => {
    let s = start();
    deedKnownBy(s, ["person.wit_a"]);
    s = waitW(s, 12);
    const v = JSON.stringify(view(s));
    expect(v).not.toContain("known_by");
    expect(v).not.toContain("deed_");
    expect(types([])).toEqual([]);
  });
});
