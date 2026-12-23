import * as THREE from 'three';
import type { Building, MaterialName } from '../core/api';

/** Growing vertex arrays, one per material, that become the merged meshes of a cell. */

export type Rgb = readonly [number, number, number];
export type V3 = readonly [number, number, number];

export class Buf {
  pos: Float32Array; nor: Int8Array; col: Uint8Array; ix: Uint32Array;
  nv = 0; ni = 0;
  constructor(verts = 2048) { this.pos = new Float32Array(3 * verts); this.nor = new Int8Array(4 * verts); this.col = new Uint8Array(4 * verts); this.ix = new Uint32Array(3 * verts); }
  private roomV(n: number) {
    if ((this.nv + n) * 3 <= this.pos.length) return;
    const k = Math.max(this.nv + n, this.nv * 2);
    const p = new Float32Array(k * 3); p.set(this.pos.subarray(0, this.nv * 3)); this.pos = p;
    const q = new Int8Array(k * 4); q.set(this.nor.subarray(0, this.nv * 4)); this.nor = q;
    const c = new Uint8Array(k * 4); c.set(this.col.subarray(0, this.nv * 4)); this.col = c;
  }
  private roomI(n: number) {
    if (this.ni + n <= this.ix.length) return;
    const x = new Uint32Array(Math.max(this.ni + n, this.ni * 2)); x.set(this.ix.subarray(0, this.ni)); this.ix = x;
  }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number): number {
    this.roomV(1);
    const i = this.nv++, l = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.nor[i * 4] = nx * l; this.nor[i * 4 + 1] = ny * l; this.nor[i * 4 + 2] = nz * l;
    this.col[i * 4] = r >= 1 ? 255 : r * 255; this.col[i * 4 + 1] = g >= 1 ? 255 : g * 255; this.col[i * 4 + 2] = b >= 1 ? 255 : b * 255; this.col[i * 4 + 3] = 255;
    return i;
  }
  /** A triangle, turned so that it faces along its first corner's normal. */
  tri(a: number, b: number, c: number) {
    this.roomI(3);
    const p = this.pos, n = this.nor;
    const ux = p[b * 3]! - p[a * 3]!, uy = p[b * 3 + 1]! - p[a * 3 + 1]!, uz = p[b * 3 + 2]! - p[a * 3 + 2]!;
    const vx = p[c * 3]! - p[a * 3]!, vy = p[c * 3 + 1]! - p[a * 3 + 1]!, vz = p[c * 3 + 2]! - p[a * 3 + 2]!;
    const d = (uy * vz - uz * vy) * n[a * 4]! + (uz * vx - ux * vz) * n[a * 4 + 1]! + (ux * vy - uy * vx) * n[a * 4 + 2]!;
    this.ix[this.ni++] = a; this.ix[this.ni++] = d >= 0 ? b : c; this.ix[this.ni++] = d >= 0 ? c : b;
  }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }
}

/** Timber lying east and west, or north and south: the wood's grain runs along a mesh's own Y, so these are hung as meshes laid down. */
export type Layer3 = MaterialName | 'wood>x' | 'wood>z';
export const LAID = { 'wood>x': new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2), 'wood>z': new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2) };

