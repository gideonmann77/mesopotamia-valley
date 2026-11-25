// System: the townspeople (docs/engine/README.md §24): what a townsperson says (greet, news, "And you?",
// work, ask about), what he tells of the people tied to him, his requests and their course
// (answer_hook, done through the existing systems, lapsed at dawn), and his death or departure
// marked in state at dawn. Where he is lives in schedule.ts (townWhere); his dates in engine/town.ts.

import { voiceKnows } from "../voice.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit } from "../context.ts";
import { registerAction, registerAfterAction, registerDawnHook, registerWatchHook } from "../registry.ts";
import { advance } from "../time.ts";
import { festivalRites, scheduledPlace, townWhere } from "../schedule.ts";
import { sessionHere } from "./law.ts";
import { beatSpan, changeCounts, currentBeat, dayOfContentDate, hookOutcome, ownChanges, townAway, townGone, townIll } from "../town.ts";
void ownChanges;
import type { Faction, Townsperson, TownChange, TownHook } from "../types/content.ts";
import type { TownHookState, TownMet, TownState } from "../types/state.ts";
import { goodWords, pron, requirePresent, today } from "./common.ts";
import { changeStanding, learnDeed, recordDeed } from "./deeds.ts";
import { firstOfferableJob, offerJob } from "./jobs.ts";
import { balance, BARLEY, moveSilver, personAcct } from "./ledger.ts";
import { addGoods, countGoods, freeLots, relocateLot, removeGoods } from "./inventory.ts";
import { rngFor } from "../context.ts";
import { chance } from "../odds.ts";
import { MOMENTS_PER_WATCH, splitTime, watchIndex } from "../calendar.ts";
import { standingBand } from "../money.ts";
import { passTime } from "./time.ts";
import { CARRIER_MILLI, paySilver } from "./movement.ts";
import { quote } from "./trade.ts";
import { tellRumour } from "./rumours.ts";
import { favourUsed, useFavour } from "../favours.ts";
import { nextId } from "../context.ts";
import type { ServiceKind } from "../types/content.ts";
export { currentBeat } from "../town.ts";
export { townWhere } from "../schedule.ts";

export const townState = (ctx: Ctx): TownState => (ctx.state.town ??= { hooks: {}, known: {}, told: {} });
/** his faction for standing, the ward when he has none (§24.5.1) */
const factionFor = (ctx: Ctx, person: string): Faction => {
  const f = ctx.idx.people.get(person)?.faction;
  return !f || f === "none" ? "ward" : (f as Faction);
};
const nameOf = (ctx: Ctx, id: string) => ctx.idx.people.get(id)?.name ?? "someone";

/** Silver in words ("a shekel", "2 shekels", "30 grains"). */
export function silverWords(grains: number): string {
  if (grains % 180 === 0) return grains === 180 ? "a shekel of silver" : `${grains / 180} shekels of silver`;
  if (grains === 90) return "half a shekel of silver";
  return `${grains} grains of silver`;
}

// ---------- the current beat and what is known of it ----------

/** The townsperson's current beat on today's date, or null (before his first). */
function beatNow(ctx: Ctx, p: Townsperson): { i: number; beat: Townsperson["beats"][number] } | null {
  const i = currentBeat(ctx.idx, p, today(ctx.state));
  return i < 0 ? null : { i, beat: p.beats[i] };
}

/** A line of the beat, the other way when its request went that way (world: "A" (or) "B"). */
function line(ctx: Ctx, b: Townsperson["beats"][number], k: "greet" | "news" | "self"): string {
  const alt = b.says.alt;
  if (alt?.[k] && hookOutcome(ctx.idx, ctx.state, alt.hook, today(ctx.state)) === "taken") return alt[k]!;
  return b.says[k];
}

/** After any talk in a beat, its situation is known (§24.3). */
export function noteKnown(ctx: Ctx, person: string): void {
  const p = ctx.idx.townspeople.get(person);
  if (!p) return;
  const now = beatNow(ctx, p);
  if (now) townState(ctx).known[person] = now.i;
}

/** The situation the view shows: the current beat's, once known (§24.6). */
export function knownSituation(ctx: Ctx, person: string): string | null {
  const p = ctx.idx.townspeople.get(person);
  if (!p) return null;
  const now = beatNow(ctx, p);
  return now && ctx.state.town?.known[person] === now.i ? now.beat.situation : null;
}

// ---------- what others have come to (mentions, §24.3) ----------

const MENTIONABLE = new Set<TownChange["kind"]>(["death", "flight", "away", "marriage", "illness", "birth"]);

/** A change of `other` in effect today that may be spoken of, and its key. */
function mentionables(ctx: Ctx, other: string): { key: string; c: TownChange }[] {
  const q = ctx.idx.townspeople.get(other);
  const d = today(ctx.state);
  const out: { key: string; c: TownChange }[] = [];
  if (q) {
    q.beats.forEach((b, i) => b.changes.forEach((c, k) => {
      if (c.person !== other || !MENTIONABLE.has(c.kind)) return;
      const from = dayOfContentDate(ctx.idx, c.date);
      if (from === null || from > d || !changeCounts(ctx.idx, ctx.state, c, d)) return;
      if ((c.kind === "away" || c.kind === "illness") && d > (c.until ? dayOfContentDate(ctx.idx, c.until) ?? from : beatSpan(ctx.idx, q, i)[1])) return;
      out.push({ key: `${other}#${i}.${k}`, c });
    }));
    if (!out.some((m) => m.c.kind === "death" || m.c.kind === "flight")) {
      const gone = townGone(ctx.idx, ctx.state, q, d);
      if (gone) out.push({ key: `${other}#end`, c: { kind: gone === "dead" ? "death" : "flight", date: q.at_end.date ?? q.beats[0].from, person: other, text: "" } });
    }
  } else {
    const n = ctx.state.people[other];
    if (n && !n.alive) out.push({ key: `${other}#dead`, c: { kind: "death", date: { yearname: "yearname.si10", month: 8, day: 1 }, person: other, text: "" } });
    else if (n?.fled) out.push({ key: `${other}#fled`, c: { kind: "flight", date: { yearname: "yearname.si10", month: 8, day: 1 }, person: other, text: "" } });
  }
  return out;
}

function mentionLine(ctx: Ctx, c: TownChange): string {
  const who = nameOf(ctx, c.person);
  const pr = pron(ctx, c.person);
  switch (c.kind) {
    case "death": return `Have you heard? ${who} has gone to ${pr.his} fate. The family has buried ${pr.him}.`;
    case "flight": return `${who} has gone${c.to ? ` to ${c.to.replace(/^the /, "the ")}` : " from the city"}; the house is shut.`;
    case "away": return `${who} is away from the city; ${pr.he} will be back, they say.`;
    case "marriage": return c.with ? `${who} is married to ${nameOf(ctx, c.with)} now.` : `${who} is married now.`;
    case "illness": return `${who} is sick and keeps to the house.`;
    case "birth": return `${who} has a child.`;
    default: return `${who} has news of ${pr.his} own; ask ${pr.him}.`;
  }
}

