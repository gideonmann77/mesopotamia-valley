import type { Looks } from '../../core/api';
import type { AnimName } from './api';
import { ANIMS, span, type AnimDef, type LayerName } from './anims';
import type { Clip, PeopleData, Rig } from './data';

/**
 * Works out one person's pose and writes it as a row of joint matrices.
 *
 * Beside the 34 joints of the rig a row holds joints made up here: two rings of eight for the
 * skirt (at the knees and at the ankles), so that a skirt is pushed out by whichever leg is
 * furthest forward, back or aside and hangs as one cloth between; and three sockets for things
 * carried (right hand or wherever the load rides, left hand, the ground).
 */
export const J = {
  pelvis: 0, spine1: 1, spine2: 2, spine3: 3, neck: 4, head: 5,
  clavL: 6, upL: 7, loL: 8, handL: 9, clavR: 16, upR: 17, loR: 18, handR: 19,
  thighL: 26, calfL: 27, footL: 28, ballL: 29, thighR: 30, calfR: 31, footR: 32, ballR: 33,
  knee: 34, hem: 42, sockR: 50, sockL: 51, ground: 52,
} as const;
export const JOINTS = 53;
export const RING = 8;
/** Floats per row: three RGBA texels (a 3x4 matrix) per joint. */
export const ROW = JOINTS * 12;
const B = 34;

export type Carry = NonNullable<Looks['carries']>;
/** Where a carried thing rides when the hands are free for it. */
export type CarryMode = 'none' | 'upright' | 'fist' | 'head' | 'hip' | 'shoulder' | 'back' | 'tablet' | 'slope' | 'drape';

/** The body a pose is worked out for. */
export interface Variant {
  key: string;
  rig: Rig;
  head: [number, number, number];
  /** How far the standing legs are brought in, radians. */
  narrow: number;
  /** In a long skirt the shins do not kick up behind. */
  long: boolean;
  /** Radians of stoop. */
  stoop: number;
}

export interface PoseIn {
  a: AnimDef; ta: number;
  /** What is being faded out, and how much of it is left. */
  b: AnimDef | null; tb: number; wb: number;
  altA: boolean; altB: boolean;
  carry: CarryMode; carryW: number;
  lookYaw: number; lookPitch: number;
  /** Hem displacement from motion, model space. */
  swayX: number; swayZ: number;
}

const Q = new Float64Array(B * 4), QB = new Float64Array(B * 4), P = new Float64Array(JOINTS * 3), pel = new Float64Array(3), pelB = new Float64Array(3);
const v = new Float64Array(3), u = new Float64Array(3), q1 = new Float64Array(4), q2 = new Float64Array(4);

function rot(q: ArrayLike<number>, o: number, x: number, y: number, z: number, out: Float64Array) {
  const a = q[o], b = q[o + 1], c = q[o + 2], w = q[o + 3];
  const tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  out[0] = x + w * tx + b * tz - c * ty; out[1] = y + w * ty + c * tx - a * tz; out[2] = z + w * tz + a * ty - b * tx;
}
/** Q[o] = r * Q[o] */
function pre(r: Float64Array, qs: Float64Array, o: number) {
  const a = r[0], b = r[1], c = r[2], w = r[3], x = qs[o], y = qs[o + 1], z = qs[o + 2], s = qs[o + 3];
  qs[o] = w * x + a * s + b * z - c * y; qs[o + 1] = w * y - a * z + b * s + c * x; qs[o + 2] = w * z + a * y - b * x + c * s; qs[o + 3] = w * s - a * x - b * y - c * z;
}
function axis(x: number, y: number, z: number, an: number, out: Float64Array) { const s = Math.sin(an / 2); out[0] = x * s; out[1] = y * s; out[2] = z * s; out[3] = Math.cos(an / 2); }
/** Smallest turn taking direction a to direction b. */
function fromTo(ax: number, ay: number, az: number, bx: number, by: number, bz: number, out: Float64Array) {
  const la = Math.hypot(ax, ay, az) || 1, lb = Math.hypot(bx, by, bz) || 1;
  ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb;
  const d = ax * bx + ay * by + az * bz;
  if (d < -0.9999) { out[0] = 1; out[1] = out[2] = out[3] = 0; return; }
  out[0] = ay * bz - az * by; out[1] = az * bx - ax * bz; out[2] = ax * by - ay * bx; out[3] = 1 + d;
  const n = 1 / Math.hypot(out[0], out[1], out[2], out[3]);
  out[0] *= n; out[1] *= n; out[2] *= n; out[3] *= n;
}
function writeMat(out: Float32Array, o: number, q: ArrayLike<number>, qo: number, tx: number, ty: number, tz: number, sx = 1, sy = 1, sz = 1) {
  const x = q[qo], y = q[qo + 1], z = q[qo + 2], w = q[qo + 3];
  out[o] = (1 - 2 * (y * y + z * z)) * sx; out[o + 1] = 2 * (x * y - z * w) * sy; out[o + 2] = 2 * (x * z + y * w) * sz; out[o + 3] = tx;
  out[o + 4] = 2 * (x * y + z * w) * sx; out[o + 5] = (1 - 2 * (x * x + z * z)) * sy; out[o + 6] = 2 * (y * z - x * w) * sz; out[o + 7] = ty;
  out[o + 8] = 2 * (x * z - y * w) * sx; out[o + 9] = 2 * (y * z + x * w) * sy; out[o + 10] = (1 - 2 * (x * x + y * y)) * sz; out[o + 11] = tz;
}

