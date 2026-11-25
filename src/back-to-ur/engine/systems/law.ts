// System: law and courts (docs/engine/README.md §11, §17.4 "Law"): sue, appear, swear, refuse_oath,
// settle, accept_offer, pay_fine; cases against the player (openCase), venues and sessions, default
// for absence, evidence scores, the oath, settlement, verdicts, penalties (§11.6), detention and the
// capital sentence, the tablet of no claim, orders (§11.5, used by request_order in jobs.ts), the
// creditor's suit on a defaulted debt (§9.4) and the view's `cases` section (§17.2).
//
// Randomness: one resumed stream per case, `court/<case>` (§4): forgery tells (in tell order), then
// each witness named (in order), then the NPC's oath, then settlements and composition.

import { favourUsed, findFavour, useFavour } from "../favours.ts";
import { sumOfWritten } from "../tablet_render.ts";
import type { Written } from "../types/content.ts";
import { silverWords } from "../money.ts";
import { dateOfDay, romanMonth, splitTime, watchIndex, WATCHES, writtenDay, type Watch } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit, nextId, rngResume } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { GRAINS_PER_MINA, shekels } from "../money.ts";
import { chance } from "../odds.ts";
import { registerAction, registerAfterAction, registerDawnHook, registerViewSection, registerWatchHook } from "../registry.ts";
import { advance } from "../time.ts";
import { placeEnterable } from "../schedule.ts";
import type { ActionType } from "../types/actions.ts";
import type { Faction, Place, SlotValue, Venue } from "../types/content.ts";
import type { CaseState, Debt, JobInstance, Tablet } from "../types/state.ts";
import type { View } from "../types/view.ts";
import { personOf, placeHere, presentPeople, tabletDate, today, pron } from "./common.ts";
import { available, createDebt, legallyVoid, settleDebt, writeTablet } from "./credit.ts";
import { changeStanding, recordDeed } from "./deeds.ts";
import { takeFromLot } from "./inventory.ts";
import { moveSilver, personAcct } from "./ledger.ts";
import { playerDies } from "./needs.ts";
import { STANDING_DEEDS } from "./standing.ts";
import { passTime } from "./time.ts";
import { quote } from "./trade.ts";

export const ELDERS_LIMIT = shekels(10);
export const COMPOSITION_GRAINS = GRAINS_PER_MINA;
const OPEN_STAGES: CaseState["stage"][] = ["filed", "summoned", "hearing", "oath_ordered"];
export const caseOpen = (c: CaseState) => OPEN_STAGES.includes(c.stage);

/** Penalties of §11.6 and §19.3, in grains (paid by the loser to the account named). */
export const PENALTY = {
  wrongful_seizure: shekels(20),
  wrongful_entry: shekels(5),
  forgery: shekels(10),
  injury: { awilum: shekels(10), mushkenum: shekels(5), wardum: shekels(2) },
  slave_killed: shekels(25),
} as const;

// ---------- venues and sessions ----------

/** The place where a venue sits (content: terms.court.venue), first by id. */
export function venuePlace(ctx: Ctx, venue: Venue): Place | undefined {
  return ctx.idx.set.places.filter((p) => p.terms?.court?.venue === venue).sort((a, b) => a.id.localeCompare(b.id))[0];
}

const courtOf = (p: Place | undefined) => p?.terms?.court;

/** The venue sitting at the player's place now, or null. */
export function sessionHere(ctx: Ctx): Venue | null {
  const court = courtOf(placeHere(ctx));
  if (!court) return null;
  const { day, watch } = splitTime(ctx.state.t);
  return court.days.includes(dateOfDay(day).day) && court.watches.includes(watch) ? court.venue : null;
}

/** First day ≥ `from` on which the venue sits: a session day on which its place can be entered at the session's first watch (§11.2). */
export function nextSessionDay(ctx: Ctx, venue: Venue, from: number): number {
  const place = venuePlace(ctx, venue);
  const court = courtOf(place);
  const days = court?.days.length ? court.days : [1, 2, 3, 4];
  const first = (court?.watches[0] ?? "morning") as Watch;
  const sits = (d: number) => days.includes(dateOfDay(d).day) && (!place || placeEnterable(ctx.idx, ctx.state, place.id, d, first));
  let d = from;
  for (let i = 0; i < 400 && !sits(d); i++) d++;
  return d;
}

function lastSessionWatch(ctx: Ctx, venue: Venue): number {
  const w = courtOf(venuePlace(ctx, venue))?.watches ?? ["morning"];
  return Math.max(...w.map((x) => watchIndex(x as Watch)));
}

// ---------- slots for court tablets (generic) ----------

const fatherOf = (ctx: Ctx, who: SlotValue | undefined): string =>
  who === "player" ? ctx.state.player.father : ctx.idx.people.get(String(who))?.father ?? "—";

/**
 * Fill every declared slot of a template: given values first; persons by role names (party_a/creditor/
 * giver/seller/owner → `a`, party_b/debtor/receiver/buyer/tenant → `b`, witness_* → witnesses in
 * order), texts by `texts` or the father of the matching person slot, sums by `amount`.
 */
export function fillSlots(
  ctx: Ctx, templateId: string, given: Record<string, SlotValue>,
  o: { a?: string; b?: string; witnesses?: string[]; amount?: number; good?: SlotValue; texts?: Record<string, SlotValue> } = {},
): Record<string, SlotValue> {
  const tpl = ctx.idx.templates.get(templateId);
  if (!tpl) throw new Error(`fillSlots: no template ${templateId}`);
  const out: Record<string, SlotValue> = { ...given };
  const wit = o.witnesses ?? [];
  let wi = 0;
  const A = /^(party_a|creditor|giver|seller|owner|sender|holder)$/, B = /^(party_b|debtor|receiver|buyer|tenant|recipient|pledge|person)$/;
  for (const [slot, type] of Object.entries(tpl.slots)) {
    if (slot in out) continue;
    if (type === "person") {
      if (slot.startsWith("witness")) out[slot] = wit[Math.min(wi++, Math.max(0, wit.length - 1))] ?? o.a ?? "player";
      else if (A.test(slot)) out[slot] = o.a ?? "player";
      else if (B.test(slot)) out[slot] = o.b ?? "player";
      else out[slot] = wit[0] ?? o.a ?? "player";
    }
  }
  for (const [slot, type] of Object.entries(tpl.slots)) {
    if (slot in out) continue;
    if (type === "text") {
      if (o.texts?.[slot] !== undefined) out[slot] = o.texts[slot];
      else if (slot.startsWith("witness_father")) out[slot] = fatherOf(ctx, out[slot.replace("witness_father", "witness")] ?? wit[0]);
      else if (slot === "father_b") out[slot] = fatherOf(ctx, out.party_b ?? o.b);
      else if (slot === "father_a") out[slot] = fatherOf(ctx, out.party_a ?? o.a);
      else if (slot === "father") out[slot] = fatherOf(ctx, out.person ?? out.holder ?? o.b);
      else if (slot === "amount" && o.amount !== undefined) out[slot] = { translit: String(o.amount), gloss: String(o.amount) };
      // any other text slot is left empty: the template's text_defaults fill it (§3.8)
    } else if (type === "sum_silver" || type === "sum_barley") out[slot] = o.amount ?? 0;
    else if (type === "good") out[slot] = o.good ?? ctx.idx.set.goods[0]?.id ?? "good.barley";
    else if (type === "month") out[slot] = dateOfDay(today(ctx.state)).month;
    else if (type === "place") out[slot] = ctx.state.player.home;
    else if (type === "date") out[slot] = tabletDate(ctx).yearname;
    else if (type === "clause") out[slot] = "";
    else if (type === "person") out[slot] = o.a ?? "player";
  }
  return out;
}

