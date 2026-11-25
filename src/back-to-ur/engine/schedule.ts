// Where people are (docs/engine/README.md §5.4).

import type { ContentIndex } from "./content_index.ts";
import { dateOfDay, dayOfDate, monthIdOfDay, playableDay, type Watch } from "./calendar.ts";
import type { GameState } from "./types/state.ts";
import type { Person } from "./types/content.ts";
import { currentBeat, dayOfContentDate, townAway, townGone, townHome, townIll } from "./town.ts";

export interface Whereabouts {
  /** district the person is in, or null (away, dead, fled) */
  district: string | null;
  /** place they are at, or null (in the street) */
  place: string | null;
  /** waiting at the door of `place` (it is not enterable now), meetable in the street */
  at_door: boolean;
  /** inside a place that is closed now: not meetable */
  inside_closed: boolean;
  /** §24.2 a townsperson standing at a spot: its id and tile (absent otherwise) */
  spot?: string | null;
  x?: number | null;
  y?: number | null;
}

/** Whether a place can be entered at a watch (festival closures belong to the rites system). */
export function placeOpen(idx: ContentIndex, placeId: string, watch: Watch): boolean {
  const p = idx.places.get(placeId);
  return !!p && p.open.includes(watch);
}

/** Whether a day is a festival day (§3.5): its month lists a rite on that playable day. */
export function festivalRites(idx: ContentIndex, day: number): string[] {
  const m = idx.months.get(monthIdOfDay(day));
  const d = dateOfDay(day).day;
  return (m?.festivals ?? []).filter((f) => f.day === d).map((f) => f.rite);
}

/** The public festivals of a day (§3.5 `public`): only these close places and make a festival day. */
export function publicFestivalRites(idx: ContentIndex, day: number): string[] {
  return festivalRites(idx, day).filter((r) => idx.rites.get(r)?.public);
}

/**
 * Whether a place can be entered at (day, watch) (§5.4, §5.3): the watch is in `open`, and it is not a
 * public festival day with `closed_on_festivals` or a kind the festival `closes`; in a flood month `field`
 * places of the fields district are closed on rain days. The player's house, and a room he rents,
 * can always be entered (residents always can; at night only these and places open at night).
 */
/** Word left at this house that still holds (§5.4: until he is spoken with, or four days). */
export function wordLeftAt(state: GameState, place: string, day: number): boolean {
  return (state.player.word_left ?? []).some((w) => w.place === place && day - w.day <= 4);
}

export function placeEnterable(idx: ContentIndex, state: GameState, placeId: string, day: number, watch: Watch): boolean {
  const p = idx.places.get(placeId);
  if (!p) return false;
  if (placeId === state.player.home) return true;
  if (state.player.rentals.some((r) => r.place === placeId && r.what === "room" && r.until_day > day)) return true;
  // §5.4 word left: the house receives him whenever its master is there by his schedule
  if (p.kind === "house" && watch !== "night" && p.who.length && wordLeftAt(state, placeId, day) && scheduledPlace(idx, p.who[0], day, watch) === placeId) return true;
  if (!p.open.includes(watch)) return false;
  const rites = publicFestivalRites(idx, day);
  if (rites.length > 0) {
    if (p.closed_on_festivals) return false;
    if (rites.some((r) => idx.rites.get(r)?.closes.includes(p.kind))) return false;
  }
  if (state.market.closures?.some((c) => c.day === day && c.watch === watch && c.kinds.includes(p.kind))) return false;
  if (p.kind === "field" && p.district === "district.fields" && state.weather.day === day && state.weather.rain) {
    if (idx.months.get(monthIdOfDay(day))?.weather.flood) return false;
  }
  return true;
}

export { dayOfContentDate } from "./town.ts";

