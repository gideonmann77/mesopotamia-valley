// view(state) (docs/engine/README.md §17.2): a pure whitelist projection. Every field is built
// one by one from state and content; no state object is ever copied wholesale, so a field added to
// the state later cannot reach the client unless a section here (or a system's registered section)
// names it. Systems that grow a section replace it with registerViewSection (engine/registry.ts).

import { favourHow, favourLabel, favoursOwed } from "./favours.ts";
import { beatSpan, currentBeat } from "./town.ts";
import { dateLabel } from "./calendar.ts";
import { dateOfDay, MOMENTS_PER_WATCH, monthIdOfDay, splitTime, WATCHES, writtenDay, type Watch } from "./calendar.ts";
import type { Place } from "./types/content.ts";
import type { ContentIndex } from "./content_index.ts";
import type { Ctx } from "./context.ts";
import { gate } from "./dispatch.ts";
import { lotBulkMilli, needLevel, silverBulkMilli, standingBand, TABLET_BULK_MILLI, type Band } from "./money.ts";
import { implementedActions, actionDef, viewSectionOverride, type ViewSectionName } from "./registry.ts";
import { guideOf } from "./guide.ts";
import { placeEnterable, townWhere, whereIs } from "./schedule.ts";
import { syllables } from "./tablet_render.ts";
import { askedHook, knownSituation } from "./systems/town.ts";
import { subjectsOf, topicsOf } from "./systems/talk_more.ts";
import { freeQuestions } from "./systems/talk.ts";
import { hereVerbs } from "./verbs.ts";
import { nextWatchAt } from "./systems/movement.ts";
import type { GameState, Tablet, TabletSign } from "./types/state.ts";
import type { Level, View, ViewSign, ViewTablet } from "./types/view.ts";

const PLAYER_CAPACITY_MILLI = 5000;

const lvl = (n: number) => needLevel(n) as Level;

// ---------- sections ----------

function time(ctx: Ctx): View["time"] {
  const { idx, state } = ctx;
  const { day: d, watch, moment } = splitTime(state.t);
  const date = dateOfDay(d);
  const month = idx.months.get(monthIdOfDay(d));
  const yn = month ? idx.yearNames.get(month.yearname) : undefined;
  const fest = month?.festivals.find((f) => f.day === date.day && idx.rites.get(f.rite)?.public);
  const rite = fest ? idx.rites.get(fest.rite) : undefined;
  return {
    yearname: month?.yearname ?? `yearname.si${date.year}`,
    king: yn?.king ?? "samsu_iluna",
    year: date.year,
    month: date.month,
    month_id: monthIdOfDay(d),
    day: date.day,
    date_day: writtenDay(date.day),
    watch,
    moments_left: MOMENTS_PER_WATCH - moment,
    season: month?.season ?? "autumn",
    tags: month ? [...month.tags] : [],
    weather: { rain: state.weather.rain, kind: state.weather.kind, cold: month?.weather.cold ?? false, hot: month?.weather.hot ?? false },
    festival: rite ? { rite: rite.id, name: rite.name, deity: rite.deity } : null,
  };
}

function carriedLoad(ctx: Ctx): number {
  const { idx, state } = ctx;
  let load = silverBulkMilli(state.player.silver_grains);
  for (const l of state.inventory) if (l.where === "carried") load += lotBulkMilli(l.qty, idx.goods.get(l.good)?.bulk_milli ?? 0);
  for (const t of Object.values(state.tablets)) if (t.holder === "player" && t.location === "held") load += TABLET_BULK_MILLI;
  return load;
}

