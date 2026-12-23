// Builds the people assets (public/models/people.bin + two atlases) from the CC0 Quaternius
// packs "Universal Base Characters" and "Universal Animation Library 1 + 2".
//   node tools/body-build.mjs <research-assets dir>
// What it does: gives the "superhero" bodies ordinary shoulders and softer muscle, merges the
// finger chains (65 -> 34 joints), makes four levels of detail per body and hair piece, samples
// the clips the game uses at 24/s, and packs the textures into one 2048 atlas (colour, normal).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { chromium } from 'playwright';

const src = path.resolve(process.argv[2] ?? '.');
const out = path.resolve('public/models');
const UBC = path.join(src, 'x_universal-base-characters/Universal Base Characters[Standard]');
const BODY = path.join(UBC, 'Base Characters/Godot - UE');
const HAIR = path.join(UBC, 'Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)');
await MeshoptSimplifier.ready;

// ── glTF reading (these files use no extensions we need) ──
function readGltf(file) {
  const b = fs.readFileSync(file);
  let json, bins;
  if (file.endsWith('.glb')) {
    const l = b.readUInt32LE(12);
    json = JSON.parse(b.subarray(20, 20 + l));
    bins = [b.subarray(28 + l)];
  } else {
    json = JSON.parse(b);
    bins = json.buffers.map((x) => fs.readFileSync(path.join(path.dirname(file), decodeURIComponent(x.uri))));
  }
  const T = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };
  const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const acc = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], [C, max] = T[a.componentType], n = N[a.type];
    const stride = v.byteStride ?? n * C.BYTES_PER_ELEMENT, base = bins[v.buffer].byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const dv = new DataView(bins[v.buffer].buffer), o = new Float64Array(a.count * n);
    const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
      let x = dv[get](base + k * stride + c * C.BYTES_PER_ELEMENT, true);
      if (a.normalized) x = Math.max(x / max, -1);
      o[k * n + c] = x;
    }
    return o;
  };
  return { json, acc };
}

const FINGERS = ['thumb_01', 'thumb_02', 'index_01', 'index_02', 'middle_01', 'middle_02'];
const side = (s) => ['clavicle', 'upperarm', 'lowerarm', 'hand', ...FINGERS].map((n) => `${n}_${s}`);
const leg = (s) => ['thigh', 'calf', 'foot', 'ball'].map((n) => `${n}_${s}`);
const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...side('l'), ...side('r'), ...leg('l'), ...leg('r')];
const mergeName = (n) => {
  if (n === 'root') return 'pelvis';
  const s = n.slice(-2);
  let b = n.slice(0, -2).replace('_leaf', '');
  if (b === 'ball') return 'ball' + s;
  b = b.replace(/^(ring|pinky)/, 'middle').replace(/_0[34]$/, '_02');
  return BONES.includes(b + s) ? b + s : n;
};

function restWorld(g) {
  const w = new Map(), par = new Map();
  g.json.nodes.forEach((n, i) => n.children?.forEach((c) => par.set(c, i)));
  const get = (i) => {
    if (w.has(i)) return w.get(i);
    const n = g.json.nodes[i];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...(n.translation ?? [0, 0, 0])), new THREE.Quaternion(...(n.rotation ?? [0, 0, 0, 1])), new THREE.Vector3(1, 1, 1));
    if (par.has(i)) m.premultiply(get(par.get(i)));
    w.set(i, m);
    return m;
  };
  const byName = new Map();
  g.json.nodes.forEach((n, i) => byName.set(n.name, get(i)));
  return { byName, par, get };
}
const parentOf = (g, name) => { // parent among the kept bones
  const { par } = restWorld(g);
  let i = g.json.nodes.findIndex((n) => n.name === name);
  while (par.has(i)) { i = par.get(i); const k = g.json.nodes[i].name; if (BONES.includes(k)) return BONES.indexOf(k); }
  return -1;
};

