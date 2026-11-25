// System: credit (docs/engine/README.md §9; §17.4 lend, borrow, collect, repay, extend, forgive,
// forfeit_pledge, set_work, release; §17.2 credit section).
//
// Exposed for the next stage (law, commissions, events):
//   createDebt(ctx, spec): Debt                  — a debt record (no funds move)
//   writeTablet(ctx, spec): Tablet               — a new tablet in state (any template)
//   transferTablet(ctx, tabletId, holder)        — a tablet changes hands
//   legallyVoid(ctx, tablet): VoidReason | "broken" | null  — §9.6 rules 1–5 against the hidden climate
//   settleDebt(ctx, debt, by)                    — mark paid, settle the tablet, free the pledge
//
// Draw discipline: household budgets on household/<monthId>/<person> (one below(41) each); a
// pledged person's flight on pledge/<day>/<person> (one chance draw, only when unfed or at hard work).

import type { SlotValue } from "../types/content.ts";
import { silverWords } from "../money.ts";
import { dateOfDay, monthIdOfDay, romanMonth, siEquivalentBefore, EDICT_DATE, MOMENTS_PER_WATCH } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit, nextId, rngFor } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { writeTablets } from "../newgame.ts";
import { standingBand } from "../money.ts";
import { chance } from "../odds.ts";
import { registerAction, registerDawnHook, registerViewSection } from "../registry.ts";
import { advance } from "../time.ts";
import type { LoanType, VoidReason } from "../types/content.ts";
import type { Debt, Tablet } from "../types/state.ts";
import type { ActionParams } from "../types/actions.ts";
import { SILVER_WRITTEN, sumWritten } from "../tablet_render.ts";
import { feeHere, isPresent, personOf, placeHas, placeHere, presentPeople, record, requirePresent, tabletDate, today, pron, tabletWords, pledgeWords, cap } from "./common.ts";
import { DEED_DELTAS, recordDeed } from "./deeds.ts";
import { fillSlots, openCase } from "./law.ts";
import { addGoods, countGoods, findLot, removeGoods } from "./inventory.ts";
import { balance, BARLEY, moveSilver, personAcct } from "./ledger.ts";
import { paySilver } from "./movement.ts";
import { workHooks } from "./talk_hooks.ts";
import { wantsLoan } from "./town.ts";

type Due = { month: number; year: number };
type Metal = "silver" | "barley";

const monthKey = (d: Due) => d.year * 12 + d.month - 1;
const fromKey = (k: number): Due => ({ year: Math.floor(k / 12), month: (k % 12) + 1 });
const nowKey = (ctx: Ctx) => monthKey(dateOfDay(today(ctx.state)));
/** The rate divisor: silver 20% → 5, barley 33⅓% → 3 (§9.1). */
const rateDiv = (kind: Metal) => (kind === "silver" ? 5 : 3);

/** Amount owed from the start (§9.1): hubullum adds its interest; partnership the agreed share (percent). */
export function owedAtStart(kind: Metal, type: LoanType, principal: number, share = 20): number {
  if (type === "hubullum") return principal + Math.floor(principal / rateDiv(kind));
  if (type === "partnership") return principal + Math.floor((principal * share) / 100);
  return principal;
}

/** A due spec → a month: `harvest` is the next month II; a month must be this month or later, at most 12 ahead. */
export function resolveDue(ctx: Ctx, due: Due | "harvest"): Due {
  const now = nowKey(ctx);
  if (due === "harvest") {
    const { year, month } = dateOfDay(today(ctx.state));
    return { month: 2, year: month < 2 ? year : year + 1 };
  }
  const k = monthKey(due);
  if (!Number.isInteger(due.month) || due.month < 1 || due.month > 12 || k < now || k > now + 12) {
    throw new ActionRejected("bad_params", "the due month must be this month or within the next twelve");
  }
  return { month: due.month, year: due.year };
}

export interface DebtSpec {
  creditor: string;
  debtor: string;
  kind: Metal;
  principal: number;
  loan_type: LoanType;
  due: Due | "harvest";
  tablet: string | null;
  /** partnership share in percent (10–50) */
  share?: number;
  pledge?: Debt["pledge"];
}

/** Create a debt record (no funds move; no tablet is written). */
export function createDebt(ctx: Ctx, spec: DebtSpec): Debt {
  const due = spec.due === "harvest" ? resolveDue(ctx, "harvest") : spec.due;
  const d: Debt = {
    id: nextId(ctx.state, "debt"), tablet: spec.tablet, creditor: spec.creditor, debtor: spec.debtor, kind: spec.kind,
    principal: spec.principal, loan_type: spec.loan_type, due, owed: owedAtStart(spec.kind, spec.loan_type, spec.principal, spec.share),
    paid: 0, status: "open", penalty_applied: false, extended_times: 0, pledge: spec.pledge ?? null,
  };
  ctx.state.debts[d.id] = d;
  return d;
}

export interface TabletWriteSpec {
  template: string;
  slots: Record<string, SlotValue>;
  holder: string;
  parties?: Record<string, string>;
  witnesses?: string[];
  sealed_by?: string[];
  envelope?: boolean;
  date?: Tablet["date"];
  loan_type?: LoanType | null;
  due?: Due | null;
  clauses?: string[];
}

