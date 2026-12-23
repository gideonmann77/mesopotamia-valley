import * as THREE from 'three';

/**
 * Sculpting in code: a body is a set of tapered capsules, each on a bone, melted together
 * (smooth union) and meshed with surface nets; legs, ears and horns are tubes. Each vertex
 * knows its bones, so the result can be posed like any rigged model.
 */
export type V3 = readonly [number, number, number];
export interface Blob {
  bone: number; a: V3; b: V3; ra: number; rb: number;
  color: number;
  /** Squash across x (1 = round, 0.8 = narrower). */
  wide?: number;
  /** Melt distance. */
  k?: number;
}
export interface Bone { name: string; parent: number; at: V3 }
export interface Skin { pos: number[]; nor: number[]; col: number[]; bone: number[]; weight: number[]; idx: number[] }
export const emptySkin = (): Skin => ({ pos: [], nor: [], col: [], bone: [], weight: [], idx: [] });

const c1 = new THREE.Color(), c2 = new THREE.Color();

function seg(b: Blob, x: number, y: number, z: number): number {
  const w = b.wide ?? 1, ax = b.a[0], ay = b.a[1], az = b.a[2];
  const cx = (ax + b.b[0]) / 2;
  const qx = cx + (x - cx) / w;
  const dx = b.b[0] - ax, dy = b.b[1] - ay, dz = b.b[2] - az, px = qx - ax, py = y - ay, pz = z - az;
  const l2 = dx * dx + dy * dy + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / l2)) : 0;
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (b.ra + (b.rb - b.ra) * t);
}

export function field(blobs: readonly Blob[], x: number, y: number, z: number, bump?: (x: number, y: number, z: number) => number): number {
  let d = 1e3;
  for (const b of blobs) {
    const e = seg(b, x, y, z), k = b.k ?? 0.05;
    const h = Math.max(k - Math.abs(d - e), 0) / k;
    d = Math.min(d, e) - h * h * k * 0.25;
  }
  return bump ? d - bump(x, y, z) : d;
}

/** Mesh the melted blobs into `out`. */
export function sculpt(out: Skin, blobs: readonly Blob[], cell: number, bump?: (x: number, y: number, z: number) => number,
                       paint?: (c: THREE.Color, x: number, y: number, z: number, nx: number, ny: number, nz: number) => void) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const b of blobs) for (const [p, r] of [[b.a, b.ra], [b.b, b.rb]] as const) for (let i = 0; i < 3; i++) {
    lo[i] = Math.min(lo[i]!, p[i]! - r - cell * 2.5); hi[i] = Math.max(hi[i]!, p[i]! + r + cell * 2.5);
  }
  const nx = Math.ceil((hi[0]! - lo[0]!) / cell) + 1, ny = Math.ceil((hi[1]! - lo[1]!) / cell) + 1, nz = Math.ceil((hi[2]! - lo[2]!) / cell) + 1;
  const f = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[at(i, j, k)] = field(blobs, lo[0]! + i * cell, lo[1]! + j * cell, lo[2]! + k * cell, bump);
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const e = cell * 0.35;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let a = 0; a < 8; a++) for (const ax of [1, 2, 4]) {
      if (a & ax) continue;
      const b = a | ax, fa = f[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))]!, fb = f[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]!;
      if (fa < 0 === fb < 0) continue;
      const t = fa / (fa - fb);
      sx += (a & 1) + (ax === 1 ? t : 0); sy += ((a >> 1) & 1) + (ax === 2 ? t : 0); sz += (a >> 2) + (ax === 4 ? t : 0); n++;
    }
    if (!n) continue;
    const x = lo[0]! + (i + sx / n) * cell, y = lo[1]! + (j + sy / n) * cell, z = lo[2]! + (k + sz / n) * cell;
    vert[at(i, j, k)] = out.pos.length / 3;
    let gx = field(blobs, x + e, y, z, bump) - field(blobs, x - e, y, z, bump), gy = field(blobs, x, y + e, z, bump) - field(blobs, x, y - e, z, bump), gz = field(blobs, x, y, z + e, bump) - field(blobs, x, y, z - e, bump);
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    out.pos.push(x, y, z); out.nor.push(gx, gy, gz);
    skinPoint(out, blobs, x, y, z, paint && ((c) => paint(c, x, y, z, gx, gy, gz)));
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) out.idx.push(a, c, b, a, d, c); else out.idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = f[at(i, j, k)]! < 0;
    if (v !== f[at(i + 1, j, k)]! < 0) quad(vert[at(i, j - 1, k - 1)]!, vert[at(i, j, k - 1)]!, vert[at(i, j, k)]!, vert[at(i, j - 1, k)]!, !v);
    if (v !== f[at(i, j + 1, k)]! < 0) quad(vert[at(i - 1, j, k - 1)]!, vert[at(i - 1, j, k)]!, vert[at(i, j, k)]!, vert[at(i, j, k - 1)]!, !v);
    if (v !== f[at(i, j, k + 1)]! < 0) quad(vert[at(i - 1, j - 1, k)]!, vert[at(i, j - 1, k)]!, vert[at(i, j, k)]!, vert[at(i - 1, j, k)]!, !v);
  }
}

