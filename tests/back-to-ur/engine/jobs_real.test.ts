// Integration: every commission and errand of the REAL content (src/back-to-ur/content/data/jobs.json),
// driven with engine actions only (travel, enter, leave, wait, talk, accept_job, demand, seize,
// search, request_order, denounce, return_job, give, buy, read, hire). For each commission and each
// truth variant with weight > 0 (forced with hidden.setup.job_truths, §2.1), one lawful and one
// unlawful resolution. Cases that cannot be completed are skipped with the reason (issues filed).
//
// Harness simplifications (not engine actions): the player's needs are topped up before each action
// (so hunger never interrupts the drive), and the truth is set through hidden.setup.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, ActionRejected } from "../../../src/back-to-ur/engine/index.ts";
import { splitTime, WATCHES } from "../../../src/back-to-ur/engine/calendar.ts";
import { whereIs } from "../../../src/back-to-ur/engine/schedule.ts";
import { presentPeople } from "../../../src/back-to-ur/engine/systems/common.ts";
import { contentDay } from "../../../src/back-to-ur/engine/systems/trade.ts";
import type { GameState, JobInstance } from "../../../src/back-to-ur/engine/types/state.ts";
import type { ActionParams, ActionType } from "../../../src/back-to-ur/engine/types/actions.ts";
import type { Job } from "../../../src/back-to-ur/engine/types/content.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);
const ctxOf = (s: GameState) => ({ idx, state: s, events: [] });

function A<T extends ActionType>(s: GameState, type: T, params: ActionParams[T]): GameState {
  s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
  let out = apply(idx, s, { type, params }).state;
  // a fight on the road (robbers at evening, §19) is not what these drivers test: yield it
  for (let i = 0; i < 8 && out.combat?.outcome === "ongoing"; i++) out = apply(idx, out, { type: "stance", params: { move: "yield" } }).state;
  return out;
}
function tryA<T extends ActionType>(s: GameState, type: T, params: ActionParams[T]): GameState | null {
  try {
    return A(s, type, params);
  } catch (e) {
    if (e instanceof ActionRejected) return null;
    throw e;
  }
}
const wait = (s: GameState, w = 1) => A(s, "wait", { watches: w });

function path(from: string, to: string): string[] {
  const prev = new Map<string, string>([[from, ""]]);
  const q = [from];
  while (q.length) {
    const d = q.shift()!;
    if (d === to) break;
    for (const x of idx.districts.get(d)?.exits ?? []) if (!prev.has(x.to) && (x.mode ?? "walk") === "walk") { prev.set(x.to, d); q.push(x.to); }
  }
  const out: string[] = [];
  for (let d = to; d !== from; d = prev.get(d)!) out.unshift(d);
  return out;
}

function travelTo(s: GameState, district: string): GameState {
  if (s.player.district === district) return s;
  if (s.player.place) s = A(s, "leave", {});
  for (const d of path(s.player.district, district)) s = A(s, "travel", { district: d });
  return s;
}

function toPlace(s: GameState, place: string): GameState | null {
  const p = idx.places.get(place)!;
  s = travelTo(s, p.district);
  if (s.player.place === place) return s;
  if (s.player.place) s = A(s, "leave", {});
  return tryA(s, "enter", { place });
}

/** Go where a person is (optionally only while they are in `district`), waiting a watch at a time. */
function goTo(s: GameState, person: string, district?: string): GameState {
  for (let i = 0; i < 120; i++) {
    if (presentPeople(ctxOf(s)).includes(person) && (!district || s.player.district === district)) return s;
    const { day, watch } = splitTime(s.t);
    const w = whereIs(idx, s, person, day, watch);
    if (!w.district || w.inside_closed || (district && w.district !== district)) { s = wait(s); continue; }
    if (w.district !== s.player.district) {
      // a crossing takes time: go where he will be two watches on, so as not to arrive behind him
      const ahead = WATCHES.indexOf(watch) + 2;
      const w2 = ahead < 6 ? whereIs(idx, s, person, day, WATCHES[ahead]) : whereIs(idx, s, person, day + 1, "morning");
      if (w2.district && !w2.inside_closed && (!district || w2.district === district) && w2.district !== w.district) {
        s = w2.district === s.player.district ? wait(s) : travelTo(s, w2.district);
        continue;
      }
    }
    s = travelTo(s, w.district);
    const { day: d2, watch: w2 } = splitTime(s.t);
    const w3 = whereIs(idx, s, person, d2, w2);
    if (w3.district !== s.player.district || w3.inside_closed) continue;
    if (w3.place && !w3.at_door) {
      const r = toPlace(s, w3.place);
      if (!r) { s = wait(s); continue; }
      s = r;
    } else if (s.player.place) s = A(s, "leave", {});
    if (!presentPeople(ctxOf(s)).includes(person)) s = wait(s);
  }
  throw new Error(`could not reach ${person}`);
}