/** What a claim was about, in its two readings, when it is not a sum (§3.8). */
const CLAIM_WRITTEN: Record<string, Written> = {
  goods: { translit: "NÍG.ŠU", gloss: "the goods" }, person: { translit: "a-wi-lam", gloss: "the person" },
  document: { translit: "DUB", gloss: "the tablet" }, defence: { translit: "a-wa-tam", gloss: "the matter" },
  culprit: { translit: "a-wa-tam", gloss: "the matter" },
};

const templateOfKind = (ctx: Ctx, kind: string) =>
  [...ctx.idx.templates.values()].filter((t) => t.kind === kind).sort((a, b) => a.id.localeCompare(b.id))[0];

// ---------- cases ----------

export interface CaseSpec {
  claimant: string;
  defendant: string;
  kind: string;
  grains: number | null;
  tablet?: string | null;
  venue?: Venue;
  capital?: boolean;
  job?: string | null;
  deed?: string | null;
  /** whether the claimant's claim is objectively true (hidden) */
  statement_true: boolean;
  text?: string;
  /** the first day the session may fall on (default: tomorrow); used by the §20 coverage summons */
  session_from?: number;
}

/** The matter key a tablet of no claim bars (§11.4). */
const matterOf = (c: CaseState) => (c.claim.tablet ? `tablet:${c.claim.tablet}` : c.job ? `job:${c.job}` : c.deed ? `deed:${c.deed}` : `case:${c.id}`);

/** Which venue hears a claim (§11.1): small claims ≤ 10 shekels to the elders, the rest and capital to the judges. */
export const venueFor = (grains: number | null, capital: boolean): Venue => (!capital && grains !== null && grains <= ELDERS_LIMIT ? "elders" : "judges");

/**
 * Open a case (§11.1): by the player (sue) or against him (an NPC sues; the event `summons` names the
 * venue and session day). Heard at the first session at least one day later. A capital charge
 * detains the player until that judges' session (§11.6).
 */
export function openCase(ctx: Ctx, spec: CaseSpec): CaseState {
  const s = ctx.state;
  const d = today(s);
  const capital = !!spec.capital;
  const venue = capital ? "judges" : spec.venue ?? venueFor(spec.grains, false);
  const c: CaseState = {
    id: nextId(s, "case"), venue, claimant: spec.claimant, defendant: spec.defendant,
    claim: { kind: spec.kind, amount: spec.grains, tablet: spec.tablet ?? null },
    stage: spec.defendant === "player" ? "summoned" : "filed", session_day: nextSessionDay(ctx, venue, spec.session_from ?? d + 1),
    oath_to: null, statement_true: spec.statement_true, offer_grains: null, verdict: null, fine_grains: 0, fine_paid: 0,
    job: spec.job ?? null, filed_day: d, statement: null, capital, excused: [], deed: spec.deed ?? null,
    fine_from: "", fine_to: "", restitution_grains: 0, outcome_tablet: null, evidence: [], witnesses: [], offer_from: null,
  };
  s.cases[c.id] = c;
  if (spec.deed && s.deeds[spec.deed]) s.deeds[spec.deed].case = c.id;
  if (spec.defendant === "player") {
    const who = ctx.idx.people.get(spec.claimant)?.name ?? "The court";
    const venueName = venuePlace(ctx, venue)?.name ?? venue;
    emit(ctx, "summons", `${spec.text ?? `${who} brings a claim against you.`} You are summoned before the ${venue} at ${venueName} on day ${writtenDay(dateOfDay(c.session_day!).day)} of month ${romanMonth(dateOfDay(c.session_day!).month).toLowerCase()}, in the ${(courtOf(venuePlace(ctx, c.venue))?.watches?.[0] ?? WATCHES[1])}.`, {
      case: c.id, venue, session_day: c.session_day!,
    });
    fireTrigger(ctx, "first_summons");
    if (capital) {
      s.player.detained = { venue, until_day: c.session_day!, case: c.id };
      const place = venuePlace(ctx, venue);
      if (place) {
        s.player.place = place.id;
        s.player.district = place.district;
      }
      emit(ctx, "detained", "You are held to answer a charge of blood until the judges sit.", { case: c.id, until_day: c.session_day! });
    }
  }
  return c;
}

/** Find an open case by id where the player is a party, or reject. */
function playerCase(ctx: Ctx, id: string): CaseState {
  const c = ctx.state.cases[id];
  if (!c || (c.claimant !== "player" && c.defendant !== "player")) throw new ActionRejected("unknown_target", `no case ${id}`);
  return c;
}

const other = (c: CaseState) => (c.claimant === "player" ? c.defendant : c.claimant);
const roleOf = (c: CaseState): "claimant" | "defendant" => (c.claimant === "player" ? "claimant" : "defendant");
/** Whether the player's side of the case is objectively true. */
const playerSideTrue = (c: CaseState) => (c.claimant === "player" ? !!c.statement_true : !c.statement_true);

// ---------- evidence (§11.3) ----------

