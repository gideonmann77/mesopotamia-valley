import { PEOPLE } from './talk-people';
import { BYE, DISTRICTS, HOSTILE, ROLES, THIEF, WORK } from './talk-roles';

/**
 * What people answer when Nūr-Sîn stops them: plain data for the talk module (src/talk), which
 * imports nothing else from here. Each string is one caption, at most thirty words.
 *
 * Looking somebody up: `byPerson[person.id]` if he is named; otherwise `byRole` under his trade or
 * stall (`potter`, `weaver`, `baker`, `smith`, `demolition`, `donkeyman`, `stall:<goods>`), then his
 * age (`elder`, for the old), then his `NpcRole`. `byDistrict` adds topics for where he stands and
 * leaves its other lists empty. A list that is empty has nothing to say: go on to the next set.
 */
export interface TalkTopic {
  id: string; ask: string; say: string[]; mark: 'attested' | 'inferred' | 'invented';
  /** Only once this job is done: until the `opening` is, he does not know that his mother has died. */
  after?: string;
}
export interface TalkSet {
  greet: { warm: string[]; neutral: string[]; cold: string[]; hostile: string[] };
  topics: TalkTopic[];
  work: string[]; thief: string[]; bye: string[];
}
export interface TalkData { byPerson: Record<string, TalkSet>; byRole: Record<string, TalkSet[]>; byDistrict: Record<string, TalkSet[]> }

/** `[warm|neutral|cold|farewell, ask, answer, ask, answer …]`: see talk-people.ts. */
export type Draft = string[];
const KEY: Record<string, string> = { s: 'self', t: 'trade', n: 'place', k: 'times', r: 'rumour', f: 'family' };
const ways = (s: string | undefined) => (s ?? '').split(' / ').map((x) => x.trim()).filter(Boolean);
const role = (table: Record<string, string[]>, key: string) => table[key] ?? table['*']!;

function build([head, ...rest]: Draft, key: string | null): TalkSet {
  const [warm, neutral, cold, bye] = head!.split('|');
  const topics: TalkTopic[] = [], seen = new Map<string, number>();
  for (let i = 0; i + 1 < rest.length; i += 2) {
    const m = /^([stnkrf])(\+?):(.*)$/.exec(rest[i]!)!;
    const base = KEY[m[1]!]!, n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    const say = rest[i + 1]!, mark = say[0] === '~' ? 'inferred' : say[0] === '!' ? 'attested' : 'invented';
    const t: TalkTopic = { id: n > 1 ? `${base}.${n}` : base, ask: m[3]!, say: say.replace(/^[~!]/, '').split(' // ').flatMap(captions), mark };
    if (m[2]) t.after = 'opening';
    topics.push(t);
  }
  const none = key === null, stall = key?.startsWith('stall:') ? 'vendor' : key ?? '*';
  return {
    greet: { warm: ways(warm), neutral: ways(neutral), cold: ways(cold), hostile: none ? [] : role(HOSTILE, stall) },
    topics, work: none ? [] : role(WORK, stall), thief: none ? [] : role(THIEF, stall), bye: none ? [] : ways(bye).length ? ways(bye) : BYE['*']!,
  };
}

