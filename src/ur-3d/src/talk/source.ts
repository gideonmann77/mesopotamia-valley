import ownJson from './data/people.json';
import { genericSet } from './generic';
import { PRINCIPALS } from './principals';
import type { Mood, OwnTalk, Speaker, TalkFile, TalkSet, Topic, Voice } from './types';

/** Version 1's townspeople, by person id. */
export const OWN = ownJson as unknown as Record<string, OwnTalk>;
const MOODS: Mood[] = ['warm', 'neutral', 'cold', 'hostile'];

/** Seven kinds of thing people know, and how one comes to ask about them. The first that fits. */
const ASK: [RegExp, string][] = [
  [/your mother/i, 'You knew my mother?'], [/your father|Nanna-mansum/, 'You knew my father’s house?'],
  [/\bgrains a day|day's hire|hires? (for|out)|paid in|earns|wage|\bpays? (in|a sila|three)|sūtu of barley/i, 'What does the work pay?'],
  [/judges|law says|lawful|elders|custom|surety|witness/i, 'What is the law here?'],
  [/general|colonel|soldier|guard\b|garrison|troops/i, 'What are the soldiers about?'],
  [/\bat night|by night|before dawn|in the dark|unwatched|at dusk/i, 'What goes on here at night?'],
  [/brick|rubble|the gate doors|masons?\b/i, 'What of the wall?'],
  [/Apil-Ašnan|Ālītum|orchard|plot|field|land\b|crop/i, 'Whose land is whose, here?'],
  [/temple|god's|Ningal|Nanna\b|Ganunmah|festival|priest|offering|rite\b|emblem|lament/i, 'How do things go at the temple?'],
  [/grains|shekel|price|dear\b|cheap|sells?\b|costs?\b/i, 'What do things cost?'],
  [/Larsa|Uruk|Nippur|Sippar|Dilmun|Kiš|Babylon/, 'What news from other cities?'],
  [/boat|river|canal|marsh|reed/i, 'How is it on the water?'],
];
const MORE = 'Tell me something I do not know.';
const first = (name: string) => name.split(/,| son of | the /)[0]!;

/** Townspeople's topics out of version 1. */
function ownTopics(s: Speaker, o: OwnTalk, day: number): Topic[] {
  const beats = o.beats ?? [], now = beats.filter((b) => b.day <= day).at(-1) ?? beats[0], out: Topic[] = [];
  if (now) out.push({ id: 'who', ask: 'Who are you?', say: [`${first(s.name)}. ${now.self}`, ...(s.line ? [`${first(s.name)}. Ask anyone here.`] : [])] });
  const asked = new Map<string, Topic>();
  for (const k of o.knows ?? []) {
    const ask = ASK.find(([re]) => re.test(k))?.[1] ?? MORE, had = asked.get(ask);
    if (had) had.say.push(k); else { const t: Topic = { id: `know${asked.size}`, ask, say: [k], ...(/mother/.test(ask) ? { after: 'opening' } : {}) }; asked.set(ask, t); out.push(t); }
  }
  if (o.kin?.length) out.push({ id: 'kin', ask: 'Who are your people?', say: [o.kin.join(' ')] });
  return out;
}

const list = (x: unknown): string[] => (Array.isArray(x) ? x : typeof x === 'string' ? [x] : []).filter((s): s is string => typeof s === 'string' && !!s.trim());
function tidySet(x: any): Partial<TalkSet> | null {
  if (!x || typeof x !== 'object') return null;
  const topics: Topic[] = (Array.isArray(x.topics) ? x.topics : []).filter((t: any) => t && t.id && t.ask && list(t.say).length)
    // The writer's `say` is one answer in one or more captions; ours is one answer after another.
    .map((t: any) => ({ id: usual(String(t.id), String(t.ask)), ask: String(t.ask), say: [list(t.say).join(' // ')], mark: t.mark, ...(t.after ? { after: String(t.after) } : {}) }));
  const greet = Object.fromEntries(MOODS.map((m) => [m, list(x.greet?.[m])])) as Record<Mood, string[]>;
  return { greet, topics, work: list(x.work), thief: list(x.thief), bye: list(x.bye) };
}
/** The two topics everybody has go by one id, whoever wrote them; the writer's others are kept apart from ours. */
const usual = (id: string, ask: string) => (/^who are you\??$/i.test(ask) ? 'who' : /^what do you do\??$/i.test(ask) ? 'trade' : `w.${id.replaceAll(':', '.')}`);

/** The writer's file, whatever state it is in: what cannot be used is left out. Null if there is nothing. */
export function tidyFile(f: unknown): TalkFile | null {
  if (!f || typeof f !== 'object') return null;
  const x = f as any, sets = (r: any) => Object.fromEntries(Object.entries(r ?? {}).map(([k, v]) => [k, (Array.isArray(v) ? v : [v]).map(tidySet).filter((q) => q !== null)]));
  if (!x.byPerson && !x.byRole && !x.byDistrict) return null;
  return { byPerson: Object.fromEntries(Object.entries(x.byPerson ?? {}).map(([k, v]) => [k, tidySet(v)]).filter(([, v]) => v)) as TalkFile['byPerson'], byRole: sets(x.byRole) as TalkFile['byRole'], byDistrict: sets(x.byDistrict) as TalkFile['byDistrict'] };
}

function hash(s: string) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
const oneOf = <T>(xs: T[] | undefined, key: string): T | null => (xs?.length ? xs[hash(key) % xs.length]! : null);

/** Where the writer keeps those without a name: by trade or stall, then age, then walk of life. */
const TRADES: [RegExp, string][] = [[/potter/, 'potter'], [/weav|spinn|wool/, 'weaver'], [/baker|oven/, 'baker'], [/smith|jewel/, 'smith'], [/demoli|wall gang|brick carrier/, 'demolition'], [/donkey/, 'donkeyman']];
function roleKeys(s: Speaker): string[] {
  if (s.age === 'child') return ['child'];
  const trade = TRADES.find(([re]) => re.test(s.title ?? ''))?.[1];
  return [...(s.goods ? [`stall:${s.goods}`] : []), ...(trade ? [trade] : []), ...(s.age === 'old' ? ['elder'] : []), s.role];
}
/** All that one person has to say today: his own words, then the writer's, then what anybody would say. */
export function voiceFor(s: Speaker, day: number, file: TalkFile | null, barks: readonly string[] = [], over: (job: string) => boolean = () => true): Voice {
  const o = s.person ? OWN[s.person] : undefined, principal = s.person ? PRINCIPALS[s.person] : undefined;
  const beat = o?.beats?.filter((b) => b.day <= day).at(-1) ?? o?.beats?.[0];
  const roles = file?.byRole, roleKey = roleKeys(s).find((k) => roles?.[k]?.length), named = s.person ? file?.byPerson?.[s.person] : undefined;
  const layers: (Partial<TalkSet> | null | undefined)[] = [
    named, named || !roleKey ? null : oneOf(roles![roleKey], s.key), s.district && s.age !== 'child' ? oneOf(file?.byDistrict?.[s.district], s.key) : null,
  ];
  const base = genericSet(s), mine = principal ?? (o ? ownTopics(s, o, day) : []);
  const topics: Topic[] = [], ids = new Set<string>(), asks = new Set<string>();
  const put = (ts: readonly Topic[] | undefined) => { for (const t of ts ?? []) if (!ids.has(t.id) && !asks.has(t.ask) && (!t.after || over(t.after))) { ids.add(t.id); asks.add(t.ask); topics.push(t); } };
  // Those who have words of their own do not also speak like everybody: only what they lack is filled in.
  // Version 1's own lines before the writer's; the principals have none there, and his are better than ours.
  if (principal) put(layers[0]?.topics);
  put(mine); for (const l of layers) put(l?.topics);
  put(base.topics.slice(0, 2)); if (topics.length < 5) put(base.topics);
  topics.sort((a, b) => lead(a.id) - lead(b.id));
  // The nearest source that has any says it; a mix would not sound like one person.
  const nearest = (get: (l: Partial<TalkSet>) => string[] | undefined) => layers.map((l) => (l ? get(l) : undefined)).find((x) => x?.length);
  const greet = Object.fromEntries(MOODS.map((m) => [m, nearest((l) => l.greet?.[m]) ?? base.greet[m]])) as Record<Mood, string[]>;
  const ownGreet = beat ? [beat.greet] : principal ? [...barks] : [];
  const written = layers[0]?.greet?.neutral ?? [];
  if (ownGreet.length) greet.neutral = principal ? (written.length ? written : ownGreet) : [...ownGreet, ...written]; // a cry of the street is only for want of a greeting
  return {
    greet, topics, work: nearest((l) => l.work) ?? base.work, ofWork: base.work, thief: nearest((l) => l.thief) ?? base.thief, bye: nearest((l) => l.bye) ?? base.bye,
    source: mine.length ? 'own' : layers.some((l) => l) ? 'writer' : 'generic',
  };
}
const lead = (id: string) => (id === 'who' ? 0 : id === 'trade' ? 1 : 2);
/** What version 1 has him tell of himself today. */
export function ownNews(person: string | null, day: number): string[] {
  const b = person ? OWN[person]?.beats : undefined, now = b?.filter((q) => q.day <= day).at(-1) ?? b?.[0];
  return now ? [now.news] : [];
}