/** The next change of a tied person, then of a neighbour, not yet told by this person; true when told. */
function tellMention(ctx: Ctx, p: Townsperson): boolean {
  const told = (townState(ctx).told[p.id] ??= { news_beat: -1, knows: 0, mentions: [] });
  const tied = p.ties.filter((t): t is { relation: string; person: string } => "person" in t).map((t) => t.person);
  const neighbours = [...ctx.idx.townspeople.values()].filter((q) => q.id !== p.id && q.district === p.district).map((q) => q.id);
  for (const other of [...tied, ...neighbours.filter((n) => !tied.includes(n))]) {
    for (const m of mentionables(ctx, other)) {
      if (told.mentions.includes(m.key)) continue;
      told.mentions.push(m.key);
      emit(ctx, "said", `${p.name}: "${mentionLine(ctx, m.c)}"`, { person: p.id, about: other });
      toldFate(ctx, other, m.c.kind);
      return true;
    }
  }
  // §24.5.5 after the changes: a request of a tied person done or failed, spoken of once
  const hooks = ctx.state.town?.hooks ?? {};
  for (const other of tied) {
    const q = ctx.idx.townspeople.get(other);
    if (!q) continue;
    for (const b of q.beats) {
      const hs = b.hook ? hooks[b.hook.id] : undefined;
      if (!hs || (hs.status !== "done" && hs.status !== "failed")) continue;
      const key = `${b.hook!.id}#${hs.status}`;
      if (told.mentions.includes(key)) continue;
      told.mentions.push(key);
      const text = hs.status === "done" ? `They say you did what was asked for ${q.name}.` : `They say ${q.name} asked something of you, and it came to nothing.`;
      emit(ctx, "said", `${p.name}: "${text}"`, { person: p.id, about: other });
      return true;
    }
  }
  return false;
}

/** His next `knows` item, in his own voice (§17.4.1, world "Knows, spoken"); true when told. */
export function tellKnows(ctx: Ctx, p: Townsperson): boolean {
  const told = (townState(ctx).told[p.id] ??= { news_beat: -1, knows: 0, mentions: [] });
  const k = p.knows[told.knows];
  if (!k) return false;
  told.knows++;
  emit(ctx, "said", `${p.name}: "${voiceKnows(k.text, p.name, p.sex)}"`, { person: p.id });
  return true;
}

/** Whether he has a `knows` item not yet told. */
export function knowsLeft(ctx: Ctx, person: string): boolean {
  const p = ctx.idx.townspeople.get(person);
  if (!p) return false;
  return (ctx.state.town?.told[person]?.knows ?? 0) < p.knows.length;
}

const KIN = new Set(["father", "mother", "son", "daughter", "brother", "sister", "wife", "husband", "uncle", "aunt", "cousin", "nephew", "niece", "grandson", "granddaughter", "grandfather", "grandmother", "grandchild", "widow", "master", "mistress", "servant", "slave", "neighbour", "friend", "partner", "apprentice", "teacher", "pupil", "son-in-law", "daughter-in-law", "brother-in-law", "sister-in-law", "father-in-law", "mother-in-law", "stepson", "stepdaughter", "stepmother", "stepfather", "half-brother", "half-sister", "nurse", "lord", "employer", "creditor", "debtor", "landlord", "tenant", "patron", "comrade", "colleague", "guarantor", "client", "kinsman", "kinswoman", "foster-son", "foster-daughter", "adopted son", "adoptive father", "adoptive mother", "child", "children", "sons", "daughters", "brothers", "sisters"]);
/** A tie that reads as a kin word or a plain relation ("sister", "elder brother", "neighbour"). */
const kinWord = (rel: string) => /^[a-z-]+( [a-z-]+)?$/.test(rel) && (KIN.has(rel) || KIN.has(rel.split(" ").pop()!));

/** §24.3 asked of a person tied to him: the tie, then what has befallen that person; false when not tied. */
export function tellTie(ctx: Ctx, person: string, subject: string): boolean {
  const p = ctx.idx.townspeople.get(person);
  const tie = p?.ties.find((t) => "person" in t && t.person === subject) as { relation: string; person: string } | undefined;
  if (!p || !tie) return false;
  const m = mentionables(ctx, subject)[0];
  const rel = tie.relation.replace(/^(my|his|her) /, "");
  const kin = kinWord(rel);
  const knows = p.knows.find((k) => k.text.includes(nameOf(ctx, subject)));
  const { day, watch } = splitTime(ctx.state.t);
  const at = scheduledPlace(ctx.idx, subject, day, watch);
  const atName = at ? ctx.idx.places.get(at)?.name ?? ctx.idx.spots.get(at)?.what.split(/[;:,]/)[0].replace(/^./, (c) => c.toLowerCase()) : null;
  const where = atName ? `You will find ${pron(ctx, subject).him} at ${atName} at this hour.` : "";
  const more = m ? mentionLine(ctx, m.c) : knows ? voiceKnows(knows.text, p.name, p.sex) : where;
  emit(ctx, "said", `${p.name}: "${`${nameOf(ctx, subject)}? ${kin ? `My ${rel}.` : `I know ${pron(ctx, subject).him} well.`} ${more}`.replace(/\s+/g, " ").trim()}"`, { person, about: subject } as never);
  if (m) toldFate(ctx, subject, m.c.kind);
  return true;
}

/** The tie of `subject` to him in a few words for a topic's label ("his daughter"), or null. */
export function tieWords(ctx: Ctx, person: string, subject: string): string | null {
  const p = ctx.idx.townspeople.get(person);
  const tie = p?.ties.find((t) => "person" in t && t.person === subject) as { relation: string } | undefined;
  if (!p || !tie) return null;
  const rel = tie.relation.replace(/^(my|his|her) /, "");
  if (!kinWord(rel)) return null;
  return `${p.sex === "f" ? "her" : "his"} ${rel}`;
}

// ---------- talk (§24.3): called by talk.ts for a townsperson ----------

/** greet / news / self of a townsperson; false when the topic is not his to answer here. */
export function townSpeak(ctx: Ctx, person: string, topic: "greet" | "news" | "self" | "work" | "ask_about", subject?: string, more?: { reading: () => boolean; rest: () => void }): boolean {
  const p = ctx.idx.townspeople.get(person);
  if (!p) return false;
  const now = beatNow(ctx, p);
  const say = (text: string, data: Record<string, unknown> = {}) => emit(ctx, "said", `${p.name}: "${text}"`, { person, ...data } as never);
  noteKnown(ctx, person);
  switch (topic) {
    case "greet":
      say(now ? line(ctx, now.beat, "greet") : "Peace be upon you.");
      return true;
    case "self":
      say(now ? line(ctx, now.beat, "self") : p.public.bio);
      // §24.5.6 "And you?": his own line, then his request
      tryRaise(ctx, p);
      return true;
    case "news": {
      if (more?.reading()) return true;
      const told = (townState(ctx).told[person] ??= { news_beat: -1, knows: 0, mentions: [] });
      if (now && told.news_beat !== now.i) {
        told.news_beat = now.i;
        say(line(ctx, now.beat, "news"));
        return true;
      }
      if (tellMention(ctx, p) || tellKnows(ctx, p)) return true;
      more?.rest();
      return true;
    }
    case "work":
      return askHook(ctx, p);
    case "ask_about":
      if (subject === person) {
        if (tellKnows(ctx, p)) return true;
        emit(ctx, "said", `${p.name} talks of ${pron(ctx, person).him}self: ${p.public.bio}`, { person });
        return true;
      }
      if (subject && p.ties.some((t) => "person" in t && t.person === subject)) {
        const tie = p.ties.find((t) => "person" in t && t.person === subject)!;
        const m = mentionables(ctx, subject)[0];
        // a kin word reads as "My sister."; a longer tie as "I know him well."
        const rel = tie.relation.replace(/^(my|his|her) /, "");
        const kin = /^[a-z-]+( [a-z-]+)?$/.test(rel) && !/ (of|to|from|with|for|by|at)$|^(of|to|from|with|for|by|at) /.test(rel);
        say(`${nameOf(ctx, subject)}? ${kin ? `My ${rel}.` : `I know ${pron(ctx, subject).him} well.`} ${m ? mentionLine(ctx, m.c) : ""}`.replace(/\s+/g, " ").trim(), { about: subject });
        if (m) toldFate(ctx, subject, m.c.kind);
        return true;
      }
      return false;
  }
}