function player(ctx: Ctx): View["player"] {
  const { state } = ctx;
  const p = state.player;
  const wearLevel = (w: { wear: number } | null) => (w ? lvl(w.wear) : 3);
  const band = (f: keyof typeof p.standing): Band => standingBand(p.standing[f]);
  const carriers: { kind: string; capacity_milli: number; hire: string | null }[] = p.hires.map((h) => ({ kind: h.kind, capacity_milli: h.capacity_milli, hire: h.id }));
  if (p.donkey?.owned) carriers.push({ kind: "donkey", capacity_milli: 15000, hire: null });
  return {
    district: p.district,
    place: p.place,
    with_person: p.with_person,
    silver_grains: p.silver_grains,
    pass_shown: state.lessons.fired.includes("royal_pass_shown"),
    inventory: state.inventory
      .filter((l) => l.where === "carried" || l.where === "house" || l.where === "boat")
      .map((l) => ({ lot: l.lot, good: l.good, qty: l.qty, where: l.where as "carried" | "house" | "boat" })),
    carry: {
      capacity_milli: PLAYER_CAPACITY_MILLI + carriers.reduce((n, c) => n + c.capacity_milli, 0),
      load_milli: carriedLoad(ctx),
      carriers,
    },
    needs: {
      food: lvl(p.needs.satiety),
      drink: lvl(p.needs.thirst),
      rest: lvl(p.needs.fatigue),
      clothing: Math.max(wearLevel(p.worn.garment), p.worn.cloak ? wearLevel(p.worn.cloak) : 0) as Level,
      house: p.house.collapsed ? 3 : lvl(p.house.roof),
      donkey: p.donkey?.owned ? (Math.min(3, p.donkey.unfed_days) as Level) : null,
    },
    conditions: p.conditions.map((c) => ({ kind: c.kind, days_left: c.days_left })),
    worn: { garment: p.worn.garment?.good ?? null, cloak: p.worn.cloak?.good ?? null, amulet: p.worn.amulet },
    standing: { ward: band("ward"), merchants: band("merchants"), temple: band("temple"), garrison: band("garrison") },
    detained: p.detained !== null,
    seal: { formula: p.seal.formula },
    name: p.name,
    weights_owned: [...p.weights_owned],
    visited_places: [...p.visited_places],
    visited_districts: [...p.visited_districts],
  };
}

/** A principal's role in words for `title` (§24.6). */
const ROLE_TITLES: Record<string, string> = { toll_inspector: "toll inspector", ward_overseer: "ward overseer", temple_official: "temple official", tavern_keeper: "tavern keeper" };
const roleTitle = (r: string) => ROLE_TITLES[r] ?? r.replace(/_/g, " ");

function district(ctx: Ctx): View["district"] {
  const { idx, state } = ctx;
  const { day, watch } = splitTime(state.t);
  const id = state.player.district;
  const people: View["district"]["people"] = [];
  const met = new Set(state.player.met);
  for (const person of idx.set.people) {
    const w = whereIs(idx, state, person.id, day, watch);
    if (w.district !== id || w.inside_closed) continue;
    people.push({ id: person.id, name: person.name, role: person.role, title: person.title ?? roleTitle(person.role), place: w.place, at_door: w.at_door, spot: null, x: null, y: null, looks: null, met: met.has(person.id), situation: null, activity: person.role });
  }
  // §24.6 the townspeople present: their names, their figures and, once known, their situation
  for (const person of idx.townspeople.values()) {
    const w = townWhere(idx, state, person.id, day, watch);
    if (w.district !== id || w.inside_closed) continue;
    people.push({
      id: person.id, name: person.name, role: person.role, title: person.title, place: w.place, at_door: w.at_door,
      spot: w.spot ?? null, x: w.x ?? null, y: w.y ?? null, looks: { ...person.looks }, met: met.has(person.id), situation: knownSituation(ctx, person.id), activity: person.role,
    });
  }
  const places = idx.placesByDistrict.get(id) ?? [];
  const implemented = new Set(implementedActions());
  const only = (types: View["district"]["interactables"][number]["actions"]) => types.filter((t) => implemented.has(t));
  const interactables: View["district"]["interactables"] = [
    ...places.map((p) => ({ target: p.id, kind: "place" as const, verb: "enter", actions: only(["enter"]) })),
    ...(idx.districts.get(id)?.exits ?? []).map((x) => ({ target: x.to, kind: "exit" as const, verb: "travel", actions: only(["travel"]) })),
    ...people.map((p) => ({ target: p.id, kind: "person" as const, verb: "talk", actions: only(["approach", "talk"]) })),
  ];
  const places_open = places.filter((p) => placeEnterable(idx, state, p.id, day, watch)).map((p) => p.id);
  const doors = places.filter((p) => !places_open.includes(p.id)).map((p) => doorOf(ctx, p, day, watch));
  return { id, people, interactables, places_open, doors };
}

