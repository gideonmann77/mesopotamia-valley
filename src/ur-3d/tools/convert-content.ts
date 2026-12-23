/**
 * Version 1 content → version 2 content (docs/v2/architecture.md §1).
 *
 *   npm run content      reads ../back-to-ur/content/data/*.json (never written to),
 *                        writes src/content/data/*.json
 *
 * Deterministic: same input, same bytes. Only listed fields are copied, never whole records,
 * so what version 1 keeps from the player (note, secrets, aims, hidden truths, fates, the
 * ending) cannot slip through; tests/content.test.ts scans the output for it.
 * Hand-written parts (principals' lines and looks, place blurbs, job briefs, codex triggers,
 * the tariff) are in tools/content/*.json.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type {
  AnimalKind, CalendarData, CodexEntry, CodexTrigger, GoodData, JobData, LawsData, Looks,
  Mark, NpcRole, PersonData, PlaceData, PropKind, Watch,
} from '../src/core/api';

const HERE = decodeURIComponent(new URL('.', import.meta.url).pathname);
const V1_DIR = HERE + '../../back-to-ur/content/data/';
export const OUT_DIR = HERE + '../src/content/data/';

/** A version 1 data file. */
export const v1 = (name: string): any => JSON.parse(readFileSync(`${V1_DIR}${name}.json`, 'utf8'));
const authored = (name: string): any => JSON.parse(readFileSync(`${HERE}content/${name}.json`, 'utf8'));

const BARK_MAX = 90;
const GOSSIP_MAX = 140;
const LINE_MAX = 160;
const TILE_M = 2.75;
/** Lines dated from here on belong to the city's last months, which version 2 leaves out. */
const LAST_DAY = 360;
const NEVER = 99999;

// ───────────── text ─────────────