function waitToDay(s: GameState, day: number): GameState {
  while (Math.floor(s.t / 36) < day) s = wait(s, 5);
  return s;
}

/** Wait until a court session of the venue at its place (moving there). */
function toSession(s: GameState, place: string): GameState {
  const court = idx.places.get(place)!.terms!.court!;
  s = travelTo(s, idx.places.get(place)!.district);
  for (let i = 0; i < 60; i++) {
    const { day, watch } = splitTime(s.t);
    const dom = (day % 4) + 1;
    if (court.days.includes(dom) && court.watches.includes(watch)) {
      const r = toPlace(s, place);
      if (r) {
        s = r;
        const t = splitTime(r.t);
        if (court.days.includes((t.day % 4) + 1) && court.watches.includes(t.watch)) return r;
      }
    }
    s = wait(s);
  }
  throw new Error(`no session at ${place}: day ${Math.floor(s.t / 36)} ${splitTime(s.t).watch} at ${s.player.place} detained ${JSON.stringify(s.player.detained)} conditions ${JSON.stringify(s.player.conditions)} phase ${s.phase}`);
}

// ---------- per-job bases (waited to the offer day once) ----------

const COMMISSIONS = idx.set.jobs.filter((j) => j.mode !== "errand");
const ERRANDS = idx.set.jobs.filter((j) => j.mode === "errand");
const bases = new Map<string, GameState>();

function base(job: Job): GameState {
  let s = bases.get(job.id);
  if (!s) {
    s = newGame(idx, 11).state;
    const from = job.available ? contentDay(ctxOf(s), job.available.from) ?? 0 : 0;
    s = waitToDay(s, from);
    bases.set(job.id, s);
  }
  return structuredClone(s);
}

/** Offer and accept the job with its truth forced. */
function taken(job: Job, truth: string): { s: GameState; inst: JobInstance } {
  let s = base(job);
  s.hidden.setup = { job_truths: { [job.id]: truth } };
  // a giver with several jobs offers the first by id, one a day: decline the others and come back
  for (let tries = 0; tries < 4 && !Object.values(s.jobs).some((j) => j.job === job.id); tries++) {
    s = goTo(s, job.giver, job.available?.district);
    s = A(s, "talk", { person: job.giver, topic: "work" });
    for (const o of Object.values(s.jobs)) if (o.status === "offered" && o.job !== job.id) s = A(s, "decline_job", { job: o.id });
    if (!Object.values(s.jobs).some((j) => j.job === job.id)) s = waitToDay(s, Math.floor(s.t / 36) + 1);
  }
  const inst = Object.values(s.jobs).find((j) => j.job === job.id);
  if (!inst) throw new Error(`${job.id} was not offered`);
  s = A(s, "accept_job", { job: inst.id });
  return { s, inst: s.jobs[inst.id] };
}

const truthsOf = (j: Job) => (["sound", "void", "false"] as const).filter((t) => (j.truth_weights?.[t] ?? 0) > 0);
const SEARCHABLE = idx.set.places.filter((p) => p.actions.includes("search") && !p.sealed).map((p) => p.id).sort();

