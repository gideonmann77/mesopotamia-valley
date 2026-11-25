// System: commissions (docs/engine/README.md §18, §3.9, §17.4 "Commissions"): accept_job,
// decline_job, investigate, demand, seize, request_order, search, return_job, denounce; offering on
// talk (topic work) and on triggers (errands); the instance draws on `job/<instance>` (§18.1: target,
// amount, truth, then facts); investigation answers (§18.2) and the scripted clue rows; acting and
// outcomes (§18.3, §11.5); errand goals; deadlines; the view's `jobs` section (§17.2).

import { silverWords } from "../money.ts";
import { dateLabel, splitTime } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit, nextId, rngResume } from "../context.ts";
import { fireTrigger, registerTriggerListener } from "../lessons.ts";
import { percentOf } from "../money.ts";
import { chance } from "../odds.ts";
import { registerAction, registerAfterAction, registerDawnHook, registerViewSection } from "../registry.ts";
import { placeEnterable, scheduledPlace, whereIs } from "../schedule.ts";
import { advance } from "../time.ts";
import type { ActionType } from "../types/actions.ts";
import type { Faction, FalseKind, InvestigateMethod, Job, LoanType, Person, Place, SlotValue, TruthKind, VoidReason } from "../types/content.ts";
import type { JobInstance, Seizure, Tablet } from "../types/state.ts";
import type { View } from "../types/view.ts";
import { SILVER_WRITTEN, sumWritten } from "../tablet_render.ts";
import { bareName, feeHere, isPresent, personOf, placeHas, placeHere, presentPeople, tabletDate, today, pron, goodWords } from "./common.ts";
import { available, createDebt, legallyVoid, settleDebt, transferTablet, writeTablet } from "./credit.ts";
import { DEED_DELTAS, recordDeed } from "./deeds.ts";
import { addGoods, countGoods, removeGoods } from "./inventory.ts";
import { fillSlots, openCase, orderDiff, PENALTY, sessionHere } from "./law.ts";
import { moveSilver, personAcct } from "./ledger.ts";
import { paySilver } from "./movement.ts";
import { atLeast, STANDING_DEEDS } from "./standing.ts";
import { workHooks } from "./talk_hooks.ts";
import { passTime } from "./time.ts";
import { contentDay } from "./trade.ts";

const MAX_ACTIVE = 3;
const DEFAULT_DEADLINE = 16;
const ACTIVE = new Set<JobInstance["status"]>(["accepted", "investigating", "acting"]);
export const isActive = (j: JobInstance) => ACTIVE.has(j.status);

const jobOf = (ctx: Ctx, inst: JobInstance): Job => {
  const j = ctx.idx.jobs.get(inst.job);
  if (!j) throw new Error(`no job ${inst.job}`);
  return j;
};

// ---------- availability and offering (§18.1) ----------

/** §17.4 work: whether a person has a commission to offer (the jobs rules; his own district for `available.district`). */
export function hasWorkToOffer(ctx: Ctx, person: string): boolean {
  const home = ctx.idx.places.get(ctx.idx.people.get(person)?.home ?? "")?.district;
  return ctx.idx.set.jobs.some((j) => j.giver === person && !(j.mode === "errand" && j.offer_on) && !offeredAlready(ctx, j.id) && availableNow(ctx, j, home));
}

function availableNow(ctx: Ctx, job: Job, district = ctx.state.player.district): boolean {
  const a = job.available;
  if (!a) return true;
  const d = today(ctx.state);
  if (instancesOf(ctx, job.id).length > 0) {
    // the second offer (§3.9 available.again): from that day, once the first instance is closed
    const again = a.again ? contentDay(ctx, a.again) : null;
    if (again === null || d < again) return false;
  } else {
    const from = contentDay(ctx, a.from);
    if (from !== null && d < from) return false;
    const until = a.until ? contentDay(ctx, a.until) : null;
    if (until !== null && d > until) return false;
  }
  if (a.district && district !== a.district) return false;
  for (const [f, min] of Object.entries(a.standing ?? {})) if (ctx.state.player.standing[f as Faction] < (min ?? 0)) return false;
  return true;
}

const instancesOf = (ctx: Ctx, jobId: string) => Object.values(ctx.state.jobs).filter((j) => j.job === jobId);
/** No further offer: offered once (or twice when `available.again` allows a second offer after the first is closed). */
const offeredAlready = (ctx: Ctx, jobId: string) => {
  const inst = instancesOf(ctx, jobId);
  if (inst.length === 0) return false;
  const job = ctx.idx.jobs.get(jobId);
  return !(inst.length === 1 && job?.available?.again && inst[0].status === "closed");
};

/** §24.5.2 favour `job`: the first commission (by id) the jobs rules would offer today and not yet offered. */
export function firstOfferableJob(ctx: Ctx): Job | undefined {
  return [...ctx.idx.set.jobs].sort((a, b) => a.id.localeCompare(b.id)).find((j) => {
    const home = ctx.idx.places.get(ctx.idx.people.get(j.giver)?.home ?? "")?.district;
    return !(j.mode === "errand" && j.offer_on) && !offeredAlready(ctx, j.id) && availableNow(ctx, j, home);
  });
}

/** Create an instance of a job (offered), with its draws on job/<instance> (§18.1). */
export function offerJob(ctx: Ctx, job: Job): JobInstance {
  const s = ctx.state;
  const id = nextId(s, "job");
  const inst: JobInstance = {
    id, job: job.id, status: "offered", outcome: null, offered_day: today(s), deadline_day: today(s) + (job.deadline_days ?? DEFAULT_DEADLINE),
    truth: null, void_reason: null, false_kind: null, target: null, amount: null, tablet: null, dossier: [], visited: [], recovered_grains: 0,
    giver: job.giver, against: null, subject: job.claim?.subject ?? null, recovered_goods: [], achieved: false, fact_tablets: [], report: null, court_result: null, draws: [],
  };
  s.jobs[id] = inst;
  if (job.mode === "debt") drawDebt(ctx, job, inst);
  else if (job.mode === "scripted") drawScripted(ctx, job, inst);
  // §16 errands are spoken: the giver's own words, a line of the conversation naming its task, then the offer
  const spoken = job.mode === "errand";
  if (spoken) emit(ctx, "said", `${ctx.idx.people.get(job.giver)?.name ?? "Someone"}: "${claimOf(ctx, job, inst)}"`, { person: job.giver, job: id, task: job.title });
  emit(ctx, "job_offered", `${ctx.idx.people.get(job.giver)?.name ?? "Someone"} asks you: "${claimOf(ctx, job, inst)}"`, { job: id, giver: job.giver, ...(spoken ? { spoken: true } : {}) });
  fireTrigger(ctx, "first_job_offered");
  if (job.mode === "errand") accept(ctx, inst);
  return inst;
}

workHooks.push((ctx, person) => {
  const s = ctx.state;
  const jobs = ctx.idx.set.jobs.filter((j) => j.giver === person && !(j.mode === "errand" && j.offer_on) && !offeredAlready(ctx, j.id) && availableNow(ctx, j));
  if (jobs.length === 0) return false;
  if (s.law.last_offer_day === today(s)) {
    emit(ctx, "said", `${ctx.idx.people.get(person)?.name}: "Come back tomorrow; I may have something for you."`, { person });
    return true;
  }
  s.law.last_offer_day = today(s);
  offerJob(ctx, [...jobs].sort((a, b) => a.id.localeCompare(b.id))[0]);
  return true;
});

registerTriggerListener("jobs.errands", (ctx, trigger) => {
  // §2.1 (#60): the first-day errands belong only to a game that begins at the toll
  if (ctx.state.player.past_toll) return;
  for (const j of ctx.idx.set.jobs) if (j.mode === "errand" && j.offer_on === trigger && !offeredAlready(ctx, j.id)) offerJob(ctx, j);
});

// ---------- the draws (§18.1) ----------

const LOT_GRAINS = 18;
const LOT_SILA = 10;

function setupOverride(ctx: Ctx, jobId: string): { truth?: TruthKind; void_reason?: VoidReason; false_kind?: FalseKind } {
  const setup = ctx.state.hidden.setup as { job_truths?: Record<string, unknown> } | null;
  const v = setup?.job_truths?.[jobId];
  if (typeof v === "string") return { truth: v as TruthKind };
  return (v as { truth?: TruthKind; void_reason?: VoidReason; false_kind?: FalseKind } | undefined) ?? {};
}

function resolveAgainst(ctx: Ctx, against: string | null, giver: string, rng: ReturnType<typeof rngResume>, inst: JobInstance): string | null {
  let pool: string[];
  if (against && !against.startsWith("role:")) pool = [against];
  else if (against) pool = ctx.idx.set.people.filter((p) => p.role === against.slice(5) && p.id !== giver).map((p) => p.id).sort();
  else return null;
  const k = rng.below(Math.max(1, pool.length));
  inst.draws!.push(k);
  return pool[k] ?? null;
}

function drawAmount(job: Job, rng: ReturnType<typeof rngResume>, inst: JobInstance): number | null {
  const a = job.claim?.amount;
  if (!a) return null;
  const v = a.min + rng.below(a.max - a.min + 1);
  inst.draws!.push(v);
  const lot = job.claim?.kind === "barley" ? LOT_SILA : LOT_GRAINS;
  return Math.max(lot, Math.round(v / lot) * lot);
}

function drawTruth(job: Job, rng: ReturnType<typeof rngResume>, inst: JobInstance, exclude: TruthKind[] = []): TruthKind {
  const w = job.truth_weights ?? { sound: 1000, void: 0, false: 0 };
  const pairs = (["sound", "void", "false"] as const).filter((k) => !exclude.includes(k) && w[k] > 0).map((k) => [k, w[k]] as const);
  const t = pairs.length ? rng.weighted(pairs) : "sound";
  inst.draws!.push(["sound", "void", "false"].indexOf(t));
  return t;
}