/** §24.3 ask_about subjects of a townsperson: himself, then the people tied to him (met first, at most four). */
export function townSubjects(ctx: Ctx, person: string): string[] {
  const p = ctx.idx.townspeople.get(person);
  if (!p) return [];
  const tied = p.ties.filter((t): t is { relation: string; person: string } => "person" in t).map((t) => t.person).filter((x) => ctx.idx.people.has(x));
  const met = ctx.state.player.met;
  return [person, ...[...tied.filter((t) => met.includes(t)), ...tied.filter((t) => !met.includes(t))].slice(0, 4)];
}

// ---------- requests (§24.5) ----------

/** The request of the current beat he can still make: not answered, not plain talk. */
export function openHook(ctx: Ctx, person: string): TownHook | null {
  const p = ctx.idx.townspeople.get(person);
  if (!p) return null;
  const now = beatNow(ctx, p);
  const h = now?.beat.hook;
  if (!h || h.kind === "talk") return null;
  const st = ctx.state.town?.hooks[h.id];
  if (st && st.status !== "asked") return null;
  if (h.kind === "job" && h.job && !ctx.idx.jobs.has(h.job)) return null;
  return h;
}

/** The request he has made and the player has not answered (view here.person.hook). */
export function askedHook(ctx: Ctx, person: string): TownHook | null {
  const h = openHook(ctx, person);
  return h && ctx.state.town?.hooks[h.id]?.status === "asked" ? h : null;
}

const ASKS_OF = /^(give|tell|hire|help|walk|ask|bring|take|show|pay|lend|send|find|meet|join|teach|carry|have|let|leave|see|thank|warn|wake|fetch|keep|hide|follow|feed|for|with|to|from|by|beside|behind|after|about)$/i;

/** §24.5.3 a request's label as the man it names says it: "Tell him what you know" → "Will you tell me what you know?" */
export function voiced(label: string, sex: "m" | "f"): string {
  const words = label.trim().replace(/[.?!]+$/, "").split(/(\s+)/);
  const out = words.map((w, i) => {
    const bare = w.replace(/[:,;]$/, ""), tail = w.slice(bare.length);
    const prev = words.slice(0, i).reverse().find((x) => x.trim()) ?? "";
    if (sex === "m" && /^him$/i.test(bare)) return `me${tail}`;
    if (sex === "m" && /^his$/i.test(bare)) return `my${tail}`;
    if (sex === "f" && /^her$/i.test(bare)) return `${ASKS_OF.test(prev.replace(/[:,;]$/, "")) || /^[:,;]?$/.test(tail) && !words.slice(i + 1).some((x) => x.trim()) ? "me" : "my"}${tail}`;
    return w;
  }).join("");
  return `Will you ${out.charAt(0).toLowerCase()}${out.slice(1)}?`;
}

function requestWords(ctx: Ctx, p: Townsperson, h: TownHook): string {
  const target = h.target && h.target !== p.id ? nameOf(ctx, h.target) : null;
  switch (h.kind) {
    case "loan": return `Could you lend ${target ?? "me"} ${silverWords(h.grains ?? 180)}? It would be paid back, before a scribe and witnesses.`;
    case "trade": {
      const g = ctx.idx.goods.get(h.good ?? "");
      // one of a thing takes its article ("a string of carnelian beads"); a pair-word stands alone ("sandals")
      const one = (w: string) => (/^(\S+s|\S+ of .*s)$/.test(w) && !/^\S+ of /.test(w) ? w : /^\S+ of /.test(w) || !/s$/.test(w) ? `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}` : w);
      const what = g ? ((h.qty ?? 1) === 1 && (g.unit ?? "count") === "count" ? one(goodWords(g, 1)) : goodWords(g, h.qty ?? 1)) : "it";
      const price = h.grains ?? quote(ctx, h.good!, ctx.state.player.district, h.direction === "sells" ? "buy" : "sell", 0, h.qty ?? 1);
      return h.direction === "buys" ? `I would buy ${what} from you, for ${silverWords(price)}.` : `I can let you have ${what} for ${silverWords(price)}.`;
    }
    case "errand": return `Will you carry word for me to ${target ?? "someone"}? I would not forget it.`;
    case "find": return `Will you find ${target ?? "someone"} for me and say that I asked for ${target ? pron(ctx, h.target!).him : "him"}? I would not forget it.`;
    case "witness": return h.read ? "Will you stand witness for me, and read the tablet aloud so all can hear it?" : "Will you stand witness for me? It wants a man who will say what he saw.";
    case "quarrel": return `Will you speak for me before the ${h.venue === "judges" ? "judges" : "elders"} when they sit?`;
    case "report": return "There is something the people who should know have not heard. Will you tell them, or keep it to yourself?";
    case "redeem": return target ? `Will you pay ${silverWords(h.grains ?? 0)} to ${target}, to set it free?` : `Will you pay me ${silverWords(h.grains ?? 0)}, to set it free?`;
    case "rite": return h.remedy ? `Will you see to ${(ctx.idx.remedies.get(h.remedy)?.name ?? "the offering").replace(/^(A|An|The) /, (m) => m.toLowerCase()).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())} for me?` : `Will you come to ${ctx.idx.rites.get(h.rite ?? "")?.name ?? "the rite"} when it is held?`;
    case "cite": {
      // §24.5.3 what he wants to hear of, named: a rumour's own words, or a codex entry's title
      const k = (h.knows ?? [])[0];
      const rum = k ? ctx.idx.set.rumours.find((r) => r.id === k) : undefined;
      const low = (t: string) => t.replace(/^(The|A|An|There|It|Every|Some|No|All|They|He|She|His|Her|Our|Their)\b/, (m) => m.toLowerCase());
      if (rum) return `They say ${low(rum.text).replace(/[.!]$/, "")}. Is it so? Will you tell me what you have heard?`;
      const cx = k ? ctx.idx.set.codex.find((c) => c.id === k) : undefined;
      // a title's first word is lower-cased when the entry itself writes it so ("Lost tablets" → "lost tablets"; "Babylon" stays)
      const first = cx?.title.split(/\s/)[0] ?? "";
      const title = cx && new RegExp(`\\b${first.toLowerCase().replace(/s$/, "")}s?\\b`).test(cx.body) ? `${first.toLowerCase()}${cx.title.slice(first.length)}` : cx?.title;
      if (cx) return `Do you know anything of ${title}? Will you tell me what you know?`;
      return h.label ? voiced(h.label, p.sex === "f" ? "f" : "m") : "Will you tell me what you know?";
    }
    case "give": case "bring": case "deliver": case "read": case "hire": case "persuade":
    case "shelter": case "vouch": case "escort": case "work":
      // the request in the world's words: its label, as he would put it (in his own voice)
      return h.label ? voiced(h.label, p.sex === "f" ? "f" : "m") : "Will you do something for me?";
    default: return "";
  }
}

