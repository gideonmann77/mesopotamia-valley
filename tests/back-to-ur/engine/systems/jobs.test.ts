// §18 commissions: offering on talk (one a day, by district and date) and on triggers (errands),
// accept / decline, the instance draws on job/<instance>, investigation answers (§18.2) and clue rows
// (§3.9), demand, seizure lawful and wrongful (§11.5), orders, search, return_job and rewards,
// denounce, deadlines, errand goals, the jobs view section (§17.2).
import { describe, expect, it } from "vitest";
import { idx, start, at, act, rejectCode, lessons, view, expectLedgerBalanced, types } from "./harness_b.ts";
import { whereIs } from "../../../../src/back-to-ur/engine/schedule.ts";
import type { GameState, JobInstance } from "../../../../src/back-to-ur/engine/types/state.ts";

type Truth = "sound" | "void" | "false";
/** A game whose job truths are set (hidden.setup.job_truths, §2.1). */
function game(truths: Record<string, Truth | { truth: Truth; void_reason?: string; false_kind?: string }> = {}, seed = 1, climate?: Partial<GameState["hidden"]["climate"]>) {
  return start(seed, (s) => {
    s.hidden.setup = { job_truths: truths };
    if (climate) Object.assign(s.hidden.climate, climate);
  });
}

/** Talk work to a giver where he is, accept the job; returns the state and instance id. */
function take(s: GameState, giver: string, place: string, day = 0, watch: "morning" | "midday" = "morning") {
  at(s, { place, day, watch });
  let r = act(s, "talk", { person: giver, topic: "work" });
  const inst = Object.values(r.state.jobs).find((j) => j.giver === giver && j.status === "offered")!;
  expect(inst, `offer from ${giver}`).toBeTruthy();
  r = act(r.state, "accept_job", { job: inst.id });
  return { s: r.state, id: inst.id };
}
const J = (s: GameState, id: string): JobInstance => s.jobs[id];

describe("offering (§18.1)", () => {
  it("talk with topic work to a giver offers his available job; first_job_offered fires; one new offer a day", () => {
    const s = at(game(), { place: "place.scribe_house", day: 0, watch: "morning" });
    const r = act(s, "talk", { person: "person.iddin", topic: "work" });
    const inst = Object.values(r.state.jobs)[0];
    expect(inst).toMatchObject({ job: "job.debt_t", status: "offered", giver: "person.iddin" });
    expect(lessons(r.events)).toContain("lesson.first_job_offered");
    expect(types(r.events)).toContain("job_offered");
    // Ubar also gives a job in the old quarter, but not a second offer the same day
    const r2 = act(r.state, "talk", { person: "person.ubar", topic: "work" });
    expect(Object.keys(r2.state.jobs)).toHaveLength(1);
    at(r2.state, { place: "place.scribe_house", day: 1, watch: "morning" });
    const r3 = act(r2.state, "talk", { person: "person.ubar", topic: "work" });
    expect(Object.values(r3.state.jobs).map((j) => j.job)).toContain("job.person_s");
  });

  it("not offered outside its district or before its date", () => {
    const s = at(game(), { place: "place.barracks", day: 0, watch: "morning" });
    const r = act(s, "talk", { person: "person.general", topic: "work" });
    expect(Object.values(r.state.jobs).map((j) => j.job)).toEqual(["job.culprit_s"]); // document_s is from VIII/8
  });

  it("an errand is offered on its trigger and accepted at once; its goal closes it with the reward", () => {
    const s = at(game(), { place: "place.scribe_house", day: 0, watch: "morning" });
    const r = act(s, "talk", { person: "person.wit_a", topic: "greet" });
    // first_meet:person.wit_a offers job.errand_greet, and the greet itself is its goal
    const e = Object.values(r.state.jobs).find((j) => j.job === "job.errand_greet")!;
    expect(e).toMatchObject({ status: "closed", outcome: "recovered" });
    expect(r.state.player.silver_grains).toBe(s.player.silver_grains + 6);
    expectLedgerBalanced(r.state);
  });

  it("accept is refused with three commissions in hand; decline closes an offer", () => {
    const s = game();
    let a = take(s, "person.iddin", "place.scribe_house", 0).s;
    a = take(a, "person.ubar", "place.scribe_house", 1).s;
    a = take(a, "person.awil_ilim", "place.scribe_house", 2).s;
    at(a, { place: "place.barracks", day: 3, watch: "morning" });
    a = act(a, "talk", { person: "person.general", topic: "work" }).state;
    const off = Object.values(a.jobs).find((j) => j.status === "offered")!;
    expect(rejectCode(a, "accept_job", { job: off.id })).toBe("refused");
    expect(act(a, "decline_job", { job: off.id }).state.jobs[off.id]).toMatchObject({ status: "closed", outcome: "abandoned" });
  });
});