export class Poser {
  private rest!: Float32Array;
  constructor(readonly data: PeopleData) {}

  clipOf(d: AnimDef, alt: boolean): Clip { return this.data.clips[alt && d.alt ? d.alt : d.clip]; }
  /** Length in seconds at rate 1. */
  length(d: AnimDef, alt: boolean) { return span(d, this.clipOf(d, alt).dur); }

  private sampleClip(c: Clip, frac: number, from: number, to: number, out: Float64Array, pOut: Float64Array | null) {
    const f = c.loop ? frac * c.frames : Math.min(0.99999, frac) * (c.frames - 1);
    const i = Math.floor(f) % c.frames, j = c.loop ? (i + 1) % c.frames : Math.min(i + 1, c.frames - 1), k = f - Math.floor(f);
    const q = c.q, a = i * B * 4, b = j * B * 4;
    for (let n = from * 4; n < to * 4; n += 4) {
      const x = q[a + n], y = q[a + n + 1], z = q[a + n + 2], w = q[a + n + 3];
      let s = k; if (x * q[b + n] + y * q[b + n + 1] + z * q[b + n + 2] + w * q[b + n + 3] < 0) s = -k;
      const r = 1 - k;
      out[n] = x * r + q[b + n] * s; out[n + 1] = y * r + q[b + n + 1] * s; out[n + 2] = z * r + q[b + n + 2] * s; out[n + 3] = w * r + q[b + n + 3] * s;
    }
    if (pOut) for (let n = 0; n < 3; n++) pOut[n] = c.p[i * 3 + n] * (1 - k) + c.p[j * 3 + n] * k;
  }

  private frac(d: AnimDef, t: number, len: number) {
    const f0 = d.from ?? 0, f1 = d.to ?? 1;
    let k = len > 0 ? t / len : 0;
    // A cut-out piece of a clip that has to loop runs forth and back, so it never jumps.
    if (d.loop) { k -= Math.floor(k); if (f1 - f0 < 0.999) k = 1 - Math.abs(1 - 2 * k); } else k = Math.min(1, Math.max(0, k));
    return f0 + (f1 - f0) * k;
  }

  private sample(d: AnimDef, alt: boolean, t: number, out: Float64Array, pOut: Float64Array) {
    const c = this.clipOf(d, alt), len = span(d, c.dur), fr = this.frac(d, t, len);
    this.sampleClip(c, fr, 0, B, out, pOut);
    if (d.upper) this.sampleClip(this.data.clips[d.upper], fr, 1, 26, out, null);
  }

  /** Pre-turns joints [from, to) about the model's axes. */
  private turn(ax: number, ay: number, az: number, an: number, from: number, to: number) { axis(ax, ay, az, an, q1); for (let b = from; b < to; b++) pre(q1, Q, b * 4); }