// ── ordinary proportions: new rest positions and girths for the bones ──
const PROPORTION = {
  m: { shoulder: 0.9, arm: 0.86, fore: 0.9, chest: [0.93, 0.95], waist: [1.03, 1.06], neck: 0.88, thigh: 0.93 },
  f: { shoulder: 0.98, arm: 1.0, fore: 1.0, chest: [1, 1], waist: [1.13, 1.12], neck: 1, thigh: 0.95 },
  // A child of about eight, from the slighter body: narrow, straight, short in the leg.
  c: { shoulder: 0.8, arm: 0.88, fore: 0.92, chest: [0.85, 0.94], waist: [1.13, 1.14], neck: 0.8, thigh: 0.84, hips: [0.86, 0.9], leg: 0.87 },
};
function reshape(g, sex) {
  const { byName } = restWorld(g), P = PROPORTION[sex];
  const old = new Map(BONES.map((n) => [n, byName.get(n)])), neu = new Map();
  const pos = (m) => new THREE.Vector3().setFromMatrixPosition(m);
  for (const n of BONES) neu.set(n, old.get(n).clone());
  for (const s of ['_l', '_r']) {
    const d = pos(old.get('upperarm' + s)); const dx = d.x * (P.shoulder - 1);
    for (const n of side(s[1])) if (!n.startsWith('clavicle')) { const m = neu.get(n); m.setPosition(pos(m).add(new THREE.Vector3(dx, 0, 0))); }
  }
  if (P.leg) {
    const drop = pos(old.get('pelvis')).y * (1 - P.leg);
    for (const n of BONES) { const m = neu.get(n), q = pos(m); q.y = /^(thigh|calf|foot|ball)/.test(n) ? q.y * P.leg : q.y - drop; if (/^(thigh|calf|foot|ball)/.test(n)) q.x *= 0.9; m.setPosition(q); }
  }
  const scale = (n) => {
    if (n === 'pelvis' && P.hips) return [P.hips[0], 1, P.hips[1]];
    if (/^(thigh|calf)/.test(n) && P.leg) return [P.thigh, P.leg, P.thigh];
    if (n.startsWith('upperarm')) return [1, P.arm, P.arm];
    if (n.startsWith('lowerarm')) return [1, P.fore, P.fore];
    if (n === 'spine_03' || n.startsWith('clavicle')) return [P.chest[0], 1, P.chest[1]];
    if (n === 'spine_01' || n === 'spine_02') return [P.waist[0], 1, P.waist[1]];
    if (n === 'neck_01') return [P.neck, 1, P.neck];
    if (n.startsWith('thigh')) return [P.thigh, 1, P.thigh];
    return [1, 1, 1];
  };
  const M = new Map();
  for (const n of BONES) { // model space: move to origin, scale along world axes, move to the new place
    const a = pos(old.get(n)), b = pos(neu.get(n)), s = scale(n);
    M.set(n, new THREE.Matrix4().makeTranslation(b.x, b.y, b.z).multiply(new THREE.Matrix4().makeScale(...s)).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z)));
  }
  return { rest: neu, M };
}