describe("the debt instance (§18.1)", () => {
  it("draws target, amount (in lots), truth and facts deterministically; the giver hands over the tablet", () => {
    const a = take(game({}, 3), "person.iddin", "place.scribe_house");
    const b = take(game({}, 3), "person.iddin", "place.scribe_house");
    expect(J(a.s, a.id)).toEqual(J(b.s, b.id));
    const j = J(a.s, a.id);
    expect(j.amount! % 18).toBe(0);
    expect(j.amount!).toBeGreaterThanOrEqual(180);
    expect(j.target).toBeTruthy();
    if (j.tablet) expect(a.s.tablets[j.tablet].holder).toBe("player");
  });

  it("sound: a genuine dated tablet and an open debt; void paid: the debtor holds a receipt; false invented: no tablet", () => {
    const sd = take(game({ "job.debt_t": "sound" }), "person.iddin", "place.scribe_house");
    const js = J(sd.s, sd.id);
    expect(sd.s.tablets[js.tablet!].authenticity).toBe("genuine");
    const vp = take(game({ "job.debt_t": { truth: "void", void_reason: "paid" } }), "person.iddin", "place.scribe_house");
    const jv = J(vp.s, vp.id);
    expect(vp.s.tablets[jv.fact_tablets![0]]).toMatchObject({ kind: "receipt", holder: jv.target });
    const fi = take(game({ "job.debt_t": { truth: "false", false_kind: "invented" } }), "person.iddin", "place.scribe_house");
    expect(J(fi.s, fi.id).tablet).toBeNull();
  });
});

describe("investigation (§18.2)", () => {
  it("ask_witness: a listed witness confirms a sound debt, says it was paid under void/paid, denies a false one", () => {
    const ask = (truth: Parameters<typeof game>[0]) => {
      const t = take(game(truth), "person.iddin", "place.scribe_house");
      const w = t.s.tablets[J(t.s, t.id).tablet!].witnesses[0];
      at(t.s, { place: whereIs(idx, t.s, w, 0, "morning").place, day: 0, watch: "morning" });
      const r = act(t.s, "investigate", { job: t.id, method: "ask_witness", person: w });
      expect(lessons(r.events)).toEqual(expect.arrayContaining(["lesson.first_witness_asked", "lesson.first_clue"]));
      return J(r.state, t.id).dossier.at(-1)!.text;
    };
    expect(ask({ "job.debt_t": "sound" })).toMatch(/saw the silver weighed/);
    expect(ask({ "job.debt_t": { truth: "void", void_reason: "paid" } })).toMatch(/saw it paid/);
    expect(ask({ "job.debt_t": { truth: "false", false_kind: "forged" } })).toMatch(/never witnessed/);
  });

  it("someone with nothing to say gives the neutral line", () => {
    const t = take(game({ "job.debt_t": "sound" }), "person.iddin", "place.scribe_house");
    const r = act(t.s, "investigate", { job: t.id, method: "ask_witness", person: "person.awil_ilim" });
    expect(J(r.state, t.id).dossier[0].text).toBe("awil_ilim knows nothing of it.");
  });

  it("consult_scribe costs the reading fee and a watch, and gives the heard reading", () => {
    const t = take(game({ "job.debt_t": "sound" }), "person.iddin", "place.scribe_house");
    const before = t.s.player.silver_grains, t0 = t.s.t;
    const r = act(t.s, "investigate", { job: t.id, method: "consult_scribe" });
    expect(r.state.player.silver_grains).toBe(before - 10);
    expect(r.state.t - t0).toBe(6);
    expect(J(r.state, t.id).dossier[0].text).toMatch(/^The scribe reads:/);
  });

  it("scripted clue rows: the variant's text for that target; a variant with no text gives the neutral line", () => {
    const sound = take(game({ "job.silver_s": "sound" }), "person.mer_a", "place.quay_market", 0, "midday");
    at(sound.s, { place: "place.scribe_house", day: 0, watch: "afternoon" });
    const r = act(sound.s, "investigate", { job: sound.id, method: "ask_witness", person: "person.wit_a" });
    expect(J(r.state, sound.id).dossier[0].text).toBe("Wit A saw the silver weighed out.");
    const r2 = act(sound.s, "investigate", { job: sound.id, method: "ask_witness", person: "person.wit_b" });
    expect(J(r2.state, sound.id).dossier[0].text).toBe("wit_b knows nothing of it.");
    const voided = take(game({ "job.silver_s": "void" }), "person.mer_a", "place.quay_market", 0, "midday");
    at(voided.s, { place: "place.scribe_house", day: 0, watch: "afternoon" });
    expect(J(act(voided.s, "investigate", { job: voided.id, method: "ask_witness", person: "person.wit_b" }).state, voided.id).dossier[0].text).toBe("Wit B saw it repaid.");
  });

  it("the dossier is in the view, never the truth or the variant", () => {
    const t = take(game({ "job.silver_s": "false" }), "person.mer_a", "place.quay_market", 0, "midday");
    const v = JSON.stringify(view(t.s));
    expect(v).not.toContain("SENTINEL_VARIANT");
    expect(v).not.toMatch(/"truth"/);
    expect(view(t.s).jobs[0]).toMatchObject({ id: t.id, title: "Two shekels", reward: "½ shekel of silver", status: "accepted" });
    expect(view(t.s).jobs[0].markers.map((m) => m.person)).toEqual(["person.mer_a", "person.ubar"]);
  });
});