/** §17.2 `district.doors`: what a place that cannot be entered now says at its door. */
function doorOf(ctx: Ctx, p: Place, day: number, watch: Watch): View["district"]["doors"][number] {
  const { idx, state } = ctx;
  const keeper = p.who.map((w) => idx.people.get(w)).find(Boolean);
  if (p.kind === "house" && p.open.length === 0 && p.who.length === 0) {
    return { place: p.id, kind: "sealed", label: `${p.name} — sealed`, opens: null,
      line: `The door is shut with clay and rolled with the palace seal. A neighbour in the next doorway says: "Nobody has gone in since they took him. Break that seal and the palace will want to know why."` };
  }
  if (p.kind === "house") {
    // §17.2: the servant says where the master is now and when the house receives; word left, when he expects him
    const master = keeper ? keeper.name : "the master";
    const he = keeper?.sex === "f" ? "she" : "he";
    const left = (state.player.word_left ?? []).some((w) => w.place === p.id && day - w.day <= 4);
    const when = keeper ? nextWatchAt(ctx, keeper.id, p.id) : null;
    if (left) {
      return { place: p.id, kind: "expects", label: `${p.name} — ${he} expects you${when ? ` in ${when}` : ""}`, opens: null,
        line: `The servant: "${master} knows you came. ${when ? `${cap(he)} is at home in ${when}; come then, and you will be let in.` : `${cap(he)} will send for you.`}"` };
    }
    const at = keeper ? whereIs(idx, state, keeper.id, day, watch) : null;
    const inside = at?.place === p.id;
    const where = at?.place ? `At this hour ${he} is at ${idx.places.get(at.place)?.name}; find ${he === "she" ? "her" : "him"} there.` : `At this hour ${he} is out of the city.`;
    const receives = p.open.length ? ` The house receives ${watchWords(p.open)}.` : "";
    const first = inside ? `${master} is inside, but the house does not receive at this hour.` : `${master} is not at home to callers now.${keeper ? ` ${where}` : ""}`;
    return { place: p.id, kind: "private", label: `${p.name} — not receiving now`, opens: null,
      line: `A servant opens the door a hand's width: "${first}${receives} Or leave word with me, and ${he} will expect you."` };
  }
  // the next watch it opens today or later (§5.4)
  const i = WATCHES.indexOf(watch);
  let opens: string | null = null;
  for (let k = 1; k <= WATCHES.length && !opens; k++) {
    const w = WATCHES[(i + k) % WATCHES.length];
    const d = day + (i + k >= WATCHES.length ? 1 : 0);
    if (placeEnterable(idx, state, p.id, d, w)) opens = w;
  }
  const when = opens ? `the ${opens}` : "another day";
  return { place: p.id, kind: "closed", label: `${p.name} — shut until ${when}`, opens,
    line: `${p.name} is shut now. ${keeper ? `${keeper.name} keeps it and opens` : "It opens"} in ${when}${opens && WATCHES.indexOf(opens as Watch) <= i ? " tomorrow" : ""}.` };
}

/** Watches in words: "from morning to afternoon", "at dawn and evening", "at every hour". */
const AT_WATCH: Record<string, string> = { dawn: "at dawn", morning: "in the morning", midday: "at midday", afternoon: "in the afternoon", evening: "in the evening", night: "at night" };
const watchWords = (ws: readonly string[]) => (ws.length === 6 ? "at every hour" : ws.length > 2 && WATCHES.indexOf(ws[ws.length - 1] as Watch) - WATCHES.indexOf(ws[0] as Watch) === ws.length - 1 ? `from ${ws[0]} to ${ws[ws.length - 1]}` : ws.map((w) => AT_WATCH[w] ?? w).join(" and "));
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** The last words the person the player is with spoke to him, or "" before he speaks (§17.2). */
function saysOf(state: Ctx["state"]): string {
  const h = state.player.heard_from;
  return h && h.person === state.player.with_person ? h.text : "";
}

function here(ctx: Ctx): View["here"] {
  const { idx, state } = ctx;
  const place = state.player.place ? idx.places.get(state.player.place) : undefined;
  const services = (place?.terms?.hire ?? []).flatMap((id) => {
    const s = idx.services.get(id);
    return s ? [{ service: s.id, kind: s.kind, price_grains: s.price_grains ?? null, price_sila: s.price_sila ?? null, per: s.per }] : [];
  });
  const withP = state.player.with_person;
  const hook = withP ? askedHook(ctx, withP) : null;
  return { place: state.player.place, market: [], services, person: withP ? {
    id: withP, says: saysOf(state), subjects: subjectsOf(ctx, withP), topics: topicsOf(ctx, withP), free: freeQuestions(ctx, withP),
    hook: hook ? {
      id: hook.id, kind: hook.kind, grains: hook.grains ?? (hook.kind === "hire" && hook.service ? (idx.services.get(hook.service)?.price_grains ?? 0) * (hook.units ?? 1) || null : null), good: hook.good ?? null, target: hook.target ?? null,
      label: hook.label ?? "", goal: hook.goal ?? "", place: hook.place ?? null, qty: hook.qty ?? null, favour: hook.favour ?? null,
      reward_grains: rewardGrains(hook), reward_goods: hook.reward_goods ? { ...hook.reward_goods } : null,
    } : null,
  } : null, verbs: [] };
}

