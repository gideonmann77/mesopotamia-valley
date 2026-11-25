// §10 tablets (states, validity, perception, special documents, forgery) and §13 literacy;
// §17.4 read, ask_reading, open_envelope, break_tablet, hide_tablet, retrieve_tablet,
// request_certificate, commission_forgery, study, tutor.
import { describe, expect, it } from "vitest";
import { idx, start, at, act, rejectCode, types, lessons, view, expectLedgerBalanced } from "./harness.ts";
import { legallyVoid, writeTablet } from "../../../../src/back-to-ur/engine/systems/credit.ts";
import type { Ctx } from "../../../../src/back-to-ur/engine/context.ts";
import type { GameState, Tablet } from "../../../../src/back-to-ur/engine/types/state.ts";

const ctx = (s: GameState): Ctx => ({ idx, state: s, events: [] });
const ALL_SIGNS = [...idx.signs.keys()];
const LEND = { person: "person.ubar", kind: "silver" as const, amount: 360, loan_type: "hubullum" as const, due: { month: 10, year: 10 } };
/** At the scribe's with a freshly written loan tablet held by the player. */
function withLoan(): { s: GameState; tab: string } {
  const s = act(at(start(), { place: "place.scribe_house", day: 0, watch: "morning" }), "lend", LEND).state;
  return { s, tab: Object.values(s.tablets).find((t) => t.kind === "loan")!.id };
}
const signIds = (t: Tablet, sides: string[]) => [...new Set(t.lines.filter((l) => sides.includes(l.side)).flatMap((l) => l.signs.flatMap((x) => (x.sign ? [x.sign] : []))))];

describe("read (§10.4)", () => {
  it("costs no time; inside an intact envelope only the envelope lines can be read", () => {
    const { s, tab } = withLoan();
    s.literacy.known_signs = [...ALL_SIGNS];
    const r = act(s, "read", { tablet: tab });
    expect(r.state.t).toBe(s.t);
    expect(r.state.tablets[tab].facts_read).toEqual({ seal: true });
    const o = act(r.state, "open_envelope", { tablet: tab });
    expect(o.state.tablets[tab].envelope).toEqual({ present: true, intact: false, matches_inner: true });
    expect(types(o.events)).toContain("envelope_opened");
    expect(o.state.t).toBe(r.state.t + 1);
    const r2 = act(o.state, "read", { tablet: tab });
    expect(r2.state.tablets[tab].facts_read).toMatchObject({ sum: true, party: true, due: true, witness: true, seal: true });
    expect(view(r2.state).tablets.find((t) => t.id === tab)!.kind_known).toBe("loan");
    expect(rejectCode(o.state, "open_envelope", { tablet: tab })).toBe("refused");
  });

  it("a tablet with nothing readable fires first_unreadable_tablet; one held by an absent person cannot be read", () => {
    const { s, tab } = withLoan();
    s.literacy.known_signs = [];
    expect(act(s, "read", { tablet: tab }).state.lessons.fired).toContain("first_unreadable_tablet");
    s.tablets[tab].holder = "person.forger";
    expect(rejectCode(s, "read", { tablet: tab })).toBe("unknown_target");
    s.tablets[tab].holder = "person.awil_ilim"; // shown by someone present
    expect(() => act(s, "read", { tablet: tab })).not.toThrow();
  });

  it("reading a pre-edict date line fires first_pre_edict_tablet; a rebel date first_rebel_date", () => {
    const { s } = withLoan();
    s.literacy.known_signs = [...ALL_SIGNS];
    const c = ctx(s);
    const t = writeTablet(c, {
      template: "tablet.simple_loan", holder: "player", date: { yearname: "yearname.si7", month: 12, day: 8 },
      slots: { amount: 180, party_a: "person.iddin", party_b: "person.ubar", due_month: 2, witness_1: "person.wit_a", witness_2: "person.wit_b" },
      loan_type: "simple", due: { month: 2, year: 9 },
    });
    // the fixture template has no date line; add one
    t.lines.push({ side: "reverse", fact: "date", signs: [{ sign: "sign.mu" }], translit: "MU", translation: "Year of Iluni." });
    const r = act(c.state, "read", { tablet: t.id });
    expect(r.state.lessons.fired).toContain("first_pre_edict_tablet");
    t.date.yearname = "yearname.iluni_1";
    expect(act(c.state, "read", { tablet: t.id }).state.lessons.fired).toContain("first_rebel_date");
  });

  it("seals: matches_seen is null for an unseen owner, true for a genuine seal of a seen owner, false for a false one", () => {
    const { s, tab } = withLoan();
    // writing the loan before them shows the player the seals of debtor and witnesses
    expect(s.player.seals_seen).toEqual(expect.arrayContaining(["person.ubar", "person.awil_ilim", "person.wit_a"]));
    s.tablets[tab].seals.push({ owner: "person.iddin", formula: "x", genuine: false, signs: [] });
    let v = view(s).tablets.find((t) => t.id === tab)!;
    expect(v.seals.map((x) => x.matches_seen)).toEqual([true, true, true, null]);
    s.player.seals_seen.push("person.iddin");
    v = view(s).tablets.find((t) => t.id === tab)!;
    expect(v.seals.at(-1)!.matches_seen).toBe(false);
  });
});