  private place(from: number, to: number) {
    const R = this.rest, par = this.data.parents;
    for (let b = from; b < to; b++) {
      const p = par[b];
      rot(Q, p * 4, R[b * 3] - R[p * 3], R[b * 3 + 1] - R[p * 3 + 1], R[b * 3 + 2] - R[p * 3 + 2], v);
      P[b * 3] = P[p * 3] + v[0]; P[b * 3 + 1] = P[p * 3 + 1] + v[1]; P[b * 3 + 2] = P[p * 3 + 2] + v[2];
    }
  }

  /** Where a point of the rest pose has been carried by joint b. */
  private at(b: number, x: number, y: number, z: number, out: Float64Array) {
    const R = this.rest;
    rot(Q, b * 4, x - R[b * 3], y - R[b * 3 + 1], z - R[b * 3 + 2], out);
    out[0] += P[b * 3]; out[1] += P[b * 3 + 1]; out[2] += P[b * 3 + 2];
  }

  /** Brings a wrist to (x,y,z), bending the elbow toward (px,py,pz). Weight blends from where the clip has it. */
  private reach(right: boolean, x: number, y: number, z: number, px: number, py: number, pz: number, w: number) {
    const up = right ? J.upR : J.upL, lo = up + 1, hand = up + 2;
    const sx = P[up * 3], sy = P[up * 3 + 1], sz = P[up * 3 + 2], ex = P[lo * 3] - sx, ey = P[lo * 3 + 1] - sy, ez = P[lo * 3 + 2] - sz;
    const hx = P[hand * 3], hy = P[hand * 3 + 1], hz = P[hand * 3 + 2];
    const l1 = Math.hypot(ex, ey, ez), l2 = Math.hypot(hx - P[lo * 3], hy - P[lo * 3 + 1], hz - P[lo * 3 + 2]);
    let tx = hx + (x - hx) * w - sx, ty = hy + (y - hy) * w - sy, tz = hz + (z - hz) * w - sz;
    let d = Math.hypot(tx, ty, tz) || 1e-3;
    const max = (l1 + l2) * 0.995, min = Math.abs(l1 - l2) + 0.05, dd = Math.min(max, Math.max(min, d));
    tx *= dd / d; ty *= dd / d; tz *= dd / d; d = dd;
    const nx = tx / d, ny = ty / d, nz = tz / d;
    // pole direction, made square to the reach
    let ox = ex + (px - ex) * w, oy = ey + (py - ey) * w, oz = ez + (pz - ez) * w;
    const k = ox * nx + oy * ny + oz * nz; ox -= k * nx; oy -= k * ny; oz -= k * nz;
    const ol = Math.hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
    const ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    const Ex = (nx * ca + ox * sa) * l1, Ey = (ny * ca + oy * sa) * l1, Ez = (nz * ca + oz * sa) * l1;
    fromTo(ex, ey, ez, Ex, Ey, Ez, q2); pre(q2, Q, up * 4);
    const fx = hx - P[lo * 3], fy = hy - P[lo * 3 + 1], fz = hz - P[lo * 3 + 2];
    fromTo(fx, fy, fz, tx - Ex, ty - Ey, tz - Ez, q2);
    for (let b = lo; b < lo + 8; b++) pre(q2, Q, b * 4);
    this.place(lo, lo + 8);
  }

  /** Closes the hand round something. */
  private fist(right: boolean, w: number, curl = 1) {
    const h = right ? J.handR : J.handL, s = right ? 1 : -1;
    for (let k = 0; k < 6; k++) {
      const b = h + 1 + k, an = k < 2 ? 0 : (k % 2 === 0 ? 1.25 : 2.6) * curl * (k < 4 ? 0.9 : 1);
      if (k < 2) axis(0, 1, 0, s * (k ? 0.9 : 0.4) * curl, q2); else axis(0, 0, 1, s * an, q2);
      const o = b * 4, ho = h * 4;
      // hand * curl
      const a = Q[ho], c = Q[ho + 1], d = Q[ho + 2], g = Q[ho + 3], x = q2[0], y = q2[1], z = q2[2], t = q2[3];
      let r0 = g * x + a * t + c * z - d * y, r1 = g * y - a * z + c * t + d * x, r2 = g * z + a * y - c * x + d * t, r3 = g * t - a * x - c * y - d * z;
      if (r0 * Q[o] + r1 * Q[o + 1] + r2 * Q[o + 2] + r3 * Q[o + 3] < 0) { r0 = -r0; r1 = -r1; r2 = -r2; r3 = -r3; }
      Q[o] += (r0 - Q[o]) * w; Q[o + 1] += (r1 - Q[o + 1]) * w; Q[o + 2] += (r2 - Q[o + 2]) * w; Q[o + 3] += (r3 - Q[o + 3]) * w;
    }
    this.norm(h + 1, h + 7); this.place(h + 1, h + 7);
  }