function voidValid(ctx: Ctx, r: VoidReason, loanTypes: LoanType[]): boolean {
  const c = ctx.state.hidden.climate;
  switch (r) {
    case "edict": return c.edict_at_ur && loanTypes.some((l) => l === "hubullum" || l === "qiptum");
    case "paid": case "lost_certificate": return true;
    case "rebel_doubted": return c.rebel_dates === "doubted";
    case "renewal": return c.renewals === "look_through" && c.edict_at_ur && loanTypes.some((l) => l === "hubullum" || l === "qiptum");
    case "crown_review": return c.crown_review === "reviewed";
  }
}

/** Debtor candidates of a debt job with no `against`: free householders of the ward, not the giver (invented; filed). */
function debtorPool(ctx: Ctx, giver: string): string[] {
  const ok = (p: Person) => p.id !== giver && p.class !== "wardum" && ctx.state.people[p.id]?.alive && !ctx.state.people[p.id]?.fled;
  const ward = ctx.idx.set.people.filter((p) => ok(p) && p.faction === "ward").map((p) => p.id).sort();
  return ward.length ? ward : ctx.idx.set.people.filter(ok).map((p) => p.id).sort();
}

const firstRebelYear = (ctx: Ctx) => ctx.idx.set.year_names.filter((y) => y.rebel).sort((a, b) => a.id.localeCompare(b.id))[0];
const yearBefore = (ctx: Ctx, year: number) => ctx.idx.set.year_names.filter((y) => !y.rebel && y.si_equivalent.year === year)[0];

function loanTemplateFor(ctx: Ctx, job: Job, lt: LoanType): string | null {
  if (job.template) return job.template;
  const t = [...ctx.idx.templates.values()].filter((x) => x.kind === "loan" && x.loan_type === lt).sort((a, b) => a.id.localeCompare(b.id))[0];
  return t?.id ?? null;
}

/** Two witnesses for a generated tablet: alive householders of the debtor's district, not parties (first by id). */
function pickWitnesses(ctx: Ctx, parties: string[]): string[] {
  const out = ctx.idx.set.people
    .filter((p) => !parties.includes(p.id) && p.class !== "wardum" && ctx.state.people[p.id]?.alive && !ctx.state.people[p.id]?.fled && p.faction === "ward")
    .map((p) => p.id).sort();
  return out.slice(0, 2);
}

function drawDebt(ctx: Ctx, job: Job, inst: JobInstance): void {
  const rng = rngResume(ctx, `job/${inst.id}`);
  const pool = job.claim?.against ? [] : debtorPool(ctx, job.giver);
  let target: string | null;
  if (job.claim?.against) target = resolveAgainst(ctx, job.claim.against, job.giver, rng, inst);
  else {
    const k = rng.below(Math.max(1, pool.length));
    inst.draws!.push(k);
    target = pool[k] ?? null;
  }
  const amount = drawAmount(job, rng, inst) ?? LOT_GRAINS * 10;
  let truth = drawTruth(job, rng, inst);
  const lts = job.loan_types?.length ? job.loan_types : (["hubullum"] as LoanType[]);
  let reason: VoidReason | null = null;
  let fk: FalseKind | null = null;
  if (truth === "void") {
    const valid = (job.void_reasons ?? []).filter((r) => voidValid(ctx, r, lts));
    if (valid.length === 0) truth = drawTruth(job, rng, inst, ["void"]);
    else {
      const k = rng.below(valid.length);
      inst.draws!.push(k);
      reason = valid[k];
    }
  }
  if (truth === "false") {
    const kinds = job.false_kinds?.length ? job.false_kinds : (["invented"] as FalseKind[]);
    const k = rng.below(kinds.length);
    inst.draws!.push(k);
    fk = kinds[k];
  }
  const ltk = rng.below(lts.length);
  inst.draws!.push(ltk);
  let loanType = lts[ltk];
  // scripted setup (§2.1) overrides the drawn truth after the draws (the draw count never changes)
  const o = setupOverride(ctx, job.id);
  if (o.truth) {
    truth = o.truth;
    reason = truth === "void" ? o.void_reason ?? reason ?? (job.void_reasons ?? []).find((r) => voidValid(ctx, r, lts)) ?? "paid" : null;
    fk = truth === "false" ? o.false_kind ?? fk ?? job.false_kinds?.[0] ?? "invented" : null;
  }
  if (reason === "edict" || reason === "renewal") loanType = lts.find((l) => l === "hubullum" || l === "qiptum") ?? loanType;
  inst.truth = truth;
  inst.void_reason = reason;
  inst.false_kind = fk;
  inst.target = target;
  inst.against = target;
  inst.amount = amount;
  if (!target) return;
  buildDebtFacts(ctx, job, inst, loanType);
}

function buildDebtFacts(ctx: Ctx, job: Job, inst: JobInstance, loanType: LoanType): void {
  const s = ctx.state;
  const giver = job.giver, target = inst.target!;
  if (inst.false_kind === "invented") return; // no tablet: the giver says it is lost
  const named = inst.false_kind === "wrong_person" ? (debtorPool(ctx, giver).find((p) => p !== target) ?? target) : target;
  const tpl = loanTemplateFor(ctx, job, loanType);
  if (!tpl) return;
  let witnesses = pickWitnesses(ctx, [giver, named]);
  let date = { yearname: "yearname.si10", month: 2, day: 8 };
  if (inst.void_reason === "edict" || inst.void_reason === "renewal") {
    const y = yearBefore(ctx, 7) ?? yearBefore(ctx, 6);
    if (y) date = { yearname: y.id, month: 5, day: 1 };
  }
  if (inst.void_reason === "rebel_doubted") {
    const y = firstRebelYear(ctx);
    if (y) date = { yearname: y.id, month: 4, day: 15 };
    witnesses = ["Ilum-gamil", "Sin-iddinam"]; // dead before the tale begins (no person: never alive)
  }
  if (!ctx.idx.yearNames.has(date.yearname)) date = tabletDate(ctx, 0);
  const isBarley = Object.values(ctx.idx.templates.get(tpl)!.slots).includes("sum_barley");
  const slots = fillSlots(ctx, tpl, { ...(job.tablet?.all ?? {}), ...(job.tablet?.[inst.truth!] ?? {}) }, { a: giver, b: named, witnesses, amount: isBarley ? Math.max(LOT_SILA, Math.floor(inst.amount! / 18)) : inst.amount! });
  const forged = inst.false_kind === "forged";
  const t = writeTablet(ctx, {
    template: tpl, slots, holder: giver, parties: { creditor: giver, debtor: named }, witnesses: witnesses.filter((w) => ctx.idx.people.has(w)),
    sealed_by: forged ? [giver] : [named, ...witnesses.filter((w) => ctx.idx.people.has(w))], envelope: !forged, date, loan_type: loanType, due: { month: 7, year: 10 },
  });
  if (inst.void_reason === "rebel_doubted") t.witnesses = [...witnesses];
  if (forged) {
    t.authenticity = "forged";
    t.tells = ["seal_mismatch", "fresh_clay"];
    // the giver has paid a dishonest reader to misstate it (§10.4, issue #15)
    for (const p of ctx.idx.set.people) if ((p.role === "scribe" || p.role === "priest") && p.traits.honesty < 30) s.people[p.id].bribed.push(`paid_by:${giver}`);
  }
  inst.tablet = t.id;
  if (inst.truth !== "false") {
    const d = createDebt(ctx, { creditor: giver, debtor: named, kind: isBarley ? "barley" : "silver", principal: inst.amount!, loan_type: loanType, due: { month: 7, year: 10 }, tablet: t.id });
    d.owed = inst.amount!;
    d.status = "due";
  }
  if (inst.void_reason === "paid") {
    const rt = receiptFor(ctx, t, named, giver, inst.amount!);
    if (rt) inst.fact_tablets!.push(rt.id);
  }
  if (inst.void_reason === "lost_certificate") {
    const cert = [...ctx.idx.templates.values()].filter((x) => x.kind === "lost_certificate").sort((a, b) => a.id.localeCompare(b.id))[0];
    if (cert) {
      const w = pickWitnesses(ctx, [giver, named]);
      const c = writeTablet(ctx, { template: cert.id, slots: fillSlots(ctx, cert.id, {}, { a: giver, b: named, witnesses: w, amount: inst.amount! }), holder: named, parties: { creditor: giver, debtor: named }, witnesses: w, sealed_by: w, clauses: [`against:${t.id}`] });
      inst.fact_tablets!.push(c.id);
    }
  }
  if (inst.void_reason === "crown_review") t.clauses.push("rebel_palace");
}

/** A receipt for a payment on a tablet, held by the payer (works with any receipt template). */
export function receiptFor(ctx: Ctx, t: Tablet, payer: string, payee: string, amount: number): Tablet | null {
  const tpl = [...ctx.idx.templates.values()].filter((x) => x.kind === "receipt").sort((a, b) => a.id.localeCompare(b.id))[0];
  if (!tpl) return null;
  const slots = fillSlots(ctx, tpl.id, {}, { a: payer, b: payee, amount, good: SILVER_WRITTEN, texts: { amount: sumWritten(ctx.idx, "silver", amount) } });
  return writeTablet(ctx, { template: tpl.id, slots, holder: payer, parties: { giver: payer, receiver: payee }, sealed_by: [payee], clauses: [`receipt_of:${t.id}`] });
}

/** The holder of a scripted job's tablet: the giver for money and goods claims (or no `against`), else the party `against`. */
function scriptedHolder(job: Job, against: string | null): string {
  const k = job.claim?.kind;
  if (!against || k === "silver" || k === "barley" || k === "goods") return job.giver;
  return against;
}

