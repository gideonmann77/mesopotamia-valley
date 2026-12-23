import * as THREE from 'three';
import { bake, type ClipDef, type Model } from './vat';
import { ball, emptySkin, leaf, makeSkinner, sculpt, toGeometry, tube, type Blob, type Bone, type Pose, type Skin, type V3 } from './sculpt';

/**
 * The animals made in code: fat-tailed sheep, goat, pig, dog, cat, goose, duck and dove
 * (bible §5 "Animals"). Metres, nose to -Z, feet at 0.
 */
export type MadeKind = 'sheep' | 'goat' | 'pig' | 'dog' | 'cat' | 'goose' | 'duck' | 'pigeon';

const BODY = 0, NECK = 1, HEAD = 2, EARL = 3, EARR = 4, TAIL = 5, TIP = 6, LEGS = 7; // legs: upper, lower × FL FR BL BR
const mirror = (v: V3): V3 => [-v[0], v[1], v[2]];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wave = (x: number, y: number, z: number) => Math.sin(x * 61 + y * 17) * Math.sin(y * 57 + z * 23) * Math.sin(z * 53 + x * 29);

interface Quad {
  /** Shoulder and hip joints: height, distance fore and aft, half spacing. */
  sh: V3; hp: V3;
  neckAt: V3; headAt: V3; tailAt: V3; tipAt: V3; earAt: V3;
  legR: [number, number, number]; legColor: number; hoof: number;
  body: Blob[]; head: Blob[];
  cell: number; headCell: number;
  bump?: (x: number, y: number, z: number) => number;
  paint?: (c: THREE.Color, x: number, y: number, z: number, nx: number, ny: number, nz: number) => void;
  extra?: (s: Skin, lod: number) => void;
  eye: V3; eyeR: number;
  gait: { walk: number; walkSwing: number; run: number; runSwing: number; graze: number; tail: number; bound?: boolean };
  clips?: ClipDef[];
}

function bonesOf(q: Quad): Bone[] {
  const knee = (j: V3, back: boolean): V3 => [j[0], j[1] * 0.5, j[2] + (back ? 0.05 : -0.01) * j[1] * 1.6];
  const b: Bone[] = [
    { name: 'body', parent: -1, at: [0, (q.sh[1] + q.hp[1]) / 2, 0] },
    { name: 'neck', parent: 0, at: q.neckAt }, { name: 'head', parent: 1, at: q.headAt },
    { name: 'earL', parent: 2, at: mirror(q.earAt) }, { name: 'earR', parent: 2, at: q.earAt },
    { name: 'tail', parent: 0, at: q.tailAt }, { name: 'tip', parent: 5, at: q.tipAt },
  ];
  for (const [j, back] of [[q.sh, false], [q.hp, true]] as const) for (const s of [-1, 1]) {
    const J: V3 = [j[0] * s, j[1], j[2]];
    b.push({ name: 'up', parent: 0, at: J }, { name: 'lo', parent: b.length, at: knee(J, back) });
  }
  return b;
}

function buildQuad(q: Quad, lod: number): { skin: Skin; bones: Bone[] } {
  const s = emptySkin(), bones = bonesOf(q);
  const grow = lod ? 2 : 1;
  sculpt(s, q.body, q.cell * grow, lod ? undefined : q.bump, q.paint);
  sculpt(s, q.head, q.headCell * (lod ? 1.9 : 1), undefined, q.paint);
  for (let i = 0; i < 4; i++) {
    const up = LEGS + i * 2, lo = up + 1, J = bones[up]!.at, K = bones[lo]!.at, back = i >= 2;
    const [r0, r1, r2] = q.legR, foot: V3 = [J[0], 0, J[2] + (back ? 0.02 : -0.005)];
    const at = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const h = J[1], c = q.legColor;
    tube(s, [
      { at: [J[0] * 0.92, h * 1.06, J[2]], rx: r0 * 0.9, rz: r0 * 1.25, bone: up, color: c, mix: [BODY, 0.5] },
      { at: at(J, K, 0.35), rx: r0 * 0.8, rz: r0, bone: up, color: c },
      { at: at(J, K, 0.8), rx: r1 * 1.05, rz: r1 * 1.15, bone: up, color: c },
      { at: K, rx: r1 * 1.1, rz: r1 * 1.15, bone: lo, color: c, mix: [up, 0.5] },
      { at: at(K, foot, 0.3), rx: r2 * 0.95, rz: r2, bone: lo, color: c },
      { at: at(K, foot, 0.78), rx: r2 * 0.85, rz: r2 * 0.9, bone: lo, color: c },
      { at: at(K, foot, 0.88), rx: r2 * 1.15, rz: r2 * 1.3, bone: lo, color: q.hoof },
      { at: foot, rx: r2 * 1.25, rz: r2 * 1.5, bone: lo, color: q.hoof },
    ], lod ? 4 : 7);
  }
  if (!lod) { ball(s, q.eye, q.eyeR, HEAD, 0x120c08); ball(s, mirror(q.eye), q.eyeR, HEAD, 0x120c08); }
  q.extra?.(s, lod);
  return { skin: s, bones };
}

