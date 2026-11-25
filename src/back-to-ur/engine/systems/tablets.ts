// System: tablets (docs/engine/README.md §10; §17.4 read, ask_reading, open_envelope, break_tablet,
// hide_tablet, retrieve_tablet, request_certificate, commission_forgery). Tablet creation, transfer
// and legal validity live in credit.ts (writeTablet, transferTablet, legallyVoid).
//
// Draw discipline: commission_forgery draws its tells on trade/<seq>: below(2) for the count, then
// below(remaining kinds) per tell.

import type { SlotValue } from "../types/content.ts";
import { dateOfDay, MOMENTS_PER_WATCH, siEquivalentBefore, EDICT_DATE, splitTime } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit, rngFor } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { standingBand } from "../money.ts";
import { registerAction, registerDawnHook } from "../registry.ts";
import { renderTablet } from "../tablet_render.ts";
import { advance } from "../time.ts";
import type { Tablet } from "../types/state.ts";
import { readableLines } from "../view.ts";
import { feeHere, isPresent, placeHere, presentPeople, requirePresent, tabletDate, today } from "./common.ts";
import { transferTablet, writeTablet } from "./credit.ts";
import { exposeSign, checkTiers, visibleSignIds } from "./literacy.ts";
import { personAcct } from "./ledger.ts";
import { paySilver } from "./movement.ts";
import { passTime } from "./time.ts";
import { favourUsed, useFavour } from "../favours.ts";

const FORGERY_GRAINS = 360;
const TELLS = ["seal_mismatch", "dead_witness", "bad_year_name", "fresh_clay"] as const;

/** A tablet the player may look at: held by him, or held by someone present who shows it (§17.4 read). */
function inHand(ctx: Ctx, id: string): Tablet {
  const t = ctx.state.tablets[id];
  if (!t || t.location !== "held" || (t.holder !== "player" && !isPresent(ctx, t.holder))) throw new ActionRejected("unknown_target", "you have no such tablet before you");
  return t;
}

function heldByPlayer(ctx: Ctx, id: string): Tablet {
  const t = ctx.state.tablets[id];
  if (!t || t.location !== "held" || t.holder !== "player") throw new ActionRejected("unknown_target", "you do not hold that tablet");
  return t;
}

const sealedInner = (t: Tablet, i: number) => t.envelope.present && t.envelope.intact && t.lines[i].side !== "envelope";

/** Date-line lessons (§16): a pre-III/Si 8 date or a rebel year name, once the date line is read or heard. */
function dateLessons(ctx: Ctx, t: Tablet): void {
  const yn = ctx.idx.yearNames.get(t.date.yearname);
  if (!yn) return;
  const si = { year: yn.si_equivalent.year + (t.date.month < yn.si_equivalent.month_from ? 1 : 0), month: t.date.month };
  if (siEquivalentBefore(si, EDICT_DATE)) fireTrigger(ctx, "first_pre_edict_tablet");
  if (yn.rebel) fireTrigger(ctx, "first_rebel_date");
}

registerAction("tablets", {
  type: "read",
  handler(ctx, { tablet }) {
    const t = inHand(ctx, tablet);
    const readable = readableLines(t, new Set(ctx.state.literacy.known_signs));
    let any = false;
    t.lines.forEach((line, i) => {
      if (!readable[i] || sealedInner(t, i)) return;
      any = true;
      if (line.fact) t.facts_read[line.fact] = true;
      if (line.fact === "date") dateLessons(ctx, t);
    });
    if (!any) fireTrigger(ctx, "first_unreadable_tablet");
  },
});

/** Whether a reader paid by an interested party (not the player) misstates (§10.4). */
const misstates = (ctx: Ctx, reader: string) =>
  (ctx.idx.people.get(reader)?.traits.honesty ?? 100) < 30 && ctx.state.people[reader].bribed.some((b) => b.startsWith("paid_by:") && b !== "paid_by:player");

function misstate(text: string): string {
  const m = /\d+/.exec(text);
  return m ? text.slice(0, m.index) + String(Number(m[0]) * 2) + text.slice(m.index + m[0].length) : `${text} Twice that, he says.`;
}

