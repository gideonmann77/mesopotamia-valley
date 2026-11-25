// Talk always says something (docs/engine/README.md §17.4): what a person says when the topic's own
// rules and hooks produce no speech. News: his reading of a heard rumour (#40), the day's festival,
// the season, himself — in turn per person. Work: someone else with work now and where he is, or why
// there is none. Ask about: a pointer in character. Public data only (schedules, bios, readings).

import { splitTime } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { emit } from "../context.ts";
import { scheduledPlace, festivalRites } from "../schedule.ts";
import { bareName, monthNow, pron, today } from "./common.ts";
export { noteEventSeen } from "./common.ts";
import { hasWorkToOffer } from "./jobs.ts";
import { knowsLeft, tieWords } from "./town.ts";
import { firstPerson, restOfClause, voiceKnows } from "../voice.ts";

const PIOUS_ROLES = new Set(["priest", "temple_official", "diviner", "widow"]);
const ROLE_WORDS: Record<string, string> = { toll_inspector: "toll inspector", ward_overseer: "ward overseer", temple_official: "temple official", tavern_keeper: "tavern keeper" };
const roleWord = (r: string) => ROLE_WORDS[r] ?? r.replace(/_/g, " ");
/** B15 one role word per person: his title when it is a short noun ("cook-shop keeper"), else his role (client townsfolk `shortTitle`). */
export function roleWordOf(p: { title?: string; role: string }): string {
  const t = (p.title ?? "").trim().replace(/^(the|a|an) /i, "");
  const short = t && !/^(who|whose|of|perhaps|back|from|with|at|in)\b/i.test(t) && !/\p{Lu}/u.test(t) && t.split(/\s+/).length <= 3;
  return short ? t : roleWord(p.role);
}

export function voicesPious(ctx: Ctx, person: string): boolean {
  const p = ctx.idx.people.get(person)!;
  return PIOUS_ROLES.has(p.role) || p.traits.piety >= 60;
}

/** A place's name, or a spot's words ("the net yard by the steps"), never an id. */
const placeName = (ctx: Ctx, id: string) => ctx.idx.places.get(id)?.name ?? (ctx.idx.spots.get(id)?.what.split(/[;:,]/)[0].replace(/^./, (c) => c.toLowerCase()) ?? "his own house");

/** Where a person can be found now, in words ("at The Fish Steps"), or null when away. */
function whereNow(ctx: Ctx, person: string): string | null {
  const { day, watch } = splitTime(ctx.state.t);
  const at = scheduledPlace(ctx.idx, person, day, watch);
  return at ? placeName(ctx, at) : null;
}

type Npc = { talk_turn?: number; readings_told?: string[] };


/**
 * §17.4 news, first of all: his reading of an event the player saw in the last four days that he
 * has not read for him yet (#40; pious or practical as for rumours). True when he said one.
 */
export function eventReading(ctx: Ctx, person: string): boolean {
  const s = ctx.state;
  const p = ctx.idx.people.get(person)!;
  const told = ((s.people[person] as unknown as Npc).readings_told ??= []);
  const recent = [...(s.player.events_seen ?? [])].reverse().filter((x) => today(s) - x.day <= 4 && !told.includes(x.id));
  const event = recent.map((x) => ctx.idx.set.events.find((e) => e.id === x.id)).find((e) => e?.readings);
  if (!event) return false;
  const pious = voicesPious(ctx, person);
  told.push(event.id);
  emit(ctx, "said", `${p.name}: "${(pious ? event.readings!.pious : event.readings!.practical) ?? event.text}"`, { person, reading: pious ? "pious" : "practical", event: event.id });
  return true;
}

/** The id a reading may carry in its data: a rumour's, never a report's, whose id is hidden (§17.5). */
export function rumourRef(id: string): { rumour?: string } {
  return id.startsWith("report.") ? {} : { rumour: id };
}