function venueFaction(ctx: Ctx, venue: Venue): number {
  const st = ctx.state.player.standing;
  return venue === "elders" ? st.ward : Math.floor((st.merchants + st.temple) / 2);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A tablet's relevance and points for the side presenting it (§11.3). */
function tabletPoints(ctx: Ctx, c: CaseState, t: Tablet, side: "claimant" | "defendant"): number {
  const climate = ctx.state.hidden.climate;
  if (t.id === c.claim.tablet) {
    if (t.condition === "broken") return side === "defendant" ? 6 : 0;
    if (side !== "claimant") return 0;
    const debtorParty = t.parties.debtor ?? t.parties.party_b;
    if (debtorParty && debtorParty !== c.defendant) return 0; // names someone else
    let p = t.condition === "damaged" ? 2 : t.envelope.present && t.envelope.intact ? 6 : 4;
    if (ctx.idx.yearNames.get(t.date.yearname)?.rebel && climate.rebel_dates === "doubted") p -= 2;
    return p;
  }
  const refs = [`against:${c.claim.tablet}`, `receipt_of:${c.claim.tablet}`, `matter:${matterOf(c)}`];
  if (["receipt", "lost_certificate", "verdict", "no_claim"].includes(t.kind) && t.status === "valid" && t.clauses.some((x) => refs.includes(x))) return 6;
  return 0;
}

/** Whether a person knows the matter (a party or witness of its tablets, a knower of its deed, a clue of its job). */
function knowsMatter(ctx: Ctx, c: CaseState, w: string): boolean {
  const s = ctx.state;
  const t = c.claim.tablet ? s.tablets[c.claim.tablet] : undefined;
  if (t && (t.witnesses.includes(w) || Object.values(t.parties).includes(w))) return true;
  if (c.deed && s.deeds[c.deed]?.known_by.includes(w)) return true;
  if (c.job) {
    const inst = s.jobs[c.job];
    const job = inst ? ctx.idx.jobs.get(inst.job) : undefined;
    if (job?.clues?.some((r) => r.method === "ask_witness" && r.target === w)) return true;
    if (inst?.fact_tablets?.some((id) => s.tablets[id]?.witnesses.includes(w))) return true;
  }
  return false;
}

function witnessAppears(ctx: Ctx, w: string): boolean {
  const n = ctx.state.people[w];
  const p = ctx.idx.people.get(w);
  if (!n || !p || !n.alive || n.fled || n.detained) return false;
  return p.faction === "none" || ctx.state.player.standing[p.faction as Faction] > -50;
}

interface Scores { claimant: number; defendant: number }

function score(ctx: Ctx, c: CaseState, evidence: string[], witnesses: string[], rng: ReturnType<typeof rngResume>): Scores {
  const s = ctx.state;
  const sc: Scores = { claimant: 0, defendant: 0 };
  const pRole = roleOf(c), nRole = pRole === "claimant" ? "defendant" : "claimant";
  const npc = other(c);
  // tablets: the player's evidence, and what the other side holds
  for (const id of evidence) sc[pRole] += tabletPoints(ctx, c, s.tablets[id], pRole);
  for (const t of Object.values(s.tablets).sort((a, b) => a.id.localeCompare(b.id))) {
    if (t.holder !== npc || (t.location !== "held" && t.location !== "stored")) continue;
    sc[nRole] += tabletPoints(ctx, c, t, nRole);
  }
  if (c.claim.kind === "forgery") sc.claimant += 6; // the court holds the forged tablet
  // witnesses named by the player
  let pw = 0;
  const pTrue = playerSideTrue(c);
  for (const w of witnesses) {
    const n = s.people[w];
    const p = ctx.idx.people.get(w)!;
    const lieBp = (100 - p.traits.honesty) * 40 + (n.bribed.length > 0 ? 3000 : 0);
    const lies = chance(ctx, rng, "court.witness_lies", lieBp); // drawn for every witness named
    if (!witnessAppears(ctx, w)) continue;
    // §24.5.2 a witness favour: he counts as knowing the matter when the player's side is true
    if (pTrue ? knowsMatter(ctx, c, w) || !!findFavour(s, "witness", (f) => f.person === w) : lies) pw++;
  }
  sc[pRole] += 2 * Math.min(3, pw);
  // the other side's witnesses: those who know the matter, if its side is true
  if (!pTrue) {
    const known = ctx.idx.set.people.map((p) => p.id).sort()
      .filter((w) => w !== npc && !witnesses.includes(w) && witnessAppears(ctx, w) && knowsMatter(ctx, c, w));
    sc[nRole] += 2 * Math.min(3, known.length);
  }
  // the player's standing with the venue's faction, and dress
  sc[pRole] += clamp(Math.floor(venueFaction(ctx, c.venue) / 25), -2, 2);
  const dress = venuePlace(ctx, c.venue)?.dress ?? 0;
  if ((s.player.worn.garment?.quality ?? 0) < dress) sc[pRole] -= 1;
  return sc;
}

// ---------- hearing ----------

const STATEMENTS: Record<string, [string, string]> = {
  silver: ["The debt is owed and unpaid.", "I owe nothing; I have paid."],
  barley: ["The debt is owed and unpaid.", "I owe nothing; I have paid."],
  debt: ["The debt is owed and unpaid.", "I owe nothing; I have paid."],
  default: ["The debt is owed and unpaid.", "I owe nothing; I have paid."],
};
export function statementFor(c: CaseState, swearer: "claimant" | "defendant"): string {
  const pair = STATEMENTS[c.claim.kind] ?? ["He did it.", "I did not do it."];
  return pair[swearer === "claimant" ? 0 : 1];
}

/** Hear a case now (the player present). */
export function hear(ctx: Ctx, c: CaseState, evidence: string[], witnesses: string[]): void {
  const s = ctx.state;
  const rng = rngResume(ctx, `court/${c.id}`);
  c.stage = "hearing";
  c.evidence = [...evidence];
  c.witnesses = [...witnesses];
  emit(ctx, "hearing", `The ${c.venue === "elders" ? "elders" : "judges"} hear the case.`, { case: c.id, venue: c.venue });
  fireTrigger(ctx, "first_hearing");
  const t = c.claim.tablet ? s.tablets[c.claim.tablet] : undefined;
  // a tablet of no claim on the same matter bars the suit
  const barred = Object.values(s.tablets).some((x) => x.kind === "no_claim" && x.status === "valid" && x.location !== "lost" && x.location !== "destroyed" && x.clauses.includes(`matter:${matterOf(c)}`) && x.holder === c.defendant);
  if (barred) return judge(ctx, c, "dismissed", "A tablet of no claim on this matter is shown; the suit is dismissed.");
  // scripted jobs under void: the suit is dismissed (§3.9)
  const inst = c.job ? s.jobs[c.job] : undefined;
  if (inst?.truth === "void" && c.claimant === "player") return judge(ctx, c, "dismissed", "The court finds the claim has no force; it is dismissed.");
  if (t) {
    const why = legallyVoid(ctx, t);
    if (why) {
      if (t.condition !== "broken") {
        t.condition = "broken";
        emit(ctx, "tablet_broken", "The judges order the tablet broken: he shall not collect.", { tablet: t.id });
      }
      t.status = "voided";
      return judge(ctx, c, "dismissed", "The judges dismiss the suit; the tablet is broken.");
    }
    if (t.authenticity === "forged") {
      let detected = false;
      for (const _tell of t.tells) detected = chance(ctx, rng, "court.tell_detected", 3000) || detected;
      if (detected) {
        judge(ctx, c, "dismissed", "The judges find the tablet forged; the claim is dismissed.");
        if (c.claimant === "player") {
          openCase(ctx, { claimant: c.defendant, defendant: "player", kind: "forgery", grains: PENALTY.forgery, venue: "judges", tablet: null, job: c.job, statement_true: true, text: "You are charged with presenting a forged tablet." });
        }
        return;
      }
    }
  }
  const sc = score(ctx, c, evidence, witnesses, rng);
  for (const w of witnesses) {
    const fav = useFavour(ctx, "witness", (f) => f.person === w);
    if (fav) favourUsed(ctx, fav, `${ctx.idx.people.get(w)?.name ?? "Someone"} stands with you as witness, as ${ctx.idx.people.get(w)?.sex === "f" ? "she" : "he"} promised.`);
  }
  const diff = sc.claimant - sc.defendant;
  if (c.capital) return judge(ctx, c, sc.claimant >= 4 ? "claimant" : "defendant", sc.claimant >= 4 ? "The judges find the charge proven." : "The charge is not proven.");
  if (diff >= 4) return judge(ctx, c, "claimant", "The judges find for the claimant.");
  if (diff <= -4) return judge(ctx, c, "defendant", "The judges find for the defendant.");
  // the oath (§11.4): to the defendant, unless a wardum or shunned by the venue's faction
  const def = c.defendant;
  const defWardum = def !== "player" && ctx.idx.people.get(def)?.class === "wardum";
  const defShunned = def === "player" && venueFaction(ctx, c.venue) <= -50;
  const swearer: "claimant" | "defendant" = defWardum || defShunned ? "claimant" : "defendant";
  c.oath_to = swearer === "claimant" ? c.claimant : c.defendant;
  c.statement = statementFor(c, swearer);
  c.stage = "oath_ordered";
  emit(ctx, "oath_ordered", `The court orders an oath: ${c.oath_to === "player" ? "you" : ctx.idx.people.get(c.oath_to)?.name} must swear "${c.statement}"`, { case: c.id });
  fireTrigger(ctx, "first_oath_ordered");
  if (c.oath_to !== "player") npcOath(ctx, c, swearer, rng);
}

/** An NPC ordered to swear (§11.4): swears if true; if false, swears with (100 − piety) × 100 bp, else offers 50%. */
function npcOath(ctx: Ctx, c: CaseState, swearer: "claimant" | "defendant", rng: ReturnType<typeof rngResume>): void {
  const who = c.oath_to!;
  const p = ctx.idx.people.get(who)!;
  const isTrue = swearer === "claimant" ? !!c.statement_true : !c.statement_true;
  const falseSwears = chance(ctx, rng, "court.npc_false_oath", (100 - p.traits.piety) * 100);
  if (isTrue || falseSwears) {
    emit(ctx, "oath_sworn", `${p.name} swears before the god.`, { case: c.id, person: who });
    if (!isTrue) ctx.state.people[who].false_oath_days.push(today(ctx.state));
    judge(ctx, c, swearer, "The oath is sworn; the case is decided.");
    return;
  }
  c.offer_grains = Math.floor((c.claim.amount ?? 0) / 2);
  c.offer_from = who;
  emit(ctx, "said", `${p.name} will not swear, and offers to settle for half: ${c.offer_grains} grains.`, { case: c.id, person: who, offer_grains: c.offer_grains });
}

// ---------- judgment and penalties (§11.4, §11.6, §19.3) ----------

function acct(x: string): string {
  return x === "player" ? "player" : x.startsWith("world") ? x : personAcct(x);
}

/** What the loser owes the winner, and fines to the court, by the claim's kind. */
function penaltyOf(ctx: Ctx, c: CaseState): { toWinner: number; toCourt: number; capital: boolean } {
  const amt = c.claim.amount ?? 0;
  switch (c.claim.kind) {
    case "wrongful_seizure": return { toWinner: PENALTY.wrongful_seizure + amt, toCourt: 0, capital: false };
    case "wrongful_entry": return { toWinner: 0, toCourt: PENALTY.wrongful_entry, capital: false };
    case "void_collection": return { toWinner: amt, toCourt: amt, capital: false };
    case "false_weights": return { toWinner: 3 * amt, toCourt: 0, capital: false };
    case "forgery": return { toWinner: 0, toCourt: PENALTY.forgery, capital: false };
    case "false_accusation": return { toWinner: 0, toCourt: PENALTY.forgery, capital: false };
    case "injury": case "kill_slave": return { toWinner: amt, toCourt: 0, capital: false };
    case "kill": case "capital": return { toWinner: 0, toCourt: 0, capital: true };
    case "false_charge": return { toWinner: 0, toCourt: amt, capital: false };
    default: return { toWinner: amt, toCourt: 0, capital: false };
  }
}

/** Record a judgment, apply its consequences and seal the tablet of no claim. */
export function judge(ctx: Ctx, c: CaseState, verdict: CaseState["verdict"], text: string): void {
  const s = ctx.state;
  c.verdict = verdict;
  c.stage = "decided";
  c.offer_grains = null;
  emit(ctx, "verdict", text, { case: c.id, verdict: verdict ?? "dismissed", role: roleOf(c) });
  fireTrigger(ctx, "first_verdict");
  const playerWon = (verdict === "claimant") === (c.claimant === "player") && verdict !== "dismissed" ? true : verdict === "dismissed" ? c.defendant === "player" : false;
  if (verdict !== "dismissed" || c.claimant === "player") {
    const k = playerWon ? "win_case" : "lose_case";
    recordDeed(ctx, { kind: k, deltas: { ...STANDING_DEEDS[k] }, victim: other(c) });
  }
  if (s.player.detained?.case === c.id) {
    s.player.detained = null;
    if (playerWon) emit(ctx, "released", "You are released.", { case: c.id });
  }
  const winner = verdict === "claimant" ? c.claimant : c.defendant;
  const loser = verdict === "claimant" ? c.defendant : c.claimant;
  if (verdict === "claimant") {
    const pen = penaltyOf(ctx, c);
    if (pen.capital && loser === "player") {
      playerDies(ctx, "death_sentence", "The judges find you guilty of blood. The sentence is death.");
      return;
    }
    if (loser === "player") {
      owe(ctx, c, pen.toWinner, acct(winner), pen.toCourt);
      if (c.claim.kind === "forgery" || c.claim.kind === "false_accusation") recordDeed(ctx, { kind: "forgery_exposed", deltas: { ...STANDING_DEEDS.forgery_exposed } });
      if (c.claim.kind === "wrongful_entry") changeStanding(ctx, "ward", -10);
      if (c.claim.kind === "wrongful_seizure") releaseSeized(ctx, c);
    } else {
      npcPays(ctx, c, loser, pen.toWinner);
    }
  }
  if (verdict === "defendant" && c.claimant === "player" && c.job && s.jobs[c.job]?.truth === "false") {
    // a false accusation before the court is treated like a forged claim (§3.9)
    owe(ctx, c, 0, "world:court", PENALTY.forgery);
    recordDeed(ctx, { kind: "forgery_exposed", deltas: { ...STANDING_DEEDS.forgery_exposed } });
  }
  if (c.job && s.jobs[c.job]) s.jobs[c.job].court_result = playerWon ? "won" : verdict === "dismissed" ? "dismissed" : "lost";
  // the loser seals a tablet of no claim, held by the winner (§11.4)
  if (verdict !== null) sealNoClaim(ctx, c, winner, loser, verdict !== "claimant");
}

function sealNoClaim(ctx: Ctx, c: CaseState, winner: string, loser: string, againstClaim: boolean): void {
  const tpl = templateOfKind(ctx, "no_claim");
  if (!tpl || winner.startsWith("world") || loser.startsWith("world")) return;
  const wit = presentPeople(ctx).filter((w) => w !== winner && w !== loser).sort();
  const elders = ctx.idx.set.people.filter((p) => p.role === "elder" || p.role === "judge").map((p) => p.id).sort();
  const witnesses = [...wit, ...elders].slice(0, 2);
  const property = c.claim.amount && (c.claim.kind === "silver" || c.claim.kind === "barley")
    ? sumOfWritten(ctx.idx, c.claim.kind, c.claim.amount)
    : c.claim.amount ? sumOfWritten(ctx.idx, "silver", c.claim.amount) : CLAIM_WRITTEN[c.claim.kind] ?? CLAIM_WRITTEN.defence;
  const slots = fillSlots(ctx, tpl.id, {}, { a: loser, b: winner, witnesses, texts: { property, matter: property } });
  const clauses = [`matter:${matterOf(c)}`];
  if (againstClaim && c.claim.tablet) clauses.push(`against:${c.claim.tablet}`);
  const t = writeTablet(ctx, { template: tpl.id, slots, holder: winner, parties: { party_a: loser, party_b: winner }, witnesses, sealed_by: [loser, ...witnesses], clauses });
  c.outcome_tablet = t.id;
}

/** The player owes a sum to the winner and/or the court: collected through pay_fine, or at the next dawn (§11.6). */
function owe(ctx: Ctx, c: CaseState, toWinner: number, winnerAcct: string, toCourt: number): void {
  c.restitution_grains = (c.restitution_grains ?? 0) + toWinner;
  c.fine_grains += toWinner + toCourt;
  c.fine_from = "player";
  c.fine_to = toWinner > 0 ? winnerAcct : "world:court";
  if (c.fine_grains > 0) emit(ctx, "fine", `You must pay ${silverWords(c.fine_grains)} of silver.`, { case: c.id, grains: c.fine_grains });
}

/** An NPC who loses pays from its means (§9.4); a debt claim is settled by the payment. */
function npcPays(ctx: Ctx, c: CaseState, who: string, grains: number): void {
  if (grains <= 0 || !ctx.state.people[who]) return;
  const pay = Math.min(grains, available(ctx, who, "silver"));
  if (pay > 0) moveSilver(ctx, personAcct(who), c.claimant === "player" || c.defendant === "player" ? "player" : "world", pay);
  emit(ctx, "payment", `${ctx.idx.people.get(who)?.name} pays ${pay} grains by the court's word.`, { case: c.id, amount: pay });
  const d = c.claim.tablet ? Object.values(ctx.state.debts).find((x) => x.tablet === c.claim.tablet) : undefined;
  if (d) {
    d.paid += pay;
    if (d.paid >= d.owed) settleDebt(ctx, d);
  }
  if (c.job && ctx.state.jobs[c.job]) ctx.state.jobs[c.job].recovered_grains += pay;
}

function releaseSeized(ctx: Ctx, c: CaseState): void {
  for (const z of ctx.state.law.seizures) {
    if (z.victim !== c.claimant || z.released || z.lawful) continue;
    releaseSeizure(ctx, z.id);
  }
}

/** Return what a seizure took (restitution): goods to the victim, a person freed. */
export function releaseSeizure(ctx: Ctx, id: string): void {
  const s = ctx.state;
  const z = s.law.seizures.find((x) => x.id === id);
  if (!z || z.released) return;
  z.released = true;
  if (z.kind === "person" && s.people[z.ref]) s.people[z.ref].pledged_to_player = false;
  if (z.kind === "goods" && z.grains > 0) {
    const pay = Math.min(z.grains, s.player.silver_grains);
    if (pay > 0) moveSilver(ctx, "player", personAcct(z.victim), pay);
  }
  emit(ctx, "released", "What was seized is returned.", { seizure: id });
}

// ---------- fines collected (§11.6) ----------

/** Collect what the player owes on a case: silver, then stored goods at bid, the rest a qiptum debt to the court. */
export function collectFine(ctx: Ctx, c: CaseState): void {
  const s = ctx.state;
  let left = c.fine_grains - c.fine_paid;
  if (left <= 0 || c.fine_from !== "player") return;
  const to = c.fine_to || "world:court";
  const fromCarried = Math.min(left, s.player.silver_grains);
  if (fromCarried > 0) moveSilver(ctx, "player", to, fromCarried);
  left -= fromCarried;
  const fromHouse = Math.min(left, s.player.house_silver_grains);
  if (fromHouse > 0) moveSilver(ctx, "player_house", to, fromHouse);
  left -= fromHouse;
  c.fine_paid = c.fine_grains - left;
  // stored goods at bid price (the court takes them; their value counts against the fine)
  for (const lot of [...s.inventory].filter((l) => l.where === "house" && !l.pledged_to).sort((a, b) => a.lot.localeCompare(b.lot))) {
    if (left <= 0) break;
    const bid = quote(ctx, lot.good, s.player.district, "sell", 0, lot.qty);
    if (bid <= 0) continue;
    takeFromLot(ctx, lot, lot.qty, "world:court");
    const v = Math.min(bid, left);
    left -= v;
    c.fine_paid += v;
    emit(ctx, "fine", `The court takes your stored ${ctx.idx.goods.get(lot.good)?.name ?? lot.good} against the fine.`, { case: c.id, grains: v });
  }
  if (left > 0) {
    const due = dateOfDay(today(s) + 8);
    const d: Debt = createDebt(ctx, { creditor: "world:court", debtor: "player", kind: "silver", principal: left, loan_type: "qiptum", due: { month: due.month, year: due.year }, tablet: null });
    d.owed = left;
    c.fine_paid = c.fine_grains;
    emit(ctx, "fine", `What you cannot pay, ${left} grains, becomes a debt to the court due in two months.`, { case: c.id, grains: left, debt: d.id });
  } else emit(ctx, "fine", "The fine is paid.", { case: c.id });
}

registerDawnHook("jobs", {
  name: "law.fines",
  run(ctx) {
    for (const c of Object.values(ctx.state.cases).sort((a, b) => a.id.localeCompare(b.id))) {
      if (c.fine_from === "player" && c.fine_grains > c.fine_paid && (c.stage === "decided" || c.stage === "settled")) collectFine(ctx, c);
    }
  },
});

// ---------- sessions: default and the capital hearing ----------

registerWatchHook({
  name: "law.sessions",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play") return;
    const { day, watch } = splitTime(s.t);
    for (const c of Object.values(s.cases).sort((a, b) => a.id.localeCompare(b.id))) {
      if (s.phase !== "play") return;
      if (!(c.stage === "filed" || c.stage === "summoned") || c.session_day === null) continue;
      const first = courtOf(venuePlace(ctx, c.venue))?.watches?.[0] ?? "morning";
      // the detained player is brought before the judges at the session
      if (c.capital && s.player.detained?.case === c.id && day >= c.session_day && watchIndex(watch) >= watchIndex(first as Watch)) {
        hear(ctx, c, [], []);
        continue;
      }
      // a closure that came after the session was set moves it (§11.2)
      if (day >= c.session_day && nextSessionDay(ctx, c.venue, c.session_day) !== c.session_day) {
        c.session_day = nextSessionDay(ctx, c.venue, Math.max(day, c.session_day));
        continue;
      }
      const over = day > c.session_day || (day === c.session_day && watchIndex(watch) > lastSessionWatch(ctx, c.venue));
      if (!over) continue;
      const excusable = s.player.detained !== null || s.player.conditions.some((x) => x.kind === "grievous");
      if (excusable && !c.excused!.includes("player")) {
        c.excused!.push("player");
        c.session_day = nextSessionDay(ctx, c.venue, day + 1);
        continue;
      }
      emit(ctx, "verdict", "You did not come before the court; the case goes against you by default.", { case: c.id });
      judge(ctx, c, c.claimant === "player" ? "defendant" : "claimant", "Judgment by default.");
    }
  },
});