const S = Math.sin, C = Math.cos, TAU = Math.PI * 2;
/** Joint angles of the ordinary clips. Positive x turns the nose (or a foot) up/forward… see signs below. */
function quadPose(q: Quad) {
  // Rotation about +X by a: a leg hanging down swings its foot toward -Z (forward) for a < 0… measured: (0,-1,0) -> (0,-cos,-sin).
  const L = (p: Pose, i: number, up: number, lo: number) => { p.rot[(LEGS + i * 2) * 3] = up; p.rot[(LEGS + i * 2 + 1) * 3] = lo; };
  const X = (p: Pose, b: number, v: number) => { p.rot[b * 3] = v; };
  const Y = (p: Pose, b: number, v: number) => { p.rot[b * 3 + 1] = v; };
  const Z = (p: Pose, b: number, v: number) => { p.rot[b * 3 + 2] = v; };
  const h = q.sh[1];
  const legs = (p: Pose, ph: number, swing: number, flex: number, phase: readonly number[]) => {
    for (let i = 0; i < 4; i++) {
      const a = ph + phase[i]! * TAU;
      // Forward swing while cos>0, foot lifted; stance otherwise.
      L(p, i, S(a) * swing, -Math.max(0, C(a)) * flex);
    }
  };
  return (p: Pose, clip: string, t: number) => {
    const g = q.gait;
    const flick = (at: number) => { const u = (t - at) / 0.32; return u > 0 && u < 1 ? S(u * Math.PI * 3) * (1 - u) : 0; };
    switch (clip) {
      case 'idle': {
        const w = TAU * t / 4;
        p.root[1] = S(w) * h * 0.006;
        X(p, NECK, S(w) * 0.04); Y(p, HEAD, S(w) * 0.12); Y(p, NECK, S(w + 1) * 0.1);
        Z(p, EARL, -flick(0.8) * 0.5 - flick(2.9) * 0.4); Z(p, EARR, flick(1.0) * 0.5 + flick(3.1) * 0.35);
        Y(p, TAIL, S(w * 3) * g.tail); Y(p, TIP, S(w * 3 - 0.8) * g.tail);
        break;
      }
      case 'graze': {
        const w = TAU * t / 4, d = g.graze;
        X(p, NECK, -d + S(w * 4) * 0.03); X(p, HEAD, d * 0.15 + S(w * 8) * 0.05); Y(p, NECK, S(w) * 0.22);
        Z(p, EARL, -flick(1.6) * 0.5); Z(p, EARR, flick(2.2) * 0.5);
        Y(p, TAIL, S(w * 5) * g.tail * 1.2); Y(p, TIP, S(w * 5 - 0.8) * g.tail);
        break;
      }
      case 'walk': {
        const w = TAU * t / g.walk;
        legs(p, w, g.walkSwing, g.walkSwing * 1.7, [0, 0.5, 0.75, 0.25]);
        p.root[1] = -Math.abs(S(w)) * h * 0.015; Z(p, BODY, S(w) * 0.025);
        X(p, NECK, S(w * 2) * 0.05); X(p, HEAD, -S(w * 2) * 0.04);
        Y(p, TAIL, S(w) * 0.25); Y(p, TIP, S(w - 0.8) * 0.3);
        break;
      }
      case 'run': {
        const w = TAU * t / g.run;
        legs(p, w, g.runSwing, g.runSwing * 1.6, g.bound ? [0, 0.08, 0.5, 0.58] : [0, 0.5, 0.5, 0]);
        p.root[1] = (g.bound ? S(w + 0.6) : Math.abs(S(w)) - 0.5) * h * 0.09;
        X(p, BODY, g.bound ? S(w - 0.5) * 0.13 : S(w * 2) * 0.03);
        X(p, NECK, 0.1 - S(w) * 0.14); X(p, HEAD, S(w) * 0.08);
        X(p, TAIL, 0.35); Y(p, TAIL, S(w) * 0.2);
        Z(p, EARL, -0.3 - S(w) * 0.2); Z(p, EARR, 0.3 + S(w) * 0.2);
        break;
      }
      case 'call': { // bleat, bark
        const w = TAU * t / 0.55, k = Math.max(0, S(w));
        X(p, NECK, 0.12 + k * 0.16); X(p, HEAD, k * 0.22); X(p, BODY, k * 0.03); p.root[1] = k * h * 0.03;
        L(p, 0, k * 0.12, 0); L(p, 1, k * 0.12, 0); Y(p, TAIL, S(w * 2) * 0.3);
        Z(p, EARL, -0.3 * k); Z(p, EARR, 0.3 * k);
        break;
      }
      case 'lie': {
        const w = TAU * t / 4;
        p.root[1] = -h * 0.62 + S(w) * h * 0.012;
        L(p, 0, 1.25, -2.1); L(p, 1, 1.15, -2.0); L(p, 2, 1.2, -2.2); L(p, 3, 1.3, -2.1);
        X(p, NECK, -0.45); X(p, HEAD, 0.25); Y(p, NECK, 0.5);
        Z(p, EARL, -flick(1.4) * 0.5); Y(p, TAIL, 0.6 + S(w * 2) * 0.05); Y(p, TIP, 0.7);
        break;
      }
    }
  };
}
const quadClips = (q: Quad): ClipDef[] => [
  { name: 'idle', duration: 4, fps: 9, loop: true }, { name: 'graze', duration: 4, fps: 9, loop: true },
  { name: 'walk', duration: q.gait.walk, fps: 18 / q.gait.walk, loop: true }, { name: 'run', duration: q.gait.run, fps: 14 / q.gait.run, loop: true },
  { name: 'call', duration: 0.55, fps: 18, loop: true }, { name: 'lie', duration: 4, fps: 4, loop: true },
];

