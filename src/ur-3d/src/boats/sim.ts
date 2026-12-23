import type { Boat } from '../core/api';

/**
 * Boats as pure logic (docs/v2/play.md §4): a hull with momentum in moving water, kept inside
 * the water's edge. Yaw 0 points the prow along -Z; steer +1 turns it to the right.
 */
export type BoatKind = Boat['kind'];

export interface HullSpec {
  length: number; beam: number;
  /** Height of the floor a man stands on, above the water. */
  deck: number;
  /** Seconds to gather way, and to lose it. */
  gather: number; glide: number;
  /** Turn, rad/s at rest and with way on. */
  spin: number; helm: number;
  /** Fraction of the full poling speed. */
  pace: number;
}
export const HULLS: Record<BoatKind, HullSpec> = {
  coracle: { length: 1.9, beam: 1.9, deck: 0.07, gather: 0.7, glide: 2.2, spin: 1.7, helm: 1.9, pace: 0.8 },
  reed_boat: { length: 5.4, beam: 1.3, deck: 0.16, gather: 1.1, glide: 4.5, spin: 0.55, helm: 1.05, pace: 1 },
  cargo_boat: { length: 10.5, beam: 3, deck: 0.35, gather: 3, glide: 8, spin: 0.16, helm: 0.4, pace: 0.85 },
};

/** Speed through still water; with a 0.6 m/s stream it gives 4.5 m/s down and 2 m/s up. */
export const POLE_SPEED = 3.25;
const REF_FLOW = 0.6, STREAM = 0.65;

export interface BoatWater { at(x: number, z: number): { level: number; fx: number; fz: number } | null }
export interface BoatBody { kind: BoatKind; x: number; z: number; yaw: number; vx: number; vz: number; spin: number; /** Grounded on the bank this step. */ aground: boolean }
export function newBoat(kind: BoatKind, x: number, z: number, yaw: number): BoatBody {
  return { kind, x, z, yaw, vx: 0, vz: 0, spin: 0, aground: false };
}

const events: 'bump'[] = [];

/** Points of the hull tested against the water's edge, as (along, across) fractions. */
const HULL: readonly [number, number][] = [[0.46, 0], [-0.46, 0], [0.26, 0.42], [0.26, -0.42], [-0.26, 0.42], [-0.26, -0.42]];