describe("ask_reading (§10.4, §13.1)", () => {
  it("a scribe reads aloud for his fee: heard lines, +1 exposure per distinct sign, known at 3", () => {
    const { s, tab } = withLoan();
    s.tablets[tab].envelope.intact = false;
    s.literacy.known_signs = [];
    let r = act(s, "ask_reading", { tablet: tab, person: "person.awil_ilim" });
    expect(r.state.player.silver_grains).toBe(s.player.silver_grains - 10);
    expect(r.state.t).toBe(s.t + 6);
    const t = r.state.tablets[tab];
    expect(t.heard.length).toBe(t.lines.length);
    expect(t.heard.every((h) => h.from === "person.awil_ilim")).toBe(true);
    expect(types(r.events)).toContain("reading_heard");
    expect(lessons(r.events)).toContain("lesson.first_reading_heard");
    const ids = signIds(t, ["obverse", "reverse", "envelope"]);
    expect(Object.keys(r.state.literacy.exposure).sort()).toEqual([...ids].sort());
    expect(view(r.state).tablets.find((x) => x.id === tab)!.lines[0].heard).toEqual({ from: "person.awil_ilim", text: t.lines[0].translation });
    r = act(r.state, "ask_reading", { tablet: tab, person: "person.awil_ilim" });
    r = act(r.state, "ask_reading", { tablet: tab, person: "person.awil_ilim" });
    expect(r.state.literacy.known_signs.sort()).toEqual([...ids].sort());
    expect(types(r.events)).toContain("sign_learned");
    expect(r.state.lessons.fired).toContain("first_sign_learned");
    expectLedgerBalanced(r.state);
  });

  it("only a scribe or a priest reads; a dishonest reader paid by another party misstates the sum", () => {
    const { s, tab } = withLoan();
    expect(rejectCode(s, "ask_reading", { tablet: tab, person: "person.wit_a" })).toBe("refused");
    expect(rejectCode(s, "ask_reading", { tablet: tab, person: "person.priest" })).toBe("not_here");
    s.tablets[tab].envelope.intact = false;
    s.people["person.awil_ilim"].bribed.push("paid_by:person.ubar");
    expect(act(s, "ask_reading", { tablet: tab, person: "person.awil_ilim" }).state.tablets[tab].heard.find((h) => h.line === 0)!.text)
      .toBe(s.tablets[tab].lines[0].translation); // honest reader (80)
    s.people["person.awil_ilim"] = { ...s.people["person.awil_ilim"] };
    const dishonest = structuredClone(s);
    (idx.people.get("person.awil_ilim")!.traits as { honesty: number }).honesty = 20;
    try {
      const h = act(dishonest, "ask_reading", { tablet: tab, person: "person.awil_ilim" }).state.tablets[tab].heard;
      const sumLine = dishonest.tablets[tab].lines.findIndex((l) => l.fact === "sum");
      expect(h.find((x) => x.line === sumLine)!.text).not.toBe(dishonest.tablets[tab].lines[sumLine].translation);
    } finally {
      (idx.people.get("person.awil_ilim")!.traits as { honesty: number }).honesty = 80;
    }
  });
});

describe("break, hide, retrieve (§10.1)", () => {
  it("break_tablet breaks a held tablet at once; a broken loan is legally void", () => {
    const { s, tab } = withLoan();
    const r = act(s, "break_tablet", { tablet: tab });
    expect(r.state.tablets[tab].condition).toBe("broken");
    expect(r.state.t).toBe(s.t);
    expect(types(r.events)).toContain("tablet_broken");
    expect(legallyVoid(ctx(r.state), r.state.tablets[tab])).toBe("broken");
  });

  it("hide and retrieve at the house", () => {
    const { s, tab } = withLoan();
    expect(rejectCode(s, "hide_tablet", { tablet: tab })).toBe("not_here");
    const home = at(s, { place: s.player.home, district: idx.places.get(s.player.home)!.district });
    const h = act(home, "hide_tablet", { tablet: tab });
    expect(h.state.tablets[tab]).toMatchObject({ location: "hidden", kept_at: "house" });
    expect(view(h.state).tablets.find((t) => t.id === tab)!.state_word).toBe("hidden");
    const r = act(h.state, "retrieve_tablet", { tablet: tab });
    expect(r.state.tablets[tab]).toMatchObject({ location: "held", holder: "player", kept_at: null });
    expect(rejectCode(r.state, "retrieve_tablet", { tablet: tab })).toBe("unknown_target");
  });
});