/** §17.4 news, when nothing new was told: the next line in turn. */
export function newsFallback(ctx: Ctx, person: string): void {
  const s = ctx.state;
  const p = ctx.idx.people.get(person)!;
  const npc = s.people[person] as unknown as Npc;
  const say = (text: string, data: Record<string, unknown> = {}) => emit(ctx, "said", `${p.name}: "${text}"`, { person, ...data });
  const pious = voicesPious(ctx, person);
  const lines: (() => void)[] = [];
  const told = (npc.readings_told ??= []);
  const heardIds = [...new Set(s.rumours_heard.map((h) => h.id))];
  const reading = heardIds.map((id) => ctx.idx.set.rumours.find((r) => r.id === id)).find((r) => r?.readings && !told.includes(r.id));
  if (reading) {
    lines.push(() => {
      told.push(reading.id);
      say((pious ? reading.readings!.pious : reading.readings!.practical) ?? reading.text, { reading: pious ? "pious" : "practical", ...rumourRef(reading.id) });
    });
  }
  const rite = festivalRites(ctx.idx, today(s)).map((r) => ctx.idx.rites.get(r)).find(Boolean);
  if (rite) lines.push(() => say(`It is ${rite.name} today. ${pious ? "Make your offering; the god sees who comes." : "Half the city goes to the temple; mind your purse in the crowd."}`));
  const m = monthNow(ctx);
  const sky = s.weather.day === today(s) && s.weather.rain ? "It will rain again before night, you will see." : null;
  const season = m?.weather_text;
  if (season) lines.push(() => say(`${season.replace(/\.$/, "")}. ${sky ?? "That is the season."}`));
  lines.push(() => emit(ctx, "said", `${p.name} talks of ${pron(ctx, person).him}self: ${p.public.bio}`, { person }));
  const turn = npc.talk_turn ?? 0;
  npc.talk_turn = turn + 1;
  // a reading not yet told always comes first
  (reading ? lines[0] : lines[turn % lines.length])();
}

/** §17.4 work, when this person has nothing: someone who has work now, or why there is none. */
export function workFallback(ctx: Ctx, person: string): void {
  const s = ctx.state;
  const p = ctx.idx.people.get(person)!;
  const others = ctx.idx.set.people
    // not the merchant's own household: a man in the street does not know the work in your house
    .filter((o) => o.id !== person && !ctx.idx.set.scenario.household.includes(o.id) && s.people[o.id]?.alive && !s.people[o.id]?.fled && hasWorkToOffer(ctx, o.id))
    .sort((a, b) => Number(b.home && ctx.idx.places.get(b.home)?.district === s.player.district) - Number(a.home && ctx.idx.places.get(a.home)?.district === s.player.district) || a.id.localeCompare(b.id));
  const o = others[0];
  let text: string;
  if (o) {
    const where = whereNow(ctx, o.id);
    const pr = pron(ctx, o.id);
    const tomorrow = s.law.last_offer_day === today(s);
    const mid = (n: string) => n.replace(/^Your\b/, "your");
    text = `I have nothing for you myself. ${o.name}, the ${roleWordOf(o)}, has work to give; ${where && !tomorrow ? `you will find ${pr.him} at ${mid(where)} now.` : `ask ${pr.him} tomorrow; ${pr.he} lives at ${mid(placeName(ctx, o.home))}.`}`;
  } else {
    text = `I have nothing for you, and I know of no one hiring today. The merchants at ${placeName(ctx, "place.merchants_assembly")} take on men who are known; ask again in a day or two.`;
  }
  emit(ctx, "said", `${p.name}: "${text}"`, { person });
}

/** §17.4 ask_about, when the person knows nothing more of it: a pointer in character. */
export function askFallback(ctx: Ctx, person: string, subject: string): void {
  const p = ctx.idx.people.get(person)!;
  const say = (text: string) => emit(ctx, "said", `${p.name}: "${text}"`, { person });
  const other = ctx.idx.people.get(subject);
  if (other) {
    const where = whereNow(ctx, subject);
    const pr = pron(ctx, subject);
    return say(`${other.name}? The ${roleWordOf(other)}. ${where ? `${pr.He} is at ${where} at this hour; ask ${pr.him} yourself.` : `${pr.He} is not in the city at this hour; try ${pr.his} house, ${placeName(ctx, other.home)}.`}`);
  }
  const place = ctx.idx.places.get(subject);
  if (place) {
    const quarter = ctx.idx.districts.get(place.district)?.name ?? "the city";
    const keeper = place.who.map((w) => ctx.idx.people.get(w)?.name).filter(Boolean)[0];
    return say(`${place.name}? That is in ${quarter}. ${keeper ? `${keeper} would know more of it than I do.` : "I have no business there."}`);
  }
  const giver = ctx.state.jobs[subject]?.giver ?? ctx.idx.jobs.get(subject)?.giver;
  if (giver) return say(`That is your business with ${ctx.idx.people.get(giver)?.name ?? "the man who gave it"}; ask ${pron(ctx, giver).him}.`);
  // §17.4: a custom or anything else he cannot speak of: someone who would know, by name and place
  const entry = ctx.idx.set.codex.find((e) => e.id === subject);
  const who = entry ? ctx.idx.set.people.find((q) => q.id !== person && roleTopics(q.role).includes(entry.topic) && ctx.state.people[q.id]?.alive && whereNow(ctx, q.id)) : undefined;
  if (who) return say(`That is not my trade. Ask ${who.name}, the ${roleWordOf(who)}; ${pron(ctx, who.id).he} is at ${whereNow(ctx, who.id)} at this hour.`);
  say("That is not my trade. Ask at the House of Tablets; the scribes there know such things.");
}