/** What a hook state keeps through its changes: when and how it was asked (§24.6). */
const keep = (hs: TownHookState | undefined): Pick<TownHookState, "asked_day" | "words"> =>
  hs ? { ...(hs.asked_day !== undefined ? { asked_day: hs.asked_day } : {}), ...(hs.words !== undefined ? { words: hs.words } : {}) } : {};

const BAND_MIN = { known: 20, trusted: 50 } as const;
void standingBand;

/** Has the player done a request of this person (§24.5.6 Owed, Introduced)? */
function didFor(ctx: Ctx, person: string): boolean {
  for (const [id, hs] of Object.entries(ctx.state.town?.hooks ?? {})) if (hs.status === "done" && ctx.idx.hooks.get(id)?.person === person) return true;
  return false;
}

/** §24.5.6 trust: one of Known, Standing, Owed, Introduced holds for a hook with `needs`. */
export function trusted(ctx: Ctx, p: Townsperson, h: TownHook): boolean {
  const n = h.needs;
  if (!n) return true;
  const day = today(ctx.state);
  const met = ctx.state.town?.people?.[p.id];
  if (n.days && met && met.first_day <= day - n.days) return true;
  if (ctx.state.player.standing[factionFor(ctx, p.id)] >= BAND_MIN[n.band ?? "known"]) return true;
  if (didFor(ctx, p.id) || (ctx.state.town?.favours ?? []).some((f) => f.person === p.id)) return true;
  const tied = new Set<string>(n.by ?? []);
  for (const t of p.ties) if ("person" in t) tied.add(t.person);
  for (const q of ctx.idx.townspeople.values()) if (q.ties.some((t) => "person" in t && t.person === p.id)) tied.add(q.id);
  return [...tied].some((x) => didFor(ctx, x));
}

/** §24.5.6 three requests taken and not closed (job hooks, kept by the jobs rules, do not count). */
function promisesFull(ctx: Ctx): boolean {
  let n = 0;
  for (const [id, hs] of Object.entries(ctx.state.town?.hooks ?? {})) {
    if (hs.status !== "taken") continue;
    const w = ctx.idx.hooks.get(id);
    if (w && ctx.idx.townspeople.get(w.person)?.beats[w.beat].hook?.kind !== "job") n++;
  }
  return n >= 3;
}

/** The request is made: the said event with `hook` and `request`, and the state remembers his words. */
function raise(ctx: Ctx, p: Townsperson, h: TownHook): void {
  const st = townState(ctx);
  const words = requestWords(ctx, p, h);
  const prev = st.hooks[h.id];
  st.hooks[h.id] = { status: "asked", day: today(ctx.state), asked_day: prev?.asked_day ?? today(ctx.state), words };
  const data: Record<string, string | number> = { person: p.id, hook: h.id, request: h.kind === "loan" ? "lend" : h.kind };
  if (h.kind === "loan") { data.request_grains = h.grains ?? 180; if (h.target) data.request_person = h.target; }
  emit(ctx, "said", `${p.name}: "${words}"`, data as never);
}

/** §24.5.6 requests a stranger may make at once: offers, alms, reading a tablet, a word */
const NO_TRUST = new Set(["trade", "hire", "give", "read", "talk", "errand", "find", "bring"]);

/** §24.5.6 a request raised without being asked about work: on "And you?", after the third talk, or on approach (raise first). Silent when held back. */
function tryRaise(ctx: Ctx, p: Townsperson, onApproach = false): boolean {
  const h = openHook(ctx, p.id);
  if (!h || h.kind === "job" || ctx.state.town?.hooks[h.id]) return false;
  if (onApproach && h.raise !== "first") return false;
  if (!trusted(ctx, p, h) || promisesFull(ctx)) return false;
  // §24.5.6 (B14) a stranger, in the first talk, asks only what needs no trust
  if ((townState(ctx).people?.[p.id]?.talks ?? 0) <= 1 && !NO_TRUST.has(h.kind)) return false;
  raise(ctx, p, h);
  return true;
}

/** §24.6 a talk with him: people_met's first day, count and last place (called by talk before he speaks). */
export function noteTalk(ctx: Ctx, person: string): void {
  const st = townState(ctx);
  const ppl = (st.people ??= {});
  const { day, watch } = splitTime(ctx.state.t);
  const last = { day, watch, district: ctx.state.player.district, place: ctx.state.player.place };
  const m: TownMet = ppl[person] ??= { first_day: day, talks: 0, last, said: null, fate: null, spoke_of: [] };
  m.talks++;
  m.last = last;
}

/** §24.5.6 after his reply to the third and later talk, a request not yet raised follows. */
export function afterTalk(ctx: Ctx, person: string, topic: string): void {
  const p = ctx.idx.townspeople.get(person);
  if (!p || topic === "work" || topic === "self") return;
  if ((ctx.state.town?.people?.[person]?.talks ?? 0) >= 3) tryRaise(ctx, p);
}

/** §24.5.6 going up to him: people_met's last, and a seller's or beggar's request (raise first). */
export function townApproach(ctx: Ctx, person: string): void {
  const m = ctx.state.town?.people?.[person];
  if (m) { const { day, watch } = splitTime(ctx.state.t); m.last = { day, watch, district: ctx.state.player.district, place: ctx.state.player.place }; }
  const p = ctx.idx.townspeople.get(person);
  if (p) tryRaise(ctx, p, true);
}

/** §24.6 fate: told of his death or departure. */
function toldFate(ctx: Ctx, person: string, kind: TownChange["kind"]): void {
  const m = ctx.state.town?.people?.[person];
  if (m && (kind === "death" || kind === "flight")) m.fate = kind === "death" ? "dead" : "departed";
}

/** §24.5: asked for work, a townsperson with a request makes it; else false (the usual hooks follow). */
function askHook(ctx: Ctx, p: Townsperson): boolean {
  const h = openHook(ctx, p.id);
  if (!h) return callFavour(ctx, p);
  const st = townState(ctx);
  if (h.kind !== "job" && st.hooks[h.id]?.status !== "asked") {
    if (!trusted(ctx, p, h)) return callFavour(ctx, p);
    if (promisesFull(ctx)) {
      emit(ctx, "said", `${p.name}: "I would ask something of you, but you have promises enough to keep. Come back when you are free of them."`, { person: p.id });
      return true;
    }
  }
  if (h.kind === "job") {
    const job = ctx.idx.jobs.get(h.job!)!;
    const offered = Object.values(ctx.state.jobs).some((j) => j.job === job.id);
    st.hooks[h.id] = { status: "taken", day: today(ctx.state) };
    emit(ctx, "said", `${p.name}: "There is work in this for someone. ${job.giver === p.id ? "Hear me out." : `${nameOf(ctx, job.giver)} wants a man for it.`}"`, { person: p.id, hook: h.id, request: "job" });
    if (!offered) offerJob(ctx, job);
    return true;
  }
  raise(ctx, p, h);
  return true;
}