/** Write a new tablet (rendered from its template) held by `holder` ("player" or a person). */
export function writeTablet(ctx: Ctx, spec: TabletWriteSpec): Tablet {
  const s = ctx.state;
  const [id] = writeTablets(ctx.idx, s, {
    template: spec.template, slots: spec.slots, date: spec.date ?? tabletDate(ctx), holder: spec.holder,
    kept: spec.holder === "player" ? "carried" : "person", envelope: { present: spec.envelope ?? false, intact: spec.envelope ?? false },
    condition: "intact", sealed_by: spec.sealed_by, witnesses: spec.witnesses, parties: spec.parties,
  }, { name: s.player.name, name_signs: s.player.name_signs });
  const t = s.tablets[id];
  if (spec.loan_type !== undefined) t.loan_type = spec.loan_type;
  if (spec.due !== undefined) t.due = spec.due;
  if (spec.clauses) t.clauses = [...spec.clauses];
  if (spec.holder === "player") {
    emit(ctx, "tablet_received", `You now hold ${tabletWords(ctx.idx.templates.get(t.template)?.kind ?? t.kind)}.`, { tablet: id });
  }
  return t;
}

/** A tablet changes hands (to "player" or a person); it is then held, not stored or hidden. */
export function transferTablet(ctx: Ctx, tabletId: string, holder: string): void {
  const t = ctx.state.tablets[tabletId];
  if (!t) throw new Error(`transferTablet: no tablet ${tabletId}`);
  t.holder = holder;
  t.location = "held";
  t.kept_at = null;
  if (holder === "player") emit(ctx, "tablet_received", "The tablet is handed to you.", { tablet: tabletId });
}

/** The Samsu-iluna-equivalent (year, month) of a tablet's date (§9.6), or null for an unknown year name. */
function siDate(ctx: Ctx, t: Tablet): Due | null {
  const yn = ctx.idx.yearNames.get(t.date.yearname);
  if (!yn) return null;
  return { year: yn.si_equivalent.year + (t.date.month < yn.si_equivalent.month_from ? 1 : 0), month: t.date.month };
}

function voidByEdict(ctx: Ctx, t: Tablet): boolean {
  if (t.loan_type !== "hubullum" && t.loan_type !== "qiptum") return false;
  if (t.clauses.includes("after_decree") || !ctx.state.hidden.climate.edict_at_ur) return false;
  const d = siDate(ctx, t);
  return !!d && siEquivalentBefore(d, EDICT_DATE);
}

/** §9.6 legally_void: the reason (rule 1–5) or null. Never shown to the player. */
export function legallyVoid(ctx: Ctx, t: Tablet): VoidReason | "broken" | null {
  const s = ctx.state;
  const climate = s.hidden.climate;
  if (t.condition === "broken") return "broken";
  for (const o of Object.values(s.tablets)) {
    if ((o.kind === "verdict" || o.kind === "no_claim" || o.kind === "lost_certificate") && o.status === "valid" && o.clauses.includes(`against:${t.id}`)) {
      return "lost_certificate";
    }
  }
  if (voidByEdict(ctx, t)) return "edict";
  const ren = t.clauses.find((c) => c.startsWith("renewal_of:"));
  if (ren && climate.renewals === "look_through") {
    const orig = s.tablets[ren.slice("renewal_of:".length)];
    if (orig && voidByEdict(ctx, orig)) return "renewal";
  }
  if (t.clauses.includes("rebel_palace") && climate.crown_review === "reviewed") return "crown_review";
  const yn = ctx.idx.yearNames.get(t.date.yearname);
  if (yn?.rebel && climate.rebel_dates === "doubted") {
    const alive = t.witnesses.some((w) => s.people[w]?.alive && !s.people[w]?.fled);
    if (!alive) return "rebel_doubted";
  }
  return null;
}

const debtOfTablet = (ctx: Ctx, tablet: string): Debt | undefined =>
  Object.values(ctx.state.debts).find((d) => d.tablet === tablet);

const remaining = (d: Debt) => Math.max(0, d.owed - d.paid);

/** Barley a household keeps back for its own bread (invented; §9.4 speaks only of silver savings). */
export const BARLEY_RESERVE = 120;

/** NPC's means: silver keeps one month's expenses (§9.4); barley keeps BARLEY_RESERVE. */
export function available(ctx: Ctx, person: string, kind: Metal): number {
  const n = ctx.state.people[person];
  if (!n) return 0;
  if (kind === "barley") return Math.max(0, n.barley_sila - BARLEY_RESERVE);
  return Math.max(0, n.savings_grains - (ctx.idx.people.get(person)?.household.expenses_grains ?? 0));
}

/** Move `amount` of a debt's metal from one party to the other ("player" or a person). */
function payDebtFunds(ctx: Ctx, d: Debt, from: string, to: string, amount: number): void {
  if (amount <= 0) return;
  const acct = (x: string) => (x === "player" ? "player" : personAcct(x));
  if (d.kind === "silver") {
    if (from === "player") paySilver(ctx, amount, acct(to));
    else moveSilver(ctx, acct(from), acct(to), amount);
    return;
  }
  if (from === "player") {
    if (countGoods(ctx.state, BARLEY, ["carried"]) < amount) throw new ActionRejected("not_enough_goods", `you carry less than ${amount} sila of barley`);
    removeGoods(ctx, BARLEY, amount, ["carried"], acct(to));
  } else if (to === "player") addGoods(ctx, BARLEY, amount, "carried", acct(from));
  else throw new Error("payDebtFunds: barley between NPCs");
}

function freePledge(ctx: Ctx, d: Debt): void {
  const s = ctx.state;
  for (const [id, p] of Object.entries(s.pledges)) {
    if (p.debt !== d.id) continue;
    if (p.kind === "person" || p.kind === "slave") {
      const n = s.people[p.ref];
      if (n) {
        n.pledged_to_player = false;
        n.work_level = "none";
      }
    } else if (p.kind === "object") {
      const l = findLot(s, p.ref);
      if (l) {
        l.pledged_to = null;
        if (d.debtor === "player") l.where = "house";
      }
    }
    delete s.pledges[id];
  }
  d.pledge = null;
}

/** A debt is paid in full: the tablet is settled (returned to a player-debtor), the pledge freed. */
export function settleDebt(ctx: Ctx, d: Debt): void {
  d.status = "paid";
  const t = d.tablet ? ctx.state.tablets[d.tablet] : undefined;
  if (t) {
    t.status = "settled";
    if (d.debtor === "player" && t.holder !== "player") transferTablet(ctx, t.id, "player");
  }
  freePledge(ctx, d);
}

