// §9 credit: loan types and the worked examples, making a loan (§9.2), pledges (§9.3), ability to pay
// (§9.4), default, extension and forgiveness (§9.5); §17.4 lend, borrow, collect, repay, extend,
// forgive, forfeit_pledge, set_work, release; the credit view.
import { describe, expect, it } from "vitest";
import { idx, start, at, act, rejectCode, types, lessons, view, expectLedgerBalanced } from "./harness.ts";
import { createDebt, owedAtStart, resolveDue } from "../../../../src/back-to-ur/engine/systems/credit.ts";
import type { Ctx } from "../../../../src/back-to-ur/engine/context.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";
import type { ActionParams } from "../../../../src/back-to-ur/engine/types/actions.ts";

const ctx = (s: GameState): Ctx => ({ idx, state: s, events: [] });
const scribe = (day = 0) => at(start(), { place: "place.scribe_house", day, watch: "morning" });
const LEND: ActionParams["lend"] = { person: "person.ubar", kind: "silver", amount: 360, loan_type: "hubullum", due: { month: 10, year: 10 } };
const carryBarley = (s: GameState, qty: number) => {
  s.inventory.push({ lot: `lot_${300 + s.inventory.length}`, good: "good.barley", qty, where: "carried", acquired_day: 0 });
  s.ledger.barley.player += qty;
  s.ledger.barley.world -= qty;
};
/** Jump to dawn of a day (crossing that dawn so the month-start hooks run). */
const toDawn = (s: GameState, day: number) => {
  at(s, { day: day - 1, watch: "night" });
  s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
  return act(s, "wait", { watches: 1 }).state;
};

describe("loan types and amounts (§9.1)", () => {
  it("the worked examples: 10 shekels hubullum → 2,160; 1 gur barley hubullum → 400; qiptum adds its penalty only when late", () => {
    expect(owedAtStart("silver", "hubullum", 1800)).toBe(2160);
    expect(owedAtStart("barley", "hubullum", 300)).toBe(400);
    expect(owedAtStart("silver", "qiptum", 1800)).toBe(1800);
    expect(owedAtStart("silver", "simple", 1800)).toBe(1800);
    expect(owedAtStart("silver", "partnership", 1800, 30)).toBe(2340);
  });

  it("harvest is month II of the next spring; a due month must be ahead and within 12 months", () => {
    const c = ctx(start());
    expect(resolveDue(c, "harvest")).toEqual({ month: 2, year: 11 });
    expect(resolveDue(c, { month: 8, year: 10 })).toEqual({ month: 8, year: 10 });
    expect(() => resolveDue(c, { month: 7, year: 10 })).toThrow();
    expect(() => resolveDue(c, { month: 9, year: 11 })).toThrow();
    expect(resolveDue(ctx(at(start(), { day: 26 })), "harvest")).toEqual({ month: 2, year: 12 });
  });

  it("an unpaid qiptum loan owes its penalty from the due check on: 10 shekels → 2,160", () => {
    let s = start();
    const c = ctx(s);
    const d = createDebt(c, { creditor: "player", debtor: "person.ubar", kind: "silver", principal: 1800, loan_type: "qiptum", due: { month: 8, year: 10 }, tablet: null });
    s = toDawn(c.state, 4); // IX/1: VIII has ended
    expect(s.debts[d.id]).toMatchObject({ owed: 2160, penalty_applied: true });
  });
});