  /** Takes back most of a knee's bend beyond a small one. */
  private hobble(thigh: number) {
    const t = thigh * 4, c = t + 4, a = -Q[t], b = -Q[t + 1], d = -Q[t + 2], g = Q[t + 3], x = Q[c], y = Q[c + 1], z = Q[c + 2], w = Q[c + 3];
    // bend = shin * inverse(thigh)
    let r0 = w * a + x * g + y * d - z * b, r1 = w * b - x * d + y * g + z * a, r2 = w * d + x * b - y * a + z * g, r3 = w * g - x * a - y * b - z * d;
    if (r3 < 0) { r0 = -r0; r1 = -r1; r2 = -r2; r3 = -r3; }
    const an = 2 * Math.acos(Math.min(1, r3)), over = an - 0.3;
    if (over <= 0) return;
    const n = Math.hypot(r0, r1, r2) || 1;
    axis(r0 / n, r1 / n, r2 / n, -over * 0.62, q1);
    for (let k = 1; k < 4; k++) pre(q1, Q, (thigh + k) * 4);
  }

  private norm(from: number, to: number) { for (let o = from * 4; o < to * 4; o += 4) { const n = 1 / Math.hypot(Q[o], Q[o + 1], Q[o + 2], Q[o + 3]); Q[o] *= n; Q[o + 1] *= n; Q[o + 2] *= n; Q[o + 3] *= n; } }

  /** Hands (and hips) put where no clip puts them. `k` is the phase 0..1. */
  private layer(name: LayerName, k: number, w: number) {
    const s = Math.sin(k * Math.PI * 2);
    switch (name) {
      case 'shout':
        this.at(J.head, -0.1, 1.49, 0.21, u); this.reach(true, u[0], u[1], u[2], -0.35, -0.2, 0.1, w);
        this.at(J.head, 0.1, 1.49, 0.21, u); this.reach(false, u[0], u[1], u[2], 0.35, -0.2, 0.1, w); break;
      case 'pray': // the right hand raised before the mouth, the left at the waist, as on the seals
        this.at(J.head, -0.075, 1.48 + s * 0.008, 0.235, u); this.reach(true, u[0], u[1], u[2], -0.22, -0.4, 0.05, w);
        this.at(J.spine2, 0.0, 1.17, 0.21, u); this.reach(false, u[0], u[1], u[2], 0.35, -0.2, -0.05, w); break;
      case 'wave':
        this.at(J.spine3, -0.36 + Math.sin(k * Math.PI * 6) * 0.11, 1.86, 0.14, u); this.reach(true, u[0], u[1], u[2], -0.4, -0.1, 0, w); break;
      case 'point':
        this.at(J.spine3, -0.2, 1.47 + s * 0.012, 0.6, u); this.reach(true, u[0], u[1], u[2], -0.2, -0.4, 0, w); break;
      case 'cower':
        this.at(J.head, -0.13, 1.76, 0.03, u); this.reach(true, u[0], u[1], u[2], -0.3, 0, 0.35, w);
        this.at(J.head, 0.13, 1.74, 0.05, u); this.reach(false, u[0], u[1], u[2], 0.3, 0, 0.35, w); break;
      case 'pole':
        this.at(J.spine1, -0.3, 1.5 + s * 0.17, 0.3, u); this.reach(true, u[0], u[1], u[2], -0.4, -0.2, 0, w);
        this.at(J.spine1, -0.24, 1.08 + s * 0.17, 0.32, u); this.reach(false, u[0], u[1], u[2], 0.3, -0.3, 0, w);
        this.fist(false, w); break;
      default: break;
    }
  }