// ---------- actions ----------

registerAction("law", {
  type: "sue",
  handler(ctx, { defendant, claim, venue }) {
    const s = ctx.state;
    const court = courtOf(placeHere(ctx));
    if (!court || court.venue === "oath") throw new ActionRejected("not_here", "there is no court here to hear a claim");
    if (!court.days.includes(dateOfDay(today(s)).day)) throw new ActionRejected("session_closed", "the court does not sit today");
    personOf(ctx, defendant);
    const tablet = claim.tablet ? s.tablets[claim.tablet] : undefined;
    if (claim.tablet && (!tablet || tablet.holder !== "player")) throw new ActionRejected("unknown_target", "you do not hold that tablet");
    const capital = claim.kind === "kill" || claim.kind === "capital";
    const amount = claim.amount ?? (tablet ? tablet.sums.silver_grains || tablet.sums.barley_sila : null);
    if (venue === "elders" && (capital || amount === null || amount > ELDERS_LIMIT)) throw new ActionRejected("refused", "the elders hear only claims up to ten shekels");
    const job = Object.values(s.jobs).find((j) => j.status !== "closed" && j.status !== "offered" && (j.against === defendant || j.target === defendant) && (!claim.tablet || j.tablet === claim.tablet));
    const truth = claimTruth(ctx, defendant, claim.kind, tablet, job);
    const c = openCase(ctx, { claimant: "player", defendant, kind: claim.kind, grains: amount, tablet: claim.tablet ?? null, venue, capital, job: job?.id ?? null, statement_true: truth });
    emit(ctx, "summons", `Your claim is entered; ${personOf(ctx, defendant).name} is summoned for day ${dateOfDay(c.session_day!).day}.`, { case: c.id, venue: c.venue, session_day: c.session_day! });
    advance(ctx, 1);
  },
});

