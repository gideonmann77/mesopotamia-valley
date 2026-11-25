// The townspeople's dates (docs/engine/README.md §24.1, §24.2, §24.5): the current beat, the changes in
// effect, the outcome of a request. Pure functions of content, state and day; no system registers here
// (the system is systems/town.ts; where a townsperson stands is schedule.ts townWhere).

import type { ContentIndex } from "./content_index.ts";
import { dayOfDate, playableDay } from "./calendar.ts";
import type { Townsperson, TownChange } from "./types/content.ts";
import type { GameState } from "./types/state.ts";

/** The game day of a content date (year name, month, written day), or null for an unknown year name. */
export function dayOfContentDate(idx: ContentIndex, date: { yearname: string; month: number; day: number }): number | null {
  const yn = idx.yearNames.get(date.yearname);
  if (!yn) return null;
  const year = yn.si_equivalent.year + (date.month < yn.si_equivalent.month_from ? 1 : 0);
  return dayOfDate({ year, month: date.month, day: playableDay(date.day) });
}

const dayOr = (idx: ContentIndex, d: { yearname: string; month: number; day: number } | null | undefined, dflt: number) =>
  d ? dayOfContentDate(idx, d) ?? dflt : dflt;

/** A beat's span in game days; `until` null is after the last day. */
export function beatSpan(idx: ContentIndex, p: Townsperson, i: number): [number, number] {
  const b = p.beats[i];
  return [dayOr(idx, b.from, 0), dayOr(idx, b.until, Number.MAX_SAFE_INTEGER)];
}

/** §24.1 the beat whose span holds the day: -1 before the first; the last one after the last span. */
export function currentBeat(idx: ContentIndex, p: Townsperson, day: number): number {
  if (!p.beats.length || day < beatSpan(idx, p, 0)[0]) return -1;
  for (let i = 0; i < p.beats.length; i++) if (day <= beatSpan(idx, p, i)[1]) return i;
  return p.beats.length - 1;
}

/** §24.5 a request's outcome on a day: taken (done), not_taken (refused, lapsed, or its window past unanswered), or open. */
export function hookOutcome(idx: ContentIndex, state: GameState, hookId: string, day: number): "taken" | "not_taken" | "open" {
  const h = state.town?.hooks[hookId];
  if (h?.status === "done") return "taken";
  if (h?.status === "refused" || h?.status === "lapsed" || h?.status === "failed") return "not_taken";
  const where = idx.hooks.get(hookId);
  if (!where) return "not_taken";
  const p = idx.townspeople.get(where.person)!;
  return day > beatSpan(idx, p, where.beat)[1] ? "not_taken" : "open";
}

/** Whether a change counts on a day (§24.5 `if`: only the way the request went). */
export function changeCounts(idx: ContentIndex, state: GameState, c: TownChange, day: number): boolean {
  if (!c.if) return true;
  return hookOutcome(idx, state, c.if.hook, day) === c.if.outcome;
}

/** His own changes (a change naming someone else is only spoken of, §24.2), in beat order. */
export function ownChanges(p: Townsperson): TownChange[] {
  const out: TownChange[] = [];
  for (const b of p.beats) for (const c of b.changes) if (c.person === p.id) out.push(c);
  return out;
}

/** §24.2 step 1: dead or gone for good by this day. */
export function townGone(idx: ContentIndex, state: GameState, p: Townsperson, day: number): "dead" | "fled" | null {
  for (const c of ownChanges(p)) {
    if (c.kind !== "death" && c.kind !== "flight") continue;
    const d = dayOfContentDate(idx, c.date);
    if (d !== null && d <= day && changeCounts(idx, state, c, day)) return c.kind === "death" ? "dead" : "fled";
  }
  if (p.at_end.fate !== "stays" && p.at_end.date) {
    const d = dayOfContentDate(idx, p.at_end.date);
    if (d !== null && d <= day) return p.at_end.fate === "dead" ? "dead" : "fled";
  }
  // the beats end and nothing after: he has gone (check 11 holds the beats to the end otherwise)
  const last = p.beats.length - 1;
  if (last >= 0 && p.beats[last].until && day > beatSpan(idx, p, last)[1]) return p.at_end.fate === "dead" ? "dead" : "fled";
  return null;
}

/** A change of a kind whose span (its date to its `until`, else to the end of its beat) holds the day. */
function inSpan(idx: ContentIndex, state: GameState, p: Townsperson, kind: TownChange["kind"], day: number): boolean {
  for (let i = 0; i < p.beats.length; i++) {
    for (const c of p.beats[i].changes) {
      if (c.person !== p.id || c.kind !== kind) continue;
      const from = dayOfContentDate(idx, c.date) ?? 0;
      const to = c.until ? dayOfContentDate(idx, c.until) ?? from : beatSpan(idx, p, i)[1];
      if (from <= day && day <= to && changeCounts(idx, state, c, day)) return true;
    }
  }
  return false;
}
export const townAway = (idx: ContentIndex, state: GameState, p: Townsperson, day: number) => inSpan(idx, state, p, "away", day);
export const townIll = (idx: ContentIndex, state: GameState, p: Townsperson, day: number) => inSpan(idx, state, p, "illness", day);

/** §24.2 step 4: his home on the day (the latest `move` with a new home, else the content home). */
export function townHome(idx: ContentIndex, state: GameState, p: Townsperson, day: number): string {
  let home = p.home;
  for (const c of ownChanges(p)) {
    if (c.kind !== "move" || !c.home) continue;
    const d = dayOfContentDate(idx, c.date);
    if (d !== null && d <= day && changeCounts(idx, state, c, day)) home = c.home;
  }
  return home;
}