  /**
   * Writes the pose into `out` at `off`. `headOut` gets the top of the head in model space.
   */
  eval(out: Float32Array, off: number, vr: Variant, s: PoseIn, headOut?: { x: number; y: number; z: number }) {
    const R = (this.rest = vr.rig.rest), hip = vr.rig.hip;
    this.sample(s.a, s.altA, s.ta, Q, pel);
    const w = s.b ? s.wb : 0;
    if (s.b && w > 0.001) {
      this.sample(s.b, s.altB, s.tb, QB, pelB);
      for (let o = 0; o < B * 4; o += 4) {
        const k = Q[o] * QB[o] + Q[o + 1] * QB[o + 1] + Q[o + 2] * QB[o + 2] + Q[o + 3] * QB[o + 3] < 0 ? -w : w;
        for (let n = 0; n < 4; n++) Q[o + n] = Q[o + n] * (1 - w) + QB[o + n] * k;
      }
      for (let n = 0; n < 3; n++) pel[n] += (pelB[n] - pel[n]) * w;
    }
    this.norm(0, B);
    const lay = (d: AnimDef | null) => d?.layer, la = lay(s.a), lb = lay(s.b);
    const wr = (la === 'ride' ? 1 - w : 0) + (lb === 'ride' ? w : 0);
    const lenA = this.length(s.a, s.altA), ka = lenA ? s.ta / lenA : 0, lenB = s.b ? this.length(s.b, s.altB) : 0, kb = lenB ? s.tb / lenB : 0;
    if (wr > 0) { // astride: thighs out, shins down
      this.turn(0, 1, 0, 0.62 * wr, J.thighL, J.footL + 2); this.turn(0, 1, 0, -0.62 * wr, J.thighR, J.footR + 2);
      this.turn(1, 0, 0, 0.35 * wr, J.thighL, J.thighL + 1); this.turn(1, 0, 0, 0.35 * wr, J.thighR, J.thighR + 1);
    }
    const ease = (s.a.ease ?? 0) * (1 - w) + (s.b?.ease ?? 0) * w;
    if (ease > 0) { // feet closer together
      const e = ease * (s.a.gait ? 0.03 : s.a.clip === 'Idle_Loop' || s.a.clip === 'Idle_Talking_Loop' ? vr.narrow : 0);
      this.turn(0, 0, 1, -e, J.thighL, J.ballL + 1); this.turn(0, 0, 1, e, J.thighR, J.ballR + 1);
    }
    if (vr.long && (s.a.gait || s.b?.gait)) { this.hobble(J.thighL); this.hobble(J.thighR); }
    if (vr.stoop) { this.turn(1, 0, 0, vr.stoop, 1, 26); this.turn(1, 0, 0, vr.stoop * 0.5, 2, 26); this.turn(1, 0, 0, -vr.stoop * 1.1, 4, 6); }
    const wg = (la === 'stagger' ? 1 - w : 0) * Math.sin(Math.min(1, ka) * Math.PI) + (lb === 'stagger' ? w * Math.sin(Math.min(1, kb) * Math.PI) : 0);
    if (wg > 0) { // pushed off balance: folds forward over one leg, arms out
      this.turn(1, 0, 0, 0.55 * wg, 1, 26); this.turn(0, 0, 1, 0.16 * wg, 0, B);
      this.turn(1, 0, 0, -0.6 * wg, J.thighL, J.ballL + 1); this.turn(1, 0, 0, 0.35 * wg, J.thighR, J.ballR + 1); this.turn(1, 0, 0, 0.55 * wg, J.calfL, J.ballL + 1);
      this.turn(0, 0, 1, 0.8 * wg, J.upL, J.clavR); this.turn(0, 0, 1, -0.9 * wg, J.upR, J.thighL);
      pel[1] -= 0.05 * wg;
    }
    let yaw = s.lookYaw;
    if (la === 'search') yaw += Math.sin(ka * Math.PI) * 0.9 * (1 - w);
    if (yaw || s.lookPitch) {
      this.turn(0, 1, 0, yaw * 0.2, 2, 26);
      this.turn(0, 1, 0, yaw * 0.3, J.neck, J.head + 1); this.turn(0, 1, 0, yaw * 0.5, J.head, J.head + 1);
      if (s.lookPitch) this.turn(Math.cos(yaw), 0, -Math.sin(yaw), s.lookPitch, J.head, J.head + 1);
    }
    for (let n = 0; n < 3; n++) P[n] = pel[n] * hip;
    P[1] += wr * 0.62;
    this.place(1, B);
    if (ease > 0) { this.fist(true, ease * 0.85, 0.28); this.fist(false, ease * 0.85, 0.28); }
    if (la) this.layer(la, ka, 1 - w);
    if (lb && w > 0.01) this.layer(lb, kb, w);
    const socket = this.carry(out, off, s, la === 'pole' || (lb === 'pole' && w > 0.5));
    if (!socket) this.dropSocket(out, off);

    // joints
    const hs = vr.head;
    for (let b = 0; b < B; b++) {
      const h = b === J.head, x = R[b * 3] * (h ? hs[0] : 1), y = R[b * 3 + 1] * (h ? hs[1] : 1), z = R[b * 3 + 2] * (h ? hs[2] : 1);
      rot(Q, b * 4, x, y, z, v);
      writeMat(out, off + b * 12, Q, b * 4, P[b * 3] - v[0], P[b * 3 + 1] - v[1], P[b * 3 + 2] - v[2], h ? hs[0] : 1, h ? hs[1] : 1, h ? hs[2] : 1);
    }
    this.cloth(out, off, s.swayX, s.swayZ);
    // left hand socket, and the ground
    this.at(J.handL, R[J.handL * 3] + 0.1, R[J.handL * 3 + 1] - 0.025, R[J.handL * 3 + 2] + 0.01, u);
    writeMat(out, off + J.sockL * 12, Q, J.handL * 4, u[0], u[1], u[2]);
    const g = off + J.ground * 12;
    out.fill(0, g, g + 12); out[g] = out[g + 5] = out[g + 10] = 1;
    if (headOut) { this.at(J.head, 0, R[J.head * 3 + 1] + 0.2 * hs[1], 0.02, u); headOut.x = u[0]; headOut.y = u[1]; headOut.z = u[2]; }
  }

