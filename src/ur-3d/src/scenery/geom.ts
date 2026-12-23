import * as THREE from 'three';
import type { MaterialName } from '../core/api';

/**
 * A small mesh pen. Shapes are drawn under a current transform and colour and come out as one
 * indexed BufferGeometry with position, normal, colour (and `sway` for leaves). No uv: the
 * material library makes its own from position (src/render/README.md).
 */
export type V = readonly [number, number, number];
export type Tone = readonly [number, number, number];

/** The library's own mean colours: a vertex colour is a ratio to these. */
const BASE: Partial<Record<MaterialName, string>> = {
  plaster: '#bb9f76', plaster_white: '#e2d8c2', mudbrick: '#a98d66', bakedbrick: '#a5795a', bitumen: '#1f1b19', dust: '#ab9069', field: '#8a7050', mud: '#6e5a45',
  stone: '#8f8a80', rubble: '#a08663', reed: '#b9a267', reed_mat: '#bda566', wood: '#7f6140', palm_trunk: '#7a5e3e', palm_leaf: '#5a7338', foliage: '#55703a',
  cloth: '#e9dcc0', wool: '#e6d9bd', basket: '#b39a5c', rope: '#a58c58', pottery: '#b97a4e', copper: '#c07a3c', salt: '#c9bda6',
};
const lin = new THREE.Color(), lin2 = new THREE.Color();
/** The vertex colour that makes material `mat` look like `hex`. */
export function tone(mat: MaterialName, hex: string | number, k = 1): Tone {
  lin.set(hex as THREE.ColorRepresentation); lin2.set(BASE[mat] ?? '#ffffff');
  return [(lin.r / lin2.r) * k, (lin.g / lin2.g) * k, (lin.b / lin2.b) * k];
}

const v3 = new THREE.Vector3(), n3 = new THREE.Vector3(), nm = new THREE.Matrix3(), e = new THREE.Euler(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), t3 = new THREE.Vector3();