/** Whether a claim the player brings is objectively true (hidden). */
function claimTruth(ctx: Ctx, defendant: string, kind: string, tablet: Tablet | undefined, job: JobInstance | undefined): boolean {
  if (job) return job.truth === "sound" || job.truth === null;
  if (tablet) {
    const d = Object.values(ctx.state.debts).find((x) => x.tablet === tablet.id);
    return !!d && d.debtor === defendant && d.paid < d.owed && d.status !== "paid" && d.status !== "forgiven" && tablet.authenticity === "genuine" && !legallyVoid(ctx, tablet);
  }
  return kind === "debt" && Object.values(ctx.state.debts).some((d) => d.creditor === "player" && d.debtor === defendant && d.paid < d.owed);
}

registerAction("law", {
  type: "appear",
  handler(ctx, { case: id, evidence, witnesses }) {
    const s = ctx.state;
    const c = playerCase(ctx, id);
    if (!(c.stage === "filed" || c.stage === "summoned")) throw new ActionRejected("refused", "that case is not awaiting a hearing");
    const here = sessionHere(ctx);
    if (here !== c.venue || placeHere(ctx)?.id !== venuePlace(ctx, c.venue)?.id) throw new ActionRejected("session_closed", "the court for that case is not in session here");
    if (today(s) < c.session_day!) throw new ActionRejected("session_closed", "your case is not heard before its day");
    for (const t of evidence) {
      const tab = s.tablets[t];
      if (!tab || tab.holder !== "player" || tab.location !== "held") throw new ActionRejected("unknown_target", `you do not carry tablet ${t}`);
    }
    for (const w of witnesses) {
      personOf(ctx, w);
      if (w === c.claimant || w === c.defendant) throw new ActionRejected("bad_params", "a party cannot witness");
    }
    hear(ctx, c, [...new Set(evidence)], [...new Set(witnesses)]);
    if (s.phase === "play") passTime(ctx, 6, "The hearing takes the watch.");
  },
});