const plain = (s: string) => s.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** The leading sentences that fit in `max`; if none does, the first one cut at a clause. */
export function shorten(text: string, max: number): string {
  const s = plain(text);
  let out = '';
  for (const part of s.split(/(?<=[.!?]['"”]?)\s+/)) {
    const next = out ? `${out} ${part}` : part;
    if (next.length > max) break;
    out = next;
  }
  if (!out) {
    const cut = s.slice(0, max);
    const at = Math.max(cut.lastIndexOf(','), cut.lastIndexOf(';'), cut.lastIndexOf(':'));
    out = at > 0 ? cut.slice(0, at) : cut.slice(0, Math.max(1, cut.slice(0, max - 1).lastIndexOf(' ')));
  }
  out = out.replace(/[,;:\s]+$/, '');
  return /[.!?]['"”]?$/.test(out) ? out : `${out}.`;
}

// ───────────── version 1's visual hash (web/src/rng.ts), so people keep their looks ─────────────

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
/** A stable number in [0, 1) for a person and an aspect. */
const chance = (id: string, what: string) => {
  let h = fnv1a(`${what}:${id}`);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};

// ───────────── time ─────────────

const WATCHES: Watch[] = ['dawn', 'morning', 'midday', 'afternoon', 'evening', 'night'];
const WATCH_HOURS: Record<Watch, [number, number]> = {
  dawn: [5, 8], morning: [8, 11], midday: [11, 14], afternoon: [14, 17], evening: [17, 21], night: [21, 5],
};

/** Version 1 date → version 2 day (day 1 = 1/VIII of Samsu-iluna 10; months of 30 days). */
function dayOf(d: { yearname: string; month: number; day: number }): number {
  const year = Number(/si(\d+)$/.exec(d.yearname)![1]);
  return ((year - 10) * 12 + d.month - 8) * 30 + d.day;
}

// ───────────── places ─────────────

const bare = (id: string) => id.slice(id.indexOf('.') + 1);
const place = (id: string) => `place.${id}`;
const person = (id: string) => `person.${id}`;

/**
 * Version 1's fields map is headed by the big houses of the southern quarter, and its Enki
 * temple stands on the rampart there: version 2 has a district for them (city.md §4).
 */
function districtOf(v1District: string, row: number, id: string): string {
  if (id === 'place.enki_temple') return 'south_quarter';
  if (v1District === 'district.fields' && row <= 7) return 'south_quarter';
  return bare(v1District);
}

function buildPlaces(): PlaceData[] {
  const blurbs = authored('places');
  const at = new Map<string, { x: number; y: number }>();
  for (const d of v1('districts')) {
    for (const [letter, id] of Object.entries<string>(d.places)) {
      const y = d.map.findIndex((row: string) => row.includes(letter));
      at.set(id, { x: d.map[y].indexOf(letter), y });
    }
  }
  const metres = (x: number, y: number) => ({ x: round((x + 0.5 - 20) * TILE_M), z: round((y + 0.5 - 14) * TILE_M) });
  const out: PlaceData[] = [];
  for (const p of v1('places')) {
    const { x, y } = at.get(p.id)!;
    out.push({
      id: p.id, name: p.name, district: districtOf(p.district, y, p.id), kind: p.kind, mark: p.mark,
      blurb: blurbs[bare(p.id)], ...metres(x, y), ...(p.open.length ? { open: p.open } : {}),
    });
  }
  for (const s of v1('spots')) {
    out.push({
      id: s.id, name: capital(s.what.split(/[;:]/)[0].trim()), district: districtOf(s.district, s.y, s.id),
      kind: 'spot', mark: 'invented', blurb: shorten(capital(s.what), LINE_MAX), ...metres(s.x, s.y),
    });
  }
  return out;
}
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

// ───────────── people ─────────────

const CLASS: Record<string, PersonData['class']> = { awilum: 'awilum', mushkenum: 'muskenum', wardum: 'wardum' };

const PRINCIPAL_ROLE: Record<string, NpcRole> = {
  general: 'soldier', soldier: 'soldier', scribe: 'scribe', toll_inspector: 'scribe', lender: 'merchant',
  ward_overseer: 'watch', mason: 'townsperson', labourer: 'porter', landlord: 'townsperson', farmer: 'farmer',
  fisherman: 'fisher', widow: 'townsperson', priest: 'priest', temple_official: 'scribe', collector: 'townsperson',
  merchant: 'merchant', tavern_keeper: 'alewife', baker: 'vendor', smith: 'vendor', diviner: 'priest',
  student: 'scribe', gatekeeper: 'watch', spinner: 'townsperson', child: 'child', refugee: 'vendor',
  pledge: 'porter', slave: 'slave',
};
const TOWN_ROLE: Record<string, NpcRole> = {
  fisherman: 'fisher', boatman: 'boatman', child: 'child', porter: 'porter', toll_inspector: 'scribe',
  soldier: 'soldier', merchant: 'merchant', lender: 'merchant', farmer: 'farmer', gardener: 'farmer',
  shepherd: 'herder', labourer: 'townsperson', weaver: 'townsperson', midwife: 'townsperson',
  widow: 'townsperson', elder: 'townsperson', mason: 'townsperson', temple_official: 'scribe', baker: 'vendor',
  cook: 'vendor', brewer: 'vendor', smith: 'vendor', craftsman: 'vendor', potter: 'vendor', barber: 'vendor',
  scribe: 'scribe', student: 'scribe', diviner: 'priest', priest: 'priest', beggar: 'beggar', slave: 'slave',
};
/** Where version 1's role word does not say what the person does all day. */
const ROLE_FIX: Record<string, NpcRole> = {
  ili_remanni: 'watch', sin_lidish: 'watch', shulamum: 'watch',      // night watchman, two door-watchmen
  gemetum: 'vendor', mannashu: 'vendor', amat_tillati: 'vendor',     // sells onions, mats, mats
  lamassi: 'alewife', akatiya: 'townsperson',
  beli_iddinam: 'townsperson', muzuse: 'merchant',                   // v1 role "slave": owns or sells slaves
  awat_aya: 'townsperson', beltum_remeni: 'townsperson', sha_nanaya: 'townsperson', sinatum: 'townsperson',
  zinu: 'townsperson', apilsha: 'townsperson', lu_amar_sin: 'townsperson', apil_ilisu: 'priest',
  sin_ma_ilum: 'priest', silli_amurrum: 'priest', sin_abushu: 'townsperson', shamash_magir: 'townsperson',
};

function townRole(t: any): NpcRole {
  const fix = ROLE_FIX[bare(t.id)];
  if (fix) return fix;
  if (t.looks.age === 'child') return 'child';
  if (t.class === 'wardum' && t.role !== 'porter') return 'slave';
  const r = TOWN_ROLE[t.role]!;
  return r === 'child' ? 'townsperson' : r;
}

/** The palette of version 1's web client (web/src/palette.ts). */
const CLOTH: Record<string, number> = {
  'wool-cream': 0xefe3c8, 'wool-brown': 0x9c8466, 'reed-dry': 0xc8b273, madder: 0x9e3b2e, ochre: 0xc08a3e,
};
const skin = (id: string) => round(0.35 + 0.5 * chance(id, 'skin'), 2);
function stature(id: string, l: Pick<Looks, 'sex' | 'age'>, factor = 1): number {
  const base = l.age === 'child' ? 1.25 : l.sex === 'f' ? 1.57 : 1.67;
  return round((base + (chance(id, 'height') - 0.5) * 0.09) * factor * (l.age === 'old' ? 0.98 : 1), 2);
}

const BUILD: Record<string, [Looks['build'], number]> = {
  lean: ['slight', 1.02], small: ['slight', 0.94], stooped: ['slight', 0.95], medium: ['medium', 1],
  tall: ['medium', 1.06], stout: ['heavy', 0.98], broad: ['heavy', 1.01],
};
const HOE_ROLES = ['farmer', 'gardener', 'labourer', 'mason'];

function townLooks(t: any, role: NpcRole): Looks {
  const k = t.looks;
  const f = k.sex === 'f';
  const age: Looks['age'] = k.age === 'youth' ? 'young' : k.age;
  const child = age === 'child';
  const [build, tall] = BUILD[k.build]!;
  const dress = ((): Looks['dress'] => {
    if (role === 'soldier') return 'soldier';
    if (role === 'priest' && k.head === 'shaven' && !f) return 'priest';
    if (child) return 'tunic';
    if (k.garment === 'robe') return f ? (k.trim ? 'shawl_dress' : 'robe') : k.trim ? 'fringed_robe' : 'robe';
    if (k.garment === 'cloak') return f ? 'shawl_dress' : 'wrap';
    if (k.garment === 'fringed_tunic') return f ? 'shawl_dress' : 'wrap';
    return k.garment; // loincloth, tunic, kilt
  })();
  const hair = ((): Looks['hair'] => {
    if (k.head === 'shaven') return 'shaven';
    if (k.head === 'hair_lock') return 'abbuttu';
    if (k.head === 'cloth') return 'covered';
    if (k.head === 'long_hair') return f ? 'braid' : 'long';
    if (f && !child) return chance(t.id, 'hair') < 0.5 ? 'bun' : 'braid';
    return 'short';
  })();
  const headgear: Looks['headgear'] =
    role === 'soldier' ? 'helmet' : k.head === 'cloth' ? (f ? 'veil' : 'turban')
    : k.head === 'headband' || k.head === 'turban' ? k.head : 'none';
  const carries = ((): Looks['carries'] => {
    if (role === 'soldier') return 'spear';
    if (role === 'watch') return 'stick';
    switch (k.carried) {
      case 'staff': case 'basket': case 'jar': case 'net': case 'tablet': case 'spear': return k.carried;
      case 'pole': return 'staff';
      case 'rope': return 'sack';
      case 'bread': return 'basket';
      case 'axe': return 'stick';
      case 'tools': return HOE_ROLES.includes(t.role) ? 'hoe' : 'none';
      default: return role === 'porter' ? 'sack' : 'none';
    }
  })();
  const looks: Looks = {
    sex: k.sex, age, skin: skin(t.id), build, height: stature(t.id, { sex: k.sex, age }, tall), hair,
    beard: !k.beard || f || child ? 'none' : age === 'old' || (age === 'adult' && chance(t.id, 'beard') < 0.4) ? 'long' : 'short',
    dress, cloth: CLOTH[k.colour]!, headgear, carries,
  };
  if (k.trim) looks.trim = CLOTH[k.trim]!;
  return looks;
}

function principalLooks(p: any, a: any): Looks {
  const l = a.looks;
  const base = { sex: p.sex as 'm' | 'f', age: (l.age ?? 'adult') as Looks['age'] };
  const looks: Looks = {
    ...base, skin: skin(p.id), build: l.build, height: l.height ?? stature(p.id, base),
    hair: l.hair ?? (l.headgear === 'turban' || l.headgear === 'cap' || l.headgear === 'helmet' ? 'short' : 'long'),
    beard: l.beard ?? 'none', dress: l.dress, cloth: CLOTH[l.cloth]!, headgear: l.headgear, carries: l.carries,
  };
  if (l.trim) looks.trim = CLOTH[l.trim]!;
  return looks;
}

/** Places where people eat, drink and pray, which are work only to those who are always there. */
const LEISURE = new Set([
  'place.cook_shop', 'place.tavern_reed_boat', 'place.gate_well', 'place.little_square',
  'place.hendursag_chapel', 'place.ninshubur_chapel',
]);

/** The one place a person is at most in the working watches, and from when to when. */
function workOf(schedule: Record<Watch, string>, role: NpcRole): Pick<PersonData, 'work' | 'hours'> {
  // Watchmen work at night when they have a night post.
  const post = schedule.night;
  if (role === 'watch' && post !== 'home' && post !== 'away') {
    return { work: post, hours: [schedule.evening === post ? 17 : 21, schedule.dawn === post ? 8 : 5] };
  }
  const count = new Map<string, number>();
  for (const w of ['morning', 'afternoon', 'dawn', 'midday'] as Watch[]) {
    const at = schedule[w];
    if (at === 'home' || at === 'away') continue;
    count.set(at, (count.get(at) ?? 0) + (LEISURE.has(at) ? 0.6 : 1));
  }
  let work: string | undefined;
  for (const [at, n] of count) if (!work || n > count.get(work)!) work = at;
  if (!work) return {};
  // The first stretch there; stepping out for one watch (to eat) does not end it.
  const on = WATCHES.map((w, i) => (w !== 'night' && schedule[w] === work ? i : -1)).filter((i) => i >= 0);
  let end = 0;
  while (end + 1 < on.length && on[end + 1]! - on[end]! <= 2) end++;
  return { work, hours: [WATCH_HOURS[WATCHES[on[0]!]!][0], WATCH_HOURS[WATCHES[on[end]!]!][1]] };
}

const words = (s: string | null) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
const grams = (s: string | null, n: number) => { const w = words(s); return w.slice(0, Math.max(0, w.length - n + 1)).map((_, i) => w.slice(i, i + n).join(' ')); };

/** Public descriptions open some entries with the title in signs ("KA.NINDA, baker of …"): drop it. */
function describe(bio: string): string {
  // Dates in descriptions ("sick until month III of Si 11") would tell what is still to come.
  return shorten(capital(plain(bio).replace(/ until month [IVX]+ of Si \d+/g, '').replace(/^[\p{Lu}₀-₉. ]{3,}, (?:"[^"]+", )?/u, '')), LINE_MAX);
}

/** Version 1 descriptions that lost words to its own clean-up, give away what is to come, or say what nobody in the street knows. */
const LINE_FIX: Record<string, string> = {
  belessunu: "Fowler's widow from Uruk, living in the reed huts; nets birds and sells them at the quay.",
  belanum: 'Unloads boats at the landing, and wears his hair long.',
  erishtum: 'The small girl of the villa.',
  amat_tillati: 'Weaves reed mats and baskets; speaks for the families from Uruk.',
  addu_tayyar: "Carries for Ahum's household and for hire at the quay.",
  abiisina: 'Went to the levy in another man\'s place; now he is in the work gang at the wall.',
  ibni_adad: "Jeweller and goldsmith of the Smiths' Alley, not long back from Larsa.",
  ikrub_el: 'Reed-cutter who lives in the Uruk huts.',
  awilatum: "Reed-cutter in the marsh; Ištar-lamassī's second man.",
};

interface Talk { barks: string[]; gossip: string[] }

function buildPeople(places: PlaceData[]): PersonData[] {
  const placeById = new Map(places.map((p) => [p.id, p]));
  const written = authored('principals');
  const out: PersonData[] = [];
  const common = (p: any, tier: PersonData['tier'], role: NpcRole, looks: Looks, line: string, district: string, talk: Talk, later: { day: number; barks: string[]; gossip: string[] }[]) => {
    // Away in every watch: either from the start until some day, or always.
    const absent = (p.schedule_overrides as any[]).filter((o) => o.place === 'away' && !o.days && o.from && dayOf(o.from) <= 1 && o.until);
    const awayUntil = WATCHES.every((w) => p.schedule[w] === 'away') ? NEVER
      : absent.length === 6 ? Math.ceil(dayOf(absent[0].until) / 30) * 30 + 1 : undefined;
    const rec: PersonData = {
      id: p.id, name: p.name, tier, role, title: plain(p.title), line, district,
      home: p.home, ...workOf(p.schedule, role), looks,
      schedule: WATCHES.map((watch) => ({ watch, at: p.schedule[watch] })),
      ...talk, ...(later.length ? { later } : {}), ...(awayUntil ? { awayUntil } : {}),
      mark: p.mark as Mark, class: CLASS[p.class]!,
    };
    out.push(rec);
  };

  // Principals: version 1 gives them no ready lines, so barks are written; what they pass on is the
  // town's rumours, as speech, with no hint which are true.
  const rumours = (v1('rumours') as any[]).filter((r) => !r.foreshadow && dayOf(r.from) <= LAST_DAY);
  const early = rumours.filter((r) => dayOf(r.from) === 1), late = rumours.filter((r) => dayOf(r.from) > 1);
  (v1('people') as any[]).forEach((p, i) => {
    const a = written[bare(p.id)];
    const pick = (from: any[], n: number) => { // the n-th rumour that is not about himself
      for (let k = 0; k < from.length; k++) { const r = from[(n + k) % from.length]; if (r.about !== p.id && r.about !== p.home) return r; }
    };
    const silent = !a.barks.length;
    const news = silent ? [] : [...new Set([pick(early, i).text, pick(early, i * 5 + 3).text] as string[])];
    const next = pick(late, i);
    common(p, 'principal', PRINCIPAL_ROLE[p.role]!, principalLooks(p, a), a.line ?? describe(p.public.bio),
      placeById.get(p.home)!.district,
      { barks: a.barks, gossip: news.map((t) => shorten(t, GOSSIP_MAX)) },
      silent ? [] : [{ day: dayOf(next.from), barks: a.barks, gossip: [shorten(next.text, GOSSIP_MAX), shorten(news[0]!, GOSSIP_MAX)] }]);
  });

  for (const t of v1('townspeople') as any[]) {
    const role = townRole(t);
    const hidden = new Set([...t.secrets.map((s: any) => s.text), t.aims ?? '', t.at_end?.text ?? '',
      ...t.beats.flatMap((b: any) => [b.situation, b.hook?.text ?? ''])].flatMap((s: string | null) => grams(s, 6)));
    const say = (s: string, max: number) => { const x = shorten(s, max); return grams(x, 6).some((g) => hidden.has(g)) ? [] : [x]; };
    const talkOf = (b: any): Talk => {
      const barks = [...new Set([...say(b.says.greet, BARK_MAX), ...say(b.says.self, BARK_MAX)])];
      if (barks.length < 2) barks.push('Health to you.');
      return { barks, gossip: say(b.says.news, GOSSIP_MAX) };
    };
    const later: ({ day: number } & Talk)[] = [];
    for (const b of t.beats.slice(1)) {
      if (dayOf(b.from) > LAST_DAY) break;
      if (b.changes.some((c: any) => c.kind === 'death' && c.person === t.id)) break;
      later.push({ day: dayOf(b.from), ...talkOf(b) });
    }
    const first = talkOf(t.beats[0]);
    const home = placeById.get(t.home)!;
    common(t, 'townsperson', role, townLooks(t, role), LINE_FIX[bare(t.id)] ?? describe(t.public.bio),
      home.district === 'south_quarter' ? home.district : bare(t.district), first, later);
  }
  return out;
}

// ───────────── goods ─────────────

/** What stands for each good in the world, and how much of it one prop holds. */
const GOODS: Record<string, { prop: PropKind; lot?: number; lotName?: string; unit?: string; animal?: AnimalKind }> = {
  'good.barley': { prop: 'sack', lot: 60, lotName: 'sack of barley' },
  'good.sesame': { prop: 'sack', lot: 60, lotName: 'sack of sesame' },
  'good.sesame_oil': { prop: 'jar', lot: 10, lotName: 'jar of sesame oil' },
  'good.ghee': { prop: 'pot', lot: 10, lotName: 'pot of ghee' },
  'good.dates': { prop: 'dates', lot: 30, lotName: 'basket of dates' },
  'good.wool': { prop: 'bundle_wool', lot: 5, lotName: 'bundle of wool' },
  'good.textile': { prop: 'cloth', unit: 'piece', lotName: 'woollen cloth' },
  'good.tin': { prop: 'ingot', lotName: 'mina of tin' },
  'good.copper': { prop: 'ingot', lot: 5, lotName: 'copper ingot' },
  'good.dried_fish': { prop: 'basket', unit: 'basket', lotName: 'basket of dried fish' },
  'good.salt': { prop: 'sack', lot: 10, lotName: 'bag of salt' },
  'good.reed_mats': { prop: 'bundle_reeds', unit: 'bundle', lotName: 'bundle of reed mats' },
  'good.bitumen': { prop: 'crate', unit: 'talent', lotName: 'talent of bitumen' },
  'good.beer': { prop: 'beer_jug', lot: 10, lotName: 'jar of beer' },
  'good.baked_brick': { prop: 'brick', lot: 5, lotName: 'stack of five bricks', unit: 'brick' },
  'good.straw_clay': { prop: 'basket', unit: 'load', lotName: 'load of straw and clay' },
  'good.carnelian': { prop: 'bowl', unit: 'string', lotName: 'string of carnelian' },
  'good.sheep': { prop: 'tablet', unit: 'head', animal: 'sheep' },
  'good.lamb': { prop: 'tablet', unit: 'head', animal: 'sheep' },
  'good.goat': { prop: 'tablet', unit: 'head', animal: 'goat' },
  'good.pig': { prop: 'tablet', unit: 'head', animal: 'pig' },
  'good.ox': { prop: 'tablet', unit: 'head', animal: 'ox' },
  'good.cow': { prop: 'tablet', unit: 'head', animal: 'ox' },
  'good.calf': { prop: 'tablet', unit: 'head', animal: 'ox' },
  'good.donkey': { prop: 'tablet', unit: 'head', animal: 'donkey' },
  'item.bread': { prop: 'bread', unit: 'loaf' },
  'item.beer_bowl': { prop: 'bowl', unit: 'bowl' },
  'item.stew': { prop: 'bowl', unit: 'bowl' },
  'item.grilled_fish': { prop: 'fish', unit: 'fish' },
  'item.onions': { prop: 'onions', unit: 'bunch' },
  'item.tunic': { prop: 'cloth' }, 'item.shawl': { prop: 'cloth' },
  'item.sandals': { prop: 'cloth', unit: 'pair' },
  'item.sleeping_mat': { prop: 'bundle_reeds' },
  'item.jar': { prop: 'storage_jar', unit: 'jar' },
  'item.copper_knife': { prop: 'ingot' }, 'item.copper_bowl': { prop: 'bowl' },
  'item.scale_weights': { prop: 'stone', unit: 'set' }, 'item.false_weights': { prop: 'stone', unit: 'set' },
  'item.cylinder_seal_cutting': { prop: 'stone', unit: 'seal' },
  'item.clay_plaque': { prop: 'tablet' },
  'item.club': { prop: 'stick' }, 'item.axe': { prop: 'stick' }, 'item.curved_sword': { prop: 'stick' },
  'item.amulet_lamma': { prop: 'stone' }, 'item.amulet_enki': { prop: 'stone' }, 'item.amulet_dead': { prop: 'stone' },
  'item.household_figurine': { prop: 'stone' },
};
/** Version 1: a man carries 5 of these units of about 5 kg. */
const CARRY_MILLI = 5000;

function buildGoods(places: PlaceData[]): GoodData[] {
  const district = new Map(places.map((p) => [p.id, p.district]));
  const sellers = new Map<string, string[]>(), buyers = new Map<string, string[]>();
  const put = (m: Map<string, string[]>, g: string, p: string) => { m.set(g, [...(m.get(g) ?? []), p]); };
  for (const p of v1('places')) for (const t of p.terms?.goods ?? []) {
    if (t.sells) put(sellers, t.good, p.id);
    if (t.buys) put(buyers, t.good, p.id);
  }
  const districts = (ps?: string[]) => [...new Set((ps ?? []).map((p) => district.get(p)!))];
  return (v1('goods') as any[]).map((g) => {
    const w = GOODS[g.id]!;
    const lot = w.lot ?? 1;
    const rec: GoodData = {
      id: g.id, name: g.name, unit: w.unit ?? (g.unit === 'count' ? 'piece' : g.unit),
      price: round(g.base_price_grains / g.price_qty, 6), prop: w.prop, mark: g.mark,
    };
    if (lot > 1) rec.lot = lot;
    if (w.lotName) rec.lotName = w.lotName;
    if (!w.animal && g.bulk_milli * lot >= CARRY_MILLI) rec.bulk = true;
    if (w.animal) rec.animal = w.animal;
    if (g.seasonal.some((s: number) => s !== 1000)) rec.season = g.seasonal.map((s: number) => s / 1000);
    const s = sellers.get(g.id), b = buyers.get(g.id);
    if (s) { rec.where = districts(s); rec.sellers = s; }
    if (b) { rec.wanted = districts(b); rec.buyers = b; }
    if (g.food) rec.food = { satiety: g.food.satiety, thirst: g.food.thirst };
    return rec;
  });
}

// ───────────── codex ─────────────

function buildCodex(): CodexEntry[] {
  const { triggers, text, replace } = authored('codex');
  return (v1('codex') as any[]).filter((c) => !c.spoiler && c.unlock !== 'ending').map((c) => {
    const key = bare(c.id);
    let body: string = text[key] ?? c.body;
    if (replace[key]) {
      const [from, to] = replace[key];
      if (!body.includes(from)) throw new Error(`${c.id}: the sentence to replace is no longer there`);
      body = body.replace(from, to);
    }
    if (!triggers[key]) throw new Error(`${c.id} has no trigger in tools/content/codex.json`);
    const [kind, ref] = triggers[key].split(' ');
    return { id: c.id, topic: c.topic, title: c.title, text: plain(body), mark: c.mark, source: plain(c.source), trigger: { kind, ref } as CodexTrigger };
  }).concat((authored('codex-v2') as any[]).map((c) => {
    // Version 2's own entries: what the 3D game shows and version 1 had no need to explain.
    const [kind, ref] = c.trigger.split(' ');
    return { id: c.id, topic: c.topic, title: c.title, text: c.text, mark: c.mark, source: c.source, trigger: { kind, ref } as CodexTrigger };
  }));
}

// ───────────── laws, calendar ─────────────

function buildLaws(): LawsData {
  return {
    ...authored('laws'),
    texts: (v1('laws') as any[]).map((l) => ({ id: l.id, citation: plain(l.citation), text: plain(l.text), mark: l.mark, source: plain(l.source) })),
  };
}

/** docs/world/calendar.md, "later …" names. */
const AKKADIAN = ['Nisannu', 'Ayyaru', 'Simānu', 'Duʾūzu', 'Abu', 'Ulūlu', 'Tašrītu', 'Araḫsamnu', 'Kislīmu', 'Ṭebētu', 'Šabāṭu', 'Addaru'];
/** Version 1's four playable days of a month and the days they stand for. */
const PLAYABLE = [0, 1, 8, 15, 22];

function buildCalendar(): CalendarData {
  const rites = new Map<string, any>(v1('rites').map((r: any) => [r.id, r]));
  const months = v1('months') as any[];
  return {
    watches: WATCHES.map((watch) => ({ watch, from: WATCH_HOURS[watch][0], to: WATCH_HOURS[watch][1] })),
    months: AKKADIAN.map((name, i) => {
      const m = months.find((x) => x.number === i + 1)!;
      const { rain_bp, cold, hot, flood, dust } = m.weather;
      return {
        number: i + 1, name, written: m.name, season: m.season, work: m.farm_work,
        weather: { text: m.weather_text, rainChance: rain_bp / 10000, cold, hot, flood, dust },
        festivals: m.festivals.map((f: any) => {
          const r = rites.get(f.rite);
          return { id: r.id, name: r.name, day: PLAYABLE[f.day], places: r.places === 'all' ? [] : r.places, public: r.public, mark: r.mark };
        }),
        mark: m.mark,
      };
    }),
  };
}

// ───────────── jobs ─────────────

const COUNT = (n: number) => (n === 30 ? 'thirty' : NUMBER[n] ?? String(n));
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** "three baskets of dried fish", as a person says it. */
const SPOKEN: Record<string, [string, string]> = {
  'good.dried_fish': ['a basket of dried fish', 'baskets of dried fish'], 'item.bread': ['a flat bread', 'flat breads'],
  'good.wool': ['a mina of wool', 'minas of wool'], 'good.lamb': ['a lamb', 'lambs'], 'item.shawl': ['a good shawl', 'good shawls'],
  'good.barley': ['a sila of barley', 'sila of barley'], 'item.beer_bowl': ['a bowl of beer', 'bowls of beer'], 'item.copper_knife': ['a copper razor', 'copper razors'],
};
function spoken(good: string, qty: number): string {
  const [one, many] = SPOKEN[good]!;
  return qty === 1 ? one : `${COUNT(qty)} ${many}`;
}
const shekels = (grains: number) => (grains === 180 ? 'a shekel' : `${NUMBER[grains / 180]} shekels`);
const ACTION: Record<string, JobData['action']> = {
  errand: 'run', find: 'run', escort: 'escort', bring: 'carry', deliver: 'carry', redeem: 'run', shelter: 'escort',
};

function buildJobs(people: PersonData[], places: PlaceData[]): JobData[] {
  const who = new Map(people.map((p) => [p.id, p]));
  const where = new Map(places.map((p) => [p.id, p]));
  const said = authored('jobs');
  const out: JobData[] = [];
  for (const j of v1('jobs') as any[]) {
    const a = said[bare(j.id)];
    const goal = j.goal?.params ?? {};
    const carry = (goal.goods ?? (goal.good ? [goal] : [])).map((g: any) => ({ good: g.good.split('|')[0], qty: g.qty }));
    const reward: JobData['reward'] = {};
    if (j.reward.grains) reward.grains = j.reward.grains;
    if (j.reward.goods) reward.goods = j.reward.goods.map((g: any) => ({ good: g.good, qty: g.qty }));
    if (j.reward.percent) reward.percent = j.reward.percent;
    const rec: JobData = {
      id: j.id, title: j.title, kind: j.mode === 'errand' ? 'errand' : 'commission', giver: j.giver, action: a.action,
      places: a.places.map(place), people: a.people.map(person), brief: a.brief, objective: a.brief[a.brief.length - 1],
      reward, fromDay: j.available ? dayOf(j.available.from) : 1, mark: j.mark,
    };
    if (carry.length) rec.carry = carry;
    if (goal.silver_grains) rec.needs = goal.silver_grains;
    out.push(rec);
  }

  /** A place as spoken: "the house of the Purifiers", "the Gate of Nanna". */
  const call = (id: string) => {
    if (id === 'spot.precinct.guard_post') return "the guard's screen on the Lane of the Oath";
    const n = where.get(id)!.name;
    return /^The /.test(n) ? lower(n) : /^(House|Temple|Chapel) /.test(n) ? `the ${lower(n)}` : n;
  };
  for (const t of v1('townspeople') as any[]) for (const b of t.beats) {
    const h = b.hook;
    if (!h || !ACTION[h.kind] || dayOf(b.from) > LAST_DAY) continue;
    const target = h.target && h.target !== t.id ? who.get(h.target) : undefined;
    const him = target?.looks.sex === 'f' ? 'her' : 'him';
    const goods = h.good ? spoken(h.good, h.qty) : '';
    const to = target ? target.name : h.place ? call(h.place) : '';
    const vary = (xs: string[]) => xs[Math.floor(chance(h.id, 'ask') * xs.length)]!;
    const ask: string[] = {
      errand: () => [`Find ${to} and speak with ${him} for me.`],
      find: () => [`Find ${to} for me.`, `Speak with ${him}. I'll hear of it.`],
      escort: () => [`Walk with me to ${to}.`, ...(h.grains ? [`${capital(NUMBER[h.grains]!)} grains, and I know the way.`] : [vary(["I'd rather not go alone.", 'Stay close. I do not like the lanes today.', 'Two are safer than one.'])])],
      bring: () => [h.place ? `Bring ${goods} to ${to}.` : `Bring me ${goods}.`, vary(["I'd go myself if I could.", 'I will remember it.', 'Today, if you can.'])],
      deliver: () => [goods ? `Take ${goods} to ${to}.` : h.grains ? `Take this silver to ${to}. ${capital(shekels(h.grains))}.` : `Take my word to ${to}.`, vary(['And be quick about it.', 'Mind how you carry it.', 'Straight there. Do not stop to talk.'])],
      redeem: () => [target ? `${capital(shekels(h.grains))} to ${to}, and it is settled.` : `${capital(shekels(h.grains))}, in my hand, and it is settled.`],
      shelter: () => ['Hide me under your roof a day or two.', 'If they ask, you never saw me.'],
    }[h.kind as string]!();
    // What they are already saying in the street leads in, unless version 1 withholds it.
    const lead = who.get(t.id)!;
    const day = dayOf(b.from);
    const talk = day === 1 ? lead : lead.later?.find((l) => l.day === day);
    const opener = talk?.gossip[0] ? shorten(talk.gossip[0], BARK_MAX) : 'You. You have an honest face.';
    const near = [h.kind === 'shelter' ? 'place.family_house' : h.place, target ? target.work ?? target.home : undefined].filter((x): x is string => !!x);
    const rec: JobData = {
      id: h.id, title: h.label, kind: 'request', giver: t.id, action: ACTION[h.kind]!,
      places: [...new Set(near)], people: target ? [target.id] : [],
      brief: [opener, ...ask].slice(0, 3), objective: plain(h.goal),
      reward: h.reward_grains ? { grains: h.reward_grains } : h.favour ? { favour: h.favour } : {},
      fromDay: day, mark: 'invented',
    };
    if (h.good) rec.carry = [{ good: h.good, qty: h.qty }];
    if (h.grains && h.kind !== 'deliver') rec.needs = h.grains;
    out.push(rec);
  }
  return out;
}

// ───────────── out ─────────────

/** One record per line, so changes read well in a diff. */
const lines = (xs: unknown[]) => `[\n${xs.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`;

/** File name → contents. */
export function convert(): Record<string, string> {
  const places = buildPlaces();
  const people = buildPeople(places);
  return {
    'people.json': lines(people),
    'goods.json': lines([...buildGoods(places), ...(authored('goods-v2') as GoodData[])]),
    'codex.json': lines(buildCodex()),
    'places.json': lines(places),
    'jobs.json': lines(buildJobs(people, places)),
    'laws.json': `${JSON.stringify(buildLaws(), null, 1)}\n`,
    'calendar.json': `${JSON.stringify(buildCalendar(), null, 1)}\n`,
  };
}

const argv: string[] = (globalThis as any).process?.argv ?? [];
if (argv[1]?.endsWith('convert-content.ts')) {
  mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, text] of Object.entries(convert())) {
    writeFileSync(OUT_DIR + name, text);
    console.log(`${name.padEnd(15)} ${(text.length / 1024).toFixed(0).padStart(5)} kB`);
  }
}
