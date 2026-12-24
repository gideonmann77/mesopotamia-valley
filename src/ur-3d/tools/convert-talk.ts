/**
 * Version 1's townspeople → what they say in version 2 (src/talk/data/people.json).
 *
 *   node --experimental-strip-types tools/convert-talk.ts
 *
 * Deterministic. Taken: each storyline beat's three spoken lines (greet, news, self), what a person
 * knows and will tell (put in his own voice by version 1's own rule, voice.ts), and his nearest kin.
 * Never taken: notes, secrets, aims, situations, hooks' hidden wording, fates. A told thing that shares
 * seven words with one of those is dropped, and so is one that speaks of a date still to come.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { OwnTalk } from '../src/talk/types';

const HERE = decodeURIComponent(new URL('.', import.meta.url).pathname);
export const TALK_OUT = HERE + '../src/talk/data/people.json';
const v1 = (n: string): any[] => JSON.parse(readFileSync(`${HERE}../../back-to-ur/content/data/${n}.json`, 'utf8'));
// Version 1's voicing rule, read where it stands. Its path is not a literal: it lies outside this project's typecheck.
const { voiceKnows } = (await import(`${HERE}../../back-to-ur/engine/voice.ts`)) as { voiceKnows(text: string, name: string, sex: 'm' | 'f'): string };

const LAST_DAY = 360, N = 7;
const plain = (s: string) => s.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const words = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
export const grams = (s: string | null | undefined) => { const w = words(s); return w.slice(0, Math.max(0, w.length - N + 1)).map((_, i) => w.slice(i, i + N).join(' ')); };
const dayOf = (d: any) => ((Number(/si(\d+)$/.exec(d.yearname)![1]) - 10) * 12 + d.month - 8) * 30 + d.day;

/** Everything version 1 keeps to itself, in runs of seven words. */
export function hiddenGrams(): Set<string> {
  const out = new Set<string>(), put = (s?: string | null) => { for (const g of grams(s)) out.add(g); };
  for (const p of [...v1('people'), ...v1('townspeople')]) {
    for (const s of p.secrets) put(s.text);
    put(p.aims); put(p.at_end?.text);
    for (const b of p.beats ?? []) { put(b.situation); put(b.hook?.text); }
  }
  for (const j of v1('jobs')) { for (const s of Object.values(j.variants ?? {})) put(s as string); put(j.note); for (const c of j.clues ?? []) for (const s of Object.values(c.texts ?? {})) put(s as string); }
  return out;
}

const MONTH: Record<string, string> = { i: 'first', ii: 'second', iii: 'third', iv: 'fourth', v: 'fifth', vi: 'sixth', vii: 'seventh', viii: 'eighth', ix: 'ninth', x: 'tenth', xi: 'eleventh', xii: 'twelfth' };
const DAY: Record<string, string> = { 1: 'first', 8: 'eighth', 15: 'fifteenth', 22: 'twenty-second' };

/** Dates as people say them: "month III" → "the third month", "days 1 and 15" → "the first and the fifteenth". */
export function spokenDates(s: string): string {
  return s
    .replace(/\bmonths? ([IVX]+)[–-]([IVX]+)\b/g, (_m, a, b) => `the ${MONTH[a.toLowerCase()]} and ${MONTH[b.toLowerCase()]} months`)
    .replace(/\bmonths? ([IVX]+)(?: (and|or) ([IVX]+))?\b/g, (_m, a, j, b) => `the ${MONTH[a.toLowerCase()]}${b ? ` ${j} the ${MONTH[b.toLowerCase()]}` : ''} month`)
    .replace(/\bthe the\b/g, 'the')
    .replace(/\bSi (\d)\b/g, 'year $1')
    .replace(/\b(in|of|since|about) year (\d)\b/g, (_m, a, n) => `${a} the king's ${['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'][n]} year`)
    .replace(/\bdays? (1|8|15|22)(?:(?:,| and) (1|8|15|22))?\b(?! (?:a|sila|grains?)\b)/g, (_m, a, b) => `the ${DAY[a]}${b ? ` and the ${DAY[b]}` : ' of the month'}`);
}

