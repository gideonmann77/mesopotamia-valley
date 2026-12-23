import { Layer, type ColliderTag, type PhysicsApi, type Vec3 } from '../core/api';
import { blocked } from './mover';
import { T } from './tuning';

/**
 * Finding places to climb to on arbitrary geometry (docs/v2/play.md §2 mantle, vault).
 * Rays forward find a face; rays down behind the face give a height profile; `readProfile`
 * (pure) decides where a man pulled over that edge would come to stand.
 */

const DOWN: Vec3 = { x: 0, y: -1, z: 0 }, UP: Vec3 = { x: 0, y: 1, z: 0 };
export const isLadder = (t: ColliderTag) => t.part === 'ladder' || (t.layer & Layer.Climbable) !== 0;

export interface Profile {
  /** Metres behind the face where he comes to stand. */
  s: number;
  standY: number;
  /** The highest thing the feet must pass. */
  peakY: number;
  /** He passes over something thin and down behind it (a parapet, a wall, a stall). */
  over: boolean;
  /** Thickness of what is passed over. */
  depth: number;
  /** Drop behind the edge when he stands on top of a thin thing; 0 if none. */
  dropBeyond: number;
}

export const SAMPLE = 0.11;
export const FIRST = 0.03;

/**
 * `h[i]` is the ground height at FIRST + i*SAMPLE behind the face; Infinity where solid
 * reaches above the hands; -Infinity where there is no floor in range.
 */
export function readProfile(h: readonly number[], maxY: number, maxDrop: number, flat = 0.55): Profile | null {
  const at = (i: number) => FIRST + i * SAMPLE;
  if (!h.length || h[0]! > maxY || h[0] === -Infinity) return null;
  let i = 0, peak = h[0]!;
  while (true) {
    let j = i;
    while (j + 1 < h.length && Math.abs(h[j + 1]! - h[j]!) <= 0.13) j++;
    peak = Math.max(peak, h[i]!, h[j]!);
    const len = at(j) - at(i);
    const next = h[j + 1];
    if (next === undefined || len >= flat) {
      const k = Math.min(j, i + 3);
      return { s: at(k), standY: h[k]!, peakY: peak, over: i > 0 && h[k]! < peak - 0.2, depth: i > 0 ? at(i) : at(j), dropBeyond: 0 };
    }
    if (next > h[j]!) {
      if (next <= maxY) { i = j + 1; continue; }        // a higher step, still in reach
      const k = (i + j) >> 1;                            // a narrow shelf under a tall wall
      return { s: at(k), standY: h[k]!, peakY: peak, over: false, depth: len, dropBeyond: 0 };
    }
    const mid = (i + j) >> 1;
    if (peak - next <= maxDrop) {
      const s = at(j) + SAMPLE / 2 + T.radius + 0.06;
      const k = Math.min(h.length - 1, Math.ceil((s - FIRST) / SAMPLE));
      // The landing must be about where the drop went to, not another pit or wall.
      if (Math.abs(h[k]! - next) <= 0.9) return { s: at(k), standY: h[k]!, peakY: peak, over: true, depth: at(j), dropBeyond: 0 };
    }
    return { s: at(mid), standY: h[mid]!, peakY: peak, over: false, depth: len, dropBeyond: peak - next };
  }
}

export interface Ledge extends Profile {
  rise: number;
  stand: Vec3;
  /** Horizontal, out of the face toward the player. */
  normal: { x: number; z: number };
  faceDistance: number;
  /** Only room to crouch there. */
  crouch: boolean;
  tag: ColliderTag;
}

export interface LedgeQuery { maxRise: number; minRise: number; reach: number; maxDrop?: number; skipLadders?: boolean;
  /** Depth from which a top is a place to stand on rather than a thing to go over (default 0.55). */
  flat?: number }

export function findLedge(ph: PhysicsApi, feet: Vec3, dir: { x: number; z: number }, q: LedgeQuery): Ledge | null {
  const up = ph.raycast({ x: feet.x, y: feet.y + 0.9, z: feet.z }, UP, q.maxRise + 1.4, Layer.World);
  const ceil = up ? up.point.y : Infinity;
  const d3 = { x: dir.x, y: 0, z: dir.z };
  type Face = { d: number; y: number; p: Vec3; nx: number; nz: number; tag: ColliderTag };
  const faces: Face[] = [];
  const n = Math.max(2, Math.ceil((q.maxRise - q.minRise) / 0.32));
  for (let i = 0; i <= n; i++) {
    const y = feet.y + q.minRise - 0.03 + ((q.maxRise - q.minRise) * i) / n;
    if (y > ceil - 0.05) break;
    const hit = ph.raycast({ x: feet.x, y, z: feet.z }, d3, q.reach, Layer.World);
    if (!hit || hit.normal.y > 0.6 || hit.normal.y < -0.6) continue;
    if (q.skipLadders && isLadder(hit.tag)) continue;
    const l = Math.hypot(hit.normal.x, hit.normal.z) || 1;
    const nx = hit.normal.x / l, nz = hit.normal.z / l;
    if (nx * dir.x + nz * dir.z > -0.4) continue;
    // Keep the lowest hit of each distinct face.
    if (!faces.some((f) => Math.abs(f.d - hit.distance) < 0.12)) faces.push({ d: hit.distance, y, p: hit.point, nx, nz, tag: hit.tag });
  }
  faces.sort((a, b) => a.d - b.d);
  for (let i = 0; i < Math.min(3, faces.length); i++) {
    const l = overFace(ph, feet, faces[i]!, ceil, q);
    if (l) return l;
  }
  return null;
}