/** A taken loan request wants the player's loan to this person (credit.ts consent, §24.5). */
export function wantsLoan(ctx: Ctx, borrower: string): boolean {
  const st = ctx.state.town;
  if (!st) return false;
  for (const [id, h] of Object.entries(st.hooks)) {
    if (h.status !== "asked" && h.status !== "taken") continue;
    const where = ctx.idx.hooks.get(id);
    const hook = where ? ctx.idx.townspeople.get(where.person)!.beats[where.beat].hook : null;
    if (hook?.kind === "loan" && (hook.target ?? where!.person) === borrower) return true;
  }
  return false;
}

function hookOf(ctx: Ctx, id: string): { p: Townsperson; h: TownHook } {
  const where = ctx.idx.hooks.get(id);
  if (!where) throw new ActionRejected("unknown_target", "no such request");
  const p = ctx.idx.townspeople.get(where.person)!;
  return { p, h: p.beats[where.beat].hook! };
}

function done(ctx: Ctx, id: string, p: Townsperson, text: string): void {
  const st = townState(ctx);
  const h = ctx.idx.hooks.get(id) ? hookOf(ctx, id).h : null;
  const hs: TownHookState = { ...(st.hooks[id] ?? { day: today(ctx.state) }), status: "done", day: today(ctx.state) };
  delete hs.reason;
  delete hs.held;
  // §24.5.3 a reward is owed, paid when he is next spoken with; errand and find pay 6 grains unless written otherwise
  const grains = h?.reward_grains ?? ((h?.kind === "errand" || h?.kind === "find") && !h.favour && !h.reward_goods ? 6 : 0);
  if (grains > 0) hs.owed = grains;
  if (h?.reward_goods) hs.owed_goods = { ...h.reward_goods };
  st.hooks[id] = hs;
  const data: Record<string, string> = { hook: id, person: p.id };
  if (h?.favour) {
    const fid = `favour:${id}`;
    (st.favours ??= []).push({ id: fid, person: p.id, kind: h.favour, hook: id, day: today(ctx.state), ...(h.favour_goods ? { goods: { ...h.favour_goods } } : {}) });
    data.favour = fid;
  }
  emit(ctx, "hook_done", text, data as never);
}

/** §24.5.1 a request that came to nothing by the player's attempt (persuasion, a kept thing found). */
function failed(ctx: Ctx, id: string, p: Townsperson, text: string): void {
  const st = townState(ctx);
  st.hooks[id] = { ...keep(st.hooks[id]), status: "failed", day: today(ctx.state), reason: "failed" };
  emit(ctx, "hook_lapsed", text, { hook: id, person: p.id, reason: "failed" });
}

/** §24.5.1 cite: a rumour heard, a codex entry unlocked, a lesson fired. */
function knowsAny(ctx: Ctx, ids: string[] | undefined): boolean {
  const s = ctx.state;
  return (ids ?? []).some((k) => {
    if (k.startsWith("rumour.") || k.startsWith("report.")) return s.rumours_heard.some((r) => r.id === k);
    if (k.startsWith("codex.")) return s.codex.unlocked.includes(k);
    if (k.startsWith("lesson.")) { const l = ctx.idx.set.lessons.find((x) => x.id === k); return !!l && s.lessons.fired.includes(l.trigger); }
    return false;
  });
}

/** §24.5.4 the player is at a place: inside it, or in the street of its district; a spot: in its district's street. */
function atPlace(ctx: Ctx, place: string): boolean {
  const pl = ctx.state.player;
  const sp = ctx.idx.spots.get(place);
  if (sp) return pl.district === sp.district && pl.place === null;
  const x = ctx.idx.places.get(place);
  if (!x) return false;
  return pl.place === place || (pl.place === null && pl.district === x.district);
}

/** §24.5.1 persuade: the draw on town/persuade/<hook>. */
function persuaded(ctx: Ctx, hookId: string, h: TownHook, target: string): boolean {
  const f = factionFor(ctx, target);
  const bp = Math.max(1000, Math.min(9000, 4000 + 50 * ctx.state.player.standing[f] + (knowsAny(ctx, h.knows) ? 2000 : 0)));
  return chance(ctx, rngFor(ctx, `town/persuade/${hookId}`), "town.persuade", bp);
}

/** deliver: is the thing still in the player's hands? */
function stillHeld(ctx: Ctx, held: TownHookState["held"]): boolean {
  if (!held) return true;
  if (held.good) return countGoods(ctx.state, held.good, ["carried"]) >= (held.qty ?? 1);
  if (held.grains) return ctx.state.player.silver_grains >= held.grains;
  return true;
}

/** deliver: the thing goes to the target (barley, silver to his account) or the world. */
function handOver(ctx: Ctx, held: TownHookState["held"], to: string | null): void {
  if (!held) return;
  if (held.good && held.qty) removeGoods(ctx, held.good, held.qty, ["carried"], held.good === BARLEY && to ? personAcct(to) : "world");
  else if (held.grains) moveSilver(ctx, "player", to ? personAcct(to) : "world:wages", held.grains);
}

/** §24.5.2 talk `work` with no open request: a favour he owes is called in. */
function callFavour(ctx: Ctx, p: Townsperson): boolean {
  const owed = (ctx.state.town?.favours ?? []).find((f) => f.person === p.id && ["warning", "job", "door", "goods"].includes(f.kind));
  if (!owed) return false;
  const say = (text: string) => emit(ctx, "said", `${p.name}: "${text}"`, { person: p.id, favour: owed.id } as never);
  const use = () => {
    ctx.state.town!.favours = ctx.state.town!.favours!.filter((f) => f !== owed);
    favourUsed(ctx, owed, `${p.name} keeps ${pron(ctx, p.id).his} word to you.`);
  };
  switch (owed.kind) {
    case "warning": {
      // (B9) the lead-in only with what it leads into, said first
      const from = ctx.events.length;
      if (tellRumour(ctx, p.id) || tellKnows(ctx, p)) {
        say("You did right by me, so here is something for you.");
        ctx.events.splice(from, 0, ctx.events.pop()!);
        use();
        return true;
      }
      emit(ctx, "said", `${p.name}: "You did right by me, but I have heard nothing worth your ears yet. Ask me again."`, { person: p.id });
      return true;
    }
    case "job": {
      const job = firstOfferableJob(ctx);
      if (!job) { emit(ctx, "said", `${p.name}: "There is no work about just now. I will remember you."`, { person: p.id }); return true; }
      say(`${ctx.idx.people.get(job.giver)?.name ?? "Someone"} wants a man for some work. I will tell him you are the one.`);
      offerJob(ctx, job);
      use();
      return true;
    }
    case "door":
      say(`I have spoken for you to my people. They will think better of you.`);
      changeStanding(ctx, factionFor(ctx, p.id), 2);
      use();
      return true;
    case "goods": {
      if (owed.goods) addGoods(ctx, owed.goods.good, owed.goods.qty, "carried", "world");
      say("Here. I said I would not forget it.");
      use();
      return true;
    }
  }
  return false;
}