export function stepBoat(b: BoatBody, push: number, steer: number, w: BoatWater, dt: number): 'bump'[] {
  events.length = 0;
  const h = HULLS[b.kind];
  const c = w.at(b.x, b.z);
  const fxw = c?.fx ?? 0, fzw = c?.fz ?? 0, flow = Math.hypot(fxw, fzw);
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), sx = -fz, sz = fx; // forward, right

  // Turning: by the pole at rest, by the hull with way on.
  let ux = b.vx - fxw, uz = b.vz - fzw; // through the water
  let along = ux * fx + uz * fz, across = ux * sx + uz * sz;
  const way = Math.min(1, Math.abs(along) / 2.5);
  const want = -Math.max(-1, Math.min(1, steer)) * (h.spin + (h.helm - h.spin) * way);
  b.spin += (want - b.spin) * Math.min(1, dt / Math.min(1.2, 0.25 + h.gather * 0.3));

  // Way: the pole drives it, the water stops it, sideways much sooner than ahead.
  const stream = flow > 1e-3 ? (STREAM * Math.min(1, flow / REF_FLOW) * (fxw * fx + fzw * fz)) / flow : 0;
  const target = push > 0 ? push * (POLE_SPEED * h.pace + stream) : push * POLE_SPEED * h.pace * 0.45;
  const tau = Math.abs(push) > 0.05 ? h.gather : h.glide;
  along += (target - along) * Math.min(1, dt / tau);
  if (Math.abs(push) <= 0.05 && Math.abs(along) < 0.02) along = 0;
  across *= Math.exp((-dt * (b.kind === 'coracle' ? 1.2 : 3)));
  b.vx = fxw + fx * along + sx * across;
  b.vz = fzw + fz * along + sz * across;

  // The bank.
  const turn = b.spin * dt;
  const wetBefore = wet(b.x, b.z, b.yaw, h, w);
  let yaw = b.yaw + turn;
  if (wet(b.x, b.z, yaw, h, w) < wetBefore) { yaw = b.yaw; b.spin *= 0.5; }
  let nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
  b.aground = false;
  if (wet(nx, nz, yaw, h, w) < wetBefore) {
    b.aground = true;
    // Which way is the bank? From the dry points of the hull toward its middle is free water.
    let ox = 0, oz = 0;
    const cy = -Math.sin(yaw), cz = -Math.cos(yaw);
    for (const [l, s] of HULL) {
      const px = cy * l * h.length - cz * s * h.beam, pz = cz * l * h.length + cy * s * h.beam;
      if (!w.at(nx + px, nz + pz)) { ox -= px; oz -= pz; }
    }
    // Refine with a ring about the middle of the hull, which sees the edge's true line.
    let rx = 0, rz = 0;
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6, R = h.length * 0.55, px = Math.cos(a) * R, pz = Math.sin(a) * R;
      if (!w.at(nx + px, nz + pz)) { rx -= px; rz -= pz; }
    }
    if (Math.hypot(rx, rz) > 0.1) { ox = rx; oz = rz; }
    const ol = Math.hypot(ox, oz);
    if (ol > 1e-6) {
      ox /= ol; oz /= ol;
      const into = b.vx * ox + b.vz * oz;
      if (into < 0) {
        if (into < -0.9) events.push('bump');
        b.vx -= into * ox * 1.15; b.vz -= into * oz * 1.15; // a small rebound
        // The bank turns the prow along itself.
        const tx = b.vx, tz = b.vz, tl = Math.hypot(tx, tz);
        if (tl > 0.05) { const cross = fx * tz - fz * tx; const t2 = yaw - Math.sign(cross) * Math.min(0.6 * dt, Math.abs(cross)); if (wet(b.x, b.z, t2, h, w) >= wetBefore) yaw = t2; }
      }
      nx = b.x + b.vx * dt + ox * 0.004; nz = b.z + b.vz * dt + oz * 0.004;
    }
    if (wet(nx, nz, yaw, h, w) < wetBefore) {
      nx = b.x + ox * 0.004; nz = b.z + oz * 0.004; b.vx *= 0.8; b.vz *= 0.8;
      if (wet(nx, nz, yaw, h, w) < wetBefore) { nx = b.x; nz = b.z; }
    }
  }
  b.x = nx; b.z = nz; b.yaw = yaw;
  return events;
}

/** How many of the hull's points are afloat; the middle counts for all. */
function wet(x: number, z: number, yaw: number, h: HullSpec, w: BoatWater): number {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  let n = w.at(x, z) ? 6 : 0;
  for (const [l, s] of HULL) if (w.at(x + fx * l * h.length - fz * s * h.beam, z + fz * l * h.length + fx * s * h.beam)) n++;
  return n;
}

/** Two hulls touching: push the lighter off. Circles along each keel are enough. */
export function bumpBoats(a: BoatBody, b: BoatBody): { x: number; z: number; depth: number } | null {
  const ha = HULLS[a.kind], hb = HULLS[b.kind];
  const reach = (ha.length + hb.length) / 2;
  if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 > reach * reach) return null;
  let best: { x: number; z: number; depth: number } | null = null;
  const na = Math.max(1, Math.round(ha.length / ha.beam)), nb = Math.max(1, Math.round(hb.length / hb.beam));
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
    const la = (i - (na - 1) / 2) * ha.beam * 0.9, lb = (j - (nb - 1) / 2) * hb.beam * 0.9;
    const dx = a.x - Math.sin(a.yaw) * la - (b.x - Math.sin(b.yaw) * lb), dz = a.z - Math.cos(a.yaw) * la - (b.z - Math.cos(b.yaw) * lb);
    const d = Math.hypot(dx, dz) || 0.01, depth = (ha.beam + hb.beam) * 0.47 - d;
    if (depth > 0 && (!best || depth > best.depth)) best = { x: dx / d, z: dz / d, depth };
  }
  return best;
}

/** Dry ground within 3 m of the hull to step onto, sides before ends; null in open water. */
export function landing(b: { x: number; z: number; yaw: number; half: number }, dry: (x: number, z: number) => boolean): { x: number; z: number } | null {
  for (let r = b.half + 0.3; r <= b.half + 3; r += 0.3) {
    for (const k of [0, 1, -1, 2, -2, 3, -3, 4, 5, -5, 6, -6, 7, -7, 8]) {
      const a = b.yaw + (k * Math.PI) / 8, x = b.x + Math.cos(a) * r, z = b.z - Math.sin(a) * r;
      if (dry(x, z)) return { x, z };
    }
  }
  return null;
}