describe("validity (§9.6)", () => {
  const loan = (c: Ctx, yearname: string, clauses: string[] = []) => writeTablet(c, {
    template: "tablet.silver_loan", holder: "player", date: { yearname, month: 2, day: 1 },
    slots: { amount: 180, party_a: "player", party_b: "person.ubar", due_month: 2, witness_1: "person.wit_a", witness_2: "person.wit_b" },
    loan_type: "hubullum", due: { month: 2, year: 9 }, witnesses: ["person.wit_a"], clauses,
  });

  it("rule 2: a pre-edict hubullum loan without after_decree is void only when the edict ran at Ur", () => {
    const c = ctx(withLoan().s);
    const t = loan(c, "yearname.si7");
    c.state.hidden.climate.edict_at_ur = true;
    expect(legallyVoid(c, t)).toBe("edict");
    expect(legallyVoid(c, loan(c, "yearname.si7", ["after_decree"]))).toBe(null);
    expect(legallyVoid(c, loan(c, "yearname.si10"))).toBe(null);
    c.state.hidden.climate.edict_at_ur = false;
    expect(legallyVoid(c, t)).toBe(null);
  });

  it("rule 3: a renewal of a void debt is judged as the original under look_through", () => {
    const c = ctx(withLoan().s);
    c.state.hidden.climate.edict_at_ur = true;
    const orig = loan(c, "yearname.si7");
    const ren = loan(c, "yearname.si10", ["after_decree", `renewal_of:${orig.id}`]);
    c.state.hidden.climate.renewals = "look_through";
    expect(legallyVoid(c, ren)).toBe("renewal");
    c.state.hidden.climate.renewals = "new_debt";
    expect(legallyVoid(c, ren)).toBe(null);
  });

  it("rule 4: rebel palace grants under crown review; rule 5: rebel dates doubted with no witness alive", () => {
    const c = ctx(withLoan().s);
    const t = loan(c, "yearname.iluni_1", ["rebel_palace"]);
    c.state.hidden.climate.crown_review = "reviewed";
    expect(legallyVoid(c, t)).toBe("crown_review");
    c.state.hidden.climate.crown_review = "left";
    c.state.hidden.climate.rebel_dates = "doubted";
    expect(legallyVoid(c, t)).toBe(null);
    c.state.people["person.wit_a"].alive = false;
    expect(legallyVoid(c, t)).toBe("rebel_doubted");
    c.state.hidden.climate.rebel_dates = "accepted";
    expect(legallyVoid(c, t)).toBe(null);
  });
});

describe("request_certificate (§10.2)", () => {
  it("before the elders in session, with two witnesses present, declares the tablet void", () => {
    const b = act(at(start(), { place: "place.scribe_house", day: 0, watch: "morning" }), "borrow",
      { person: "person.iddin", kind: "silver", amount: 900, loan_type: "hubullum", due: { month: 11, year: 10 }, pledge: { lot: "lot_1" } }).state;
    const ref = Object.values(b.debts)[0].tablet!;
    const gate = at(structuredClone(b), { place: "place.gate_of_nanna", day: 0, watch: "morning" });
    const r = act(gate, "request_certificate", { tablet_ref: ref, witnesses: ["person.elder_a", "person.elder_b"] });
    const cert = Object.values(r.state.tablets).find((t) => t.kind === "lost_certificate")!;
    expect(cert).toMatchObject({ holder: "player", witnesses: ["person.elder_a", "person.elder_b"] });
    expect(legallyVoid(ctx(r.state), r.state.tablets[ref])).toBe("lost_certificate");
    expect(r.state.t).toBe(gate.t + 6);
    expect(types(r.events)).toContain("tablet_received");
    expect(rejectCode(at(structuredClone(b), { place: "place.gate_of_nanna", day: 1, watch: "morning" }), "request_certificate", { tablet_ref: ref, witnesses: ["person.elder_a", "person.elder_b"] })).toBe("session_closed");
    expect(rejectCode(gate, "request_certificate", { tablet_ref: ref, witnesses: ["person.elder_a"] })).toBe("no_witnesses");
    expect(rejectCode(gate, "request_certificate", { tablet_ref: "tab_999", witnesses: ["person.elder_a", "person.elder_b"] })).toBe("unknown_target");
  });
});

