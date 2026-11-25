// §11 law and courts: sue, sessions, appear and scoring, oaths, settlement, verdicts, penalties,
// fines (§11.6), default and excuse, the tablet of no claim, capital detention and the sentence,
// the creditor's suit after a default (§9.4), the cases view (§17.2).
import { describe, expect, it } from "vitest";
import { idx, start, at, act, rejectCode, ctxOf, lessons, view, expectLedgerBalanced, waitW } from "./harness_b.ts";
import { createDebt, writeTablet } from "../../../../src/back-to-ur/engine/systems/credit.ts";
import { chargeIfOfficial, openCase, nextSessionDay, ELDERS_LIMIT, fillSlots, venueFor } from "../../../../src/back-to-ur/engine/systems/law.ts";
import { registerOddsModifier } from "../../../../src/back-to-ur/engine/odds.ts";
import { stream } from "../../../../src/back-to-ur/engine/rng.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";

/** A loan by the player to `debtor`, due and unpaid, tablet held by the player. */
function loan(s: GameState, debtor: string, grains: number, o: { envelope?: boolean; date?: { yearname: string; month: number; day: number }; loan_type?: "hubullum" | "qiptum" | "simple" } = {}) {
  const ctx = ctxOf(s);
  const t = writeTablet(ctx, {
    template: "tablet.silver_loan", holder: "player", parties: { creditor: "player", debtor }, witnesses: ["person.wit_a", "person.wit_b"],
    sealed_by: [debtor, "person.wit_a", "person.wit_b"], envelope: o.envelope ?? true, loan_type: o.loan_type ?? "hubullum", date: o.date,
    slots: { amount: grains, party_a: "player", party_b: debtor, due_month: 8, witness_1: "person.wit_a", witness_2: "person.wit_b" },
  });
  const d = createDebt(ctx, { creditor: "player", debtor, kind: "silver", principal: grains, loan_type: o.loan_type ?? "hubullum", due: { month: 8, year: 10 }, tablet: t.id });
  d.owed = grains;
  d.status = "due";
  return { t, d };
}

let flags: Record<string, number | undefined> = {};
registerOddsModifier("test.law", (_c, key, v) => flags[key] ?? v);

describe("venues and sessions (§11.1–11.2)", () => {
  it("small claims go to the elders, the rest and capital to the judges", () => {
    expect(venueFor(ELDERS_LIMIT, false)).toBe("elders");
    expect(venueFor(ELDERS_LIMIT + 1, false)).toBe("judges");
    expect(venueFor(100, true)).toBe("judges");
  });

  it("sue at a court on a session day: the case is heard at the first session at least one day later", () => {
    const s = at(start(), { place: "place.gate_of_nanna", day: 0, watch: "morning" });
    const { t } = loan(s, "person.ubar", 360);
    const r = act(s, "sue", { defendant: "person.ubar", claim: { kind: "debt", tablet: t.id }, venue: "elders" });
    const c = Object.values(r.state.cases)[0];
    expect(c).toMatchObject({ venue: "elders", claimant: "player", defendant: "person.ubar", stage: "filed", session_day: 2 });
    expect(nextSessionDay(ctxOf(s), "judges", 1)).toBe(1);
    expect(r.state.t - s.t).toBe(1);
  });

  it("sue is refused away from a court, on a day it does not sit, and at the elders above ten shekels", () => {
    const s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    const { t } = loan(s, "person.ubar", 360);
    expect(rejectCode(s, "sue", { defendant: "person.ubar", claim: { kind: "debt", tablet: t.id }, venue: "elders" })).toBe("not_here");
    at(s, { place: "place.gate_of_nanna", day: 1, watch: "morning" });
    expect(rejectCode(s, "sue", { defendant: "person.ubar", claim: { kind: "debt", tablet: t.id }, venue: "elders" })).toBe("session_closed");
    at(s, { place: "place.gate_of_nanna", day: 0, watch: "morning" });
    expect(rejectCode(s, "sue", { defendant: "person.ubar", claim: { kind: "debt", amount: ELDERS_LIMIT + 1 }, venue: "elders" })).toBe("refused");
  });
});

