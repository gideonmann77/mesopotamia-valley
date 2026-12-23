import type { AnimalKind, District, Vec3 } from '../core/api';
import { hash32 } from '../core/rng';
import { clamp, smooth } from './dsp';
import type { Mixer } from './mixer';
import { wetness, type Place } from './spatial';

/** Everything the soundscape needs to know about where and when the listener is: plain data. */
export interface Scene {
  ear: Vec3;
  hour: number;
  place: Place;
  kind: District['kind'] | null;
  /** Metres above the ground. */
  up: number;
  /** People awake within 25 m. */
  crowd: number;
  /** Nearest open water, nearest reeds. */
  water: { at: Vec3; d: number; river: boolean } | null;
  marsh: { at: Vec3; d: number } | null;
  /** Working places near by and the sound of each. */
  sites: { id: string; sound: string; at: Vec3 }[];
  fires: Vec3[];
  /** Sellers at their stalls, with their cry. */
  sellers: { sound: string; at: Vec3 }[];
  /** Houses near by (quern, loom and child are heard from them). */
  houses: Vec3[];
  schools: Vec3[];
  quays: Vec3[];
  animals: { kind: AnimalKind; at: Vec3 }[];
  /** Where the temple's drum and singer are heard from. */
  temple: Vec3;
  /** 0 calm … 1 hunted. */
  tension: number;
}

/** How busy the city is by the hour, 0..1: up at first light, slack at noon, done soon after dusk. */
export function bustle(h: number): number {
  return clamp(smooth(4.8, 7.5, h) * (1 - 0.35 * smooth(11.5, 12.8, h) * (1 - smooth(13.8, 15.5, h))) * (1 - 0.88 * smooth(17.8, 20.6, h)) + (h < 4.8 ? 0.02 : 0) - 0.1 * smooth(21, 23, h), 0.02, 1);
}
export const night = (h: number) => clamp(smooth(18.6, 20, h) + 1 - smooth(4.6, 5.8, h), 0, 1);
export const dawn = (h: number) => smooth(4.7, 5.6, h) * (1 - smooth(7.4, 9, h));
export const dusk = (h: number) => smooth(17.2, 18.3, h) * (1 - smooth(19.3, 20.2, h));

export interface Beds { wind: number; reeds: number; city: number; murmur: number; water: number; river: number; crickets: number }
/** Levels of the always-there layers, before distance. */
export function levels(s: Scene): Beds {
  const b = bustle(s.hour), n = night(s.hour), open = 1 - s.place.enclosure, inTown = s.kind === 'quarter' || s.kind === 'precinct' || s.kind === 'quay' || s.kind === 'harbour' || s.place.density > 0.2;
  const indoors = s.place.space === 'room' ? 0.45 : 1;
  return {
    wind: (0.16 + 0.5 * open + 0.35 * clamp(s.up / 25, 0, 1)) * indoors,
    reeds: 0.9 * indoors,
    city: (inTown ? 0.35 + 0.65 * s.place.density : 0.22) * b * indoors,
    murmur: clamp(s.crowd / 22, 0, 1) * (0.25 + 0.75 * b) * indoors,
    water: 0.9 * indoors, river: 0.9 * indoors,
    crickets: n * (s.kind === 'fields' || s.kind === 'marsh' || s.kind === 'grove' || s.kind === 'river' ? 1 : 0.3 * (1 - s.place.density)) * indoors,
  };
}

