import { describe, expect, it } from 'vitest';
import { convert, shorten, v1, OUT_DIR } from '../tools/convert-content';
import { readFileSync } from 'node:fs';
import type { CalendarData, CodexEntry, GoodData, JobData, LawsData, PersonData, PlaceData } from '../src/core/api';

const files = convert();
const read = <T>(name: string): T => JSON.parse(files[name]!) as T;
const people = read<PersonData[]>('people.json');
const goods = read<GoodData[]>('goods.json');
const codex = read<CodexEntry[]>('codex.json');
const places = read<PlaceData[]>('places.json');
const jobs = read<JobData[]>('jobs.json');
const laws = read<LawsData>('laws.json');
const calendar = read<CalendarData>('calendar.json');

const DISTRICTS = ['precinct', 'old_quarter', 'clergy_quarter', 'south_quarter', 'north_quarter', 'west_quarter', 'east_quarter', 'rampart', 'karum', 'fields', 'marsh', 'river'];
const ROLES = ['townsperson', 'vendor', 'porter', 'priest', 'scribe', 'child', 'beggar', 'watch', 'soldier', 'boatman', 'farmer', 'fisher', 'herder', 'slave', 'merchant', 'alewife'];
const ids = <T extends { id: string }>(xs: T[]) => new Set(xs.map((x) => x.id));
const placeIds = ids(places), personIds = ids(people), goodIds = ids(goods);

describe('converted content: files', () => {
  it('is deterministic and matches what is committed', () => {
    const again = convert();
    for (const [name, text] of Object.entries(files)) {
      expect(again[name]).toBe(text);
      expect(readFileSync(OUT_DIR + name, 'utf8'), `${name} is stale: npm run content`).toBe(text);
    }
  });
});