describe("commission_forgery (§10.3)", () => {
  const forge = (seed: number) => {
    const s = at(start(), { place: "place.forger_house", day: 0, watch: "morning" });
    s.seed = seed;
    return act(s, "commission_forgery", {
      person: "person.forger", template: "tablet.silver_loan",
      slots: { amount: 1800, party_a: "player", party_b: "person.iddin", due_month: 2, witness_1: "person.wit_a", witness_2: "person.wit_b", yearname: "yearname.iluni_1", month: 12, day: 8 },
    });
  };

  it("costs 2 shekels and 2 moments; the forged tablet is handed over the next dawn, with 1–2 hidden tells", () => {
    const r = forge(1);
    expect(r.state.player.silver_grains).toBe(5760 - 360);
    expect(r.state.t).toBe(at(start(), { place: "place.forger_house", day: 0, watch: "morning" }).t + 2);
    const t = Object.values(r.state.tablets).find((x) => x.authenticity === "forged")!;
    expect(t).toMatchObject({ holder: "person.forger", ready_day: 1, date: { yearname: "yearname.iluni_1", month: 12, day: 8 } });
    expect(t.tells.length).toBeGreaterThanOrEqual(1);
    expect(t.tells.length).toBeLessThanOrEqual(2);
    let s = at(r.state, { day: 0, watch: "night" });
    s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
    s = act(s, "wait", { watches: 1 }).state;
    expect(s.tablets[t.id]).toMatchObject({ holder: "player", location: "held" });
    expectLedgerBalanced(s);
  });

  it("tells vary with the seed and are drawn from the four kinds", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) for (const x of Object.values(forge(seed).state.tablets).find((t) => t.authenticity === "forged")!.tells) seen.add(x);
    expect([...seen].sort()).toEqual(["bad_year_name", "dead_witness", "fresh_clay", "seal_mismatch"]);
  });

  it("rejects: forger absent, unknown template, bad slots", () => {
    const s = at(start(), { place: "place.forger_house", day: 0, watch: "morning" });
    expect(rejectCode(at(start(), { place: "place.scribe_house" }), "commission_forgery", { person: "person.forger", template: "tablet.silver_loan", slots: {} })).toBe("not_here");
    expect(rejectCode(s, "commission_forgery", { person: "person.forger", template: "tablet.nothing", slots: {} })).toBe("bad_params");
    expect(rejectCode(s, "commission_forgery", { person: "person.forger", template: "tablet.silver_loan", slots: { amount: 5 } })).toBe("bad_params");
  });
});

describe("literacy (§13.1)", () => {
  const school = () => at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });

  it("study teaches the next 3 unknown signs by (tier, order) for the fee and 2 watches", () => {
    const s = school();
    const r = act(s, "study", {});
    expect(r.state.literacy.known_signs.slice(-3)).toEqual(["sign.n20", "sign.n30", "sign.n40"]);
    expect(r.state.player.silver_grains).toBe(5760 - 30);
    expect(r.state.t).toBe(s.t + 12);
    expect(types(r.events).filter((x) => x === "sign_learned").length).toBe(3);
    expect(lessons(r.events)).toContain("lesson.first_sign_learned");
    expect(rejectCode(at(start(), { place: "place.toll_station" }), "study", {})).toBe("not_here");
  });

  it("a low need halves what is taught (min 1)", () => {
    const s = school();
    s.player.needs.satiety = 30;
    s.player.needs.thirst = 100;
    // satiety decays through the 2 watches: the halving looks at needs when the lesson starts
    s.player.needs.fatigue = 20;
    expect(act(s, "study", {}).state.literacy.known_signs.length).toBe(11 + 1);
  });

  it("a tier is reached at 80% of its signs: tier_reached and first_tier_reached", () => {
    let s = school();
    s = act(s, "study", {}).state;
    expect(s.literacy.tiers_reached).toEqual([]);
    s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
    const r = act(s, "study", {});
    expect(r.state.literacy.tiers_reached).toEqual([1]);
    expect(types(r.events)).toContain("tier_reached");
    expect(lessons(r.events)).toContain("lesson.first_tier_reached");
  });

  it("tutor: 20 grains and 1 watch; 2 unknown signs of a named tablet, lowest tier then lowest order first (§3.7)", () => {
    const { s, tab } = withLoan();
    s.tablets[tab].envelope.intact = false; // the inner text is visible to the tutor
    const known = new Set(s.literacy.known_signs);
    const want = signIds(s.tablets[tab], ["obverse", "reverse", "envelope"]).filter((x) => !known.has(x))
      .sort((a, b) => idx.signs.get(a)!.tier - idx.signs.get(b)!.tier || idx.signs.get(a)!.order - idx.signs.get(b)!.order || a.localeCompare(b)).slice(0, 2);
    const r = act(s, "tutor", { person: "person.awil_ilim", tablet: tab });
    expect(r.state.literacy.known_signs.slice(-2)).toEqual(want);
    expect(r.state.player.silver_grains).toBe(s.player.silver_grains - 20);
    expect(r.state.t).toBe(s.t + 6);
    expect(rejectCode(s, "tutor", { person: "person.wit_a", tablet: tab })).toBe("refused");
  });
});
