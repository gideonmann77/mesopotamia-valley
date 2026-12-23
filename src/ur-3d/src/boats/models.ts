import * as THREE from 'three';
import type { Game, MaterialName } from '../core/api';
import { HULLS, type BoatKind } from './sim';

/**
 * The boats, made in code (bible §5 "Boats"): the round bitumen-black coracle, the boat of
 * lashed reed bundles with its curled ends, and the cargo boat with its mat cabin. Local
 * frame: prow to -Z, water surface at y = 0. One instanced mesh per material.
 */
type Parts = Partial<Record<MaterialName, THREE.BufferGeometry[]>>;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function paint(g: THREE.BufferGeometry, c: number | ((p: THREE.Vector3) => THREE.Color)): THREE.BufferGeometry {
  const a = g.attributes.position!, out = new Float32Array(a.count * 3), p = new THREE.Vector3(), k = typeof c === 'number' ? new THREE.Color(c) : null;
  for (let i = 0; i < a.count; i++) (k ?? (c as (p: THREE.Vector3) => THREE.Color)(p.fromBufferAttribute(a, i))).toArray(out, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}
function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  for (const g of list) {
    const b = pos.length / 3, P = g.attributes.position!, N = g.attributes.normal!, U = g.attributes.uv, C = g.attributes.color;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i));
      uv.push(U ? U.getX(i) : P.getX(i), U ? U.getY(i) : P.getZ(i)); if (C) col.push(C.getX(i), C.getY(i), C.getZ(i)); else col.push(1, 1, 1);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(b + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
/** Shared materials are tinted by vertex colour (white = as they are): turn the colours painted here into ratios of the material's own. */
function asTint(g: THREE.BufferGeometry, m: THREE.Material): THREE.BufferGeometry {
  const base = (m as THREE.MeshStandardMaterial).color, c = g.attributes.color as THREE.BufferAttribute;
  if (!base) return g;
  for (let i = 0; i < c.count; i++) {
    const r = c.getX(i), q = c.getY(i), b = c.getZ(i);
    if (r > 0.999 && q > 0.999 && b > 0.999) continue;
    c.setXYZ(i, Math.min(2.2, r / base.r), Math.min(2.2, q / base.g), Math.min(2.2, b / base.b));
  }
  return g;
}
/** A grid surface f(u,v), u across 0..1, v along 0..1; uv in metres, roughly. */
function sheet(f: (u: number, v: number, o: THREE.Vector3) => void, nu: number, nv: number, flip = false, uw = 1, vl = 1): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], o = new THREE.Vector3();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { f(i / nu, j / nv, o); pos.push(o.x, o.y, o.z); uv.push((i / nu) * uw, (j / nv) * vl); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** A tapered rod along a path of points with radii: bundles, ropes, poles. */
function rod(path: THREE.Vector3[], r: number[] | number, sides = 7, squash = 1): THREE.BufferGeometry {
  const n = path.length, R = (i: number) => (typeof r === 'number' ? r : r[i]!), d = V(0, 0, 0), u = V(0, 0, 0), w = V(0, 0, 0);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  let len = 0;
  for (let i = 0; i < n; i++) {
    if (i) len += path[i]!.distanceTo(path[i - 1]!);
    d.subVectors(path[Math.min(n - 1, i + 1)]!, path[Math.max(0, i - 1)]!).normalize();
    u.crossVectors(Math.abs(d.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0), d).normalize(); w.crossVectors(d, u);
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a) * squash;
      pos.push(path[i]!.x + (u.x * c + w.x * q) * R(i), path[i]!.y + (u.y * c + w.y * q) * R(i), path[i]!.z + (u.z * c + w.z * q) * R(i));
      nor.push(u.x * c + w.x * q, u.y * c + w.y * q, u.z * c + w.z * q); uv.push((s / sides) * 2 * Math.PI * Math.max(0.05, R(i)), len);
    }
    if (i) for (let s = 0; s < sides; s++) { const a = (i - 1) * (sides + 1) + s, b = a + 1, c = a + sides + 1, e = c + 1; idx.push(a, b, c, b, e, c); }
  }
  for (const [i, s] of [[0, -1], [n - 1, 1]] as const) {
    d.subVectors(path[i]!, path[i ? n - 2 : 1]!).normalize();
    const m = pos.length / 3; pos.push(path[i]!.x, path[i]!.y, path[i]!.z); nor.push(d.x, d.y, d.z); uv.push(0, 0);
    for (let k = 0; k < sides; k++) { const a = i * (sides + 1) + k; if (s < 0) idx.push(m, a + 1, a); else idx.push(m, a, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const ring = (c: THREE.Vector3, rx: number, ry: number, r: number, tilt = 0) => {
  const g = new THREE.TorusGeometry(1, r, 5, 18); g.scale(rx, ry, 1); g.rotateX(tilt); g.translate(c.x, c.y, c.z); return g;
};
const reedTone = (base: number, dark: number, wet: number) => (p: THREE.Vector3) => {
  const k = Math.min(1, Math.max(0, (wet - p.y) / 0.08)), n = 0.86 + 0.24 * Math.abs(Math.sin(p.x * 91 + p.z * 13) * Math.cos(p.y * 77 - p.z * 7));
  return new THREE.Color(base).multiplyScalar(n).lerp(new THREE.Color(dark), k);
};

function coracle(): Parts {
  const R = HULLS.coracle.beam / 2, pts: THREE.Vector2[] = [], inner: THREE.Vector2[] = [];
  for (let i = 0; i <= 9; i++) { const t = i / 9, a = t * Math.PI * 0.56; pts.push(new THREE.Vector2(R * Math.pow(Math.sin(a) / Math.sin(Math.PI * 0.56), 0.75) * (1 + 0.05 * Math.sin(t * Math.PI)), -0.17 + 0.62 * (1 - Math.cos(a)) / (1 - Math.cos(Math.PI * 0.56)))); }
  for (let i = 0; i <= 8; i++) { const t = i / 8; inner.push(new THREE.Vector2(R * 0.93 * Math.pow(t, 0.55), 0.06 + 0.37 * Math.pow(t, 4))); }
  const outG = new THREE.LatheGeometry(pts, 30), inG = new THREE.LatheGeometry(inner, 30);
  const p = outG.attributes.position!;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.012 * Math.sin(a * 15); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  outG.computeVertexNormals();
  // LatheGeometry faces outward for a rising outline; the inside must face up.
  const idx = inG.index!; for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i); idx.setX(i, idx.getX(i + 1)); idx.setX(i + 1, a); } inG.computeVertexNormals();
  const parts: Parts = { bitumen: [paint(outG, 0xffffff)], reed: [paint(inG, (q) => new THREE.Color(0x8a7a55).multiplyScalar(0.62 + 0.38 * Math.abs(Math.sin(Math.atan2(q.x, q.z) * 15 + q.y * 30))))], wood: [], rope: [] };
  parts.reed!.push(paint(new THREE.TorusGeometry(R * 0.97, 0.045, 7, 34).rotateX(Math.PI / 2).translate(0, 0.45, 0), (q) => new THREE.Color(0x94845c).multiplyScalar(0.75 + 0.3 * Math.abs(Math.sin(Math.atan2(q.x, q.z) * 40)))));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; parts.wood!.push(paint(rod([0.25, 0.5, 0.7, 0.82, 0.9, 0.95].map((t) => { const q = Math.pow(t, 1 / 0.55); return V(Math.sin(a) * R * 0.925 * t, 0.075 + 0.37 * Math.pow(q, 4), Math.cos(a) * R * 0.925 * t); }), 0.017, 5), 0xb49468)); }
  parts.wood!.push(paint(new THREE.BoxGeometry(R * 1.72, 0.04, 0.2).translate(0, 0.33, 0.42), 0xb08e62));
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; parts.rope!.push(paint(new THREE.TorusGeometry(0.052, 0.011, 4, 8).rotateY(a).translate(Math.sin(a) * R * 0.97, 0.45, Math.cos(a) * R * 0.97), 0xa08a5c)); }
  return parts;
}