/** File a suit at the elders on day 0 and move to the hearing on day 2 morning. */
function filed(seed = 1, grains = 360, o: Parameters<typeof loan>[3] = {}) {
  let s = at(start(seed), { place: "place.gate_of_nanna", day: 0, watch: "morning" });
  const { t, d } = loan(s, "person.ubar", grains, o);
  s = act(s, "sue", { defendant: "person.ubar", claim: { kind: "debt", tablet: t.id }, venue: "elders" }).state;
  const c = Object.values(s.cases)[0];
  at(s, { place: "place.gate_of_nanna", day: 2, watch: "morning" });
  return { s, t, d, c };
}

describe("the hearing (§11.3)", () => {
  it("a sealed enveloped loan (+6) with a witness (+2) beats nothing: the player wins and is paid; the loser seals a tablet of no claim", () => {
    const { s, c, d } = filed();
    const before = s.player.silver_grains;
    const r = act(s, "appear", { case: c.id, evidence: [d.tablet!], witnesses: ["person.wit_a"] });
    const cs = r.state.cases[c.id];
    expect(cs.verdict).toBe("claimant");
    // Ubar pays what his means allow (§9.4: savings less a month's expenses)
    expect(r.state.player.silver_grains).toBe(before + 250);
    expect(r.state.debts[d.id].paid).toBe(250);
    const nc = r.state.tablets[cs.outcome_tablet!];
    expect(nc).toMatchObject({ kind: "no_claim", holder: "player" });
    expect(lessons(r.events)).toEqual(expect.arrayContaining(["lesson.first_hearing", "lesson.first_verdict"]));
    expectLedgerBalanced(r.state);
  });

  it("appear is refused outside the session, before the day, or at the wrong venue", () => {
    const { s, c, d } = filed();
    at(s, { place: "place.gate_of_nanna", day: 2, watch: "midday" });
    expect(rejectCode(s, "appear", { case: c.id, evidence: [d.tablet!], witnesses: [] })).toBe("session_closed");
    at(s, { place: "place.ningublaga", day: 1, watch: "morning" });
    expect(rejectCode(s, "appear", { case: c.id, evidence: [d.tablet!], witnesses: [] })).toBe("session_closed");
  });

  it("an opened envelope and no witness: 4 vs 0 still wins (worked example)", () => {
    const { s, c, d } = filed(1, 360, { envelope: false });
    const r = act(s, "appear", { case: c.id, evidence: [d.tablet!], witnesses: [] });
    expect(r.state.cases[c.id].verdict).toBe("claimant");
  });

  it("a legally void tablet (pre-edict hubullum under edict_at_ur) is dismissed before scoring and broken", () => {
    const s0 = start(1, (st) => (st.hidden.climate.edict_at_ur = true));
    let s = at(s0, { place: "place.gate_of_nanna", day: 0, watch: "morning" });
    const { t } = loan(s, "person.ubar", 360, { date: { yearname: "yearname.si7", month: 5, day: 1 } });
    s = act(s, "sue", { defendant: "person.ubar", claim: { kind: "debt", tablet: t.id }, venue: "elders" }).state;
    const c = Object.values(s.cases)[0];
    at(s, { place: "place.gate_of_nanna", day: 2, watch: "morning" });
    const r = act(s, "appear", { case: c.id, evidence: [t.id], witnesses: [] });
    expect(r.state.cases[c.id].verdict).toBe("dismissed");
    expect(r.state.tablets[t.id].condition).toBe("broken");
  });

  it("a forged tablet whose tell is detected (court.tell_detected) is dismissed and a forgery charge opened against the presenter", () => {
    const { s, c, t } = filed();
    s.tablets[t.id].authenticity = "forged";
    s.tablets[t.id].tells = ["fresh_clay"];
    flags = { "court.tell_detected": 10000 };
    const r = act(s, "appear", { case: c.id, evidence: [t.id], witnesses: [] });
    flags = {};
    expect(r.state.cases[c.id].verdict).toBe("dismissed");
    const charge = Object.values(r.state.cases).find((x) => x.claim.kind === "forgery")!;
    expect(charge).toMatchObject({ defendant: "player", venue: "judges", stage: "summoned" });
  });

  it("a close score orders the oath to the defendant; an NPC with a true statement swears and wins", () => {
    // ubar holds a receipt for the loan: +6 to him; the player +6: diff 0 → oath to ubar, whose statement "I have paid" is true
    const { s, c, t } = filed();
    const ctx = ctxOf(s);
    s.tablets[t.id].witnesses = [];
    writeTablet(ctx, { template: "tablet.receipt", holder: "person.ubar", slots: { amount: 360, giver: "person.ubar", receiver: "player" }, parties: { giver: "person.ubar", receiver: "player" }, clauses: [`receipt_of:${t.id}`] });
    s.cases[c.id].statement_true = false;
    const r = act(s, "appear", { case: c.id, evidence: [t.id], witnesses: [] });
    expect(lessons(r.events)).toContain("lesson.first_oath_ordered");
    expect(r.state.cases[c.id]).toMatchObject({ oath_to: "person.ubar", verdict: "defendant" });
  });

  it("an NPC with a false statement who will not swear offers half; accept_offer settles", () => {
    const { s, c, t } = filed();
    writeTablet(ctxOf(s), { template: "tablet.receipt", holder: "person.ubar", slots: { amount: 360, giver: "person.ubar", receiver: "player" }, parties: { giver: "person.ubar", receiver: "player" }, clauses: [`receipt_of:${t.id}`] });
    flags = { "court.npc_false_oath": 0 };
    const r = act(s, "appear", { case: c.id, evidence: [t.id], witnesses: [] });
    flags = {};
    expect(r.state.cases[c.id]).toMatchObject({ stage: "oath_ordered", offer_grains: 180 });
    expect(view(r.state).cases[0]).toMatchObject({ offer: 180, options: expect.arrayContaining(["accept_offer"]) });
    const before = r.state.player.silver_grains;
    const a = act(r.state, "accept_offer", { case: c.id });
    expect(a.state.cases[c.id].stage).toBe("settled");
    expect(a.state.player.silver_grains).toBe(before + 180);
    expect(lessons(a.events)).toContain("lesson.first_settlement");
  });
});

