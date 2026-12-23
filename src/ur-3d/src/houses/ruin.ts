import { Layer, type ColliderTag, type Surface } from '../core/api';
import { rng } from '../core/rng';
import type { AddBox, Solid } from './build';
import type { Ctx, House } from './design';
import { wobble, type Out, type Rgb, type V3 } from './mesh';

/** A house fallen in (bible §4.4): roofless, its walls broken at every height, rubble and weeds in its rooms. */

interface Heap { x: number; z: number; r: number; h: number }
interface Beam { x: number; z: number; y: number; yaw: number; pitch: number; len: number }
interface Ruin { xs: number[]; zs: number[]; wall: Uint8Array; top: Float32Array; heaps: Heap[]; beams: Beam[] }
const memo = new WeakMap<House, Map<number, Ruin>>();

export function ruinOf(h: House, step: number): Ruin {
  let m = memo.get(h); if (!m) memo.set(h, (m = new Map()));
  const had = m.get(step); if (had) return had;
  const { block: k, f, H } = h, r = rng(h.seed ^ 0x2017);
  const lines = (a: number, b: number, v: number[]) => {
    const base = [a, b, ...v.filter((q) => q > a + 1e-3 && q < b - 1e-3)].sort((p, q) => p - q).filter((q, i, l) => !i || q - l[i - 1]! > 1e-3), out: number[] = [];
    base.forEach((q, i) => { if (i) { const p = base[i - 1]!, n = Math.max(1, Math.round((q - p) / step)); for (let j = 1; j < n; j++) out.push(p + ((q - p) * j) / n); } out.push(q); });
    return out;
  };
  const xs = lines(k.x0, k.x1, h.rooms.flatMap((v) => [v.x0, v.x1])), zs = lines(k.z0, k.z1, h.rooms.flatMap((v) => [v.z0, v.z1])), nx = xs.length - 1, nz = zs.length - 1, wall = new Uint8Array(nx * nz).fill(1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = (xs[i]! + xs[i + 1]!) / 2, z = (zs[j]! + zs[j + 1]!) / 2; if (h.rooms.some((v) => x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1)) wall[j * nx + i] = 0; }
  const top = new Float32Array((nx + 1) * (nz + 1));
  zs.forEach((z, j) => xs.forEach((x, i) => {
    const wx = f.wx(x, z), wz = f.wz(x, z), n = 0.5 + 0.5 * wobble(wx * 0.23 + 11, wz * 0.23), m = wobble(wx * 1.1, wz * 1.1), corner = Math.min(k.x1 - Math.abs(x), k.z1 - Math.abs(z)) < 0.1 && Math.abs(x) > k.x1 - 1.6 && Math.abs(z) > k.z1 - 1.6 ? 0.8 : 0;
    top[j * (nx + 1) + i] = Math.max(0.35, Math.min(H + 0.3, H * (0.12 + 0.95 * n) + 0.42 * m + corner));
  }));
  const heaps: Heap[] = [], beams: Beam[] = [], rooms = h.rooms.filter((q) => q.x1 - q.x0 > 1.6 && q.z1 - q.z0 > 1.3 && q.kind !== 'pass' && q.kind !== 'door');
  for (const q of rooms) {
    if (q.kind === 'lobby' ? r.chance(0.7) : r.chance(0.2)) continue;
    const R = Math.min(q.x1 - q.x0, q.z1 - q.z0) * r.range(0.42, 0.62), sx = r.pick([-1, 0, 1]), sz = r.pick([-1, 1]);
    heaps.push({ x: (q.x0 + q.x1) / 2 + sx * ((q.x1 - q.x0) / 2 - R * 0.5), z: (q.z0 + q.z1) / 2 + sz * ((q.z1 - q.z0) / 2 - R * 0.4), r: R, h: R * r.range(0.4, 0.62) });
    if (r.chance(0.7)) for (let i = r.int(1, 3); i > 0; i--) beams.push({ x: r.range(q.x0 + 0.5, q.x1 - 0.5), z: r.range(q.z0 + 0.5, q.z1 - 0.5), y: r.range(0.5, 0.9), yaw: r.range(0, 3.1), pitch: r.range(0.25, 0.6), len: Math.min(3.2, Math.max(q.x1 - q.x0, q.z1 - q.z0) * 0.8) });
  }
  const o = { xs, zs, wall, top, heaps, beams }; m.set(step, o); return o;
}