/** §17.2 `here.empty`: inside a place where nobody is this watch, who keeps it and when he is here. */
function emptyLine(ctx: Ctx, present: View["district"]["people"]): string | null {
  const { idx, state } = ctx;
  const place = state.player.place ? idx.places.get(state.player.place) : undefined;
  if (!place || place.id === state.player.home) return null;
  const { day, watch } = splitTime(state.t);
  if (present.some((p) => p.place === place.id && !p.at_door)) return null;
  for (const id of place.who) {
    const p = idx.people.get(id);
    if (!p) continue;
    // the watches he is found there: by his schedule, and the place open to callers
    const at = WATCHES.filter((w) => { const x = whereIs(idx, state, id, day, w); return x.place === place.id && !x.inside_closed; });
    if (at.length) return `Nobody is here at this hour. ${p.name} is here ${at.length > 2 ? `from ${at[0]} to ${at[at.length - 1]}` : `at ${at.join(" and ")}`}; come back then.`;
  }
  if (place.kind === "house" && place.who.length === 0) return "Nobody lives here now; the house stands empty.";
  return "Nobody is here at this hour, and nothing can be done here now.";
}

function viewSign(ctx: Ctx, s: TabletSign, known: Set<string>, damaged: boolean): ViewSign {
  if (s.sign === undefined) return { unlisted: syllables(s.unlisted ?? "") };
  const out: { glyph: string; id?: string; translit?: string; damaged?: boolean } = { glyph: ctx.idx.set.glyphs[s.sign] ?? "" };
  if (damaged) {
    out.damaged = true;
    return out;
  }
  if (known.has(s.sign)) {
    out.id = s.sign;
    out.translit = ctx.idx.signs.get(s.sign)?.translit ?? "";
  }
  return out;
}

/** §10.4 / §3.8: a line is readable if every undamaged sign id on it is known (and it has one);
 *  a line with no sign ids is readable when every sign id on its side is known. */
/** Per line: readable with these known signs (§10.4); exported for the tablets system. */
export function readableLines(t: Tablet, known: Set<string>): boolean[] {
  const damaged = new Set(t.damaged_signs);
  let flat = 0;
  const ids = t.lines.map((line) =>
    line.signs.flatMap((s) => {
      const k = flat++;
      return s.sign !== undefined && !damaged.has(k) ? [s.sign] : [];
    }),
  );
  const lineOk = ids.map((list) => list.length > 0 && list.every((id) => known.has(id)));
  const sideOk = (side: string) => {
    const all = t.lines.flatMap((l, i) => (l.side === side ? ids[i] : []));
    return all.length > 0 && all.every((id) => known.has(id));
  };
  return t.lines.map((line, i) => (ids[i].length > 0 ? lineOk[i] : line.signs.every((s) => s.sign === undefined) && sideOk(line.side)));
}

function tabletWhere(t: Tablet): ViewTablet["physical"]["where"] {
  if (t.location === "lost" || t.location === "destroyed") return "lost";
  if (t.location === "hidden") return "hidden";
  if (t.location === "held" && t.holder === "player") return "carried";
  if (t.location === "stored" && t.kept_at === "house") return "house";
  return "elsewhere";
}

