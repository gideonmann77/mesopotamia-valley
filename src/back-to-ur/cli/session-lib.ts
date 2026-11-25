// Reading a played session (docs/engine/README.md §21.6): merge the save (replayed from the seed under
// the current content to get each action's events and game time), the server log (real times;
// refusals with params and message, §21.4) and the client trace (§21.5) into one timeline, a summary
// header and a friction list. Pure apart from the inputs it is handed: the command (session.ts) reads
// the files.

import { dateOfDay, romanMonth, splitTime, writtenDay } from "../engine/calendar.ts";
import { ActionRejected, apply, newGame, setup as engineSetup, viewOf, type ContentIndex } from "../engine/index.ts";
import type { RawAction } from "../engine/types/actions.ts";
import type { GameEvent } from "../engine/types/events.ts";
import type { GameState } from "../engine/types/state.ts";
import type { SaveFile } from "../server/saves.ts";

/** §24.8 requests by kind from the events of a session (a hook's kind from the content). */
function requestsByKindOf(idx: ContentIndex, events: { type: string; data: Record<string, unknown> }[]): Summary["requests_by_kind"] {
  const out: Summary["requests_by_kind"] = {};
  const kindOf = (hook: unknown) => {
    const w = typeof hook === "string" ? idx.hooks.get(hook) : undefined;
    return w ? idx.townspeople.get(w.person)?.beats[w.beat].hook?.kind : undefined;
  };
  for (const e of events) {
    const k = kindOf(e.data.hook);
    if (!k) continue;
    const n = (out[k] ??= { heard: 0, taken: 0, done: 0, refused: 0, failed: 0, lapsed: 0 });
    if (e.type === "said" && typeof e.data.request === "string") n.heard++;
    else if (e.type === "hook_taken") n.taken++;
    else if (e.type === "hook_done") n.done++;
    else if (e.type === "hook_refused") n.refused++;
    else if (e.type === "hook_lapsed") e.data.reason === "failed" ? n.failed++ : n.lapsed++;
  }
  return out;
}

export interface LogRec {
  ts: string; event: string; game_id?: string; seq?: number; action_type?: string; status?: string | number;
  params?: Record<string, unknown>; message?: string; path?: string;
}
export interface TraceRec { k: string; t: number; at: number; gt: { day: number; watch: string } | null; [f: string]: unknown }

export interface Entry { at: number; gt: string; where: string; text: string; kind: string }
export interface Friction { kind: string; text: string; at: number; count: number }
export interface Summary {
  start: string; end: string; real_ms: number; game: { from: string; to: string; watches: number; moments: number };
  districts: string[]; places: string[]; people: string[];
  panels: { id: string; count: number; dwell_ms: number }[];
  accepted: { total: number; by_type: Record<string, number> };
  refused: { total: number; by_type: Record<string, number> };
  lessons: string[]; silver: { start: number; end: number }; needs: Record<string, number | null>;
  did: { traded: boolean; ate: boolean; slept: boolean; found_home: boolean; learned_sign: boolean; took_job: boolean };
  idle: number[];
  /** §24.8 the townspeople spoken with, and their requests heard, taken and done */
  townspeople: string[]; requests: { heard: number; taken: number; done: number; refused: number; failed: number; lapsed: number };
  /** §24.8 the same by kind, and the favours held at the end */
  requests_by_kind: Record<string, { heard: number; taken: number; done: number; refused: number; failed: number; lapsed: number }>;
  favours: string[];
  /** §21.6 requests heard per game day, the favours used, and the client's person trace counts */
  requests_by_day: Record<number, number>;
  favours_used: string[];
  person_trace: { spoken: number; self: number; seen: number; taken: number; refused: number; cards: number } | null;
}
export interface Session {
  game_id: string; name: string | null; trace: boolean; notes: string[]; summary: Summary; friction: Friction[]; entries: Entry[];
}

/** The engine's bare answers that say nothing (§17.4 talk); a session that shows one has hit a dead end. */
export const BARE_LINES = ["I have no work for you.", "I have heard nothing worth telling.", "I know nothing of that."];

