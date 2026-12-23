import { Shape, type Frame, type P3, type RGB } from './shape';
import { carve } from './carve';

/**
 * Etemenniguru (bible §2.1): three stages on the terrace, three stairs of a hundred steps on the
 * north-east face meeting at a gate tower. Local x runs south-east along the long side, local -z
 * faces north-east (the stairs). Heights are above the terrace.
 */
export const ZIG = {
  terrace: 10,
  /** Half length, half width, height and lean of the first stage. */
  s1: { hx: 31.25, hz: 21.5, h: 11, lean: 1.4 },
  s2: { hx: 18, hz: 13, h: 5.7, lean: 0.55 },
  s3: { hx: 10, z0: -4.6, z1: 6.4, h: 2.9, lean: 0.25 },
  shrine: { hx: 4.6, z0: -1.2, z1: 5.6, h: 5 },
  /** The stairs: a hundred steps each to the first stage. */
  steps: 100, stairWidth: 2.7,
  /** The gate tower's platform before the face. */
  gate: { hx: 4.5, z0: -25.5, z1: -17.6 },
  central: { from: -55.5, to: -25.5 }, side: { from: 31.5, to: 4.5 },
  upper: { steps: 38, from: -16.6, to: -7 }, last: { steps: 19, from: -5.6, to: -0.9 },
  buttress: { w: 2.5, d: 0.4, pitch: 4.5 },
} as const;
const Z = ZIG, Y0 = Z.terrace, Y1 = Y0 + Z.s1.h, Y2 = Y1 + Z.s2.h, Y3 = Y2 + Z.s3.h;
export const ZIG_LEVELS = [Y0, Y1, Y2, Y3] as const;

/** Buttresses along a face of length L: centre and half width of each, corner to corner. */
export function buttresses(L: number): { at: number; half: number }[] {
  const { w, pitch } = Z.buttress, n = Math.round((L - w) / pitch), p = (L - w) / n;
  return Array.from({ length: n + 1 }, (_, i) => ({ at: w / 2 + i * p, half: w / 2 }));
}

const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const PLUM: RGB = [0.82, 0.66, 0.66], PALE: RGB = [1.22, 1.2, 0.98], RED: RGB = [1.08, 0.98, 0.92];