/** A receipt tablet for a payment (§10.2), held by the payer; every declared slot is filled (issue #20). */
export function writeReceipt(ctx: Ctx, d: Debt, amount: number): Tablet | null {
  const tpl = [...ctx.idx.templates.values()].filter((x) => x.kind === "receipt").sort((a, b) => a.id.localeCompare(b.id))[0];
  if (!tpl) return null;
  // the receipt's {amount} {good}: the sum in its units, then the metal or the grain (§3.8)
  const slots = fillSlots(ctx, tpl.id, {}, { a: d.debtor, b: d.creditor, amount, good: d.kind === "silver" ? SILVER_WRITTEN : BARLEY, texts: { amount: sumWritten(ctx.idx, d.kind, amount) } });
  return writeTablet(ctx, {
    template: tpl.id, slots, holder: d.debtor, parties: { giver: d.debtor, receiver: d.creditor },
    sealed_by: [d.creditor], clauses: [`receipt_of:${d.tablet ?? d.id}`],
  });
}

// ---------- who would borrow (§9.2) ----------

/** A person keeps less than this spare (§9.4 `available`) and says so when asked about work (invented). */
export const SHORT_OF_SILVER = 360;

/** The whole shekels a person short of silver asks for (more than he has spare, so he accepts), or 0. */
export function wouldBorrow(ctx: Ctx, person: string): number {
  const p = ctx.idx.people.get(person);
  const n = ctx.state.people[person];
  if (!p || ctx.idx.townspeople.has(person) || !n?.alive || n.fled || n.pledged_to_player || n.owned_by_player || p.household.income_grains <= 0) return 0;
  const spare = available(ctx, person, "silver");
  return spare < SHORT_OF_SILVER ? Math.max(1, Math.ceil((spare + 1) / 180)) : 0;
}

// asked about work, a person short of silver asks for a loan (§9.2, §17.4 talk `work`)
workHooks.push((ctx, person) => {
  const n = wouldBorrow(ctx, person);
  if (!n) return false;
  const p = personOf(ctx, person);
  // §17.4: the request carries what the client needs to open the loan already filled in
  const scribe = placeHas(placeHere(ctx), "write") ? "" : ` There is no scribe here: the scribes at ${ctx.idx.places.get("place.school_house")?.name ?? "the House of Tablets"} write loans, and they find the witnesses.`;
  emit(ctx, "said", `${p.name}: "Silver is short in my house. Lend me ${n === 1 ? "a shekel" : `${n} shekels`} before a scribe and two witnesses, and I will seal the tablet.${scribe}"`, { person, request: "lend", request_grains: n * 180 });
  return true;
});

// ---------- lend / borrow (§9.2) ----------

const TEMPLATE_SUM: Record<Metal, string> = { silver: "sum_silver", barley: "sum_barley" };

function loanTemplate(ctx: Ctx, kind: Metal, type: LoanType): string {
  // a partnership is written on the partnership template (kind `partnership`, no loan_type)
  const fits = (t: { kind: string; loan_type?: LoanType | null }) => (type === "partnership" ? t.kind === "partnership" : t.kind === "loan" && t.loan_type === type);
  const tpl = [...ctx.idx.templates.values()]
    .filter((t) => fits(t) && Object.values(t.slots).includes(TEMPLATE_SUM[kind] as never))
    .sort((a, b) => a.id.localeCompare(b.id))[0];
  if (!tpl) throw new ActionRejected("bad_params", `no ${type} loan of ${kind} is written here`);
  return tpl.id;
}

const PLAYER_CLAUSES = new Set(["joint_liability", "not_seize", "after_decree"]);

function parseClauses(type: LoanType, clauses: string[] = []): { clauses: string[]; share: number } {
  let share = 20;
  const out: string[] = [];
  for (const c of clauses) {
    if (PLAYER_CLAUSES.has(c)) out.push(c);
    else if (/^share:\d+$/.test(c) && type === "partnership") {
      share = Number(c.slice(6));
      if (share < 10 || share > 50) throw new ActionRejected("bad_params", "a partnership share is 10–50%");
    } else throw new ActionRejected("bad_params", `unknown clause ${c}`);
  }
  return { clauses: out, share };
}

/** Two witnesses: named and present (not parties), or the scribe supplies his household at the witness fee. */
function chooseWitnesses(ctx: Ctx, parties: string[], named?: string[]): { witnesses: string[]; fee: number } {
  // §12.1 ward bands (stage 2b part 2): suspect or worse, neighbours of the ward refuse; known or better, they witness free
  const ward = ctx.state.player.standing.ward;
  const refuses = (w: string) => ward <= -20 && ctx.idx.people.get(w)?.faction === "ward";
  const present = presentPeople(ctx).filter((w) => !refuses(w));
  if (named) {
    const ok = named.length === 2 && named[0] !== named[1] && named.every((w) => present.includes(w) && !parties.includes(w));
    if (!ok) throw new ActionRejected("no_witnesses", "name two people present who are not parties");
    return { witnesses: [...named], fee: 0 };
  }
  const here = ctx.state.player.place;
  const supplied = present.filter((w) => !parties.includes(w) && ctx.idx.people.get(w)?.home === here).sort();
  if (supplied.length < 2) throw new ActionRejected("no_witnesses", "the scribe has no witnesses to offer");
  const free = ward >= 20;
  return { witnesses: supplied.slice(0, 2), fee: free ? 0 : 2 * feeHere(ctx, "witness", "witness", 3) };
}

function requireScribe(ctx: Ctx): string | null {
  const p = placeHere(ctx);
  if (!placeHas(p, "write")) throw new ActionRejected("no_scribe", "there is no scribe here to write the tablet");
  return p!.terms?.keeper ?? null;
}

