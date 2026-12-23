import type { Looks, NpcRole } from '../../core/api';
import { hash32 } from '../../core/rng';

/** Where a person should be at an hour (docs/v2/play.md §8). Pure and deterministic. */
/**
 * The evening procession, by the clock: the sun of month VIII sets at about 17.3, so the priests
 * gather in the last hour of light, set out under a low sun and arrive with the dusk.
 */
export const MUSTER = 15.8, SETS_OUT = 16.7, PROCESSION: readonly [number, number] = [MUSTER, 18.6];

export type Where = 'home' | 'work' | 'about' | 'tavern' | 'procession';

export interface Sched {
  role: NpcRole;
  sex: Looks['sex'];
  age: Looks['age'];
  hours?: [number, number];
  seed: number;
  /** Where version 1's schedule has him this watch: 'home', 'away' or a place; undefined = no schedule. */
  at?: string;
  /** A priest who does not walk in the evening procession. */
  bystander?: boolean;
}

const DEFAULT_HOURS: Partial<Record<NpcRole, [number, number]>> = {
  vendor: [6.5, 16.5], porter: [6, 16], priest: [6, 15], scribe: [7, 14], beggar: [7, 18],
  watch: [6, 18], soldier: [6, 18], boatman: [6, 17], farmer: [6, 16.5], fisher: [5.5, 12],
  herder: [6, 17], slave: [6, 17.5], merchant: [7.5, 15], alewife: [11, 22.5],
};

export function between(h: number, a: number, b: number): boolean {
  return a <= b ? h >= a && h < b : h >= a || h < b;
}

/** 0..1, stable for this person, day and purpose. */
function draw(p: Sched, day: number, what: string): number {
  return hash32(p.seed, day, what) / 4294967296;
}

export function workHours(p: Sched): [number, number] | null {
  return p.hours ?? DEFAULT_HOURS[p.role] ?? null;
}

export function whereabouts(p: Sched, hour: number, day: number): Where {
  // Nobody moves on the stroke of the hour: each has his own few minutes, the same all day.
  const j = draw(p, day, 'jitter') - 0.5;
  const work = p.at === undefined ? workHours(p) : null;
  if (p.at === 'away') return 'home';
  const onDuty = p.role === 'watch' || p.role === 'soldier';
  // Children are called in as the light goes; and after the first watch of the night nobody is about but the guards.
  if (p.age === 'child' && (hour < 5 || hour >= 17.6 + j * 0.5)) return 'home';
  if (!onDuty && p.role !== 'alewife' && (hour < 4.8 || hour >= 21 + j * 0.8)) return 'home';
  if (p.role === 'priest' && between(hour, PROCESSION[0], PROCESSION[1]) && !p.bystander) return 'procession';
  if (p.at !== undefined && p.at !== 'home') return 'work';
  if (work && between(hour, (work[0] + j * 0.4 + 24) % 24, (work[1] + j * 0.6 + 24) % 24)) {
    // Bread at noon: an hour off for those whose work can wait.
    const canLeave = !onDuty && p.role !== 'vendor' && p.role !== 'alewife' && p.role !== 'farmer' && p.role !== 'beggar';
    if (canLeave && draw(p, day, 'lunch') < 0.5 && between(hour, 12 + j, 12.9 + j)) return 'about';
    return 'work';
  }
  if (onDuty && (work || p.at)) return 'home';
  const rise = 5.7 + j;
  const bed = p.age === 'old' ? 18.3 + j * 0.8 : 18.7 + j;
  if (hour >= rise && hour < bed) {
    // Those with no trade spend part of the day at home: about half of them out at any time.
    if (!work && p.age !== 'child' && draw(p, day, `h${Math.floor(hour / 2)}`) < 0.42) return 'home';
    if (hour > 18.2 && drinks(p, day)) return 'tavern';
    return 'about';
  }
  if (hour >= bed && hour < 20.6 + j * 1.2 && drinks(p, day)) return 'tavern';
  return 'home';
}

function drinks(p: Sched, day: number): boolean {
  if (p.age === 'child' || p.role === 'priest') return false;
  return draw(p, day, 'tavern') < (p.sex === 'f' ? 0.08 : 0.34);
}
