import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng, type Rng } from '../core/rng';

/**
 * A small modelling kit: every geometry it makes is indexed and carries exactly
 * position, normal, uv (in metres) and colour, so that any two can share one batch.
 */
export type Geo = THREE.BufferGeometry;
export type Tint = number | ((x: number, y: number, z: number, n: THREE.Vector3) => THREE.Color | number);

const c = new THREE.Color();
const nv = new THREE.Vector3();

/** Give `g` the common attributes, painted with `tint` (multiplies the material; 0xffffff leaves it). */
export function paint(g: Geo, tint: Tint = 0xffffff): Geo {
  const p = g.getAttribute('position'), n = p.count;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const nrm = g.getAttribute('normal');
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = typeof tint === 'number' ? tint : tint(p.getX(i), p.getY(i), p.getZ(i), nv.set(nrm.getX(i), nrm.getY(i), nrm.getZ(i)));
    if (typeof t === 'number') c.set(t); else c.copy(t);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!g.index) g.setIndex([...Array(n).keys()]);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}

export function merge(list: Geo[]): Geo {
  const g = mergeGeometries(list, false);
  if (!g) throw new Error('props: geometries do not match');
  return g;
}

const m4 = new THREE.Matrix4(), eul = new THREE.Euler(), quat = new THREE.Quaternion();
export function place(g: Geo, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): Geo {
  return g.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), quat.setFromEuler(eul.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
}

/** A box with uv in metres. */
export function box(w: number, h: number, d: number, tint: Tint = 0xffffff): Geo {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const [a, b] = dims[Math.floor(i / 4)]!; uv.setXY(i, uv.getX(i) * a!, uv.getY(i) * b!); }
  return paint(g, tint);
}
export function cyl(rTop: number, rBot: number, h: number, seg: number, tint: Tint = 0xffffff, open = false): Geo {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute, r = Math.max(rTop, rBot);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6.28, uv.getY(i) * h);
  return paint(g, tint);
}
export function ball(r: number, seg: number, tint: Tint = 0xffffff, sy = 1, sx = 1, sz = 1): Geo {
  const g = new THREE.SphereGeometry(r, seg, Math.max(3, Math.round(seg * 0.65)));
  g.applyMatrix4(m4.makeScale(sx, sy, sz));
  return paint(g, tint);
}
/** A stick or strut from a to b. */
export function strut(a: number[], b: number[], r: number, seg = 5, tint: Tint = 0xffffff, r2 = r): Geo {
  const A = new THREE.Vector3(...(a as [number, number, number])), B = new THREE.Vector3(...(b as [number, number, number]));
  const d = B.clone().sub(A), len = d.length();
  const g = cyl(r2, r, len, seg, tint);
  quat.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return g.applyMatrix4(m4.compose(A.add(B).multiplyScalar(0.5), quat, new THREE.Vector3(1, 1, 1)));
}
/** Push vertices about with a seeded, position-consistent wobble so handmade things look it. */
export function wobble(g: Geo, amount: number, freq: number, seed: number): Geo {
  const p = g.getAttribute('position') as THREE.BufferAttribute, r = rng(seed);
  const a = [r() * 9, r() * 9, r() * 9, r() * 9];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i,
      x + amount * Math.sin(y * freq + a[0]! + z * freq * 0.7),
      y + amount * 0.6 * Math.sin(x * freq + a[1]! + z * freq * 1.1),
      z + amount * Math.sin(x * freq * 0.9 + a[2]! + y * freq));
  }
  g.computeVertexNormals();
  return g;
}
/** A pillow: a box whose sides bulge and corners are drawn in (sacks, bales, folded cloth, tablets). */
export function pillow(w: number, h: number, d: number, n: number, soft: number, tint: Tint = 0xffffff): Geo {
  const g = new THREE.SphereGeometry(1, n * 4, n * 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const e = 1 / soft;
  const f = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)) * w / 2, f(p.getY(i)) * h / 2, f(p.getZ(i)) * d / 2);
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w + d) * 2, uv.getY(i) * (h + d));
  g.computeVertexNormals();
  return paint(g, tint);
}