describe("acting (§18.3, §11.5)", () => {
  it("demand on a sound scripted silver claim: the debtor pays from his means; return_job hands over and pays the reward", () => {
    const t = take(game({ "job.silver_s": "sound" }), "person.mer_a", "place.quay_market", 0, "midday");
    at(t.s, { place: "place.scribe_house", day: 0, watch: "afternoon" });
    let s = act(t.s, "demand", { job: t.id }).state;
    expect(J(s, t.id).recovered_grains).toBe(180); // Ubar has 250 available (400 less 150 expenses): he pays half of 360 (§9.4)
    expect(J(s, t.id).recovered_grains).toBeGreaterThan(0);
    const before = s.player.silver_grains;
    s = act(s, "return_job", { job: t.id, report: "recovered" }).state;
    expect(J(s, t.id)).toMatchObject({ status: "closed", outcome: "recovered" });
    expect(s.player.silver_grains).toBe(before - 180 + 90);
    expectLedgerBalanced(s);
  });

  it("demand on a void claim meets a reason; reporting void closes it without reward", () => {
    const t = take(game({ "job.silver_s": "void" }), "person.mer_a", "place.quay_market", 0, "midday");
    at(t.s, { place: "place.scribe_house", day: 0, watch: "afternoon" });
    const r = act(t.s, "demand", { job: t.id });
    expect(r.events.some((e) => e.type === "said" && /no force/.test(e.text))).toBe(true);
    const c = act(r.state, "return_job", { job: t.id, report: "void" });
    expect(J(c.state, t.id).outcome).toBe("reported_void");
    expect(Object.values(c.state.deeds).some((d) => d.kind === "giver_lost_face" && d.deltas.merchants === -2)).toBe(true);
  });

  it("seize without witnesses or on a false claim is wrongful: a deed and the victim's suit", () => {
    const t = take(game({ "job.silver_s": "false" }), "person.mer_a", "place.quay_market", 0, "midday");
    at(t.s, { place: "place.scribe_house", day: 0, watch: "afternoon" });
    const r = act(t.s, "seize", { job: t.id, target: "goods" });
    expect(r.state.law.seizures[0]).toMatchObject({ lawful: false, victim: "person.ubar" });
    expect(Object.values(r.state.deeds).some((d) => d.kind === "wrongful_seizure")).toBe(true);
    expect(Object.values(r.state.cases).find((c) => c.claim.kind === "wrongful_seizure")).toMatchObject({ claimant: "person.ubar", defendant: "player" });
    expect(lessons(r.events)).toContain("lesson.first_seizure");
  });

  it("seize on a sound claim with two witnesses (ward known: neighbours free) is lawful", () => {
    const t = take(game({ "job.silver_s": "sound" }), "person.mer_a", "place.quay_market", 0, "midday");
    at(t.s, { place: "place.scribe_house", day: 0, watch: "afternoon" });
    t.s.player.standing.ward = 25;
    const r = act(t.s, "seize", { job: t.id, target: "goods" });
    expect(r.state.law.seizures[0]).toMatchObject({ lawful: true, grains: 250 });
    expect(Object.values(r.state.cases)).toHaveLength(0);
    expectLedgerBalanced(r.state);
  });

  it("search a sealed house without an order: first_search_attempt, wrongful entry and its charge", () => {
    let s = game({ "job.document_s": "sound" });
    const t = take(s, "person.general", "place.barracks", 2);
    s = t.s;
    // the general's first offer is the culprit job; take the document job the next day
    at(s, { place: "place.barracks", day: 3, watch: "morning" });
    s = act(s, "talk", { person: "person.general", topic: "work" }).state;
    const doc = Object.values(s.jobs).find((j) => j.job === "job.document_s")!;
    s = act(s, "accept_job", { job: doc.id }).state;
    at(s, { place: null, district: "district.old_quarter", day: 3, watch: "afternoon" });
    const r = act(s, "search", { place: "place.sealed_house", for: "tablet" });
    expect(lessons(r.events)).toContain("lesson.first_search_attempt");
    expect(J(r.state, doc.id).achieved).toBe(true);
    expect(Object.values(r.state.cases).find((c) => c.claim.kind === "wrongful_entry")).toMatchObject({ defendant: "player" });
  });

  it("request_order at the judges: granted on a sound sealed tablet (diff ≥ 4) and the search is then lawful", () => {
    let s = game({ "job.silver_s": "sound" });
    const t = take(s, "person.mer_a", "place.quay_market", 0, "midday");
    s = t.s;
    at(s, { place: "place.ningublaga", day: 1, watch: "morning" });
    s = act(s, "request_order", { job: t.id, kind: "enter" }).state;
    expect(s.law.orders[0]).toMatchObject({ kind: "enter", target: "place.ubar_house" });
    const refused = game({ "job.silver_s": "void" });
    const tv = take(refused, "person.mer_a", "place.quay_market", 0, "midday");
    at(tv.s, { place: "place.ningublaga", day: 1, watch: "morning" });
    expect(act(tv.s, "request_order", { job: tv.id, kind: "enter" }).state.law.orders).toHaveLength(0);
  });

  it("denounce a false claim's giver before the judges: upheld, denounce deed, reported_false", () => {
    const t = take(game({ "job.silver_s": "false" }), "person.mer_a", "place.quay_market", 0, "midday");
    at(t.s, { place: "place.ningublaga", day: 1, watch: "morning" });
    const r = act(t.s, "denounce", { job: t.id });
    expect(J(r.state, t.id)).toMatchObject({ status: "closed", outcome: "reported_false" });
    expect(Object.values(r.state.deeds).some((d) => d.kind === "denounce")).toBe(true);
    // a sound claim denounced is a false accusation, charged like a forged claim
    const t2 = take(game({ "job.silver_s": "sound" }), "person.mer_a", "place.quay_market", 0, "midday");
    at(t2.s, { place: "place.ningublaga", day: 1, watch: "morning" });
    const r2 = act(t2.s, "denounce", { job: t2.id });
    expect(Object.values(r2.state.cases).find((c) => c.claim.kind === "false_accusation")).toMatchObject({ defendant: "player" });
  });

  it("a job past its deadline expires at dawn", () => {
    const t = take(game(), "person.mer_a", "place.quay_market", 0, "midday");
    const s = t.s;
    at(s, { place: "place.quay_market", day: 16, watch: "night" });
    const r = act(s, "wait", { watches: 1 });
    expect(J(r.state, t.id)).toMatchObject({ status: "closed", outcome: "expired" });
  });
});