/** Where a passing sound is put. */
type Spot = 'near' | 'mid' | 'far' | 'house' | 'school' | 'quay' | 'water' | 'marsh';
/** How often each passing sound is heard, in times per second, and where from. */
export function rates(s: Scene): [string, number, Spot][] {
  const b = bustle(s.hour), n = night(s.hour), am = dawn(s.hour), pm = dusk(s.hour), day = 1 - n;
  const country = s.kind === 'fields' || s.kind === 'grove' || s.kind === 'marsh' || s.kind === 'river', built = s.place.density;
  const wet = s.marsh && s.marsh.d < 70 ? 1 : s.water && s.water.d < 45 ? 0.5 : 0;
  const has = (k: AnimalKind) => s.animals.some((a) => a.kind === k);
  return [
    ['sparrow', 0.5 * am + 0.12 * day + 0.12 * pm, 'near'],
    ['dove', 0.14 * am + 0.045 * day, 'near'],
    ['dog_bark', (0.012 * day + 0.07 * n) * (0.3 + built), 'far'],
    ['donkey_bray', has('donkey') ? 0 : 0.014 * day + 0.01 * am, 'far'],
    ['jackal', country || built < 0.15 ? 0.018 * n : 0.004 * n, 'far'],
    ['frog', wet * (0.9 * n + 0.15 * pm), s.marsh && s.marsh.d < 70 ? 'marsh' : 'water'],
    ['partridge', country ? 0.03 * (am + pm) + 0.008 * day : 0, 'mid'],
    ['ox', s.kind === 'fields' && !has('ox') ? 0.02 * day : 0, 'far'],
    ['shaduf', s.kind === 'fields' && s.water && s.water.d < 90 ? 0.09 * day : 0, 'water'],
    ['quern', s.houses.length ? 0.22 * am + 0.05 * b : 0, 'house'],
    ['loom', s.houses.length ? 0.09 * b * day : 0, 'house'],
    ['baby', s.houses.length ? 0.012 * day + 0.004 * n : 0, 'house'],
    ['school_chant', s.schools.length && ((s.hour > 7 && s.hour < 12) || (s.hour > 13.5 && s.hour < 16)) ? 0.13 : 0, 'school'],
    ['tow_chant', s.quays.length ? 0.05 * b * day : 0, 'quay'],
  ];
}
const CALLS: Partial<Record<AnimalKind, [string, number]>> = {
  donkey: ['donkey_bray', 0.02], sheep: ['sheep', 0.06], goat: ['goat', 0.05], goose: ['goose', 0.04], duck: ['goose', 0.02], ox: ['ox', 0.025], dog: ['dog_bark', 0.02], pigeon: ['dove', 0.05],
};
/** The sound of the work done at an anchor, from its free text; null if it is quiet work. */
export function siteSound(what: string | undefined): string | null {
  const w = (what ?? '').toLowerCase();
  if (/copper|smith|metal|bronze|silver|gold/.test(w)) return 'hammer_metal';
  if (/demol|wall|breach|rubble|brick|ruin|mason/.test(w)) return 'pick';
  if (/carpent|wood|boat|caulk|wright|\bdoors?\b|workshop/.test(w)) return 'mallet';
  if (/plough|thresh/.test(w)) return 'ox';
  if (/quern|grind|flour|mill|pestle/.test(w)) return 'quern';
  if (/loom|weav|textile|wool|spin/.test(w)) return 'loom';
  if (/shaduf|well|irrig/.test(w)) return 'shaduf';
  return null;
}
/** The cry of a seller by what is on the stall. */
export function sellerCry(what: string | undefined): string | null {
  const w = (what ?? '').toLowerCase();
  if (/fish/.test(w)) return 'cry_fish';
  if (/date/.test(w)) return 'cry_dates';
  if (/bread/.test(w)) return 'cry_bread';
  if (/beer|ale/.test(w)) return 'cry_beer';
  return null;
}
/**
 * Whether a fire anchor is alight: house ovens for the morning bread and the evening meal (some
 * houses each time), bakeries from before dawn to noon, kilns always, camp fires but for midday.
 */
export function alight(what: string | undefined, id: string, h: number): boolean {
  const w = what ?? '';
  if (/kiln/.test(w)) return true;
  if (/bakery/.test(w)) return h > 3.5 && h < 13;
  if (/court|street/.test(w)) return ((h > 5 && h < 8.5) || (h > 16 && h < 19.5)) && hash32(id, h < 12 ? 'am' : 'pm') % 100 < 45;
  return h < 9.5 || h > 16.5;
}
const RHYTHM: Record<string, [number, number]> = { ox: [9, 2], hammer_metal: [0.55, 9], pick: [1.15, 7], mallet: [0.5, 6], quern: [1.4, 9], loom: [1.05, 10], shaduf: [6, 3] };

/** Plays the soundscape for a scene. Holds only timers; everything else is in the scene. */
export class Ambience {
  private t = 0;
  private gust = 0.5; private gustTo = 0.5; private gustAt = 0;
  private strokes = new Map<string, { next: number; left: number }>();
  private nextCry = 3;
  private drum = { next: 0, beat: 0 }; private nextLine = 4;
  constructor(private mix: Mixer, private rand: () => number) {}