/** The person-pledge rules: a dependant of the debtor's household (not the debtor), free or slave. */
function pledgeOf(ctx: Ctx, debtor: string, p: ActionParams["lend"]["pledge"]): Debt["pledge"] {
  if (!p) return null;
  const s = ctx.state;
  if (p.person) {
    const who = ctx.idx.people.get(p.person);
    const home = debtor === "player" ? s.player.home : ctx.idx.people.get(debtor)?.home;
    if (!who || p.person === debtor || who.home !== home || !s.people[p.person]?.alive || s.people[p.person].pledged_to_player) {
      throw new ActionRejected("bad_params", "only a dependant of the debtor's household can be pledged");
    }
    return { kind: who.class === "wardum" ? "slave" : "person", ref: p.person };
  }
  if (p.field) {
    const f = ctx.idx.places.get(p.field);
    if (!f?.field || f.owner !== debtor || Object.values(s.pledges).some((x) => x.ref === p.field)) {
      throw new ActionRejected("bad_params", "the field is not the debtor's to pledge");
    }
    return { kind: "field", ref: p.field };
  }
  if (p.lot) {
    const l = findLot(s, p.lot);
    if (debtor !== "player" || !l || l.pledged_to || (l.where !== "carried" && l.where !== "house")) {
      throw new ActionRejected("bad_params", "only a lot of your own can be pledged");
    }
    return { kind: "object", ref: p.lot };
  }
  throw new ActionRejected("bad_params", "a pledge names a lot, a field or a person");
}

/** The pledge of a debt is held by its creditor (§9.3). */
function holdPledge(ctx: Ctx, debt: Debt, pledge: NonNullable<Debt["pledge"]>, creditor: string): void {
  const s = ctx.state;
  const pid = nextId(s, "pledge");
  s.pledges[pid] = { id: pid, debt: debt.id, kind: pledge.kind, ref: pledge.ref, holder: creditor };
  if (pledge.kind === "person" || pledge.kind === "slave") s.people[pledge.ref].pledged_to_player = creditor === "player";
  if (pledge.kind === "object") {
    const l = findLot(s, pledge.ref)!;
    l.pledged_to = creditor;
    l.where = `place:${ctx.idx.people.get(creditor)?.home ?? "unknown"}`;
  }
}

export interface LoanGrant {
  debtor: string;
  kind: Metal;
  amount: number;
  loan_type: LoanType;
  status: "open" | "due" | "defaulted";
  pledge?: ActionParams["lend"]["pledge"];
}

/**
 * Setup only (engine §2.1 `grant.loans`): a loan the player made this month, already written,
 * witnessed and enveloped, held by the player; due this month and in the given status. No silver
 * moves (the principal is the debtor's already) and no event or lesson is emitted.
 */
export function grantLoan(ctx: Ctx, g: LoanGrant): Debt {
  const s = ctx.state;
  const template = loanTemplate(ctx, g.kind, g.loan_type);
  const due = dateOfDay(today(s));
  const dueM = { month: due.month, year: due.year };
  const pledge = pledgeOf(ctx, g.debtor, g.pledge);
  const witnesses = ctx.idx.set.people.map((p) => p.id).filter((id) => id !== g.debtor && id !== pledge?.ref && ctx.idx.people.get(id)!.class !== "wardum" && s.people[id]?.alive).sort().slice(0, 2);
  const tpl = ctx.idx.templates.get(template)!;
  const tablet = writeTablets(ctx.idx, s, {
    template, date: tabletDate(ctx), holder: "player", kept: "carried", envelope: { present: true, intact: true }, condition: "intact",
    sealed_by: [g.debtor, ...witnesses], witnesses, parties: { creditor: "player", debtor: g.debtor },
    slots: fillSlots(ctx, template, { amount: g.amount, ...("due_month" in tpl.slots ? { due_month: dueM.month } : {}) }, { a: "player", b: g.debtor, witnesses, amount: g.amount }),
  }, { name: s.player.name, name_signs: s.player.name_signs })[0];
  const t = s.tablets[tablet];
  t.loan_type = g.loan_type;
  t.due = dueM;
  t.clauses = ["after_decree", ...(g.loan_type === "hubullum" ? ["interest"] : g.loan_type === "qiptum" ? ["penalty"] : []), ...(pledge ? [`pledge:${pledge.ref}`] : [])];
  t.sums = { silver_grains: g.kind === "silver" ? g.amount : 0, barley_sila: g.kind === "barley" ? g.amount : 0, goods: [] };
  const debt = createDebt(ctx, { creditor: "player", debtor: g.debtor, kind: g.kind, principal: g.amount, loan_type: g.loan_type, due: dueM, tablet, pledge });
  debt.status = g.status;
  if (pledge) holdPledge(ctx, debt, pledge, "player");
  return debt;
}