function tabletView(ctx: Ctx, t: Tablet): ViewTablet {
  const known = new Set(ctx.state.literacy.known_signs);
  const sealed = t.envelope.present && t.envelope.intact;
  const damaged = new Set(t.damaged_signs);
  let flat = 0;
  const readableAt = readableLines(t, known);
  const lines: ViewTablet["lines"] = [];
  t.lines.forEach((line, i) => {
    const signs = line.signs.map((s) => viewSign(ctx, s, known, damaged.has(flat++)));
    if (sealed && line.side !== "envelope") return;
    const out: ViewTablet["lines"][number] = { side: line.side, signs };
    if (readableAt[i]) {
      out.translit = line.translit;
      out.translation = line.translation;
    }
    const heard = t.heard.find((h) => h.line === i);
    if (heard) out.heard = { from: heard.from, text: heard.text };
    lines.push(out);
  });
  const seen = new Set(ctx.state.player.seals_seen);
  return {
    id: t.id,
    kind_known: Object.keys(t.facts_read).length > 0 ? t.kind : null,
    // §7.1 the king's tablet is known for what it is by its bearer, read or not
    kings: t.kind === "royal_pass",
    state_word:
      t.location === "lost" ? "lost" : t.location === "hidden" ? "hidden" : t.condition === "broken" ? "broken"
        : t.status === "settled" ? "settled" : t.status === "voided" ? "voided" : t.uncollectable ? "uncollectable" : "held",
    physical: {
      condition: t.condition,
      envelope: { present: t.envelope.present, intact: t.envelope.intact },
      seals: t.seals.length,
      lines: t.lines.length,
      where: tabletWhere(t),
    },
    lines,
    facts_read: { ...t.facts_read },
    seals: t.seals.map((s) => {
      const ownerKnown = s.owner !== null && (s.owner === "player" || seen.has(s.owner)) ? s.owner : null;
      const out: ViewTablet["seals"][number] = {
        owner_known: ownerKnown,
        signs: s.signs.map((x) => viewSign(ctx, typeof x === "string" ? { sign: x } : { unlisted: x.unlisted }, known, false)),
        // §10.4: whether the impression matches the owner's real seal, once the player has seen that seal
        matches_seen: s.owner !== null && s.owner !== "player" && seen.has(s.owner) ? s.genuine : null,
      };
      if (ownerKnown) out.formula = s.formula;
      return out;
    }),
  };
}

function tablets(ctx: Ctx): View["tablets"] {
  return Object.values(ctx.state.tablets)
    .filter((t) => t.holder === "player" && t.location !== "destroyed")
    .sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4)))
    .map((t) => tabletView(ctx, t));
}

function literacy(ctx: Ctx): View["literacy"] {
  const { idx, state } = ctx;
  return {
    known_signs: state.literacy.known_signs.flatMap((id) => {
      const s = idx.signs.get(id);
      if (!s) return [];
      const out: View["literacy"]["known_signs"][number] = { id: s.id, translit: s.translit, reading: s.reading, meaning: s.meaning, tier: s.tier, mark: s.mark };
      if (s.source) out.source = s.source;
      return [out];
    }),
    exposure: { ...state.literacy.exposure },
    tiers_reached: [...state.literacy.tiers_reached],
  };
}

function codex(ctx: Ctx): View["codex"] {
  const { idx, state } = ctx;
  const ended = state.phase === "ended";
  return {
    unlocked: state.codex.unlocked.filter((id) => ended || !idx.codex.get(id)?.spoiler),
    extra: state.codex.extra.map((e) => {
      const out: View["codex"]["extra"][number] = { id: e.id, title: e.title, body: e.body, mark: e.mark };
      if (e.source) out.source = e.source;
      return out;
    }),
    precedents: [...state.codex.precedents],
  };
}

const DEFAULTS: { [K in ViewSectionName]: (ctx: Ctx) => View[K] } = {
  phase: (ctx) => ctx.state.phase,
  time,
  player,
  district,
  here,
  tablets,
  credit: () => [],
  jobs: () => [],
  cases: () => [],
  literacy,
  codex,
  rumours_heard: (ctx) => ctx.state.rumours_heard.map((r) => ({ text: r.text, where: r.where, day: r.day })),
  combat: () => null,
  flight: () => null,
  epilogue: () => null,
  lessons_pending: (ctx) => ctx.state.lessons.pending.map((l) => ({ id: l.id, trigger: l.trigger })),
  requests: (ctx) => requestsOf(ctx),
  favours: (ctx) => favoursOwed(ctx.state).map((f) => ({ id: f.id, person: f.person, kind: f.kind, label: favourLabel(ctx, f), how: favourHow(ctx, f) })),
  people_met: (ctx) => peopleMet(ctx),
};

/** §24.5.3 the silver he gives when it is done (errand and find: 6 grains unless written otherwise). */
function rewardGrains(h: import("./types/content.ts").TownHook): number | null {
  if (h.reward_grains !== undefined) return h.reward_grains || null;
  return (h.kind === "errand" || h.kind === "find") && !h.favour && !h.reward_goods ? 6 : null;
}