// ── one mesh primitive -> plain arrays with merged joints ──
function readMesh(g, match) {
  const mi = g.json.meshes.findIndex((m) => match(m.name, g.json.materials[m.primitives[0].material]?.name));
  const p = g.json.meshes[mi].primitives[0], A = p.attributes, jn = g.json.skins[0].joints.map((j) => BONES.indexOf(mergeName(g.json.nodes[j].name)));
  const P = g.acc(A.POSITION), N = g.acc(A.NORMAL), U = g.acc(A.TEXCOORD_0), J = g.acc(A.JOINTS_0), W = g.acc(A.WEIGHTS_0), I = Uint32Array.from(g.acc(p.indices));
  const n = P.length / 3, joints = new Uint8Array(n * 4), weights = new Float64Array(n * 4);
  for (let i = 0; i < n; i++) {
    const m = new Map();
    for (let k = 0; k < 4; k++) if (W[i * 4 + k] > 0) { const b = jn[J[i * 4 + k]]; if (b < 0) throw new Error('unmapped joint'); m.set(b, (m.get(b) ?? 0) + W[i * 4 + k]); }
    const e = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = e.reduce((a, x) => a + x[1], 0);
    e.forEach(([b, w], k) => { joints[i * 4 + k] = b; weights[i * 4 + k] = w / s; });
  }
  return { P: Float32Array.from(P), N: Float32Array.from(N), U: Float32Array.from(U), J: joints, W: weights, I };
}
function applyShape(m, M) {
  const mats = BONES.map((b) => M.get(b)), v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < m.P.length / 3; i++) {
    o.set(0, 0, 0);
    for (let k = 0; k < 4; k++) { const w = m.W[i * 4 + k]; if (w) o.addScaledVector(v.fromArray(m.P, i * 3).applyMatrix4(mats[m.J[i * 4 + k]]), w); }
    o.toArray(m.P, i * 3);
  }
}
const weldKey = (P, i) => `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`;
function weldMap(P) { const m = new Map(), r = new Uint32Array(P.length / 3); let c = 0; for (let i = 0; i < r.length; i++) { const k = weldKey(P, i); if (!m.has(k)) m.set(k, c++); r[i] = m.get(k); } return [r, c]; }
/** Laplacian smoothing across UV seams, by a per-vertex amount. */
function smooth(m, amount, iters) {
  const [w, c] = weldMap(m.P), pos = new Float64Array(c * 3), amt = new Float64Array(c), nb = Array.from({ length: c }, () => new Set());
  for (let i = 0; i < w.length; i++) { for (let k = 0; k < 3; k++) pos[w[i] * 3 + k] = m.P[i * 3 + k]; amt[w[i]] = amount(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); }
  for (let t = 0; t < m.I.length; t += 3) for (let k = 0; k < 3; k++) { const a = w[m.I[t + k]], b = w[m.I[t + (k + 1) % 3]]; nb[a].add(b); nb[b].add(a); }
  for (let it = 0; it < iters; it++) for (const f of [0.5, -0.52]) { // Taubin: no shrinking
    const q = pos.slice();
    for (let i = 0; i < c; i++) if (amt[i] > 0) for (let k = 0; k < 3; k++) { let s = 0; for (const j of nb[i]) s += q[j * 3 + k]; pos[i * 3 + k] += (s / nb[i].size - q[i * 3 + k]) * f * amt[i]; }
  }
  for (let i = 0; i < w.length; i++) for (let k = 0; k < 3; k++) m.P[i * 3 + k] = pos[w[i] * 3 + k];
}
function normals(m) {
  const [w, c] = weldMap(m.P), n = new Float64Array(c * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (let t = 0; t < m.I.length; t += 3) {
    const [i, j, k] = [m.I[t], m.I[t + 1], m.I[t + 2]];
    a.fromArray(m.P, i * 3); b.fromArray(m.P, j * 3).sub(a); d.fromArray(m.P, k * 3).sub(a); b.cross(d);
    for (const x of [i, j, k]) { n[w[x] * 3] += b.x; n[w[x] * 3 + 1] += b.y; n[w[x] * 3 + 2] += b.z; }
  }
  for (let i = 0; i < w.length; i++) a.fromArray(n, w[i] * 3).normalize().toArray(m.N, i * 3);
}
function lod(m, tris, uvW = 0.6) {
  let I = m.I;
  if (I.length / 3 > tris) {
    const n = m.P.length / 3, at = new Float32Array(n * 5);
    for (let i = 0; i < n; i++) at.set([m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2], m.U[i * 2], m.U[i * 2 + 1]], i * 5);
    const flags = tris < 1200 ? ['Permissive'] : [];
    I = MeshoptSimplifier.simplifyWithAttributes(m.I, m.P, 3, at, 5, [0.25, 0.25, 0.25, uvW, uvW], null, tris * 3, 1, flags)[0];
  }
  const map = new Map(), o = { P: [], N: [], U: [], J: [], W: [], I: [] };
  for (const i of I) {
    if (!map.has(i)) { map.set(i, map.size); o.P.push(...m.P.subarray(i * 3, i * 3 + 3)); o.N.push(...m.N.subarray(i * 3, i * 3 + 3)); o.U.push(...m.U.subarray(i * 2, i * 2 + 2)); o.J.push(...m.J.subarray(i * 4, i * 4 + 4)); o.W.push(...m.W.subarray(i * 4, i * 4 + 4)); }
    o.I.push(map.get(i));
  }
  return o;
}

// ── atlas ──
const S = 2048;
const RECT = { m: [0, 0, 1024], f: [1024, 0, 1024], hair1: [0, 1024, 768], hair2: [768, 1024, 768], eye: [1536, 1024, 256], flat: [1792, 1024, 256] };
const toAtlas = (m, r) => { for (let i = 0; i < m.U.length; i += 2) { const f = (x) => (x < 0 || x > 1 ? x - Math.floor(x) : x); m.U[i] = (r[0] + f(m.U[i]) * r[2]) / S; m.U[i + 1] = (r[1] + f(m.U[i + 1]) * r[2]) / S; } };