/** §24.5 the player's answer to a request he has made: take it or refuse it (cost 1). */
registerAction("town", {
  type: "answer_hook",
  handler(ctx, { hook, choice }) {
    const { p, h } = hookOf(ctx, hook);
    const st = townState(ctx);
    const day = today(ctx.state);
    if (choice === "drop") {
      // §24.5 let it go: anywhere, no time; closes as at its window's end
      const hs = st.hooks[hook];
      if (hs?.status !== "taken") throw new ActionRejected("already_decided", `you have not taken that on, or it is settled`);
      if (h.kind === "deliver" && hs.held) giveBack(ctx, p, hs.held);
      if (h.kind === "shelter" && h.good) {
        const n = Math.min(h.qty ?? 1, countGoods(ctx.state, h.good, ["house"]));
        if (n > 0) removeGoods(ctx, h.good, n, ["house"], h.good === BARLEY ? personAcct(p.id) : "world");
      }
      st.hooks[hook] = { ...keep(hs), status: "lapsed", day, reason: "dropped" };
      emit(ctx, "hook_lapsed", `You let it go: what ${p.name} asked of you will not be done.`, { hook, person: p.id, reason: "dropped" });
      return;
    }
    requirePresent(ctx, p.id);
    if (st.hooks[hook]?.status !== "asked") throw new ActionRejected("already_decided", `${p.name} has not asked that of you, or it is settled`);
    if (choice === "refuse") {
      st.hooks[hook] = { ...keep(st.hooks[hook]), status: "refused", day };
      emit(ctx, "hook_refused", `${p.name}: "As you like."`, { hook, person: p.id });
      advance(ctx, 1);
      return;
    }
    const faction = p.faction === "none" ? null : (p.faction as Faction);
    switch (h.kind) {
      case "trade": {
        // no price written: the honest market price in the player's district at haggle 0, read now (§24.5.1)
        const g = h.good!, qty = h.qty ?? 1;
        const grains = h.grains ?? quote(ctx, g, ctx.state.player.district, h.direction === "sells" ? "buy" : "sell", 0, qty);
        if (h.direction === "sells") {
          if (ctx.state.player.silver_grains < grains) throw new ActionRejected("not_enough_silver", `you need ${silverWords(grains)}`);
          moveSilver(ctx, "player", personAcct(p.id), grains);
          addGoods(ctx, g, qty, "carried", p.id);
        } else {
          if (countGoods(ctx.state, g, ["carried"]) < qty) throw new ActionRejected("not_enough_goods", "you do not carry it");
          if (balance(ctx.state, "silver", personAcct(p.id)) < grains) throw new ActionRejected("refused", `${p.name} cannot pay for it now`);
          removeGoods(ctx, g, qty, ["carried"], p.id);
          moveSilver(ctx, personAcct(p.id), "player", grains);
        }
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `You and ${p.name} strike the bargain.`, { hook, person: p.id });
        done(ctx, hook, p, `${p.name} is satisfied with the bargain.`);
        break;
      }
      case "witness": {
        if (h.read && !ctx.state.literacy.tiers_reached.includes(2)) throw new ActionRejected("cannot_read", "you cannot read it well enough yet");
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `You stand witness for ${p.name}.`, { hook, person: p.id });
        if (faction) changeStanding(ctx, faction, 1);
        done(ctx, hook, p, `${p.name} thanks you before the others.`);
        break;
      }
      case "report": {
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `You take what ${p.name} told you to those who should hear it.`, { hook, person: p.id });
        if (h.faction) changeStanding(ctx, h.faction, 1);
        if (faction && faction !== h.faction) changeStanding(ctx, faction, -1);
        done(ctx, hook, p, "It is told where it should be.");
        break;
      }
      case "redeem": {
        const grains = h.grains ?? 0;
        if (ctx.state.player.silver_grains < grains) throw new ActionRejected("not_enough_silver", `you need ${silverWords(grains)}`);
        moveSilver(ctx, "player", personAcct(h.target ?? p.id), grains);
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `You pay ${silverWords(grains)} to ${nameOf(ctx, h.target ?? p.id)}.`, { hook, person: p.id });
        done(ctx, hook, p, `${p.name}: "It is free. I will not forget it."`);
        break;
      }
      case "give": {
        const to = h.target ?? p.id;
        if (h.grains) {
          if (ctx.state.player.silver_grains < h.grains) throw new ActionRejected("not_enough_silver", `you need ${silverWords(h.grains)}`);
          moveSilver(ctx, "player", personAcct(to), h.grains);
        } else {
          const qty = h.qty ?? 1;
          if (countGoods(ctx.state, h.good!, ["carried"]) < qty) throw new ActionRejected("not_enough_goods", "you do not carry it");
          removeGoods(ctx, h.good!, qty, ["carried"], h.good === BARLEY ? personAcct(to) : "world");
        }
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", h.target && h.target !== p.id ? `You give it to ${nameOf(ctx, h.target)} for ${p.name}.` : `You give it to ${p.name}.`, { hook, person: p.id });
        if (h.as === "alms") changeStanding(ctx, "temple", 1);
        if (h.as === "bribe") { const deed = recordDeed(ctx, { kind: "bribe", deltas: {}, victim: null }); learnDeed(ctx, deed.id, p.id); }
        done(ctx, hook, p, `${p.name}: "I will not forget it."`);
        break;
      }
      case "read": {
        const tiers = ctx.state.literacy.tiers_reached;
        if (h.mode === "write") {
          if (!tiers.includes(5)) {
            const svc = ctx.idx.services.get(h.service ?? "service.scribe_letter");
            paySilver(ctx, svc?.price_grains ?? 6, "world:wages");
          }
        } else if (!tiers.includes(h.tier ?? 2)) throw new ActionRejected("cannot_read", "you cannot read it well enough yet");
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", h.mode === "write" ? (tiers.includes(5) ? `You write it for ${p.name}.` : `You have a scribe write it for ${p.name}.`) : `You read it aloud to ${p.name}.`, { hook, person: p.id });
        done(ctx, hook, p, `${p.name} is glad of it.`);
        break;
      }
      case "hire": {
        const svc = h.service ? ctx.idx.services.get(h.service) : undefined;
        const units = h.units ?? 1;
        const grains = h.grains ?? (svc?.price_grains ?? 0) * units;
        paySilver(ctx, grains, h.by === "him" || (!h.service && h.grains) ? personAcct(p.id) : "world:wages");
        if (svc && h.for !== "him") {
          if (CARRIER_MILLI[svc.kind as ServiceKind] !== undefined) {
            ctx.state.player.hires.push({ id: nextId(ctx.state, "hire"), kind: svc.kind as ServiceKind, service: svc.id, days_left: units, capacity_milli: CARRIER_MILLI[svc.kind as ServiceKind] ?? 0 });
          } else if (svc.id.startsWith("service.rent_") || svc.id === "service.storage") {
            const home = ctx.idx.places.has(p.home) ? p.home : null;
            if (home) ctx.state.player.rentals.push({ place: home, what: svc.id === "service.storage" ? "storage" : "room", until_day: day + 4 });
          }
        }
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `You pay ${silverWords(grains)}.`, { hook, person: p.id });
        done(ctx, hook, p, `${p.name} is satisfied.`);
        break;
      }
      case "work": {
        const watches = h.watches ?? 1;
        const w = watchIndex(splitTime(ctx.state.t).watch);
        if (w + watches > 5) throw new ActionRejected("closed", "that work is done by day");
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `You work for ${p.name}.`, { hook, person: p.id });
        ctx.state.player.activity = "work";
        passTime(ctx, watches * MOMENTS_PER_WATCH, `You work ${watches === 1 ? "a watch" : `${watches} watches`} for ${p.name}.`);
        ctx.state.player.activity = null;
        if (h.grains) {
          const pay = Math.min(h.grains, Math.max(0, balance(ctx.state, "silver", personAcct(p.id))));
          if (pay > 0) { moveSilver(ctx, personAcct(p.id), "player", pay); emit(ctx, "payment", `${p.name} pays you ${silverWords(pay)}.`, { person: p.id, grains: pay }); }
        }
        done(ctx, hook, p, `${p.name}: "That was well done."`);
        break;
      }
      case "deliver": {
        const held: NonNullable<TownHookState["held"]> = {};
        if (h.good) {
          const qty = h.qty ?? 1;
          if (h.good === BARLEY) {
            const n = Math.min(qty, Math.max(0, balance(ctx.state, "barley", personAcct(p.id))));
            if (n > 0) addGoods(ctx, BARLEY, n, "carried", personAcct(p.id));
            held.good = BARLEY; held.qty = n;
          } else {
            addGoods(ctx, h.good, qty, "carried", "world");
            held.good = h.good; held.qty = qty;
          }
        } else if (h.grains) {
          const n = Math.min(h.grains, Math.max(0, balance(ctx.state, "silver", personAcct(p.id))));
          if (n > 0) moveSilver(ctx, personAcct(p.id), "player", n);
          held.grains = n;
        }
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day, held };
        emit(ctx, "hook_taken", `${p.name} puts it in your hands.`, { hook, person: p.id });
        break;
      }
      case "bring": {
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `${p.name}: "Good. I will remember it."`, { hook, person: p.id });
        if (!h.place && countGoods(ctx.state, h.good!, ["carried"]) >= (h.qty ?? 1)) {
          removeGoods(ctx, h.good!, h.qty ?? 1, ["carried"], h.good === BARLEY ? personAcct(p.id) : "world");
          done(ctx, hook, p, `You hand it to ${p.name}.`);
        }
        break;
      }
      case "persuade": {
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `${p.name}: "Then try."`, { hook, person: p.id });
        if (!h.target || h.target === p.id) {
          if (persuaded(ctx, hook, h, p.id)) done(ctx, hook, p, `${p.name} is won over.`);
          else failed(ctx, hook, p, `${p.name} will not be moved.`);
        }
        break;
      }
      case "cite": {
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `${p.name}: "Tell me, then."`, { hook, person: p.id });
        if (knowsAny(ctx, h.knows)) done(ctx, hook, p, `You tell ${p.name} what you know.`);
        break;
      }
      case "shelter": {
        if (h.good) {
          const qty = h.qty ?? 1;
          if (countGoods(ctx.state, h.good, ["carried"]) < qty) throw new ActionRejected("not_enough_goods", "you do not carry it");
          let left = qty;
          for (const lot of freeLots(ctx.state, h.good, ["carried"])) { if (left <= 0) break; const n = Math.min(left, lot.qty); relocateLot(ctx, lot, n, "house"); left -= n; }
        }
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", h.good ? "You put it away in your house." : `${p.name}: "No one must know."`, { hook, person: p.id });
        break;
      }
      case "escort": {
        if (h.grains) paySilver(ctx, h.grains, personAcct(p.id));
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `${p.name}: "Lead on."`, { hook, person: p.id });
        break;
      }
      default: {
        // loan, errand, find, quarrel, rite, vouch: taken now, done through the other systems in its window
        st.hooks[hook] = { ...keep(st.hooks[hook]), status: "taken", day };
        emit(ctx, "hook_taken", `${p.name}: "Good. I will remember it."`, { hook, person: p.id });
      }
    }
    advance(ctx, 1);
  },
});