describe("the oath sworn by the player (§11.4)", () => {
  /** A suit against the player by Iddin (false claim), judges, with the oath ordered to the player. */
  function oathToPlayer(statementTrue = false) {
    let s = at(start(), { place: "place.ningublaga", day: 0, watch: "morning" });
    const c = openCase(ctxOf(s), { claimant: "person.iddin", defendant: "player", kind: "debt", grains: 2000, statement_true: statementTrue });
    expect(c.session_day).toBe(1);
    at(s, { place: "place.ningublaga", day: 1, watch: "morning" });
    s = act(s, "appear", { case: c.id, evidence: [], witnesses: [] }).state;
    return { s, c: s.cases[c.id] };
  }

  it("diff below 4 with nothing on either side: the oath goes to the player, the view states the sentence", () => {
    const { s, c } = oathToPlayer();
    expect(c).toMatchObject({ stage: "oath_ordered", oath_to: "player" });
    const row = view(s).cases[0];
    expect(row.statement).toBe("I owe nothing; I have paid.");
    expect(row.options).toEqual(expect.arrayContaining(["swear", "refuse_oath", "settle"]));
    expect(JSON.stringify(view(s))).not.toContain("statement_true");
  });

  it("swear at the Dublamah in the morning wins; a true statement creates no deed", () => {
    const { s, c } = oathToPlayer(false);
    at(s, { place: "place.dublamah", day: 2, watch: "morning" });
    const r = act(s, "swear", { case: c.id });
    expect(r.state.cases[c.id].verdict).toBe("defendant");
    expect(Object.values(r.state.deeds).some((d) => d.kind === "false_oath")).toBe(false);
    expect(lessons(r.events)).toContain("lesson.first_oath_sworn");
  });

  it("swearing a false statement wins but creates a false-oath deed and a fortune record", () => {
    const { s, c } = oathToPlayer(true);
    at(s, { place: "place.dublamah", day: 2, watch: "morning" });
    const r = act(s, "swear", { case: c.id });
    expect(r.state.cases[c.id].verdict).toBe("defendant");
    expect(Object.values(r.state.deeds).find((d) => d.kind === "false_oath")!.known_by).toContain("person.iddin");
    expect(r.state.fortune.false_oath_days).toEqual([2]);
  });

  it("swear is refused away from an oath venue; refuse_oath loses and the fine is owed", () => {
    const { s, c } = oathToPlayer();
    at(s, { place: "place.scribe_house", day: 2, watch: "morning" });
    expect(rejectCode(s, "swear", { case: c.id })).toBe("not_here");
    const r = act(s, "refuse_oath", { case: c.id });
    expect(r.state.cases[c.id]).toMatchObject({ verdict: "claimant", fine_grains: 2000, fine_from: "player" });
  });

  it("settle: an NPC claimant accepts at least 60% of a true claim, 20% of a false one", () => {
    const t = oathToPlayer(true);
    expect(act(t.s, "settle", { case: t.c.id, amount_grains: 1100 }).state.cases[t.c.id].stage).toBe("oath_ordered");
    expect(act(t.s, "settle", { case: t.c.id, amount_grains: 1200 }).state.cases[t.c.id].stage).toBe("settled");
    const f = oathToPlayer(false);
    expect(act(f.s, "settle", { case: f.c.id, amount_grains: 400 }).state.cases[f.c.id].stage).toBe("settled");
  });
});

