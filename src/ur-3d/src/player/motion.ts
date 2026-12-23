import type { Vec3 } from '../core/api';
import { T } from './tuning';

/** Pure helpers of movement: no physics, no game. */

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
export const easeOut = (t: number) => { const u = 1 - clamp(t, 0, 1); return 1 - u * u; };
/** Exponential approach, frame-rate independent. */
export const approach = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

/**
 * One step of ground movement: the horizontal velocity runs straight at the wished velocity,
 * reaching `ref` m/s from rest in accelTime and stopping from it in stopTime.
 */
export function groundVelocity(vx: number, vz: number, wx: number, wz: number, ref: number, dt: number) {
  const wish = Math.hypot(wx, wz), cur = Math.hypot(vx, vz);
  const braking = wish < 0.05 || wish < cur - 0.3;
  const a = Math.max(ref, T.walk) / (braking ? T.stopTime : T.accelTime);
  // Reversing uses both the brake and the push, so turns are crisp.
  const turn = wish > 0.05 && cur > 0.5 && vx * wx + vz * wz < 0 ? 1.6 : 1;
  const dx = wx - vx, dz = wz - vz, d = Math.hypot(dx, dz), m = a * turn * dt;
  if (d <= m) return { x: wx, z: wz };
  return { x: vx + (dx / d) * m, z: vz + (dz / d) * m };
}

/** Air steering: turns the flight, never brakes it unless the player pulls back, never adds beyond its speed. */
export function airVelocity(vx: number, vz: number, wx: number, wz: number, dt: number) {
  const wish = Math.hypot(wx, wz);
  if (wish < 0.05) return { x: vx, z: vz };
  const cur = Math.hypot(vx, vz);
  const a = (Math.max(wish, T.walk) / T.accelTime) * T.airControl;
  // Aim at the wished direction at the speed already carried when that is higher.
  const along = (vx * wx + vz * wz) / wish;
  const speed = along > 0 ? Math.max(wish, cur) : wish;
  const tx = (wx / wish) * speed, tz = (wz / wish) * speed;
  const dx = tx - vx, dz = tz - vz, d = Math.hypot(dx, dz), m = a * dt;
  if (d <= m) return { x: tx, z: tz };
  return { x: vx + (dx / d) * m, z: vz + (dz / d) * m };
}

/** Health lost by a fall of `drop` metres (play.md §2). */
export function fallDamage(drop: number, rolled = false, soft = false): number {
  if (soft || drop < 4) return 0;
  const d = drop <= 9 ? lerp(5, 60, (drop - 4) / 5) : 60 + (drop - 9) * 14;
  return Math.min(100, Math.round(rolled ? d / 2 : d));
}

/** The height a fall counts from: a man's own jump upward is not added to the drop. */
export const fallFrom = (takeoffY: number, peakY: number) => Math.max(takeoffY, peakY - T.jumpRise - 0.05);

/** Seconds a climb over a ledge takes. */
export function mantleTime(rise: number): number {
  if (rise <= 1.2) return lerp(0.16, 0.35, clamp(rise / 1.2, 0, 1));
  return lerp(0.35, 0.7, clamp((rise - 1.2) / 1.9, 0, 1));
}

/** Feet position at `u` in 0..1 of a mantle: up the face, over the edge, down on the standing place. */
export function mantlePath(from: Vec3, peakY: number, stand: Vec3, u: number): Vec3 {
  const up = Math.max(0.01, peakY - from.y), run = Math.hypot(stand.x - from.x, stand.z - from.z);
  const k = clamp(up / (up + run * 0.9), 0.15, 0.8);
  const y = u < k ? lerp(from.y, peakY, easeOut(u / k)) : lerp(peakY, stand.y, smooth((u - k) / (1 - k)));
  const h = smooth((u - k * 0.75) / (1 - k * 0.75));
  return { x: lerp(from.x, stand.x, h), y, z: lerp(from.z, stand.z, h) };
}

/** Feet position in a vault: constant speed forward, the feet lifted over the top. */
export function vaultPath(from: Vec3, peakY: number, stand: Vec3, u: number): Vec3 {
  const base = lerp(from.y, stand.y, u);
  const lift = Math.max(0, peakY - lerp(from.y, stand.y, 0.5)) * 0.8;
  return { x: lerp(from.x, stand.x, u), y: base + Math.sin(Math.PI * u) * lift, z: lerp(from.z, stand.z, u) };
}

export interface Reachable {
  distance: number; radius: number; facing: number; priority: number; current: boolean;
  /** Degrees between the middle of the view and the nearest edge of the thing (0 = under the reticle). */
  off: number;
  /** The most `off` may be, if the thing wants to be looked at. */
  aim?: number;
}

/**
 * How good a candidate for the E key is, or -1 when out of reach or out of view.
 * `facing` is the cosine between the look and the direction to it. The thing nearest the
 * middle of the view wins; priority is worth a few degrees and no more. Priorities below 0
 * are fallbacks: they never beat something that is looked at (src/player/README.md).
 */
export function interactScore(c: Reachable): number {
  if (c.distance > c.radius) return -1;
  const near = c.distance < 0.9;
  if (c.facing < (near ? -0.1 : 0.45)) return -1;
  if (c.aim !== undefined && c.off > c.aim) return -1;
  if (c.priority < 0) return 500 + c.priority * 50 - c.off * 0.05 + (c.current ? 0.5 : 0);
  const worth = c.priority > 0 ? 3 + Math.min(12, c.priority) * 0.5 : 0;
  return 1000 - c.off + worth - (c.distance / c.radius) * 2 + (c.current ? 1.5 : 0);
}

/** 0 hidden … 1 plain: light, posture, reeds, crowd (play.md §5). */
export function visibilityOf(o: { daylight: number; moonAge: number; crouching: boolean; reeds: boolean; crowd: number }): number {
  const moon = (1 - Math.cos((o.moonAge / 29.53) * Math.PI * 2)) / 2;
  const night = 0.29 + 0.26 * moon;
  const light = lerp(night, 1, smooth(o.daylight / 0.35));
  return clamp(light * (o.crouching ? 0.5 : 1) * (o.reeds || o.crowd >= 5 ? 0.5 : 1), 0, 1);
}

export const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