const VERB = /\b(is|are|was|were|has|have|had|go|goes|went|pays?|paid|costs?|sells?|sold|buys?|bought|brings?|brought|takes?|took|makes?|made|says?|said|stands?|stood|sits?|sleeps?|gives?|gave|knows?|comes?|came|holds?|held|keeps?|kept|owes?|owed|wants?|dines?|runs?|lies|lent|lends?|hires?|swears?|swore|draws?|dreams?|may|can|cannot|must|will|do|does|did|I|eat|drinks?|left|lost|drop|fetch(?:es)?|need(?:s|ed)?|starts?|falls?|sealed|heard|saw|let|lets|works?|worked|puts?|asks?|asked|calls?|called|wears?|opens?|opened|sees?|finds?|found|carr(?:y|ies|ied)|promised|agrees?|loses?|fetched|scattered|talk|claim|names?|named|ends?|began|begins?|ships?|marched|fired|passes|stays?|waits?|grounds?|meets?|counts?|stopped|married|written)\b/;
/** Does it hold together as something said aloud? Not a bare heading, and no "him" left over that means the speaker. */
function sounds(t: string, sex: 'm' | 'f'): boolean {
  if (!VERB.test(t) || /\bNo\. \d|, and that\b/.test(t)) return false;
  const own = sex === 'f' ? /\b(she|her|hers)\b/i : /\b(he|him|his)\b/i, at = t.search(own);
  return at < 0 || /\b(a|an|any|the|no|one|every) (man|boy|priest|sailor|boatman|slave|husband|accused|father|wife|woman|girl|widow|holder|owner|buyer|seller|courier|baker)\b|\b[Mm]y (father|brother|son|husband|uncle|master|mother|sister|daughter|mistress|wife)\b/.test(t.slice(0, at));
}

