import type { Looks, NpcRole, PersonData } from '../../core/api';
import { hash32, rng, type Rng } from '../../core/rng';

/**
 * Invented people: neighbours to fill the lanes round the named cast, the watch and the
 * soldiers, and a stand-in cast for when no content is loaded. Every name is of an ordinary
 * Old Babylonian type (docs/world/protagonist.md "attested type"); none is an attested man.
 */
const GODS = ['Sîn', 'Šamaš', 'Adad', 'Ea', 'Ištar', 'Erra', 'Ningal', 'Nabium', 'Išhara', 'Lamassī'];
const MEN_FIRST = ['Warad', 'Ipqu', 'Šēp', 'Ibbi', 'Iddin', 'Šū', 'Mār', 'Etel-pī', 'Tarībat', 'Lipit', 'Gimil', 'Kurub'];
const MEN_LAST = ['iddinam', 'gāmil', 'erībam', 'nāṣir', 'išmeanni', 'imguranni', 'šēmi', 'māgir', 'muballiṭ', 'bēl-aplim', 'tajjār', 'šarrum', 'lītir', 'ašarēd'];
const MEN_SHORT = ['Iddatum', 'Tarībum', 'Hunābum', 'Sukkallum', 'Šallūrum', 'Yarhamum', 'Zababum', 'Qīšatum', 'Hāṣibum', 'Šumum-libši', 'Mannum-balu-ilišu', 'Ilī-tappê', 'Ilī-awīlī', 'Aḫum-waqar', 'Aḫūšunu'];
const SUMERIAN = ['Ur-Nanna', 'Lu-Nanna', 'Ku-Nanna', 'Ur-Ningal', 'Lu-Ninšubur', 'Ur-Utu', 'Lu-Inanna', 'Nanna-tum', 'Ur-Kesh', 'Lu-Enki', 'Ur-Šulpae', 'Nanna-kiag'];
const WOMEN_FIRST = ['Amat', 'Erišti', 'Šāt', 'Narāmti', 'Ṣilli', 'Mārat', 'Taddin', 'Ana'];
const WOMEN_SHORT = ['Bēltāni', 'Ahātum', 'Lamassatum', 'Tabni-Ištar', 'Waqartum', 'Rībatum', 'Šīmat-Ištar', 'Damiqtum', 'Naramtum', 'Ištar-ummī', 'Ningal-ummī', 'Ahassunu', 'Mīšaratum', 'Ummī-ṭābat', 'Bēlti-rēmenni', 'Šerikta', 'Kunnutum', 'Tarām-Ur'];
/** Names the player may bear (docs/world/protagonist.md); nobody else has them. */
const TAKEN = new Set(['Nūr-Sîn', 'Ibni-Amurrum', 'Nūr-Amurrum', 'Iddin-Šamaš', 'Ibni-Šamaš', 'Nūr-ilišu', 'Šamaš-ēriš', 'Puzur-Sîn', 'Awīl-Šamaš', 'Nanna-mansum']);

function name(r: Rng, sex: 'm' | 'f'): string {
  const god = r.pick(GODS);
  if (sex === 'f') return r.chance(0.5) ? r.pick(WOMEN_SHORT) : `${r.pick(WOMEN_FIRST)}-${god}`;
  const k = r();
  if (k < 0.42) return `${god}-${r.pick(MEN_LAST)}`;
  if (k < 0.72) return `${r.pick(MEN_FIRST)}-${god}`;
  return k < 0.88 ? r.pick(MEN_SHORT) : r.pick(SUMERIAN);
}

/** A name nobody in `used` has; when the well runs dry, "X son of Y" as the tablets do it. */
export function freshName(r: Rng, sex: 'm' | 'f', used: Set<string>): string {
  for (let i = 0; i < 12; i++) {
    const n = name(r, sex);
    if (!used.has(n) && !TAKEN.has(n)) { used.add(n); return n; }
  }
  for (;;) {
    const n = `${name(r, sex)}, ${sex === 'f' ? 'daughter' : 'son'} of ${name(r, 'm')}`;
    if (!used.has(n)) { used.add(n); return n; }
  }
}

/** Mostly undyed wool, some ochre and madder, a little strong colour (bible §6). */
const CLOTH = [0xd9cdb0, 0xcdbf9f, 0xe3dac4, 0xb9a684, 0xa08c6d, 0x8a7a66, 0xc7b68e, 0xb98a4e, 0xa9643f, 0x9c4a35, 0x6f7a86];

export function looksFor(r: Rng, role: NpcRole, sex: 'm' | 'f', age: Looks['age']): Partial<Looks> {
  const l: Partial<Looks> = {
    sex, age, skin: r.range(0.35, 0.8), build: r.pick(['slight', 'medium', 'medium', 'heavy']),
    cloth: r.pick(CLOTH), trim: r.pick([0x8f4a32, 0xb98a4e, 0x6b4a35, 0x59656f]), carries: 'none',
  };
  l.height = age === 'child' ? r.range(1.08, 1.35) : sex === 'f' ? r.range(1.5, 1.63) : r.range(1.58, 1.76);
  if (sex === 'f') { l.hair = r.pick(['long', 'bun', 'braid']); l.beard = 'none'; l.dress = r.pick(['shawl_dress', 'wrap', 'shawl_dress']); l.headgear = r.pick(['headband', 'none', 'veil']); return l; }
  if (age === 'child') { l.hair = 'short'; l.beard = 'none'; l.dress = r.pick(['loincloth', 'kilt', 'tunic']); return l; }
  l.hair = r.pick(['short', 'short', 'long']); l.beard = r.pick(['none', 'short', 'long']);
  l.dress = r.pick(['kilt', 'wrap', 'wrap', 'tunic']); l.headgear = r.pick(['none', 'none', 'cap', 'headband', 'turban']);
  switch (role) {
    case 'porter': case 'slave': case 'farmer': case 'fisher': case 'boatman':
      l.dress = r.pick(['loincloth', 'kilt']); if (role === 'slave') l.hair = 'abbuttu'; break;
    case 'priest': l.hair = 'shaven'; l.beard = 'none'; l.dress = 'priest'; l.cloth = 0xefe8d6; l.headgear = 'none'; break;
    case 'merchant': l.dress = 'fringed_robe'; break;
    case 'soldier': l.dress = 'soldier'; l.headgear = 'helmet'; l.carries = 'spear'; l.build = 'heavy'; break;
    case 'watch': l.dress = 'kilt'; l.headgear = 'cap'; l.carries = 'stick'; break;
  }
  return l;
}