/** One layer ready for a batch: its vertices in the frame of its timber, and how it is then turned. Borrows the arrays of `b`. */
export function geometryOf(name: Layer3, b: Buf): { geometry: THREE.BufferGeometry; turn: THREE.Quaternion | null; material: MaterialName } {
  const laid = name === 'wood>x' || name === 'wood>z', p = b.pos.subarray(0, b.nv * 3), n = b.nor.subarray(0, b.nv * 4), g = new THREE.BufferGeometry();
  if (laid) {
    const x = name === 'wood>x';
    for (let i = 0; i < p.length; i += 3) { const a = p[i]!, c = p[i + 1]!, d = p[i + 2]!; if (x) { p[i] = -c; p[i + 1] = a; } else { p[i + 1] = d; p[i + 2] = -c; } }
    for (let i = 0; i < n.length; i += 4) { const a = n[i]!, c = n[i + 1]!, d = n[i + 2]!; if (x) { n[i] = -c; n[i + 1] = a; } else { n[i + 1] = d; n[i + 2] = -c; } }
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(b.col.subarray(0, b.nv * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(b.ix.subarray(0, b.ni), 1)); g.computeBoundingSphere();
  return { geometry: g, turn: laid ? LAID[name] : null, material: laid ? 'wood' : name };
}

export class Out {
  readonly bufs = new Map<Layer3, Buf>();
  /** What only someone at the door or inside can see (ceiling beams, furniture): drawn close by. The same as this one unless set apart. */
  fine: Out = this;
  constructor(private verts = 2048) {}
  get(m: Layer3): Buf { let b = this.bufs.get(m); if (!b) this.bufs.set(m, (b = new Buf(this.verts))); return b; }
  get tris() { let n = 0; for (const b of this.bufs.values()) n += b.ni / 3; return n; }
}

/** Slow smooth noise over the ground, -1..1: the same bulge on both sides of a joint. */
export function wobble(x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z); let u = x - ix, v = z - iz;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const h = (a: number, b: number) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) & 0xffff) / 32767.5 - 1; };
  const a = h(ix, iz), b = h(ix + 1, iz), c = h(ix, iz + 1), d = h(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** A building's own frame: local x, z on the floor plan, y above its floor. */
export class Frame {
  readonly c: number; readonly s: number;
  constructor(readonly x: number, readonly y: number, readonly z: number, readonly rot: number) { this.c = Math.cos(rot); this.s = Math.sin(rot); }
  static of(b: Building) { return new Frame(b.x, b.baseY, b.z, b.rot); }
  wx(ox: number, oz: number) { return this.x + ox * this.c + oz * this.s; }
  wz(ox: number, oz: number) { return this.z - ox * this.s + oz * this.c; }
  lx(x: number, z: number) { return (x - this.x) * this.c - (z - this.z) * this.s; }
  lz(x: number, z: number) { return (x - this.x) * this.s + (z - this.z) * this.c; }
  vert(b: Buf, x: number, y: number, z: number, nx: number, ny: number, nz: number, t: Rgb, k = 1): number {
    return b.vert(this.wx(x, z), this.y + y, this.wz(x, z), nx * this.c + nz * this.s, ny, -nx * this.s + nz * this.c, t[0] * k, t[1] * k, t[2] * k);
  }
  /** A flat four-cornered face with a shade at each corner. */
  face(b: Buf, p: readonly [V3, V3, V3, V3], n: V3, t: Rgb, k0 = 1, k1 = k0, k2 = k0, k3 = k0) {
    const v = [k0, k1, k2, k3].map((k, i) => this.vert(b, p[i]![0], p[i]![1], p[i]![2], n[0], n[1], n[2], t, k));
    b.quad(v[0]!, v[1]!, v[2]!, v[3]!);
  }
  /** The layer for timber lying along the frame's own x (or z). */
  lying(alongX: boolean): Layer3 { return Math.abs(alongX ? this.c : this.s) > 0.7071 ? 'wood>x' : 'wood>z'; }
  /** A box; `skip` leaves faces out by letter: b(ottom) t(op) and x X z Z for the low and high sides. */
  box(b: Buf, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, t: Rgb, k = 1, skip = 'b') {
    const foot = k * 0.78;
    if (!skip.includes('t')) this.face(b, [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0], t, k);
    if (!skip.includes('b')) this.face(b, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], t, k * 0.6);
    if (!skip.includes('x')) this.face(b, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], t, foot, foot, k, k);
    if (!skip.includes('X')) this.face(b, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0], t, foot, foot, k, k);
    if (!skip.includes('z')) this.face(b, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1], t, foot, foot, k, k);
    if (!skip.includes('Z')) this.face(b, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], t, foot, foot, k, k);
  }
  /** A turned shape: rings of [radius, height] from the bottom up, about a point. */
  lathe(b: Buf, x: number, z: number, rings: readonly (readonly [number, number])[], seg: number, t: Rgb, shade: (i: number) => number = () => 1) {
    let prev: number[] = [];
    rings.forEach(([r, y], i) => {
      const a = rings[Math.max(0, i - 1)]!, c = rings[Math.min(rings.length - 1, i + 1)]!, dr = c[0] - a[0], dy = c[1] - a[1], cur: number[] = [];
      for (let k = 0; k <= seg; k++) { const an = (k / seg) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an); cur.push(this.vert(b, x + cs * r, y, z + sn * r, cs * dy, -dr + 1e-4, sn * dy, t, shade(i))); }
      if (i) for (let k = 0; k < seg; k++) b.quad(prev[k]!, prev[k + 1]!, cur[k + 1]!, cur[k]!);
      prev = cur;
    });
  }
}
