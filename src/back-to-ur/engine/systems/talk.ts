// System: talk (docs/engine/README.md §17.4 "talk", §12.3, §16, §18.1): greet, news, work, ask_about,
// show_seal, show_pass. Meeting a person fires `first_meet:<person>`; news tells the player what is
// said of him (§12.3; a later rumour system adds its own lines through `newsHooks`); work offers
// commissions (jobs.ts registers through `workHooks`); ask_about unlocks codex entries and secrets
// discoverable by talk; show_seal adds the person's seal to those the player has seen; show_pass
// shows the king's tablet (`royal_pass_shown`).

import type { Ctx } from "../context.ts";
import { ActionRejected, emit } from "../context.ts";
import { fireTrigger, unlockCodex } from "../lessons.ts";
import { registerAction, registerWatchHook } from "../registry.ts";
import { advance } from "../time.ts";
import { bareName, isPresent, presentPeople, requirePresent, pron } from "./common.ts";
import { scheduledPlace } from "../schedule.ts";
import { MOMENTS_PER_WATCH, splitTime } from "../calendar.ts";
import { hearOwnDeed } from "./standing.ts";
import { afterTalk, knowsLeft, noteTalk, tellKnows, tellTie, townSpeak } from "./town.ts";

/** Roles that check the tablet of the king (client §7.1). */
const PASS_CHECKERS = new Set(["toll_inspector", "gatekeeper", "soldier"]);

import { newsHooks, workHooks } from "./talk_hooks.ts";
import { askFallback, eventReading, newsFallback, speakOfSubject, subjectsOf, voicedBio, workFallback } from "./talk_more.ts";
export { newsHooks, workHooks };
export type Topic = "greet" | "news" | "self" | "work" | "ask_about" | "show_seal" | "show_pass";

/** The player talks with a person for the first time (§16 first_meet). */
export function meet(ctx: Ctx, person: string): void {
  const s = ctx.state;
  // the household is known from the start (§17.2) but first spoken with like anyone else
  if (!s.player.met.includes(person)) {
    s.player.met.push(person);
    emit(ctx, "met", `You meet ${ctx.idx.people.get(person)?.name ?? person}.`, { person });
  }
  fireTrigger(ctx, `first_meet:${person}`);
}

/** §17.4.1 topics that take no time; the others are free for the first three put to one person in a watch. */
const FREE_TOPICS = new Set(["greet", "self", "show_seal", "show_pass"]);
const FREE_QUESTIONS = 3;
const watchStart = (t: number) => t - (t % MOMENTS_PER_WATCH);

/** How many of a person's free questions are left this watch (view `here.person.free`). */
export function freeQuestions(ctx: Ctx, person: string): number {
  const tc = ctx.state.player.talk_count;
  const used = tc && tc.watch_start === watchStart(ctx.state.t) ? tc.counts[person] ?? 0 : 0;
  return Math.max(0, FREE_QUESTIONS - used);
}

/** Count a question and say what it costs in moments. */
function talkCost(ctx: Ctx, person: string, topic: string): number {
  if (FREE_TOPICS.has(topic)) return 0;
  const s = ctx.state;
  const ws = watchStart(s.t);
  if (!s.player.talk_count || s.player.talk_count.watch_start !== ws) s.player.talk_count = { watch_start: ws, counts: {} };
  const n = s.player.talk_count.counts[person] ?? 0;
  s.player.talk_count.counts[person] = n + 1;
  return n < FREE_QUESTIONS ? 0 : 1;
}

/** Word left at his house is answered when he is spoken with, and used up (§5.4). */
function wordLeft(ctx: Ctx, person: string): void {
  const s = ctx.state;
  const word = (s.player.word_left ?? []).find((w) => w.person === person);
  if (!word) return;
  s.player.word_left = s.player.word_left!.filter((w) => w !== word);
  emit(ctx, "said", `${ctx.idx.people.get(person)!.name}: "My servant says you left word at my house. Here I am; what is it?"`, { person });
}

/** §17.4.1 `approach` greets: he is met, word left is answered, and his greeting is said, for no time. */
export function greetOnApproach(ctx: Ctx, person: string): void {
  const first = !ctx.state.lessons.fired.includes(`first_meet:${person}`);
  meet(ctx, person);
  wordLeft(ctx, person);
  // world people.md "Greeting, first meeting": said the first time, in place of the plain greeting
  const g = first ? ctx.idx.people.get(person)?.public.greeting_first : undefined;
  if (g) emit(ctx, "said", `${ctx.idx.people.get(person)!.name}: "${g}"`, { person });
  else speak(ctx, person, "greet");
}