function reedBoat(): Parts {
  const L = HULLS.reed_boat.length, B = HULLS.reed_boat.beam, parts: Parts = { reed: [], bitumen: [], rope: [], wood: [] };
  // Sheer line: flat amidships, curling up at both ends, the prow higher.
  const y = (t: number) => (t < 0 ? 1.15 : 0.8) * Math.pow(Math.abs(t), 3.4), half = (t: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.8);
  const N = 22, along = (f: (t: number) => THREE.Vector3) => Array.from({ length: N + 1 }, (_, i) => f(-1 + (2 * i) / N));
  const bundle = (x0: number, y0: number, r0: number) => {
    const path = along((t) => V(x0 * half(t), y0 + (0.17 - y0) * Math.pow(Math.abs(t), 5) + y(t), t * L * 0.5 * (1 - 0.05 * Math.abs(t))));
    return rod(path, Array.from({ length: N + 1 }, (_, i) => { const t = -1 + (2 * i) / N; return r0 * (0.2 + 0.8 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 3)), 0.6)); }), 10);
  };
  // Pitched bundles below, bare reed above, as the hull was smeared to the waterline and past it.
  const tone = reedTone(0x8f7f5a, 0x1d1916, 0.13), wale = reedTone(0x9a8a63, 0x1d1916, -9);
  const curl = (g: THREE.BufferGeometry) => paint(g, (p) => tone(V(p.x, 1, p.z)).lerp(new THREE.Color(0x1d1916), Math.min(1, Math.max(0, (0.3 + 0.55 * Math.pow(Math.abs(p.z) / (L * 0.5), 3) - p.y) / 0.06)) * 0.92));
  for (const s of [-1, 1]) {
    parts.reed!.push(curl(bundle(s * B * 0.36, 0.13, 0.2)), paint(bundle(s * B * 0.42, 0.37, 0.1), wale));
    parts.bitumen!.push(paint(bundle(s * B * 0.33, 0.06, 0.215), 0xffffff));
  }
  parts.reed!.push(paint(bundle(0, 0.02, 0.17), tone)); parts.bitumen!.push(paint(bundle(0, -0.05, 0.22), 0xffffff));
  // Floor mat over the bundles.
  parts.reed!.push(paint(sheet((u, v, o) => { const t = -0.62 + v * 1.24; o.set((u - 0.5) * B * 0.62 * half(t), 0.165 + y(t), t * L * 0.5); }, 4, 14, false, 0.8, 3.3), (p) => new THREE.Color(0x8c7c56).multiplyScalar(0.8 + 0.25 * Math.abs(Math.sin(p.z * 38) * Math.sin(p.x * 40)))));
  // Lashings.
  for (let i = 0; i < 13; i++) {
    const t = -0.86 + (i / 12) * 1.72, h = half(t), yy = y(t), slope = Math.atan((y(t + 0.02) - y(t - 0.02)) / (0.04 * L * 0.5));
    parts.rope!.push(paint(ring(V(0, 0.16 + yy, t * L * 0.5 * 0.99), B * 0.36 * h + 0.225 * (0.3 + 0.7 * h), 0.245 * (0.35 + 0.65 * h), 0.016, -slope), 0x8c7448));
  }
  // The curled tips bound off.
  for (const t of [-1, 1]) parts.rope!.push(paint(new THREE.SphereGeometry(0.07, 8, 6).translate(0, 0.17 + y(t), t * L * 0.472), 0x7a633c));
  parts.wood!.push(paint(rod([V(-0.3, 0.34, -1.7), V(-0.26, 0.36, 1.9)], [0.024, 0.02], 6), 0xa8875a));
  return parts;
}