// ---------- what a person can speak of (§17.4) ----------

/** Codex topics each role explains (§17.4 table); any other role: people and houses. */
const ROLE_TOPICS: [string[], string[]][] = [
  [["priest", "temple_official", "diviner"], ["gods", "calendar", "history"]],
  [["merchant", "lender", "collector", "toll_inspector"], ["money", "trade"]],
  [["scribe", "student"], ["writing", "law", "history", "calendar"]],
  [["ward_overseer", "landlord"], ["law", "houses", "people", "places"]],
  [["general", "soldier", "gatekeeper"], ["history", "places"]],
  [["tavern_keeper", "baker"], ["food", "people"]],
  [["mason", "labourer", "smith"], ["houses", "places"]],
  [["farmer", "fisherman"], ["food", "calendar"]],
];
export function roleTopics(role: string): string[] {
  return ROLE_TOPICS.find(([roles]) => roles.includes(role))?.[1] ?? ["people", "houses"];
}

const districtOf = (ctx: Ctx, place: string | undefined) => (place ? ctx.idx.places.get(place)?.district : undefined);
/** The player's commissions, not closed, and the people in each (giver, against, target). */
function openJobs(ctx: Ctx) {
  return Object.values(ctx.state.jobs).filter((j) => j.status !== "closed");
}

/** The subjects a person can speak of, most relevant first (§17.4 "What a person can speak of"). */
export function subjectsOf(ctx: Ctx, person: string): string[] {
  const s = ctx.state;
  const p = ctx.idx.people.get(person);
  if (!p) return [];
  const out: string[] = [];
  const add = (id: string) => { if (!out.includes(id)) out.push(id); };
  for (const j of openJobs(ctx)) if (j.giver === person) add(j.id);
  add(person);
  // people the player has met who are tied to him
  const homeDistrict = districtOf(ctx, p.home);
  const met = s.player.met.filter((m) => m !== person && ctx.idx.people.has(m));
  const partners = new Set(openJobs(ctx).filter((j) => [j.giver, j.against, j.target].includes(person)).flatMap((j) => [j.giver, j.against, j.target]).filter((x): x is string => !!x));
  const tp = ctx.idx.townspeople.get(person);
  const tied = tp ? tp.ties.filter((t): t is { relation: string; person: string } => "person" in t).map((t) => t.person).filter((x) => ctx.idx.people.has(x) && x !== person) : [];
  const people = [
    ...tied.filter((t) => s.player.met.includes(t)),
    ...tied.filter((t) => !s.player.met.includes(t)),
    ...met.filter((m) => partners.has(m)),
    ...met.filter((m) => p.faction !== "none" && ctx.idx.people.get(m)!.faction === p.faction),
    ...met.filter((m) => homeDistrict && districtOf(ctx, ctx.idx.people.get(m)!.home) === homeDistrict),
  ];
  for (const m of [...new Set(people)].slice(0, 4)) add(m);
  // places the player has visited that he knows
  const visited = s.player.visited_places.filter((v) => ctx.idx.places.has(v));
  const haunts = new Set(Object.values(p.schedule).map((w) => (w === "home" ? p.home : w)));
  const places = [
    ...visited.filter((v) => ctx.idx.places.get(v)!.who.includes(person)),
    ...visited.filter((v) => haunts.has(v)),
    ...visited.filter((v) => homeDistrict && ctx.idx.places.get(v)!.district === homeDistrict),
  ];
  for (const v of [...new Set(places)].slice(0, 3)) add(v);
  // what his role explains
  const topics = roleTopics(p.role);
  ctx.idx.set.codex.filter((e) => e.unlock === "ask" && e.ask && !e.spoiler && topics.includes(e.topic) && !s.codex.unlocked.includes(e.id)).slice(0, 3).forEach((e) => add(e.id));
  return out;
}

