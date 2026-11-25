// bin/ur people [--district D] [--day d/M/Y] [--person ID] [--json] [--content-dir DIR] (docs/engine/README.md
// §2, §24.8): the operator's reading of the cast from content alone, without playing. The reading uses a
// fresh game's state (no request answered), so storylines with two ways show the way they take when the
// player does nothing. Exit 0 ok; 1 unknown district, person or date.

import { DEFAULT_CONTENT_DIR, loadContent } from "../content/loader.ts";
import { dateLabel, dateOfDay, dayOfDate, WATCHES, type Watch } from "../engine/calendar.ts";
import { buildIndex, type ContentIndex } from "../engine/content_index.ts";
import { newGame } from "../engine/newgame.ts";
import { whereIs, type Whereabouts } from "../engine/schedule.ts";
import { beatSpan, currentBeat, dayOfContentDate } from "../engine/town.ts";
import type { Townsperson, TownHook } from "../engine/types/content.ts";
import type { GameState } from "../engine/types/state.ts";
import { flag, UsageError, type Args, type Io } from "./main.ts";

const LAST_DAY = 75;
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** "1/VIII/10", "8/9/Si 10" → game day; null when not a date of the game. */
export function parseDay(s: string): number | null {
  const m = /^(\d{1,2})\/([IVX]+|\d{1,2})\/(?:Si\s*)?(\d{1,2})$/i.exec(s.trim());
  if (!m) return null;
  const month = /^\d+$/.test(m[2]) ? Number(m[2]) : ROMAN.indexOf(m[2].toUpperCase()) + 1;
  const written = Number(m[1]);
  if (month < 1 || month > 12 || written < 1 || written > 30) return null;
  const day = dayOfDate({ year: Number(m[3]), month, day: written <= 1 ? 1 : written <= 8 ? 2 : written <= 15 ? 3 : 4 });
  return day >= 0 && day <= LAST_DAY ? day : null;
}

function placeWords(idx: ContentIndex, w: Whereabouts): string {
  if (!w.district) return "away from the city";
  if (w.spot) return `at ${idx.spots.get(w.spot)?.what.split(/[;:]/)[0] ?? w.spot}`;
  if (!w.place) return "in the street";
  const name = idx.places.get(w.place)?.name ?? w.place;
  if (w.inside_closed) return `indoors at ${name}`;
  return w.at_door ? `at the door of ${name}` : `at ${name}`;
}

interface Seen {
  id: string; name: string; title: string; where: string; place: string | null; spot: string | null; mark: string; source: string;
  beat: { index: number; situation: string | null; greet: string; news: string; self: string; changes: string[]; hook: { kind: string; text: string; label: string; where: string; trust: string } | null } | null;
  ties: string[];
}

function seen(idx: ContentIndex, s: GameState, id: string, day: number, watch: Watch, w: Whereabouts): Seen {
  const p = idx.people.get(id)!;
  const t = idx.townspeople.get(id);
  const i = t ? currentBeat(idx, t, day) : -1;
  const b = t && i >= 0 ? t.beats[i] : null;
  void s; void watch;
  return {
    id, name: p.name, title: t?.title ?? p.title ?? p.role.replace(/_/g, " "), where: placeWords(idx, w), place: w.place, spot: w.spot ?? null,
    mark: p.mark, source: p.source ?? "",
    beat: b ? { index: i + 1, situation: b.situation, greet: b.says.greet, news: b.says.news, self: b.says.self, changes: b.changes.map((c) => `${c.kind}: ${c.text}`), hook: b.hook ? { kind: b.hook.kind, text: named(idx, b.hook.text), label: named(idx, b.hook.label ?? ""), where: hookWhere(idx, t!, i, b.hook), trust: hookTrust(idx, b.hook) } : null } : null,
    ties: t ? t.ties.map((x) => ("person" in x ? `${x.relation}: ${idx.people.get(x.person)?.name ?? x.person}` : x.relation)) : [],
  };
}