// ───────────── lathe ─────────────

/** [radius, height] from the middle of the base, up the outside to the lip. */
export type Profile = readonly (readonly [number, number])[];

/** Resample a profile through a smooth curve, `n` points, ends kept. */
export function smooth(p: Profile, n: number): [number, number][] {
  const curve = new THREE.CatmullRomCurve3(p.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const out = curve.getPoints(n - 1).map((v) => [Math.max(0, v.x), v.y] as [number, number]);
  out[0] = [p[0]![0], p[0]![1]];
  return out;
}

/** Vessel: the outside, the lip, and enough of the inside to look into (dark). */
export function vessel(profile: Profile, seg: number, wall: number, depth: number, tint: Tint, inner = 0x4a3a30): Geo {
  const outer = profile, last = outer[outer.length - 1]!;
  const rings: { r: number; y: number; in: boolean }[] = outer.map(([r, y]) => ({ r, y, in: false }));
  const top = last[1];
  rings.push({ r: Math.max(0.004, last[0] - wall), y: top, in: false });
  for (let i = outer.length - 2; i > 0; i--) {
    const [r, y] = outer[i]!;
    if (top - y > depth) break;
    rings.push({ r: Math.max(0.004, r - wall), y, in: true });
  }
  const lastIn = rings[rings.length - 1]!;
  rings.push({ r: 0, y: Math.max(outer[0]![1] + wall, lastIn.y - 0.002), in: true });
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let arc = 0;
  rings.forEach((k, i) => {
    if (i) arc += Math.hypot(k.r - rings[i - 1]!.r, k.y - rings[i - 1]!.y);
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * k.r, k.y, Math.sin(a) * k.r);
      uv.push((s / seg) * Math.max(k.r, 0.05) * 6.283, arc);
    }
  });
  const w = seg + 1;
  for (let i = 0; i + 1 < rings.length; i++) for (let s = 0; s < seg; s++) {
    const a = i * w + s, b = a + 1, d = a + w, e = d + 1;
    if (rings[i]!.r > 1e-5) idx.push(a, d, b);
    if (rings[i + 1]!.r > 1e-5) idx.push(b, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Close the seam in the shading.
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < rings.length; i++) {
    const a = i * w, b = a + seg;
    nv.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, nv.x, nv.y, nv.z); n.setXYZ(b, nv.x, nv.y, nv.z);
  }
  paint(g, tint);
  const col = g.getAttribute('color') as THREE.BufferAttribute;
  c.set(inner);
  rings.forEach((k, i) => { if (k.in) for (let s = 0; s <= seg; s++) col.setXYZ(i * w + s, c.r, c.g, c.b); });
  return g;
}

// ───────────── breaking ─────────────

export interface Shard { geo: Geo; /** where its middle sat in the whole vessel */ at: THREE.Vector3; radius: number; outerArea: number }

/** Area of the outside of the lathe as the shards see it (same facets, for the coverage test). */
export function latheArea(profile: Profile, seg: number): number {
  let sum = 0;
  const chord = 2 * Math.sin(Math.PI / seg);
  for (let i = 0; i + 1 < profile.length; i++) {
    const [r0, y0] = profile[i]!, [r1, y1] = profile[i + 1]!;
    const a = r0 * chord, b = r1 * chord, apo = Math.cos(Math.PI / seg) * (r1 - r0);
    sum += seg * ((a + b) / 2) * Math.hypot(y1 - y0, apo);
  }
  return sum;
}

/**
 * Cut a lathe into 6–9 curved wedges: a foot, four or five pieces of the belly, two or
 * three of the neck. Neighbours share their (jagged) edges, so together they are the pot.
 */