registerAction("talk", {
  type: "talk",
  handler(ctx, { person, topic, subject }) {
    const s = ctx.state;
    const p = requirePresent(ctx, person);
    if (s.people[person].detained) throw new ActionRejected("not_here", `${p.name} is held and cannot speak with you`);
    s.player.with_person = person;
    meet(ctx, person);
    wordLeft(ctx, person);
    const cost = talkCost(ctx, person, topic);
    noteTalk(ctx, person);
    const from = ctx.events.length;
    speak(ctx, person, topic, subject);
    afterTalk(ctx, person, topic);
    // a question answered with his request takes no time: he stays to hear the answer
    const asks = ctx.events.slice(from).some((e) => e.type === "said" && (e.data as { person?: string; request?: unknown; hook?: unknown }).person === person && ((e.data as { request?: unknown }).request || (e.data as { hook?: unknown }).hook));
    if (cost && !asks) advance(ctx, cost);
  },
});

/** What a person says on a topic (§17.4 talk); presence and time are the action's. Never says nothing. */
export function speak(ctx: Ctx, person: string, topic: Topic, subject?: string): void {
  if (topic !== "self") return speakOn(ctx, person, topic, subject);
  // §17.4.1 "And you?" asked again: "As I said" and the first sentence, never the same words twice
  const from = ctx.events.length;
  speakOn(ctx, person, topic, subject);
  const mine = ctx.events.slice(from).filter((e) => e.type === "said" && (e.data as { person?: string }).person === person);
  if (!mine.length) return;
  const words = (t: string) => t.replace(/^[^:]+: "/, "").replace(/"$/, "");
  const answers = ((ctx.state.player.answers ??= {})[person] ??= {});
  const prev = answers["topic:self"];
  const now = words(mine[0].text);
  if (prev && prev === now) mine[0].text = `${ctx.idx.people.get(person)?.name ?? person}: "As I said: ${firstSentence(now)}"`;
  else answers["topic:self"] = now;
}

function speakOn(ctx: Ctx, person: string, topic: Topic, subject?: string): void {
    const s = ctx.state;
    const p = ctx.idx.people.get(person)!;
    const say = (text: string) => emit(ctx, "said", `${p.name}: "${text}"`, { person });
    // §24.3 a townsperson speaks from his storyline; what he does not answer falls to the rules for anyone
    const rest = () => {
      let said = hearOwnDeed(ctx, person);
      for (const h of newsHooks) said = h(ctx, person) || said;
      if (!said) newsFallback(ctx, person);
    };
    if ((topic === "greet" || topic === "news" || topic === "self" || topic === "work") && townSpeak(ctx, person, topic, subject, { reading: () => eventReading(ctx, person), rest })) return;
    switch (topic) {
      case "greet":
        // a man who checks the king's tablets asks for it until it has been shown (client §7 shot 4)
        if (PASS_CHECKERS.has(p.role) && !s.lessons.fired.includes("royal_pass_shown")) say("Peace be upon you. You came off the boat: by the word of the king, show me your tablet of the king.");
        else say("Peace be upon you.");
        break;
      case "self":
        // "And you?" (§24.3): a principal talks of himself, in his own voice (§17.4.1)
        say(voicedBio(ctx, person));
        break;
      case "news": {
        // #40: what the player saw lately is what people talk of first; then the news as before
        let said = eventReading(ctx, person);
        said = hearOwnDeed(ctx, person) || said;
        for (const h of newsHooks) said = h(ctx, person) || said;
        if (!said) newsFallback(ctx, person);
        break;
      }
      case "work": {
        let said = false;
        for (const h of workHooks) said = h(ctx, person) || said;
        if (!said) workFallback(ctx, person);
        break;
      }
      case "ask_about": {
        if (!subject) throw new ActionRejected("bad_params", "ask about what?");
        askAbout(ctx, person, subject);
        break;
      }
      case "show_seal": {
        // the player shows his own seal; the person reads it, and rolls his own in return if he has one
        const pl = s.player;
        emit(ctx, "said", `${p.name} reads your seal: "${pl.name}, son of ${pl.father}, ${pl.seal.formula}."`, { person });
        if (!p.seal) break;
        if (!s.player.seals_seen.includes(person)) s.player.seals_seen.push(person);
        emit(ctx, "said", `${p.name} rolls ${pron(ctx, person).his} seal on a lump of clay for you to see: "${p.seal.formula}".`, { person });
        break;
      }
      case "show_pass": {
        const pass = Object.values(s.tablets).find((t) => t.kind === "royal_pass" && t.holder === "player" && t.location === "held");
        if (!pass) throw new ActionRejected("unknown_target", "you carry no king's tablet");
        emit(ctx, "said", `You show ${p.name} the king's tablet.`, { person, tablet: pass.id });
        // §7.1 the inspector reads it aloud: whose man, what he brings, the date, the seal
        emit(ctx, "said", `${p.name}: "${passReading(ctx, pass)}"`, { person, tablet: pass.id });
        fireTrigger(ctx, "royal_pass_shown");
        break;
      }
    }
}