export class Pen {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private s: number[] = []; private ix: number[] = [];
  private m = new THREE.Matrix4(); private col: Tone = [1, 1, 1]; private stack: THREE.Matrix4[] = [];
  /** Sway at a point (after the transform), or 0. */
  swayOf: ((x: number, y: number, z: number) => number) | null = null;
  constructor(private leaf = false) {}
  get tris() { return this.ix.length / 3; }

  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): this {
    this.m.compose(t3.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s3.set(sx, sy, sz));
    const top = this.stack[this.stack.length - 1]; if (top) this.m.premultiply(top);
    return this;
  }
  /** Everything drawn in `fn` moves with this transform. */
  group(x: number, y: number, z: number, rx: number, ry: number, rz: number, fn: () => void, s = 1): this {
    this.at(x, y, z, rx, ry, rz, s); this.stack.push(this.m.clone()); this.at(); fn(); this.stack.pop(); return this.at();
  }
  paint(c: Tone): this { this.col = c; return this; }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, sway = 0, c: Tone = this.col): number {
    v3.set(x, y, z).applyMatrix4(this.m); n3.set(nx, ny, nz).applyMatrix3(nm.getNormalMatrix(this.m)).normalize();
    const i = this.p.length / 3; this.p.push(v3.x, v3.y, v3.z); this.n.push(n3.x, n3.y, n3.z); this.c.push(c[0], c[1], c[2]); this.s.push(this.swayOf ? this.swayOf(v3.x, v3.y, v3.z) : sway);
    return i;
  }
  tri(a: number, b: number, c: number): this { this.ix.push(a, b, c); return this; }
  /** Flat facet through points, counter-clockwise seen from outside. */
  face(pts: readonly V[], sway?: readonly number[]): this {
    const [a, b, c] = pts as [V, V, V], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1;
    const i0 = this.p.length / 3; pts.forEach((r, i) => this.vert(r[0], r[1], r[2], nx / l, ny / l, nz / l, sway?.[i] ?? 0));
    for (let i = 2; i < pts.length; i++) this.tri(i0, i0 + i - 1, i0 + i);
    return this;
  }
  /** Box by half sizes about (x, y, z); `skip` leaves faces out: any of 'bt' (bottom, top). */
  box(hx: number, hy: number, hz: number, x = 0, y = 0, z = 0, skip = 'b'): this {
    const a: V = [x - hx, y - hy, z - hz], b: V = [x + hx, y - hy, z - hz], c: V = [x + hx, y - hy, z + hz], d: V = [x - hx, y - hy, z + hz];
    const A: V = [a[0], y + hy, a[2]], B: V = [b[0], y + hy, b[2]], C: V = [c[0], y + hy, c[2]], D: V = [d[0], y + hy, d[2]];
    this.face([b, a, A, B]).face([c, b, B, C]).face([d, c, C, D]).face([a, d, D, A]);
    if (!skip.includes('t')) this.face([D, C, B, A]);
    if (!skip.includes('b')) this.face([a, b, c, d]);
    return this;
  }
  /** Surface of revolution about y through (radius, height) points from the outside bottom up; smooth. */
  lathe(profile: readonly (readonly [number, number])[], seg: number, x = 0, z = 0, colors?: (i: number, a: number) => Tone): this {
    const rows: number[] = [];
    profile.forEach(([r, y], i) => {
      const a = profile[Math.max(0, i - 1)]!, b = profile[Math.min(profile.length - 1, i + 1)]!, dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
      rows.push(this.p.length / 3);
      for (let k = 0; k <= seg; k++) { const t = (k / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); this.vert(x + c * r, y, z + s * r, (c * dy) / l, -dr / l, (s * dy) / l, 0, colors?.(i, t)); }
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < seg; k++) { const a = rows[i]! + k, b = rows[i + 1]! + k; this.tri(a, b, a + 1).tri(a + 1, b, b + 1); }
    return this;
  }
  /** Flat disc facing up. */
  disc(r: number, seg: number, x = 0, y = 0, z = 0, rim?: Tone): this {
    const o = this.vert(x, y, z, 0, 1, 0), i0 = o + 1;
    for (let k = 0; k <= seg; k++) { const t = (k / seg) * Math.PI * 2; this.vert(x + Math.cos(t) * r, y, z + Math.sin(t) * r, 0, 1, 0, 0, rim); }
    for (let k = 0; k < seg; k++) this.tri(o, i0 + k + 1, i0 + k);
    return this;
  }
  /** A round stick from a to b. */
  strut(a: V, b: V, r: number, seg = 5, r2 = r, cap = false): this {
    const d = t3.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length() || 1; d.divideScalar(L);
    const keep = this.m.clone(); q.setFromUnitVectors(s3.set(0, 1, 0), d);
    this.m = keep.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(a[0], a[1], a[2]), q.clone(), new THREE.Vector3(1, 1, 1)));
    this.lathe([[r, 0], [r2, L]], seg);
    if (cap) this.disc(r2, seg, 0, L, 0);
    this.m = keep; return this;
  }
  /** A stick bent through points. */
  tube(line: readonly V[], r: number, seg = 4, r2 = r): this { for (let i = 0; i + 1 < line.length; i++) { const n = line.length - 1; this.strut(line[i]!, line[i + 1]!, r + (r2 - r) * (i / n), seg, r + (r2 - r) * ((i + 1) / n)); } return this; }
  /** A two-sided-material sheet: nx × nz squares through f(u, v), smooth. */
  sheet(nx: number, nz: number, f: (u: number, v: number) => V, color?: (u: number, v: number) => Tone, sway?: (u: number, v: number) => number): this {
    const i0 = this.p.length / 3, h = 0.01;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / nz, a = f(u - h, v), b = f(u + h, v), c = f(u, v - h), d = f(u, v + h), p = f(u, v);
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - c[0], wy = d[1] - c[1], wz = d[2] - c[2];
      const x = wy * uz - wz * uy, y = wz * ux - wx * uz, z = wx * uy - wy * ux, l = Math.hypot(x, y, z) || 1;
      this.vert(p[0], p[1], p[2], x / l, y / l, z / l, sway?.(u, v) ?? 0, color?.(u, v));
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = i0 + j * (nx + 1) + i, c = a + nx + 1; this.tri(a, c, a + 1).tri(a + 1, c, c + 1); }
    return this;
  }
  /** An uneven mound: half an ellipsoid with lumps. */
  mound(rx: number, h: number, rz: number, seg: number, rings: number, lump: number, seed: number, color?: (y: number, a: number) => Tone): this {
    const f = (t: number, k: number) => 1 + lump * (Math.sin(t * 3 + seed) * 0.5 + Math.sin(t * 7 + seed * 2 + k * 3) * 0.3 + Math.sin(t * 13 + k * 9 + seed) * 0.2);
    const i0 = this.p.length / 3;
    for (let j = 0; j <= rings; j++) { const g = (j / rings) * (Math.PI / 2); for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, r = Math.cos(g) * f(t, j), y = Math.sin(g) * h * f(t * (j === rings ? 0 : 1), j * 2); this.vert(Math.cos(t) * r * rx, y, Math.sin(t) * r * rz, Math.cos(t) * Math.cos(g) * h, Math.sin(g) * rx, Math.sin(t) * Math.cos(g) * h, 0, color?.(j / rings, t)); } }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = i0 + j * (seg + 1) + i, b = a + seg + 1; this.tri(a, b, a + 1).tri(a + 1, b, b + 1); }
    return this;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), nv = this.p.length / 3;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    if (this.leaf) g.setAttribute('sway', new THREE.BufferAttribute(new Float32Array(this.s), 1));
    g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(this.ix) : new Uint16Array(this.ix), 1));
    return g;
  }
}