  private dropSocket(out: Float32Array, off: number) { const o = off + J.sockR * 12; out.fill(0, o, o + 12); }

  /** Right-hand load: puts the arm to it and writes the socket it is drawn on. False when nothing is shown. */
  private carry(out: Float32Array, off: number, s: PoseIn, poling: boolean): boolean {
    const how = s.a.carry, o = off + J.sockR * 12, w = s.carryW;
    if (poling) {
      this.fist(true, 1);
      this.at(J.handR, this.rest[J.handR * 3] - 0.09, this.rest[J.handR * 3 + 1] - 0.03, this.rest[J.handR * 3 + 2], u);
      axis(1, 0, 0, -0.1, q1); writeMat(out, o, q1, 0, u[0], u[1], u[2]);
      return true;
    }
    if (s.carry === 'none' || how === 'away') return false;
    let mode = s.carry;
    if (how === 'fist') { if (mode === 'upright' || mode === 'fist' || mode === 'slope') mode = 'fist'; else if (mode !== 'drape' && mode !== 'back') return false; }
    const front = s.a === ANIMS.carry_walk || s.a === ANIMS.carry_idle;
    if (front && (mode === 'head' || mode === 'hip' || mode === 'shoulder' || mode === 'back')) { // in both arms
      u[0] = (P[J.handL * 3] + P[J.handR * 3]) / 2; u[1] = (P[J.handL * 3 + 1] + P[J.handR * 3 + 1]) / 2 - 0.06; u[2] = (P[J.handL * 3 + 2] + P[J.handR * 3 + 2]) / 2 + 0.1;
      axis(0, 1, 0, 0, q1); writeMat(out, o, q1, 0, u[0], u[1], u[2]);
      return true;
    }
    const R = this.rest, hx = J.handR * 3;
    switch (mode) {
      case 'upright': { // staff or spear: planted as he goes
        const step = s.a.gait ? Math.max(0, Math.sin((s.ta / this.length(s.a, s.altA)) * Math.PI * 2)) * 0.05 : 0;
        this.at(J.spine1, -0.36, 1.16 + step, 0.24, u); this.reach(true, u[0], u[1], u[2], -0.35, -0.35, -0.15, w); this.fist(true, w);
        this.at(J.handR, R[hx] - 0.09, R[hx + 1] - 0.03, R[hx + 2], u);
        axis(1, 0, 0, s.a.gait ? 0.06 : 0, q1); writeMat(out, o, q1, 0, u[0], u[1], u[2]);
        return true;
      }
      case 'fist': // in the closed hand, pointing out of the thumb side
        this.fist(true, 1);
        this.at(J.handR, R[hx] - 0.09, R[hx + 1] - 0.03, R[hx + 2], u);
        axis(1, 0, 0, Math.PI / 2, q1); q2.set([Q[J.handR * 4], Q[J.handR * 4 + 1], Q[J.handR * 4 + 2], Q[J.handR * 4 + 3]]);
        pre(q2, q1, 0); writeMat(out, o, q1, 0, u[0], u[1], u[2]);
        return true;
      case 'head': // one hand up to steady it
        this.at(J.head, -0.2, 1.87, 0.03, u); this.reach(true, u[0], u[1], u[2], -0.45, 0, 0.1, w);
        this.at(J.head, 0, R[J.head * 3 + 1] + 0.205, 0.0, u);
        axis(0, 1, 0, 0, q1); writeMat(out, o, q1, 0, u[0], u[1], u[2]);
        return true;
      case 'hip':
        this.at(J.pelvis, -0.33, 1.1, 0.14, u); this.reach(true, u[0], u[1], u[2], -0.35, -0.1, -0.3, w);
        this.at(J.pelvis, -0.3, 1.0, 0.03, u); axis(0, 0, 1, 0.12, q1); writeMat(out, o, q1, 0, u[0], u[1], u[2]);
        return true;
      case 'shoulder':
        this.at(J.spine3, -0.27, 1.79, 0.1, u); this.reach(true, u[0], u[1], u[2], -0.45, 0, 0.15, w);
        this.at(J.spine3, -0.2, 1.5, -0.01, u); axis(0, 0, 1, 0.1, q1); writeMat(out, o, q1, 0, u[0], u[1], u[2]);
        return true;
      case 'back':
        this.at(J.spine3, -0.17, 1.5, 0.17, u); this.reach(true, u[0], u[1], u[2], -0.3, -0.4, 0.05, w); this.fist(true, w);
        this.at(J.spine3, 0, 0, 0, u); writeMat(out, o, Q, J.spine3 * 4, u[0], u[1], u[2]);
        return true;
      case 'slope':
        this.at(J.spine3, -0.17, 1.3, 0.27, u); this.reach(true, u[0], u[1], u[2], -0.35, -0.35, -0.1, w); this.fist(true, w);
        this.at(J.handR, R[hx] - 0.09, R[hx + 1] - 0.03, R[hx + 2], u);
        axis(1, 0, 0, -0.95, q1); writeMat(out, o, q1, 0, u[0], u[1], u[2]);
        return true;
      case 'tablet':
        this.at(J.spine2, 0.05, 1.2, 0.27, u); this.reach(false, u[0], u[1], u[2], 0.35, -0.2, -0.1, w);
        this.at(J.spine2, -0.1, 1.27, 0.3, u); this.reach(true, u[0], u[1], u[2], -0.35, -0.2, -0.1, w);
        this.at(J.spine2, 0.0, 1.235, 0.335, u); axis(1, 0, 0, 0.6, q1); writeMat(out, o, q1, 0, u[0], u[1], u[2]);
        return true;
      case 'drape':
        this.at(J.spine3, 0, 0, 0, u); writeMat(out, o, Q, J.spine3 * 4, u[0], u[1], u[2]);
        return true;
      default: return false;
    }
  }