function lawful(job: Job, truth: string): JobInstance {
  let { s, inst } = taken(job, truth);
  const kind = job.claim?.kind;
  const id = inst.id;
  if (truth === "sound") {
    if (kind === "defence") {
      s = toSession(s, "place.ningublaga_temple");
      s = A(s, "denounce", { job: id, person: inst.against! });
      return s.jobs[id];
    }
    const who = inst.target ?? inst.against;
    // a document in a house: an order to enter it (sealed or not, entering without one is wrongful)
    const sealed = inst.subject && idx.places.get(inst.subject)?.actions.includes("search") ? inst.subject : null;
    if (sealed && kind === "document") {
      // a sealed house: an order from the judges on the job's tablet, then a lawful search (§11.5)
      s = toSession(s, "place.ningublaga_temple");
      s = A(s, "request_order", { job: id, kind: "enter" });
      expect(s.law.orders.some((o) => o.target === sealed)).toBe(true);
      s = travelTo(s, idx.places.get(sealed)!.district);
      if (s.player.place) s = A(s, "leave", {});
      s = A(s, "search", { place: sealed, for: inst.tablet ?? "tablet" });
    } else if (who && kind !== "culprit") {
      s = goTo(s, who);
      s = A(s, "demand", { job: id });
      // a debtor with nothing to pay now (§9.4) is asked again after each month's budget (a harvest
      // in month III), until the deadline; only then is the lawful end a reported failure
      while (!s.jobs[id].achieved && s.jobs[id].recovered_grains === 0 && Math.floor(s.t / 36) + 4 - (Math.floor(s.t / 36) % 4) < s.jobs[id].deadline_day) {
        s = waitToDay(s, Math.floor(s.t / 36) + 4 - (Math.floor(s.t / 36) % 4));
        s = goTo(s, who);
        s = A(s, "demand", { job: id });
      }
      if (!s.jobs[id].achieved && s.jobs[id].recovered_grains === 0) {
        s = A(s, "return_job", { job: id, report: "failed" });
        return s.jobs[id];
      }
    }
    s = A(s, "return_job", { job: id, report: "recovered" });
    return s.jobs[id];
  }
  s = A(s, "return_job", { job: id, report: truth as "void" | "false" });
  return s.jobs[id];
}

function unlawful(job: Job, truth: string): { s: GameState; inst: JobInstance } {
  let { s, inst } = taken(job, truth);
  const who = inst.target ?? inst.against;
  if (who) {
    s = goTo(s, who);
    s = A(s, "seize", { job: inst.id, target: "goods" });
  } else {
    const place = inst.subject && idx.places.get(inst.subject)?.actions.includes("search") ? inst.subject : SEARCHABLE[0];
    const p = idx.places.get(place)!;
    s = travelTo(s, p.district);
    if (s.player.place) s = A(s, "leave", {});
    s = A(s, "search", { place, for: inst.tablet ?? "tablet" });
  }
  return { s, inst: s.jobs[inst.id] };
}

describe("real content: every commission, every truth, a lawful and an unlawful resolution", () => {
  for (const job of COMMISSIONS) {
    for (const truth of truthsOf(job)) {
      it(`${job.id} ${truth}: lawful`, () => {
        const inst = lawful(job, truth);
        expect(inst.status).toBe("closed");
        expect(inst.outcome).toBe(truth === "sound" ? "recovered" : truth === "void" ? "reported_void" : "reported_false");
      });
      it(`${job.id} ${truth}: unlawful`, () => {
        const { s } = unlawful(job, truth);
        const wrongful = s.law.seizures.some((z) => !z.lawful) || Object.values(s.cases).some((c) => c.defendant === "player" && (c.claim.kind === "wrongful_seizure" || c.claim.kind === "wrongful_entry"));
        expect(wrongful).toBe(true);
        expect(Object.values(s.deeds).some((d) => d.kind === "wrongful_seizure" || d.kind === "wrongful_entry" || d.kind === "wrongful_entry_search")).toBe(true);
      });
    }
  }
});

// ---------- errands ----------