const MONTH_WORDS = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
/** The king's tablet read aloud by an official (engine §7.1): holder, father, cargo, date, seal. */
function passReading(ctx: Ctx, t: { slots: Record<string, unknown>; date: { yearname: string; month: number; day: number }; sealed_by?: unknown }): string {
  const s = ctx.state;
  const txt = (v: unknown) => (typeof v === "string" ? v : v && typeof v === "object" && "gloss" in v ? String((v as { gloss: string }).gloss) : "");
  const holder = t.slots.holder === "player" || !t.slots.holder ? s.player.name : ctx.idx.people.get(String(t.slots.holder))?.name ?? String(t.slots.holder);
  const father = txt(t.slots.father);
  const cargo = ctx.idx.goods.get(String(t.slots.cargo))?.name;
  const yn = ctx.idx.yearNames.get(t.date.yearname);
  const year = yn ? `year ${yn.year} of ${yn.king === "samsu_iluna" ? "Samsu-iluna" : yn.king}` : "";
  const seals = (t.sealed_by as { formula?: string }[] | undefined)?.map((x) => x.formula).filter(Boolean) ?? [];
  return `${holder}${father ? `, son of ${father}` : ""}, ${cargo ? `bringing ${bareName(cargo)}, ` : ""}may pass every quay and toll station. Day ${t.date.day} of the ${MONTH_WORDS[t.date.month] ?? t.date.month} month${year ? `, ${year}` : ""}. Sealed by the king's officer${seals.length ? `, ${seals[0]}` : ""}. Good: you are the king's man.`;
}

/** The first sentence of an answer, for "As I said" (§17.4.1). */
const firstSentence = (x: string) => (x.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? x).trim();

/** §17.4.1 ask about: what he can speak of, in his voice; asked again, "As I said"; else a pointer. */
function askAbout(ctx: Ctx, person: string, subject: string): void {
  const s = ctx.state;
  const p = ctx.idx.people.get(person)!;
  const say = (text: string) => emit(ctx, "said", `${p.name}: "${text}"`, { person });
  const known = subjectsOf(ctx, person).includes(subject);
  if (!known) return askFallback(ctx, person, subject);
  const secret = p.secrets.find((sec) => sec.discover.includes("talk") && !s.people[person].secrets_discovered.includes(sec.id) && (subject === person || subject === sec.id));
  const fresh = !!secret || (subject === person && knowsLeft(ctx, person));
  const prev = s.player.answers?.[person]?.[subject];
  if (prev && !fresh) return say(`As I said: ${firstSentence(prev)}`);
  const from = ctx.events.length;
  if (secret) {
    s.people[person].secrets_discovered.push(secret.id);
    say(secret.text);
    // §16 first_secret:<person>: what a confession sets going (Amat-Ninsun's pledge: the redeem errand)
    fireTrigger(ctx, `first_secret:${person}`);
  } else if (subject === person) {
    const tp = ctx.idx.townspeople.get(person);
    if (!(tp && tellKnows(ctx, tp))) {
      if (tp) townSpeak(ctx, person, "self");
      else say(voicedBio(ctx, person));
    }
  } else if (ctx.idx.townspeople.has(person) && tellTie(ctx, person, subject)) {
    // a tied person: the tie and what has befallen him
  } else if (speakOfSubject(ctx, person, subject)) {
    // a commission, another person, a place
  } else {
    const entry = ctx.idx.set.codex.find((e) => e.id === subject);
    if (entry?.ask) {
      say(entry.ask.heard);
      unlockCodex(ctx, entry.id);
    } else askFallback(ctx, person, subject);
  }
  const words = ctx.events.slice(from).filter((e) => e.type === "said" && (e.data as { person?: string }).person === person).map((e) => e.text.replace(/^[^:]+: "/, "").replace(/"$/, ""));
  if (words.length) ((s.player.answers ??= {})[person] ??= {})[subject] = words.join(" ");
}