function makeLoan(ctx: Ctx, side: "lend" | "borrow", params: ActionParams["lend"]) {
  const s = ctx.state;
  const keeper = requireScribe(ctx);
  const other = params.person;
  requirePresent(ctx, other);
  const creditor = side === "lend" ? "player" : other;
  const debtor = side === "lend" ? other : "player";
  if (!Number.isSafeInteger(params.amount) || params.amount <= 0) throw new ActionRejected("bad_params", "amount must be positive");
  const due = resolveDue(ctx, params.due);
  const { clauses, share } = parseClauses(params.loan_type, params.clauses);
  const template = loanTemplate(ctx, params.kind, params.loan_type);
  const pledge = pledgeOf(ctx, debtor, params.pledge);
  const { witnesses, fee: witnessFee } = chooseWitnesses(ctx, [other], params.witnesses);
  // consent (§17.4)
  if (side === "lend") {
    // §24.5 a townsperson who asked the player for this loan takes it whatever his savings
    if (!wantsLoan(ctx, other) && available(ctx, other, params.kind) >= params.amount) throw new ActionRejected("refused", `${personOf(ctx, other).name} has no need of it`);
  } else {
    const band = standingBand(s.player.standing.merchants);
    // §12.1 temple bands (stage 2b part 2): known or better, a temple lender gives god's silver as a simple loan
    // without a pledge; suspect or worse, no temple loans
    const temple = ctx.idx.people.get(other)?.faction === "temple";
    const templeBand = standingBand(s.player.standing.temple);
    if (temple && (templeBand === "suspect" || templeBand === "shunned")) throw new ActionRejected("refused", "the temple will not lend to you");
    const godsSilver = temple && (templeBand === "known" || templeBand === "trusted") && params.loan_type === "simple" && params.kind === "silver";
    if ((!pledge && !godsSilver) || band === "suspect" || band === "shunned" || available(ctx, other, params.kind) < params.amount) {
      throw new ActionRejected("refused", `${personOf(ctx, other).name} will not lend to you on those terms`);
    }
  }
  // funds
  const scribeFee = feeHere(ctx, "write", "scribe", 18);
  const feeTo = keeper && s.people[keeper] ? personAcct(keeper) : "world";
  if (side === "lend") {
    const need = (params.kind === "silver" ? params.amount : 0) + scribeFee + witnessFee;
    if (s.player.silver_grains < need) throw new ActionRejected("not_enough_silver", `you need ${need} grains`);
  } else if (s.player.silver_grains + (params.kind === "silver" ? params.amount : 0) < scribeFee + witnessFee) {
    throw new ActionRejected("not_enough_silver", "you cannot pay the scribe");
  }
  const tmp: Debt = { kind: params.kind } as Debt;
  payDebtFunds(ctx, tmp, creditor, debtor, params.amount);
  paySilver(ctx, scribeFee + witnessFee, feeTo);

  const tablet = writeTablet(ctx, {
    template, holder: creditor, parties: { creditor, debtor }, witnesses, sealed_by: [debtor, ...witnesses], envelope: true,
    slots: fillSlots(ctx, template, { amount: params.amount, ...("due_month" in ctx.idx.templates.get(template)!.slots ? { due_month: due.month } : {}) }, {
      a: creditor, b: debtor, witnesses, amount: params.amount,
    }),
    loan_type: params.loan_type, due,
    clauses: [
      "after_decree",
      ...(params.loan_type === "hubullum" ? ["interest"] : params.loan_type === "qiptum" ? ["penalty"] : []),
      ...(pledge ? [`pledge:${pledge.ref}`] : []),
      ...clauses.filter((c) => c !== "after_decree"),
      ...(params.loan_type === "partnership" ? [`share:${share}`] : []),
    ],
  });
  for (const w of [debtor, ...witnesses]) if (w !== "player" && !s.player.seals_seen.includes(w)) s.player.seals_seen.push(w);
  tablet.sums = { silver_grains: params.kind === "silver" ? params.amount : 0, barley_sila: params.kind === "barley" ? params.amount : 0, goods: [] };
  const debt = createDebt(ctx, { creditor, debtor, kind: params.kind, principal: params.amount, loan_type: params.loan_type, due, tablet: tablet.id, share, pledge });
  if (pledge) {
    holdPledge(ctx, debt, pledge, creditor);
    emit(ctx, "pledge_taken", `${cap(pledgeWords(ctx, pledge))} is held as a pledge.`, { pledge: pledge.ref, kind: pledge.kind, holder: creditor });
    if (creditor === "player") fireTrigger(ctx, "first_pledge");
  }
  emit(ctx, "loan_written", `The scribe writes the loan; it is sealed, witnessed and enveloped.`, { tablet: tablet.id, debt: debt.id, owed: debt.owed });
  fireTrigger(ctx, side === "lend" ? "first_loan_made" : "first_loan_taken");
  fireTrigger(ctx, "first_tablet_written");
  fireTrigger(ctx, "first_envelope");
  record(ctx, side === "lend" ? "loans_made" : "loans_taken");
  advance(ctx, MOMENTS_PER_WATCH);
}

const canWrite = (ctx: Ctx) => placeHas(placeHere(ctx), "write");
registerAction("credit", { type: "lend", handler: (ctx, p) => makeLoan(ctx, "lend", p), available: canWrite });
registerAction("credit", { type: "borrow", handler: (ctx, p) => makeLoan(ctx, "borrow", p as ActionParams["lend"]), available: canWrite });

// ---------- collect, repay, extend, forgive, forfeit (§9.4, §9.5) ----------

function heldClaim(ctx: Ctx, tablet: string): { t: Tablet; d: Debt } {
  const t = ctx.state.tablets[tablet];
  if (!t || t.holder !== "player" || t.location !== "held") throw new ActionRejected("unknown_target", "you do not hold that tablet");
  const d = debtOfTablet(ctx, tablet);
  if (!d || d.creditor !== "player") throw new ActionRejected("no_claim_tablet", "that tablet is no claim of yours");
  return { t, d };
}