/** At an oath venue now (§11.2): the Dublamah in its hours, or the judges' courtyard in session for a judges' case. */
function atOathVenue(ctx: Ctx, c: CaseState): boolean {
  const court = courtOf(placeHere(ctx));
  if (!court) return false;
  const { day, watch } = splitTime(ctx.state.t);
  const sitting = court.days.includes(dateOfDay(day).day) && court.watches.includes(watch);
  if (court.venue === "oath") return sitting;
  return court.venue === "judges" && c.venue === "judges" && sitting;
}

registerAction("law", {
  type: "swear",
  // offered only where it would be accepted: an oath ordered to the player, at the court in session
  available: (ctx) => Object.values(ctx.state.cases).some((c) => c.stage === "oath_ordered" && c.oath_to === "player" && atOathVenue(ctx, c)),
  handler(ctx, { case: id }) {
    const s = ctx.state;
    const c = playerCase(ctx, id);
    if (c.stage !== "oath_ordered" || c.oath_to !== "player") throw new ActionRejected("refused", "no oath is ordered to you");
    if (!atOathVenue(ctx, c)) throw new ActionRejected("not_here", "the oath is sworn at the Dublamah in the morning, or before the weapon of the god in session");
    emit(ctx, "oath_sworn", `You raise your hand and swear: "${c.statement}"`, { case: c.id });
    fireTrigger(ctx, "first_oath_sworn");
    const swearer = c.claimant === "player" ? "claimant" : "defendant";
    if (!playerSideTrue(c)) {
      // a false oath: a deed known to those who know the true fact (§11.4); the fortune record (§14.2)
      const knowers = ctx.idx.set.people.map((p) => p.id).filter((w) => w === other(c) || knowsMatter(ctx, c, w));
      recordDeed(ctx, { kind: "false_oath", deltas: { ...STANDING_DEEDS.false_oath }, victim: other(c), witnesses: knowers });
      s.fortune.false_oath_days.push(today(s));
    }
    passTime(ctx, 6, "The oath is sworn.");
    if (s.phase === "play") judge(ctx, c, swearer, "The oath is sworn; the case is decided.");
  },
});