const NOT_DOING = new Set(["leave", "approach", "ack_lesson", "enter"]);

function gtLabel(t: number): string {
  const { day, watch } = splitTime(t);
  const d = dateOfDay(day);
  return `[${watch} ${writtenDay(d.day)}/${romanMonth(d.month)}]`;
}
function gtLabelOf(gt: TraceRec["gt"]): string | null {
  if (!gt) return null;
  const d = dateOfDay(gt.day);
  return `[${gt.watch} ${writtenDay(d.day)}/${romanMonth(d.month)}]`;
}

export const clock = (ms: number) => new Date(ms).toISOString().slice(11, 19);
export function dur(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}
const secs = (ms: number) => `${Math.round(ms / 1000)}s`;

const WHERE_TEXT: Record<string, string> = { notice: "as a notice card", bubble: "as a speech bubble", door: "at the door" };
function whereShown(w: unknown): string {
  const s = String(w ?? "");
  if (s.startsWith("inline:")) return `inline in the ${s.slice(7)} panel`;
  return WHERE_TEXT[s] ?? s;
}

export function buildSession(idx: ContentIndex, save: SaveFile, log: LogRec[], trace: TraceRec[], opts: { since?: number } = {}): Session {
  const name = (id: string | null | undefined) => (id ? idx.places.get(id)?.name ?? idx.people.get(id)?.name ?? idx.districts.get(id)?.name ?? id : "");
  const notes: string[] = [];
  if (save.content_digest !== idx.set.digest || save.engine_version !== "1.0.0") {
    notes.push("the save was made with other content or another engine: the events below come from a replay under the current build and may differ from what the player saw");
  }
  const id = save.game_id;
  const mine = log.filter((l) => l.game_id === id);
  const created = Date.parse(save.created);
  const actionTs = new Map<number, number>();
  for (const l of mine) if (l.event === "action" && typeof l.seq === "number") actionTs.set(l.seq, Date.parse(l.ts));

  // ---- replay
  let state: GameState = newGame(idx, save.seed, save.name === undefined ? {} : { name: save.name }).state;
  if (save.setup) state = engineSetup.apply(idx, state, save.setup);
  const v0 = viewOf(idx, state);
  const t0 = state.t;
  type Step = { i: number; a: RawAction; at: number; before: GameState; after: GameState; events: GameEvent[]; refusedNow?: string };
  const steps: Step[] = [];
  let lastAt = created;
  save.actions.forEach((a, i) => {
    const at = actionTs.get(i + 1) ?? lastAt;
    lastAt = at;
    const before = state;
    try {
      const r = apply(idx, state, a);
      state = r.state;
      steps.push({ i, a, at, before, after: state, events: r.events });
    } catch (e) {
      if (!(e instanceof ActionRejected)) throw e;
      steps.push({ i, a, at, before, after: state, events: [], refusedNow: `${e.code}: ${e.message}` });
    }
  });
  if (steps.some((s) => s.refusedNow)) notes.push("some saved actions are refused when replayed under the current build (marked below); the replay skips them");
  const vEnd = viewOf(idx, state);
  const stateAt = (at: number) => {
    let s: GameState = steps.length ? steps[0].before : state;
    for (const st of steps) if (st.at <= at) s = st.after;
    return s;
  };

  // ---- refusals: the trace's (with what was shown) and the log's, one line per refusal
  type Refusal = { at: number; type: string; code: string; params?: Record<string, unknown>; message?: string; shown?: string; where?: string; seq?: number };
  const tRef: Refusal[] = trace.filter((r) => r.k === "reply" && r.ok === false).map((r) => ({ at: r.at, type: String(r.type), code: String(r.code), params: r.params as Record<string, unknown> | undefined, message: r.message as string | undefined, shown: r.shown as string | undefined, where: r.where as string | undefined }));
  const lRef: Refusal[] = mine.filter((l) => l.event === "rejected").map((l) => ({ at: Date.parse(l.ts), type: String(l.action_type), code: String(l.status), params: l.params, message: l.message, seq: l.seq }));
  const refusals: Refusal[] = [...tRef];
  for (const r of lRef) {
    const twin = tRef.find((x) => x.type === r.type && Math.abs(x.at - r.at) <= 3000);
    if (twin) {
      twin.params ??= r.params;
      twin.message ??= r.message;
      twin.seq = r.seq;
    } else refusals.push(r);
  }

  const paramsText = (p?: Record<string, unknown>) => p ? Object.entries(p).map(([k, v]) => `${k} ${typeof v === "string" ? name(v) || v : JSON.stringify(v)}`).join(", ") : "(params not logged)";

  // ---- timeline
  type Raw = { at: number; kind: string; text: string; gt?: string; pos?: { district?: string; place?: string | null; x?: number; y?: number }; place?: { district: string; place: string | null } };
  const raw: Raw[] = [];
  raw.push({ at: created, kind: "start", text: `game created (seed ${save.seed}${save.name ? `, ${save.name}` : ""})`, gt: gtLabel(t0) });
  for (const st of steps) {
    const evs = st.events.filter((e) => e.text && !["codex_unlocked"].includes(e.type)).map((e) => `${e.type}: ${e.text}`);
    const text = `${st.a.type}${Object.keys(st.a.params ?? {}).length ? ` ${paramsText(st.a.params as Record<string, unknown>)}` : ""}${st.refusedNow ? ` — refused when replayed now (${st.refusedNow})` : ""}${evs.length ? ` → ${evs.join(" | ")}` : ""}`;
    raw.push({ at: st.at, kind: "action", text, gt: gtLabel(st.before.t), place: { district: st.after.player.district, place: st.after.player.place } });
  }
  for (const r of refusals) {
    const s = stateAt(r.at);
    raw.push({ at: r.at, kind: "refused", gt: gtLabel(s.t), text: `${r.type} ${paramsText(r.params)} → refused (${r.code})${r.message ? `: "${r.message}"` : ""}${r.shown ? ` — shown "${r.shown}" (${whereShown(r.where)})` : ""}` });
  }
  for (const r of trace) {
    const gt = gtLabelOf(r.gt) ?? undefined;
    switch (r.k) {
      case "start": raw.push({ at: r.at, kind: "start", gt, text: `page ${r.mode === "resume" ? "resumed the game" : "started the game"} (window ${r.w}×${r.h}${r.reduced ? ", reduced motion" : ""}${r.text_size && r.text_size !== 100 ? `, text ${r.text_size}%` : ""}${r.touch ? ", touch" : ""})` }); break;
      case "pos": raw.push({ at: r.at, kind: "pos", gt, text: "", pos: { district: r.district as string, place: (r.place as string | null) ?? null, x: r.x as number, y: r.y as number } }); break;
      case "blocked": raw.push({ at: r.at, kind: "blocked", gt, text: `walked into something at (${r.x},${r.y})` }); break;
      case "prompt": if (r.label) raw.push({ at: r.at, kind: "prompt", gt, text: `prompt "${r.label}"` }); break;
      case "key": if (r.fn !== "walk") raw.push({ at: r.at, kind: "key", gt, text: `key ${r.fn}` }); break;
      case "click": raw.push({ at: r.at, kind: "click", gt, text: r.label ? `clicked "${r.label}"` : r.id || r.act ? `clicked [${r.id ?? r.act}]` : Array.isArray(r.tile) ? `clicked the ground at (${(r.tile as number[]).join(",")})` : "clicked an unlabelled control (a panel's close button)" }); break;
      case "panel": raw.push({ at: r.at, kind: "panel", gt, text: r.open ? `opened ${r.id}` : `closed ${r.id} after ${secs(Number(r.dwell_ms ?? 0))}` }); break;
      case "dialogue": raw.push({ at: r.at, kind: "dialogue", gt, text: `${name(r.person as string)} says "${r.text}"; choices: ${((r.choices as { label: string }[]) ?? []).map((c) => c.label).join(" | ")}` }); break;
      case "choice": raw.push({ at: r.at, kind: "choice", gt, text: `chose "${r.label}"` }); break;
      case "tablet": raw.push({ at: r.at, kind: "tablet", gt, text: `tablet ${r.what}${r.sign ? ` ${r.sign}` : ""}` }); break;
      case "codex": raw.push({ at: r.at, kind: "codex", gt, text: `codex entry ${r.entry}` }); break;
      case "door": raw.push({ at: r.at, kind: "door", gt, text: `at the door of ${name(r.place as string)}: "${r.text}"` }); break;
      case "lesson": case "card": raw.push({ at: r.at, kind: r.k, gt, text: `${r.k} ${r.id} ${r.shown ? "shown" : "dismissed"}` }); break;
      case "notice": raw.push({ at: r.at, kind: "notice", gt, text: `notice: "${r.text}"` }); break;
      case "idle": raw.push({ at: r.at, kind: "idle", gt, text: `idle ${secs(Number(r.ms))}` }); break;
      case "resize": raw.push({ at: r.at, kind: "resize", gt, text: `window ${r.w}×${r.h}` }); break;
      case "settings": raw.push({ at: r.at, kind: "settings", gt, text: `settings: reduced motion ${r.reduced ? "on" : "off"}, text ${r.text_size}%` }); break;
      case "input": raw.push({ at: r.at, kind: "input", gt, text: `typed ${r.length} characters in ${r.field}` }); break;
      case "error": raw.push({ at: r.at, kind: "error", gt, text: `client error: ${r.message}` }); break;
      default: break; // action and accepted replies are the save's lines
    }
  }
  raw.sort((a, b) => a.at - b.at);
  const first = raw.length ? raw[0].at : created;
  const cur: { district: string; place: string | null; x?: number; y?: number } = { district: (steps[0]?.before ?? state).player.district, place: (steps[0]?.before ?? state).player.place };
  let lastGt = gtLabel(t0);
  const entries: Entry[] = [];
  for (const r of raw) {
    if (r.pos) {
      const moved = r.pos.district !== cur.district;
      Object.assign(cur, r.pos);
      if (moved) entries.push({ at: r.at, gt: r.gt ?? lastGt, where: name(cur.district), kind: "district", text: `now in ${name(cur.district)}` });
      continue;
    }
    if (r.gt) lastGt = r.gt;
    const where = `${name(cur.place ?? cur.district)}${cur.x !== undefined ? ` (${cur.x},${cur.y})` : ""}`;
    entries.push({ at: r.at, gt: r.gt ?? lastGt, where, kind: r.kind, text: r.text });
    if (r.place) {
      if (r.place.district !== cur.district) cur.x = cur.y = undefined;
      cur.district = r.place.district;
      cur.place = r.place.place;
    }
  }

  // ---- summary
  const byType = (xs: string[]) => xs.reduce<Record<string, number>>((m, t) => ((m[t] = (m[t] ?? 0) + 1), m), {});
  const ok = steps.filter((s) => !s.refusedNow);
  const allEvents = ok.flatMap((s) => s.events);
  const panelsOpen = new Map<string, { count: number; dwell_ms: number }>();
  for (const r of trace) if (r.k === "panel") {
    const p = panelsOpen.get(String(r.id)) ?? { count: 0, dwell_ms: 0 };
    if (r.open) p.count++;
    else p.dwell_ms += Number(r.dwell_ms ?? 0);
    panelsOpen.set(String(r.id), p);
  }
  const times = entries.map((e) => e.at);
  const gaps = trace.some((r) => r.k === "idle")
    ? trace.filter((r) => r.k === "idle").map((r) => Number(r.ms))
    : times.slice(1).map((t, i) => t - times[i]).filter((g) => g > 10000);
  const home = state.player.home;
  const summary: Summary = {
    start: new Date(first).toISOString(), end: new Date(times.length ? times[times.length - 1] : first).toISOString(),
    real_ms: (times.length ? times[times.length - 1] : first) - first,
    game: { from: gtLabel(t0), to: gtLabel(state.t), watches: Math.floor((state.t - t0) / 6), moments: (state.t - t0) % 6 },
    districts: vEnd.player.visited_districts.map(name), places: vEnd.player.visited_places.map(name),
    people: [...new Set(ok.filter((s) => s.a.type === "talk").map((s) => name(String((s.a.params as { person?: string }).person))))],
    townspeople: [...new Set(ok.filter((s) => s.a.type === "talk" && idx.townspeople.has(String((s.a.params as { person?: string }).person))).map((s) => name(String((s.a.params as { person?: string }).person))))],
    requests: {
      heard: allEvents.filter((e) => e.type === "said" && typeof e.data.hook === "string" && typeof e.data.request === "string").length,
      taken: allEvents.filter((e) => e.type === "hook_taken").length,
      done: allEvents.filter((e) => e.type === "hook_done").length,
      refused: allEvents.filter((e) => e.type === "hook_refused").length,
      failed: allEvents.filter((e) => e.type === "hook_lapsed" && e.data.reason === "failed").length,
      lapsed: allEvents.filter((e) => e.type === "hook_lapsed" && e.data.reason !== "failed").length,
    },
    requests_by_kind: requestsByKindOf(idx, allEvents),
    favours: (vEnd.favours ?? []).map((f) => f.label),
    requests_by_day: allEvents.filter((e) => e.type === "said" && typeof e.data.hook === "string" && typeof e.data.request === "string")
      .reduce<Record<number, number>>((m, e) => ((m[e.t.day] = (m[e.t.day] ?? 0) + 1), m), {}),
    favours_used: allEvents.filter((e) => e.type === "favour_used").map((e) => `${name(String(e.data.person))} (${String(e.data.kind)})`),
    person_trace: trace.length ? (() => {
      const recs = trace.filter((r) => r.k === "person");
      const n = (w: string) => recs.filter((r) => r.what === w).length;
      return { spoken: new Set(recs.filter((r) => r.what === "approached" || r.what === "self").map((r) => r.person)).size, self: new Set(recs.filter((r) => r.what === "self").map((r) => r.person)).size,
        seen: n("request_seen"), taken: n("request_taken"), refused: n("request_refused"), cards: n("info_card") };
    })() : null,
    panels: [...panelsOpen].map(([pid, p]) => ({ id: pid, ...p })),
    accepted: { total: ok.length, by_type: byType(ok.map((s) => s.a.type)) },
    refused: { total: refusals.length, by_type: byType(refusals.map((r) => r.type)) },
    lessons: allEvents.filter((e) => e.type === "lesson").map((e) => String((e.data as { lesson?: string }).lesson ?? "")),
    silver: { start: v0.player.silver_grains, end: vEnd.player.silver_grains },
    needs: { ...vEnd.player.needs },
    did: {
      traded: ok.some((s) => s.a.type === "buy" || s.a.type === "sell"),
      // eating is any meal: the eat action, a meal bought and eaten, a supper at home
      ate: ok.some((s) => s.a.type === "eat" || s.events.some((e) => e.type === "ate")),
      slept: ok.some((s) => s.a.type === "sleep"),
      found_home: ok.some((s) => s.a.type === "enter" && (s.a.params as { place?: string }).place === home),
      learned_sign: allEvents.some((e) => e.type === "sign_learned"),
      took_job: allEvents.some((e) => e.type === "job_accepted" && !/Pay the toll/.test(e.text)),
    },
    idle: gaps.sort((a, b) => b - a).slice(0, 3),
  };

  // ---- friction
  const friction: Friction[] = [];
  const groups = new Map<string, Refusal[]>();
  for (const r of refusals) {
    const key = `${r.type}|${r.code}|${r.params ? JSON.stringify(r.params) : `seq:${r.seq}`}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  for (const g of groups.values()) if (g.length > 1) friction.push({ kind: "repeated_refusal", at: g[0].at, count: g.length, text: `repeated refusal: ${g[0].type} → ${g[0].code} ×${g.length}${g[0].message ? ` ("${g[0].message}")` : ""}` });
  const closed = refusals.filter((r) => r.code === "closed");
  const doors = trace.filter((r) => r.k === "door");
  // #48: only a `closed` rejection is a door tried; a notice the client showed without sending is counted below (more than twice)
  if (closed.length) friction.push({ kind: "doors_closed", at: closed[0].at, count: closed.length, text: `doors tried while closed: ${closed.length}` });
  const said = [
    ...ok.flatMap((s) => s.events.filter((e) => e.type === "said").map((e) => ({ at: s.at, text: e.text }))),
    ...trace.filter((r) => r.k === "reply" && r.ok).flatMap((r) => ((r.events as { type: string; text: string }[]) ?? []).filter((e) => e.type === "said").map((e) => ({ at: r.at, text: e.text }))),
  ];
  const seen = new Set<string>();
  for (const s of said) {
    if (!BARE_LINES.some((b) => s.text.endsWith(`"${b}"`)) || seen.has(`${s.at}|${s.text}`)) continue;
    seen.add(`${s.at}|${s.text}`);
    friction.push({ kind: "no_content_talk", at: s.at, count: 1, text: `talk with nothing in it: ${s.text}` });
  }
  const idle: string[] = [];
  ok.forEach((s, k) => {
    if (s.a.type !== "enter" || !s.events.some((e) => e.type === "entered")) return;
    const rest = ok.slice(k + 1);
    const end = rest.findIndex((x) => x.a.type === "leave" || x.a.type === "enter" || x.a.type === "travel");
    if (end < 0) return;
    // shown there: someone present, the line that says why nobody is (here.empty), or a word, a
    // lesson or an offer on entering (more than "You enter …")
    const va = viewOf(idx, s.after);
    const placeId = String((s.a.params as { place?: string }).place);
    const shown = s.events.some((e) => !["entered", "ambient", "scheduled"].includes(e.type)) || !!va.here.empty || va.district.people.some((p) => p.place === placeId && !p.at_door);
    if (!shown && rest.slice(0, end).every((x) => NOT_DOING.has(x.a.type))) idle.push(name(String((s.a.params as { place?: string }).place)));
  });
  if (idle.length) friction.push({ kind: "entered_left", at: created, count: idle.length, text: `entered and left with nothing shown or done: ${idle.join(", ")}` });
  for (const s of ok) {
    const onlyLesson = s.events.length > 0 && s.events.every((e) => e.type === "lesson" || e.type === "codex_unlocked") && ["enter", "travel"].includes(s.a.type);
    if (onlyLesson) friction.push({ kind: "refused_attempt", at: s.at, count: 1, text: `refused at the door with a lesson: ${s.a.type} ${paramsText(s.a.params as Record<string, unknown>)} → ${s.events.find((e) => e.type === "lesson")?.text ?? ""}` });
  }
  const opens = new Map<string, number>();
  const short = new Set<string>();
  for (const r of trace) if (r.k === "panel") {
    if (r.open) opens.set(String(r.id), r.at);
    else if (Number(r.dwell_ms ?? r.at - (opens.get(String(r.id)) ?? r.at)) < 3000) short.add(String(r.id));
  }
  if (short.size) friction.push({ kind: "short_panel", at: first, count: short.size, text: `panel opened and closed within 3 s: ${[...short].join(", ")}` });
  const doorBy = new Map<string, number>();
  for (const d of doors) doorBy.set(String(d.place), (doorBy.get(String(d.place)) ?? 0) + 1);
  for (const [p, n] of doorBy) if (n > 2) friction.push({ kind: "door_repeated", at: doors.find((d) => d.place === p)!.at, count: n, text: `door answered without an action ×${n}: ${name(p)}` });
  for (const r of trace) if (r.k === "error") friction.push({ kind: "client_error", at: r.at, count: 1, text: `client error: ${r.message}` });
  friction.sort((a, b) => a.at - b.at);

  const since = opts.since;
  return {
    game_id: id, name: save.name ?? null, trace: trace.length > 0, notes, summary, friction,
    entries: since === undefined ? entries : entries.filter((e) => e.at >= since),
  };
}

const yes = (b: boolean) => (b ? "yes" : "no");
const counts = (m: Record<string, number>) => Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k} ${v}`).join(", ");

export function formatSession(s: Session): string {
  const out: string[] = [];
  const m = s.summary;
  out.push(`session ${s.game_id}${s.name ? ` (${s.name})` : ""} — times are UTC`);
  if (!s.trace) out.push("no client trace for this game: positions, clicks, panels and messages shown are unknown; using the save and the log");
  for (const n of s.notes) out.push(`note: ${n}`);
  const row = (k: string, v: string) => out.push(`  ${k.length >= 18 ? `${k} ` : k.padEnd(18)}${v}`);
  out.push("", "summary");
  row("real duration", `${dur(m.real_ms)} (${m.start.slice(11, 19)}–${m.end.slice(11, 19)})`);
  row("game time", `${m.game.watches} watches ${m.game.moments} moments (${m.game.from} → ${m.game.to})`);
  row("districts", m.districts.join(", ") || "—");
  row("places", m.places.join(", ") || "—");
  row("people spoken to", m.people.join(", ") || "—");
  row("townspeople met", m.townspeople.join(", ") || "—");
  row("requests", `heard ${m.requests.heard}, taken ${m.requests.taken}, done ${m.requests.done}, refused ${m.requests.refused}, failed ${m.requests.failed}, lapsed ${m.requests.lapsed}`);
  row("requests by kind", Object.entries(m.requests_by_kind).map(([k, n]) => `${k}: heard ${n.heard}, taken ${n.taken}, done ${n.done}, refused ${n.refused}, failed ${n.failed}, lapsed ${n.lapsed}`).join("; ") || "—");
  row("requests heard by day", Object.entries(m.requests_by_day).map(([d, n]) => `${d}:${n}`).join(" ") || "—");
  row("favours held", m.favours.join(" ") || "—");
  row("favours used", m.favours_used.join(", ") || "—");
  const pt = m.person_trace;
  row("person trace", pt ? `spoken with ${pt.spoken} people, asked "And you?" of ${pt.self}, requests seen ${pt.seen}, taken ${pt.taken}, refused ${pt.refused}, info cards opened ${pt.cards}` : "unknown (no trace)");
  row("panels", m.panels.length ? m.panels.map((p) => `${p.id} ${p.count}× ${secs(p.dwell_ms)}`).join(", ") : s.trace ? "none" : "unknown (no trace)");
  row("actions accepted", `${m.accepted.total} (${counts(m.accepted.by_type)})`);
  row("actions refused", `${m.refused.total} (${counts(m.refused.by_type)})`);
  row("lessons", m.lessons.join(", ") || "—");
  row("silver", `${m.silver.start} → ${m.silver.end} grains`);
  row("needs at end", Object.entries(m.needs).filter(([, v]) => v !== null).map(([k, v]) => `${k} ${v}`).join(", ") + " (0 full, 3 worst)");
  for (const [k, v] of Object.entries(m.did)) row(k.replace("_", " "), yes(v));
  row("longest idle", m.idle.length ? m.idle.map(secs).join(", ") : "—");
  out.push("", `friction (${s.friction.length})`);
  for (const f of s.friction) out.push(`  ${clock(f.at)}  ${f.text}`);
  if (!s.friction.length) out.push("  none");
  out.push("", "timeline");
  const start = Date.parse(m.start);
  for (const e of s.entries) out.push(`${clock(e.at)} +${dur(e.at - start)}  ${e.gt} at ${e.where} ${e.text}`);
  return out.join("\n");
}