registerAction("credit", {
  type: "collect",
  handler(ctx, { tablet }) {
    const s = ctx.state;
    const { t, d } = heldClaim(ctx, tablet);
    const debtor = personOf(ctx, d.debtor);
    if (!isPresent(ctx, d.debtor) && s.player.place !== debtor.home) throw new ActionRejected("not_here", `${debtor.name} is not here, nor are you at ${pron(ctx, d.debtor).his} door`);
    if (d.status === "paid" || d.status === "forgiven" || d.status === "void") throw new ActionRejected("refused", "nothing is owed on it");
    if (d.status === "open" || d.status === "extended") throw new ActionRejected("not_due", "the debt is not yet due");
    const reason = legallyVoid(ctx, t);
    if (reason) {
      emit(ctx, "said", `${debtor.name} will not pay: "${reason === "edict" ? "The king's decree has washed this debt away." : "That tablet is no claim on me."}"`, { person: d.debtor });
      advance(ctx, 2);
      return;
    }
    const left = remaining(d);
    const have = available(ctx, d.debtor, d.kind);
    const unit = d.kind === "silver" ? "grains" : "sila";
    if (have >= left) {
      payDebtFunds(ctx, d, d.debtor, "player", left);
      d.paid += left;
      settleDebt(ctx, d);
      writeReceipt(ctx, d, left);
      emit(ctx, "payment", `${debtor.name} pays the ${left} ${unit} ${pron(ctx, d.debtor).he} owes.`, { debt: d.id, amount: left, kind: d.kind });
      fireTrigger(ctx, "first_payment_received");
      recordDeed(ctx, { kind: "collect_sound", deltas: { ...DEED_DELTAS.collect_sound }, victim: d.debtor, victimAware: true });
      record(ctx, "collected", left);
    } else if (2 * have >= left) {
      const part = Math.ceil(left / 2);
      payDebtFunds(ctx, d, d.debtor, "player", part);
      d.paid += part;
      d.status = "due";
      emit(ctx, "payment", `${debtor.name} pays ${part} ${unit} and asks for time for the rest.`, { debt: d.id, amount: part, kind: d.kind });
      emit(ctx, "said", `${debtor.name}: "Give me time and you shall have the rest."`, { person: d.debtor });
      fireTrigger(ctx, "first_payment_received");
      record(ctx, "collected", part);
    } else {
      d.status = "defaulted";
      emit(ctx, "default", `${debtor.name} cannot pay. ${pron(ctx, d.debtor).He} pleads hardship.`, { debt: d.id, person: d.debtor });
      fireTrigger(ctx, "first_default");
    }
    advance(ctx, 2);
  },
});

registerAction("credit", {
  type: "repay",
  handler(ctx, { tablet, amount, receipt }) {
    const s = ctx.state;
    const d = debtOfTablet(ctx, tablet);
    if (!d || d.debtor !== "player" || !s.tablets[tablet]) throw new ActionRejected("unknown_target", "you owe nothing on that tablet");
    if (d.status === "paid" || d.status === "forgiven" || d.status === "void") throw new ActionRejected("refused", "nothing is owed on it");
    requirePresent(ctx, d.creditor);
    const left = remaining(d);
    if (amount > left) throw new ActionRejected("bad_params", `only ${left} is owed`);
    const onTime = monthKey(d.due as Due) >= nowKey(ctx) && (d.status === "open" || d.status === "extended");
    let fee = 0;
    if (receipt) {
      if (!placeHas(placeHere(ctx), "write")) throw new ActionRejected("no_scribe", "there is no scribe here to write a receipt");
      fee = feeHere(ctx, "write", "scribe", 18);
    }
    if (d.kind === "silver" && s.player.silver_grains < amount + fee) throw new ActionRejected("not_enough_silver", `you need ${amount + fee} grains`);
    payDebtFunds(ctx, d, "player", d.creditor, amount);
    if (fee) {
      const keeper = placeHere(ctx)?.terms?.keeper;
      paySilver(ctx, fee, keeper && s.people[keeper] ? personAcct(keeper) : "world");
      writeReceipt(ctx, d, amount);
    }
    d.paid += amount;
    emit(ctx, "payment", `You pay ${personOf(ctx, d.creditor).name} ${amount}.`, { debt: d.id, amount, kind: d.kind });
    if (remaining(d) === 0) {
      settleDebt(ctx, d);
      if (onTime) recordDeed(ctx, { kind: "repay_on_time", deltas: { ...DEED_DELTAS.repay_on_time }, victim: d.creditor, victimAware: true });
    }
    advance(ctx, 1);
  },
});

registerAction("credit", {
  type: "extend",
  handler(ctx, { tablet, months }) {
    const { d } = heldClaim(ctx, tablet);
    if (!Number.isInteger(months) || months < 1 || months > 6) throw new ActionRejected("bad_params", "extend by 1–6 months");
    if (d.status === "paid" || d.status === "forgiven" || d.status === "void") throw new ActionRejected("refused", "nothing is owed on it");
    requirePresent(ctx, d.debtor);
    extendDebt(ctx, d, months);
    emit(ctx, "extended", `The debt is now due in ${romanMonth((d.due as Due).month)}.`, { debt: d.id, due_label: `${romanMonth((d.due as Due).month)}/Si ${(d.due as Due).year}` });
    advance(ctx, 1);
  },
});

/** Push a debt's due month on; a hubullum loan adds floor(principal × rate × months / 12) (§9.1). */
export function extendDebt(ctx: Ctx, d: Debt, months: number): void {
  d.due = fromKey(monthKey(d.due as Due) + months);
  if (d.loan_type === "hubullum") d.owed += Math.floor((d.principal * months) / (rateDiv(d.kind) * 12));
  d.status = "extended";
  d.extended_times += 1;
  const t = d.tablet ? ctx.state.tablets[d.tablet] : undefined;
  if (t) t.due = d.due;
}

registerAction("credit", {
  type: "forgive",
  handler(ctx, { tablet }) {
    const { t, d } = heldClaim(ctx, tablet);
    if (d.status === "paid" || d.status === "forgiven" || d.status === "void") throw new ActionRejected("refused", "nothing is owed on it");
    t.condition = "broken";
    t.status = "voided";
    d.status = "forgiven";
    freePledge(ctx, d);
    emit(ctx, "forgiven", `You forgive ${personOf(ctx, d.debtor).name} the debt.`, { debt: d.id, person: d.debtor });
    emit(ctx, "tablet_broken", "You break the tablet.", { tablet });
    const poor = ctx.idx.people.get(d.debtor)?.class !== "awilum";
    recordDeed(ctx, { kind: poor ? "forgive_poor" : "forgive", deltas: poor ? { ...DEED_DELTAS.forgive_poor } : {}, victim: d.debtor, victimAware: true });
    record(ctx, "forgiven", remaining(d));
    advance(ctx, 1);
  },
});