registerAction("tablets", {
  type: "ask_reading",
  handler(ctx, { tablet, person }) {
    const s = ctx.state;
    const who = requirePresent(ctx, person);
    if (who.role !== "scribe" && who.role !== "priest") throw new ActionRejected("refused", `${who.name} cannot read`);
    const t = inHand(ctx, tablet);
    const free = who.role === "priest" && standingBand(s.player.standing.temple) === "trusted";
    // §24.5.2 a reading favour: the next reading costs nothing
    const fav = free ? undefined : useFavour(ctx, "reading");
    if (fav) favourUsed(ctx, fav, `${ctx.idx.people.get(fav.person)?.name ?? "Someone"} has it read for you, free.`);
    else if (!free) paySilver(ctx, feeHere(ctx, "read", "scribe_reading", 10), personAcct(person));
    const lie = misstates(ctx, person);
    t.lines.forEach((line, i) => {
      if (sealedInner(t, i)) return;
      t.heard = t.heard.filter((h) => h.line !== i);
      t.heard.push({ line: i, from: person, text: lie && line.fact === "sum" ? misstate(line.translation) : line.translation });
      if (line.fact === "date") dateLessons(ctx, t);
    });
    t.heard.sort((a, b) => a.line - b.line);
    for (const id of visibleSignIds(t).sort()) exposeSign(ctx, id);
    checkTiers(ctx);
    emit(ctx, "reading_heard", `${who.name} reads the tablet aloud.`, { tablet, person });
    fireTrigger(ctx, "first_reading_heard");
    passTime(ctx, MOMENTS_PER_WATCH, `${who.name} reads the tablet aloud.`);
  },
});

registerAction("tablets", {
  type: "open_envelope",
  handler(ctx, { tablet }) {
    const t = heldByPlayer(ctx, tablet);
    if (!t.envelope.present || !t.envelope.intact) throw new ActionRejected("refused", "there is no intact envelope to open");
    t.envelope.intact = false;
    emit(ctx, "envelope_opened", "You break the envelope; the inner tablet lies bare.", { tablet });
    fireTrigger(ctx, "first_envelope");
    advance(ctx, 1);
  },
});

registerAction("tablets", {
  type: "break_tablet",
  handler(ctx, { tablet }) {
    const t = heldByPlayer(ctx, tablet);
    t.condition = "broken";
    emit(ctx, "tablet_broken", "You break the tablet.", { tablet });
  },
});

function atHouse(ctx: Ctx): void {
  const s = ctx.state;
  if (s.player.place !== s.player.home) throw new ActionRejected("not_here", "you are not at your house");
  if (s.player.house.collapsed) throw new ActionRejected("no_house", "your house has fallen in");
}

registerAction("tablets", {
  type: "hide_tablet",
  handler(ctx, { tablet }) {
    atHouse(ctx);
    const t = ctx.state.tablets[tablet];
    const ok = t && t.holder === "player" && (t.location === "held" || (t.location === "stored" && t.kept_at === "house"));
    if (!ok) throw new ActionRejected("unknown_target", "you have no such tablet here");
    t.location = "hidden";
    t.kept_at = "house";
    advance(ctx, 1);
  },
});

registerAction("tablets", {
  type: "retrieve_tablet",
  handler(ctx, { tablet }) {
    atHouse(ctx);
    const t = ctx.state.tablets[tablet];
    const ok = t && t.holder === "player" && (t.location === "hidden" || (t.location === "stored" && t.kept_at === "house"));
    if (!ok) throw new ActionRejected("unknown_target", "no such tablet is put away here");
    t.location = "held";
    t.kept_at = null;
    advance(ctx, 1);
  },
});