function cargoBoat(): Parts {
  const h = HULLS.cargo_boat, L = h.length, B = h.beam, parts: Parts = { wood: [], bitumen: [], reed_mat: [], rope: [], reed: [] };
  const wide = (t: number) => (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), t < 0 ? 2.4 : 3.2)), 0.62) + 0.03;
  const sheer = (t: number) => 0.78 + (t < 0 ? 0.85 : 0.6) * Math.pow(Math.abs(t), 2.7), keel = (t: number) => -0.32 + (t < 0 ? 0.9 : 0.62) * Math.pow(Math.abs(t), 4);
  const skin = (off: number) => (u: number, v: number, o: THREE.Vector3) => {
    const t = -1 + 2 * v, a = (u - 0.5) * 2, s = Math.sign(a) * Math.pow(Math.abs(a), 0.62), k = Math.pow(Math.abs(a), 3), w = Math.max(0.02, wide(t) - off);
    o.set(s * w, keel(t) + off + (sheer(t) - keel(t) - off) * k, t * L * 0.5 * (1 - off * 0.05));
  };
  // Below the wale pitch, above it planks.
  parts.wood!.push(paint(sheet(skin(0), 22, 34, false, 4, L), (p) => new THREE.Color(0x9c7a50).multiplyScalar(0.78 + 0.3 * Math.abs(Math.sin(p.y * 19))).lerp(new THREE.Color(0x14110f), Math.min(1, Math.max(0, (0.34 - p.y) / 0.07)))));
  parts.wood!.push(paint(sheet(skin(0.07), 16, 30, true, 4, L), (p) => new THREE.Color(0x8a6b46).multiplyScalar(0.7 + 0.25 * Math.abs(Math.sin(p.y * 19)))));
  for (const s of [-1, 1]) {
    const N = 26, line = (dy: number, dx: number) => Array.from({ length: N + 1 }, (_, i) => { const t = -1 + (2 * i) / N; return V(s * (wide(t) + dx), sheer(t) + dy, t * L * 0.5); });
    parts.wood!.push(paint(rod(line(0, -0.03), 0.062, 6), 0xa88457), paint(rod(line(-0.33, 0.012), 0.04, 5), 0x3a2c20));
  }
  // Deck planks across, ribs' heads, stem posts.
  for (let i = 0; i < 40; i++) {
    const t = -0.8 + (i / 39) * 1.6, w = wide(t) * 0.85 - 0.04; if (w < 0.25) continue;
    parts.wood!.push(paint(new THREE.BoxGeometry(w * 2, 0.045, (L * 0.8) / 40 - 0.018).translate(0, h.deck - 0.022 + 0.004 * Math.sin(i * 7), t * L * 0.5), new THREE.Color(0xb59467).multiplyScalar(0.82 + 0.2 * Math.abs(Math.sin(i * 12.7))).getHex()));
  }
  parts.wood!.push(paint(rod([V(0, -0.1, -L * 0.45), V(0, 0.9, -L * 0.492), V(0, 1.95, -L * 0.535), V(0, 2.15, -L * 0.52)], [0.09, 0.1, 0.08, 0.06], 7), 0x7f6040));
  parts.wood!.push(paint(rod([V(0, 0, L * 0.45), V(0, 0.9, L * 0.49), V(0, 1.6, L * 0.52)], [0.09, 0.1, 0.07], 7), 0x7f6040));
  // Mat cabin: an arch of reed mats on bent poles.
  const c0 = 0.8, cl = 2.7, cr = 1.12, ch = 1.42;
  const arch = (r: number) => (u: number, v: number, o: THREE.Vector3) => { const a = u * Math.PI; o.set(-Math.cos(a) * r * cr, h.deck + Math.pow(Math.sin(a), 0.75) * ch * r, c0 + v * cl); };
  const mat = (p: THREE.Vector3) => new THREE.Color(0xa08c5e).multiplyScalar(0.78 + 0.28 * Math.abs(Math.sin(p.z * 21) * Math.sin(Math.atan2(p.x, p.y) * 16)));
  parts.reed_mat!.push(paint(sheet(arch(1), 18, 8, true, 4, cl), mat), paint(sheet(arch(0.97), 18, 8, false, 4, cl), 0x7d6843));
  for (const v of [0, 0.5, 1]) { const o = V(0, 0, 0); parts.wood!.push(paint(rod(Array.from({ length: 13 }, (_, i) => { arch(1.015)(i / 12, v, o); return o.clone(); }), 0.028, 5), 0x8d6c45)); }
  // Steering oar over the quarter, pole along the side.
  parts.wood!.push(paint(rod([V(0.55, 1.75, L * 0.36), V(0.95, 0.85, L * 0.47), V(1.3, -0.25, L * 0.585)], 0.042, 6), 0xa5845a));
  parts.wood!.push(paint(new THREE.BoxGeometry(0.05, 0.95, 0.34).rotateX(-0.75).translate(1.36, -0.3, L * 0.6), 0x8c6a45));
  parts.wood!.push(paint(rod([V(-1.28, 0.98, -2.7), V(-1.28, 0.95, 2.4)], [0.034, 0.026], 6), 0xb5925f));
  parts.rope!.push(paint(new THREE.TorusGeometry(0.2, 0.03, 6, 16).rotateX(Math.PI / 2).translate(0.5, h.deck + 0.04, -3.3), 0xffffff), paint(new THREE.TorusGeometry(0.15, 0.03, 6, 16).rotateX(Math.PI / 2).translate(0.5, h.deck + 0.09, -3.3), 0xffffff));
  return parts;
}