registerAction("law", {
  type: "refuse_oath",
  handler(ctx, { case: id }) {
    const c = playerCase(ctx, id);
    if (c.stage !== "oath_ordered" || c.oath_to !== "player") throw new ActionRejected("refused", "no oath is ordered to you");
    judge(ctx, c, c.claimant === "player" ? "defendant" : "claimant", "You will not swear; the case goes against you.");
  },
});

registerAction("law", {
  type: "settle",
  handler(ctx, { case: id, amount_grains }) {
    const s = ctx.state;
    const c = playerCase(ctx, id);
    if (!caseOpen(c)) throw new ActionRejected("refused", "that case is closed");
    const npc = other(c);
    const p = personOf(ctx, npc);
    const claim = c.claim.amount ?? 0;
    const rng = rngResume(ctx, `court/${c.id}`);
    let accepted: boolean;
    if (c.capital) {
      // composition for a life: 1 mina, accepted with 5000 bp (§19.3)
      const roll = chance(ctx, rng, "court.composition", 5000);
      accepted = amount_grains >= COMPOSITION_GRAINS && roll;
    } else if (c.claimant === "player") {
      // the NPC defendant pays what it would concede (mirror of §11.4; invented: filed), from its means
      const limit = Math.floor((claim * (c.statement_true ? 60 : 20)) / 100);
      accepted = amount_grains <= limit && amount_grains <= available(ctx, npc, "silver");
    } else {
      accepted = amount_grains * 100 >= claim * (c.statement_true ? 60 : 20);
    }
    advance(ctx, 1);
    if (!accepted) {
      emit(ctx, "said", `${p.name} will not settle for that.`, { case: c.id, person: npc });
      return;
    }
    if (c.claimant === "player") moveSilver(ctx, personAcct(npc), "player", amount_grains);
    else {
      if (s.player.silver_grains < amount_grains) throw new ActionRejected("not_enough_silver", `you carry less than ${amount_grains} grains`);
      moveSilver(ctx, "player", personAcct(npc), amount_grains);
    }
    closeSettled(ctx, c, amount_grains);
  },
});

function closeSettled(ctx: Ctx, c: CaseState, grains: number): void {
  const s = ctx.state;
  c.stage = "settled";
  c.offer_grains = null;
  emit(ctx, "settled", `The case is settled for ${grains} grains.`, { case: c.id, grains });
  fireTrigger(ctx, "first_settlement");
  recordDeed(ctx, { kind: "settle", deltas: { ...STANDING_DEEDS.settle }, victim: other(c) });
  if (s.player.detained?.case === c.id) {
    s.player.detained = null;
    emit(ctx, "released", "You are released.", { case: c.id });
  }
  if (c.job && s.jobs[c.job] && c.claimant === "player") s.jobs[c.job].recovered_grains += grains;
}

registerAction("law", {
  type: "accept_offer",
  handler(ctx, { case: id }) {
    const s = ctx.state;
    const c = playerCase(ctx, id);
    if (!caseOpen(c) || c.offer_grains === null || !c.offer_from) throw new ActionRejected("refused", "no offer is made");
    const g = c.offer_grains;
    if (c.offer_from === c.defendant) moveSilver(ctx, personAcct(c.defendant), "player", Math.min(g, s.people[c.defendant]?.savings_grains ?? 0));
    else {
      if (s.player.silver_grains < g) throw new ActionRejected("not_enough_silver", `you carry less than ${g} grains`);
      moveSilver(ctx, "player", personAcct(c.claimant), g);
    }
    closeSettled(ctx, c, g);
  },
});

registerAction("law", {
  type: "pay_fine",
  handler(ctx, { case: id, amount_grains }) {
    const s = ctx.state;
    const c = playerCase(ctx, id);
    const owed = c.fine_from === "player" ? c.fine_grains - c.fine_paid : 0;
    if (owed <= 0) throw new ActionRejected("refused", "you owe nothing on that case");
    const pay = Math.min(owed, amount_grains);
    if (s.player.silver_grains < pay) throw new ActionRejected("not_enough_silver", `you carry less than ${pay} grains`);
    moveSilver(ctx, "player", c.fine_to || "world:court", pay);
    c.fine_paid += pay;
    emit(ctx, "fine", pay === owed ? "The fine is paid." : `You pay ${pay} grains of the fine.`, { case: c.id, grains: pay });
  },
});

// ---------- orders (§11.5) ----------