describe("fines (§11.6)", () => {
  it("pay_fine pays what is owed; the rest is collected at dawn from silver, stored goods, then a qiptum debt to the court", () => {
    let s = at(start(), { place: "place.ningublaga", day: 0, watch: "morning" });
    const c = openCase(ctxOf(s), { claimant: "person.iddin", defendant: "player", kind: "debt", grains: 9000, statement_true: true });
    at(s, { place: "place.ningublaga", day: 1, watch: "morning" });
    s = act(s, "appear", { case: c.id, evidence: [], witnesses: [] }).state;
    s = act(s, "refuse_oath", { case: c.id }).state;
    expect(rejectCode(s, "pay_fine", { case: c.id, amount_grains: 99999 })).toBe("not_enough_silver");
    s = act(s, "pay_fine", { case: c.id, amount_grains: 1000 }).state;
    expect(s.cases[c.id].fine_paid).toBe(1000);
    s = waitW(s, 6);
    const cs = s.cases[c.id];
    expect(cs.fine_paid).toBe(9000);
    expect(s.player.silver_grains).toBe(0);
    const courtDebt = Object.values(s.debts).find((d) => d.creditor === "world:court")!;
    expect(courtDebt).toMatchObject({ debtor: "player", loan_type: "qiptum" });
    expectLedgerBalanced(s);
  });
});

describe("default and excuse (§11.2)", () => {
  it("a player absent from the session loses by default once it is over", () => {
    let s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    const c = openCase(ctxOf(s), { claimant: "person.iddin", defendant: "player", kind: "debt", grains: 500, statement_true: false });
    s = waitW(s, 14);
    expect(s.cases[c.id].verdict).toBe("claimant");
  });

  it("a grievously ill player is excused once: the case moves to the next session", () => {
    let s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    const c = openCase(ctxOf(s), { claimant: "person.iddin", defendant: "player", kind: "debt", grains: 500, statement_true: false });
    s.player.conditions.push({ kind: "grievous", days_left: 9, since: 0 });
    s = waitW(s, 14);
    expect(s.cases[c.id].session_day).toBe(4);
    expect(s.cases[c.id].verdict).toBeNull();
  });
});

describe("capital charges (§11.6, §19.3)", () => {
  it("detains the player at the judges; only the detained actions are possible; at the session he is heard; proven, he dies", () => {
    let s = at(start(), { place: "place.scribe_house", day: 0, watch: "evening" });
    const ctx = ctxOf(s);
    const d = { id: "x" };
    void d;
    const c = openCase(ctx, { claimant: "person.ubar", defendant: "player", kind: "kill", grains: null, capital: true, statement_true: true });
    // two witnesses who know the deed
    s.deeds.deed_k = { id: "deed_k", kind: "kill", actor: "player", victim: "person.ubar_son", place: null, district: "district.old_quarter", t: s.t, witnesses: ["person.wit_a", "person.wit_b"], known_by: ["person.wit_a", "person.wit_b"], public_in: [], deltas: {} };
    s.cases[c.id].deed = "deed_k";
    expect(s.player.detained).toMatchObject({ venue: "judges", case: c.id });
    expect(rejectCode(s, "travel", { district: "district.karum" })).toBe("detained");
    s = waitW(s, 3);
    expect(s.phase).toBe("ended");
    expect(s.epilogue?.cause).toBe("death_sentence");
  });

  it("composition of a mina is accepted with 5000 bp (court.composition) and frees the player", () => {
    const s = at(start(), { place: "place.scribe_house", day: 0, watch: "evening" });
    s.player.silver_grains = 11000;
    s.ledger.silver.player = 11000;
    s.ledger.silver.world -= 11000 - 5760;
    const c = openCase(ctxOf(s), { claimant: "person.ubar", defendant: "player", kind: "kill", grains: null, capital: true, statement_true: true });
    flags = { "court.composition": 10000 };
    const r = act(s, "settle", { case: c.id, amount_grains: 10800 });
    flags = {};
    expect(r.state.cases[c.id].stage).toBe("settled");
    expect(r.state.player.detained).toBeNull();
    flags = { "court.composition": 0 };
    expect(act(s, "settle", { case: c.id, amount_grains: 10800 }).state.cases[c.id].stage).toBe("summoned");
    flags = {};
  });
});