/** What lies in the hold forward of the cabin; three kinds of lading. */
function cargo(variant: number): Parts {
  const y = HULLS.cargo_boat.deck, parts: Parts = { pottery: [], reed: [], cloth: [], rope: [], basket: [] };
  if (variant === 0) {
    const jar = [[0.02, 0], [0.1, 0.03], [0.19, 0.2], [0.23, 0.42], [0.19, 0.6], [0.095, 0.7], [0.085, 0.75], [0.115, 0.79], [0.09, 0.79], [0.07, 0.72]].map(([x, h]) => new THREE.Vector2(x, h));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) {
      const s = 0.9 + ((i * 7 + j * 3) % 5) * 0.035, x = -0.78 + i * 0.52 + (j % 2) * 0.06, z = -3.1 + j * 0.5;
      if (Math.abs(x) > 1.32 - Math.max(0, -z - 2.2) * 0.4) continue;
      parts.pottery!.push(paint(new THREE.LatheGeometry(jar, 11).scale(s, s, s).rotateZ(((i + j) % 3 - 1) * 0.05).translate(x, y, z), [0xe0b890, 0xd6a578, 0xecd0a8, 0xc99870][(i + j * 2) % 4]!));
    }
  } else if (variant === 1) {
    for (let k = 0; k < 9; k++) {
      const row = k < 4 ? 0 : k < 7 ? 1 : 2, i = k - [0, 4, 7][row]!, x = (i - (3 - row) / 2) * 0.5, yy = y + 0.23 + row * 0.4;
      parts.reed!.push(paint(rod([V(x, yy, -3.0 + (k % 3) * 0.12), V(x, yy, -1.2), V(x, yy, 0.45 - (k % 2) * 0.15)], [0.2, 0.235, 0.21], 9), reedTone(0x93835a, 0, -9)));
      for (const z of [-2.5, -1.2, 0]) parts.rope!.push(paint(new THREE.TorusGeometry(0.235, 0.017, 5, 12).translate(x, yy, z), 0x8c7448));
    }
  } else {
    for (let k = 0; k < 17; k++) {
      const top = k >= 12, i = top ? k - 12 : k, col = i % 3, rowi = Math.floor(i / 3), g = new THREE.SphereGeometry(0.33, 10, 7).scale(1.02, 0.62, 1.25);
      parts.cloth!.push(paint(g.rotateY(((k * 37) % 10) * 0.05 - 0.2).translate((col - 1) * 0.64 + (top ? 0.2 : 0), y + 0.2 + (top ? 0.33 : 0), -2.8 + rowi * 0.78 + (top ? 0.4 : 0)), [0xc7b08a, 0xbfa57c, 0xd2bd98][k % 3]!));
    }
    for (const x of [-0.7, 0.1, 0.8]) parts.basket!.push(paint(new THREE.CylinderGeometry(0.27, 0.2, 0.38, 12, 1).translate(x, y + 0.19, 0.35), 0xffffff));
  }
  return parts;
}