/** Colour and bone weights from the nearest blobs. */
function skinPoint(out: Skin, blobs: readonly Blob[], x: number, y: number, z: number, paint?: (c: THREE.Color) => void) {
  const near = blobs.map((b) => ({ b, d: seg(b, x, y, z) })).sort((p, q) => p.d - q.d);
  const d0 = near[0]!.d, acc = new Map<number, number>();
  c1.setRGB(0, 0, 0); let cs = 0;
  for (const { b, d } of near) {
    const w = Math.exp(-(d - d0) / 0.022);
    if (w < 0.02) break;
    acc.set(b.bone, (acc.get(b.bone) ?? 0) + w);
    c2.set(b.color); c1.r += c2.r * w; c1.g += c2.g * w; c1.b += c2.b * w; cs += w;
  }
  c1.multiplyScalar(1 / cs); paint?.(c1);
  out.col.push(c1.r, c1.g, c1.b);
  const top = [...acc].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((a, t) => a + t[1], 0);
  for (let i = 0; i < 4; i++) { out.bone.push(top[i]?.[0] ?? 0); out.weight.push((top[i]?.[1] ?? 0) / sum); }
}

/** A tube through rings: legs, horns, ears, tails. Weights blend between the bones of its rings. */
export interface Ring { at: V3; rx: number; rz: number; bone: number; color: number; mix?: [number, number] }
export function tube(out: Skin, rings: readonly Ring[], sides: number, cap = true) {
  const base = out.pos.length / 3, dir = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3();
  const ref = new THREE.Vector3(1, 0, 0);
  rings.forEach((r, i) => {
    const p = rings[Math.max(0, i - 1)]!.at, q = rings[Math.min(rings.length - 1, i + 1)]!.at;
    dir.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    v.crossVectors(dir, ref).normalize(); u.crossVectors(v, dir).normalize();
    const c = c1.set(r.color);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      out.pos.push(r.at[0] + u.x * ca * r.rx + v.x * sa * r.rz, r.at[1] + u.y * ca * r.rx + v.y * sa * r.rz, r.at[2] + u.z * ca * r.rx + v.z * sa * r.rz);
      n.copy(u).multiplyScalar(ca / Math.max(r.rx, 1e-4)).addScaledVector(v, sa / Math.max(r.rz, 1e-4)).normalize();
      out.nor.push(n.x, n.y, n.z); out.col.push(c.r, c.g, c.b);
      out.bone.push(r.bone, r.mix?.[0] ?? 0, 0, 0); out.weight.push(1 - (r.mix?.[1] ?? 0), r.mix?.[1] ?? 0, 0, 0);
    }
    if (i > 0) for (let s = 0; s < sides; s++) {
      const a = base + (i - 1) * sides + s, b = base + (i - 1) * sides + ((s + 1) % sides), d = a + sides, e = b + sides;
      out.idx.push(a, b, d, b, e, d);
    }
  });
  if (cap) for (const [i, f] of [[0, 1], [rings.length - 1, -1]] as const) {
    const r = rings[i]!, o = rings[i + f]!, m = out.pos.length / 3, b = base + i * sides;
    n.set(r.at[0] - o.at[0], r.at[1] - o.at[1], r.at[2] - o.at[2]).normalize();
    const c = c1.set(r.color);
    out.pos.push(...r.at); out.nor.push(n.x, n.y, n.z); out.col.push(c.r, c.g, c.b);
    out.bone.push(r.bone, r.mix?.[0] ?? 0, 0, 0); out.weight.push(1 - (r.mix?.[1] ?? 0), r.mix?.[1] ?? 0, 0, 0);
    for (let s = 0; s < sides; s++) if (f === -1) out.idx.push(m, b + s, b + ((s + 1) % sides)); else out.idx.push(m, b + ((s + 1) % sides), b + s);
  }
}