const chunks = []; let offset = 0;
const push = (ta) => { const pad = (4 - (offset % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; } const at = offset; const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); chunks.push(b); offset += b.length; return at; };
const header = { bones: BONES, parents: [], rigs: {}, meshes: {}, clips: {}, fps: 24, rects: Object.fromEntries(Object.entries(RECT).map(([k, r]) => [k, r.map((x) => x / S)])) };
function store(name, slot, lods) {
  (header.meshes[name] ??= []);
  lods.forEach((m, l) => {
    const n = m.P.length / 3, q = (x) => Math.round(Math.max(-1, Math.min(1, x / 2)) * 32767);
    const W = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 4; k++) { W[i * 4 + k] = Math.round(m.W[i * 4 + k] * 255); s += W[i * 4 + k]; } W[i * 4] += 255 - s; }
    (header.meshes[name][l] ??= []).push({ slot, n, tris: m.I.length / 3, P: push(Int16Array.from(m.P, q)), N: push(Int8Array.from(m.N, (x) => Math.round(x * 127))), U: push(Uint16Array.from(m.U, (x) => Math.round(x * 65535))), J: push(Uint8Array.from(m.J)), W: push(W), I: push(Uint16Array.from(m.I)) });
    console.log(name, 'lod', l, slot, n, 'v', m.I.length / 3, 't');
  });
}