describe('people', () => {
  it('has every principal and townsperson once, names as in version 1', () => {
    expect(people.length).toBe(213);
    expect(personIds.size).toBe(213);
    expect(people.filter((p) => p.tier === 'principal').length).toBe(46);
    const src = new Map<string, string>([...v1('people'), ...v1('townspeople')].map((p: any) => [p.id, p.name]));
    for (const p of people) expect(p.name).toBe(src.get(p.id));
  });
  it('has valid district, role, class, home, work and schedule', () => {
    for (const p of people) {
      expect(DISTRICTS, p.id).toContain(p.district);
      expect(ROLES, p.id).toContain(p.role);
      expect(['awilum', 'muskenum', 'wardum'], p.id).toContain(p.class);
      expect(placeIds.has(p.home!), `${p.id} home ${p.home}`).toBe(true);
      if (p.work) expect(placeIds.has(p.work), `${p.id} work ${p.work}`).toBe(true);
      expect(!!p.work, p.id).toBe(!!p.hours);
      expect(p.schedule!.map((s) => s.watch)).toEqual(['dawn', 'morning', 'midday', 'afternoon', 'evening', 'night']);
      for (const s of p.schedule!) expect(s.at === 'home' || s.at === 'away' || placeIds.has(s.at), `${p.id} ${s.at}`).toBe(true);
    }
  });
  it('has valid looks', () => {
    const allowed: Record<string, unknown[]> = {
      sex: ['m', 'f'], age: ['child', 'young', 'adult', 'old'], build: ['slight', 'medium', 'heavy'],
      hair: ['shaven', 'short', 'long', 'bun', 'braid', 'abbuttu', 'covered'], beard: ['none', 'short', 'long'],
      dress: ['kilt', 'wrap', 'robe', 'fringed_robe', 'shawl_dress', 'tunic', 'loincloth', 'soldier', 'priest'],
      headgear: ['none', 'cap', 'headband', 'turban', 'helmet', 'veil'],
      carries: ['none', 'staff', 'spear', 'stick', 'basket', 'jar', 'tablet', 'sack', 'net', 'hoe'],
    };
    for (const p of people) {
      const l = p.looks as Record<string, any>;
      for (const [k, vs] of Object.entries(allowed)) expect(vs, `${p.id}.${k}=${l[k]}`).toContain(l[k]);
      expect(Number.isInteger(l.cloth) && l.cloth > 0 && l.cloth <= 0xffffff, p.id).toBe(true);
      expect(l.skin >= 0 && l.skin <= 1, p.id).toBe(true);
      expect(l.height > 0.7 && l.height < 1.95, `${p.id} ${l.height}`).toBe(true);
      if (l.sex === 'f' || l.age === 'child') expect(l.beard, p.id).toBe('none');
    }
  });
  it('speaks in short lines', () => {
    const seen = people.filter((p) => (p.awayUntil ?? 0) < 1000);
    for (const p of seen) {
      expect(p.line.length, p.id).toBeLessThanOrEqual(160);
      expect(p.line, `${p.id}: dated or broken line`).not.toMatch(/Si 1\d|,,|\b(of|in|and)\.$/);
      expect(p.line, p.id).toMatch(/[.!?"”]$/);
      expect(p.barks.length, p.id).toBeGreaterThanOrEqual(2);
      expect(p.gossip.length, p.id).toBeGreaterThanOrEqual(1);
      for (const t of [p, ...(p.later ?? [])]) {
        for (const b of t.barks) { expect(b.length, `${p.id}: ${b}`).toBeLessThanOrEqual(90); expect(b).toMatch(/[.!?]['"”]?$/); }
        for (const g of t.gossip) expect(g.length, `${p.id}: ${g}`).toBeLessThanOrEqual(140);
      }
    }
  });
});

describe('goods', () => {
  it('adds a fresh fish of version 2, dearer once it is grilled', () => {
    const raw = goods.find((g) => g.id === 'item.raw_fish')!, grilled = goods.find((g) => g.id === 'item.grilled_fish')!;
    expect(raw.price).toBeLessThan(grilled.price);
    expect(raw.food).toBeUndefined();
    expect(raw.buyers!.length).toBeGreaterThan(0);
  });
  it('has all 48 of version 1 at their prices, and one more', () => {
    expect(goods.length).toBe(49);
    for (const g of v1('goods') as any[]) {
      expect(goods.find((x) => x.id === g.id)!.price).toBeCloseTo(g.base_price_grains / g.price_qty, 6);
    }
    for (const g of goods) {
      expect(g.price * (g.lot ?? 1), g.id).toBeGreaterThanOrEqual(1);
      if (g.season) expect(g.season.length).toBe(12);
      for (const d of [...(g.where ?? []), ...(g.wanted ?? [])]) expect(DISTRICTS).toContain(d);
      for (const p of [...(g.sellers ?? []), ...(g.buyers ?? [])]) expect(placeIds.has(p)).toBe(true);
    }
  });
});

describe('codex', () => {
  const V2 = ['twenty_squares', 'slings', 'wrestling', 'proverbs', 'plaques', 'towing', 'house_breaking', 'alewife_duty'].map((x) => `codex.${x}`);
  it('has version 2\'s own entries: two to four plain sentences, marked and sourced', () => {
    for (const id of V2) {
      const e = codex.find((c) => c.id === id);
      expect(e, id).toBeDefined();
      expect(['attested', 'inferred', 'invented'], id).toContain(e!.mark);
      expect(e!.source!.length, id).toBeGreaterThan(20);
      expect(e!.text.length, id).toBeLessThan(420);
    }
    expect(new Set(codex.map((c) => c.id)).size).toBe(codex.length);
  });
  it('leaves out the ending and gives every other entry a way to be found', () => {
    const src = v1('codex') as any[];
    expect(src.filter((c) => !c.spoiler && c.unlock !== 'ending').length).toBe(139);
    expect(codex.length).toBe(139 + V2.length);
    const occasions = ['roof', 'roof_other', 'enter_house', 'pay', 'purchase', 'sale', 'job_done', 'boat', 'ride', 'swim', 'sleep', 'arrest', 'trespass', 'theft', 'strike', 'heat', 'night', 'dawn', 'spoken', 'passing'];
    const anchors = ['stall', 'mooring', 'hitch', 'stand', 'seat', 'well', 'oven', 'shrine', 'gate_post', 'bed', 'work', 'ladder', 'prop_cluster', 'tree', 'fire', 'game_board'];
    for (const c of codex) {
      expect(c.text).not.toMatch(/\*/);
      const { kind, ref } = c.trigger!;
      const at = `${c.id} ${kind} ${ref}`;
      if (kind === 'enter_district') expect(DISTRICTS, at).toContain(ref);
      else if (kind === 'enter_place') expect(placeIds.has(ref!), at).toBe(true);
      else if (kind === 'meet') expect(personIds.has(ref!), at).toBe(true);
      else if (kind === 'do' || kind === 'start') expect(occasions, at).toContain(ref);
      else if (ref!.startsWith('anchor:')) expect(anchors, at).toContain(ref!.slice(7));
      else if (ref!.startsWith('role:')) expect(ROLES, at).toContain(ref!.slice(5));
      else expect(placeIds.has(ref!) || personIds.has(ref!), at).toBe(true);
    }
  });
  it('follows version 1 where it named a first entry or meeting', () => {
    for (const c of v1('codex') as any[]) {
      const m = /^first_(enter|meet):(.*)$/.exec(c.unlock);
      if (!m || c.spoiler) continue;
      const t = codex.find((x) => x.id === c.id)!.trigger!;
      expect(t, c.id).toEqual({ kind: m[1] === 'enter' ? 'enter_place' : 'meet', ref: m[2] });
    }
  });
});

describe('places, laws, calendar, jobs', () => {
  it('has 55 places and 253 spots with positions', () => {
    expect(places.filter((p) => p.kind !== 'spot').length).toBe(55);
    expect(places.filter((p) => p.kind === 'spot').length).toBe(253);
    for (const p of places) {
      expect(DISTRICTS).toContain(p.district);
      expect(p.blurb.length, p.id).toBeGreaterThan(5);
      expect(Math.abs(p.x) <= 55 && Math.abs(p.z) <= 38.5, p.id).toBe(true);
    }
  });
  it('has a tariff for every crime', () => {
    const covered = new Set(laws.penalties.flatMap((p) => p.crimes));
    for (const c of ['theft', 'damage', 'shove', 'assault', 'trespass', 'sacrilege', 'animal_theft', 'boat_theft', 'evading', 'smuggling']) expect(covered.has(c as any), c).toBe(true);
    expect(laws.texts.length).toBe(45);
    for (const p of laws.penalties) if (p.basis === 'value') expect(p.multiple).toBeGreaterThan(0);
  });
  it('has twelve months with Akkadian names', () => {
    expect(calendar.months.map((m) => m.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(calendar.months[7]!.name).toBe('Araḫsamnu');
    expect(calendar.months[7]!.written).toBe('APIN.DU₈.A');
    for (const m of calendar.months) {
      for (const f of m.festivals) { expect([1, 8, 15, 22]).toContain(f.day); for (const p of f.places) expect(placeIds.has(p)).toBe(true); }
      expect(m.festivals.some((f) => f.day === 15)).toBe(true);
    }
  });
  it('has the 33 jobs and the action-friendly requests, briefed in short lines', () => {
    expect(jobs.filter((j) => j.kind === 'commission').length).toBe(20);
    expect(jobs.filter((j) => j.kind === 'errand').length).toBe(13);
    expect(jobs.filter((j) => j.kind === 'request').length).toBe(77); // 79 in version 1, less two of the last months
    expect(ids(jobs).size).toBe(jobs.length);
    for (const j of jobs) {
      expect(personIds.has(j.giver), j.id).toBe(true);
      for (const p of j.places) expect(placeIds.has(p), `${j.id} ${p}`).toBe(true);
      for (const p of j.people) expect(personIds.has(p), `${j.id} ${p}`).toBe(true);
      expect(j.brief.length >= 2 && j.brief.length <= 3, j.id).toBe(true);
      for (const l of j.brief) expect(l.length, `${j.id}: ${l}`).toBeLessThanOrEqual(90);
      for (const c of j.carry ?? []) expect(goodIds.has(c.good), j.id).toBe(true);
      expect(['chase', 'tail', 'carry', 'retrieve', 'escort', 'run', 'race', 'brawl']).toContain(j.action);
    }
  });
});

describe('nothing hidden gets out', () => {
  const FORBIDDEN = ['note', 'secrets', 'aims', 'knows', 'traits', 'at_end', 'ties', 'voice', 'variants', 'truth_weights', 'clues', 'spoiler', 'situation', 'foreshadow', 'true', 'consequence', 'household', 'rebel_associate', 'flight', 'market_depth', 'documented', 'unlock', 'who', 'risk'];
  it('has no forbidden keys', () => {
    const walk = (v: unknown, path: string) => {
      if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) {
        if (!(path === 'laws.json' && k === 'note')) expect(FORBIDDEN, `${path}.${k}`).not.toContain(k);
        walk(x, `${path}.${k}`);
      }
    };
    for (const [name, text] of Object.entries(files)) walk(JSON.parse(text), name);
  });
  it('contains no run of seven words from a secret, an aim, a hidden truth, a fate or a withheld note', () => {
    const N = 7;
    const words = (s?: string | null) => (s ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
    const strings: string[] = [];
    const collect = (v: unknown) => {
      if (typeof v === 'string') strings.push(v);
      else if (v && typeof v === 'object') Object.values(v).forEach(collect);
    };
    // Law text and the codex are public in version 1; everything else is scanned whole.
    for (const n of ['people.json', 'places.json', 'jobs.json', 'goods.json']) collect(read(n));
    const out = new Set<string>();
    for (const s of strings) { const w = words(s); for (let i = 0; i + N <= w.length; i++) out.add(w.slice(i, i + N).join(' ')); }
    const hidden: string[] = [];
    for (const p of [...v1('people'), ...v1('townspeople')] as any[]) {
      hidden.push(...p.secrets.map((s: any) => s.text), p.aims ?? '', p.at_end?.text ?? '');
      for (const b of p.beats ?? []) hidden.push(b.situation, b.hook?.text ?? '');
    }
    for (const j of v1('jobs') as any[]) hidden.push(...Object.values(j.variants ?? {}) as string[], j.note ?? '', ...(j.clues ?? []).flatMap((c: any) => Object.values(c.texts ?? {}) as string[]));
    for (const c of (v1('codex') as any[]).filter((x) => x.spoiler)) hidden.push(c.body);
    // What version 1 itself shows the player, and phrases read one by one and found harmless
    // (a street's name, an idiom, news a boatman tells openly).
    const open: string[] = [
      'on the last day of the month', 'by the life of the king it is', 'the wall of the ladies burial ground',
      'to the lane of the oven men', 'at Larsa in a goldsmith s house', 'house on the lane of the booths', 'the elders at the gate of Nanna',
    ];
    for (const p of [...v1('people'), ...v1('townspeople')] as any[]) {
      open.push(...Object.values(p.public) as string[]);
      for (const b of p.beats ?? []) if (b.hook) open.push(b.hook.label, b.hook.goal);
    }
    open.push(...v1('jobs').map((j: any) => j.claim_text), ...v1('rumours').map((r: any) => r.text), ...v1('spots').map((x: any) => x.what));
    for (const s of open) { const w = words(s); for (let i = 0; i + N <= w.length; i++) out.delete(w.slice(i, i + N).join(' ')); }
    const leaks: string[] = [];
    for (const h of hidden) { const w = words(String(h)); for (let i = 0; i + N <= w.length; i++) { const g = w.slice(i, i + N).join(' '); if (out.has(g)) leaks.push(g); } }
    expect([...new Set(leaks)]).toEqual([]);
  });
});

describe('shorten', () => {
  it('keeps whole sentences that fit, else cuts at a clause', () => {
    expect(shorten('One. Two. Three is long.', 9)).toBe('One. Two.');
    expect(shorten('A first clause, and then a great deal more', 20)).toBe('A first clause.');
    expect(shorten('Short', 20)).toBe('Short.');
  });
});