describe("lend (§9.2)", () => {
  it("writes a sealed, enveloped tablet with two scribe-supplied witnesses; moves the silver; charges the fees", () => {
    const s = scribe();
    const r = act(s, "lend", LEND);
    const t = Object.values(r.state.tablets).find((x) => x.kind === "loan")!;
    expect(t).toMatchObject({
      template: "tablet.silver_loan", holder: "player", location: "held", loan_type: "hubullum", condition: "intact",
      parties: { creditor: "player", debtor: "person.ubar" }, witnesses: ["person.awil_ilim", "person.wit_a"],
      envelope: { present: true, intact: true, matches_inner: true }, due: { month: 10, year: 10 },
      sums: { silver_grains: 360, barley_sila: 0, goods: [] }, date: { yearname: "yearname.si10", month: 8, day: 1 },
    });
    expect(t.clauses).toEqual(expect.arrayContaining(["after_decree", "interest"]));
    expect(t.seals.map((x) => x.owner)).toEqual(["person.ubar", "person.awil_ilim", "person.wit_a"]);
    expect(r.state.player.silver_grains).toBe(5760 - 360 - 18 - 6);
    expect(r.state.people["person.ubar"].savings_grains).toBe(400 + 360);
    const d = Object.values(r.state.debts)[0];
    expect(d).toMatchObject({ creditor: "player", debtor: "person.ubar", principal: 360, owed: 432, status: "open", tablet: t.id });
    expect(types(r.events)).toEqual(expect.arrayContaining(["loan_written", "tablet_received"]));
    expect(lessons(r.events)).toEqual(expect.arrayContaining(["lesson.first_loan_made", "lesson.first_tablet_written", "lesson.first_envelope"]));
    expect(r.state.t).toBe(s.t + 6);
    expectLedgerBalanced(r.state);
  });

  it("named witnesses present cost nothing", () => {
    const r = act(scribe(), "lend", { ...LEND, witnesses: ["person.wit_a", "person.wit_b"] });
    expect(r.state.player.silver_grains).toBe(5760 - 360 - 18);
    expect(Object.values(r.state.tablets).find((x) => x.kind === "loan")!.witnesses).toEqual(["person.wit_a", "person.wit_b"]);
  });

  it("rejects: no scribe, debtor absent, NPC who does not need it, no silver, bad due, bad witnesses", () => {
    const s = scribe();
    const toll = at(start(), { place: "place.toll_station", day: 0, watch: "morning" });
    expect(rejectCode(toll, "lend", { ...LEND, person: "person.ipiq_marduk" })).toBe("no_scribe");
    expect(rejectCode(s, "lend", { ...LEND, person: "person.forger" })).toBe("not_here");
    expect(rejectCode(s, "lend", { ...LEND, person: "person.iddin" })).toBe("refused");
    expect(rejectCode(s, "lend", { ...LEND, amount: 9000 })).toBe("not_enough_silver");
    expect(rejectCode(s, "lend", { ...LEND, due: { month: 7, year: 10 } })).toBe("bad_params");
    expect(rejectCode(s, "lend", { ...LEND, witnesses: ["person.wit_a", "person.forger"] })).toBe("no_witnesses");
    expect(rejectCode(s, "lend", { ...LEND, witnesses: ["person.wit_a"] })).toBe("no_witnesses");
    expect(rejectCode(s, "lend", { ...LEND, clauses: ["nonsense"] })).toBe("bad_params");
  });

  it("barley is lent as qiptum by default form (interest-free, one-third if late), from carried barley", () => {
    const s = scribe();
    carryBarley(s, 300);
    const r = act(s, "lend", { person: "person.ubar", kind: "barley", amount: 300, loan_type: "qiptum", due: "harvest" });
    const d = Object.values(r.state.debts)[0];
    expect(d).toMatchObject({ kind: "barley", owed: 300, due: { month: 2, year: 11 } });
    expect(Object.values(r.state.tablets).find((x) => x.kind === "loan")!.template).toBe("tablet.barley_loan");
    expect(r.state.people["person.ubar"].barley_sila).toBe(600);
    expectLedgerBalanced(r.state);
  });

  it("takes a dependant as a pledge: they move to the player's house (§9.3)", () => {
    const r = act(scribe(), "lend", { ...LEND, pledge: { person: "person.ubar_son" } });
    expect(Object.values(r.state.pledges)).toMatchObject([{ kind: "person", ref: "person.ubar_son", holder: "player" }]);
    expect(r.state.people["person.ubar_son"].pledged_to_player).toBe(true);
    expect(types(r.events)).toContain("pledge_taken");
    expect(lessons(r.events)).toContain("lesson.first_pledge");
    const slave = act(scribe(), "lend", { ...LEND, pledge: { person: "person.ubar_slave" } });
    expect(Object.values(slave.state.pledges)[0].kind).toBe("slave");
    expect(rejectCode(scribe(), "lend", { ...LEND, pledge: { person: "person.wit_a" } })).toBe("bad_params");
    const field = act(scribe(), "lend", { ...LEND, pledge: { field: "place.barley_field" } });
    expect(Object.values(field.state.pledges)[0]).toMatchObject({ kind: "field", ref: "place.barley_field" });
  });
});