for (const [sex, file] of [['m', 'Superhero_Male_FullBody'], ['f', 'Superhero_Female_FullBody'], ['c', 'Superhero_Female_FullBody']]) {
  const g = readGltf(path.join(BODY, file + '.gltf')), { rest, M } = reshape(g, sex);
  if (sex === 'm') header.parents = BONES.map((b) => parentOf(g, b));
  header.rigs[sex] = BONES.map((b) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(); rest.get(b).decompose(p, q, new THREE.Vector3()); return [...p.toArray(), ...q.toArray()].map((x) => +x.toFixed(6)); });
  const body = readMesh(g, (_, mat) => mat?.includes('Superhero'));
  const tex = sex === 'm' ? 'm' : 'f';
  if (sex === 'c') { // flat-chested: nothing stands out past a straight line from the ribs to the collar bones
    const prof = (y0) => { const r = new Float64Array(12).fill(-1); for (let i = 0; i < body.P.length; i += 3) if (Math.abs(body.P[i + 1] - y0) < 0.02) { const k = Math.floor(Math.abs(body.P[i]) / 0.02); if (k < 12) r[k] = Math.max(r[k], body.P[i + 2]); } for (let k = 1; k < 12; k++) if (r[k] < -0.5) r[k] = r[k - 1]; return r; };
    const lo = 1.1, hi = 1.37, A = prof(lo), B = prof(hi), at = (r, x) => { const f = Math.min(10.99, Math.max(0, x / 0.02 - 0.5)), k = Math.floor(f); return r[k] + (r[k + 1] - r[k]) * (f - k); };
    for (let i = 0; i < body.P.length; i += 3) {
      const x = Math.abs(body.P[i]), y = body.P[i + 1], z = body.P[i + 2];
      if (y < lo || y > hi || x > 0.2 || z < -0.02) continue;
      const k = (y - lo) / (hi - lo), top = at(A, x) * (1 - k) + at(B, x) * k + 0.004;
      if (z > top) body.P[i + 2] = top + (z - top) * 0.04;
    }
  }
  applyShape(body, M);
  smooth(body, (x, y) => (y > (sex === 'c' ? 1.33 : 1.42) && Math.abs(x) < 0.2 ? 0 : y < 0.13 || Math.abs(x) > 0.6 ? 0 : sex === 'f' ? 0.4 : 1), sex === 'c' ? 9 : 5);
  normals(body); toAtlas(body, RECT[tex]);
  store('body_' + sex, 'skin', [8000, 2600, 900, 260].map((t) => lod(body, t)));
  const eyes = readMesh(g, (_, mat) => mat?.includes('Eye')); applyShape(eyes, M); normals(eyes); toAtlas(eyes, RECT.eye);
  store('body_' + sex, 'raw', [320, 100].map((t) => lod(eyes, t)));
  const brow = readMesh(g, (_, mat) => mat?.includes('Hair')); applyShape(brow, M);
  { // finer brows, and less of a scowl: thinner about their own line, inner ends lifted
    const bins = new Map(), key = (i) => Math.round(Math.abs(brow.P[i]) / 0.006);
    for (let i = 0; i < brow.P.length; i += 3) { const k = key(i), b = bins.get(k) ?? [0, 0]; b[0] += brow.P[i + 1]; b[1]++; bins.set(k, b); }
    for (let i = 0; i < brow.P.length; i += 3) { const b = bins.get(key(i)), c = b[0] / b[1]; brow.P[i + 1] = c + (brow.P[i + 1] - c) * (sex === 'm' ? 0.6 : 0.5) + 0.0055 * Math.max(0, 1 - Math.abs(brow.P[i]) / 0.05); brow.P[i + 2] -= 0.0012; }
  } toAtlas(brow, sex === 'm' ? RECT.hair1 : RECT.hair2);
  store('body_' + sex, 'hair', [360, 90].map((t) => lod(brow, t)));
  const HM = M.get('Head');
  const hair = (name, f, rect, tris, fix, drop) => {
    const h = readMesh(readGltf(path.join(HAIR, f + '.gltf')), () => true);
    const v = new THREE.Vector3();
    for (let i = 0; i < h.P.length; i += 3) { v.fromArray(h.P, i).applyMatrix4(HM); fix?.(v); v.toArray(h.P, i); }
    if (drop) { // whole locks go, judged by their middle
      const [w, c] = weldMap(h.P), up = Array.from({ length: c }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
      for (let t = 0; t < h.I.length; t += 3) { up[find(w[h.I[t]])] = find(w[h.I[t + 1]]); up[find(w[h.I[t]])] = find(w[h.I[t + 2]]); }
      const mid = new Map();
      for (let i = 0; i < w.length; i++) { const k = find(w[i]), m = mid.get(k) ?? [0, 0, 0, 0]; for (let q = 0; q < 3; q++) m[q] += h.P[i * 3 + q]; m[3]++; mid.set(k, m); }
      const gone = new Set([...mid].filter(([, m]) => drop(m[0] / m[3], m[1] / m[3], m[2] / m[3])).map(([k]) => k));
      console.log(name, sex, mid.size, 'locks,', gone.size, 'dropped');
      h.I = h.I.filter((_, t) => !gone.has(find(w[h.I[t - (t % 3)]])));
    }
    normals(h); toAtlas(h, rect);
    store(`${name}_${sex}`, 'hair', tris.map((t) => lod(h, t, 0.1)));
  };
  // Hair pieces are cut for one head; the other sex's head is moved over by the head joints.
  const hm = new THREE.Vector3().setFromMatrixPosition(rest.get('Head'));
  if (sex === 'm') {
    hair('hair_short', 'Hair_Buzzed', RECT.hair1, [830, 360, 120, 40], (v) => { v.sub(hm); const k = v.y > 0.03 ? 1.035 : 1.01; v.x *= k; v.z = (v.z + 0.01) * k - 0.01; if (v.y > 0.1) v.y += (v.y - 0.1) * 0.12; v.add(hm); });
    hair('beard_short', 'Hair_Beard', RECT.hair1, [1034, 340, 90, 24]);
    // The long, square-cut beard of the older men: the same piece drawn down below the chin.
    const chin = 1.625;
    hair('beard_long', 'Hair_Beard', RECT.hair1, [1034, 380, 110, 30], (v) => {
      const d = Math.max(0, chin - v.y);
      if (d > 0) { const t = Math.min(1, d / 0.07); v.y = chin - d * (1 + 1.5 * t); v.x *= 1 + 0.55 * t; v.z += 0.012 * t + (v.z < 0.06 ? 0.03 * t : 0); }
    });
    // The female long hair on the male head.
    const fg = readGltf(path.join(BODY, 'Superhero_Female_FullBody.gltf'));
    const fh = new THREE.Vector3().setFromMatrixPosition(restWorld(fg).byName.get('Head'));
    hair('hair_long', 'Hair_Long', RECT.hair2, [2400, 700, 200, 60], (v) => { v.sub(fh); v.x *= 1.03; v.z *= 1.03; v.y = v.y * 1.02 + 0.006; v.add(hm); });
  } else {
    hair('hair_short', 'Hair_BuzzedFemale', RECT.hair1, [830, 360, 120, 40]);
    hair('hair_long', 'Hair_Long', RECT.hair2, [2600, 750, 200, 60]);
    hair('hair_bun', 'Hair_Buns', RECT.hair2, [2800, 800, 220, 60]);
    // the same without its bun, for braids
    hair('hair_drawn', 'Hair_Buns', RECT.hair2, [1900, 560, 160, 50], null, (x, y, z) => z - hm.z < -0.103 || (z - hm.z < -0.06 && y - hm.y > 0.165) || Math.abs(x) > 0.105);
  }
}