/** A long answer comes as two captions, parted at the sentence nearest its middle. */
export function captions(text: string, most = 26): string[] {
  if (text.split(/\s+/).length <= most) return [text];
  const s = text.match(/[^.?!]+[.?!]+["']?\s*/g) ?? [text];
  if (s.length < 2) return [text];
  const w = (x: string) => x.trim().split(/\s+/).length;
  let best = 1, off = Infinity;
  for (let i = 1; i < s.length; i++) {
    const d = Math.abs(w(s.slice(0, i).join('')) - w(s.slice(i).join('')));
    if (d < off) { off = d; best = i; }
  }
  return [s.slice(0, best).join('').trim(), s.slice(best).join('').trim()].flatMap((x) => (x === text ? [x] : captions(x, 30)));
}

/** Whose table of hostile words, work and wariness a named person uses. */
const LIKE: Record<string, string> = {
  soldier: 'abisum marduk_lamassasu rish_shamash erra_qurrad gimil_marduk habil_dadu munawwirum warad_marduk',
  scribe: 'shumi_kum ipiq_marduk shamash_nasir annum_pi_sin ilsu_ibbisu sin_ibbisu zikir_ilisu sin_semi awil_ilim lipit_ea_younger annum_pi_shamash apil_adad enlil_bani ilsu_ibni sep_sin_balitum sin_iribam_scribe nidnat_sin ah_kalla ana_pani_ilim iddin_ninsikila awiliya sin_bel_dumqi zimri_hammu',
  merchant: 'ili_ippalsam balmunamhe sin_mustal sin_remeni iddin_amurrum ea_sharrum gimil_nanaya ea_rabi adad_tillati abum_kima_ilim uri_liser nepeset_sin iddin_sin_annum_pi_ningal muzuse sin_ismeni iddin_nanaya lipit_eshtar sin_uselli_kn sin_uselli_wa',
  watch: 'eriba_sin nergal_hazir ili_remanni shulamum sin_lidish',
  priest: 'e_igidubi_isilim enamtisud urdu apil_ashnan sinni ba_amu eridu_liwwir silli_shamash lu_ninshubura apil_ilisu namti sin_magir_dublamah sin_ma_ilum silli_amurrum sin_liris sin_gimlanni ibbi_lisi ur_dukuga sin_eribam dada sin_imgur sin_tappe shamash_kinam_ide',
  child: 'pirhum damu_eribam ada aplum dumqi_ishtar erishtum dingir_mansum naramtani ipqatum sin_ibnisu kubbutija shumum_libshi simat_sin',
  porter: 'sin_liwwir yaskur_el warad_amurrum damiq_ea habil_kinum belanum appa sirum',
  boatman: 'abum_waqar beja sin_imnanni shamash_liwwir ipqu_ea shamash_bani erra_bani itti_sin_milki',
  slave: 'ahassunu amat_ninsun amat_mamu addu_tayyar kullupat ishtar_muballitat warad_ilishu',
  alewife: 'beltani lamassi', beggar: 'abi_iddinam mutum_ilum',
  vendor: 'ummi_tabat ili_turam ishtar_lamassi gemetum amat_tillati akatiya elmesum la_pishtum baya shamash_ili ea_rim_ili ibni_adad rim_adad nabi_ea ilum_nasir iltani mannashu nur_ilabrat puzur_ishtar shep_sin lu_nesaga huzalatum',
  farmer: 'ishtar_ili belessunu awilatum ikrub_el aplatum ea_kuri sin_magir_oxen amri_ilishu atanah_ili imgur_ishtar ea_bel_ili amat_shamash etellija imguya ishtar_ilum',
};
const like = new Map(Object.entries(LIKE).flatMap(([r, ids]) => ids.split(' ').map((id) => [id, r] as const)));
/** Two who would never send you off or count their spoons. */
const OWN: Record<string, Partial<TalkSet> & { hostile?: string[] }> = {
  amat_ninsun: { hostile: ['I washed you in a bowl. Do not look at me like that.'], thief: ['They are saying a thing about you at the well. I said, not my little master. Was I right?'], work: ['There is the matter of your father\'s silver. Eat first. Then we shall look in the basket.'] },
  ummi_tabat: { thief: ['They say you took something. You could have asked. I\'d have said no, but you could have asked.'] },
  beltani: { work: ['I\'ve a man in here every afternoon who won\'t pay and won\'t go. You\'re not big, but you\'re annoying. Come at two hands past noon.'] },
  habil_kinum: { work: ['Once round the gate, against my boy and his. You bring your own legs, or your own donkey. The purse is real.'] },
  marduk_lamassasu: { work: ['Somebody walks off with my bricks at night. Follow him. Don\'t catch him; you\'d only have to feed him.'] },
  annum_pi_sin: { work: ['There is a young man in the tower whom the temple would like back. Come to the storehouse by day. Do not say "temple" at the tower.'] },
  lu_ninshubura: { work: ['A jar of oil, for the ovens, through the lanes at their busiest. It holds nine sila now. I should like it to hold nine when it gets there.'] },
  ilsu_ibbisu: { work: ['One of the prisoners has my mother\'s nose. If a man knew how to speak to soldiers, there would be silver in it.'] },
  abum_waqar: { work: ['Tin. In a boat. That nobody saw. If you can row and not talk, come to the landing.'] },
  lamassani: { work: ['A neighbour\'s girl has gone off after a goat. Find the girl. The goat can look after itself.'] },
};

const byPerson: Record<string, TalkSet> = {};
for (const [id, d] of Object.entries(PEOPLE)) {
  const s = build(d, like.get(id) ?? 'townsperson'), own = OWN[id];
  if (own) { const { hostile, ...rest } = own; Object.assign(s, rest); if (hostile) s.greet.hostile = hostile; }
  byPerson[`person.${id}`] = s;
}
const many = (t: Record<string, Draft[]>, own: boolean) => Object.fromEntries(Object.entries(t).map(([k, list]) => [k, list.map((d) => build(d, own ? k : null))]));

export const TALK: TalkData = { byPerson, byRole: many(ROLES, true), byDistrict: many(DISTRICTS, false) };
export default TALK;