/** §17.4: when the watch turns and the person the player is with has to be elsewhere, he takes his leave. */
registerWatchHook({
  name: "talk.leave",
  run(ctx) {
    const s = ctx.state;
    const person = s.player.with_person;
    if (!person || isPresent(ctx, person)) return;
    s.player.with_person = null;
    const p = ctx.idx.people.get(person);
    if (!p || !s.people[person]?.alive) return;
    const { day, watch } = splitTime(s.t);
    // a place he goes to (a townsperson's spot or "away" is not one: he is only on his way)
    const next = scheduledPlace(ctx.idx, person, day, watch);
    const to = next && ctx.idx.places.has(next) ? next : null;
    const pr = pron(ctx, person);
    const where = to ? ctx.idx.places.get(to)?.name : null;
    emit(ctx, "said", `${p.name} takes ${pr.his} leave: "It is ${watch} already; ${where ? `I must be at ${where}. Find me there.` : "I must be on my way. Another time."}"`, { person, left: true, to });
  },
});

/** §16 the way home from where the player is: the quarter, and the side of this map its road leaves by. */
export function wayHome(ctx: Ctx): string | null {
  const s = ctx.state;
  const home = ctx.idx.places.get(s.player.home ?? "");
  if (!home || s.player.place === home.id) return null;
  const quarter = (ctx.idx.districts.get(home.district)?.name ?? "").replace(/^The /, "the ");
  if (s.player.district === home.district) return `Your house is here in ${quarter}.`;
  // the first exit on the shortest way (breadth first over the district exits)
  const from = s.player.district;
  const prev = new Map<string, { via: string; exit: [number, number] | null }>([[from, { via: from, exit: null }]]);
  const queue = [from];
  while (queue.length) {
    const d = queue.shift()!;
    for (const e of ctx.idx.districts.get(d)?.exits ?? []) {
      if ((e.mode ?? "walk") !== "walk" || prev.has(e.to)) continue;
      prev.set(e.to, { via: d, exit: d === from ? e.at : prev.get(d)!.exit });
      queue.push(e.to);
    }
  }
  const at = prev.get(home.district)?.exit;
  if (!at) return `Your house is in ${quarter}.`;
  const [x, y] = at;
  const side = x <= 0 ? "west" : x >= 39 ? "east" : y <= 0 ? "north" : "south";
  return `Your house is in ${quarter}, ${side} of here.`;
}

const NIGHT_WORD = "Off the street, stranger. The watch takes men who walk at night; go home and bar your door.";

/** §5.1: the turn of the watch is said in the world; before the first evening, where to eat and sleep. */
const WATCH_LINES: Record<string, string> = {
  morning: "Morning: the sun is over the walls, and the shops and the House of the Quay open.",
  midday: "Midday: the heat drives people indoors, and men eat at the cook-shop.",
  afternoon: "Afternoon: the lanes fill again, and the Reed Boat opens.",
  evening: "Evening: lamps are lit and doors close. Be home before dark.",
  night: "Night: the streets belong to the watch and to thieves.",
};
registerWatchHook({
  name: "talk.watch_line",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play" || s.player.activity === "sleep" || s.combat) return;
    const { watch } = splitTime(s.t);
    const line = WATCH_LINES[watch];
    if (!line) return;
    let text = line;
    if (watch === "afternoon" && !s.lessons.fired.includes("first_night_home")) {
      const home = ctx.idx.places.get(s.player.home ?? "");
      const quarter = home ? ctx.idx.districts.get(home.district)?.name : undefined;
      const where = home ? `in your house${quarter ? ` in ${quarter.replace(/^The /, "the ")}` : ""}` : "under a roof";
      text += ` Eat before evening: the cook-shop and the Reed Boat sell bread. Tonight you can sleep ${where}, or on a mat at the Reed Boat for 2 grains.`;
    }
    // §16 "The way home at evening": abroad, the evening line ends with the way to his house
    if (watch === "evening") {
      const way = wayHome(ctx);
      if (way) text += ` ${way}`;
    }
    // §5.1 a watch's line is said once in one action, even when a faint passes the same boundary again
    if (ctx.events.some((e) => e.type === "ambient" && e.text === text)) return;
    emit(ctx, "ambient", text, { watch });
    // §16 at night in the street, someone there says it: go home (with the way)
    if (watch === "night" && !s.player.place && s.player.home) {
      const way = wayHome(ctx);
      const by = presentPeople(ctx)[0];
      const who = by ? ctx.idx.people.get(by)?.name ?? ctx.idx.townspeople.get(by)?.name : null;
      emit(ctx, "said", `${who ?? "A man of the watch"}: "${NIGHT_WORD}"${way ? ` ${way}` : ""}`, { person: by ?? null, night_word: true });
    }
  },
});