/** Every part of a boat (or a lading) merged by material; for the views and the tests. */
export function boatParts(key: BoatKind | 0 | 1 | 2): Partial<Record<MaterialName, THREE.BufferGeometry>> {
  const p = typeof key === 'number' ? cargo(key) : key === 'coracle' ? coracle() : key === 'reed_boat' ? reedBoat() : cargoBoat();
  return Object.fromEntries(Object.entries(p).filter(([, l]) => l!.length).map(([k, l]) => [k, merge(l!)]));
}

/** A boat some way off: the hull in one piece and one material, with the cabin's hump and the lading's; tinted to look as the whole does. */
export function boatFar(kind: BoatKind): { material: MaterialName; geometry: THREE.BufferGeometry } {
  const { length: L, beam: B } = HULLS[kind], parts: THREE.BufferGeometry[] = [], pitch = 0x1d1916, reed = 0x94845c;
  /** An open hull of `n` ribs of five points, out and in; `half` and `sheer` along -1..1, prow first. */
  const hull = (n: number, half: (t: number) => number, sheer: (t: number) => number, keel: (t: number) => number, floor: number, out: number, wale: number, inside: number) => {
    const skin = (k: number, up: number) => (u: number, v: number, o: THREE.Vector3) => { const t = -1 + 2 * v, a = (u - 0.5) * 2, s = Math.sign(a) * Math.pow(Math.abs(a), 0.6), b = Math.max(keel(t), up); o.set(s * half(t) * k, b + (sheer(t) - b) * Math.abs(a) ** 2.5, t * L * 0.5); };
    parts.push(paint(sheet(skin(1, -9), 6, n), (p) => new THREE.Color(p.y < 0.3 ? out : wale)), paint(sheet(skin(0.93, floor), 4, n, true), inside));
  };
  if (kind === 'coracle') hull(6, (t) => (B / 2) * Math.sqrt(Math.max(0.02, 1 - t * t)), () => 0.46, (t) => -0.17 + 0.4 * t ** 4, 0.08, pitch, reed, 0x6a5d40);
  else if (kind === 'reed_boat') hull(10, (t) => (B / 2) * Math.pow(Math.max(0.01, 1 - Math.abs(t) ** 2.6), 0.8), (t) => 0.42 + (t < 0 ? 1.0 : 0.65) * Math.abs(t) ** 3.4, (t) => -0.15 + (t < 0 ? 1.2 : 0.85) * Math.abs(t) ** 3.4, 0.17, pitch, reed, 0x7e6f4d);
  else {
    hull(10, (t) => (B / 2) * Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.7), 0.62) + 0.03, (t) => 0.78 + (t < 0 ? 0.85 : 0.6) * Math.abs(t) ** 2.7, (t) => -0.32 + (t < 0 ? 0.9 : 0.62) * t ** 4, HULLS.cargo_boat.deck, pitch, 0x8f7049, 0x8a6b46);
    const deck = HULLS.cargo_boat.deck, arch = (r: number, h: number, z0: number, z1: number, n: number, c: number) => { const f = (u: number, z: number, o: THREE.Vector3) => { const a = u * Math.PI; o.set(-Math.cos(a) * r, deck + Math.pow(Math.sin(a), 0.75) * h, z); }; parts.push(paint(sheet((u, v, o) => f(u, z0 + v * (z1 - z0), o), n, 1, true), c)); for (const e of [z0, z1]) parts.push(paint(sheet((u, v, o) => { f(u, e, o); o.y = deck + (o.y - deck) * v; }, n, 1, e === z0), new THREE.Color(c).multiplyScalar(0.55).getHex())); };
    arch(1.12, 1.42, 0.8, 3.5, 8, 0x93805a); arch(0.95, 0.62, -3, 0.45, 5, 0xa08660);
    parts.push(paint(rod([V(0, 0.7, -L * 0.488), V(0, 2.15, -L * 0.525)], 0.09, 4), 0x7f6040), paint(rod([V(0.55, 1.75, L * 0.36), V(1.3, -0.25, L * 0.585)], 0.05, 3), 0xa5845a));
  }
  return { material: kind === 'cargo_boat' ? 'wood' : 'reed', geometry: merge(parts) };
}