/** The evidence diff of a claim by the player against a person, as the court would score it with no witnesses (for orders). */
export function orderDiff(ctx: Ctx, defendant: string, tablet: string | null, job: string | null, statementTrue: boolean): number {
  const probe: CaseState = {
    id: "order_probe", venue: sessionHere(ctx) ?? "judges", claimant: "player", defendant, claim: { kind: "debt", amount: null, tablet },
    stage: "hearing", session_day: null, oath_to: null, statement_true: statementTrue, offer_grains: null, verdict: null, fine_grains: 0,
    fine_paid: 0, job, excused: [],
  };
  if (tablet) {
    const t = ctx.state.tablets[tablet];
    if (!t || legallyVoid(ctx, t)) return -99;
    if (job && ctx.state.jobs[job]?.truth === "void") return -99;
  }
  const rng = rngResume(ctx, `court/order_${ctx.state.seq}`);
  const sc = score(ctx, probe, tablet ? [tablet] : [], [], rng);
  return sc.claimant - sc.defendant;
}

// ---------- the creditor's suit on a defaulted debt (§9.4, §11.1) ----------

registerDawnHook("jobs", {
  name: "law.default_suits",
  run(ctx) {
    const s = ctx.state;
    for (const d of Object.values(s.debts).sort((a, b) => a.id.localeCompare(b.id))) {
      if (d.debtor !== "player" || d.status !== "defaulted" || !ctx.idx.people.has(d.creditor)) continue;
      const already = Object.values(s.cases).some((c) => c.claimant === d.creditor && c.claim.tablet === d.tablet && c.defendant === "player");
      if (already) continue;
      const owed = d.owed - d.paid;
      openCase(ctx, { claimant: d.creditor, defendant: "player", kind: "debt", grains: owed, tablet: d.tablet, statement_true: true, text: `${ctx.idx.people.get(d.creditor)!.name} sues you for the debt you did not pay.` });
    }
  },
});

// ---------- suits after detected false weights (§11.1, §11.6: three times the cheated sum) ----------

registerAfterAction({
  name: "law.false_weights_suits",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play") return;
    for (const tr of s.market.trades) {
      if (!tr.detected || !tr.person || !(tr.player_cheat_grains ?? 0) || !ctx.idx.people.has(tr.person)) continue;
      const key = `trade:${tr.seq}`;
      if (Object.values(s.cases).some((c) => c.deed === key)) continue;
      openCase(ctx, { claimant: tr.person, defendant: "player", kind: "false_weights", grains: tr.player_cheat_grains!, deed: key, statement_true: true, text: `${ctx.idx.people.get(tr.person)!.name} sues you for weighing with false stones.` });
    }
  },
});

/** Officials to whom a deed carrying a charge may come (§11.1 "a deed reaches an official"). */
export const OFFICIAL_ROLES = new Set(["elder", "judge", "mayor", "soldier", "general", "official", "overseer"]);

/** A deed with a legal charge reached an official: the charge is brought (once). */
export function chargeIfOfficial(ctx: Ctx, deedId: string, knower: string): void {
  const d = ctx.state.deeds[deedId];
  if (!d?.charge || d.case || !OFFICIAL_ROLES.has(ctx.idx.people.get(knower)?.role ?? "")) return;
  const c = openCase(ctx, { claimant: d.charge.claimant, defendant: "player", kind: d.charge.kind, grains: d.charge.grains, capital: d.charge.capital, deed: d.id, statement_true: true });
  d.case = c.id;
}

// ---------- payment at the debtor's door (§9.4) ----------

registerAfterAction({
  name: "law.payment_at_door",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play") return;
    const month = Math.floor(today(s) / 4);
    for (const d of Object.values(s.debts).sort((a, b) => a.id.localeCompare(b.id))) {
      if (d.creditor !== "player" || d.kind !== "silver" || !(d.status === "due" || d.status === "defaulted") || d.paid >= d.owed) continue;
      const p = ctx.idx.people.get(d.debtor);
      if (!p || s.player.place !== p.home) continue;
      const key = `${d.id}/${month}`;
      const t = d.tablet ? s.tablets[d.tablet] : undefined;
      if (s.law.paid_at_door.includes(key) || (t && legallyVoid(ctx, t))) continue;
      const left = d.owed - d.paid;
      if (available(ctx, d.debtor, "silver") < left) continue;
      s.law.paid_at_door.push(key);
      moveSilver(ctx, personAcct(d.debtor), "player", left);
      d.paid += left;
      settleDebt(ctx, d);
      emit(ctx, "payment", `Seeing you at ${pron(ctx, d.debtor).his} door, ${p.name} pays the ${left} grains ${pron(ctx, d.debtor).he} owes.`, { debt: d.id, amount: left, kind: "silver" });
      fireTrigger(ctx, "first_payment_received");
    }
  },
});

// ---------- the cases view (§17.2) ----------

function optionsOf(ctx: Ctx, c: CaseState): ActionType[] {
  const out: ActionType[] = [];
  if (c.stage === "filed" || c.stage === "summoned") out.push("appear", "settle");
  if (c.stage === "oath_ordered") {
    if (c.oath_to === "player") out.push("swear", "refuse_oath");
    out.push("settle");
    if (c.offer_grains !== null) out.push("accept_offer");
  }
  if (c.fine_from === "player" && c.fine_grains > c.fine_paid) out.push("pay_fine");
  return out;
}

registerViewSection("cases", (ctx): View["cases"] =>
  Object.values(ctx.state.cases)
    .filter((c) => c.claimant === "player" || c.defendant === "player")
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((c) => {
      const row: View["cases"][number] = {
        id: c.id, venue: c.venue, role: roleOf(c), stage: c.stage,
        session: c.session_day === null ? null : `day ${dateOfDay(c.session_day).day}, ${courtOf(venuePlace(ctx, c.venue))?.watches?.[0] ?? WATCHES[1]}`,
        session_day: c.session_day,
        counterparty: other(c),
        // the claim as brought; its tablet only if the player holds it (no hidden tablet ids, §17.5)
        claim: { kind: c.claim.kind, amount_grains: c.claim.amount ?? null, tablet: c.claim.tablet && ctx.state.tablets[c.claim.tablet]?.holder === "player" ? c.claim.tablet : null },
        evidence: (c.evidence ?? []).filter((id) => ctx.state.tablets[id]?.holder === "player"), // the tablets the player showed (and still holds)
        fine_due_grains: c.fine_from === "player" ? Math.max(0, c.fine_grains - c.fine_paid) : 0,
        session_watch: c.session_day === null ? null : ((courtOf(venuePlace(ctx, c.venue))?.watches?.[0] ?? WATCHES[1]) as Watch),
        options: optionsOf(ctx, c),
      };
      if (c.stage === "oath_ordered" && c.oath_to === "player" && c.statement) row.statement = c.statement;
      if (c.offer_grains !== null && caseOpen(c)) row.offer = c.offer_grains;
      return row;
    }),
);