describe("borrow (§9.2)", () => {
  it("an NPC lends against a pledged lot when the player's merchants band is unknown or better", () => {
    const s = scribe();
    expect(rejectCode(s, "borrow", { person: "person.iddin", kind: "silver", amount: 900, loan_type: "hubullum", due: { month: 11, year: 10 } })).toBe("refused");
    const r = act(s, "borrow", { person: "person.iddin", kind: "silver", amount: 900, loan_type: "hubullum", due: { month: 11, year: 10 }, pledge: { lot: "lot_1" } });
    expect(r.state.player.silver_grains).toBe(5760 + 900 - 18 - 6);
    const d = Object.values(r.state.debts)[0];
    expect(d).toMatchObject({ creditor: "person.iddin", debtor: "player", owed: 1080, pledge: { kind: "object", ref: "lot_1" } });
    const t = r.state.tablets[d.tablet!];
    expect(t).toMatchObject({ holder: "person.iddin", location: "held" });
    expect(r.state.inventory.find((l) => l.lot === "lot_1")).toMatchObject({ pledged_to: "person.iddin", where: "place:place.iddin_house" });
    expect(lessons(r.events)).toContain("lesson.first_loan_taken");
    // the pledged lot cannot be sold or used
    const m = at(structuredClone(r.state), { place: "place.quay_market" });
    expect(rejectCode(m, "sell", { good: "good.tin", qty: 1, haggle: 0, weights: "theirs" })).toBe("not_enough_goods");
    const sus = scribe();
    sus.player.standing.merchants = -30;
    expect(rejectCode(sus, "borrow", { person: "person.iddin", kind: "silver", amount: 900, loan_type: "hubullum", due: { month: 11, year: 10 }, pledge: { lot: "lot_1" } })).toBe("refused");
    expectLedgerBalanced(r.state);
  });
});

describe("collect (§9.4)", () => {
  const lent = () => act(scribe(), "lend", LEND).state;
  const tab = (s: GameState) => Object.values(s.debts)[0].tablet!;

  it("not before the due date", () => {
    expect(rejectCode(lent(), "collect", { tablet: tab(lent()) })).toBe("not_due");
  });

  it("a debtor with savings pays in full; the tablet is settled, a receipt goes to the debtor, the deed is lawful collection", () => {
    let s = lent();
    s = toDawn(s, 12); // XI/1: X has ended
    s.people["person.ubar"].savings_grains = 2000;
    s.ledger.silver["person:person.ubar"] = 2000;
    s.ledger.silver.world = -Object.entries(s.ledger.silver).filter(([k]) => k !== "world").reduce((a, [, v]) => a + v, 0);
    s = at(s, { place: "place.scribe_house", watch: "morning" });
    const before = s.player.silver_grains;
    const r = act(s, "collect", { tablet: tab(s) });
    expect(r.state.player.silver_grains).toBe(before + 432);
    const d = Object.values(r.state.debts)[0];
    expect(d.status).toBe("paid");
    expect(r.state.tablets[tab(s)].status).toBe("settled");
    expect(Object.values(r.state.tablets).some((t) => t.kind === "receipt" && t.holder === "person.ubar")).toBe(true);
    expect(types(r.events)).toContain("payment");
    expect(lessons(r.events)).toContain("lesson.first_payment_received");
    expect(Object.values(r.state.deeds).map((x) => x.kind)).toContain("collect_sound");
    expect(r.state.t).toBe(s.t + 2);
    expectLedgerBalanced(r.state);
  });

  it("a debtor with half pays half and asks for time; one with less defaults", () => {
    let s = toDawn(lent(), 12);
    s = at(s, { place: "place.scribe_house", watch: "morning" });
    const set = (x: GameState, savings: number) => {
      const delta = savings - x.people["person.ubar"].savings_grains;
      x.people["person.ubar"].savings_grains = savings;
      x.ledger.silver["person:person.ubar"] = savings;
      x.ledger.silver.world -= delta;
    };
    const half = structuredClone(s);
    set(half, 150 + 216); // expenses 150 kept back; 216 = half of 432
    const r = act(half, "collect", { tablet: tab(s) });
    expect(Object.values(r.state.debts)[0]).toMatchObject({ paid: 216, status: "due" });
    const poor = structuredClone(s);
    set(poor, 150 + 100);
    const p = act(poor, "collect", { tablet: tab(s) });
    expect(Object.values(p.state.debts)[0].status).toBe("defaulted");
    expect(types(p.events)).toContain("default");
    expect(lessons(p.events)).toContain("lesson.first_default");
  });

  it("collecting at the debtor's home works when he is not present", () => {
    let s = toDawn(lent(), 12);
    s = at(s, { place: "place.ubar_house", watch: "morning" });
    const r = act(s, "collect", { tablet: tab(s) });
    expect(types(r.events)).toEqual(expect.arrayContaining(["payment"]));
    const away = at(structuredClone(s), { place: "place.toll_station" });
    expect(rejectCode(away, "collect", { tablet: tab(s) })).toBe("not_here");
  });

  it("a legally void tablet is refused with the debtor's reason (here: a broken tablet)", () => {
    let s = toDawn(lent(), 12);
    s = at(s, { place: "place.scribe_house", watch: "morning" });
    s.tablets[tab(s)].condition = "broken";
    const r = act(s, "collect", { tablet: tab(s) });
    expect(Object.values(r.state.debts)[0].paid).toBe(0);
    expect(types(r.events)).toContain("said");
  });
});