function printSeen(io: Io, x: Seen): void {
  io.out(`  ${x.name}, ${x.title} — ${x.where} [${x.mark}] ${x.source}`);
  if (!x.beat) return;
  if (x.beat.situation) io.out(`      situation: ${x.beat.situation}`);
  io.out(`      greet: "${x.beat.greet}"  news: "${x.beat.news}"  self: "${x.beat.self}"`);
  for (const c of x.beat.changes) io.out(`      change ${c}`);
  if (x.beat.hook) io.out(`      hook: ${x.beat.hook.kind} — ${x.beat.hook.label || x.beat.hook.text}${x.beat.hook.where ? ` | ${x.beat.hook.where}` : ""}${x.beat.hook.trust}`);
  if (x.ties.length) io.out(`      ties: ${x.ties.join("; ")}`);
}

/** §24.8 where a request's thing is sold in its window, or where its target or place is. */
/** Ids in a line as the names a player reads (#55). */
export function named(idx: ContentIndex, text: string): string {
  return text.replace(/\b(person|good|item|place|spot)\.[a-z0-9_]+/g, (id) => {
    const sp = idx.spots.get(id);
    return idx.people.get(id)?.name ?? idx.goods.get(id)?.name.toLowerCase() ?? idx.places.get(id)?.name ?? (sp ? sp.what.split(/[;:(]/)[0].trim() : id);
  });
}

/** §24.5.6 what a hook needs before it is asked, and how it is raised. */
export function hookTrust(idx: ContentIndex, h: TownHook): string {
  if (h.kind === "talk") return "";
  const n = h.needs;
  const needs = !n ? "none" : [n.days ? `met ${n.days} day${n.days === 1 ? "" : "s"} before` : "", n.band ? `standing ${n.band}` : "", n.by?.length ? `introduced by ${n.by.map((b) => idx.people.get(b)?.name ?? b).join(", ")}` : ""].filter(Boolean).join(" or ") || "none";
  return ` | needs: ${needs} | raised: ${h.raise === "first" ? "on approach" : "when asked"}`;
}

export function hookWhere(idx: ContentIndex, p: Townsperson, i: number, h: TownHook): string {
  const parts: string[] = [];
  const [from, to] = beatSpanDays(idx, p, i);
  if (h.good && (h.kind === "bring" || h.kind === "give" || h.kind === "shelter" || (h.kind === "trade" && h.direction === "buys"))) {
    const months = new Set<number>();
    for (let d = Math.max(0, from); d <= Math.min(to, LAST_DAY); d++) months.add(dateOfDay(d).month);
    const sellers = idx.set.places.filter((pl) => (pl.terms?.goods ?? []).some((g) => g.good === h.good && g.sells && (!g.months || g.months.some((m) => months.has(m))))).map((pl) => pl.name);
    parts.push(`${idx.goods.get(h.good)?.name.toLowerCase() ?? h.good} sold at ${sellers.join(", ") || "nowhere in its window"}`);
  }
  if (h.target) {
    const w = whereIs(idx, newGame(idx, 1).state, h.target, Math.max(0, from), "morning");
    parts.push(`to: ${idx.people.get(h.target)?.name ?? h.target} (${w.district ? `${w.district}, ${placeWords(idx, w)} on ${dateLabel(Math.max(0, from))} morning` : "away"})`);
  }
  if (h.place) {
    const pl = idx.places.get(h.place), sp = idx.spots.get(h.place);
    parts.push(`to: ${pl ? `${pl.name} (${pl.district})` : sp ? `${sp.what.split(/[;:]/)[0]} (${sp.district})` : h.place}`);
  }
  if (h.venue) parts.push(`at: the ${h.venue}`);
  return parts.join(" | ");
}

function beatSpanDays(idx: ContentIndex, p: Townsperson, i: number): [number, number] {
  return beatSpan(idx, p, i);
}

function personStory(io: Io, idx: ContentIndex, p: Townsperson, json: boolean): void {
  const span = (d: { yearname: string; month: number; day: number } | null) => (d ? dateLabel(dayOfContentDate(idx, d) ?? 0) : "the end");
  if (json) {
    io.out(JSON.stringify({ id: p.id, name: p.name, meaning: p.meaning, title: p.title, district: p.district, home: p.home, schedule: p.schedule, schedule_overrides: p.schedule_overrides, ties: p.ties, beats: p.beats.map((b, i) => ({ index: i + 1, from: span(b.from), until: span(b.until), situation: b.situation, says: b.says, changes: b.changes, hook: b.hook })), at_end: p.at_end, mark: p.mark, source: p.source }, null, 1));
    return;
  }
  io.out(`${p.name} ("${p.meaning}"), ${p.title} — ${p.district}, home ${p.home} [${p.mark}] ${p.source}`);
  io.out(`hours ${WATCHES.map((w) => `${w} ${p.schedule[w]}`).join(", ")}`);
  for (const o of p.schedule_overrides) io.out(`      except ${JSON.stringify(o)}`);
  io.out(`ties ${p.ties.map((x) => ("person" in x ? `${x.relation}: ${idx.people.get(x.person)?.name ?? x.person}` : x.relation)).join("; ")}`);
  p.beats.forEach((b, i) => {
    io.out(`beat ${i + 1} ${span(b.from)} – ${span(b.until)}`);
    if (b.situation) io.out(`      situation: ${b.situation}`);
    io.out(`      greet: "${b.says.greet}"  news: "${b.says.news}"  self: "${b.says.self}"`);
    if (b.says.alt) io.out(`      if ${b.says.alt.hook} is taken: ${JSON.stringify(b.says.alt)}`);
    for (const c of b.changes) io.out(`      change ${c.kind}${c.if ? ` (if ${c.if.hook} ${c.if.outcome})` : ""}: ${c.text}`);
    if (b.hook) {
      const where = hookWhere(idx, p, i, b.hook);
      io.out(`      hook: ${b.hook.kind} — ${named(idx, b.hook.label ?? b.hook.reason ?? "")}${where ? ` | ${where}` : ""}${hookTrust(idx, b.hook)}`);
      io.out(`        designer line: ${b.hook.text}${b.hook.goal ? `  goal: ${b.hook.goal}` : ""}${b.hook.favour ? `  favour: ${b.hook.favour}` : ""}${b.hook.reward_grains ? `  reward: ${b.hook.reward_grains} grains` : ""}`);
    }
  });
  io.out(`at the end (${p.at_end.fate}${p.at_end.date ? `, ${span(p.at_end.date)}` : ""}): ${p.at_end.text}`);
}

export function peopleCommand(args: Args, io: Io): number {
  const idx = buildIndex(loadContent(flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR).content);
  const json = !!args.flags.json;
  const personId = flag(args, "person");
  if (personId) {
    const p = idx.townspeople.get(personId) ?? idx.townspeople.get(`person.${personId}`);
    if (!p) throw new UsageError(`unknown townsperson: ${personId}`);
    personStory(io, idx, p, json);
    return 0;
  }
  const dayArg = flag(args, "day");
  const day = dayArg === undefined ? 0 : parseDay(dayArg);
  if (day === null) throw new UsageError(`not a day of the game: ${dayArg} (write d/M/Y, e.g. 1/VIII/10)`);
  const dArg = flag(args, "district");
  const districts = dArg === undefined ? idx.set.districts : idx.set.districts.filter((d) => d.id === dArg || d.id === `district.${dArg}`);
  if (!districts.length) throw new UsageError(`unknown district: ${dArg}`);
  const s = newGame(idx, 1).state;
  const all = [...idx.set.people.map((p) => p.id), ...idx.townspeople.keys()];
  const out = districts.map((d) => ({
    id: d.id, name: d.name,
    watches: Object.fromEntries(WATCHES.map((w) => [w, all.flatMap((id) => {
      const where = whereIs(idx, s, id, day, w);
      return where.district === d.id ? [seen(idx, s, id, day, w, where)] : [];
    })])) as Record<Watch, Seen[]>,
  }));
  if (json) {
    io.out(JSON.stringify({ day, date: dateLabel(day), districts: out }, null, 1));
    return 0;
  }
  for (const d of out) {
    io.out(`${d.name} (${d.id}), ${dateLabel(day)} (day ${day})`);
    for (const w of WATCHES) {
      io.out(`${w} — ${d.watches[w].length} ${d.watches[w].length === 1 ? "person" : "people"}`);
      for (const x of d.watches[w]) printSeen(io, x);
    }
    io.out("");
  }
  return 0;
}