registerAction("tablets", {
  type: "request_certificate",
  handler(ctx, { tablet_ref, witnesses }) {
    const s = ctx.state;
    const court = placeHere(ctx)?.terms?.court;
    if (!court || court.venue !== "elders") throw new ActionRejected("not_here", "the elders do not sit here");
    const { day, watch } = splitTime(s.t);
    if (!court.days.includes(dateOfDay(day).day) || !court.watches.includes(watch)) throw new ActionRejected("session_closed", "the elders are not in session");
    const ref = s.tablets[tablet_ref];
    if (!ref) throw new ActionRejected("unknown_target", "no such tablet is known");
    if (!Object.values(ref.parties).includes("player")) throw new ActionRejected("refused", "you are no party to that tablet");
    if (ctx.state.player.standing.ward <= -50) throw new ActionRejected("refused", "the elders will not hear you"); // §12.1 ward shunned
    const present = presentPeople(ctx);
    const parties = Object.values(ref.parties);
    const ok = witnesses.length === 2 && witnesses[0] !== witnesses[1] && witnesses.every((w) => present.includes(w) && !parties.includes(w));
    if (!ok) throw new ActionRejected("no_witnesses", "two witnesses present must swear to it");
    const tpl = [...ctx.idx.templates.values()].filter((x) => x.kind === "lost_certificate").sort((a, b) => a.id.localeCompare(b.id))[0];
    if (!tpl) throw new ActionRejected("refused", "no scribe here can write such a certificate");
    const slots: Record<string, SlotValue> = {};
    let wi = 0;
    for (const [slot, type] of Object.entries(tpl.slots)) {
      if (type === "sum_silver") slots[slot] = ref.sums.silver_grains;
      else if (type === "sum_barley") slots[slot] = ref.sums.barley_sila;
      else if (type === "person") slots[slot] = ref.parties[slot] ?? witnesses[Math.min(1, wi++)];
    }
    writeTablet(ctx, { template: tpl.id, slots, holder: "player", witnesses: [...witnesses], sealed_by: [...witnesses], parties: { ...ref.parties }, clauses: [`against:${tablet_ref}`] });
    for (const d of Object.values(s.debts)) if (d.tablet === tablet_ref && d.debtor === "player" && d.status !== "paid") d.status = "void";
    passTime(ctx, MOMENTS_PER_WATCH, "Before the elders, the witnesses swear; the scribe writes the certificate.");
  },
});

registerAction("tablets", {
  type: "commission_forgery",
  handler(ctx, { person, template, slots }) {
    const s = ctx.state;
    const who = requirePresent(ctx, person);
    if (who.role !== "forger") throw new ActionRejected("refused", `${who.name} does no such work`);
    const tpl = ctx.idx.templates.get(template);
    if (!tpl) throw new ActionRejected("bad_params", "no such kind of tablet");
    const { yearname, month, day, ...rest } = slots;
    const now = tabletDate(ctx);
    const date = {
      yearname: typeof yearname === "string" ? yearname : now.yearname,
      month: typeof month === "number" ? month : now.month,
      day: typeof day === "number" ? day : now.day,
    };
    if (!ctx.idx.yearNames.has(date.yearname) || date.month < 1 || date.month > 12 || date.day < 1 || date.day > 30) throw new ActionRejected("bad_params", "a date that can be written");
    const missing = Object.keys(tpl.slots).filter((k) => rest[k] === undefined);
    const { errors } = renderTablet(ctx.idx, tpl, rest, date, { name: s.player.name, name_signs: s.player.name_signs });
    if (missing.length || errors.length) throw new ActionRejected("bad_params", `the forger needs: ${[...missing, ...errors].join("; ")}`);
    paySilver(ctx, FORGERY_GRAINS, personAcct(person));
    // tells (§10.3), drawn on trade/<seq>
    const r = rngFor(ctx, `trade/${s.seq}`);
    const n = 1 + r.below(2);
    const pool: Tablet["tells"] = [...TELLS];
    const tells: Tablet["tells"] = [];
    for (let i = 0; i < n; i++) tells.push(pool.splice(r.below(pool.length), 1)[0]);
    tells.sort((a, b) => TELLS.indexOf(a) - TELLS.indexOf(b));
    const people = Object.entries(tpl.slots).filter(([, ty]) => ty === "person").map(([k]) => String(rest[k]));
    const t = writeTablet(ctx, {
      template, slots: rest, holder: person, date, sealed_by: people, envelope: true,
      witnesses: Object.keys(tpl.slots).filter((k) => k.startsWith("witness")).map((k) => String(rest[k])),
      loan_type: tpl.loan_type ?? null,
    });
    t.authenticity = "forged";
    t.tells = tells;
    t.ready_day = today(s) + 1;
    if (tells.includes("seal_mismatch")) for (const sl of t.seals) if (sl.owner !== "player") sl.genuine = false;
    emit(ctx, "said", `${who.name} takes your silver: "Come for it tomorrow."`, { person });
    advance(ctx, 2);
  },
});

/** Hand over commissioned forgeries on their ready day (dawn). */
registerDawnHook("rollover", {
  name: "tablets.forgeries_ready",
  run(ctx) {
    const s = ctx.state;
    const day = today(s);
    for (const t of Object.values(s.tablets).sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4)))) {
      if (t.ready_day === undefined || t.ready_day > day || t.holder === "player" || t.authenticity !== "forged") continue;
      if (ctx.idx.people.get(t.holder)?.role !== "forger") continue;
      transferTablet(ctx, t.id, "player");
    }
  },
});