/** §17.4.1 the topics the client offers under "Ask about…", in the world's words. */
export function topicsOf(ctx: Ctx, person: string): { subject: string; label: string }[] {
  return subjectsOf(ctx, person).map((subject) => ({ subject, label: topicLabel(ctx, person, subject) }));
}

function topicLabel(ctx: Ctx, person: string, subject: string): string {
  const job = ctx.state.jobs[subject];
  if (job) return ctx.idx.jobs.get(job.job)?.title ?? "What you asked of me";
  if (subject === person) return knowsLeft(ctx, person) ? "What you know" : "Yourself";
  const other = ctx.idx.people.get(subject);
  if (other) { const tie = tieWords(ctx, person, subject); return tie ? `${other.name} (${tie})` : other.name; }
  const place = ctx.idx.places.get(subject);
  if (place) return place.name;
  const entry = ctx.idx.set.codex.find((e) => e.id === subject);
  if (entry?.ask) return entry.ask.label.charAt(0).toUpperCase() + entry.ask.label.slice(1);
  return "That";
}

/** A principal's public bio in his own voice: "The king's toll officer at the quay. He takes…" → "I am the king's toll officer at the quay. I take…". */
export function voicedBio(ctx: Ctx, person: string): string {
  const p = ctx.idx.people.get(person)!;
  const sex = p.sex === "f" ? "f" : "m";
  let bio = p.public.bio.replace(/\*/g, "").trim();
  // the first clause, up to ". ", ";" or ": " (a dot inside a word, "MAR.TU", is not its end)
  const end = bio.search(/[.;:](\s|$)/);
  const head = end < 0 ? bio : bio.slice(0, end);
  const tail = end < 0 ? "" : bio.slice(end);
  const w0 = head.split(/\s+/)[0] ?? "";
  // what he is, said with no verb of its own (a relative clause "who keeps…" does not count)
  const main = head.replace(/,?\s*\b(who|which|whose|that)\b.*$/, "");
  const VERB = /\b(is|was|has|had|keeps|lives|works|runs|holds|serves|makes|owns|sells|lends)\b/;
  const thirdVerb = (w: string) => /^(Has|Is|Was)$/.test(w) || (/^[A-Z][a-z]+s$/.test(w) && !/(ss|us|is)$/.test(w));
  if (/^Once\b/.test(w0)) bio = `I was once${restOfClause(head.slice(4), sex)}${tail}`;
  else if (thirdVerb(w0)) bio = `I ${firstPerson(w0.toLowerCase())}${restOfClause(head.slice(w0.length), sex)}${tail}`;
  else if (!/^(I|My|He|She|His|Her)$/.test(w0) && !VERB.test(main)) {
    let np: string;
    if (/^(The|A|An|One)$/.test(w0)) np = head.charAt(0).toLowerCase() + head.slice(1);
    else if (/^\p{Lu}[^ ]*'s$/u.test(w0) || /^[\p{Lu}.-]{2,}$/u.test(w0) || /ed$/.test(w0)) np = /ed$/.test(w0) ? head.charAt(0).toLowerCase() + head.slice(1) : head;
    else if (/^(Son|Daughter|Wife|Widow|Brother|Sister|Mother|Father|Grandson|Granddaughter|Eldest|Youngest|Head|Chief)$/.test(w0) || /^\S+ of\b/.test(head)) np = `the ${head.charAt(0).toLowerCase()}${head.slice(1)}`;
    else np = `${/^[AEIOU]/.test(w0) ? "an" : "a"} ${head.charAt(0).toLowerCase()}${head.slice(1)}`;
    bio = `I am ${restOfClause(np, sex)}${tail}`;
  }
  // inside what he says of himself, "which he lets", "since she was a girl" are his own doings
  // (the pronoun group is written "(?:he)"/"(?:she)" so these patterns read as code, not prose)
  const HE = sex === "f" ? "(?:she)" : "(?:he)";
  const HIS = sex === "f" ? "(?:her)" : "(?:his)";
  const re = (src: string) => new RegExp(src.replace(/HE/g, HE).replace(/HIS/g, HIS), "g");
  bio = bio.replace(re(/\b(which|that|where|since|when|until|as) HE (\w+)/.source), (_m, c: string, v: string) => [c, "I", firstPerson(v)].join(" "));
  // a sentence led by when it was ("Every dawn he checks", "Under the rebel, she and her son sold")
  const LEAD = /(^|[.;]\s+)((?:Every \w+|Under [^,.;]+?),?) /.source;
  bio = bio.replace(re(LEAD + /HE and HIS (\w+) (\w+)/.source), (_m, a: string, w: string, k: string, v: string) => a + [w, "my", k, "and I", v].join(" "));
  bio = bio.replace(re(LEAD + /HE (\w+)([^.;]*)/.source), (_m, a: string, w: string, v: string, r: string) => a + [w, "I", firstPerson(v)].join(" ") + restOfClause(r, sex));
  bio = bio.replace(re(/\bas HIS own\b/.source), "as my own");
  bio = bio.replace(re(/, and HE (\w+)/.source), (_m, v: string) => ", and I " + firstPerson(v));
  return voiceKnows(bio, p.name, sex);
}

const watchSpan = (ws: readonly string[]) => (ws.length === 6 ? "at every hour" : ws.length > 2 ? `from ${ws[0]} to ${ws[ws.length - 1]}` : `at ${ws.join(" and ")}`);
const listAnd = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** A subject of `subjectsOf` other than a codex entry or himself: what he says of it; true when said. */
export function speakOfSubject(ctx: Ctx, person: string, subject: string): boolean {
  const p = ctx.idx.people.get(person)!;
  const say = (text: string, about?: string) => emit(ctx, "said", `${p.name}: "${text}"`, about ? { person, about } as never : { person });
  const job = ctx.state.jobs[subject];
  if (job) {
    const def = ctx.idx.jobs.get(job.job);
    emit(ctx, "said", `${p.name}: "${def?.claim_text ?? "You know what I asked of you."}"`, { person });
    return true;
  }
  const other = subject !== person ? ctx.idx.people.get(subject) : undefined;
  if (other) {
    const where = whereNow(ctx, subject);
    const pr = pron(ctx, subject);
    const tp = ctx.idx.townspeople.get(person);
    const knows = tp?.knows.find((k) => k.text.includes(other.name));
    const title = ctx.idx.townspeople.get(subject)?.title ?? (other.title || roleWord(other.role));
    const who = knows ? voiceKnows(knows.text, p.name, p.sex === "f" ? "f" : "m") : `${pr.He} is ${/^(the|a|an|his|her) /i.test(title) ? title : `the ${title}`}.`;
    say(`${other.name}? ${who} ${where ? `You will find ${pr.him} at ${where} at this hour.` : `${pr.He} is not in the city at this hour.`}`, subject);
    return true;
  }
  const place = ctx.idx.places.get(subject);
  if (place) {
    const keeper = place.who.map((w) => ctx.idx.people.get(w)?.name).filter(Boolean)[0];
    // what is sold only at some hours, and now, is said first ("bread at dawn")
    const { watch } = splitTime(ctx.state.t);
    const rows = (place.terms?.goods ?? []).filter((g) => g.sells && (!g.watches || g.watches.includes(watch)));
    const sold = [...rows.filter((g) => g.watches), ...rows.filter((g) => !g.watches)].map((g) => ctx.idx.goods.get(g.good)).filter(Boolean).map((g) => bareName(g!.name)).slice(0, 4);
    const hired = (place.terms?.hire ?? []).map((h) => ctx.idx.services.get(h)?.name).filter(Boolean).map((n) => bareName(n!)).slice(0, 2);
    const rites = (place.terms?.remedies ?? []).map((r) => ctx.idx.remedies.get(r)?.name).filter(Boolean).map((n) => bareName(n!)).slice(0, 2);
    const what = [sold.length ? `${listAnd(sold)} ${sold.length > 1 ? "are" : "is"} sold there` : null, hired.length ? `${listAnd(hired)} to be had` : null, rites.length ? `${listAnd(rites)} made there` : null].filter(Boolean);
    const open = place.open.length ? `it is open ${watchSpan(place.open)}` : "it is never open";
    say(`${place.name}? ${keeper ? (keeper === p.name ? "I keep it; " : `${keeper} keeps it; `) : ""}${open}${what.length ? `; ${listAnd(what as string[])}` : ""}.`.replace(/\? (\w)/, (_m, c: string) => `? ${c.toUpperCase()}`));
    return true;
  }
  return false;
}