const BARKS = [
  'I am well. Do not worry.', "Don't you know that I have nobody but you?", 'Last year thieves broke into my house and took everything I had.',
  'My partner is blaming me for everything.', 'If you want to take them, take them. If not, go away!', 'This is nice! Oh, very nice.',
  'The canal wants dredging.', 'Barley is dear this month.', 'Mind the step there.', 'Hot already.',
  'Have you paid your rent? Nor have I.', 'The plaster will not last another rain.', 'Praise be to Nanna.',
];
const GOSSIP = [
  'They are pulling down the wall by the breach. Basket by basket.', "The General's men drink on credit. Whose credit?",
  'My neighbour has raised her threshold again. Now the street drains into my house.', 'Two families from our lane have gone north. They left the door sealed.',
  'The river is lower than my father ever saw it.', 'He swore it before the god, and he was lying. We shall see.',
  'The temple is buying oil. Someone will get rich.', 'They found him asleep in the reeds with the net round his feet.',
  'She lends barley at harvest and wants silver back.', 'Nobody asks for the governor any more. You ask for the General.',
];

function make(r: Rng, id: string, role: NpcRole, sex: 'm' | 'f', age: Looks['age'], district: string, used: Set<string>): PersonData {
  return {
    id, name: freshName(r, sex, used), tier: 'townsperson', role, line: '', district,
    looks: looksFor(r, role, sex, age),
    barks: [r.pick(BARKS), r.pick(BARKS)], gossip: [r.pick(GOSSIP), r.pick(GOSSIP)],
    mark: 'invented', class: role === 'slave' ? 'wardum' : role === 'merchant' || role === 'priest' ? 'awilum' : 'muskenum',
  };
}

type Mix = [NpcRole, number][];
const CITY_MIX: Mix = [['townsperson', 40], ['porter', 12], ['child', 13], ['vendor', 9], ['merchant', 4], ['scribe', 4], ['slave', 6], ['beggar', 2], ['priest', 3], ['farmer', 4], ['fisher', 3]];
const MIX_BY_DISTRICT: Record<string, Mix> = {
  karum: [['boatman', 25], ['porter', 40], ['merchant', 12], ['vendor', 8], ['scribe', 8], ['townsperson', 7]],
  fields: [['farmer', 75], ['herder', 15], ['child', 10]],
  marsh: [['fisher', 85], ['child', 15]],
  precinct: [['priest', 45], ['scribe', 20], ['slave', 15], ['porter', 10], ['townsperson', 10]],
};

function pickRole(r: Rng, mix: Mix): NpcRole {
  let k = r() * mix.reduce((s, m) => s + m[1], 0);
  for (const [role, w] of mix) if ((k -= w) < 0) return role;
  return mix[0]![0];
}

/** Neighbours who live in the city beside the named cast. */
export function fillerCast(n: number, districts: string[], usedNames: Set<string>, seed: number, prefix = 'neighbour', only?: NpcRole): PersonData[] {
  const used = new Set(usedNames), out: PersonData[] = [];
  for (let i = 0; i < n; i++) {
    const r = rng(hash32(seed, prefix, i));
    const d = districts[i % districts.length]!;
    const role = only ?? pickRole(r, MIX_BY_DISTRICT[d] ?? CITY_MIX);
    const age: Looks['age'] = role === 'child' ? 'child' : r.pick(['young', 'adult', 'adult', 'old']);
    const woman = role === 'townsperson' ? 0.62 : role === 'child' || role === 'slave' ? 0.45 : role === 'vendor' ? 0.35 : 0;
    out.push(make(r, `${prefix}.${i}`, role, r.chance(woman) ? 'f' : 'm', age, d, used));
  }
  return out;
}

/** When no content is loaded: the whole cast is invented. */
export function placeholderCast(n: number, districts: string[], seed: number): PersonData[] {
  return fillerCast(n, districts, new Set(), seed, 'placeholder');
}

/** A watchman or soldier. */
export function guard(role: 'watch' | 'soldier', id: string, district: string, used: Set<string>, seed: number): PersonData {
  const r = rng(hash32(seed, id));
  const p = make(r, id, role, 'm', r.pick(['young', 'adult', 'adult']), district, used);
  p.barks = role === 'watch'
    ? ['Move along.', 'The ward sleeps better when you walk slower.', 'I have my eye on this lane.']
    : ["Make way for the General's men.", 'Keep off the wall.', 'Nothing to see at the gate.'];
  p.gossip = role === 'watch'
    ? ['The overseer wants a name for every broken jar.', 'Somebody has been on the roofs again.']
    : ['We were promised land. We got a tent and barley.', 'The General counts the spears every evening.'];
  return p;
}