/** A slow lattice noise on the wall, for the patches of differently fired brick. */
function wander(s: Shape, k: number) {
  const g = Array.from({ length: 24 * 8 }, (_, i) => s.dice(k * 1000 + i));
  return (u: number, v: number) => {
    const x = ((u / 3.1) % 24 + 24) % 24, y = Math.max(0, Math.min(6.99, v / 1.9)), i = x | 0, j = y | 0, a = x - i, b = y - j, at = (p: number, q: number) => g[(q % 8) * 24 + (p % 24)]!;
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}

export function ziggurat(frame: Frame, lite = false): Shape {
  const s = new Shape('ziggurat', frame, lite);
  firstStage(s); upperStages(s); stairs(s); shrine(s);
  return s;
}

function firstStage(s: Shape) {
  const { hx, hz, h, lean } = Z.s1, yb = Y0 - 1.2, top = Y1;
  const corner: P3[] = [[-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz]];
  const lean1 = (p: P3, k: number): readonly [number, number] => [p[0] - Math.sign(p[0]) * lean * k, p[2] - Math.sign(p[2]) * lean * k];
  const coll: { v: number[]; i: number[] } = { v: [], i: [] };
  for (let f = 0; f < 4; f++) {
    // Seen from outside the face runs from corner f+1 on the left to corner f on the right.
    const A = corner[(f + 1) % 4]!, B = corner[f]!, L = Math.hypot(B[0] - A[0], B[2] - A[2]), n = [[0, -1], [1, 0], [0, 1], [-1, 0]][f]!, noise = wander(s, f + 1);
    /** Where the wall stands at t along the face and height y, `d` back from the buttresses' face. */
    const at = (t: number, y: number, d: number): P3 => {
      const k = Math.max(0, (y - Y0) / h), a = lean1(A, k), b = lean1(B, k), u = t / L, bow = 0.22 * (1 - (2 * u - 1) ** 2) + 0.1 * Math.sin(Math.PI * Math.min(1, k)) * Math.min(1, 6 * u, 6 * (1 - u));
      return [a[0] + (b[0] - a[0]) * u + n[0]! * (bow - d), y, a[1] + (b[1] - a[1]) * u + n[1]! * (bow - d)];
    };
    const tint = (t: number, y: number, d: number): RGB => {
      const e = y - Y0, v = noise(t, e), w = noise(t + 40, e * 0.6 + 3);
      let c: RGB = RED; c = mix(c, PLUM, Math.max(0, Math.min(1, (v - 0.55) * 4))); c = mix(c, PALE, Math.max(0, Math.min(1, (w - 0.62) * 4)));
      const g = (e < 0.4 ? 0.66 : e < 1.4 ? 0.84 : 1) * (d > 0 ? 0.9 : 1) * (e > h - 0.8 ? 0.88 : 1);
      return [c[0] * g, c[1] * g, c[2] * g];
    };
    const list = buttresses(L), cuts: { t: number; d: number }[] = [];
    // Pairs of points: the profile steps back between buttresses.
    for (const [i, b] of list.entries()) { cuts.push({ t: b.at - b.half, d: 0 }, { t: b.at + b.half, d: 0 }); if (i + 1 < list.length) { const c = list[i + 1]!; cuts.push({ t: b.at + b.half, d: Z.buttress.d }, { t: c.at - c.half, d: Z.buttress.d }); } }
    const rows = s.lite ? [yb, Y0 + h / 2, top] : [yb, Y0, Y0 + 0.45, Y0 + 1.4, Y0 + 3, Y0 + 5, Y0 + 7, Y0 + 9, Y0 + 10.2, top];
    const prof = s.lite ? [{ t: 0, d: 0 }, { t: L / 2, d: 0.12 }, { t: L, d: 0 }] : cuts;
    for (let i = 0; i + 1 < prof.length; i++) {
      const p = prof[i]!, q = prof[i + 1]!, wide = q.t - p.t > 0.01, m = s.lite || !wide ? 1 : 2;
      for (let c = 0; c < m; c++) {
        const t0 = p.t + ((q.t - p.t) * c) / m, t1 = p.t + ((q.t - p.t) * (c + 1)) / m;
        for (let r = 0; r + 1 < rows.length; r++) {
          const y0 = rows[r]!, y1 = rows[r + 1]!, dk = wide ? 0 : 0.2;
          s.quad('bakedbrick', at(t0, y0, p.d), at(t1, y0, q.d), at(t1, y1, q.d), at(t0, y1, p.d), tint(t0, y0, p.d + dk), tint(t1, y0, q.d + dk), tint(t1, y1, q.d + dk), tint(t0, y1, p.d + dk));
        }
      }
      if (!s.lite) {
        const o = coll.v.length / 3, w = [at(p.t, yb, p.d), at(q.t, yb, q.d), at(q.t, top, q.d), at(p.t, top, p.d)].map((v) => s.world(v[0], v[1], v[2]));
        for (const v of w) coll.v.push(v.x, v.y, v.z); coll.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    }
    if (s.lite) continue;
    // Weeper holes that let the core breathe, and what has run out of them in 350 years.
    const holes = [...list.map((b) => ({ t: b.at, d: 0 })), ...list.slice(1).map((b, i) => ({ t: (b.at + list[i]!.at) / 2, d: Z.buttress.d }))];
    for (const q of holes) for (const [r, y] of [Y0 + 2.3, Y0 + 4.9, Y0 + 7.5, Y0 + 9.7].entries()) {
      const g = (w: number, yy: number, off: number): P3 => at(q.t + w, yy, q.d - off), k: RGB = [0.05, 0.045, 0.04], j = s.dice(), yy = y + (r % 2 ? 0.16 : 0);
      s.quad('bakedbrick', g(-0.07, yy, 0.012), g(0.07, yy, 0.012), g(0.07, yy + 0.28, 0.012), g(-0.07, yy + 0.28, 0.012), k);
      const len = 0.8 + j * 1.5, wd = 0.16 + j * 0.14, dark = 0.34 + 0.25 * s.dice();
      for (const sg of [-1, 1]) {
        const e = (w: number, h: number): P3 => g(w * sg, h, 0.007), c0 = tint(q.t, yy, q.d), c1 = tint(q.t, yy - len, q.d), dk: RGB = [c0[0] * dark, c0[1] * dark, c0[2] * dark];
        const a = e(0, yy - len), b = e(wd, yy - len), c = e(wd, yy + 0.02), d = e(0, yy + 0.02);
        if (sg > 0) s.quad('bakedbrick', a, b, c, d, c1, c1, c0, dk); else s.quad('bakedbrick', b, a, d, c, c1, c1, dk, c0);
      }
      if (j > 0.86) { const w = s.dice(), v = g(w - 0.5, yy + 0.3, 0.02); s.tuft(v[0], v[1], v[2], 0.3 + 0.3 * j); }
    }
    for (let k = 0; k < L / 5; k++) { const v = at(s.dice() * (L - 2) + 1, Y0 + 0.02, -0.12); s.tuft(v[0], v[1], v[2], 0.28 + 0.25 * s.dice()); }
  }
  if (!s.lite) s.solids.push({ kind: 'mesh', v: coll.v, i: coll.i, part: 'wall', surface: 'bakedbrick' });
  // The core behind the skin, and the walk round the second stage: beaten mud over brick.
  const ix = hx - lean, iz = hz - lean;
  s.block(-ix + 0.7, ix - 0.7, Y0, Y1 - 0.4, -iz + 0.7, iz - 0.7, 'wall', 'bakedbrick');
  s.block(-ix + 0.05, ix - 0.05, Y1 - 0.4, Y1, -iz + 0.05, iz - 0.05, 'terrace', 'bakedbrick');
  s.quad('roof', [-ix - 0.02, Y1, iz + 0.02], [ix + 0.02, Y1, iz + 0.02], [ix + 0.02, Y1, -iz - 0.02], [-ix - 0.02, Y1, -iz - 0.02], [1.02, 0.96, 0.9]);
  // A parapet, worn down and patched, open where the stairs come in.
  const run = (x0: number, x1: number, z0: number, z1: number) => {
    const alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0, n = s.lite ? 1 : Math.max(1, Math.round(L / 3.4));
    for (let i = 0; i < n; i++) {
      const h1 = s.lite ? 0.95 : 0.72 + 0.4 * s.dice(), a = i / n, b = (i + 1) / n, broken = !s.lite && s.dice() > 0.9, hh = broken ? 0.3 : h1, o = { tint: broken ? 0.82 : 0.98, solid: 'parapet', top: 'plaster' as const };
      if (alongX) s.box('bakedbrick', x0 + L * a, x0 + L * b, Y1, Y1 + hh, z0, z1, o); else s.box('bakedbrick', x0, x1, Y1, Y1 + hh, z0 + L * a, z0 + L * b, o);
      if (broken) s.tuft(x0 + (alongX ? L * (a + 0.02) : 0.3), Y1 + hh, z0 + (alongX ? 0.3 : L * (a + 0.02)), 0.4);
    }
  };
  const g = Z.gate.hx; run(-ix, -g, -iz, -iz + 0.6); run(g, ix, -iz, -iz + 0.6); run(-ix, ix, iz - 0.6, iz); run(-ix, -ix + 0.6, -iz + 0.6, iz - 0.6); run(ix - 0.6, ix, -iz + 0.6, iz - 0.6);
}

/** Leaning mud-plastered block with its own shallow buttresses, open where a stair cuts in. */
function stage(s: Shape, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, lean: number, notch: { half: number; depth: number }) {
  const tint: RGB = [1.02, 0.97, 0.9], n = notch.half, d = z0 + notch.depth;
  // The front is in two halves beside the notch.
  const piece = (a0: number, a1: number, b0: number, b1: number, l: [number, number, number, number]) => {
    const [n0, e0, s0, w0] = l;
    s.hexa('plaster', [[a0, y0 - 0.1, b0], [a1, y0 - 0.1, b0], [a1, y0 - 0.1, b1], [a0, y0 - 0.1, b1]], [[a0 + w0, y1, b0 + n0], [a1 - e0, y1, b0 + n0], [a1 - e0, y1, b1 - s0], [a0 + w0, y1, b1 - s0]], { tint, vary: 0, top: 'roof', foot: y0 });
  };
  piece(x0, -n, z0, d, [lean, 0, 0, lean]); piece(n, x1, z0, d, [lean, lean, 0, 0]); piece(x0, x1, d, z1, [0, lean, lean, lean]);
  if (s.lite) return;
  // Buttresses, and patches where the old brick shows through the plaster.
  const h = y1 - y0, side = (len: number, put: (t: number, w: number, dd: number, ya: number, yb: number, m: 'plaster' | 'bakedbrick' | 'mudbrick', k: number) => void, skip = (_: number) => false) => {
    const m = Math.round(len / 4.2);
    for (let i = 0; i < m; i++) {
      const t = ((i + 0.5) / m) * len; if (skip(t)) continue;
      put(t, 1.05, 0.28, y0 - 0.1, y1 - 0.25, 'plaster', 0.97 + 0.08 * s.dice());
      if (s.dice() > 0.45) put(t + 1.4 + s.dice(), 0.35 + s.dice() * 0.5, 0.035, y0 + s.dice() * h * 0.5, y0 + h * (0.55 + 0.3 * s.dice()), 'bakedbrick', 0.85);
      if (s.dice() > 0.5) put(t - 1.5 + s.dice() * 0.5, 0.3 + s.dice() * 0.4, 0.03, y0 + h * 0.1, y0 + h * (0.3 + 0.3 * s.dice()), 'mudbrick', 0.95);
    }
  };
  const lx = (y: number) => (lean * (y - y0)) / h;
  side(x1 - x0, (t, w, dd, a, b, m, k) => { const x = x0 + t; s.hexa(m, [[x - w, a, z0 - dd + lx(a)], [x + w, a, z0 - dd + lx(a)], [x + w, a, z0 + lx(a) + 0.2], [x - w, a, z0 + lx(a) + 0.2]], [[x - w, b, z0 - dd + lx(b)], [x + w, b, z0 - dd + lx(b)], [x + w, b, z0 + lx(b) + 0.2], [x - w, b, z0 + lx(b) + 0.2]], { tint: k, skip: 's', vary: 0, foot: a < y0 ? y0 : undefined, solid: dd > 0.1 ? 'wall' : false }); }, (t) => Math.abs(x0 + t) < n + 1.9);
  side(x1 - x0, (t, w, dd, a, b, m, k) => { const x = x0 + t; s.hexa(m, [[x - w, a, z1 - lx(a) - 0.2], [x + w, a, z1 - lx(a) - 0.2], [x + w, a, z1 + dd - lx(a)], [x - w, a, z1 + dd - lx(a)]], [[x - w, b, z1 - lx(b) - 0.2], [x + w, b, z1 - lx(b) - 0.2], [x + w, b, z1 + dd - lx(b)], [x - w, b, z1 + dd - lx(b)]], { tint: k, skip: 'n', vary: 0, solid: dd > 0.1 ? 'wall' : false }); });
  for (const e of [-1, 1]) side(z1 - z0, (t, w, dd, a, b, m, k) => {
    const z = z0 + t, X = (y: number, o: number) => (e > 0 ? x1 - lx(y) + o : x0 + lx(y) - o), p = (y: number, o: number, zz: number): P3 => [X(y, o), y, zz], q = (y: number): P3[] => (e > 0 ? [p(y, -0.2, z - w), p(y, dd, z - w), p(y, dd, z + w), p(y, -0.2, z + w)] : [p(y, dd, z - w), p(y, -0.2, z - w), p(y, -0.2, z + w), p(y, dd, z + w)]);
    s.hexa(m, q(a), q(b), { tint: k, skip: e > 0 ? 'w' : 'e', vary: 0, solid: dd > 0.1 ? 'wall' : false });
  });
}

function upperStages(s: Shape) {
  const half = Z.stairWidth / 2, a = Z.s2, b = Z.s3;
  stage(s, -a.hx, a.hx, -a.hz, a.hz, Y1, Y2, a.lean, { half: half + 0.01, depth: a.hz + Z.upper.to });
  stage(s, -b.hx, b.hx, b.z0, b.z1, Y2, Y3, b.lean, { half: half + 0.01, depth: Z.last.to - b.z0 });
  // Mud kerbs, thick and worn, along the edges.
  const kerb = (x0: number, x1: number, z0: number, z1: number, y: number, h: number) => s.box('plaster', x0, x1, y, y + h, z0, z1, { tint: 1, solid: 'parapet' });
  const hx = a.hx - a.lean, hz = a.hz - a.lean, n = half + 0.01;
  kerb(-hx, -n, -hz, -hz + 0.5, Y2, 0.55); kerb(n, hx, -hz, -hz + 0.5, Y2, 0.55); kerb(-hx, hx, hz - 0.5, hz, Y2, 0.55); kerb(-hx, -hx + 0.5, -hz, hz, Y2, 0.55); kerb(hx - 0.5, hx, -hz, hz, Y2, 0.55);
  for (const e of [-1, 1]) kerb(e > 0 ? n : -n - 0.45, e > 0 ? n + 0.45 : -n, -hz, Z.upper.to, Y2, 0.55);
  const tx = b.hx - b.lean; kerb(-tx, -n, b.z0 + b.lean, b.z0 + b.lean + 0.4, Y3, 0.45); kerb(n, tx, b.z0 + b.lean, b.z0 + b.lean + 0.4, Y3, 0.45); kerb(-tx, tx, b.z1 - b.lean - 0.4, b.z1 - b.lean, Y3, 0.45); for (const e of [-1, 1]) kerb(e > 0 ? tx - 0.4 : -tx, e > 0 ? tx : -tx + 0.4, b.z0 + b.lean, b.z1 - b.lean, Y3, 0.45);
  // Two sockets with poles of the god's emblem at the head of the last stair.
  if (!s.lite) for (const e of [-1, 1]) emblem(s, e * 2.6, Y3, b.z0 + 1.1, 4.6);
}

/** Nanna's crescent on a pole, bound with copper. */
export function emblem(s: Shape, x: number, y: number, z: number, h: number, r = 0.42) {
  s.box('bakedbrick', x - 0.35, x + 0.35, y, y + 0.35, z - 0.35, z + 0.35, { tint: 0.9 });
  s.post('wood', x, z, y, y + h, 0.07, { solid: 'post', tint: 0.8 }); s.post('copper', x, z, y + h - 0.5, y + h - 0.35, 0.1, { solid: false });
  const n = 12, P = (k: number, w: number): P3 => { const a = Math.PI + (k / n) * Math.PI; return [x + Math.cos(a) * (r - w), y + h + r + Math.sin(a) * (r - w), z]; };
  for (let k = 0; k < n; k++) {
    const w0 = 0.16 * Math.sin((k / n) * Math.PI), w1 = 0.16 * Math.sin(((k + 1) / n) * Math.PI), a = P(k, -w0 / 2), b = P(k + 1, -w1 / 2), c = P(k + 1, w1 / 2 + 0.01), d = P(k, w0 / 2 + 0.01), o = 0.03, off = (p: P3, e: number): P3 => [p[0], p[1], p[2] + e], t: RGB = [1.1, 1.05, 1];
    s.quad('copper', off(a, o), off(b, o), off(c, o), off(d, o), t); s.quad('copper', off(b, -o), off(a, -o), off(d, -o), off(c, -o), t);
    s.quad('copper', off(a, -o), off(b, -o), off(b, o), off(a, o), t); s.quad('copper', off(d, o), off(c, o), off(c, -o), off(d, -o), t);
  }
}

function stairs(s: Shape) {
  const w = Z.stairWidth / 2, C = Z.central, S = Z.side, G = Z.gate, bottom = Y0 - 1, ch = 0.85, ct = 0.75, zi = -Z.s1.hz, zo = zi - Z.stairWidth;
  s.stairs('bakedbrick', 'z', C.from, C.to, Y0, Y1, -w, w, { steps: Z.steps, bottom, skip: '01end' });
  for (const e of [-1, 1]) {
    s.cheek('bakedbrick', 'z', C.from - 0.4, C.to, Y0 + ch, Y1 + ch, e > 0 ? w : -w - ct, e > 0 ? w + ct : -w, bottom, { tint: 0.98 });
    s.stairs('bakedbrick', 'x', e * S.from, e * S.to, Y0, Y1, zo, zi + 1.5, { steps: Z.steps, bottom, skip: '01end' });
    s.cheek('bakedbrick', 'x', e * (S.from + 0.4), e * S.to, Y0 + ch, Y1 + ch, zo - ct, zo, bottom, { tint: 0.96 });
    // End posts and the flat-topped towers in the angles between the flights.
    s.box('bakedbrick', e > 0 ? w - 0.05 : -w - ct - 0.15, e > 0 ? w + ct + 0.15 : -w + 0.05, bottom, Y0 + 1.5, C.from - 1.3, C.from - 0.3, { foot: Y0, solid: 'parapet' });
    s.box('bakedbrick', e > 0 ? S.from + 0.3 : -S.from - 1.3, e > 0 ? S.from + 1.3 : -S.from - 0.3, bottom, Y0 + 1.5, zo - ct - 0.15, zo + 0.05, { foot: Y0, solid: 'parapet' });
    const x0 = w + ct - 0.1, x1 = 11.4, z0 = zo - 7.4, z1 = zo - ct + 0.1, y1 = Y0 + 5.6, X = (a: number, b: number): [number, number] => (e > 0 ? [a, b] : [-b, -a]), [a0, a1] = X(x0, x1);
    s.hexa('bakedbrick', [[a0, bottom, z0], [a1, bottom, z0], [a1, bottom, z1], [a0, bottom, z1]], [[a0 + (e > 0 ? 0 : 0.5), y1, z0 + 0.5], [a1 - (e > 0 ? 0.5 : 0), y1, z0 + 0.5], [a1 - (e > 0 ? 0.5 : 0), y1, z1], [a0 + (e > 0 ? 0 : 0.5), y1, z1]], { tint: 1.02, top: 'roof', foot: Y0 });
    if (!s.lite) {
      for (const k of [0.25, 0.75]) { const x = a0 + (a1 - a0) * k; s.hexa('bakedbrick', [[x - 1.1, bottom, z0 - 0.35], [x + 1.1, bottom, z0 - 0.35], [x + 1.1, bottom, z0 + 0.1], [x - 1.1, bottom, z0 + 0.1]], [[x - 1.1, y1, z0 + 0.15], [x + 1.1, y1, z0 + 0.15], [x + 1.1, y1, z0 + 0.6], [x - 1.1, y1, z0 + 0.6]], { tint: 0.95, foot: Y0, skip: 's' }); }
      const [p0, p1] = X(x0 + 0.02, x1 - 0.55); s.box('bakedbrick', p0, p1, y1, y1 + 0.5, z0 + 0.55, z0 + 1, { solid: 'parapet', tint: 0.95 });
      for (let k = 0; k < 5; k++) s.tuft(a0 + s.dice() * (a1 - a0), y1, z0 + 1.2 + s.dice() * 5, 0.35);
    }
  }
  // Platform and gate tower: a doorway to each flight and one to the stage behind.
  s.box('bakedbrick', -G.hx, G.hx, bottom, Y1 - 0.3, G.z0, zi + 1.6, { solid: 'wall', tint: 0.98, foot: Y0 });
  const zm = (zo + zi) / 2, dw = 1.15, top = Y1 + 3.1;
  carve(s, { x0: -G.hx, x1: G.hx, z0: G.z0, z1: G.z1, bottom: Y1 - 0.4, base: Y1, roof: Y1 + 5, parapet: 0.7, parapetThick: 0.55, tint: [1.02, 0.98, 0.92], footing: 1.4,
    rooms: [{ x0: -3.2, x1: 3.2, z0: G.z0 + 1.25, z1: G.z1 - 1.25, ground: 'bakedbrick', wall: 'plaster_white', ceil: Y1 + 4.4 }],
    doors: [{ x0: -w, x1: w, z0: G.z0, z1: G.z0 + 1.25, top }, { x0: -w, x1: w, z0: G.z1 - 1.25, z1: G.z1, top }, { x0: -G.hx, x1: -3.2, z0: zm - dw, z1: zm + dw, top }, { x0: 3.2, x1: G.hx, z0: zm - dw, z1: zm + dw, top }] });
  if (!s.lite) {
    // Rabbeted jambs and corner turrets.
    for (const e of [-1, 1]) {
      for (const [a, b, d, t] of [[w + 0.05, w + 0.5, 0.18, top + 0.5], [w + 0.6, G.hx - 0.02, 0.34, Y1 + 5.4]] as const) { const [p, q] = e > 0 ? [a, b] : [-b, -a]; s.box('plaster', p, q, Y1 + 0.02, t, G.z0 - d, G.z0, { tint: [1.02, 0.98, 0.92], skip: 's', foot: Y1, solid: a > w + 0.5 ? 'wall' : false }); }
    }
    s.box('wood', -w - 0.45, w + 0.45, top, top + 0.24, G.z0 - 0.1, G.z0 + 0.05, { solid: false, tint: 0.7, skip: 's' });
    for (const x of [-G.hx + 0.6, G.hx - 0.6]) for (const z of [G.z0 + 0.6, G.z1 - 0.6]) s.box('plaster', x - 0.6, x + 0.6, Y1 + 5, Y1 + 6.1, z - 0.6, z + 0.6, { solid: 'parapet', tint: [1.03, 0.99, 0.93] });
  }
  s.stairs('bakedbrick', 'z', Z.upper.from, Z.upper.to, Y1, Y2, -w, w, { steps: Z.upper.steps, bottom: Y1 - 0.1, skip: 'end' });
  for (const e of [-1, 1]) { const z1 = -Z.s2.hz + 0.6, k = (z1 - Z.upper.from) / (Z.upper.to - Z.upper.from); s.cheek('plaster', 'z', Z.upper.from, z1, Y1 + 0.7, Y1 + 0.7 + k * Z.s2.h, e > 0 ? w : -w - 0.5, e > 0 ? w + 0.5 : -w, Y1 - 0.1, {}); }
  s.stairs('bakedbrick', 'z', Z.last.from, Z.last.to, Y2, Y3, -w, w, { steps: Z.last.steps, bottom: Y2 - 0.1, skip: 'end' });
}

function shrine(s: Shape) {
  const { hx, z0, z1, h } = Z.shrine;
  carve(s, { x0: -hx, x1: hx, z0, z1, bottom: Y3 - 0.1, base: Y3, roof: Y3 + h, parapet: 0.5, parapetThick: 0.4, tint: [1.06, 1.02, 0.95], footing: 0.6, buttress: { pitch: 2.3, w: 1, d: 0.22 },
    rooms: [{ x0: -hx + 1.1, x1: hx - 1.1, z0: z0 + 1.1, z1: z1 - 1.1, ceil: Y3 + 3.9, floor: Y3 + 0.05, ground: 'plaster' }], doors: [{ x0: -0.8, x1: 0.8, z0, z1: z0 + 1.1, top: Y3 + 2.6 }] });
  if (s.lite) return;
  s.box('bakedbrick', -1.5, 1.5, Y3, Y3 + 0.5, z1 - 2.6, z1 - 1.1, { tint: 1 }); s.box('cloth', -1.35, 1.35, Y3 + 0.5, Y3 + 3.4, z1 - 1.35, z1 - 1.3, { solid: false, tint: [0.75, 0.32, 0.24], vary: 0 });
}

/** The three ways up, foot to top, for tests and tools: local x, z and the level the feet stand at. */
export const ZIG_ROUTE: readonly P3[] = [[0, Y0, Z.central.from - 2.5], [0, Y1, Z.central.to + 1], [0, Y1, Z.upper.from - 0.6], [0, Y2, Z.upper.to + 0.7], [0, Y3, Z.last.to + 0.5], [0, Y3, -1.9]];