  /** The two rings of the skirt. */
  private cloth(out: Float32Array, off: number, swayX: number, swayZ: number) {
    const R = this.rest;
    const mid = (a: number, b: number, s: ArrayLike<number>, k: number) => (s[a * 3 + k] + s[b * 3 + k]) / 2;
    const hx = mid(J.thighL, J.thighR, P, 0), hy = mid(J.thighL, J.thighR, P, 1), hz = mid(J.thighL, J.thighR, P, 2);
    const h0y = mid(J.thighL, J.thighR, R, 1), h0z = mid(J.thighL, J.thighR, R, 2);
    // knees
    const kx = mid(J.calfL, J.calfR, P, 0), ky = mid(J.calfL, J.calfR, P, 1), kz = mid(J.calfL, J.calfR, P, 2);
    const k0y = mid(J.calfL, J.calfR, R, 1), k0z = mid(J.calfL, J.calfR, R, 2);
    rot(Q, 0, 0, k0y - h0y, k0z - h0z, v);
    fromTo(v[0], v[1], v[2], kx - hx, ky - hy, kz - hz, q2);
    q1[0] = Q[0]; q1[1] = Q[1]; q1[2] = Q[2]; q1[3] = Q[3]; pre(q2, q1, 0);
    this.ring(out, off + J.knee * 12, J.calfL, J.calfR, kx, ky, kz, k0y, k0z, 0, 0, 0.85);
    // ankles
    // Walking, the hem keeps to the planted foot; the lifted one only pushes at it.
    const lift = P[J.footL * 3 + 1] - P[J.footR * 3 + 1], wl = 0.5 - Math.max(-0.38, Math.min(0.38, lift * 2.2)), wR = 1 - wl;
    let ax = P[J.footL * 3] * 0.5 + P[J.footR * 3] * 0.5, ay = P[J.footL * 3 + 1] * wl + P[J.footR * 3 + 1] * wR, az = P[J.footL * 3 + 2] * wl + P[J.footR * 3 + 2] * wR;
    const a0y = mid(J.footL, J.footR, R, 1), a0z = mid(J.footL, J.footR, R, 2);
    rot(q1, 0, 0, a0y - k0y, a0z - k0z, v);
    // On his feet, cloth hangs rather than follows the shins; seated or down, it lies along them.
    const legs = Math.hypot(hx - kx, hy - ky, hz - kz) || 1, m = 0.4 + 0.6 * Math.min(1, Math.max(0, (0.93 - (hy - ky) / legs) * 4));
    ax = (kx + v[0]) * (1 - m) + ax * m; ay = (ky + v[1]) * (1 - m) + ay * m; az = (kz + v[2]) * (1 - m) + az * m;
    fromTo(v[0], v[1], v[2], ax - kx, ay - ky, az - kz, q2); pre(q2, q1, 0);
    this.ring(out, off + J.hem * 12, J.footL, J.footR, ax, ay, az, a0y, a0z, swayX, swayZ, 0.8);
  }