function ears(q: V3, len: number, wide: number, dir: V3, color: number) {
  return (s: Skin) => {
    for (const m of [-1, 1]) {
      const b = m < 0 ? EARL : EARR, p = (t: number): V3 => [(q[0] + dir[0] * len * t) * m, q[1] + dir[1] * len * t, q[2] + dir[2] * len * t];
      tube(s, [
        { at: p(0), rx: wide * 0.5, rz: wide * 0.3, bone: b, color }, { at: p(0.4), rx: wide, rz: wide * 0.3, bone: b, color },
        { at: p(0.75), rx: wide * 0.75, rz: wide * 0.22, bone: b, color }, { at: p(1), rx: wide * 0.12, rz: wide * 0.1, bone: b, color },
      ], 6);
    }
  };
}
function shade(top: number, belly: number, y0: number, y1: number) {
  const t = new THREE.Color(top), b = new THREE.Color(belly);
  return (c: THREE.Color, _x: number, y: number, _z: number, _nx: number, ny: number) => {
    if (ny < 0.2 && y < y1) c.lerp(b, smooth(0.2, -0.7, ny) * smooth(y1, y0, y) * 0.7);
    if (ny > 0.6) c.lerp(t, (ny - 0.6) * 0.8);
  };
}

const QUADS: Record<'sheep' | 'goat' | 'pig' | 'dog' | 'cat', () => Quad> = {
  // Fat-tailed sheep: a barrel of wool, a dark bare face with a Roman nose, a broad lobed tail.
  sheep: () => {
    const wool = 0xd9cbb0, face = 0x6b513c;
    const earAt: V3 = [0.055, 0.76, -0.475];
    return {
      sh: [0.105, 0.42, -0.24], hp: [0.11, 0.42, 0.27], neckAt: [0, 0.6, -0.31], headAt: [0, 0.755, -0.45], tailAt: [0, 0.57, 0.41], tipAt: [0, 0.42, 0.48], earAt,
      legR: [0.055, 0.03, 0.021], legColor: 0x745942, hoof: 0x2b2019,
      body: [
        { bone: BODY, a: [0, 0.5, -0.22], b: [0, 0.51, 0.24], ra: 0.185, rb: 0.2, color: wool, wide: 0.92, k: 0.1 },
        { bone: BODY, a: [0, 0.44, -0.1], b: [0, 0.44, 0.14], ra: 0.16, rb: 0.16, color: 0xc2b294, k: 0.1 },
        { bone: NECK, a: [0, 0.56, -0.3], b: [0, 0.715, -0.425], ra: 0.135, rb: 0.085, color: wool, k: 0.1 },
        { bone: BODY, a: [-0.09, 0.42, 0.27], b: [-0.09, 0.5, 0.26], ra: 0.08, rb: 0.1, color: wool, k: 0.08 },
        { bone: BODY, a: [0.09, 0.42, 0.27], b: [0.09, 0.5, 0.26], ra: 0.08, rb: 0.1, color: wool, k: 0.08 },
        { bone: TAIL, a: [-0.05, 0.54, 0.42], b: [-0.055, 0.36, 0.47], ra: 0.06, rb: 0.078, color: 0xcbbb9c, k: 0.05 },
        { bone: TAIL, a: [0.05, 0.54, 0.42], b: [0.055, 0.36, 0.47], ra: 0.06, rb: 0.078, color: 0xcbbb9c, k: 0.05 },
        { bone: TIP, a: [0, 0.33, 0.47], b: [0, 0.24, 0.46], ra: 0.03, rb: 0.014, color: 0xb7a78a, k: 0.05 },
      ],
      head: [
        { bone: HEAD, a: [0, 0.755, -0.45], b: [0, 0.725, -0.53], ra: 0.066, rb: 0.056, color: face, k: 0.04 },
        { bone: HEAD, a: [0, 0.72, -0.54], b: [0, 0.645, -0.635], ra: 0.05, rb: 0.034, color: face, k: 0.04 },
        { bone: HEAD, a: [0, 0.81, -0.44], b: [0, 0.8, -0.47], ra: 0.042, rb: 0.036, color: wool, k: 0.03 },
      ],
      cell: 0.036, headCell: 0.021,
      bump: (x, y, z) => 0.011 * wave(x, y, z) + 0.006 * wave(z * 2.1, x * 2.1, y * 2.1),
      extra: ears(earAt, 0.13, 0.03, [0.88, -0.42, 0.1], face),
      eye: [0.05, 0.755, -0.51], eyeR: 0.0105,
      gait: { walk: 0.9, walkSwing: 0.36, run: 0.42, runSwing: 0.6, graze: 1.15, tail: 0.08, bound: true },
    };
  },
  // Goat: lean, short-haired, beard, horns swept back, tail up.
  goat: () => {
    const hair = 0x4a372a, face = 0x3a2a20;
    const earAt: V3 = [0.05, 0.89, -0.455];
    const e = ears(earAt, 0.15, 0.026, [0.85, -0.45, 0.05], 0x5a4535);
    return {
      sh: [0.085, 0.48, -0.22], hp: [0.09, 0.49, 0.25], neckAt: [0, 0.64, -0.27], headAt: [0, 0.875, -0.42], tailAt: [0, 0.68, 0.34], tipAt: [0, 0.74, 0.38], earAt,
      legR: [0.055, 0.028, 0.02], legColor: 0x3b2b20, hoof: 0x1f1813,
      body: [
        { bone: BODY, a: [0, 0.57, -0.2], b: [0, 0.565, 0.24], ra: 0.145, rb: 0.15, color: hair, wide: 0.85, k: 0.09 },
        { bone: BODY, a: [0, 0.5, -0.05], b: [0, 0.51, 0.16], ra: 0.14, rb: 0.13, color: hair, wide: 0.9, k: 0.09 },
        { bone: NECK, a: [0, 0.6, -0.26], b: [0, 0.84, -0.4], ra: 0.105, rb: 0.055, color: hair, wide: 0.8, k: 0.08 },
        { bone: BODY, a: [-0.075, 0.46, 0.25], b: [-0.07, 0.58, 0.23], ra: 0.06, rb: 0.085, color: hair, k: 0.06 },
        { bone: BODY, a: [0.075, 0.46, 0.25], b: [0.07, 0.58, 0.23], ra: 0.06, rb: 0.085, color: hair, k: 0.06 },
        { bone: TAIL, a: [0, 0.67, 0.35], b: [0, 0.755, 0.4], ra: 0.03, rb: 0.018, color: face, k: 0.03 },
      ],
      head: [
        { bone: HEAD, a: [0, 0.875, -0.42], b: [0, 0.85, -0.49], ra: 0.058, rb: 0.049, color: face, k: 0.04 },
        { bone: HEAD, a: [0, 0.845, -0.5], b: [0, 0.785, -0.595], ra: 0.043, rb: 0.029, color: face, k: 0.04 },
        { bone: HEAD, a: [0, 0.755, -0.565], b: [0, 0.665, -0.555], ra: 0.021, rb: 0.007, color: 0x2a1e17, k: 0.02 },
      ],
      cell: 0.032, headCell: 0.02,
      paint: shade(0x2f221a, 0xa08a6c, 0.42, 0.6),
      extra: (s, lod) => {
        e(s);
        for (const m of [-1, 1]) {
          const r = [], n = lod ? 4 : 7;
          for (let i = 0; i < n; i++) {
            const t = i / (n - 1), a = t * 1.25;
            r.push({ at: [m * (0.024 + t * t * 0.085), 0.915 + 0.155 * S(a), -0.435 + 0.17 * (1 - C(a))] as V3, rx: lerp(0.013, 0.003, t), rz: lerp(0.021, 0.004, t), bone: HEAD, color: i % 2 ? 0x7d6b52 : 0x64543f });
          }
          tube(s, r, 6);
        }
      },
      eye: [0.046, 0.88, -0.475], eyeR: 0.0105,
      gait: { walk: 0.95, walkSwing: 0.36, run: 0.44, runSwing: 0.62, graze: 1.2, tail: 0.35, bound: true },
    };
  },
  // Pig: long in the snout and leg, bristled along the spine, as the old breeds were.
  pig: () => {
    const hide = 0x5d463a;
    const earAt: V3 = [0.06, 0.6, -0.42];
    
    return {
      sh: [0.09, 0.33, -0.23], hp: [0.09, 0.34, 0.27], neckAt: [0, 0.49, -0.27], headAt: [0, 0.5, -0.4], tailAt: [0, 0.52, 0.42], tipAt: [0, 0.45, 0.47], earAt,
      legR: [0.065, 0.034, 0.024], legColor: 0x4d392f, hoof: 0x241b16,
      body: [
        { bone: BODY, a: [0, 0.45, -0.2], b: [0, 0.44, 0.27], ra: 0.175, rb: 0.165, color: hide, wide: 0.82, k: 0.1 },
        { bone: BODY, a: [0, 0.38, -0.05], b: [0, 0.38, 0.18], ra: 0.15, rb: 0.14, color: hide, wide: 0.9, k: 0.1 },
        { bone: NECK, a: [0, 0.48, -0.26], b: [0, 0.5, -0.4], ra: 0.15, rb: 0.105, color: hide, wide: 0.85, k: 0.1 },
        { bone: BODY, a: [-0.075, 0.35, 0.27], b: [-0.07, 0.42, 0.25], ra: 0.075, rb: 0.095, color: hide, k: 0.07 },
        { bone: BODY, a: [0.075, 0.35, 0.27], b: [0.07, 0.42, 0.25], ra: 0.075, rb: 0.095, color: hide, k: 0.07 },
      ],
      head: [
        { bone: HEAD, a: [0, 0.505, -0.4], b: [0, 0.47, -0.5], ra: 0.098, rb: 0.072, color: hide, wide: 0.9, k: 0.05 },
        { bone: HEAD, a: [0, 0.455, -0.5], b: [0, 0.405, -0.595], ra: 0.066, rb: 0.046, color: 0x6d5144, k: 0.05 },
        { bone: HEAD, a: [0, 0.4, -0.622], b: [0, 0.398, -0.634], ra: 0.044, rb: 0.042, color: 0x8a6a5c, k: 0.012 },
      ],
      cell: 0.034, headCell: 0.022,
      paint: shade(0x32241d, 0x8a6d5c, 0.25, 0.5),
      extra: (s) => {
        for (const m of [-1, 1]) leaf(s, [[m * 0.03, 0.585, -0.42], [m * 0.095, 0.545, -0.4], [m * 0.125, 0.6, -0.47], [m * 0.1, 0.64, -0.505], [m * 0.05, 0.645, -0.46]], [m < 0 ? EARL : EARR], [0x5a4338, 0x5a4338, 0x3d2c24, 0x3d2c24, 0x5a4338]);
        // Crest of bristles.
        const pts: V3[] = [];
        for (let i = 0; i <= 8; i++) pts.push([0, 0.605 + 0.03 * S((i / 8) * Math.PI) + (i % 2) * 0.012, lerp(-0.4, 0.2, i / 8)]);
        for (let i = 0; i < 8; i++) leaf(s, [[0, 0.56, pts[i]![2]], pts[i]!, pts[i + 1]!, [0, 0.56, pts[i + 1]![2]]], [i < 3 ? NECK : BODY], [0x4a372d, 0x32241d, 0x32241d, 0x4a372d]);
        tube(s, [{ at: [0, 0.52, 0.42], rx: 0.012, rz: 0.012, bone: TAIL, color: hide }, { at: [0.02, 0.47, 0.46], rx: 0.009, rz: 0.009, bone: TAIL, color: hide }, { at: [-0.01, 0.4, 0.47], rx: 0.008, rz: 0.008, bone: TIP, color: 0x32241d }], 5);
      },
      eye: [0.066, 0.515, -0.492], eyeR: 0.0095,
      gait: { walk: 0.8, walkSwing: 0.34, run: 0.4, runSwing: 0.55, graze: 0.62, tail: 0.5, bound: true },
    };
  },
  // Dog: the big-boned mastiff type of the plaques crossed with the tan street dog.
  dog: () => {
    const coat = 0xa67c4e, mask = 0x33241a;
    const earAt: V3 = [0.058, 0.72, -0.43];
    const e = ears(earAt, 0.1, 0.033, [0.62, -0.45, -0.5], 0x4a3423);
    return {
      sh: [0.08, 0.42, -0.22], hp: [0.075, 0.42, 0.25], neckAt: [0, 0.55, -0.26], headAt: [0, 0.675, -0.4], tailAt: [0, 0.545, 0.32], tipAt: [0, 0.62, 0.46], earAt,
      legR: [0.058, 0.03, 0.022], legColor: 0x9a7348, hoof: 0x7c5b39,
      body: [
        { bone: BODY, a: [0, 0.475, -0.2], b: [0, 0.505, 0.06], ra: 0.145, rb: 0.115, color: coat, wide: 0.82, k: 0.08 },
        { bone: BODY, a: [0, 0.51, 0.05], b: [0, 0.505, 0.25], ra: 0.105, rb: 0.105, color: coat, wide: 0.85, k: 0.08 },
        { bone: NECK, a: [0, 0.53, -0.25], b: [0, 0.665, -0.39], ra: 0.1, rb: 0.076, color: coat, wide: 0.9, k: 0.07 },
        { bone: BODY, a: [-0.065, 0.38, 0.25], b: [-0.06, 0.5, 0.23], ra: 0.05, rb: 0.075, color: coat, k: 0.05 },
        { bone: BODY, a: [0.065, 0.38, 0.25], b: [0.06, 0.5, 0.23], ra: 0.05, rb: 0.075, color: coat, k: 0.05 },
        { bone: TAIL, a: [0, 0.545, 0.32], b: [0, 0.6, 0.44], ra: 0.03, rb: 0.022, color: coat, k: 0.04 },
        { bone: TIP, a: [0, 0.605, 0.45], b: [0, 0.735, 0.49], ra: 0.023, rb: 0.012, color: 0xc7a47a, k: 0.02 },
      ],
      head: [
        { bone: HEAD, a: [0, 0.69, -0.4], b: [0, 0.68, -0.455], ra: 0.082, rb: 0.07, color: coat, k: 0.04 },
        { bone: HEAD, a: [0, 0.655, -0.49], b: [0, 0.638, -0.575], ra: 0.047, rb: 0.037, color: mask, k: 0.035 },
        { bone: HEAD, a: [0, 0.657, -0.597], b: [0, 0.657, -0.602], ra: 0.016, rb: 0.015, color: 0x0f0a08, k: 0.01 },
      ],
      cell: 0.03, headCell: 0.02,
      paint: shade(0x8a6238, 0xd3b892, 0.32, 0.52),
      extra: e, eye: [0.047, 0.708, -0.507], eyeR: 0.0105,
      gait: { walk: 0.75, walkSwing: 0.42, run: 0.36, runSwing: 0.85, graze: 0.95, tail: 0.55, bound: true },
    };
  },
  cat: () => {
    const coat = 0x9b8561;
    const earAt: V3 = [0.026, 0.355, -0.225];
    const e = ears(earAt, 0.05, 0.017, [0.25, 0.95, 0], 0x7d6a4b);
    return {
      sh: [0.035, 0.2, -0.12], hp: [0.038, 0.2, 0.13], neckAt: [0, 0.27, -0.14], headAt: [0, 0.325, -0.215], tailAt: [0, 0.26, 0.17], tipAt: [0, 0.32, 0.32], earAt,
      legR: [0.026, 0.015, 0.012], legColor: 0x8f7a58, hoof: 0x6b5a40,
      body: [
        { bone: BODY, a: [0, 0.24, -0.11], b: [0, 0.235, 0.13], ra: 0.056, rb: 0.062, color: coat, wide: 0.88, k: 0.04 },
        { bone: NECK, a: [0, 0.25, -0.13], b: [0, 0.31, -0.2], ra: 0.045, rb: 0.036, color: coat, k: 0.04 },
        { bone: TAIL, a: [0, 0.26, 0.17], b: [0, 0.3, 0.31], ra: 0.016, rb: 0.013, color: coat, k: 0.02 },
        { bone: TIP, a: [0, 0.31, 0.32], b: [0, 0.42, 0.35], ra: 0.013, rb: 0.01, color: 0x4a3b28, k: 0.012 },
      ],
      head: [
        { bone: HEAD, a: [0, 0.328, -0.218], b: [0, 0.322, -0.238], ra: 0.044, rb: 0.038, color: coat, k: 0.02 },
        { bone: HEAD, a: [0, 0.308, -0.262], b: [0, 0.306, -0.27], ra: 0.019, rb: 0.015, color: 0xc9b896, k: 0.015 },
      ],
      cell: 0.016, headCell: 0.011,
      paint: (c, _x, y, z, _nx, ny) => { if (ny > -0.2 && y > 0.18) c.multiplyScalar(0.8 + 0.25 * smooth(-0.2, 0.3, S(z * 150))); },
      extra: e, eye: [0.02, 0.338, -0.262], eyeR: 0.0058,
      gait: { walk: 0.7, walkSwing: 0.45, run: 0.34, runSwing: 0.9, graze: 0.8, tail: 0.6, bound: true },
    };
  },
};

