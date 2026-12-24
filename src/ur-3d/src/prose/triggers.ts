import type { CityApi, CityPlan, Watch } from '../core/api';

/** Every deed, sight, hour and standing that can call up a line, so that the tests can hold the data to them. */
export const DEEDS = ['theft', 'roof', 'roof_other', 'ride', 'boat', 'swim', 'night', 'arrest', 'beaten', 'sacrilege', 'trespass', 'shove', 'strike', 'break', 'buy', 'sell', 'squares_won', 'squares_lost', 'race_won', 'range_won', 'job_done', 'job_failed', 'grabbed', 'loose', 'bribe', 'down', 'sleep', 'festival', 'donkey_own', 'mapped', 'rich', 'poor'] as const;
export type Deed = (typeof DEEDS)[number];
export const EVENTS = ['judged', 'down', 'night', 'nightout', 'roofs', 'boat', 'rich', 'heat'] as const;
export const HOURS = ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'night', 'deep'] as const;
export const MOONS = ['new', 'half', 'full', 'dark'] as const;
export const WEATHERS = ['rain', 'mud', 'cold', 'heat', 'clear'] as const;
export const IDLE_SPOTS = ['roof', 'home', 'water', 'market', 'tavern', 'shrine', 'dark', 'heights', 'any'] as const;
/** Silver-changed says why: these are the reasons that are deeds. */
export const WHY: Record<string, Deed> = { 'won on the squares': 'squares_won', 'the pot': 'race_won', 'won from the boys': 'range_won', 'a gift to the watchman': 'bribe', 'goods from a stall': 'buy' };

export const hourName = (h: number): (typeof HOURS)[number] | null => (h >= 5 && h <= 7 ? 'dawn' : h >= 8 && h <= 10 ? 'morning' : h === 12 || h === 13 ? 'noon' : h >= 15 && h <= 16 ? 'afternoon' : h >= 18 && h <= 19 ? 'dusk' : h >= 21 && h <= 23 ? 'night' : h >= 1 && h <= 3 ? 'deep' : null);
export const watchAt = (h: number): Watch => (h < 5 || h >= 21 ? 'night' : h < 7 ? 'dawn' : h < 11 ? 'morning' : h < 14 ? 'midday' : h < 18 ? 'afternoon' : 'evening');
export const moonName = (age: number): (typeof MOONS)[number] | null => (age < 2 ? 'new' : age >= 6 && age < 9 ? 'half' : age >= 13 && age < 17 ? 'full' : age > 27.5 ? 'dark' : null);

export interface Sight { id: string; x: number; y: number; z: number; range: number }
/** The great things and where to look for them, taken from the plan. Water is seen by looking along the ground (system.ts). */
export function sights(city: CityApi): Sight[] {
  const p = city.plan, out: Sight[] = [];
  const mark = (id: string, place: string, lift: number, range: number) => {
    const l = p.landmarks.find((x) => x.place === place || x.id === place) ?? p.anchors.find((a) => a.place === place);
    if (l) out.push({ id, x: l.x, y: l.y + lift, z: l.z, range });
  };
  const named = (id: string, name: string, lift: number, range: number) => { const b = p.buildings.find((x) => x.name === name); if (b) out.push({ id, x: b.x, y: b.baseY + b.height + lift, z: b.z, range }); };
  named('ziggurat', 'Etemenniguru, the ziggurat of Nanna', -1, 480);
  mark('gipar', 'place.ningal_temple', 5, 80);
  mark('great_gate', 'place.great_gate', 6, 110);
  mark('enki_temple', 'place.enki_temple', 5, 130);
  mark('karum', 'place.boat_landing', 2, 110);
  named('ehursag', 'The Ehursag', 0, 90);
  for (const b of p.wall.breaches) out.push({ id: 'breach', x: b.x, y: city.heightAt(b.x, b.z) + 2, z: b.z, range: 70 });
  for (const a of p.anchors) if (a.kind === 'oven' && a.what === 'brick_kiln') out.push({ id: 'kilns', x: a.x, y: a.y + 2.5, z: a.z, range: 80 });
  const w = p.wall.line;
  for (let i = 0; i < w.length; i += 2) out.push({ id: 'wall', x: w[i]!.x, y: city.heightAt(w[i]!.x, w[i]!.z) + 3, z: w[i]!.z, range: 75 });
  return out;
}
/** Which sight a body of water is. */
export const waterSight = (id: string): string | null => (/^(north|west)_harbour$/.test(id) || id === 'river' || id === 'canal' ? id : id.startsWith('marsh') ? 'marsh' : null);
export const SIGHTS = ['ziggurat', 'gipar', 'great_gate', 'enki_temple', 'karum', 'ehursag', 'breach', 'kilns', 'wall', 'north_harbour', 'west_harbour', 'river', 'canal', 'marsh'] as const;

const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Whether a trigger could ever fire in this city: null, or what is wrong with it. */
export function unknown(trigger: string, plan: CityPlan, more: { people: Set<string>; jobs: Set<string>; feasts: Set<string>; standings: readonly string[] }): string | null {
  const i = trigger.indexOf(':'), kind = i < 0 ? trigger : trigger.slice(0, i), v = trigger.slice(i + 1);
  const one = (l: readonly string[]) => (l.includes(v) ? null : `${kind} ${v}?`);
  const quarters = plan.districts.map((d) => d.id as string);
  switch (kind) {
    case 'district': return one(quarters);
    case 'place': return plan.buildings.some((b) => b.place === v) || plan.anchors.some((a) => a.place === v) || plan.landmarks.some((l) => l.place === v) ? null : `no place ${v}`;
    case 'name': return one(plan.buildings.map((b) => b.name ?? ''));
    case 'kind': { const [k, d] = v.split('@'); return plan.buildings.some((b) => b.kind === k && (!d || b.district === d)) ? null : `no ${v}`; }
    case 'street': return one(plan.edges.map((e) => e.name ?? ''));
    case 'water': return one(plan.water.map((w) => w.id));
    case 'gate': return one(plan.wall.gates.map((g) => g.id));
    case 'breach': return plan.wall.breaches.length ? null : 'no breach';
    case 'see': return one(SIGHTS); case 'do': return one(DEEDS); case 'hour': return one(HOURS); case 'moon': return one(MOONS); case 'weather': return one(WEATHERS);
    case 'month': return Number(v) >= 1 && Number(v) <= 12 ? null : `month ${v}`;
    case 'heat': return one(['1', 'over2', 'over3', 'over4', 'over5']);
    case 'idle': return one([...quarters, ...IDLE_SPOTS]);
    case 'him': return one(more.standings);
    case 'overheard': return v === '*' || v.split(',').every((q) => quarters.includes(q)) ? null : `overheard ${v}`;
    case 'event': return one(EVENTS); case 'wake': return null;
    case 'day': return /^\d+-\d+$/.test(v) ? null : `day ${v}`;
    case 'job': return more.jobs.has(v) ? null : `no job ${v}`;
    case 'feast': return more.feasts.has(v) ? null : `no feast ${v}`;
    case 'read': return null; // held to the plan by place.ts and its tests
    default: return `unknown trigger ${trigger}`;
  }
}
export { flat };