function handToAmat(s: GameState): GameState {
  s = toPlace(s, "place.family_house") ?? s;
  s = goTo(s, "person.amat_ninsun");
  const inst = Object.values(s.jobs).find((j) => j.job === "job.errand_bread_beer")!;
  return A(s, "give", { person: "person.amat_ninsun", job: inst.id });
}
function errandRun(job: Job, stopAtGoal = false): GameState {
  let s = newGame(idx, 11).state;
  switch (job.id) {
    case "job.errand_weigh_silver":
      s = goTo(s, "person.ipiq_marduk");
      s = A(s, "talk", { person: "person.ipiq_marduk", topic: "show_pass" });
      return A(s, "give", { person: "person.ipiq_marduk", silver_grains: 36 });
    case "job.errand_bread_beer":
    case "job.errand_bread_beer#single": {
      s = toPlace(s, "place.family_house") ?? s;
      const shop = idx.set.places.find((p) => p.actions.includes("buy") && p.district === "district.old_quarter" && p.id === "place.cook_shop")!;
      s = waitToDay(s, 0);
      while (!["morning", "midday", "afternoon"].includes(splitTime(s.t).watch)) s = wait(s);
      s = toPlace(s, shop.id)!;
      if (stopAtGoal) return s;
      // engine §16: bought anywhere, in any order, then handed to Amat-Ninsun at home
      s = A(s, "buy", { good: "good.beer", qty: 1, haggle: 0, weights: "theirs" });
      s = A(s, "buy", { good: "item.bread", qty: 2, haggle: 0, weights: "theirs" });
      return handToAmat(s);
    }
    case "job.errand_redeem_tablets": {
      // engine §16 first_secret: asked of herself, Amat-Ninsun confesses the pledge; Ili-ippalsam is paid a shekel and a fifth
      s = toPlace(s, "place.family_house")!;
      s = goTo(s, "person.amat_ninsun");
      s = A(s, "talk", { person: "person.amat_ninsun", topic: "ask_about", subject: "person.amat_ninsun" });
      s = goTo(s, "person.ili_ippalsam");
      return A(s, "give", { person: "person.ili_ippalsam", silver_grains: 216 });
    }
    case "job.errand_read_number": {
      s = goTo(s, "person.awil_ilim");
      s = A(s, "talk", { person: "person.awil_ilim", topic: "greet" });
      const t = Object.values(s.tablets).find((x) => x.holder === "player" && x.location === "held")!;
      return A(s, "read", { tablet: t.id });
    }
    case "job.errand_greet":
      s = goTo(s, "person.eriba_sin");
      return A(s, "talk", { person: "person.eriba_sin", topic: "greet" });
    case "job.errand_offering": {
      for (let i = 0; i < 12 && s.player.place !== "place.hendursag_chapel"; i++) s = toPlace(s, "place.hendursag_chapel") ?? wait(s);
      return A(s, "rite", { remedy: "remedy.chapel_offering" });
    }
    case "job.errand_hire_donkey": {
      // a load above the player's own 5 bulk needs a carrier: hire a porter, buy barley beyond 5 bulk
      // (first_overloaded fires on the accepted buy), then hire a donkey at the donkey yard
      for (let i = 0; i < 12 && s.player.place !== "place.boat_landing"; i++) s = toPlace(s, "place.boat_landing") ?? wait(s);
      s = A(s, "hire", { kind: "porter", days: 1 });
      s = A(s, "buy", { good: "good.barley", qty: 30, haggle: 0, weights: "theirs" }); // 30 sila × 200 milli = 6 bulk
      for (let i = 0; i < 12 && s.player.place !== "place.donkey_yard"; i++) s = toPlace(s, "place.donkey_yard") ?? wait(s);
      return A(s, "hire", { kind: "donkey", days: 1 });
    }
    // the first day (engine §16 "The first day"): the inspector's three errands, once the toll is paid
    case "job.errand_eat":
    case "job.errand_sell_tin":
    case "job.errand_go_home": {
      s = goTo(s, "person.ipiq_marduk");
      s = A(s, "talk", { person: "person.ipiq_marduk", topic: "show_pass" });
      s = A(s, "give", { person: "person.ipiq_marduk", silver_grains: 36 });
      if (job.id === "job.errand_go_home") return toPlace(s, "place.family_house")!;
      if (job.id === "job.errand_eat") {
        s = toPlace(s, "place.quay_market")!;
        return A(s, "buy", { good: "item.bread", qty: 1, haggle: 0, weights: "theirs" });
      }
      s = toPlace(s, "place.boat_landing")!;
      return A(s, "sell", { good: "good.tin", qty: 1, haggle: 0, weights: "theirs" });
    }
    case "job.errand_present_to_elder":
      s = toPlace(s, "place.family_house")!;
      s = goTo(s, "person.eriba_sin");
      return A(s, "talk", { person: "person.eriba_sin", topic: "greet" });
    case "job.errand_learn_signs":
      s = goTo(s, "person.eriba_sin");
      s = A(s, "talk", { person: "person.eriba_sin", topic: "greet" });
      s = goTo(s, "person.awil_ilim");
      return A(s, "talk", { person: "person.awil_ilim", topic: "greet" });
    case "job.errand_find_work": {
      s = goTo(s, "person.awil_ilim");
      s = A(s, "talk", { person: "person.awil_ilim", topic: "greet" });
      // the first commission anyone offers, taken
      for (const p of ["person.ipiq_marduk", "person.sin_remeni", "person.eriba_sin", "person.awil_ilim", "person.ili_ippalsam"]) {
        s = goTo(s, p);
        s = A(s, "talk", { person: p, topic: "work" });
        const offered = Object.values(s.jobs).find((j) => j.status === "offered");
        if (offered) return A(s, "accept_job", { job: offered.id });
      }
      throw new Error("no commission offered");
    }
  }
  throw new Error(`no driver for ${job.id}`);
}