const profile: number[] = [];

function overFace(ph: PhysicsApi, feet: Vec3, f: { d: number; y: number; p: Vec3; nx: number; nz: number; tag: ColliderTag }, ceil: number, q: LedgeQuery): Ledge | null {
  const maxY = feet.y + q.maxRise;
  const y0 = Math.min(maxY + 0.06, ceil - 0.05);
  const inX = -f.nx, inZ = -f.nz;
  const maxDrop = q.maxDrop ?? 1.35;
  profile.length = 0;
  for (let s = FIRST; s < 1.75; s += SAMPLE) {
    const hit = ph.raycast({ x: f.p.x + inX * s, y: y0, z: f.p.z + inZ * s }, DOWN, y0 - feet.y + 1.6, Layer.World);
    profile.push(!hit ? -Infinity : hit.distance < 1e-3 ? Infinity : hit.point.y);
  }
  // A thin rail or a ladder's stile can slip between the first sample and the face.
  if (profile[0]! < f.y - 0.06) return null;
  // A stair: the next tread is an ordinary step up from the one before it.
  const tread = ph.raycast({ x: f.p.x - inX * 0.08, y: y0, z: f.p.z - inZ * 0.08 }, DOWN, y0 - feet.y + 0.5, Layer.World);
  if (tread && tread.normal.y > 0.6 && profile[0]! - tread.point.y <= T.stepUp + 0.02) return null;
  const p = readProfile(profile, maxY, maxDrop, q.flat);
  if (!p) return null;
  const rise = p.peakY - feet.y;
  if (rise < q.minRise || rise > q.maxRise + 0.02) return null;
  if (ceil - p.peakY < 1.0) return null;
  // Nothing may stand across the way over the top (hollow meshes, a wall set back on the edge).
  const from = { x: feet.x, y: p.peakY + 0.16, z: feet.z };
  const tx = f.p.x + inX * p.s, tz = f.p.z + inZ * p.s;
  const run = Math.hypot(tx - feet.x, tz - feet.z);
  if (run > 0.01 && ph.raycast(from, { x: (tx - feet.x) / run, y: 0, z: (tz - feet.z) / run }, run, Layer.World)) return null;
  // Room to stand there: try a little further in, then crouched.
  for (const crouch of [false, true]) {
    const h = crouch ? T.slideHeight : T.height - 0.04;
    for (const extra of [0, 0.15, 0.3]) {
      const s = p.s + extra;
      const x = f.p.x + inX * s, z = f.p.z + inZ * s;
      let y = p.standY;
      if (extra) {
        if (!p.over && p.dropBeyond) break; // no further in on a thin top
        const g = ph.raycast({ x, y: p.peakY + 0.1, z }, DOWN, 1.6, Layer.World);
        if (!g || Math.abs(g.point.y - y) > 0.3) break;
        y = g.point.y;
      }
      if (!blocked(ph, { x, y: y + 0.05, z }, T.radius - 0.02, h)) {
        return { ...p, rise, stand: { x, y: y + 0.02, z }, normal: { x: f.nx, z: f.nz }, faceDistance: f.d, crouch, tag: f.tag };
      }
    }
  }
  return null;
}

export interface LadderHit { nx: number; nz: number; distance: number; point: Vec3 }

/** A ladder or trunk in direction `dir` from a point, within `reach`. */
export function findLadder(ph: PhysicsApi, from: Vec3, dir: { x: number; z: number }, reach: number): LadderHit | null {
  const d = { x: dir.x, y: 0, z: dir.z };
  let hit = ph.raycast(from, d, reach, Layer.Climbable);
  if (!hit) { const w = ph.raycast(from, d, reach, Layer.World); if (w && isLadder(w.tag)) hit = w; }
  if (!hit) return null;
  const l = Math.hypot(hit.normal.x, hit.normal.z);
  if (l < 0.3) return null;
  return { nx: hit.normal.x / l, nz: hit.normal.z / l, distance: hit.distance, point: hit.point };
}