  /** q1 holds the ring's turn. Each of the eight is moved out as far as the further leg pushes it. */
  private ring(out: Float32Array, o: number, l: number, r: number, cx: number, cy: number, cz: number, c0y: number, c0z: number, sx: number, sz: number, k: number) {
    const R = this.rest;
    rot(q1, 0, 0, c0y, c0z, u);
    const tx = cx - u[0] + sx, ty = cy - u[1], tz = cz - u[2] + sz;
    // Cloth has only so much width: pulled out fore and aft, it draws in at the sides.
    rot(q1, 0, 0, 0, 1, v);
    const pull = Math.abs((P[l * 3] - P[r * 3]) * v[0] + (P[l * 3 + 1] - P[r * 3 + 1]) * v[1] + (P[l * 3 + 2] - P[r * 3 + 2]) * v[2]) * 0.16;
    for (let i = 0; i < RING; i++) {
      const an = (i / RING) * Math.PI * 2, ex = Math.sin(an), ez = Math.cos(an);
      const h0 = Math.max(R[l * 3] * ex + (R[l * 3 + 2] - c0z) * ez, R[r * 3] * ex + (R[r * 3 + 2] - c0z) * ez);
      rot(q1, 0, ex, 0, ez, v);
      const h = Math.max((P[l * 3] - cx) * v[0] + (P[l * 3 + 1] - cy) * v[1] + (P[l * 3 + 2] - cz) * v[2], (P[r * 3] - cx) * v[0] + (P[r * 3 + 1] - cy) * v[1] + (P[r * 3 + 2] - cz) * v[2]);
      const d = Math.max(-0.05, Math.min(0.32, (h - h0) * k)) - Math.min(0.07, pull * ex * ex);
      writeMat(out, o + i * 12, q1, 0, tx + v[0] * d, ty + v[1] * d, tz + v[2] * d);
    }
  }
}

export const animDef = (n: AnimName): AnimDef => ANIMS[n];