/** Taken requests done by the player's own actions (§24.5): a loan made, a person spoken with, a rite, a job accepted. */
registerAfterAction({
  name: "town.requests",
  run(ctx, type, params) {
    const st = ctx.state.town;
    if (!st) return;
    const day = today(ctx.state);
    for (const [id, hs] of Object.entries(st.hooks)) {
      const { p, h } = hookOf(ctx, id);
      // a goods reward owed is given when the giver is next spoken with (from the world's stock)
      if (hs.status === "done" && hs.owed_goods && type === "talk" && params.person === p.id) {
        addGoods(ctx, hs.owed_goods.good, hs.owed_goods.qty, "carried", "world");
        emit(ctx, "said", `${p.name} gives you what was promised.`, { person: p.id, good: hs.owed_goods.good });
        delete hs.owed_goods;
      }
      // a reward owed is paid when the giver is next spoken with
      if (hs.status === "done" && hs.owed && (type === "talk" || type === "approach") && params.person === p.id) {
        const have = balance(ctx.state, "silver", personAcct(p.id));
        const pay = Math.min(hs.owed, Math.max(0, have));
        if (pay > 0) {
          moveSilver(ctx, personAcct(p.id), "player", pay);
          emit(ctx, "payment", `${p.name} gives you ${silverWords(pay)} for your trouble.`, { person: p.id, grains: pay });
        } else if (p.faction !== "none") changeStanding(ctx, p.faction as Faction, 1);
        delete hs.owed;
        continue;
      }
      if (hs.status !== "taken") continue;
      const window = beatSpan(ctx.idx, p, ctx.idx.hooks.get(id)!.beat)[1];
      if (day > window) continue;
      if (h.kind === "loan" && type === "lend" && params.person === (h.target ?? p.id) && Number(params.amount) >= (h.grains ?? 1)) done(ctx, id, p, `${p.name}'s request is met.`);
      else if ((h.kind === "errand" || h.kind === "find") && (type === "talk" || type === "approach") && params.person === h.target) {
        done(ctx, id, p, `You give ${nameOf(ctx, h.target!)} the word from ${p.name}.`);
      } else if (h.kind === "rite" && type === "rite" && ((h.remedy && params.remedy === h.remedy) || (h.rite && festivalRites(ctx.idx, day).includes(h.rite)))) {
        done(ctx, id, p, `${p.name} sees you at the rite.`);
      } else if (h.kind === "bring" && countGoods(ctx.state, h.good!, ["carried"]) >= (h.qty ?? 1)
        && (h.place ? atPlace(ctx, h.place) : type === "talk" && params.person === p.id)) {
        removeGoods(ctx, h.good!, h.qty ?? 1, ["carried"], h.good === BARLEY && !h.place ? personAcct(p.id) : "world");
        done(ctx, id, p, h.place ? `You bring it where ${p.name} asked.` : `You hand it to ${p.name}.`);
      } else if (h.kind === "deliver" && (h.target ? type === "talk" && params.person === h.target : atPlace(ctx, h.place!))) {
        if (!stillHeld(ctx, hs.held)) continue;
        handOver(ctx, hs.held, h.target ?? null);
        done(ctx, id, p, h.target ? `You give ${nameOf(ctx, h.target)} what ${p.name} sent.` : `You bring it where ${p.name} asked.`);
      } else if (h.kind === "escort" && atPlace(ctx, h.place!)) {
        done(ctx, id, p, `You and ${p.name} are there.`);
      } else if (h.kind === "persuade" && h.target && type === "talk" && params.person === h.target) {
        if (persuaded(ctx, id, h, h.target)) done(ctx, id, p, `${nameOf(ctx, h.target)} is won over.`);
        else failed(ctx, id, p, `${nameOf(ctx, h.target)} will not be moved.`);
      } else if (h.kind === "cite" && type === "talk" && params.person === p.id && knowsAny(ctx, h.knows)) {
        done(ctx, id, p, `You tell ${p.name} what you know.`);
      } else if (h.kind === "vouch" && h.target && type === "talk" && params.person === h.target) {
        done(ctx, id, p, `You speak for ${p.name} to ${nameOf(ctx, h.target)}.`);
        changeStanding(ctx, factionFor(ctx, p.id), 1);
      } else if (h.kind === "job" && type === "accept_job") {
        const inst = ctx.state.jobs[String(params.job)];
        if (inst?.job === h.job) done(ctx, id, p, `${p.name} hears that you took the work.`);
      }
    }
  },
});