export class BoatViews {
  private sets: { key: string; meshes: THREE.InstancedMesh[] }[] = [];
  private counts = new Map<string, number>();
  readonly pole: THREE.Mesh;
  constructor(game: Game, max: Record<BoatKind, number>) {
    const build = (key: string, parts: ReturnType<typeof boatParts>, n: number, cast = true) => {
      const meshes: THREE.InstancedMesh[] = [];
      for (const [name, geometry] of Object.entries(parts) as [MaterialName, THREE.BufferGeometry][]) {
        const mat = game.look.material(name), m = new THREE.InstancedMesh(asTint(geometry, mat), mat, Math.max(1, n));
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.name = `boat:${key}:${name}`;
        game.scene.add(m); game.look.shadows?.(m, cast, true); meshes.push(m);
      }
      this.sets.push({ key, meshes });
    };
    for (const k of ['coracle', 'reed_boat', 'cargo_boat'] as const) build(k, boatParts(k), max[k]);
    for (const i of [0, 1, 2] as const) build('cargo' + i, boatParts(i), max.cargo_boat);
    for (const k of ['coracle', 'reed_boat', 'cargo_boat'] as const) { const f = boatFar(k); build(k + ' far', { [f.material]: f.geometry }, max[k], false); }
    this.pole = new THREE.Mesh(asTint(paint(rod([V(0, -2.6, 0), V(0, 0, 0), V(0.01, 1.5, 0)], [0.026, 0.03, 0.022], 7), 0xb5925f), game.look.material('wood')), game.look.material('wood'));
    this.pole.visible = false; game.scene.add(this.pole); game.look.shadows?.(this.pole, true, false);
  }
  begin() { this.counts.clear(); }
  put(key: string, m: THREE.Matrix4) {
    const s = this.sets.find((q) => q.key === key), i = this.counts.get(key) ?? 0;
    if (!s || i >= s.meshes[0]!.instanceMatrix.count) return;
    for (const q of s.meshes) q.setMatrixAt(i, m);
    this.counts.set(key, i + 1);
  }
  end() { for (const s of this.sets) { const n = this.counts.get(s.key) ?? 0; for (const m of s.meshes) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; } } }
}