// ── clips ──
const CLIPS = {
  1: ['Walk_Loop', 'Walk_Formal_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Idle_Loop', 'Idle_Talking_Loop', 'Fixing_Kneeling', 'Sitting_Idle_Loop', 'Crouch_Idle_Loop', 'Punch_Cross', 'Punch_Jab', 'Sword_Attack', 'Hit_Chest', 'Hit_Head', 'Swim_Fwd_Loop', 'Driving_Loop', 'PickUp_Table', 'Spell_Simple_Idle_Loop'],
  2: ['Idle_FoldArms_Loop', 'Farm_Harvest', 'Farm_Watering', 'TreeChopping_Loop', 'Walk_Carry_Loop', 'LayToIdle', 'Hit_Knockback', 'ClimbUp_1m_RM', 'Consume', 'Idle_No_Loop', 'OverhandThrow'],
};
for (const lib of [1, 2]) {
  const g = readGltf(path.join(src, `quat/UAL${lib}_Standard.glb`)), { byName } = restWorld(g), par = new Map();
  g.json.nodes.forEach((n, i) => n.children?.forEach((c) => par.set(c, i)));
  if (lib === 1) header.rigs.src = BONES.map((b) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(); byName.get(b).decompose(p, q, new THREE.Vector3()); return [...p.toArray(), ...q.toArray()].map((x) => +x.toFixed(6)); });
  const root = byName.get('root');
  for (const name of CLIPS[lib]) {
    const a = g.json.animations.find((x) => x.name === name), tr = new Map();
    let dur = 0;
    for (const c of a.channels) {
      const s = a.samplers[c.sampler], t = g.acc(s.input), v = g.acc(s.output);
      dur = Math.max(dur, t[t.length - 1]);
      tr.set(g.json.nodes[c.target.node].name + '.' + c.target.path, [t, v]);
    }
    const loop = name.endsWith('_Loop'), frames = Math.max(2, Math.round(dur * 24) + (loop ? 0 : 1)), Q = new Int16Array(frames * BONES.length * 4), T = new Int16Array(frames * 3);
    const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), v2 = new THREE.Vector3();
    const at = (key, t) => { const [ts, vs] = tr.get(key); let i = 0; while (i < ts.length - 2 && ts[i + 1] <= t) i++; return [ts, vs, i, Math.max(0, Math.min(1, (t - ts[i]) / ((ts[i + 1] ?? ts[i] + 1) - ts[i]))), Math.min(i + 1, ts.length - 1)]; };
    const rq = new THREE.Quaternion().setFromRotationMatrix(root);
    for (let f = 0; f < frames; f++) {
      const t = loop ? (f / frames) * dur : (f / (frames - 1)) * dur;
      BONES.forEach((b, bi) => {
        const [, vs, i, k, j] = at(b + '.rotation', t);
        q.fromArray(vs, i * 4); q2.fromArray(vs, j * 4); q.slerp(q2, k).normalize();
        if (bi === 0) q.premultiply(rq);
        if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        q.toArray().forEach((x, c) => { Q[(f * BONES.length + bi) * 4 + c] = Math.round(x * 32767); });
      });
      const [, vs, i, k, j] = at('pelvis.translation', t);
      v.fromArray(vs, i * 3).lerp(v2.fromArray(vs, j * 3), k).applyQuaternion(rq);
      v.toArray().forEach((x, c) => { T[f * 3 + c] = Math.round(x * 8192); });
    }
    header.clips[name] = { frames, dur: +dur.toFixed(4), loop, Q: push(Q), T: push(T) };
  }
}
const h = Buffer.from(JSON.stringify(header)), pad = Buffer.alloc((4 - (h.length % 4)) % 4, 32), len = Buffer.alloc(4);
len.writeUInt32LE(h.length + pad.length);
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'people.bin'), Buffer.concat([len, h, pad, ...chunks]));