describe("the creditor's suit after a default (§9.4)", () => {
  it("a defaulted debt of the player's brings a summons at the next dawn", () => {
    let s = at(start(), { place: "place.scribe_house", day: 0, watch: "night" });
    const ctx = ctxOf(s);
    const d = createDebt(ctx, { creditor: "person.iddin", debtor: "player", kind: "silver", principal: 360, loan_type: "hubullum", due: { month: 7, year: 10 }, tablet: null });
    d.status = "defaulted";
    const r = act(s, "wait", { watches: 1 });
    s = r.state;
    const c = Object.values(s.cases)[0];
    expect(c).toMatchObject({ claimant: "person.iddin", defendant: "player", stage: "summoned" });
    expect(lessons(r.events)).toContain("lesson.first_summons");
  });
});

describe("a tablet of no claim bars a new suit on the same matter", () => {
  it("dismissed while the defendant holds it", () => {
    const { s, c, t } = filed();
    // ubar holds a no-claim tablet on this matter
    const ctx = ctxOf(s);
    const slots = fillSlots(ctx, "tablet.no_claim", {}, { a: "player", b: "person.ubar", witnesses: ["person.elder_a"] });
    writeTablet(ctx, { template: "tablet.no_claim", slots, holder: "person.ubar", clauses: [`matter:tablet:${t.id}`] });
    const r = act(s, "appear", { case: c.id, evidence: [t.id], witnesses: [] });
    expect(r.state.cases[c.id].verdict).toBe("dismissed");
    expect(idx.templates.has("tablet.no_claim")).toBe(true);
  });
});

describe("other ways disputes arise against the player (§11.1)", () => {
  it("detected false weights: the counterparty sues for three times the cheated sum", () => {
    let s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    s.market.trades.push({ seq: 0, day: 0, person: "person.iddin", good: "good.barley", side: "sell", short_grains: 0, checked: false, player_cheat_grains: 40, detected: true });
    s = act(s, "wait", { watches: 1 }).state;
    const c = Object.values(s.cases).find((x) => x.claim.kind === "false_weights")!;
    expect(c).toMatchObject({ claimant: "person.iddin", defendant: "player", claim: { amount: 40 } });
    at(s, { place: "place.gate_of_nanna", day: 2, watch: "morning" });
    s.player.standing.ward = -20;
    s = act(s, "appear", { case: c.id, evidence: [], witnesses: [] }).state;
    if (s.cases[c.id].stage === "oath_ordered") s = act(s, "refuse_oath", { case: c.id }).state;
    expect(s.cases[c.id].fine_grains).toBe(120);
  });

  it("a deed carrying a charge that reaches an official brings the charge, once (chargeIfOfficial, called by the spread)", () => {
    const s = start(7);
    s.deeds.deed_q = { id: "deed_q", kind: "kill", actor: "player", victim: "person.meek", place: null, district: "district.old_quarter", t: 0, witnesses: [], known_by: ["person.wit_a"], public_in: [], deltas: {}, charge: { kind: "kill", grains: 0, capital: true, claimant: "person.thug" } };
    chargeIfOfficial(ctxOf(s), "deed_q", "person.wit_b");
    expect(s.deeds.deed_q.case ?? null).toBeNull();
    chargeIfOfficial(ctxOf(s), "deed_q", "person.elder_b");
    const c = s.cases[s.deeds.deed_q.case!];
    expect(c).toMatchObject({ claimant: "person.thug", defendant: "player", capital: true });
    chargeIfOfficial(ctxOf(s), "deed_q", "person.soldier_a");
    expect(Object.keys(s.cases)).toHaveLength(1);
    expect(stream).toBeTruthy();
  });
});
