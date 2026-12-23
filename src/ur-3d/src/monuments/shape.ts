import type { Anchor, MaterialName, Surface, Vec3 } from '../core/api';
import { hash32 } from '../core/rng';

/**
 * A pure recorder of masonry: triangles per material and the solids to stand on, written in a
 * turned local frame (local +x is (cos rot, -sin rot), +z is (sin rot, cos rot), as Building)
 * with y absolute. No three.js, so every wall can be tested without a renderer.
 */
export type RGB = readonly [number, number, number];
export type P3 = readonly [number, number, number];
export interface Frame { x: number; z: number; rot: number }
export interface Part { pos: number[]; nor: number[]; col: number[]; ix: number[] }
export interface Tag { surface: Surface; part: string; layer?: number }
export type Solid = Tag & ({ kind: 'box'; c: Vec3; h: Vec3; rot: number } | { kind: 'mesh'; v: number[]; i: number[] } | { kind: 'cylinder'; c: Vec3; half: number; r: number });

/** Something for the rest of the game: a light, smoke, a spot for people. `rot` as Door.facing, in the local frame. */
export interface Mark { kind: 'lamp' | 'torch' | 'smoke' | Anchor['kind']; x: number; y: number; z: number; rot?: number; what?: string; size?: number; radius?: number }

export interface Opt {
  /** Multiplies the material: a grey or a colour. */
  tint?: number | RGB;
  /** Ground level at the wall's foot: the lowest metre is darker, damp and scuffed. */
  foot?: number;
  /** What the solid is called; false for none. Default 'wall'. */
  solid?: string | false;
  surface?: Surface;
  /** Faces left out: any of 'n' (z0) 'e' (x1) 's' (z1) 'w' (x0) 't' 'b'. The bottom is left out unless 'B' is given. */
  skip?: string;
  /** Another material on top. */
  top?: MaterialName;
  /** Light variation box by box, 0..1 (default 0.06). */
  vary?: number;
}

const SURFACE: Partial<Record<MaterialName, Surface>> = {
  plaster: 'plaster', plaster_white: 'plaster', mudbrick: 'mudbrick', bakedbrick: 'bakedbrick', bitumen: 'bitumen', roof: 'mudbrick', wood: 'wood', stone: 'stone', rubble: 'mudbrick', reed: 'reed', reed_mat: 'reed',
};
export const surfaceOf = (m: MaterialName): Surface => SURFACE[m] ?? 'mudbrick';
const FOOT = [0.68, 0.84, 0.96] as const;

export class Shape {
  readonly parts = new Map<MaterialName, Part>();
  readonly solids: Solid[] = [];
  /** In map coordinates. */
  readonly marks: Mark[] = [];
  private c = 1; private s = 0; private ox = 0; private oz = 0; private r = 0; private n = 0;
  /** Without small detail or solids: what is seen from far off. */
  constructor(readonly name: string, frame: Frame = { x: 0, z: 0, rot: 0 }, readonly lite = false) { this.at(frame); }

  at(f: Frame): this { this.ox = f.x; this.oz = f.z; this.r = f.rot; this.c = Math.cos(f.rot); this.s = Math.sin(f.rot); return this; }
  get frame(): Frame { return { x: this.ox, z: this.oz, rot: this.r }; }
  world(x: number, y: number, z: number): Vec3 { return { x: this.ox + x * this.c + z * this.s, y, z: this.oz - x * this.s + z * this.c }; }
  get triangles() { let n = 0; for (const p of this.parts.values()) n += p.ix.length / 3; return n; }

  private part(m: MaterialName): Part {
    let p = this.parts.get(m); if (!p) this.parts.set(m, (p = { pos: [], nor: [], col: [], ix: [] }));
    return p;
  }
  /** A repeatable number 0..1 for the k-th thing built. */
  dice(k = this.n++): number { return (hash32(this.name, k) >>> 8) / 0x1000000; }