/** Notes that the voicing rule leaves crooked, put right by hand: a beginning → what is said instead (null = nothing). */
const MEND: [string, string | null][] = [
  ['The river is lowest', 'The river is lowest in the eighth month, and again in the fourth and fifth. A loaded boat grounds on the bar below the bridge.'],
  ["A rēdûm's field cannot", "A soldier's field cannot be sold or taken. Mine was \"brought in\" by the men who were meant to guard it."],
  ['The roads: Larsa three', 'The roads? Larsa three days by donkey, Uruk two. Which is safe depends on the month. Ask me on the day.'],
  ["How the merchants' overseers of five", null], ['The chief of merchants bought bare land', 'The chief of merchants bought bare land on the Euphrates bank. I sealed as witness.'],
  ['I hear everyone who crosses', 'I hear everyone who crosses the bridge, and I know them by their feet: who went into the city at night, and who came out.'],
  ['The news of Larsa: which', null], ['Nothing an adult would call', 'When they ask "where\'s the silver?" I run to the date shed! It is a game. I always win.'],
  ['The merchants\' assembly decides', 'The merchants\' assembly settles quarrels between merchants before they go to the judges. Bring it on the twenty-second of the month.'],
 ['A flood-field of 2 iku', 'A flood-field of 2 iku is worth about 4 to 6 shekels. Ours went for less, in a bad year.'],
  ['They sold 4 iku to', 'We sold 4 iku to Apil-Ašnan for 9 shekels under the rebel. A fair price is maybe 15.'],
  ['What each house pours', 'What does each house pour? The fuller four sūtu, the barber, the cook and the leatherworker a barig each. And I can tell you who will be short.'],
  ['Who goes out at night', 'Who goes out at night? The brick carriers to the south tower, a woman to the Uruk huts, a man with a spade to his own vault.'],
  ['The date harvest: a palm', 'A palm gives about a gur in a good year, and a gur of dates sells for less than a gur of barley.'],
  ['What each house paid in', 'What did each house pay in the levy? The fuller four sūtu, the barber, the cook and the leatherworker a barig each.'],
  ['What Ištar-muballiṭat cost', 'What did Ištar-muballiṭat cost? Eleven shekels. I sold her and can swear to it.'],
  ["A year's share of Baba", "A year's share of Baba and Nergal rents for 3 shekels. I can tell you who else is selling days."],
  ["The story of the protagonist's mother", 'Your mother\'s last month? I could tell you who brought food, and who did not. Some other day, when you are sitting down.'],
  ['They sold the orchard for', "We sold the orchard for nine shekels in the rebel's year, to pay our father's funeral and his debts."],
  ['The price a quay buyer', 'A quay buyer offers you for a room under half of what the surveyor would call it.'],
  ["The boatmen's talk of", null], ["The rent Išgum-Addu paid", 'Išgum-Addu paid me a third of a shekel and fifteen grains a year.'], ['Soldiers talk while they wait', 'Soldiers talk while they wait for sandals. About pay, mostly. About there being none.'],
  ["The slave woman of Bēlī", null], ['The slave woman wants her lock', null], ["The protagonist's mother's funeral meal", "Your mother's funeral meal? Amat-Ninsun paid for it, with the copper bowl."],
  ['Weights in the alley', "Weights in the alley are not all honest. The coppersmith's are light."], ["The family house's beams", "The beams in your father's house are rotten along the north wall. I have looked."],
  ["The widows' house's needs", null], ["A grinder's pay", 'A grinder earns about eight shekels a year, less for children and slaves.'],
  ['My father comes at night', null], ["The protagonist's mother kept", 'Your mother kept a carnelian bead in the house wall. She showed me!'],
  ["The protagonist's mother died", 'Your mother died of the fever in the hot month. She called for you.'],
  ['What people dream this year', 'What do people dream this year? Walls, water, boats.'], ['A dream reading?', 'A dream, read? A few grains or a loaf for neighbours, more for the rich.'],
  ['My master promised her', "My master promised me my freedom in the king's eighth year, before the household."], ['My price: eleven', 'My price? Eleven shekels, the master\'s tablet says.'],
  ['Kullupat is that nurse', null], ['The story of the oath', 'You know the story? My brother Uṣelli swore before the weapon of Ningublaga that he had not taken Enamtisud\'s barley, silver or garments. The family has been in two houses since.'],
  ['Where the guard stands', null], ['The colonel takes the bread', null], ["Ša-Nanaya's husband went", null], ["The palace's counters", 'The palace\'s counters at the Ganunmah hold every receipt sealed under the rebel against what stands on the shelves. Some shelves were short.'],
  ['What a bride needs', 'What does a bride need? A veil, three thin head-cloths in a basket, a bed, two grinding stones, and a bronze mirror if the family is proud.'],
  ["The Ningal kitchen's well", "The Ningal kitchen's ovens are the warmest place in the precinct on a winter night. More people know that than work there."],
  ["Šēp-Sîn's beer", "Šēp-Sîn's beer has been thin since the revolt."], ['What a school costs', 'What does a school cost? 30 grains a month to the house of tablets, more for a tutor, and a dinner and a garment for the teacher if the father is wise.'],
  ["The school's day", 'First I read my tablet. Then I eat my lunch. Then I make a new tablet, and write it, and finish it. And everyone there has a cane except me.'],
  ['The going prices', "2 shekels bought the widow Ālītum's sweeper's turn. A 2-month share as anointer, 3⅓. A share of Baba and Nergal rents at 3 a year."],
  ['How an emblem tour', "How does an emblem tour work? The god's bronze emblem goes from village to village with drums. The villagers give barley, wool and lambs, and the partners share by the tablet."],
  ["My brother's wife Muhaditum", "My brother's wife Muhaditum is owed oil and wool by the adoption tablet. Her adopted son pays her short."],
  ['The order of witnesses', 'Witnesses have their order: the senior man first, then the priests, then the trade\'s fellows, then neighbours. I can tell you who in this quarter is senior to whom.'],
  ["What the sweepings", "What is in the sweepings of a god's court? Barley, beads, a sandal, broken bits of tablets. Once a seal."],
  ['The price of sesame oil', null], ['What an exorcist does', 'What do I do for a house? The rite at the threshold, the figurines buried at the door, the words. I ask a lamb and 30 grains.'],
  ['The issues: a man', 'A man on duty draws so much bread and beer, a priest so much butter and oil a month, a kitchen slave so much barley. I can say who draws what.'],
  ["The Ganunmah's oil and ghee", null], ['Ummī-ṭābat the cook buys', 'Ummī-ṭābat the cook buys the leftover bread at evening.'], ['Who goes in and out of the Ganunmah', null],
  ['My brother has a tablet', null], ["The porter's day", 'A porter gets 6 grains a day, or bread and beer.'], ['What a healer costs', 'What does a healer cost? 30 grains for a visit, 5 shekels for a broken bone set, more if the patient is a merchant.'],
  ['Which festivals want', 'Every festival has its music. Drums and cymbals for the processions, the lyre for Ningal, pipes for the boat of light in the seventh month.'],
  ['What a reading costs', 'What does a reading cost? 90 grains and a lamb for the liver, 20 grains and a sila of oil for an oil omen, 20 for a dream.'], ['The omen formulas', null],
  ['What is cried and when', "What do I cry? Festivals the day before, lost things and runaway slaves on market days, the king's orders whenever they come."],
  ["The general's house's business", null], ['The boatman Ipqu-Ea said', 'The boatman Ipqu-Ea says a young man named Sukkukum works in a goldsmith\'s house at Larsa. It is my son\'s name.'],
  ['The lamentations: at', 'At the great lamentation of the first month the singers circle the whole city. In the fourth month the birds are given to Nanna. When walls are pulled down, a lament is sung for the bricks.'],
  ['A day\'s hire is 2', "A day's hire is 2 sūtu of barley at the quay, or 6 grains. Sîn-imnanni pays at the storehouse steps at evening, by the small measure."],
];