describe("repay, extend, forgive (§9.5)", () => {
  const borrowed = () =>
    act(scribe(), "borrow", { person: "person.iddin", kind: "silver", amount: 900, loan_type: "hubullum", due: { month: 11, year: 10 }, pledge: { lot: "lot_1" } }).state;

  it("repay in part and in full; the tablet comes back settled, the pledge comes home; on time is a deed", () => {
    let s = borrowed();
    const t = Object.values(s.debts)[0].tablet!;
    s = act(s, "repay", { tablet: t, amount: 500 }).state;
    expect(Object.values(s.debts)[0].paid).toBe(500);
    const r = act(s, "repay", { tablet: t, amount: 580, receipt: true });
    expect(Object.values(r.state.debts)[0].status).toBe("paid");
    expect(r.state.tablets[t]).toMatchObject({ holder: "player", status: "settled" });
    expect(r.state.inventory.find((l) => l.lot === "lot_1")).toMatchObject({ where: "house", pledged_to: null });
    expect(Object.values(r.state.tablets).some((x) => x.kind === "receipt" && x.holder === "player")).toBe(true);
    expect(Object.values(r.state.deeds).map((x) => x.kind)).toContain("repay_on_time");
    expect(r.state.player.silver_grains).toBe(5760 + 900 - 24 - 1080 - 18);
    expectLedgerBalanced(r.state);
    expect(rejectCode(at(structuredClone(s), { place: "place.toll_station" }), "repay", { tablet: t, amount: 10 })).toBe("not_here");
  });

  it("extend sets a new due month; a hubullum loan adds floor(principal × rate × months / 12)", () => {
    const s = act(scribe(), "lend", { ...LEND, amount: 1800 } as ActionParams["lend"]);
    // ubar would not need 1800? he has 250 available: he does
    const t = Object.values(s.state.debts)[0].tablet!;
    const r = act(s.state, "extend", { tablet: t, months: 3 });
    expect(Object.values(r.state.debts)[0]).toMatchObject({ owed: 2160 + 90, due: { month: 1, year: 11 } });
    expect(types(r.events)).toContain("extended");
  });

  it("forgive breaks the tablet; forgiving a muškēnum is a deed (ward +5, merchants −1, temple +2)", () => {
    const s = act(scribe(), "lend", LEND).state;
    const t = Object.values(s.debts)[0].tablet!;
    const r = act(s, "forgive", { tablet: t });
    expect(r.state.tablets[t].condition).toBe("broken");
    expect(Object.values(r.state.debts)[0].status).toBe("forgiven");
    expect(types(r.events)).toEqual(expect.arrayContaining(["forgiven", "tablet_broken"]));
    // present: wit_a, wit_b, ubar (ward) and iddin (a merchants leader)
    expect(r.state.player.standing.ward).toBe(5);
    expect(r.state.player.standing.merchants).toBe(9);
  });
});