/** A flat, two-sided leaf (wings, webbed feet, ears) from an outline fanned about its first point. */
export function leaf(out: Skin, pts: readonly V3[], bones: readonly number[], colors: readonly number[]) {
  const a = pts[0]!, b = pts[1]!, c = pts[2]!;
  const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
  for (const s of [1, -1]) {
    const base = out.pos.length / 3;
    pts.forEach((p, i) => {
      out.pos.push(p[0] + n.x * s * 0.001, p[1] + n.y * s * 0.001, p[2] + n.z * s * 0.001); out.nor.push(n.x * s, n.y * s, n.z * s);
      c1.set(colors[i % colors.length]!); out.col.push(c1.r, c1.g, c1.b);
      out.bone.push(bones[i % bones.length]!, 0, 0, 0); out.weight.push(1, 0, 0, 0);
    });
    for (let i = 1; i < pts.length - 1; i++) if (s > 0) out.idx.push(base, base + i, base + i + 1); else out.idx.push(base, base + i + 1, base + i);
  }
}

/** A small ball (eyes). */
export function ball(out: Skin, at: V3, r: number, bone: number, color: number) {
  const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position!, base = out.pos.length / 3;
  c1.set(color);
  for (let i = 0; i < p.count; i++) {
    out.pos.push(at[0] + p.getX(i), at[1] + p.getY(i), at[2] + p.getZ(i)); out.nor.push(p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r);
    out.col.push(c1.r, c1.g, c1.b); out.bone.push(bone, 0, 0, 0); out.weight.push(1, 0, 0, 0); out.idx.push(base + i);
  }
}

export function toGeometry(s: Skin): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 3));
  g.setIndex(s.idx);
  return g;
}

/** Joint angles for one instant: rot[bone] = [x, y, z] about the bone's joint; root moves. */
export interface Pose { rot: Float32Array; root: [number, number, number]; /** Size of each bone's part, about its joint (folded wings shrink away). */ scale: Float32Array }

/** Forward kinematics and skinning of a sculpted animal. */
export function makeSkinner(s: Skin, bones: readonly Bone[], pose: (p: Pose, clip: string, t: number) => void) {
  const p: Pose = { rot: new Float32Array(bones.length * 3), root: [0, 0, 0], scale: new Float32Array(bones.length) };
  const m = bones.map(() => new THREE.Matrix4()), r = new THREE.Matrix4(), t1 = new THREE.Matrix4(), t2 = new THREE.Matrix4(), e = new THREE.Euler(), sc = new THREE.Vector3();
  const n = s.pos.length / 3;
  return (op: Float32Array, on: Float32Array, clip: string, t: number) => {
    p.rot.fill(0); p.scale.fill(1); p.root[0] = p.root[1] = p.root[2] = 0;
    pose(p, clip, t);
    bones.forEach((b, i) => {
      e.set(p.rot[i * 3]!, p.rot[i * 3 + 1]!, p.rot[i * 3 + 2]!, 'YXZ');
      t1.makeTranslation(b.at[0], b.at[1], b.at[2]); t2.makeTranslation(-b.at[0], -b.at[1], -b.at[2]);
      m[i]!.copy(t1).multiply(r.makeRotationFromEuler(e));
      if (p.scale[i] !== 1) m[i]!.scale(sc.setScalar(p.scale[i]!));
      m[i]!.multiply(t2);
      if (b.parent >= 0) m[i]!.premultiply(m[b.parent]!);
      else m[i]!.premultiply(t1.makeTranslation(p.root[0], p.root[1], p.root[2]));
    });
    for (let i = 0; i < n; i++) {
      const x = s.pos[i * 3]!, y = s.pos[i * 3 + 1]!, z = s.pos[i * 3 + 2]!, a = s.nor[i * 3]!, b = s.nor[i * 3 + 1]!, c = s.nor[i * 3 + 2]!;
      let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 4; k++) {
        const w = s.weight[i * 4 + k]!;
        if (w === 0) continue;
        const q = m[s.bone[i * 4 + k]!]!.elements;
        px += w * (q[0]! * x + q[4]! * y + q[8]! * z + q[12]!); py += w * (q[1]! * x + q[5]! * y + q[9]! * z + q[13]!); pz += w * (q[2]! * x + q[6]! * y + q[10]! * z + q[14]!);
        nx += w * (q[0]! * a + q[4]! * b + q[8]! * c); ny += w * (q[1]! * a + q[5]! * b + q[9]! * c); nz += w * (q[2]! * a + q[6]! * b + q[10]! * c);
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      op[i * 3] = px; op[i * 3 + 1] = py; op[i * 3 + 2] = pz; on[i * 3] = nx / l; on[i * 3 + 1] = ny / l; on[i * 3 + 2] = nz / l;
    }
  };
}