function drawScripted(ctx: Ctx, job: Job, inst: JobInstance): void {
  const rng = rngResume(ctx, `job/${inst.id}`);
  const against = resolveAgainst(ctx, job.claim?.against ?? null, job.giver, rng, inst);
  const amount = drawAmount(job, rng, inst);
  let truth = drawTruth(job, rng, inst);
  const o = setupOverride(ctx, job.id);
  if (o.truth) truth = o.truth;
  inst.truth = truth;
  inst.against = against;
  inst.target = against;
  inst.amount = amount;
  if (!job.template || !ctx.idx.templates.has(job.template)) return;
  const holder = scriptedHolder(job, against);
  const subjectPerson = job.claim?.subject && ctx.idx.people.has(job.claim.subject) ? job.claim.subject : undefined;
  const given: Record<string, SlotValue> = { ...(job.tablet?.all ?? {}), ...(job.tablet?.[truth] ?? {}) };
  const a = job.giver, b = against ?? subjectPerson ?? job.giver;
  const witnesses = pickWitnesses(ctx, [a, b]);
  const good = job.claim?.subject && ctx.idx.goods.has(job.claim.subject) ? job.claim.subject : undefined;
  const slots = fillSlots(ctx, job.template, given, { a, b, witnesses, amount: amount ?? 0, good });
  for (const [k, v] of Object.entries(ctx.idx.templates.get(job.template)!.slots)) if (v === "person" && subjectPerson && (k === "person" || k === "pledge")) slots[k] = subjectPerson;
  const date = job.tablet_date?.[truth] ?? job.tablet_date?.all;
  const t = writeTablet(ctx, { template: job.template, slots, holder, parties: { creditor: a, debtor: b }, witnesses, sealed_by: [b, ...witnesses], envelope: truth === "sound", date: date ? { ...date } : undefined });
  inst.tablet = t.id;
  if ((job.claim?.kind === "silver" || job.claim?.kind === "barley") && against && truth !== "false") {
    const d = createDebt(ctx, { creditor: a, debtor: against, kind: job.claim.kind === "barley" ? "barley" : "silver", principal: amount ?? 0, loan_type: "simple", due: { month: 7, year: 10 }, tablet: t.id });
    d.owed = amount ?? 0;
    d.status = "due";
  }
}

// ---------- accept / decline ----------

function accept(ctx: Ctx, inst: JobInstance): void {
  const s = ctx.state;
  const job = jobOf(ctx, inst);
  inst.status = "accepted";
  inst.deadline_day = today(s) + (job.deadline_days ?? DEFAULT_DEADLINE);
  const t = inst.tablet ? s.tablets[inst.tablet] : undefined;
  if (t && t.holder === job.giver) transferTablet(ctx, t.id, "player");
  emit(ctx, "job_accepted", job.beats?.accept ?? `You take on the work: ${job.title}.`, { job: inst.id });
}

function playerJob(ctx: Ctx, id: string): JobInstance {
  const j = ctx.state.jobs[id];
  if (!j) throw new ActionRejected("unknown_target", `no job ${id}`);
  return j;
}

function activeJob(ctx: Ctx, id: string): JobInstance {
  const j = playerJob(ctx, id);
  if (!isActive(j)) throw new ActionRejected("refused", "that work is not in hand");
  return j;
}

registerAction("jobs", {
  type: "accept_job",
  handler(ctx, { job }) {
    const inst = playerJob(ctx, job);
    if (inst.status !== "offered") throw new ActionRejected("refused", "that work is not on offer");
    // errands are never in the way of a commission (§18.1: they do not count toward the three)
    if (Object.values(ctx.state.jobs).filter((j) => isActive(j) && ctx.idx.jobs.get(j.job)?.mode !== "errand").length >= MAX_ACTIVE) throw new ActionRejected("refused", "you have three commissions in hand already");
    accept(ctx, inst);
    advance(ctx, 1);
  },
});

registerAction("jobs", {
  type: "decline_job",
  handler(ctx, { job }) {
    const inst = playerJob(ctx, job);
    if (inst.status !== "offered") throw new ActionRejected("refused", "that work is not on offer");
    close(ctx, inst, "abandoned", "You decline the work.");
  },
});

// ---------- investigation (§18.2) ----------

const NEUTRAL_PERSON = (name: string) => `${name} knows nothing of it.`;
const NEUTRAL_PLACE = "You find nothing of note.";
const COST: Record<InvestigateMethod, number> = { read: 0, consult_scribe: 6, ask_witness: 2, check_date: 2, visit_debtor: 2, check_seal: 2, examine: 2 };

function addClue(ctx: Ctx, inst: JobInstance, method: InvestigateMethod, text: string, source: string): void {
  inst.dossier.push({ method, text, source });
  emit(ctx, "clue", text, { job: inst.id, method, source });
  fireTrigger(ctx, "first_clue");
}

const nameOf = (ctx: Ctx, id: string | null | undefined) => (id ? ctx.idx.people.get(id)?.name ?? ctx.idx.places.get(id)?.name ?? id : "—");

/** The target of a method, checked present (§17.4): person for ask_witness/check_seal; the debtor for visit_debtor; a place, person or tablet for examine. */
function methodTarget(ctx: Ctx, inst: JobInstance, method: InvestigateMethod, person?: string, target?: string): string | null {
  const s = ctx.state;
  if (method === "ask_witness" || method === "check_seal") {
    if (!person) throw new ActionRejected("bad_params", `${method} needs a person`);
    personOf(ctx, person);
    if (method === "ask_witness" && !isPresent(ctx, person)) throw new ActionRejected("not_here", `${nameOf(ctx, person)} is not here`);
    return person;
  }
  if (method === "visit_debtor") {
    const d = inst.target ?? inst.against;
    if (!d) throw new ActionRejected("refused", "this work names no debtor");
    const home = ctx.idx.people.get(d)?.home;
    if (!isPresent(ctx, d) && s.player.place !== home) throw new ActionRejected("not_here", `${nameOf(ctx, d)} is not here, nor are you at ${pron(ctx, d).his} door`);
    return d;
  }
  if (method === "examine") {
    const t = target ?? inst.tablet;
    if (!t) throw new ActionRejected("bad_params", "examine what?");
    if (ctx.idx.places.has(t)) {
      const p = ctx.idx.places.get(t)!;
      if (s.player.place !== t && !(s.player.place === null && s.player.district === p.district)) throw new ActionRejected("not_here", `you are not at ${p.name}`);
    } else if (ctx.idx.people.has(t)) {
      if (!isPresent(ctx, t)) throw new ActionRejected("not_here", `${nameOf(ctx, t)} is not here`);
    } else {
      const tab = s.tablets[t];
      if (!tab || tab.holder !== "player" || tab.location !== "held") throw new ActionRejected("unknown_target", "you do not hold that tablet");
    }
    return t;
  }
  return null;
}

function requireScribe(ctx: Ctx): string {
  const p = placeHere(ctx);
  const scribe = presentPeople(ctx).find((w) => ctx.idx.people.get(w)?.role === "scribe");
  if (!placeHas(p, "read") && !placeHas(p, "write") && !placeHas(p, "consult") && !scribe) throw new ActionRejected("no_scribe", "there is no scribe here");
  return scribe ?? p?.terms?.keeper ?? "world";
}

function heldTablet(ctx: Ctx, inst: JobInstance): Tablet | null {
  const t = inst.tablet ? ctx.state.tablets[inst.tablet] : undefined;
  return t && t.holder === "player" && t.location === "held" ? t : null;
}

function readLines(ctx: Ctx, t: Tablet): string[] {
  const known = new Set(ctx.state.literacy.known_signs);
  const out: string[] = [];
  let flat = 0;
  const damaged = new Set(t.damaged_signs);
  for (const line of t.lines) {
    const ids = line.signs.flatMap((sg) => {
      const k = flat++;
      return sg.sign !== undefined && !damaged.has(k) ? [sg.sign] : [];
    });
    if (ids.length > 0 && ids.every((id) => known.has(id))) {
      out.push(line.translation);
      if (line.fact) t.facts_read[line.fact] = true;
    }
  }
  return out;
}

function hearAll(ctx: Ctx, t: Tablet, reader: string): string[] {
  t.heard = t.lines.map((l, i) => ({ line: i, from: reader, text: l.translation }));
  return t.lines.map((l) => l.translation);
}

const STOCK_VOID: Record<VoidReason, string> = {
  paid: "I paid it; here is my receipt.",
  lost_certificate: "The elders gave me a certificate against that tablet; here it is.",
  edict: "The king's decree washed that debt away.",
  rebel_doubted: "That tablet is dated by Rim-Sin; who knows what it is worth now?",
  renewal: "That is the old debt written again; the decree broke it.",
  crown_review: "That was the rebel palace's business; the crown has reviewed it.",
};