registerAction("credit", {
  type: "forfeit_pledge",
  handler(ctx, { tablet }) {
    const s = ctx.state;
    const { d } = heldClaim(ctx, tablet);
    if (d.status !== "defaulted") throw new ActionRejected("not_due", "the debtor has not defaulted");
    if (!d.pledge) throw new ActionRejected("refused", "nothing was pledged on this debt");
    if (d.pledge.kind === "person") throw new ActionRejected("refused", `${personOf(ctx, d.pledge.ref).name} is free: a free person held in pledge stays until the debt is paid and is never yours to take`);
    if (d.pledge.kind === "field") throw new ActionRejected("refused", "a pledged field is yours to farm until the debt is paid, not to take");
    const ref = d.pledge.ref;
    if (d.pledge.kind === "slave") {
      s.people[ref].pledged_to_player = true;
      s.people[ref].owned_by_player = true;
    } else {
      const l = findLot(s, ref);
      if (l) {
        l.pledged_to = null;
        l.where = "house";
      }
    }
    for (const [id, p] of Object.entries(s.pledges)) if (p.debt === d.id) delete s.pledges[id];
    d.pledge = null;
    emit(ctx, "pledge_forfeited", "The pledge is yours.", { debt: d.id, ref });
    advance(ctx, 1);
  },
});

function heldPerson(ctx: Ctx, person: string) {
  const n = ctx.state.people[person];
  if (!n || !n.pledged_to_player) throw new ActionRejected("unknown_target", "you hold no such person");
  return n;
}

registerAction("credit", {
  type: "set_work",
  handler(ctx, { person, level }) {
    heldPerson(ctx, person).work_level = level;
    emit(ctx, "said", `${personOf(ctx, person).name} ${level === "none" ? "will rest" : level === "light" ? "will do light work" : "will work hard"}.`, { person, level });
  },
});

registerAction("credit", {
  type: "release",
  handler(ctx, { person }) {
    const s = ctx.state;
    const n = heldPerson(ctx, person);
    n.pledged_to_player = false;
    n.work_level = "none";
    for (const [id, p] of Object.entries(s.pledges)) {
      if (p.ref !== person) continue;
      if (s.debts[p.debt]) s.debts[p.debt].pledge = null;
      delete s.pledges[id];
    }
    emit(ctx, "said", `${personOf(ctx, person).name} goes home.`, { person });
    advance(ctx, 1);
  },
});

// ---------- dawn: pledged people (§9.3) ----------

registerDawnHook("body", {
  name: "credit.pledged_people",
  run(ctx) {
    const s = ctx.state;
    if (s.t === 0) return;
    const day = today(s);
    for (const p of Object.values(s.pledges).sort((a, b) => a.id.localeCompare(b.id))) {
      if (p.holder !== "player" || (p.kind !== "person" && p.kind !== "slave")) continue;
      const n = s.people[p.ref];
      if (!n?.alive || !n.pledged_to_player) continue;
      const d = s.debts[p.debt];
      const credit = n.work_level === "light" ? 6 : n.work_level === "hard" ? 10 : 0;
      if (d && credit && d.kind === "silver" && !n.owned_by_player && remaining(d) > 0) d.paid += Math.min(credit, remaining(d));
      const fed = countGoods(s, BARLEY, ["house", "carried"]) >= 2;
      if (fed) removeGoods(ctx, BARLEY, 2, ["house", "carried"], "world");
      n.health -= (n.work_level === "hard" ? 1 : 0) + (fed ? 0 : 3);
      const name = ctx.idx.people.get(p.ref)?.name ?? p.ref;
      if (n.health <= 0) {
        n.health = 0;
        n.alive = false;
        n.pledged_to_player = false;
        emit(ctx, "death", `${name} has died in your house.`, { person: p.ref });
        recordDeed(ctx, { kind: "distrainee_died", deltas: { ...DEED_DELTAS.distrainee_died }, victim: p.ref, witnesses: [] });
        const noClaim = !d || d.status === "void" || (!!d.tablet && !!s.tablets[d.tablet] && !!legallyVoid(ctx, s.tablets[d.tablet]));
        if (p.kind === "person" && noClaim) custodyCapital(ctx, d?.debtor ?? p.ref, p.ref);
        delete s.pledges[p.id];
        if (d) d.pledge = null;
        if (s.phase !== "play") return;
        continue;
      }
      if (!fed || n.work_level === "hard") {
        if (chance(ctx, rngFor(ctx, `pledge/${day}/${p.ref}`), "pledge.run_away", 300)) {
          n.pledged_to_player = false;
          n.work_level = "none";
          emit(ctx, "pledge_ran", `${name} has run away.`, { person: p.ref });
          delete s.pledges[p.id];
          if (d) d.pledge = null;
          continue;
        }
      }
      if (d && remaining(d) === 0 && d.status !== "paid") {
        settleDebt(ctx, d);
        emit(ctx, "payment", `${name}'s work has paid the debt.`, { debt: d.id, amount: 0, kind: d.kind });
      }
    }
  },
});

// ---------- dawn: seized people in custody (§11.5, §11.6) ----------

/** §11.6 LE §24: a free distrainee died in custody with no valid claim: a capital case against the player. */
function custodyCapital(ctx: Ctx, claimant: string, dead: string): void {
  const name = ctx.idx.people.get(dead)?.name ?? dead;
  openCase(ctx, {
    claimant, defendant: "player", kind: "person", grains: 0, statement_true: true, capital: true,
    text: `${name} died in your custody, held without a valid claim.`,
  });
}