  update(dt: number, s: Scene) {
    this.t += dt;
    const { mix, rand, t } = this, L = levels(s), day = 1 - night(s.hour);
    // Gusts: the wind wanders to a new strength every few seconds.
    if (t > this.gustAt) { this.gustTo = Math.pow(rand(), 1.4); this.gustAt = t + 2 + rand() * 6; }
    this.gust += (this.gustTo - this.gust) * Math.min(1, dt * 0.6);
    const g = 0.45 + 0.75 * this.gust;
    mix.setWet(wetness(s.place));
    mix.bed('loop_wind', L.wind * g, undefined, 260 + 1100 * this.gust * (0.4 + 0.6 * (1 - s.place.enclosure)));
    mix.bed('loop_city', L.city);
    mix.bed('loop_murmur', L.murmur);
    mix.bed('loop_crickets', L.crickets);
    mix.bed('loop_reeds', s.marsh ? L.reeds * g : 0, s.marsh?.at ?? s.ear);
    mix.bed('loop_water', s.water ? L.water : 0, s.water?.at ?? s.ear);
    mix.bed('loop_river', s.water?.river ? L.river : 0, s.water?.at ?? s.ear);
    for (let i = 0; i < 2; i++) mix.bed('loop_fire', s.fires[i] ? 0.9 : 0, s.fires[i] ?? s.ear, undefined, 'fire' + i);

    for (const [name, rate, spot] of rates(s)) if (rate > 0 && rand() < rate * dt) { const at = this.spot(spot, s); if (at) mix.play(name, { at, volume: 0.5 + 0.5 * rand() }); }
    for (const a of s.animals) { const c = CALLS[a.kind]; if (c && rand() < c[1] * dt * (0.25 + 0.75 * day)) mix.play(c[0], { at: a.at }); }

    // Work goes in runs of strokes, with rests.
    if (bustle(s.hour) > 0.35) for (const w of s.sites) {
      const [beat, run] = RHYTHM[w.sound] ?? [1, 5];
      let k = this.strokes.get(w.id);
      if (!k) this.strokes.set(w.id, (k = { next: t + rand() * 4, left: 0 }));
      if (t < k.next) continue;
      if (k.left <= 0) k.left = 1 + Math.floor(run * (0.6 + 0.8 * rand()));
      mix.play(w.sound, { at: w.at, volume: 0.7 + 0.3 * rand() });
      k.next = t + (--k.left > 0 ? beat * (0.94 + 0.12 * rand()) : 3 + rand() * 7);
    }
    if (this.strokes.size > 64) this.strokes.clear();

    if (t > this.nextCry) {
      this.nextCry = t + 3.5 + rand() * 6;
      if (s.sellers.length && bustle(s.hour) > 0.4) { const v = s.sellers[Math.floor(rand() * s.sellers.length)]!; mix.play(v.sound, { at: { x: v.at.x, y: v.at.y + 1.5, z: v.at.z }, volume: 0.8 }); }
    }
    // The temple at dusk: slow kettledrum, harp and lament; at first light the drum alone.
    const h = s.hour, evening = h > 18.1 && h < 19.3, morning = h > 5.3 && h < 5.9;
    if ((evening || morning) && t > this.drum.next) {
      const beat = this.drum.beat++ % 4;
      mix.play('lilissu', { at: s.temple, volume: beat === 0 ? 1 : 0.6 });
      if (evening && beat % 2 === 1) mix.play('balag', { at: s.temple, volume: 0.8 });
      this.drum.next = t + (beat === 3 ? 2.9 : 1.45) * (morning ? 1.6 : 1);
    }
    if (evening && t > this.nextLine) { mix.play('lament', { at: s.temple }); this.nextLine = t + 9 + rand() * 6; }
  }

  private spot(k: Spot, s: Scene): Vec3 | null {
    const r = this.rand, any = (l: Vec3[]) => (l.length ? l[Math.floor(r() * l.length)]! : null);
    const ring = (lo: number, hi: number, y: number): Vec3 => { const a = r() * Math.PI * 2, d = lo + (hi - lo) * r(); return { x: s.ear.x + Math.cos(a) * d, y: s.ear.y + y, z: s.ear.z + Math.sin(a) * d }; };
    const by = (p: Vec3 | undefined): Vec3 | null => (p ? { x: p.x + (r() - 0.5) * 24, y: p.y, z: p.z + (r() - 0.5) * 24 } : null);
    switch (k) {
      case 'near': return ring(6, 28, 4);
      case 'mid': return ring(25, 60, 0);
      case 'far': return ring(55, 105, 0);
      case 'house': return any(s.houses);
      case 'school': return any(s.schools);
      case 'quay': return any(s.quays);
      case 'water': return by(s.water?.at);
      case 'marsh': return by(s.marsh?.at);
    }
  }
}