/** The written value of a person's hours at (day, watch): first matching override, else schedule[watch]. */
function hoursValue(idx: ContentIndex, p: Person, day: number, watch: Watch): string {
  const date = dateOfDay(day);
  let where = p.schedule[watch];
  let festival: boolean | null = null;
  for (const o of p.schedule_overrides) {
    if (o.watch !== watch) continue;
    if (o.months && !o.months.includes(date.month)) continue;
    if (o.days && !o.days.includes(date.day)) continue;
    if (o.festival !== undefined) {
      festival ??= publicFestivalRites(idx, day).length > 0;
      if (o.festival !== festival) continue;
    }
    if (o.from && day < (dayOfContentDate(idx, o.from) ?? -Infinity)) continue;
    if (o.until && day > (dayOfContentDate(idx, o.until) ?? Infinity)) continue;
    where = o.place;
    break;
  }
  return where;
}

/** Scheduled place of a person at (day, watch): first matching override, else schedule[watch]. */
export function scheduledPlace(idx: ContentIndex, personId: string, day: number, watch: Watch): string | null {
  const p = idx.people.get(personId);
  if (!p) return null;
  const where = hoursValue(idx, p, day, watch);
  if (where === "away") return null;
  if (where === "home") return p.home;
  return where;
}

/** §24.2 where a townsperson is at (day, watch): gone, away, ill at home, or his hours (a place or a spot). */
export function townWhere(idx: ContentIndex, state: GameState, personId: string, day: number, watch: Watch): Whereabouts {
  const nowhere: Whereabouts = { district: null, place: null, at_door: false, inside_closed: false, spot: null, x: null, y: null };
  const p = idx.townspeople.get(personId);
  const npc = state.people[personId];
  if (!p || !npc || !npc.alive || npc.fled) return nowhere;
  if (townGone(idx, state, p, day) || currentBeat(idx, p, day) < 0 || townAway(idx, state, p, day)) return nowhere;
  const home = townHome(idx, state, p, day);
  let where: string | null;
  if (npc.detained) where = null;
  else if (npc.ill || townIll(idx, state, p, day)) where = home;
  else if (npc.pledged_to_player) where = state.player.home;
  else {
    const v = hoursValue(idx, p, day, watch);
    where = v === "away" ? null : v === "home" ? home : v;
  }
  if (!where) return nowhere;
  const spot = idx.spots.get(where);
  if (spot) {
    // at night at his home spot he is indoors (§24.2 step 5)
    const indoors = where === home && watch === "night";
    return { district: spot.district, place: null, at_door: false, inside_closed: indoors, spot: indoors ? null : spot.id, x: indoors ? null : spot.x, y: indoors ? null : spot.y };
  }
  const place = idx.places.get(where);
  if (!place) return nowhere;
  if (placeEnterable(idx, state, where, day, watch)) return { ...nowhere, district: place.district, place: where };
  const inside = home === where;
  return { ...nowhere, district: place.district, place: where, at_door: !inside, inside_closed: inside };
}

export function whereIs(idx: ContentIndex, state: GameState, personId: string, day: number, watch: Watch): Whereabouts {
  if (idx.townspeople.has(personId)) return townWhere(idx, state, personId, day, watch);
  const p = idx.people.get(personId);
  const npc = state.people[personId];
  const nowhere: Whereabouts = { district: null, place: null, at_door: false, inside_closed: false };
  if (!p || !npc || !npc.alive || npc.fled) return nowhere;
  let placeId: string | null;
  if (npc.detained) placeId = null;
  else if (npc.ill) placeId = p.home;
  else if (npc.pledged_to_player) placeId = state.player.home;
  else placeId = scheduledPlace(idx, personId, day, watch);
  if (!placeId) return nowhere;
  const place = idx.places.get(placeId);
  if (!place) return nowhere;
  if (placeEnterable(idx, state, placeId, day, watch)) return { district: place.district, place: placeId, at_door: false, inside_closed: false };
  const inside = place.who.includes(personId) || p.home === placeId;
  return { district: place.district, place: placeId, at_door: !inside, inside_closed: inside };
}