/** Whether a seizure of a person had a valid claim behind it: the commission's truth is sound, or (no commission) it was lawful. */
function seizureValid(ctx: Ctx, z: { job: string | null; lawful: boolean }): boolean {
  const inst = z.job ? ctx.state.jobs[z.job] : undefined;
  return inst ? inst.truth === "sound" : z.lawful;
}

registerDawnHook("body", {
  name: "credit.custody",
  run(ctx) {
    const s = ctx.state;
    if (s.t === 0 || s.phase !== "play") return;
    for (const z of [...s.law.seizures].sort((a, b) => a.id.localeCompare(b.id))) {
      if (z.kind !== "person" || z.released) continue;
      const n = s.people[z.ref];
      if (!n?.alive || !n.pledged_to_player) continue;
      if (Object.values(s.pledges).some((p) => p.ref === z.ref && p.holder === "player")) continue; // fed by the pledge hook
      const fed = countGoods(s, BARLEY, ["house", "carried"]) >= 2;
      if (fed) removeGoods(ctx, BARLEY, 2, ["house", "carried"], "world");
      n.health -= (n.work_level === "hard" ? 1 : 0) + (fed ? 0 : 3);
      if (n.health > 0) continue;
      n.health = 0;
      n.alive = false;
      n.pledged_to_player = false;
      z.released = true;
      const name = ctx.idx.people.get(z.ref)?.name ?? z.ref;
      emit(ctx, "death", `${name} has died in your custody.`, { person: z.ref });
      recordDeed(ctx, { kind: "distrainee_died", deltas: { ...DEED_DELTAS.distrainee_died }, victim: z.ref, witnesses: [] });
      const free = ctx.idx.people.get(z.ref)?.class !== "wardum";
      if (free && !seizureValid(ctx, z)) custodyCapital(ctx, z.victim, z.ref);
    }
  },
});

// ---------- month start: budgets, harvest, due dates (§9.4, §9.5) ----------

registerDawnHook("month_start", {
  name: "credit.month",
  run(ctx) {
    const s = ctx.state;
    if (s.t === 0) return;
    const day = today(s);
    const mid = monthIdOfDay(day);
    const month = dateOfDay(day).month;
    // household budgets
    for (const id of Object.keys(s.people).sort()) {
      const n = s.people[id];
      const p = ctx.idx.people.get(id);
      // §3.20 the townspeople keep no household budget; their storylines carry them
      if (!p || ctx.idx.townspeople.has(id) || !n.alive || n.fled || n.owned_by_player) continue;
      const h = p.household;
      const shock = Math.floor(((rngFor(ctx, `household/${mid}/${id}`).below(41) - 20) * h.income_grains) / 100);
      let delta = h.income_grains - h.expenses_grains + shock + (month === 3 ? h.harvest_income_grains : 0);
      const have = balance(s, "silver", personAcct(id));
      if (have + delta < 0) delta = -have;
      if (delta > 0) moveSilver(ctx, "world:households", personAcct(id), delta);
      else if (delta < 0) moveSilver(ctx, personAcct(id), "world:households", -delta);
    }
    // pledged fields: the harvest goes to the holder (III/1)
    if (month === 3) {
      for (const p of Object.values(s.pledges).sort((a, b) => a.id.localeCompare(b.id))) {
        if (p.kind !== "field" || p.holder !== "player") continue;
        const y = ctx.idx.places.get(p.ref)?.field?.yield_sila ?? 0;
        if (y > 0) {
          addGoods(ctx, BARLEY, y, "house", "world");
          emit(ctx, "ambient", `The harvest of the pledged field comes to your house: ${y} sila.`, { field: p.ref, sila: y });
        }
      }
    }
    // due dates, in due order
    const now = nowKey(ctx);
    const due = Object.values(s.debts)
      .filter((d) => (d.status === "open" || d.status === "extended") && monthKey(d.due as Due) < now)
      .sort((a, b) => monthKey(a.due as Due) - monthKey(b.due as Due) || a.id.localeCompare(b.id));
    for (const d of due) {
      if (remaining(d) === 0) continue;
      if (d.loan_type === "qiptum" && !d.penalty_applied) {
        d.owed += Math.floor(d.principal / rateDiv(d.kind));
        d.penalty_applied = true;
      }
      if (d.debtor === "player") {
        if (s.player.standing.merchants >= 20 && d.extended_times === 0) {
          extendDebt(ctx, d, 1);
          emit(ctx, "extended", `${ctx.idx.people.get(d.creditor)?.name ?? "Your creditor"} gives you another month.`, { debt: d.id, due_label: `${romanMonth((d.due as Due).month)}/Si ${(d.due as Due).year}` });
        } else {
          d.status = "defaulted";
          emit(ctx, "default", "A debt of yours has fallen due unpaid.", { debt: d.id, person: d.creditor });
          fireTrigger(ctx, "first_default");
          recordDeed(ctx, { kind: "default", deltas: { ...DEED_DELTAS.default }, victim: d.creditor, victimAware: true, witnesses: [] });
        }
      } else d.status = "due";
    }
  },
});

// ---------- view: credit (§17.2) ----------

registerViewSection("credit", (ctx) =>
  Object.values(ctx.state.debts)
    .filter((d) => d.tablet && (d.creditor === "player" || d.debtor === "player"))
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((d) => {
      const due = d.due as Due;
      return {
        tablet: d.tablet!, role: d.creditor === "player" ? ("creditor" as const) : ("debtor" as const),
        counterparty: d.creditor === "player" ? d.debtor : d.creditor,
        due_label: `${romanMonth(due.month)}/Si ${due.year}`, owed_grains: remaining(d), status_word: d.status,
        pledge: d.pledge ? { kind: d.pledge.kind, ref: d.pledge.ref } : null,
      };
    }),
);