function investigateDebt(ctx: Ctx, inst: JobInstance, method: InvestigateMethod, who: string | null): string {
  const s = ctx.state;
  const t = inst.tablet ? s.tablets[inst.tablet] : null;
  const rng = rngResume(ctx, `job/${inst.id}`);
  const tv = inst.truth, vr = inst.void_reason, fk = inst.false_kind;
  switch (method) {
    case "read": {
      const ht = heldTablet(ctx, inst);
      if (!ht) return "There is no tablet in your hands to read.";
      const lines = readLines(ctx, ht);
      return lines.length ? `You make out: ${lines.join(" ")}` : "You cannot make out the signs.";
    }
    case "consult_scribe": {
      const ht = heldTablet(ctx, inst);
      if (!ht) return "The scribe shrugs: without the tablet he can tell you nothing.";
      const reader = requireScribe(ctx);
      let text = `The scribe reads: ${hearAll(ctx, ht, reader).join(" ")}`;
      if (tv === "void" && vr === "edict") text += " He adds: \"This was before the king's decree; some say such loans are broken.\"";
      const found = chance(ctx, rng, "jobs.scribe_fresh_clay", 5000);
      if (fk === "forged" && found) text += " He frowns: \"The clay is fresh for a tablet of that year.\"";
      return text;
    }
    case "ask_witness": {
      fireTrigger(ctx, "first_witness_asked");
      const listed = t ? t.witnesses.includes(who!) : false;
      const name = nameOf(ctx, who);
      if (!listed) return NEUTRAL_PERSON(name);
      if (tv === "false") return `${name} says: "I never witnessed any such loan."`;
      if (tv === "void" && vr === "paid") return `${name} says: "I saw it paid back, every grain."`;
      return `${name} says: "Yes, I saw the silver weighed out."`;
    }
    case "check_date": {
      const p = placeHere(ctx);
      if (!(p?.terms?.court?.venue === "elders" || placeHas(p, "write"))) throw new ActionRejected("not_here", "the elders or a scribe can tell you about dates");
      const ht = heldTablet(ctx, inst);
      if (!ht || !(ht.facts_read.date || ht.heard.some((h) => ht.lines[h.line]?.fact === "date"))) return "You must first read or hear the date.";
      if (tv === "void" && (vr === "edict" || vr === "renewal")) return "\"That is before the decree.\"";
      if (tv === "void" && vr === "rebel_doubted") return "\"Dated by Rim-Sin; nobody knows what that is worth.\"";
      if (ht.tells.includes("bad_year_name")) return "\"There is no such year.\"";
      return "\"That is after the decree.\"";
    }
    case "visit_debtor": {
      const name = nameOf(ctx, who);
      const honest = (ctx.idx.people.get(who!)?.traits.honesty ?? 50) >= 30;
      if (tv === "false") return fk === "wrong_person" ? `${name} says: "That is not my name on it."` : `${name} says: "I never borrowed from him."`;
      if (tv === "void") return `${name} says: "${STOCK_VOID[vr!]}"`;
      return honest ? `${name} admits the debt and pleads poverty.` : `${name} denies ${pron(ctx, inst.against ?? "").he} owes anything.`;
    }
    case "check_seal": {
      const name = nameOf(ctx, who);
      if (t && t.tells.includes("seal_mismatch") && s.player.seals_seen.includes(who!)) return `The seal on the tablet is not ${name}'s.`;
      return `The seal matches what you know of ${name}'s.`;
    }
    case "examine": {
      const found = chance(ctx, rng, "jobs.examine_fresh_clay", 3000);
      if (t && fk === "forged" && found) return "The clay is fresh; this tablet is not old.";
      return "The clay and the envelope look as they should.";
    }
  }
}

function clueRow(job: Job, method: InvestigateMethod, target: string | null) {
  const rows = (job.clues ?? []).filter((r) => r.method === method);
  const exact = rows.find((r) => r.target === target);
  if (exact) return exact;
  if (method === "read" || method === "consult_scribe") return rows.find((r) => r.target === null || r.target === job.template) ?? null;
  // a null-target row matches anyone without a row of their own
  return rows.find((r) => r.target === null) ?? null;
}

function investigateScripted(ctx: Ctx, inst: JobInstance, method: InvestigateMethod, who: string | null): string {
  const job = jobOf(ctx, inst);
  const truth = inst.truth!;
  const pick = (row: ReturnType<typeof clueRow>) => {
    const txt = row?.texts[truth] ?? row?.texts.all;
    return txt && txt.trim() ? txt : null;
  };
  switch (method) {
    case "read": {
      const ht = heldTablet(ctx, inst);
      const lines = ht ? readLines(ctx, ht) : [];
      if (ht && lines.length === 0) return "You cannot make out the signs.";
      return pick(clueRow(job, "read", null)) ?? (lines.length ? `You make out: ${lines.join(" ")}` : "There is nothing here for you to read.");
    }
    case "consult_scribe": {
      const reader = requireScribe(ctx);
      const ht = heldTablet(ctx, inst);
      const heard = ht ? hearAll(ctx, ht, reader) : [];
      return pick(clueRow(job, "consult_scribe", null)) ?? pick(clueRow(job, "read", null)) ?? (heard.length ? `The scribe reads: ${heard.join(" ")}` : "The scribe has nothing to read.");
    }
    case "ask_witness":
      fireTrigger(ctx, "first_witness_asked");
      return pick(clueRow(job, method, who)) ?? NEUTRAL_PERSON(nameOf(ctx, who));
    case "visit_debtor": {
      const row = pick(clueRow(job, method, who));
      if (row) return row;
      const name = nameOf(ctx, who);
      if (truth === "void") return `${name} says: "That claim has no force; it was settled long ago."`;
      if (truth === "false") return `${name} says: "That is a lie; I owe him nothing."`;
      return `${name} does not deny it.`;
    }
    case "check_seal":
    case "check_date":
      return pick(clueRow(job, method, who)) ?? (who ? NEUTRAL_PERSON(nameOf(ctx, who)) : "Nothing comes of it.");
    case "examine": {
      const row = pick(clueRow(job, method, who));
      if (row) return row;
      return ctx.idx.people.has(who ?? "") ? NEUTRAL_PERSON(nameOf(ctx, who)) : NEUTRAL_PLACE;
    }
  }
}

registerAction("jobs", {
  type: "investigate",
  handler(ctx, { job, method, person, target }) {
    const s = ctx.state;
    const inst = activeJob(ctx, job);
    const j = jobOf(ctx, inst);
    if (j.mode === "errand") throw new ActionRejected("refused", "there is nothing to investigate in an errand");
    const who = methodTarget(ctx, inst, method, person, target);
    if (method === "consult_scribe") {
      const reader = requireScribe(ctx);
      const fee = feeHere(ctx, "consult", "scribe_reading", 10);
      paySilver(ctx, fee, reader !== "world" && s.people[reader] ? personAcct(reader) : "world");
    }
    const text = j.mode === "debt" ? investigateDebt(ctx, inst, method, who) : investigateScripted(ctx, inst, method, who);
    if (inst.status === "accepted") inst.status = "investigating";
    if (who && !inst.visited.includes(who)) inst.visited.push(who);
    addClue(ctx, inst, method, text, who ?? method);
    if (COST[method] > 0) passTime(ctx, COST[method], "You ask about.");
  },
});

// ---------- demand (§9.4 on the job's claim) ----------

const debtOfJob = (ctx: Ctx, inst: JobInstance) => (inst.tablet ? Object.values(ctx.state.debts).find((d) => d.tablet === inst.tablet) : undefined);

registerAction("jobs", {
  type: "demand",
  handler(ctx, { job }) {
    const s = ctx.state;
    const inst = activeJob(ctx, job);
    const j = jobOf(ctx, inst);
    const debtor = inst.target ?? inst.against;
    if (!debtor) throw new ActionRejected("refused", "this work names no one to demand of");
    const name = personOf(ctx, debtor).name;
    if (!isPresent(ctx, debtor) && s.player.place !== ctx.idx.people.get(debtor)?.home) throw new ActionRejected("not_here", `${name} is not here, nor are you at ${pron(ctx, debtor).his} door`);
    inst.status = "acting";
    const say = (text: string) => emit(ctx, "said", `${name}: "${text}"`, { person: debtor });
    advance(ctx, 2);
    if (inst.truth === "void") return say(j.mode === "debt" && inst.void_reason ? STOCK_VOID[inst.void_reason] : "That claim has no force; it was settled long ago.");
    if (inst.truth === "false") return say(inst.false_kind === "wrong_person" ? "That is not my name." : "I owe him nothing. Go away.");
    const kind = j.claim?.kind;
    if (kind === "silver" || kind === "barley" || j.mode === "debt") {
      const d = debtOfJob(ctx, inst);
      const left = d ? d.owed - d.paid : inst.amount ?? 0;
      const have = available(ctx, debtor, "silver");
      const pay = have >= left ? left : 2 * have >= left ? Math.ceil(left / 2) : 0;
      if (pay === 0) {
        if (d) d.status = "defaulted";
        emit(ctx, "default", `${name} cannot pay. ${pron(ctx, debtor).He} pleads hardship.`, { person: debtor });
        return;
      }
      moveSilver(ctx, personAcct(debtor), "player", pay);
      inst.recovered_grains += pay;
      if (d) {
        d.paid += pay;
        if (d.paid >= d.owed) settleDebt(ctx, d);
      }
      if (pay >= left) inst.achieved = true;
      emit(ctx, "payment", `${name} pays ${pay} grains.`, { job: inst.id, amount: pay });
      recordDeed(ctx, { kind: "collect_sound", deltas: { ...DEED_DELTAS.collect_sound }, victim: debtor, victimAware: true });
      return;
    }
    if (kind === "goods" || kind === "person" || kind === "document") {
      inst.achieved = true;
      if (kind === "goods" && j.claim?.subject) inst.recovered_goods!.push({ good: j.claim.subject, qty: 1 });
      if (kind === "document" && inst.tablet && s.tablets[inst.tablet]?.holder === debtor) transferTablet(ctx, inst.tablet, "player");
      return say(kind === "person" ? "Take them, then; I want no quarrel with the judges." : "Take it, then; I want no quarrel with the judges.");
    }
    say("What do you want of me?");
  },
});

// ---------- seizure and orders (§11.5) ----------

/** People present who will witness a seizure (§12.1): hired witnesses; ward known: neighbours free; garrison known: soldiers for 3 grains. */
function seizureWitnesses(ctx: Ctx, exclude: string[]): { witnesses: string[]; fee: number } {
  const s = ctx.state;
  const hired = s.player.hires.filter((h) => h.kind === "witness").length;
  const out: string[] = [];
  for (let i = 0; i < hired; i++) out.push(`hired:${i}`);
  let fee = 0;
  for (const w of presentPeople(ctx).sort()) {
    if (exclude.includes(w) || out.length >= 2) continue;
    const p = ctx.idx.people.get(w)!;
    if (p.faction === "ward" && atLeast(ctx, "ward", "known")) out.push(w);
    else if (p.role === "soldier" && atLeast(ctx, "garrison", "known")) {
      out.push(w);
      fee += 3;
    }
  }
  return { witnesses: out.slice(0, 2), fee };
}

function orderFor(ctx: Ctx, kind: "enter" | "hold" | "field", target: string): boolean {
  const d = today(ctx.state);
  return ctx.state.law.orders.some((o) => o.kind === kind && o.target === target && o.until_day >= d);
}