// ── textures: drawn and encoded by headless Chromium (no image library needed) ──
const T = path.join(UBC, 'Base Characters/Textures'), H = path.join(UBC, 'Hairstyles/Textures');
const FILES = {
  '/m.png': path.join(T, 'T_Superhero_Male_Dark.png'), '/f.png': path.join(T, 'T_Superhero_Female_Dark_BaseColor.png'),
  '/hair1.png': path.join(H, 'T_Hair_1_BaseColor.png'), '/hair2.png': path.join(H, 'T_Hair_2_BaseColor.png'), '/eye.png': path.join(T, 'T_Eye_Brown.png'),
  '/mn.png': path.join(T, 'Normals Unity - Godot/T_Superhero_Male_Normal.png'), '/fn.png': path.join(T, 'Normals Unity - Godot/T_Superhero_Female_Normal.png'),
  '/hair1n.png': path.join(H, 'Normals Unity - Godot/T_Hair_1_Normal.png'), '/hair2n.png': path.join(H, 'Normals Unity - Godot/T_Hair_2_Normal.png'),
};
const sv = http.createServer((q, r) => { if (FILES[q.url]) { r.setHeader('content-type', 'image/png'); r.end(fs.readFileSync(FILES[q.url])); } else { r.setHeader('content-type', 'text/html'); r.end('<body>'); } }).listen(0);
const browser = await chromium.launch(), page = await browser.newPage();
await page.goto(`http://127.0.0.1:${sv.address().port}/`);
const res = await page.evaluate(async ({ RECT, S }) => {
  const img = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; };
  const mk = (w) => { const c = document.createElement('canvas'); c.width = c.height = w; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const [C, c] = mk(S), [N, n] = mk(S);
  c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); n.fillStyle = 'rgb(128,128,255)'; n.fillRect(0, 0, S, S);
  c.imageSmoothingQuality = n.imageSmoothingQuality = 'high';
  for (const k of ['m', 'f']) {
    const w = RECT[k][2], [T, t] = mk(w);
    t.imageSmoothingQuality = 'high'; t.drawImage(await img(`/${k}.png`), 0, 0, w, w);
    const d = t.getImageData(0, 0, w, w), p = d.data, bad = new Uint8Array(w * w), av = [0, 0, 0]; let cnt = 0;
    for (let i = 0; i < w * w; i++) {
      const [r, g, b] = [p[i * 4], p[i * 4 + 1], p[i * 4 + 2]], mx = Math.max(r, g, b), mn = Math.min(r, g, b), face = (i % w) < w * 0.37 && i / w < w * 0.36;
      if (!face && mx - mn < 34 && mx < 105) bad[i] = 1; else if (!face) { av[0] += r; av[1] += g; av[2] += b; cnt++; }
    }
    for (let k = 0; k < 3; k++) av[k] /= cnt;
    // The kit's underwear becomes skin; then the whole skin is made neutral so the game can tint it.
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      let b = 0; for (let dy = -3; dy <= 3 && !b; dy += 1) for (let dx = -3; dx <= 3; dx += 1) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < w && bad[Y * w + X]) { b = 1; break; } }
      const i = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, ((b ? av[k] : p[i + k]) / av[k]) * 205);
    }
    t.putImageData(d, 0, 0); c.drawImage(T, RECT[k][0], RECT[k][1]);
    n.drawImage(await img(`/${k}n.png`), RECT[k][0], RECT[k][1], w, w);
  }
  for (const k of ['hair1', 'hair2']) { const r = RECT[k]; c.drawImage(await img(`/${k}.png`), r[0], r[1], r[2], r[2]); n.drawImage(await img(`/${k}n.png`), r[0], r[1], r[2], r[2]); }
  c.drawImage(await img('/eye.png'), RECT.eye[0], RECT.eye[1], RECT.eye[2], RECT.eye[2]);
  return [C.toDataURL('image/webp', 0.86), N.toDataURL('image/webp', 0.86)];
}, { RECT, S });
fs.writeFileSync(path.join(out, 'people-color.webp'), Buffer.from(res[0].split(',')[1], 'base64'));
fs.writeFileSync(path.join(out, 'people-normal.webp'), Buffer.from(res[1].split(',')[1], 'base64'));
await browser.close(); sv.close();
for (const f of fs.readdirSync(out).filter((f) => f.startsWith('people'))) console.log(f, (fs.statSync(path.join(out, f)).size / 1024).toFixed(0), 'KB');