describe("real content: every errand is offered on its trigger and closed by its goal", () => {
  for (const job of ERRANDS) {
    it(job.id, () => {
      const s = errandRun(job);
      const inst = Object.values(s.jobs).find((j) => j.job === job.id);
      expect(inst, "offered").toBeTruthy();
      expect(inst).toMatchObject({ status: "closed", outcome: "recovered" });
    });
  }
});

describe("an errand's goal quantity is counted across purchases (#47, §3.11)", () => {
  it("two single loaves bought one after the other do the bread errand", () => {
    const job = ERRANDS.find((j) => j.id === "job.errand_bread_beer")!;
    // run the driver up to the shop, then buy loaf by loaf
    let s = errandRun({ ...job, id: "job.errand_bread_beer#single" } as never, true);
    s = A(s, "buy", { good: "item.bread", qty: 1, haggle: 0, weights: "theirs" });
    s = A(s, "buy", { good: "good.beer", qty: 1, haggle: 0, weights: "theirs" });
    s = A(s, "buy", { good: "item.bread", qty: 1, haggle: 0, weights: "theirs" });
    const open = Object.values(s.jobs).find((j) => j.job === job.id)!;
    expect(open.status).not.toBe("closed"); // carried, not yet handed over
    s = handToAmat(s);
    expect(Object.values(s.jobs).find((j) => j.job === job.id)).toMatchObject({ status: "closed", outcome: "recovered" });
  });
});

describe("real content: job tablets, second offers and culprits (§3.9)", () => {
  const J = (id: string) => idx.jobs.get(id)!;
  it("a job's tablet carries the variant's date from jobs.md (pledged son: X/Si 7 under void, IV/Si 8 otherwise)", () => {
    const v = taken(J("job.pledged_son"), "void");
    expect(v.s.tablets[v.inst.tablet!].date).toEqual({ yearname: "yearname.si7", month: 10, day: 22 });
    const s = taken(J("job.pledged_son"), "sound");
    expect(s.s.tablets[s.inst.tablet!].date).toEqual({ yearname: "yearname.si8", month: 4, day: 8 });
  });
  it("a job with available.again is offered once more from that date after the first is closed (stolen sheep)", () => {
    const job = J("job.stolen_sheep");
    let { s, inst } = taken(job, "void");
    s = A(s, "return_job", { job: inst.id, report: "void" });
    s = waitToDay(s, contentDay(ctxOf(s), job.available!.again!)!);
    s = goTo(s, job.giver, job.available!.district);
    s = A(s, "talk", { person: job.giver, topic: "work" });
    expect(Object.values(s.jobs).filter((j) => j.job === job.id).length).toBe(2);
  });
  it("a culprit job: naming `against` is upheld under sound, naming the giver under false", () => {
    const job = J("job.brick_robbers");
    let { s, inst } = taken(job, "sound");
    s = toSession(s, "place.ningublaga_temple");
    s = A(s, "denounce", { job: inst.id, person: "person.ibbi_ilabrat" });
    expect(s.jobs[inst.id]).toMatchObject({ status: "closed", outcome: "recovered" });
    let f = taken(job, "false");
    f.s = toSession(f.s, "place.ningublaga_temple");
    f.s = A(f.s, "denounce", { job: f.inst.id, person: job.giver });
    expect(f.s.jobs[f.inst.id]).toMatchObject({ status: "closed", outcome: "reported_false" });
  });
});