const STEP = 0.8;
export function ruinMesh(h: House, out: Out, ctx: Ctx, near: boolean) {
  const { f, block: k } = h, { xs, zs, wall, top, heaps, beams } = ruinOf(h, near ? STEP : 2.6), nx = xs.length - 1, nz = zs.length - 1, r = rng(h.seed ^ 0x77);
  const P = out.get(near ? 'mudbrick' : 'plaster'), L = out.get('plaster'), t: Rgb = [h.tone[0] * 0.95, h.tone[1] * 0.93, h.tone[2] * 0.9], T = (i: number, j: number) => top[j * (nx + 1) + i]!;
  const is = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz && wall[j * nx + i] === 1, inside = (i: number, j: number) => i >= 0 && j >= 0 && i < nx && j < nz;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!is(i, j)) continue;
    const x0 = xs[i]!, x1 = xs[i + 1]!, z0 = zs[j]!, z1 = zs[j + 1]!, a = T(i, j), b = T(i + 1, j), c = T(i + 1, j + 1), d = T(i, j + 1);
    f.face(P, [[x0, a, z0], [x1, b, z0], [x1, c, z1], [x0, d, z1]], [0, 1, 0], t, 0.98);
    const face = (p: V3, q: V3, n: V3, ih: boolean) => {
      const y0 = ih ? -0.1 : k.bottom, F = (v: V3) => Math.min(v[1], 0.25 + 1.5 * Math.max(0, wobble(f.wx(v[0], v[2]) * 0.6 + 3, f.wz(v[0], v[2]) * 0.6) + 0.35)), fp = F(p), fq = F(q), low: [V3, V3] = [[p[0], y0, p[2]], [q[0], y0, q[2]]];
      // Plaster still clings to the lower part.
      f.face(L, [low[0], low[1], [q[0], fq, q[2]], [p[0], fp, p[2]]], n, h.tone, 0.62, 0.62, 0.9, 0.9);
      f.face(P, [[p[0], fp, p[2]], [q[0], fq, q[2]], q, p], n, t, 0.9, 0.9, 1, 1);
    };
    if (!is(i, j - 1)) face([x0, a, z0], [x1, b, z0], [0, 0, -1], inside(i, j - 1));
    if (!is(i, j + 1)) face([x0, d, z1], [x1, c, z1], [0, 0, 1], inside(i, j + 1));
    if (!is(i - 1, j)) face([x0, a, z0], [x0, d, z1], [-1, 0, 0], inside(i - 1, j));
    if (!is(i + 1, j)) face([x1, b, z0], [x1, c, z1], [1, 0, 0], inside(i + 1, j));
  }
  for (const v of h.rooms) { const y = Math.max(0, v.lo) + 0.022; f.face(near ? out.get(v.kind === 'court' ? 'bakedbrick' : 'roof') : L, [[v.x0, y, v.z0], [v.x1, y, v.z0], [v.x1, y, v.z1], [v.x0, y, v.z1]], [0, 1, 0], [0.86, 0.82, 0.76], 0.8); }
  if (!near) return;
  const B = out.get('rubble');
  for (const q of heaps) {
    const { v, ix } = mound(h, q), id: number[] = [];
    for (let i = 0; i < v.length; i += 3) id.push(f.vert(B, v[i]!, v[i + 1]!, v[i + 2]!, (v[i]! - q.x) * 0.5, q.r * 0.8, (v[i + 2]! - q.z) * 0.5, [1, 0.97, 0.92], i ? 0.8 + 0.2 * (v[i + 1]! / q.h) : 1));
    for (let i = 0; i < ix.length; i += 3) B.tri(id[ix[i]!]!, id[ix[i + 1]!]!, id[ix[i + 2]!]!);
  }
  const W = out.get('wood');
  for (const b of beams) {
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), cp = Math.cos(b.pitch), sp = Math.sin(b.pitch), w = 0.07, P2 = (a: number, u: number, v: number): V3 => [b.x + a * cp * c - u * s - v * sp * c, b.y + a * sp + v * cp, b.z + a * cp * s + u * c - v * sp * s], L2 = b.len / 2;
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n: V3 = [-u * s - v * sp * c, v * cp, u * c - v * sp * s], e = (a: number, m: number): V3 => (u ? P2(a, u * w, m * w) : P2(a, m * w, v * w));
      f.face(W, [e(-L2, -1), e(L2, -1), e(L2, 1), e(-L2, 1)], n, [0.6, 0.55, 0.5]);
    }
  }
  // Weeds along the wall feet and through the paving.
  const G = out.get('foliage');
  for (const q of h.rooms) for (let i = Math.min(9, Math.floor((q.x1 - q.x0) * (q.z1 - q.z0) * 0.5)); i > 0; i--) {
    const x = r.range(q.x0 + 0.1, q.x1 - 0.1), z = r.range(q.z0 + 0.1, q.z1 - 0.1), s = r.range(0.18, 0.5), g: Rgb = [r.range(0.8, 1), r.range(0.8, 0.95), 0.6];
    for (let a = r.range(0, 1), n = 0; n < 5; n++, a += 1.26) { const c = Math.cos(a) * s, d = Math.sin(a) * s; const v = [f.vert(G, x - d * 0.12, 0.02, z + c * 0.12, 0, 1, 0, g, 0.6), f.vert(G, x + d * 0.12, 0.02, z - c * 0.12, 0, 1, 0, g, 0.6), f.vert(G, x + c * 0.8, s * 1.3, z + d * 0.8, 0, 1, 0, g, 1)]; G.tri(v[0]!, v[1]!, v[2]!); }
  }
  void ctx;
}