function seizeContext(ctx: Ctx, params: { job?: string; tablet?: string }) {
  const s = ctx.state;
  if (params.job) {
    const inst = activeJob(ctx, params.job);
    const job = jobOf(ctx, inst);
    const debtor = inst.target ?? inst.against;
    if (!debtor) throw new ActionRejected("refused", "this work names no one to seize from");
    const t = inst.tablet ? s.tablets[inst.tablet] : undefined;
    const valid = inst.truth === "sound" && (!t || (!legallyVoid(ctx, t) && t.authenticity === "genuine"));
    const holds = !t || (t.holder === "player" && t.location === "held");
    return { inst, job, debtor, tablet: t, valid, holds, grainsOwed: (debtOfJob(ctx, inst)?.owed ?? inst.amount ?? 0) - (debtOfJob(ctx, inst)?.paid ?? 0) };
  }
  const t = s.tablets[params.tablet!];
  if (!t) throw new ActionRejected("unknown_target", "no such tablet");
  const d = Object.values(s.debts).find((x) => x.tablet === t.id);
  if (!d || d.creditor !== "player") throw new ActionRejected("no_claim_tablet", "that tablet is no claim of yours");
  const due = d.status === "due" || d.status === "defaulted";
  const valid = due && d.paid < d.owed && !legallyVoid(ctx, t) && t.authenticity === "genuine";
  return { inst: null, job: null, debtor: d.debtor, tablet: t, valid, holds: t.holder === "player" && t.location === "held", grainsOwed: d.owed - d.paid };
}

registerAction("jobs", {
  type: "seize",
  handler(ctx, params) {
    const s = ctx.state;
    const { inst, job, debtor, tablet, valid, holds, grainsOwed } = seizeContext(ctx, params);
    const dp = personOf(ctx, debtor);
    const inHouse = s.player.place === dp.home;
    if (!isPresent(ctx, debtor) && !inHouse) throw new ActionRejected("not_here", `${dp.name} is not here, nor are you in ${pron(ctx, debtor).his} house`);
    const household = ctx.idx.set.people.filter((p) => p.home === dp.home).map((p) => p.id);
    const { witnesses, fee } = seizureWitnesses(ctx, [debtor, ...household]);
    let ref = "";
    let grains = 0;
    let field: string | null = null;
    if (params.target === "person") {
      const subj = inst?.subject && ctx.idx.people.has(inst.subject) ? inst.subject : null;
      ref = params.item ?? subj ?? household.filter((p) => p !== debtor && s.people[p]?.alive).sort()[0] ?? "";
      if (!ref || !s.people[ref]?.alive) throw new ActionRejected("unknown_target", "there is no one of his household to take");
      if (!subj || ref !== subj) {
        if (!household.includes(ref) || ref === debtor) throw new ActionRejected("bad_params", "only a dependant or slave of the debtor's household can be taken");
      }
    } else if (params.target === "field") {
      field = params.item ?? ctx.idx.set.places.filter((p) => p.field && p.owner === debtor).map((p) => p.id).sort()[0] ?? null;
      if (!field || ctx.idx.places.get(field)?.owner !== debtor) throw new ActionRejected("unknown_target", "he has no field to take");
      ref = field;
    } else {
      grains = Math.min(Math.max(0, grainsOwed), available(ctx, debtor, "silver"));
      ref = debtor;
    }
    const notSeize = !!tablet?.clauses.some((c) => c === "not_seize" || c === `not_seize:${debtor}` || c === `not_seize:${ref}`);
    const needsOrder = inHouse ? !orderFor(ctx, "enter", dp.home) : false;
    const fieldOrder = params.target === "field" ? orderFor(ctx, "field", field!) : true;
    const lawful = valid && holds && witnesses.length >= 2 && !needsOrder && fieldOrder && !notSeize;
    if (fee > 0 && lawful) paySilver(ctx, fee, "world:wages");
    // the seizure
    if (grains > 0) moveSilver(ctx, personAcct(debtor), "player", grains);
    if (params.target === "person") s.people[ref].pledged_to_player = true;
    const z: Seizure = { id: nextId(s, "seizure"), kind: params.target, victim: debtor, ref, day: today(s), lawful, job: inst?.id ?? null, grains, released: false };
    s.law.seizures.push(z);
    fireTrigger(ctx, "first_seizure");
    if (inst) {
      inst.status = "acting";
      inst.recovered_grains += grains;
      if (valid) {
        const k = job?.claim?.kind;
        if (params.target === "person" && inst.subject === ref) inst.achieved = true;
        if (k === "goods") {
          inst.achieved = true;
          if (job?.claim?.subject) inst.recovered_goods!.push({ good: job.claim.subject, qty: 1 });
        }
        if (grains >= grainsOwed && grainsOwed > 0) inst.achieved = true;
      }
    }
    const d = tablet ? Object.values(s.debts).find((x) => x.tablet === tablet.id) : undefined;
    if (d && valid && grains > 0) {
      d.paid += grains;
      if (d.paid >= d.owed) settleDebt(ctx, d);
    }
    if (lawful) {
      emit(ctx, "pledge_taken", `Before witnesses ${taken(ctx, params.target, debtor, ref, grains)} in distraint.`, { seizure: z.id });
      if (params.target === "person") recordDeed(ctx, { kind: "lawful_seizure_person", deltas: { ...STANDING_DEEDS.lawful_seizure_person }, victim: debtor, victimAware: true });
      else recordDeed(ctx, { kind: "collect_sound", deltas: { ...DEED_DELTAS.collect_sound }, victim: debtor, victimAware: true });
    } else {
      emit(ctx, "pledge_taken", `By force, ${taken(ctx, params.target, debtor, ref, grains)}.`, { seizure: z.id });
      const deed = recordDeed(ctx, { kind: "wrongful_seizure", deltas: { ...STANDING_DEEDS.wrongful_seizure }, victim: debtor, victimAware: true });
      openCase(ctx, { claimant: debtor, defendant: "player", kind: "wrongful_seizure", grains, deed: deed.id, job: inst?.id ?? null, statement_true: true, venue: "judges", text: `${dp.name} accuses you of seizing what was not yours to take.` });
      if (inHouse && needsOrder) wrongfulEntry(ctx, dp.home, inst?.id ?? null);
    }
    advance(ctx, 2);
  },
});

/** What a seizure took, in words: silver by the grain, or the goods searched and nothing found, or a person or field. */
function taken(ctx: Ctx, target: string, debtor: string, ref: string, grains: number): string {
  const his = pron(ctx, debtor).his;
  if (target !== "goods") return `you take ${nameOf(ctx, ref)}`;
  return grains > 0 ? `you take ${grains} grains of ${his} silver` : `you go through ${nameOf(ctx, debtor)}'s goods, but there is no silver to take`;
}

/** Entry without an order (§11.5): the householder (or a soldier for a sealed house) brings the charge. */
function wrongfulEntry(ctx: Ctx, place: string, job: string | null): void {
  const p = ctx.idx.places.get(place);
  const owner = p?.owner ?? p?.terms?.keeper ?? p?.who.find((w) => ctx.idx.people.has(w)) ??
    ctx.idx.set.people.filter((x) => x.role === "soldier").map((x) => x.id).sort()[0] ?? null;
  const deed = recordDeed(ctx, { kind: "wrongful_entry", deltas: {}, victim: owner ?? null, victimAware: !!owner });
  if (!owner) return;
  openCase(ctx, { claimant: owner, defendant: "player", kind: "wrongful_entry", grains: PENALTY.wrongful_entry, deed: deed.id, job, statement_true: true, venue: "judges", text: "You are charged with entering a house without the court's order." });
}