/** §24.5 quarrel: done when the player is where its venue sits, in session, in the window. */
registerWatchHook({
  name: "town.quarrels",
  run(ctx) {
    const st = ctx.state.town;
    if (!st) return;
    const venue = sessionHere(ctx);
    if (!venue) return;
    const day = today(ctx.state);
    for (const [id, hs] of Object.entries(st.hooks)) {
      if (hs.status !== "taken") continue;
      const { p, h } = hookOf(ctx, id);
      if (h.kind === "quarrel" && (h.venue ?? "elders") === venue && day <= beatSpan(ctx.idx, p, ctx.idx.hooks.get(id)!.beat)[1]) {
        done(ctx, id, p, `You speak for ${p.name} before the ${venue}.`);
        changeStanding(ctx, "ward", 1);
      }
      else if (h.kind === "vouch" && !h.target && (h.venue ?? "elders") === venue && day <= beatSpan(ctx.idx, p, ctx.idx.hooks.get(id)!.beat)[1]) {
        done(ctx, id, p, `You speak for ${p.name} before the ${venue}.`);
        changeStanding(ctx, factionFor(ctx, p.id), 1);
      }
    }
  },
});

// ---------- dawn: the gone are marked, the lapsed requests closed (§24.2, §24.5) ----------

registerDawnHook("spread", {
  name: "town.dawn",
  run(ctx) {
    const s = ctx.state;
    const day = today(s);
    for (const p of ctx.idx.townspeople.values()) {
      const n = s.people[p.id];
      if (!n || !n.alive || n.fled) continue;
      const gone = townGone(ctx.idx, s, p, day);
      if (gone === "dead") n.alive = false;
      else if (gone === "fled") n.fled = true;
    }
    const st = s.town;
    if (!st) return;
    for (const [id, hs] of Object.entries(st.hooks)) {
      if (hs.status !== "taken" && hs.status !== "asked") continue;
      const { p, h } = hookOf(ctx, id);
      const end = beatSpan(ctx.idx, p, ctx.idx.hooks.get(id)!.beat)[1];
      if (h.kind === "shelter" && hs.status === "taken") { shelterDawn(ctx, id, p, h, hs, day, end); continue; }
      if (day <= end) continue;
      if (hs.status === "taken") {
        if (h.kind === "deliver" && hs.held) giveBack(ctx, p, hs.held);
        emit(ctx, "hook_lapsed", `What ${p.name} asked of you is past doing now.`, { hook: id, person: p.id, reason: "lapsed" });
      }
      st.hooks[id] = hs.status === "asked" ? { ...keep(hs), status: "lapsed", day, unanswered: true, reason: "lapsed" } : { ...keep(hs), status: "lapsed", day, reason: "lapsed" };
    }
  },
});

/** §24.5.1 a lapsed delivery: what the player still carries of it goes back; if less, −1 with his faction. */
function giveBack(ctx: Ctx, p: Townsperson, held: NonNullable<TownHookState["held"]>): void {
  let whole = true;
  if (held.good && held.qty) {
    const n = Math.min(held.qty, countGoods(ctx.state, held.good, ["carried"]));
    if (n > 0) removeGoods(ctx, held.good, n, ["carried"], held.good === BARLEY ? personAcct(p.id) : "world");
    whole = n >= held.qty;
  } else if (held.grains) {
    const n = Math.min(held.grains, ctx.state.player.silver_grains);
    if (n > 0) moveSilver(ctx, "player", personAcct(p.id), n);
    whole = n >= held.grains;
  }
  if (!whole) changeStanding(ctx, factionFor(ctx, p.id), -1);
}

/** §24.5.1 shelter at a dawn: found on its draw (failed), kept goods gone (failed), or done after the window. */
function shelterDawn(ctx: Ctx, id: string, p: Townsperson, h: TownHook, hs: TownHookState, day: number, end: number): void {
  const inHouse = () => !h.good || countGoods(ctx.state, h.good, ["house"]) >= (h.qty ?? 1);
  if (day > end) {
    if (!inHouse()) { failed(ctx, id, p, `What you kept for ${p.name} is gone.`); changeStanding(ctx, factionFor(ctx, p.id), -1); return; }
    if (h.good) removeGoods(ctx, h.good, h.qty ?? 1, ["house"], h.good === BARLEY ? personAcct(p.id) : "world");
    done(ctx, id, p, h.good ? `${p.name} takes back what you kept.` : `${p.name}'s time of hiding is over, and nobody found out.`);
    return;
  }
  if (day <= hs.day) return;
  if (!inHouse()) { failed(ctx, id, p, `What you kept for ${p.name} is gone.`); changeStanding(ctx, factionFor(ctx, p.id), -1); return; }
  if (chance(ctx, rngFor(ctx, `town/shelter/${id}/${day}`), "town.shelter", h.risk ?? 0)) {
    failed(ctx, id, p, h.target ? `${nameOf(ctx, h.target)} is found in your house.` : `What you kept for ${p.name} is found in your house.`);
    changeStanding(ctx, "ward", -2);
    if (h.law === "law.lh_16") changeStanding(ctx, "garrison", -1);
  }
}

/** For tests and the CLI: is the townsperson in the city at all today (not gone, not away, his beats begun)? */
export function inCity(ctx: Ctx, person: string): boolean {
  const p = ctx.idx.townspeople.get(person);
  if (!p) return false;
  const d = today(ctx.state);
  return !townGone(ctx.idx, ctx.state, p, d) && currentBeat(ctx.idx, p, d) >= 0 && !townAway(ctx.idx, ctx.state, p, d) && !townIll(ctx.idx, ctx.state, p, d);
}
export { ownChanges, townWhere as whereTown };