/** §24.6 people_met: what the player has learned of the people he has spoken with (#55). */
function peopleMet(ctx: Ctx): View["people_met"] {
  const ppl = ctx.state.town?.people ?? {};
  return Object.entries(ppl).map(([id, m]) => {
    const t = ctx.idx.townspeople.get(id);
    const p = ctx.idx.people.get(id);
    return {
      id, name: p?.name ?? id, title: t ? t.title : (p?.title ?? roleTitle(p?.role ?? "")),
      first_day: m.first_day, last: { ...m.last }, said: m.said, situation: t ? knownSituation(ctx, id) : null, fate: m.fate, spoke_of: [...m.spoke_of],
    };
  });
}

/** The stage-1 projection of a section, for a system's registered section that extends it field by field. */
export function defaultSection<K extends ViewSectionName>(name: K, ctx: Ctx): View[K] {
  return DEFAULTS[name](ctx);
}

/** Action types the player can take now: implemented, past the phase gates, and available. */
export function actionsAvailable(ctx: Ctx): View["actions_available"] {
  return implementedActions().filter((t) => gate(ctx.state, t) === null && (actionDef(t).available?.(ctx) ?? true));
}

/** §24.6 requests: taken ones, and those done, failed or lapsed since the last dawn. */
function requestsOf(ctx: Ctx): NonNullable<View["requests"]> {
  const st = ctx.state.town;
  if (!st) return [];
  const day = Math.floor(ctx.state.t / (MOMENTS_PER_WATCH * 6));
  const out: NonNullable<View["requests"]> = [];
  for (const [id, hs] of Object.entries(st.hooks)) {
    const where = ctx.idx.hooks.get(id);
    const tp = where ? ctx.idx.townspeople.get(where.person) : undefined;
    const h = tp?.beats[where!.beat].hook;
    if (!where || !tp || !h || h.kind === "job") continue;
    const until = beatSpan(ctx.idx, tp, where.beat)[1];
    // asked: while its window lasts (and it is still his current beat's); closed: until the dawn after
    if (hs.status === "asked" && (day > until || currentBeat(ctx.idx, tp, day) !== where.beat)) continue;
    if (hs.status !== "taken" && hs.status !== "asked" && hs.day < day) continue;
    out.push({ id, person: where.person, kind: h.kind, label: h.label ?? "", goal: h.goal ?? "", status: hs.status,
      reason: hs.status === "lapsed" || hs.status === "failed" ? (hs.reason ?? (hs.status === "failed" ? "failed" : "lapsed")) : null,
      words: hs.words ?? "", asked_day: hs.asked_day ?? hs.day, until_day: until, until_label: dateLabel(until),
      place: h.place ?? null, target: h.target ?? null,
      good: h.good ?? null, qty: h.qty ?? null, grains: h.grains ?? null, venue: h.venue ?? null, remedy: h.remedy ?? null,
      favour: h.favour ?? null, reward_grains: rewardGrains(h), reward_goods: h.reward_goods ? { ...h.reward_goods } : null });
  }
  // the open ones first: taken, then asked, then the closed
  const rank = (s: string) => (s === "taken" ? 0 : s === "asked" ? 1 : 2);
  return out.sort((a, b) => rank(a.status) - rank(b.status));
}

export function viewOf(idx: ContentIndex, state: GameState, opts: { verbs?: boolean } = {}): View {
  const ctx: Ctx = { idx, state, events: [] };
  const out = {} as Record<string, unknown>;
  for (const name of Object.keys(DEFAULTS) as ViewSectionName[]) {
    out[name] = (viewSectionOverride(name) ?? DEFAULTS[name])(ctx);
  }
  (out.here as View["here"]).empty = emptyLine(ctx, (out.district as View["district"]).people);
  // §17.2 the here verbs, for the HTTP view only (the server asks for them); the bot and the tests' views read none
  (out.here as View["here"]).verbs = opts.verbs ? hereVerbs(idx, state) : [];
  // C16: never "nothing can be done here" over things that can be
  const here = out.here as View["here"];
  if (here.empty && here.verbs.some((x) => x.ok)) here.empty = here.empty.replace(", and nothing can be done here now.", ".");
  out.actions_available = actionsAvailable(ctx);
  out.guide = guideOf(ctx, out.jobs as View["jobs"]);
  return out as unknown as View;
}
