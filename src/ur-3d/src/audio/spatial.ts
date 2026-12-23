/** Pure geometry and bookkeeping for the mixer: distance, enclosure, water, limits. */
import type { Building, Vec2, WaterBody } from '../core/api';
import { clamp, smooth } from './dsp';

/** Loudness by distance: full within `near`, then falling as 1/d, eased to nothing at `far`. */
export function attenuation(d: number, near: number, far: number): number {
  if (!(d < far)) return 0;
  const g = d <= near ? 1 : near / d;
  return g * (1 - smooth(far * 0.55, far, d));
}
/** Air and distance dull a sound: cutoff in Hz; behind a wall it is duller still. */
export function airCutoff(d: number, blocked: boolean): number {
  const f = 20000 / (1 + d / 38);
  return clamp(blocked ? Math.min(f, 1300) : f, 350, 20000);
}

/** Point in the building's own frame. A footprint turned by `rot` about Y (three.js sense). */
export function toLocal(b: Building, x: number, z: number): Vec2 {
  const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export type Space = 'open' | 'lane' | 'court' | 'room' | 'roof';
export interface Place { space: Space; /** 0 open field … 1 walled in. */ enclosure: number; /** Share of the ground near by that is built on. */ density: number }

export const NEAR_RADIUS = 26;
export function placeOf(x: number, y: number, z: number, near: readonly Building[]): Place {
  let area = 0, walls = 0, inside: Building | null = null;
  for (const b of near) {
    area += 4 * b.hx * b.hz;
    const l = toLocal(b, x, z), ex = Math.abs(l.x) - b.hx, ez = Math.abs(l.z) - b.hz;
    const d = Math.hypot(Math.max(ex, 0), Math.max(ez, 0));
    if (ex < 0 && ez < 0) inside = b;
    else if (y < b.baseY + b.height && d < 9) walls += 1 - d / 9;
  }
  const density = clamp(area / (Math.PI * NEAR_RADIUS * NEAR_RADIUS) * 1.25, 0, 1);
  if (inside) {
    if (y > inside.baseY + inside.height - 0.6) return { space: 'roof', enclosure: 0.12, density };
    const c = inside.court, l = toLocal(inside, x, z);
    if (inside.ruined || (c && Math.abs(l.x - c.ox) <= c.hx && Math.abs(l.z - c.oz) <= c.hz)) return { space: 'court', enclosure: 0.75, density };
    return { space: 'room', enclosure: 1, density };
  }
  const e = clamp(walls / 2.6, 0, 1);
  return { space: e > 0.35 ? 'lane' : 'open', enclosure: 0.08 + 0.55 * e, density };
}
/** How much of the sound goes to the reverberation. */
export const wetness = (p: Place) => 0.04 + 0.42 * p.enclosure;

export function inPolygon(x: number, z: number, poly: readonly Vec2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c;
  }
  return c;
}
export function nearestOnPolygon(x: number, z: number, poly: readonly Vec2[]): { x: number; z: number; d: number } {
  let best = { x, z, d: Infinity };
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j]!, b = poly[i]!, dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz;
    const t = L ? clamp(((x - a.x) * dx + (z - a.z) * dz) / L, 0, 1) : 0, px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { x: px, z: pz, d };
  }
  return best;
}
export interface NearWater { x: number; y: number; z: number; d: number; body: WaterBody }
/** The nearest water of the kinds asked for; d = 0 on or in it. */
export function nearestWater(x: number, z: number, bodies: readonly WaterBody[], kinds?: readonly WaterBody['kind'][]): NearWater | null {
  let best: NearWater | null = null;
  for (const w of bodies) {
    if (w.outline.length < 3 || (kinds && !kinds.includes(w.kind))) continue;
    const p = inPolygon(x, z, w.outline) ? { x, z, d: 0 } : nearestOnPolygon(x, z, w.outline);
    if (!best || p.d < best.d) best = { x: p.x, y: w.level, z: p.z, d: p.d, body: w };
  }
  return best;
}

/** Lets a name through at most once per `gap` seconds. */
export class RateLimit {
  private last = new Map<string, number>();
  allow(key: string, now: number, gap: number): boolean {
    const t = this.last.get(key);
    if (t !== undefined && now >= t && now - t < gap) return false;
    this.last.set(key, now); return true;
  }
}
/** Remembers where and for whom a voice just sounded, so one line of speech is voiced once. */
export class SpeechDedupe {
  private recent: { x: number; z: number; t: number; id?: number }[] = [];
  constructor(readonly window = 0.4, readonly reach = 1.6) {}
  /** True (and remembered) if this speaker has not just spoken. */
  claim(now: number, x: number, z: number, id?: number): boolean {
    this.recent = this.recent.filter((r) => now - r.t < this.window && now >= r.t);
    if (this.recent.some((r) => (id !== undefined && r.id !== undefined ? id === r.id : Math.hypot(r.x - x, r.z - z) < this.reach))) return false;
    this.recent.push({ x, z, t: now, id });
    return true;
  }
}
/** Which voice to take: a free one, else the least important and quietest, or -1 if all matter more. */
export function pickVoice(slots: readonly { busy: boolean; prio: number; gainNow: number }[], prio: number, gain: number): number {
  let best = -1, score = prio * 10 + gain;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i]!;
    if (!s.busy) return i;
    const v = s.prio * 10 + s.gainNow;
    if (v < score) { score = v; best = i; }
  }
  return best;
}