  /** Four corners counter-clockwise seen from outside, a colour for each. */
  quad(m: MaterialName, a: P3, b: P3, c: P3, d: P3, ca: RGB, cb: RGB = ca, cc: RGB = ca, cd: RGB = ca) {
    const p = this.part(m), o = p.pos.length / 3, C = this.c, S = this.s;
    let ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2]; const vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    const wx = nx * C + nz * S, wz = -nx * S + nz * C;
    for (const [q, k] of [[a, ca], [b, cb], [c, cc], [d, cd]] as const) {
      p.pos.push(this.ox + q[0] * C + q[2] * S, q[1], this.oz - q[0] * S + q[2] * C); p.nor.push(wx, ny, wz); p.col.push(k[0], k[1], k[2]);
    }
    p.ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    ux = 0; uy = 0; uz = 0;
  }
  tri(m: MaterialName, a: P3, b: P3, c: P3, k: RGB) {
    const p = this.part(m), o = p.pos.length / 3, C = this.c, S = this.s;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    for (const q of [a, b, c]) { p.pos.push(this.ox + q[0] * C + q[2] * S, q[1], this.oz - q[0] * S + q[2] * C); p.nor.push((nx * C + nz * S) / l, ny / l, (-nx * S + nz * C) / l); p.col.push(k[0], k[1], k[2]); }
    p.ix.push(o, o + 1, o + 2);
  }

  tint(o: Opt, k?: number): RGB {
    const v = o.vary ?? 0.06, d = v ? 1 + (this.dice(k) - 0.5) * 2 * v : 1, t = o.tint ?? 1;
    return typeof t === 'number' ? [t * d, t * d, t * d] : [t[0] * d, t[1] * d, t[2] * d];
  }

  /** An upright face from (ax,az) to (bx,bz), seen with a on the left; the top may lean. */
  face(m: MaterialName, ax: number, az: number, bx: number, bz: number, y0: number, y1: number, t: RGB, foot?: number, a1?: readonly [number, number], b1?: readonly [number, number]) {
    if (y1 - y0 < 1e-4) return;
    const ys = [y0]; const shade = [foot === undefined ? 1 : FOOT[0]];
    if (foot !== undefined && !this.lite) {
      for (const [dy, k] of [[0.02, FOOT[0]], [0.5, FOOT[1]], [1.5, FOOT[2]]] as const) if (foot + dy > y0 + 0.05 && foot + dy < y1 - 0.05) { ys.push(foot + dy); shade.push(k); }
    }
    ys.push(y1); shade.push(foot === undefined ? 1 : y1 - foot < 0.3 ? 0.8 : y1 - foot < 1 ? 0.9 : 1.03);
    const at = (x: number, z: number, e: readonly [number, number] | undefined, y: number): P3 => { if (!e) return [x, y, z]; const k = (y - y0) / (y1 - y0); return [x + (e[0] - x) * k, y, z + (e[1] - z) * k]; };
    for (let i = 0; i + 1 < ys.length; i++) {
      const p = shade[i]!, q = shade[i + 1]!, lo: RGB = [t[0] * p, t[1] * p, t[2] * p], hi: RGB = [t[0] * q, t[1] * q, t[2] * q];
      this.quad(m, at(ax, az, a1, ys[i]!), at(bx, bz, b1, ys[i]!), at(bx, bz, b1, ys[i + 1]!), at(ax, az, a1, ys[i + 1]!), lo, lo, hi, hi);
    }
  }

  /** An upright block. `inset` leans every side inward toward the top. */
  box(m: MaterialName, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Opt = {}, inset = 0): this {
    if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3 || z1 - z0 < 1e-3) return this;
    const t = this.tint(o), k = o.skip ?? '', i = inset, e = (x: number, z: number) => (i ? ([x, z] as const) : undefined);
    if (!k.includes('n')) this.face(m, x1, z0, x0, z0, y0, y1, t, o.foot, e(x1 - i, z0 + i), e(x0 + i, z0 + i));
    if (!k.includes('e')) this.face(m, x1, z1, x1, z0, y0, y1, t, o.foot, e(x1 - i, z1 - i), e(x1 - i, z0 + i));
    if (!k.includes('s')) this.face(m, x0, z1, x1, z1, y0, y1, t, o.foot, e(x0 + i, z1 - i), e(x1 - i, z1 - i));
    if (!k.includes('w')) this.face(m, x0, z0, x0, z1, y0, y1, t, o.foot, e(x0 + i, z0 + i), e(x0 + i, z1 - i));
    if (!k.includes('t')) this.quad(o.top ?? m, [x0 + i, y1, z1 - i], [x1 - i, y1, z1 - i], [x1 - i, y1, z0 + i], [x0 + i, y1, z0 + i], t);
    if (k.includes('B')) this.quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [t[0] * 0.6, t[1] * 0.6, t[2] * 0.6]);
    if (o.solid !== false) {
      if (!i) this.block(x0, x1, y0, y1, z0, z1, o.solid ?? 'wall', o.surface ?? surfaceOf(m));
      else this.hull([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [[x0 + i, y1, z0 + i], [x1 - i, y1, z0 + i], [x1 - i, y1, z1 - i], [x0 + i, y1, z1 - i]], o.solid ?? 'wall', o.surface ?? surfaceOf(m));
    }
    return this;
  }

  /** A six-sided block of any lean: bottoms and tops in the order (x0,z0) (x1,z0) (x1,z1) (x0,z1). */
  hexa(m: MaterialName, b: readonly P3[], t: readonly P3[], o: Opt = {}): this {
    const k = this.tint(o), d: RGB = [k[0] * 0.8, k[1] * 0.8, k[2] * 0.8], lo = o.foot !== undefined ? d : k, skip = o.skip ?? '';
    'nesw'.split('').forEach((f, i) => { if (skip.includes(f)) return; const j = (i + 1) % 4; this.quad(m, b[j]!, b[i]!, t[i]!, t[j]!, lo, lo, k, k); });
    if (!skip.includes('t')) this.quad(o.top ?? m, t[3]!, t[2]!, t[1]!, t[0]!, k);
    if (skip.includes('B')) this.quad(m, b[0]!, b[1]!, b[2]!, b[3]!, d);
    if (o.solid !== false) this.hull(b, t, o.solid ?? 'wall', o.surface ?? surfaceOf(m));
    return this;
  }

  mark(kind: Mark['kind'], x: number, y: number, z: number, o: Partial<Mark> = {}) {
    if (this.lite) return;
    this.marks.push({ ...o, kind, ...this.world(x, y, z), rot: (o.rot ?? 0) + this.r });
  }

  // ── solids ──
  block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, part = 'wall', surface: Surface = 'mudbrick') {
    if (this.lite) return;
    this.solids.push({ kind: 'box', c: this.world((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), h: { x: (x1 - x0) / 2, y: (y1 - y0) / 2, z: (z1 - z0) / 2 }, rot: this.r, part, surface });
  }
  hull(b: readonly P3[], t: readonly P3[], part = 'wall', surface: Surface = 'mudbrick') {
    if (this.lite) return;
    const v: number[] = []; for (const q of [...b, ...t]) { const w = this.world(q[0], q[1], q[2]); v.push(w.x, w.y, w.z); }
    this.solids.push({ kind: 'mesh', v, i: [0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 3, 6, 7, 3, 7, 0, 0, 7, 4, 4, 7, 6, 4, 6, 5, 0, 1, 2, 0, 2, 3], part, surface });
  }
  /** A round post; drawn and solid. */
  post(m: MaterialName, x: number, z: number, y0: number, y1: number, r: number, o: Opt & { sides?: number; r1?: number } = {}): this {
    const n = o.sides ?? 7, r1 = o.r1 ?? r, k = this.tint(o), d: RGB = o.foot === undefined ? k : [k[0] * 0.75, k[1] * 0.75, k[2] * 0.75];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.quad(m, [x + cb * r, y0, z + sb * r], [x + ca * r, y0, z + sa * r], [x + ca * r1, y1, z + sa * r1], [x + cb * r1, y1, z + sb * r1], d, d, k, k);
      if (r1 > 0.01) this.tri(m, [x, y1, z], [x + cb * r1, y1, z + sb * r1], [x + ca * r1, y1, z + sa * r1], k);
    }
    if (o.solid !== false && !this.lite) this.solids.push({ kind: 'cylinder', c: this.world(x, (y0 + y1) / 2, z), half: (y1 - y0) / 2, r: Math.max(r, r1), part: o.solid ?? 'post', surface: o.surface ?? surfaceOf(m) });
    return this;
  }
  /** Half of a round column standing on a wall face; `dir` points out of the wall (0 = +x, then towards +z). */
  halfColumn(m: MaterialName, x: number, z: number, y0: number, y1: number, r: number, dir: number, o: Opt = {}) {
    const n = this.lite ? 2 : 5, k = this.tint(o);
    for (let i = 0; i < n; i++) {
      const a = dir - Math.PI / 2 + (i / n) * Math.PI, b = dir - Math.PI / 2 + ((i + 1) / n) * Math.PI;
      this.face(m, x + Math.cos(b) * r, z + Math.sin(b) * r, x + Math.cos(a) * r, z + Math.sin(a) * r, y0, y1, k, o.foot);
      this.tri(m, [x, y1, z], [x + Math.cos(b) * r, y1, z + Math.sin(b) * r], [x + Math.cos(a) * r, y1, z + Math.sin(a) * r], k);
    }
  }

  /**
   * A flight of steps rising from (fromY) at `from` to `toY` at `to` along local x or z, between
   * `side0` and `side1` on the other axis. Drawn as steps on a solid mass; walked as a ramp.
   */
  stairs(m: MaterialName, axis: 'x' | 'z', from: number, to: number, fromY: number, toY: number, side0: number, side1: number, o: Opt & { steps: number; bottom?: number }): this {
    const { steps } = o, run = to - from, up = Math.sign(run), t = run / steps, r = (toY - fromY) / steps, bottom = o.bottom ?? fromY - 1;
    const P = (a: number, y: number, s: number): P3 => (axis === 'x' ? [a, y, s] : [s, y, a]);
    // Order corners so that every quad faces outward whichever way the flight runs.
    const flip = (axis === 'x') === (up > 0), Q = (a: P3, b: P3, c: P3, d: P3, k: RGB, k2: RGB = k) => (flip ? this.quad(m, a, b, c, d, k, k, k2, k2) : this.quad(m, b, a, d, c, k, k, k2, k2));
    const base = this.tint({ ...o, vary: 0 });
    if (this.lite) {
      const n = 1; void n;
      Q(P(from, fromY, side0), P(from, fromY, side1), P(to, toY, side1), P(to, toY, side0), base);
    } else for (let i = 0; i < steps; i++) {
      const d = 0.93 + 0.1 * this.dice(i), a = from + t * i, y = fromY + r * (i + 1), k: RGB = [base[0] * d, base[1] * d, base[2] * d], dk: RGB = [k[0] * 0.66, k[1] * 0.66, k[2] * 0.66], w: RGB = [k[0] * 1.08, k[1] * 1.07, k[2] * 1.05];
      Q(P(a, y - r, side0), P(a, y - r, side1), P(a, y, side1), P(a, y, side0), dk, k);
      Q(P(a, y, side0), P(a, y, side1), P(a + t, y, side1), P(a + t, y, side0), w, k);
    }
    const skip = o.skip ?? '', lo: RGB = [base[0] * 0.75, base[1] * 0.75, base[2] * 0.75];
    const side = (s: number, first: boolean) => { const a = P(from, bottom, s), b = P(to, bottom, s), c = P(to, toY, s), d = P(from, fromY, s); if (first === flip) this.quad(m, a, b, c, d, lo, lo, base, base); else this.quad(m, b, a, d, c, lo, lo, base, base); };
    if (!skip.includes('0')) side(side0, false);
    if (!skip.includes('1')) side(side1, true);
    if (!skip.includes('end')) { const a = P(to, bottom, side0), b = P(to, bottom, side1), c = P(to, toY, side1), d = P(to, toY, side0); if (flip) this.quad(m, b, a, d, c, lo, lo, base, base); else this.quad(m, a, b, c, d, lo, lo, base, base); }
    if (o.solid !== false) {
      const l = r / 2, [lo0, lo1, y0, y1] = up > 0 ? [from, to, fromY + l, toY + l] : [to, from, toY + l, fromY + l];
      const c = (y: (hi: boolean) => number): P3[] => axis === 'x' ? [[lo0, y(false), side0], [lo1, y(true), side0], [lo1, y(true), side1], [lo0, y(false), side1]] : [[side0, y(false), lo0], [side1, y(false), lo0], [side1, y(true), lo1], [side0, y(true), lo1]];
      this.hull(c(() => bottom), c((hi) => (hi ? y1 : y0)), o.solid ?? 'stair', o.surface ?? surfaceOf(m));
    }
    return this;
  }
  /** A parapet or cheek that follows a flight's slope. */
  cheek(m: MaterialName, axis: 'x' | 'z', from: number, to: number, fromY: number, toY: number, side0: number, side1: number, bottom: number, o: Opt = {}): this {
    const [a, b, ya, yb] = from < to ? [from, to, fromY, toY] : [to, from, toY, fromY];
    const c = (y: (hi: boolean) => number): P3[] => axis === 'x' ? [[a, y(false), side0], [b, y(true), side0], [b, y(true), side1], [a, y(false), side1]] : [[side0, y(false), a], [side1, y(false), a], [side1, y(true), b], [side0, y(true), b]];
    return this.hexa(m, c(() => bottom), c((hi) => (hi ? yb : ya)), { solid: 'parapet', ...o });
  }
  /** Low growth in joints and on ledges. */
  tuft(x: number, y: number, z: number, size: number) {
    if (this.lite) return;
    const g = 0.8 + this.dice() * 0.5, k: RGB = [g * 1.15, g, g * 0.7], d: RGB = [k[0] * 0.5, k[1] * 0.5, k[2] * 0.5], a0 = this.dice() * 3;
    for (let i = 0; i < 4; i++) {
      const a = a0 + i * 0.8, s = size * (0.6 + this.dice() * 0.6), c = Math.cos(a) * s * 0.5, n = Math.sin(a) * s * 0.5, b = (this.dice() - 0.5) * s;
      this.quad('foliage', [x - c * 0.3, y - 0.03, z - n * 0.3], [x + c * 0.3, y - 0.03, z + n * 0.3], [x + c + b * 0.4, y + s, z + n], [x - c * 0.2 + b * 0.4, y + s * 0.8, z - n * 0.2], d, d, k, k);
    }
  }
}