function told(p: any, hidden: Set<string>): string[] {
  const out: string[] = [];
  for (const k of p.knows) {
    const raw = plain(k.text);
    if (/^(Which|What|Who|Where|How|Whose|Every)\b[^:]*$/.test(raw)) continue;      // names a thing he knows without telling it
    if (/\bSi\s?\d|\bfrom month|\b\d+\/[IVX]+|player|your father's house|\bk?i[šs]ibgallum\b/i.test(raw)) continue; // the tablets' own dates; what is still to come
    const t = cap(spokenDates(voiceKnows(raw, p.name, p.sex))).replace(/;\s*(\p{L})/gu, (_m, c: string) => `. ${c.toUpperCase()}`);
    if (!sounds(t, p.sex)) continue;
    if (t.length > 240 || /[IVX]{2,}/.test(t) || grams(t).some((g) => hidden.has(g))) continue;
    const mend = MEND.find(([a]) => t.startsWith(a));
    if (mend) { if (mend[1]) out.push(mend[1]); continue; }
    if (/protagonist/i.test(t)) continue;
    out.push(/[.!?]["”']?$/.test(t) ? t : `${t}.`);
  }
  return out;
}

const KIN = /^(?:(?:elder|younger|eldest|youngest|old|dead|late) )?(father|mother|sister|brother|wife|husband|son|daughter|uncle|aunt|nephew|niece|cousin|grandfather|grandmother|friend|partner|master|mistress|teacher|apprentice|neighbour)$/;

/** A relation written the wrong way round ("brother" of a woman) is left out. */
const fits = (rel: string, sex?: string) => !!sex && !(/(father|brother|husband|son|uncle|nephew|master)$/.test(rel) && sex === 'f') && !(/(mother|sister|wife|daughter|aunt|niece|mistress)$/.test(rel) && sex === 'm');

export function buildTalk(): Record<string, OwnTalk> {
  const people = v1('people'), town = v1('townspeople'), hidden = hiddenGrams();
  const name = new Map<string, string>([...people, ...town].map((p) => [p.id, p.name]));
  const sexOf = new Map<string, string>([...people, ...town].map((p) => [p.id, p.sex]));
  const out: Record<string, OwnTalk> = {};
  for (const p of town) {
    const beats: NonNullable<OwnTalk['beats']> = [];
    for (const b of p.beats) {
      const day = dayOf(b.from);
      if (day > LAST_DAY && beats.length) break;
      if (b.changes.some((c: any) => c.kind === 'death' && c.person === p.id)) break;
      beats.push({ day: beats.length ? day : 1, greet: spokenDates(plain(b.says.greet)), news: spokenDates(plain(b.says.news)), self: spokenDates(plain(b.says.self)) });
    }
    const rec: OwnTalk = { beats };
    const knows = told(p, hidden);
    if (knows.length) rec.knows = knows;
    const kin = p.ties.filter((t: any) => t.person && KIN.test(t.relation) && fits(t.relation, sexOf.get(t.person))).slice(0, 3).map((t: any) => `${name.get(t.person)} is my ${t.relation}.`);
    if (kin.length) rec.kin = kin;
    out[p.id] = rec;
  }
  return out;
}

export const talkJson = () => `{\n${Object.entries(buildTalk()).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`;
const argv: string[] = (globalThis as any).process?.argv ?? [];
if (argv[1]?.endsWith('convert-talk.ts')) {
  const s = talkJson();
  writeFileSync(TALK_OUT, s);
  const d = Object.values(buildTalk());
  console.log(`${d.length} people, ${d.reduce((n, p) => n + (p.beats?.length ?? 0) * 3, 0)} lines in beats, ${d.reduce((n, p) => n + (p.knows?.length ?? 0), 0)} things told, ${d.filter((p) => p.kin).length} with kin, ${s.length} bytes`);
}