/** The mark a boat leaves on the water: a fading strip that widens behind it. */
export class Wake {
  readonly mesh: THREE.Mesh;
  private pts: { x: number; z: number; y: number; nx: number; nz: number; v: number; age: number }[] = [];
  private readonly max = 40;
  /** Across the wake: place (share of the half width) and strength. Two soft arms with a little churn between. */
  private static readonly ACROSS: readonly (readonly [number, number])[] = [[-1, 0], [-0.78, 1], [-0.45, 0.2], [0.45, 0.2], [0.78, 1], [1, 0]];
  constructor() {
    const g = new THREE.BufferGeometry(), idx: number[] = [], m = Wake.ACROSS.length, up = new Float32Array(this.max * m * 3);
    for (let i = 1; i < up.length; i += 3) up[i] = 1;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.max * m * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.max * m * 4), 4));
    for (let i = 0; i < this.max - 1; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k; idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
    g.setIndex(idx);
    // Lit, so that it does not glow at night.
    this.mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 3;
  }
  step(dt: number, at: { x: number; z: number; y: number; yaw: number; speed: number } | null) {
    for (const p of this.pts) p.age += dt;
    while (this.pts.length && this.pts[0]!.age > 4) this.pts.shift();
    const last = this.pts[this.pts.length - 1];
    if (at && at.speed > 0.6 && (!last || Math.hypot(last.x - at.x, last.z - at.z) > 0.45)) {
      if (this.pts.length >= this.max) this.pts.shift();
      this.pts.push({ x: at.x, z: at.z, y: at.y, nx: Math.cos(at.yaw), nz: -Math.sin(at.yaw), v: Math.min(1, at.speed / 4), age: 0 });
    }
    const P = this.mesh.geometry.attributes.position as THREE.BufferAttribute, C = this.mesh.geometry.attributes.color as THREE.BufferAttribute, n = this.pts.length;
    this.mesh.visible = n > 1;
    if (n < 2) return;
    const m = Wake.ACROSS.length;
    this.pts.forEach((p, i) => {
      // Fades in behind the stern, out with age and toward the oldest end.
      const w = 0.35 + p.age * 0.5, a = 0.2 * p.v * Math.min(1, p.age / 0.5) * Math.max(0, 1 - p.age / 4) * Math.min(1, i / 4);
      Wake.ACROSS.forEach(([s, f], k) => { P.setXYZ(i * m + k, p.x + p.nx * s * w, p.y + 0.02, p.z + p.nz * s * w); C.setXYZW(i * m + k, 0.85, 0.9, 0.86, a * f); });
    });
    P.needsUpdate = C.needsUpdate = true; this.mesh.geometry.setDrawRange(0, (n - 1) * (m - 1) * 6);
  }
}