// ───────────── birds ─────────────

interface Bird {
  /** Overall: body centre height, length, radius. */
  y: number; len: number; r: number; neck: V3[]; neckR: number; headR: number; bill: number; legH: number; legX: number;
  back: number; breast: number; belly: number; headC: number; billC: number; legC: number; wingC: number; tipC: number; tailLen: number; span: number; cell: number; ring?: number;
}
const BIRDS: Record<'goose' | 'duck' | 'pigeon', Bird> = {
  goose: { y: 0.34, len: 0.3, r: 0.125, neck: [[0, 0.38, -0.17], [0, 0.52, -0.25], [0, 0.66, -0.25]], neckR: 0.036, headR: 0.042, bill: 0.075, legH: 0.24, legX: 0.055, back: 0x6f6352, breast: 0xa39782, belly: 0xe0d8c8, headC: 0x84776a, billC: 0xc9763a, legC: 0xc77f5a, wingC: 0x6a5e4e, tipC: 0x2e2822, tailLen: 0.1, span: 0.72, cell: 0.026 },
  duck: { y: 0.18, len: 0.2, r: 0.078, neck: [[0, 0.22, -0.13], [0, 0.29, -0.165], [0, 0.325, -0.17]], neckR: 0.028, headR: 0.034, bill: 0.052, legH: 0.11, legX: 0.035, back: 0x7d6a52, breast: 0x6b4733, belly: 0xc2b49a, headC: 0x23503c, billC: 0xb59a3c, legC: 0xc46f34, wingC: 0x857259, tipC: 0x3a4a72, tailLen: 0.07, span: 0.42, cell: 0.018, ring: 0xe8e2d2 },
  pigeon: { y: 0.115, len: 0.115, r: 0.05, neck: [[0, 0.145, -0.07], [0, 0.18, -0.095]], neckR: 0.024, headR: 0.021, bill: 0.02, legH: 0.07, legX: 0.02, back: 0x8d959d, breast: 0x6c6a78, belly: 0xa5a9ad, headC: 0x56626e, billC: 0x3a3532, legC: 0xb0554a, wingC: 0x9aa2a8, tipC: 0x3a3e44, tailLen: 0.085, span: 0.31, cell: 0.017 },
};
// bones: 0 body, 1 neck, 2 head, 3 wingL, 4 wingL tip, 5 wingR, 6 wingR tip, 7 legL, 8 legR, 9 tail
function buildBird(b: Bird, lod: number): { skin: Skin; bones: Bone[] } {
  const s = emptySkin(), n = b.neck, hd = n[n.length - 1]!, sx = b.r * 0.62;
  const wy = b.y + b.r * 0.55, wz = -b.len * 0.42;
  const bones: Bone[] = [
    { name: 'body', parent: -1, at: [0, b.y, 0] }, { name: 'neck', parent: 0, at: n[0]! }, { name: 'head', parent: 1, at: hd },
    { name: 'wl', parent: 0, at: [-sx, wy, wz] }, { name: 'wl2', parent: 3, at: [-sx - b.span * 0.42, wy, wz] },
    { name: 'wr', parent: 0, at: [sx, wy, wz] }, { name: 'wr2', parent: 5, at: [sx + b.span * 0.42, wy, wz] },
    { name: 'll', parent: 0, at: [-b.legX, b.legH, 0] }, { name: 'lr', parent: 0, at: [b.legX, b.legH, 0] },
    { name: 'tail', parent: 0, at: [0, b.y + b.r * 0.2, b.len * 0.6] },
  ];
  const blobs: Blob[] = [
    { bone: 0, a: [0, b.y, -b.len * 0.35], b: [0, b.y + b.r * 0.1, b.len * 0.2], ra: b.r * 0.92, rb: b.r, color: b.back, wide: 0.9, k: b.r * 0.6 },
    { bone: 0, a: [0, b.y + b.r * 0.1, b.len * 0.2], b: [0, b.y + b.r * 0.35, b.len * 0.72], ra: b.r * 0.85, rb: b.r * 0.22, color: b.back, wide: 0.9, k: b.r * 0.6 },
  ];
  const breast = new THREE.Color(b.breast), belly = new THREE.Color(b.belly), tipC = new THREE.Color(b.tipC);
  for (let i = 0; i < n.length - 1; i++) blobs.push({ bone: 1, a: n[i]!, b: n[i + 1]!, ra: b.neckR * (i ? 1 : 1.7), rb: b.neckR, color: i ? b.headC : b.breast, k: b.r * 0.5 });
  blobs.push({ bone: 2, a: hd, b: [hd[0], hd[1] + b.headR * 0.15, hd[2] - b.headR * 0.8], ra: b.headR, rb: b.headR * 0.8, color: b.headC, k: b.headR * 0.5 });
  sculpt(s, blobs, b.cell * (lod ? 2 : 1), undefined, (c, _x, y, z, nx, ny, nz) => {
    if (z > -b.len * 0.35 && nx * nx > 0.2 && ny > -0.35 && y > b.y - b.r * 0.25) { c.set(b.wingC); if (z > b.len * 0.25) c.lerp(tipC, smooth(b.len * 0.25, b.len * 0.5, z)); else if (Math.sin(z * 90 / b.len * 0.35 + y * 40) > 0.55) c.multiplyScalar(0.82); }
    else if (y < b.y + b.r) { c.lerp(breast, smooth(-0.1, -0.8, nz) * 0.9); c.lerp(belly, smooth(0, -0.7, ny) * 0.9); }
    if (b.ring && Math.abs(y - (n[1]![1] - b.neckR * 0.6)) < b.neckR * 0.4 && z < -b.len * 0.5) c.set(b.ring);
  });
  tube(s, [
    { at: [0, hd[1] + b.headR * 0.1, hd[2] - b.headR * 1.3], rx: b.headR * 0.5, rz: b.headR * 0.45, bone: 2, color: b.billC },
    { at: [0, hd[1] - b.headR * 0.15, hd[2] - b.headR * 1.4 - b.bill], rx: b.headR * 0.36, rz: b.headR * 0.12, bone: 2, color: b.billC },
  ], 5);
  if (!lod) for (const m of [-1, 1]) ball(s, [m * b.headR * 0.85, hd[1] + b.headR * 0.35, hd[2] - b.headR * 0.75], b.headR * 0.17, 2, 0x0d0907);
  for (const m of [-1, 1]) {
    const w1 = m < 0 ? 3 : 5, w2 = w1 + 1, x0 = sx * m, half = b.span * 0.42 * m, ch = b.len * 1.05;
    // Inner and outer panel; folded they lie along the back.
    const inner: V3[] = [[x0, wy, wz], [x0 + half, wy + 0.004, wz - ch * 0.08], [x0 + half, wy, wz + ch * 0.62], [x0, wy - 0.004, wz + ch * 0.78]];
    const outer: V3[] = [[x0 + half, wy + 0.004, wz - ch * 0.08], [x0 + half * 1.7, wy, wz + ch * 0.06], [x0 + half * 2.35, wy, wz + ch * 0.42], [x0 + half * 1.6, wy, wz + ch * 0.62], [x0 + half, wy, wz + ch * 0.62]];
    leaf(s, m > 0 ? inner : [inner[0]!, inner[3]!, inner[2]!, inner[1]!], [w1], m > 0 ? [b.wingC, b.wingC, b.tipC, b.back] : [b.wingC, b.back, b.tipC, b.wingC]);
    leaf(s, m > 0 ? outer : [outer[0]!, outer[4]!, outer[3]!, outer[2]!, outer[1]!], [w2], [b.wingC, b.tipC, b.tipC, b.tipC, b.tipC]);
    const lb = m < 0 ? 7 : 8, lx = b.legX * m;
    tube(s, [{ at: [lx, b.legH, 0], rx: b.legX * 0.3, rz: b.legX * 0.3, bone: lb, color: b.legC }, { at: [lx, 0.006, 0], rx: b.legX * 0.16, rz: b.legX * 0.16, bone: lb, color: b.legC }], 4);
    leaf(s, [[lx, 0.006, b.legX * 0.3], [lx + b.legX * 0.6, 0.004, -b.legX * 1.3], [lx, 0.004, -b.legX * 1.6], [lx - b.legX * 0.6, 0.004, -b.legX * 1.3]], [lb], [b.legC]);
  }
  const ty = b.y + b.r * 0.35, tz = b.len * 0.6;
  leaf(s, [[0, ty, tz], [b.r * 0.35, ty, tz + b.tailLen], [0, ty + 0.004, tz + b.tailLen * 1.12], [-b.r * 0.35, ty, tz + b.tailLen]], [9], [b.back, b.tipC, b.tipC, b.tipC]);
  return { skin: s, bones };
}
function birdPose(b: Bird) {
  const X = (p: Pose, i: number, v: number) => { p.rot[i * 3] = v; };
  /** f = 1 folded against the body, 0 spread; lift = up angle of the inner and outer wing. */
  const wings = (p: Pose, f: number, up: number, tip: number) => {
    for (const m of [-1, 1]) {
      const w = m < 0 ? 3 : 5;
      p.rot[w * 3 + 1] = -m * f * 1.42; p.rot[w * 3 + 2] = m * (up * (1 - f) - f * 0.12); p.rot[w * 3] = -f * 0.3;
      p.rot[(w + 1) * 3 + 1] = -m * f * 0.2; if (f > 0.9) p.scale[w + 1] = 0.02; p.rot[(w + 1) * 3 + 2] = m * tip * (1 - f) + m * f * 0.06;
    }
  };
  return (p: Pose, clip: string, t: number) => {
    const w4 = (TAU * t) / 4;
    switch (clip) {
      case 'idle': wings(p, 1, 0, 0); p.rot[2 * 3 + 1] = S(w4) * 0.6; X(p, 1, S(w4 * 2) * 0.05); X(p, 9, S(w4 * 3) * 0.1); break;
      case 'graze': { wings(p, 1, 0, 0); const k = 0.5 + 0.5 * S(w4 * 3); X(p, 0, -0.25 - k * 0.1); X(p, 1, -1.0 - k * 0.5); X(p, 2, 0.3 + k * 0.2); X(p, 7, 0.3 + k * 0.1); X(p, 8, 0.3 + k * 0.1); break; }
      case 'walk': { const w = (TAU * t) / 0.7; wings(p, 1, 0, 0); X(p, 7, S(w) * 0.5); X(p, 8, -S(w) * 0.5); p.rot[2] = S(w) * 0.09; X(p, 1, S(w * 2) * 0.13); p.root[1] = Math.abs(C(w)) * b.legH * 0.05; break; }
      case 'run': { const w = (TAU * t) / 0.36; wings(p, 0.35, 0.5 + S(w) * 0.5, 0.2); X(p, 7, S(w) * 0.7); X(p, 8, -S(w) * 0.7); p.rot[2] = S(w) * 0.1; X(p, 1, -0.35); X(p, 2, 0.3); break; }
      case 'swim': wings(p, 1, 0, 0); p.root[1] = -b.legH * 0.98 + S(w4 * 2) * 0.006; X(p, 1, S(w4 * 4) * 0.06); p.rot[2 * 3 + 1] = S(w4) * 0.5; X(p, 7, 0.9); X(p, 8, 0.9); p.rot[2] = S(w4 * 2) * 0.03; break;
      case 'call': { const k = Math.max(0, S((TAU * t) / 0.55)); wings(p, 1 - k * 0.45, 0.5, 0); X(p, 1, 0.15 - k * 0.35); X(p, 2, k * 0.35); break; }
      case 'fly': { const w = (TAU * t) / 0.24, u = S(w); wings(p, 0, u * 1.05 + 0.15, S(w - 0.9) * 0.65); X(p, 0, 0.15); p.root[1] = -u * b.r * 0.35; X(p, 7, 1.4); X(p, 8, 1.4); X(p, 9, 0.1); break; }
      case 'glide': { wings(p, 0, 0.22 + S(w4 * 2) * 0.05, 0.12); X(p, 7, 1.4); X(p, 8, 1.4); break; }
    }
  };
}
const birdClips: ClipDef[] = [
  { name: 'idle', duration: 4, fps: 6, loop: true }, { name: 'graze', duration: 4, fps: 9, loop: true }, { name: 'walk', duration: 0.7, fps: 18, loop: true },
  { name: 'run', duration: 0.36, fps: 28, loop: true }, { name: 'swim', duration: 4, fps: 6, loop: true }, { name: 'call', duration: 0.55, fps: 15, loop: true },
  { name: 'fly', duration: 0.24, fps: 42, loop: true }, { name: 'glide', duration: 4, fps: 2, loop: true },
];

export function makeModel(kind: MadeKind, lod: 0 | 1): Model {
  if (kind === 'goose' || kind === 'duck' || kind === 'pigeon') {
    const b = BIRDS[kind], { skin, bones } = buildBird(b, lod);
    return bake(toGeometry(skin), birdClips, makeSkinner(skin, bones, birdPose(b)));
  }
  const q = QUADS[kind](), { skin, bones } = buildQuad(q, lod);
  return bake(toGeometry(skin), quadClips(q), makeSkinner(skin, bones, quadPose(q)));
}