describe("pledged people (§9.3)", () => {
  const withSon = () => act(scribe(), "lend", { ...LEND, pledge: { person: "person.ubar_son" } }).state;

  it("light work credits 6 grains a day against the debt; the creditor feeds 2 sila a day", () => {
    let s = act(withSon(), "set_work", { person: "person.ubar_son", level: "light" }).state;
    s = toDawn(s, 1);
    expect(Object.values(s.debts)[0].paid).toBe(6);
    expect(s.inventory.find((l) => l.lot === "lot_2")!.qty).toBe(58);
    expect(s.people["person.ubar_son"].health).toBe(100);
    expectLedgerBalanced(s);
  });

  it("hard work credits 10 and costs health 1 a day; unfed costs 3", () => {
    let s = act(withSon(), "set_work", { person: "person.ubar_son", level: "hard" }).state;
    s.inventory = s.inventory.filter((l) => l.good !== "good.barley");
    s.ledger.barley.world += s.ledger.barley.player;
    s.ledger.barley.player = 0;
    s = toDawn(s, 1);
    expect(Object.values(s.debts)[0].paid).toBe(10);
    // unless he ran away (300 bp)
    if (s.people["person.ubar_son"].pledged_to_player) expect(s.people["person.ubar_son"].health).toBe(96);
  });

  it("set_work and release need a person held by the player", () => {
    expect(rejectCode(scribe(), "set_work", { person: "person.ubar_son", level: "light" })).toBe("unknown_target");
    const r = act(withSon(), "release", { person: "person.ubar_son" });
    expect(r.state.people["person.ubar_son"].pledged_to_player).toBe(false);
    expect(r.state.pledges).toEqual({});
    expect(rejectCode(r.state, "release", { person: "person.ubar_son" })).toBe("unknown_target");
  });

  it("forfeit_pledge of a defaulted slave pledge makes the slave the player's", () => {
    let s = act(scribe(), "lend", { ...LEND, pledge: { person: "person.ubar_slave" } }).state;
    const t = Object.values(s.debts)[0].tablet!;
    expect(rejectCode(s, "forfeit_pledge", { tablet: t })).toBe("not_due");
    Object.values(s.debts)[0].status = "defaulted";
    const r = act(s, "forfeit_pledge", { tablet: t });
    expect(r.state.people["person.ubar_slave"].owned_by_player).toBe(true);
    expect(types(r.events)).toContain("pledge_forfeited");
    s = act(scribe(), "lend", { ...LEND, pledge: { person: "person.ubar_son" } }).state;
    Object.values(s.debts)[0].status = "defaulted";
    expect(rejectCode(s, "forfeit_pledge", { tablet: Object.values(s.debts)[0].tablet! })).toBe("refused");
  });

  it("a pledged field's yield goes to the holder at dawn of III/1", () => {
    let s = act(scribe(), "lend", { ...LEND, due: { month: 3, year: 11 }, pledge: { field: "place.barley_field" } }).state;
    s = toDawn(s, 28); // III/1 Si 11
    expect(s.inventory.filter((l) => l.good === "good.barley").reduce((a, l) => a + l.qty, 0)).toBeGreaterThanOrEqual(3000);
    expectLedgerBalanced(s);
  });
});

describe("the month's budgets and due dates (§9.4, §9.5)", () => {
  it("each NPC household: savings += income − expenses + shock (shock within ±20% of income)", () => {
    const s = toDawn(start(), 4);
    const ubar = s.people["person.ubar"].savings_grains;
    expect(ubar).toBeGreaterThanOrEqual(400 + 50 - 40);
    expect(ubar).toBeLessThanOrEqual(400 + 50 + 40);
    expectLedgerBalanced(s);
  });

  it("the player's unpaid debt defaults: a deed; an NPC creditor extends once if merchants ≥ 20", () => {
    const b = act(scribe(), "borrow", { person: "person.iddin", kind: "silver", amount: 900, loan_type: "hubullum", due: { month: 8, year: 10 }, pledge: { lot: "lot_1" } }).state;
    const s = toDawn(structuredClone(b), 4);
    expect(Object.values(s.debts)[0].status).toBe("defaulted");
    expect(Object.values(s.deeds).map((d) => d.kind)).toContain("default");
    expect(s.player.standing.merchants).toBe(2); // iddin is a merchants leader
    const good = structuredClone(b);
    good.player.standing.merchants = 25;
    const e = toDawn(good, 4);
    expect(Object.values(e.debts)[0]).toMatchObject({ status: "extended", extended_times: 1 });
  });
});

describe("the credit view (§17.2)", () => {
  it("lists the player's loans as creditor and debtor", () => {
    let s = act(scribe(), "lend", LEND).state;
    s = act(s, "borrow", { person: "person.iddin", kind: "silver", amount: 900, loan_type: "hubullum", due: { month: 11, year: 10 }, pledge: { lot: "lot_1" } }).state;
    const v = view(s).credit;
    expect(v).toEqual([
      { tablet: expect.any(String), role: "creditor", counterparty: "person.ubar", due_label: "X/Si 10", owed_grains: 432, status_word: "open", pledge: null },
      { tablet: expect.any(String), role: "debtor", counterparty: "person.iddin", due_label: "XI/Si 10", owed_grains: 1080, status_word: "open", pledge: { kind: "object", ref: "lot_1" } },
    ]);
  });
});