registerAction("jobs", {
  type: "request_order",
  handler(ctx, params) {
    const s = ctx.state;
    const venue = sessionHere(ctx);
    if (venue !== "elders" && venue !== "judges") throw new ActionRejected("session_closed", "no court sits here now");
    const kind = params.kind === "hold" || params.kind === "field" ? params.kind : params.kind === "enter" ? "enter" : null;
    if (!kind) throw new ActionRejected("bad_params", "an order is to enter a house, hold a person or take a field");
    let debtor: string | null;
    let tablet: string | null;
    let truth = true;
    let jobId: string | null = null;
    let target: string | null = null;
    if (params.job) {
      const inst = activeJob(ctx, params.job);
      debtor = inst.target ?? inst.against ?? null;
      tablet = inst.tablet && s.tablets[inst.tablet]?.holder === "player" ? inst.tablet : null;
      truth = inst.truth === "sound";
      jobId = inst.id;
      const subj = inst.subject && ctx.idx.places.has(inst.subject) ? inst.subject : null;
      if (subj && kind === "enter") target = subj;
    } else {
      const t = s.tablets[params.tablet!];
      if (!t || t.holder !== "player") throw new ActionRejected("unknown_target", "you do not hold that tablet");
      const d = Object.values(s.debts).find((x) => x.tablet === t.id);
      debtor = d?.debtor ?? null;
      tablet = t.id;
      truth = !!d && d.paid < d.owed;
    }
    if (!target) {
      if (!debtor) throw new ActionRejected("refused", "there is no one to order against");
      const home = ctx.idx.people.get(debtor)?.home ?? null;
      target = kind === "enter" ? home : kind === "hold" ? debtor : ctx.idx.set.places.filter((p) => p.field && p.owner === debtor).map((p) => p.id).sort()[0] ?? null;
    }
    if (!target) throw new ActionRejected("unknown_target", "there is nothing for such an order");
    // a claim that names no one (a document in a house): the tablet is scored against the party it names (§11.5)
    const named = tablet ? (s.tablets[tablet].parties.debtor ?? s.tablets[tablet].parties.party_b ?? null) : null;
    const diff = orderDiff(ctx, debtor ?? named ?? "player", tablet, jobId, truth);
    const need = kind === "enter" && atLeast(ctx, "garrison", "trusted") ? 2 : 4;
    passTime(ctx, 6, "You put your request to the court.");
    if (diff < need) {
      emit(ctx, "said", "The court will not grant the order on what you show.", { job: jobId });
      return;
    }
    s.law.orders.push({ id: nextId(s, "order"), kind, target, job: jobId, tablet, granted_day: today(s), until_day: today(s) + DEFAULT_DEADLINE });
    emit(ctx, "said", `The court grants an order: you may ${kind === "enter" ? `enter ${nameOf(ctx, target)}` : kind === "hold" ? `hold one of ${nameOf(ctx, target)}'s household` : `take ${nameOf(ctx, target)}`}.`, { job: jobId });
  },
});

// ---------- search ----------

registerAction("jobs", {
  type: "search",
  handler(ctx, { place, for: what }) {
    const s = ctx.state;
    const p = ctx.idx.places.get(place);
    if (!p || !p.actions.includes("search")) throw new ActionRejected("refused", "there is nothing here to search");
    if (s.player.place !== place && !(s.player.place === null && s.player.district === p.district)) throw new ActionRejected("not_here", `you are not at ${p.name}`);
    fireTrigger(ctx, "first_search_attempt");
    const lawful = orderFor(ctx, "enter", place) || (p.owner === "player");
    const jobsHere = Object.values(s.jobs).filter((j) => isActive(j) && (j.subject === place || j.against === what || j.subject === what));
    const inst = jobsHere[0] ?? null;
    let found = false;
    // a tablet kept here, a person here, a lot here
    const tab = s.tablets[what];
    if (tab && (tab.kept_at === place || (tab.holder !== "player" && ctx.idx.people.get(tab.holder)?.home === place))) {
      transferTablet(ctx, tab.id, "player");
      found = true;
    }
    const lot = s.inventory.find((l) => l.lot === what && l.where === `place:${place}`);
    if (lot) {
      lot.where = "carried";
      found = true;
    }
    if (ctx.idx.people.has(what)) {
      const { day, watch } = splitTime(s.t);
      if (whereIs(ctx.idx, s, what, day, watch).place === place) found = true;
    }
    if (inst) {
      const job = jobOf(ctx, inst);
      inst.status = "acting";
      if (job.claim?.kind === "document" && inst.truth === "sound" && (job.claim.subject === place || what === inst.tablet)) {
        found = true;
        inst.achieved = true;
        if (inst.tablet && s.tablets[inst.tablet] && s.tablets[inst.tablet].holder !== "player") transferTablet(ctx, inst.tablet, "player");
      }
    }
    emit(ctx, "said", found ? "You search and find what you sought." : "You search, and find nothing.", { place, found });
    recordDeed(ctx, { kind: lawful ? "search" : "wrongful_entry_search", deltas: {}, victim: p.owner ?? null });
    if (!lawful) wrongfulEntry(ctx, place, inst?.id ?? null);
    advance(ctx, 2);
  },
});

// ---------- denounce ----------

registerAction("jobs", {
  type: "denounce",
  handler(ctx, { job, person }) {
    const inst = activeJob(ctx, job);
    const j = jobOf(ctx, inst);
    if (sessionHere(ctx) !== "judges") throw new ActionRejected("session_closed", "only the judges in session hear a denunciation");
    const accused = person ?? j.giver;
    personOf(ctx, accused);
    const rng = rngResume(ctx, `job/${inst.id}`);
    passTime(ctx, 6, "You speak before the judges.");
    inst.status = "acting";
    const kind = j.claim?.kind;
    let upheld: boolean;
    // §3.9 culprit jobs: `against` under sound; the giver himself under false; nobody under void
    if (kind === "culprit") upheld = (inst.truth === "sound" && accused === inst.against) || (inst.truth === "false" && accused === j.giver);
    else if (kind === "defence") upheld = accused === inst.against && inst.truth === "sound";
    else if (accused === j.giver) {
      if (inst.false_kind === "forged") {
        const t = heldTablet(ctx, inst);
        let detected = false;
        for (const _ of t?.tells ?? []) detected = chance(ctx, rng, "court.tell_detected", 3000) || detected;
        upheld = !!t && detected;
      } else upheld = inst.truth === "false";
    } else upheld = false;
    if (inst.truth === "void" && !upheld && kind !== "culprit") {
      emit(ctx, "verdict", "The judges find no fraud; the matter has no force either way. They send you away.", { job: inst.id });
      return;
    }
    if (upheld) {
      emit(ctx, "verdict", `The judges find against ${nameOf(ctx, accused)}.`, { job: inst.id, person: accused });
      fireTrigger(ctx, "first_verdict");
      recordDeed(ctx, { kind: "denounce", deltas: { ...STANDING_DEEDS.denounce }, victim: accused, victimAware: true });
      const fine = Math.min(PENALTY.forgery, available(ctx, accused, "silver"));
      if (fine > 0 && kind !== "defence" && kind !== "culprit") moveSilver(ctx, personAcct(accused), "world:court", fine);
      inst.achieved = true;
      inst.court_result = "won";
      if (kind === "culprit" && inst.truth === "false") close(ctx, inst, "reported_false", j.beats?.false_found);
      else if (kind === "culprit" || kind === "defence") close(ctx, inst, "recovered", j.beats?.success);
      else close(ctx, inst, "reported_false", j.beats?.false_found);
      return;
    }
    // a false accusation before the court is treated like a forged claim (§3.9, §11.6)
    emit(ctx, "verdict", "The judges find your accusation false.", { job: inst.id, person: accused });
    fireTrigger(ctx, "first_verdict");
    inst.court_result = "lost";
    const c = openCase(ctx, { claimant: accused, defendant: "player", kind: "false_accusation", grains: PENALTY.forgery, job: inst.id, statement_true: true, venue: "judges", text: `${nameOf(ctx, accused)} charges you with a false accusation.` });
    void c;
  },
});

// ---------- return_job and closing ----------

/** What the player reads when a commission closes without a written beat: its title and how it ended. */
function closedText(title: string, outcome: string): string {
  switch (outcome) {
    case "recovered": return `Done: ${title}.`;
    case "expired": return `Too late: ${title}. The time for it has passed.`;
    case "failed": return `${title}: it came to nothing.`;
    case "abandoned": return `You give up the work: ${title}.`;
    case "reported_void": return `${title}: you report the claim void.`;
    case "reported_false": return `${title}: you report the claim false.`;
    default: return `${title}: ${outcome.replace(/_/g, " ")}.`;
  }
}

function close(ctx: Ctx, inst: JobInstance, outcome: NonNullable<JobInstance["outcome"]>, beat?: string): void {
  inst.status = "closed";
  inst.outcome = outcome;
  emit(ctx, "job_closed", beat ?? closedText(jobOf(ctx, inst).title, outcome), { job: inst.id, outcome });
}

function pay(ctx: Ctx, from: string, to: string, grains: number): number {
  const s = ctx.state;
  const have = from === "player" ? s.player.silver_grains : s.people[from]?.savings_grains ?? 0;
  const g = Math.min(grains, have);
  if (g > 0) moveSilver(ctx, from === "player" ? "player" : personAcct(from), to === "player" ? "player" : personAcct(to), g);
  return g;
}

/** Hand over what was recovered and take the reward (§3.9 reward kinds). */
function reward(ctx: Ctx, inst: JobInstance): void {
  const job = jobOf(ctx, inst);
  const giver = job.giver;
  const r = job.reward ?? { percent: 20 };
  const rec = inst.recovered_grains;
  if ("percent" in r) {
    const keep = percentOf(rec, r.percent);
    pay(ctx, "player", giver, rec - keep);
  } else {
    pay(ctx, "player", giver, rec);
    if ("grains" in r && r.grains > 0) pay(ctx, giver, "player", r.grains);
    if ("goods" in r) for (const g of r.goods) if (ctx.idx.goods.has(g.good)) addGoods(ctx, g.good, g.qty, "carried", personAcct(giver));
  }
  const t = inst.tablet ? ctx.state.tablets[inst.tablet] : undefined;
  if (t && t.holder === "player" && (job.claim?.kind === "silver" || job.claim?.kind === "barley" || job.mode === "debt")) transferTablet(ctx, t.id, giver);
}

registerAction("jobs", {
  type: "return_job",
  handler(ctx, { job, report }) {
    const inst = activeJob(ctx, job);
    const j = jobOf(ctx, inst);
    if (j.mode === "errand") throw new ActionRejected("refused", "an errand is done by doing it");
    inst.report = report;
    advance(ctx, 1);
    const kind = j.claim?.kind;
    const reportOnly = (kind === "culprit" || kind === "document") && !inst.against && !inst.subject;
    if (report === "recovered") {
      const ok = inst.achieved || inst.recovered_grains > 0 || (reportOnly && inst.truth === "sound") || (kind === "culprit" && inst.truth === "sound");
      if (!ok) throw new ActionRejected("refused", "you have nothing to hand over");
      reward(ctx, inst);
      return close(ctx, inst, "recovered", j.beats?.success);
    }
    if (report === "void") {
      if (inst.truth === "void") {
        const g = ctx.idx.people.get(j.giver);
        if (g?.role === "merchant" && g.faction !== "none") recordDeed(ctx, { kind: "giver_lost_face", deltas: { [g.faction]: -2 }, victim: j.giver, victimAware: true });
        return close(ctx, inst, "reported_void", j.beats?.void_found);
      }
      return close(ctx, inst, "failed", j.beats?.fail);
    }
    if (report === "false") return close(ctx, inst, inst.truth === "false" ? "reported_false" : "failed", inst.truth === "false" ? j.beats?.false_found : j.beats?.fail);
    if (inst.recovered_grains > 0) pay(ctx, "player", j.giver, inst.recovered_grains);
    close(ctx, inst, "failed", j.beats?.fail);
  },
});

// ---------- errand goals, deadlines, holding a free person ----------

function goalMatches(goal: NonNullable<Job["goal"]>, type: ActionType, params: Record<string, unknown>, inst?: JobInstance): boolean {
  // §3.11: `approach` greets as `talk` `greet` would (§17.4.1), so it meets a `talk` goal
  if (goal.action === "talk" && type === "approach") { type = "talk"; params = { ...params, topic: "greet" }; }
  if (goal.action !== type) return false;
  for (const [k, v] of Object.entries(goal.params ?? {})) {
    const p = params[k];
    // #47: a goal's `qty` counts everything bought or sold to it since the errand was accepted
    if (k === "qty" && typeof v === "number" && inst && typeof p === "number") {
      const others = Object.entries(goal.params ?? {}).every(([k2, v2]) => k2 === "qty" || (typeof v2 === "number" ? typeof params[k2] === "number" && (params[k2] as number) >= v2 : JSON.stringify(params[k2]) === JSON.stringify(v2)));
      if (!others) return false;
      inst.goal_qty = (inst.goal_qty ?? 0) + p;
      if (inst.goal_qty < v) return false;
      continue;
    }
    if (typeof v === "number") {
      if (typeof p !== "number" || p < v) return false;
    } else if (JSON.stringify(p) !== JSON.stringify(v)) return false;
  }
  return true;
}

/** The goods a goal names, each with its alternatives ("item.beer_bowl|good.beer"). */
export function goalGoods(goal: NonNullable<Job["goal"]>): { goods: string[]; qty: number }[] {
  const p = goal.params as { good?: string; qty?: number; goods?: { good: string; qty: number }[] };
  if (p.goods) return p.goods.map((g) => ({ goods: g.good.split("|"), qty: g.qty }));
  return p.good ? [{ goods: p.good.split("|"), qty: p.qty ?? 1 }] : [];
}

/** §16 whether the player carries what a goal names (each line from any of its alternatives). */
export function carriesGoal(ctx: Ctx, goal: NonNullable<Job["goal"]>, extra = 0): boolean {
  const lines = goalGoods(goal);
  return lines.length > 0 && lines.every((l) => l.goods.reduce((a, g) => a + countGoods(ctx.state, g, ["carried"]), 0) + extra >= l.qty);
}

/** §16 hand over what an errand asks (give with `job`): its goods go to its person. */
/** "a bowl of beer", "2 flat breads": one counted thing takes its article. */
const aGood = (g: { name: string; unit?: string }, n: number) => {
  const w = goodWords(g, n);
  return n === 1 && (g.unit ?? "count") === "count" ? `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}` : w;
};

export function handOver(ctx: Ctx, instId: string, person: string): string {
  const inst = ctx.state.jobs[instId];
  const job = inst ? ctx.idx.jobs.get(inst.job) : undefined;
  if (!inst || !job || !isActive(inst) || job.goal?.action !== "give" || (job.goal.params as { person?: string }).person !== person) throw new ActionRejected("unknown_target", "there is nothing asked of you to give here");
  if (!carriesGoal(ctx, job.goal)) throw new ActionRejected("not_enough_goods", "you do not carry what was asked");
  const words: string[] = [];
  for (const l of goalGoods(job.goal)) {
    let left = l.qty;
    for (const g of l.goods) {
      const n = Math.min(left, countGoods(ctx.state, g, ["carried"]));
      if (n <= 0) continue;
      removeGoods(ctx, g, n, ["carried"], "world");
      const gd = ctx.idx.goods.get(g);
      if (gd) words.push(aGood(gd, n));
      left -= n;
    }
  }
  return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

registerAfterAction({
  name: "jobs.errands",
  run(ctx, type, params) {
    // §3.11: a buy or sell counts only when it traded (a refused haggle is accepted but trades nothing)
    const traded = !((type === "buy" || type === "sell") && !ctx.events.some((e) => e.type === (type === "buy" ? "bought" : "sold")));
    for (const inst of Object.values(ctx.state.jobs).sort((a, b) => a.id.localeCompare(b.id))) {
      if (!isActive(inst)) continue;
      const job = jobOf(ctx, inst);
      if (job.mode !== "errand" || !job.goal) continue;
      let met: boolean;
      if (job.goal.action === "have") {
        // §16 what he carries counts, and what he has eaten of it since it was asked
        const goods = goalGoods(job.goal).flatMap((l) => l.goods);
        const p = params as { good?: string; lots?: number; qty?: number; eat?: boolean };
        if (type === "eat" && p.good && goods.includes(p.good)) inst.goal_qty = (inst.goal_qty ?? 0) + (p.lots ?? 1) * (ctx.idx.goods.get(p.good)?.lot ?? 1);
        if (type === "buy" && p.eat && traded && p.good && goods.includes(p.good)) inst.goal_qty = (inst.goal_qty ?? 0) + (p.qty ?? 1);
        met = carriesGoal(ctx, job.goal, inst.goal_qty ?? 0);
      } else if (job.goal.action === "give" && goalGoods(job.goal).length) {
        met = type === "give" && (params as { job?: string }).job === inst.id;
      } else met = traded && goalMatches(job.goal, type, params, inst);
      if (!met) continue;
      inst.achieved = true;
      reward(ctx, inst);
      close(ctx, inst, "recovered", job.beats?.success);
      returnsOf(ctx, job);
    }
  },
});

/** §16 "Errand returns": what is handed back when the errand is done — goods, and tablets written to the player. */
function returnsOf(ctx: Ctx, job: Job): void {
  if (!job.returns) return;
  const meal: string[] = [];
  let mealGood: string | null = null;
  for (const g of job.returns.goods) {
    if (!g.eaten) { addGoods(ctx, g.good, g.qty, "carried", "world"); continue; }
    // a meal set before him (Amat-Ninsun's supper): eaten at once
    const gd = ctx.idx.goods.get(g.good);
    if (!gd?.food) continue;
    const n = ctx.state.player.needs, lots = g.qty / (gd.lot || 1);
    n.satiety = Math.max(0, Math.min(100, n.satiety + gd.food.satiety * lots));
    n.thirst = Math.max(0, Math.min(100, n.thirst + gd.food.thirst * lots));
    meal.push(`${gd.food.thirst > gd.food.satiety ? "drink" : "eat"} ${aGood(gd, g.qty)}`);
    mealGood ??= g.good;
  }
  // one line for the meal set before him: "You eat a flat bread and drink a bowl of beer with Amat-Ninsun."
  if (meal.length) {
    const words = meal.length < 2 ? meal[0] : `${meal.slice(0, -1).join(", ")} and ${meal[meal.length - 1]}`;
    emit(ctx, "ate", `You ${words} with ${ctx.idx.people.get(job.giver)?.name ?? "them"}.`, { good: mealGood, qty: 1 });
  }
  for (const t of job.returns.tablets) {
    const slots = fillSlots(ctx, t.template, t.slots as Record<string, SlotValue>, { amount: typeof t.slots.amount === "number" ? t.slots.amount : 0 });
    writeTablet(ctx, { template: t.template, slots, holder: "player", date: { ...t.date } as never });
  }
}

registerDawnHook("jobs", {
  name: "jobs.deadlines",
  run(ctx) {
    const s = ctx.state;
    const d = today(s);
    for (const inst of Object.values(s.jobs).sort((a, b) => a.id.localeCompare(b.id))) {
      if ((isActive(inst) || inst.status === "offered") && d > inst.deadline_day) close(ctx, inst, "expired");
    }
    // holding a free person more than 4 days needs an order (§11.5)
    for (const z of s.law.seizures) {
      if (z.kind !== "person" || z.released || z.over_limit_day !== undefined || d - z.day <= 4) continue;
      if (ctx.idx.people.get(z.ref)?.class === "wardum" || orderFor(ctx, "hold", z.victim)) continue;
      z.over_limit_day = d;
      wrongfulEntry(ctx, ctx.idx.people.get(z.victim)?.home ?? "", z.job);
    }
  },
});

// ---------- the jobs view (§17.2) ----------

/** The giver's words with the drawn debtor and sum filled in. */
function claimOf(ctx: Ctx, job: Job, inst: JobInstance): string {
  return job.claim_text.replace("{debtor}", nameOf(ctx, inst.target)).replace("{amount}", inst.amount !== null ? `${silverWords(inst.amount)} of silver` : "some silver");
}

const SHARE_WORDS: Record<number, string> = { 100: "all", 50: "half", 33: "a third", 25: "a quarter", 20: "a fifth", 10: "a tenth" };

/** The reward in words: "a fifth of what is recovered", "a shekel of silver", "4 reed mats". */
function rewardText(ctx: Ctx, job: Job): string {
  const r = job.reward ?? { percent: 20 };
  if ("percent" in r) return `${SHARE_WORDS[r.percent] ?? `${r.percent} parts in a hundred`} of what is recovered`;
  if ("grains" in r) return r.grains > 0 ? `${silverWords(r.grains)} of silver` : "thanks";
  return r.goods.map((g) => { const gd = ctx.idx.goods.get(g.good); return gd ? goodWords(gd, g.qty) : "goods"; }).join(", ");
}

type Marker = View["jobs"][number]["markers"][number];

/** A person where his schedule has him this watch (§17.2), `now` when he is there and not shut inside. */
/** §16 whether a place buys, this watch, something the player carries (a sale can be made there now). */
function buysCarried(ctx: Ctx, place: Place, watch: string): boolean {
  return (place.terms?.goods ?? []).some((g) => g.buys && (!g.watches || g.watches.includes(watch as never)) && countGoods(ctx.state, g.good, ["carried"]) > 0);
}

function personMarker(ctx: Ctx, id: string, orHome: boolean, sale = false): Marker | null {
  const p = ctx.idx.people.get(id);
  if (!p) return null;
  const { day, watch } = splitTime(ctx.state.t);
  const w = whereIs(ctx.idx, ctx.state, id, day, watch);
  const at = w.place ? ctx.idx.places.get(w.place) : undefined;
  // a sale with him is "now" only where he trades what the player carries
  if (at) return { district: at.district, place: at.id, person: id, now: !w.inside_closed && (!sale || buysCarried(ctx, at, watch)) };
  const home = orHome ? ctx.idx.places.get(p.home) : undefined;
  return home ? { district: home.district, place: home.id, person: id, now: false } : null;
}

/** A place, `now` when it can be entered this watch and, for a `buy` goal, sells that good now. */
function placeMarker(ctx: Ctx, id: string, good?: string, sale = false): Marker | null {
  const place = ctx.idx.places.get(id);
  if (!place) return null;
  const { day, watch } = splitTime(ctx.state.t);
  let now = placeEnterable(ctx.idx, ctx.state, id, day, watch) && (!sale || buysCarried(ctx, place, watch));
  if (now && good) {
    const row = place.terms?.goods?.find((g) => g.good === good && g.sells);
    now = !!row && (!row.watches || row.watches.includes(watch));
  }
  return { district: place.district, place: id, person: null, now };
}

function markersOf(ctx: Ctx, inst: JobInstance): View["jobs"][number]["markers"] {
  const job = ctx.idx.jobs.get(inst.job);
  // §16: an open errand marks where its goal is done, and only that
  if (job?.mode === "errand" && job.goal && inst.status !== "closed") {
    const gp = job.goal.params as { place?: string; person?: string; good?: string };
    // §16 a goal of goods is marked where the first good still wanting is sold; once carried, at its person
    const missing = goalGoods(job.goal).find((l) => l.goods.reduce((a, g) => a + countGoods(ctx.state, g, ["carried"]), 0) < l.qty);
    const sale = job.goal.action === "sell";
    const handOverReady = job.goal.action === "give" && goalGoods(job.goal).length > 0 && !missing;
    const good = job.goal.action === "buy" || job.goal.action === "have" ? gp.good?.split("|")[0]
      : job.goal.action === "give" && missing ? missing.goods[0] : undefined;
    const found: (Marker | null)[] = gp.place ? [placeMarker(ctx, gp.place, good)]
      : gp.person && (handOverReady || !goalGoods(job.goal).length || job.goal.action !== "give") ? [personMarker(ctx, gp.person, true)]
      : (job.marks ?? []).map((m) => (m.startsWith("person.") ? personMarker(ctx, m, false, sale) : placeMarker(ctx, m, good, sale)));
    const out = found.filter((m): m is Marker => !!m);
    // those that can be done now first, the rest in the order given
    return [...out.filter((m) => m.now), ...out.filter((m) => !m.now)];
  }
  const out: Marker[] = [];
  const person = (id: string | null | undefined) => {
    const p = id ? ctx.idx.people.get(id) : undefined;
    if (!p) return;
    const { day, watch } = splitTime(ctx.state.t);
    const w = whereIs(ctx.idx, ctx.state, p.id, day, watch);
    out.push({ district: ctx.idx.places.get(p.home)?.district ?? "", place: p.home, person: p.id, now: w.place === p.home && !w.inside_closed });
  };
  person(inst.giver);
  if (inst.status !== "offered") person(inst.against ?? inst.target);
  const subj = inst.subject ? ctx.idx.places.get(inst.subject) : undefined;
  if (subj) {
    const { day, watch } = splitTime(ctx.state.t);
    out.push({ district: subj.district, place: subj.id, person: null, now: placeEnterable(ctx.idx, ctx.state, subj.id, day, watch) });
  }
  return out;
}

registerViewSection("jobs", (ctx): View["jobs"] =>
  Object.values(ctx.state.jobs)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((inst) => {
      const job = jobOf(ctx, inst);
      const claim = claimOf(ctx, job, inst);
      return {
        id: inst.id, title: job.title, giver: job.giver, claim_text: claim, reward: rewardText(ctx, job),
        status: inst.status === "closed" ? `closed_${inst.outcome}` : inst.status, deadline_day: inst.deadline_day,
        deadline_label: dateLabel(inst.deadline_day),
        tablet: inst.tablet && ctx.state.tablets[inst.tablet]?.holder === "player" ? inst.tablet : null,
        markers: markersOf(ctx, inst),
        dossier: inst.dossier.map((d) => ({ method: d.method, text: d.text, source: d.source })),
        // an errand's goal is what its giver asks in plain sight (the toll on the tin: give 36 grains)
        goal: job.mode === "errand" && job.goal?.action ? { action: job.goal.action, params: { ...(job.goal.params ?? {}) } } : null,
        ...errandHelp(ctx, inst, job),
      };
    }),
);

// ---------- §16 usual places, next, the buyer's call ----------

const WATCH_AT: Record<string, string> = { dawn: "at dawn", morning: "in the morning", midday: "at midday", afternoon: "in the afternoon", evening: "in the evening", night: "at night" };
const WATCH_BARE: Record<string, string> = { dawn: "dawn", morning: "the morning", midday: "midday", afternoon: "the afternoon", evening: "evening", night: "night" };
const DAY_AND_EVENING = ["dawn", "morning", "midday", "afternoon", "evening"] as const;
const ORDER = ["dawn", "morning", "midday", "afternoon", "evening", "night"];
/** A place's name inside a sentence ("the Landing Steps"). */
export const placeIn = (name: string) => name.replace(/^The /, "the ");
const joinAnd = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")}${xs.length > 2 ? "," : ""} and ${xs[xs.length - 1]}`);
/** "at dawn and in the morning" — each watch named. */
const watchesEach = (ws: string[]) => joinAnd(ws.map((w) => WATCH_AT[w]));
/** "at dawn", "from dawn to evening", "from the afternoon" (runs to night) */
function watchesRun(ws: string[]): string {
  const sorted = [...ws].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const runs: string[][] = [];
  for (const w of sorted) {
    const last = runs[runs.length - 1];
    if (last && ORDER.indexOf(w) === ORDER.indexOf(last[last.length - 1]) + 1) last.push(w); else runs.push([w]);
  }
  return joinAnd(runs.map((r) => (r.length === 1 ? WATCH_AT[r[0]] : r[r.length - 1] === "night" ? `from ${WATCH_BARE[r[0]]}` : `from ${r[0]} to ${r[r.length - 1]}`)));
}

/** The good a sale errand is about: the first good the player carries that one of its places buys. */
function saleGood(ctx: Ctx, places: Place[]): string | null {
  const carried = ctx.state.inventory.filter((l) => l.where === "carried").map((l) => l.good);
  for (const g of carried) if (places.some((p) => (p.terms?.goods ?? []).some((x) => x.buys && x.good === g))) return g;
  return null;
}

function errandHelp(ctx: Ctx, inst: JobInstance, job: Job): { usually: string | null; next: string | null; call: { person: string; text: string } | null; concerns: "tablets" | null } {
  const concerns = job.returns?.tablets.length ? "tablets" as const : null;
  if (job.mode !== "errand" || !job.goal || inst.status === "closed") return { usually: null, next: null, call: null, concerns: null };
  const usually = usualPlaces(ctx, job);
  const markers = markersOf(ctx, inst);
  const next = markers[0]?.now ? null : usually;
  const first = job.marks?.[0];
  const call = job.call && first?.startsWith("person.") && markers.some((m) => m.person === first && m.now) ? { person: first, text: job.call } : null;
  return { usually, next, call, concerns };
}

function usualPlaces(ctx: Ctx, job: Job): string | null {
  const goal = job.goal!;
  const gp = goal.params as { place?: string; person?: string };
  const day = today(ctx.state);
  const name = (id: string) => placeIn(ctx.idx.places.get(id)?.name ?? id);
  if (gp.place) {
    const pl = ctx.idx.places.get(gp.place);
    const d = pl ? ctx.idx.districts.get(pl.district) : undefined;
    return pl ? `${pl.name}, in ${placeIn(d?.name ?? "")}.` : null;
  }
  const marks = job.marks ?? [];
  const personMark = goal.action === "give" && goalGoods(goal).length ? null : gp.person ?? marks.find((m) => m.startsWith("person."));
  if (personMark && (goal.action !== "give" || !goalGoods(goal).length)) {
    const who = ctx.idx.people.get(personMark);
    if (!who) return null;
    const at: { place: string; watches: string[] }[] = [];
    const sale = goal.action === "sell";
    const places = DAY_AND_EVENING.map((w) => scheduledPlace(ctx.idx, personMark, day, w));
    const good = sale ? saleGood(ctx, places.filter((x): x is string => !!x && x !== "home" && x !== "away").map((x) => ctx.idx.places.get(x)!).filter(Boolean)) : null;
    DAY_AND_EVENING.forEach((w, i) => {
      const id = places[i];
      if (!id || id === "away") return;
      const pid = id === "home" ? who.home : id;
      const pl = ctx.idx.places.get(pid);
      if (!pl) return;
      if (sale && !(pl.terms?.goods ?? []).some((g) => g.buys && g.good === good)) return;
      const last = at[at.length - 1];
      if (last && last.place === pid) last.watches.push(w); else at.push({ place: pid, watches: [w] });
    });
    if (!at.length) return null;
    const each = at.map((a) => `at ${name(a.place)} ${watchesEach(a.watches)}`);
    const parts = each.length === 2 ? [`${each[0]}, and ${each[1]}`] : each;
    const gname = good ? bareName(ctx.idx.goods.get(good)?.name ?? "").toLowerCase() : "";
    return sale ? `${who.name} buys ${gname || "goods"} ${joinAnd(parts)}.` : `${who.name} is ${joinAnd(parts)}.`;
  }
  const lines = goalGoods(goal);
  const good = lines[0]?.goods[0];
  if (good) {
    const g = ctx.idx.goods.get(good);
    const parts: string[] = [];
    for (const m of marks) {
      const pl = ctx.idx.places.get(m);
      if (!pl) continue;
      const row = pl.terms?.goods?.find((x) => x.good === good && x.sells);
      if (!row) continue;
      const ws = (pl.open ?? []).filter((w) => !row.watches || row.watches.includes(w));
      if (ws.length) parts.push(`at ${name(pl.id)} ${watchesRun(ws)}`);
    }
    return parts.length && g ? `${bareName(g.name).replace(/^./, (c) => c.toUpperCase())} is sold ${joinAnd(parts)}.` : null;
  }
  const places = marks.map((m) => ctx.idx.places.get(m)).filter((x): x is Place => !!x);
  return places.length ? `${places.map((p) => `${p.name.replace(/^./, (c) => c.toUpperCase())} is open ${watchesRun(p.open ?? [])}`).join("; ")}.` : null;
}