export function fracture(profile: Profile, wall: number, seed: number, seg = 12): Shard[] {
  const R: Rng = rng(seed);
  const n = profile.length;
  const cutA = Math.max(1, Math.round(n * 0.28)), cutB = Math.max(cutA + 1, Math.round(n * 0.72));
  const belly = R.chance(0.5) ? 4 : 5, neck = R.chance(0.5) ? 2 : 3;
  const shards: Shard[] = [];
  const band = (i0: number, i1: number, pieces: number) => {
    // Which facet columns belong to which piece.
    const starts: number[] = [];
    const off = R.int(0, seg - 1);
    for (let k = 0; k <= pieces; k++) starts.push(off + Math.round((k * seg) / pieces));
    for (let k = 0; k < pieces; k++) shards.push(piece(i0, i1, starts[k]!, starts[k + 1]!));
  };
  const piece = (i0: number, i1: number, s0: number, s1: number): Shard => {
    const pos: number[] = [], idx: number[] = [], uv: number[] = [], inn: boolean[] = [];
    const pt = (i: number, s: number, inside: boolean) => {
      const a = (s / seg) * Math.PI * 2, [r, y] = profile[i]!;
      const q = inside ? Math.max(0, r - wall) : r;
      const yy = inside && i === 0 ? y + wall : y;
      return [Math.cos(a) * q, yy, Math.sin(a) * q] as const;
    };
    const quad = (a: readonly number[], b: readonly number[], c2: readonly number[], d: readonly number[], inside: boolean) => {
      const o = pos.length / 3;
      pos.push(...a, ...b, ...c2, ...d);
      uv.push(0, 0, 0.1, 0, 0, 0.1, 0.1, 0.1);
      inn.push(inside, inside, inside, inside);
      idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    };
    let area = 0;
    const va = new THREE.Vector3(), vb = new THREE.Vector3();
    const tri = (a: readonly number[], b: readonly number[], d: readonly number[]) => {
      va.set(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!); vb.set(d[0]! - a[0]!, d[1]! - a[1]!, d[2]! - a[2]!);
      area += va.cross(vb).length() / 2;
    };
    for (let i = i0; i < i1; i++) for (let s = s0; s < s1; s++) {
      const a = pt(i, s, false), b = pt(i, s + 1, false), d = pt(i + 1, s, false), e = pt(i + 1, s + 1, false);
      quad(a, b, d, e, false); tri(a, b, d); tri(b, e, d);
      quad(pt(i, s + 1, true), pt(i, s, true), pt(i + 1, s + 1, true), pt(i + 1, s, true), true);
    }
    const whole = s1 - s0 >= seg;
    for (let i = i0; i < i1 && !whole; i++) {
      quad(pt(i, s0, true), pt(i, s0, false), pt(i + 1, s0, true), pt(i + 1, s0, false), true);
      quad(pt(i, s1, false), pt(i, s1, true), pt(i + 1, s1, false), pt(i + 1, s1, true), true);
    }
    for (let s = s0; s < s1; s++) {
      if (i0 > 0) quad(pt(i0, s, true), pt(i0, s + 1, true), pt(i0, s, false), pt(i0, s + 1, false), true);
      quad(pt(i1, s, false), pt(i1, s + 1, false), pt(i1, s, true), pt(i1, s + 1, true), true);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.computeBoundingBox();
    const at = g.boundingBox!.getCenter(new THREE.Vector3());
    g.translate(-at.x, -at.y, -at.z);
    paint(g);
    const col = g.getAttribute('color') as THREE.BufferAttribute;
    // The break shows the paler, coarser body of the clay.
    inn.forEach((v, i) => { if (v) col.setXYZ(i, 0.8, 0.72, 0.62); });
    const size = g.boundingBox!.getSize(new THREE.Vector3());
    return { geo: g, at, radius: Math.max(0.01, Math.min(size.x, size.y, size.z) / 2), outerArea: area };
  };
  band(0, cutA, 1);
  band(cutA, cutB, belly);
  band(cutB, n - 1, neck);
  return shards;
}