function mound(h: House, q: Heap): { v: number[]; ix: number[] } {
  const v = [q.x, q.h, q.z], ix: number[] = [], N = 11;
  [[0.45, 0.72], [0.8, 0.26], [1.05, -0.12]].forEach(([d, y], ring) => {
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, w = 1 + 0.2 * wobble(q.x * 3 + Math.cos(a) * 2, h.seed % 97 + Math.sin(a) * 2 + ring); v.push(q.x + Math.cos(a) * q.r * d! * w, q.h * y! * (y! > 0 ? w : 1), q.z + Math.sin(a) * q.r * d! * w); }
  });
  for (let i = 0; i < N; i++) {
    const n = (i + 1) % N; ix.push(0, 1 + n, 1 + i);
    for (const o of [1, 1 + N]) ix.push(o + i, o + n, o + N + n, o + i, o + N + n, o + N + i);
  }
  return { v, ix };
}

export function ruinSolids(h: House, put: AddBox, T: (part: string, s: Surface, layer?: number) => ColliderTag, ph: Solid) {
  const { f, block: k } = h, { xs, zs, wall, top, heaps, beams } = ruinOf(h, STEP), nx = xs.length - 1, tag = T('wall', 'mudbrick');
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx; i++) if (wall[j * nx + i]) {
    const o = j * (nx + 1) + i, y = (top[o]! + top[o + 1]! + top[o + nx + 1]! + top[o + nx + 2]!) / 4;
    put(xs[i]!, xs[i + 1]!, k.bottom, y, zs[j]!, zs[j + 1]!, tag);
  }
  for (const v of h.rooms) if (v.lo > 0) put(v.x0, v.x1, k.bottom, v.lo, v.z0, v.z1, tag);
  for (const q of heaps) {
    const { v, ix } = mound(h, q), w = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) { w[i] = f.wx(v[i]!, v[i + 2]!); w[i + 1] = f.y + v[i + 1]!; w[i + 2] = f.wz(v[i]!, v[i + 2]!); }
    ph.addStaticTrimesh(w, new Uint32Array(ix), { layer: Layer.World, part: 'rubble', surface: 'mudbrick', building: h.b.id });
  }
  for (const b of beams) {
    // The mesh turns x toward +z in the building's frame: a turn by -yaw about the upright.
    const yaw = f.rot - b.yaw, cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(b.pitch / 2), sp = Math.sin(b.pitch / 2);
    ph.addStaticBoxQ({ x: f.wx(b.x, b.z), y: f.y + b.y, z: f.wz(b.x, b.z) }, { x: b.len / 2, y: 0.07, z: 0.07 }, { x: sy * sp, y: sy * cp, z: cy * sp, w: cy * cp }, T('beam', 'wood'));
  }
}
