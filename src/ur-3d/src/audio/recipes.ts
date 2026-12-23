/**
 * The vocabulary: every sound by name, and how to compute it (README.md lists them for
 * callers). A recipe is a pure function of a seeded generator and a sample rate.
 */
import type { Surface } from '../core/api';
import { rng, hash32, type Rng } from '../core/rng';
import * as D from './dsp';
import { babble, speak, voiceOf, type Melody, type VoiceKind } from './vocal';

export type Bus = 'ambience' | 'sfx' | 'voice' | 'music';
export interface Recipe {
  bus: Bus;
  /** Peak level in dBFS (one-shots) or RMS level (loops). */
  db: number;
  /** Different takes, so repeats do not sound stamped. */
  variants: number;
  /** Seconds that must pass before the same name may sound again. */
  gap: number;
  /** Full loudness within `near` metres; silent beyond `far`. */
  near: number;
  far: number;
  /** Who keeps a voice when the pool is full: higher wins. */
  prio: number;
  /** Random pitch spread, ± fraction. */
  jitter: number;
  loop?: boolean;
  /** Computed at this rate; dull sounds need less. */
  sr: number;
  /** Long to compute: made ahead in the worker, skipped if not ready. */
  heavy?: boolean;
  /** Ogg files in public/audio used as extra takes. */
  files?: string[];
  make: (r: Rng, sr: number, take: number) => D.Buf;
}

const R: Record<string, Recipe> = {};
const HI = 44100, LO = 22050;
type Opt = Partial<Omit<Recipe, 'make'>>;
function def(name: string, o: Opt, make: Recipe['make']) {
  R[name] = { bus: 'sfx', db: -8, variants: 3, gap: 0.05, near: 3, far: 45, prio: 5, jitter: 0.06, sr: HI, ...o, make };
}

// ───────────────────────────── feet ─────────────────────────────

/** [low thump Hz, thump level, scuff Hz, scuff Q, scuff level, scuff length s, grit level] */
const STEP: Record<Surface, [number, number, number, number, number, number, number]> = {
  dust:       [95, 0.8, 1100, 0.6, 0.35, 0.11, 0.25],
  mudbrick:   [120, 0.9, 1700, 0.8, 0.35, 0.07, 0.2],
  bakedbrick: [170, 0.8, 2900, 1.0, 0.45, 0.05, 0.12],
  plaster:    [130, 0.9, 1500, 0.8, 0.25, 0.06, 0.1],
  reed:       [140, 0.4, 3600, 0.9, 0.6, 0.13, 0.7],
  wood:       [190, 1.0, 1300, 1.4, 0.3, 0.05, 0],
  water:      [120, 0.3, 1300, 0.8, 0.9, 0.24, 0],
  mud:        [80, 0.8, 650, 1.6, 0.8, 0.16, 0],
  field:      [85, 0.8, 900, 0.6, 0.45, 0.12, 0.4],
  grass:      [85, 0.5, 3000, 0.6, 0.5, 0.14, 0.35],
  stone:      [190, 0.7, 3400, 1.1, 0.45, 0.045, 0.1],
  bitumen:    [110, 1.0, 900, 0.8, 0.25, 0.06, 0],
};
export const SURFACES = Object.keys(STEP) as Surface[];

function grit(o: D.Buf, r: Rng, sr: number, n: number, f: number, len: number, gain: number) {
  for (let i = 0; i < n; i++) D.add(o, D.burst(r, sr, 0.012, 'bp', f * r.range(0.6, 1.7), 2, 0.0005, 0.01), sr, r() * len, gain * r.range(0.3, 1));
}
function bubbles(o: D.Buf, r: Rng, sr: number, n: number, from: number, to: number, lo: number, hi: number, gain: number) {
  for (let i = 0; i < n; i++) { const f = r.range(lo, hi); D.partial(o, sr, r.range(from, to), f, f * r.range(1.3, 2), r.range(0.03, 0.09), gain * r.range(0.3, 1), 0.004); }
}
for (const s of SURFACES) {
  const [f, lv, sf, q, sl, len, gr] = STEP[s];
  def('footstep_' + s, { db: -15, variants: 6, gap: 0.09, near: 2.2, far: 26, prio: 3, jitter: 0.08, sr: s === 'mud' || s === 'bitumen' ? LO : HI }, (r, sr, take) => {
    const o = D.buf(sr, len * 1.6 + 0.12), side = take % 2 ? 1.06 : 0.95; // left and right foot differ
    // Heel, then ball of the foot.
    D.partial(o, sr, 0, f * 2.4 * side, f * 1.2 * side, 0.09, lv);
    D.partial(o, sr, 0.045 * r.range(0.8, 1.3), f * 1.4 * side, f * 0.9 * side, 0.06, lv * 0.45);
    D.add(o, D.burst(r, sr, len * 1.5, 'bp', sf * side, q, 0.004, len), sr, 0, sl * 4.5);
    D.add(o, D.burst(r, sr, len * 1.3, 'bp', sf * 1.2, q, len * 0.35, len * 0.7), sr, 0.04, sl * 2.4);
    if (gr) grit(o, r, sr, Math.round(gr * 16), sf * 1.7, len, gr);
    if (s === 'water') { bubbles(o, r, sr, 9, 0.02, 0.28, 350, 1100, 0.35); D.add(o, D.burst(r, sr, 0.25, 'hp', 2400, 0.7, 0.03, 0.2), sr, 0.02, 0.3); }
    if (s === 'mud') bubbles(o, r, sr, 4, 0.08, 0.2, 160, 420, 0.7);
    if (s === 'wood') D.modes(o, r, sr, 0, 240 * side, [1, 1.9, 2.8], 0.11, 0.5);
    return o;
  });
}

// ───────────────────────────── things ─────────────────────────────

/** Fired clay breaking: a crack, then shards that ring high and die quickly. */
function clay(r: Rng, sr: number, f: number, n: number, len: number, body: number): D.Buf {
  const o = D.buf(sr, len);
  D.add(o, D.burst(r, sr, 0.09, 'hp', 1500, 0.7, 0.0005, 0.06), sr, 0, 1);
  D.partial(o, sr, 0, body * 1.8, body, 0.09, 0.8);
  for (let i = 0; i < n; i++) {
    const at = 0.004 + Math.pow(r(), 2.2) * len * 0.75, g = 0.55 * Math.exp((-3 * at) / len) * r.range(0.4, 1);
    D.modes(o, r, sr, at, f * r.range(0.7, 1.9), [1, 1.53, 2.31, 3.17], r.range(0.03, 0.09), g);
    D.add(o, D.burst(r, sr, 0.02, 'hp', 3000, 0.7, 0.0003, 0.012), sr, at, g * 0.9);
  }
  return o;
}
def('pot_break', { db: -7, gap: 0.04, far: 60, variants: 4 }, (r, sr) => clay(r, sr, 2100, 16, 0.5, 260));
def('jar_smash', { db: -6, gap: 0.05, near: 4, far: 80, variants: 3, prio: 6 }, (r, sr) => {
  const o = clay(r, sr, 1250, 26, 0.95, 130); // a big jar: lower, longer, and the slosh of what was in it
  D.add(o, D.burst(r, sr, 0.5, 'bp', (t) => 1100 - 900 * t, 0.8, 0.05, 0.45), sr, 0.05, 0.5);
  return o;
});
def('thud', { db: -8, sr: LO }, (r, sr) => {
  const o = D.buf(sr, 0.3);
  D.partial(o, sr, 0, 150, 62, 0.22, 1, 0.002);
  return D.add(o, D.burst(r, sr, 0.1, 'lp', 480, 0.7, 0.001, 0.07), sr, 0, 0.6);
});
def('punch', { db: -7, gap: 0.07 }, (r, sr) => {
  const o = D.buf(sr, 0.22);
  D.partial(o, sr, 0, 210, 80, 0.13, 1);
  D.add(o, D.burst(r, sr, 0.05, 'bp', 1300, 0.8, 0.0005, 0.06), sr, 0, 3.5);
  return D.drive(o, 1.6);
});
def('whoosh', { db: -14, near: 2, far: 18, gap: 0.08, prio: 3 }, (r, sr) => {
  const x = D.noise(r, sr, 0.32);
  return D.shape(D.filt(x, sr, 'bp', (t) => 450 + 1500 * Math.sin((Math.PI * t) / 0.32), 1.3), sr, (t) => D.hump(t, 0.32, 0.13, 0.18));
});
def('cloth', { db: -18, near: 2, far: 14, prio: 2 }, (r, sr) => {
  const o = D.buf(sr, 0.34);
  for (let i = 0; i < 4; i++) D.add(o, D.shape(D.filt(D.noise(r, sr, 0.12), sr, 'bp', r.range(1500, 3800), 0.7), sr, (t) => D.hump(t, 0.12, 0.03, 0.08)), sr, i * 0.065, r.range(0.4, 1));
  return o;
});
def('grab', { db: -15, near: 2, far: 14, prio: 4 }, (r, sr) => {
  const o = D.buf(sr, 0.16);
  D.partial(o, sr, 0.015, 240, 150, 0.05, 0.6);
  return D.add(o, D.shape(D.filt(D.noise(r, sr, 0.13), sr, 'bp', 1900, 0.7), sr, (t) => D.hump(t, 0.13, 0.02, 0.1)), sr, 0, 0.9);
});
def('drop', { db: -12, near: 2.5, far: 24 }, (r, sr) => {
  const o = D.buf(sr, 0.32);
  for (const [at, g] of [[0, 1], [0.11, 0.35], [0.17, 0.15]] as const) {
    D.partial(o, sr, at, 260, 130, 0.07, g);
    D.modes(o, r, sr, at, 620, [1, 1.7, 2.6], 0.05, g * 0.35);
    D.add(o, D.burst(r, sr, 0.03, 'bp', 1600, 0.8, 0.0005, 0.02), sr, at, g * 0.5);
  }
  return o;
});
// Silver is weighed, not counted: cut pieces and rings dropping into a bronze pan.
def('coins', { db: -12, near: 2.5, far: 20, gap: 0.15 }, (r, sr) => {
  const o = D.buf(sr, 0.75);
  let at = 0;
  for (let i = 0; i < 6; i++) { D.modes(o, r, sr, at, r.range(2600, 4300), [1, 1.48, 2.09, 2.71], r.range(0.08, 0.2), r.range(0.4, 0.9)); at += r.range(0.035, 0.11); }
  D.modes(o, r, sr, 0.01, 1150, [1, 2.76, 5.4], 0.6, 0.35); // the pan
  return o;
});
def('splash', { db: -10, far: 50 }, (r, sr) => splash(r, sr, 0.7, 1));
def('splash_big', { db: -6, near: 5, far: 90, prio: 6, gap: 0.2 }, (r, sr) => splash(r, sr, 1.5, 2.2));
function splash(r: Rng, sr: number, len: number, size: number): D.Buf {
  const o = D.buf(sr, len);
  D.partial(o, sr, 0, 190 / size + 60, 60, 0.12 * size, 0.7);
  D.add(o, D.burst(r, sr, len, 'bp', (t) => 700 + 1900 * Math.exp((-4 * t) / len), 0.6, 0.015, len * 0.75), sr, 0, 1.6);
  D.add(o, D.burst(r, sr, len * 0.9, 'hp', 3000, 0.7, 0.09 * size, len * 0.6), sr, 0.02, 0.35);
  bubbles(o, r, sr, Math.round(14 * size), 0.05, len * 0.85, 280 / Math.sqrt(size), 1300, 0.22);
  return o;
}
def('swim_stroke', { db: -14, far: 22, gap: 0.2, prio: 3 }, (r, sr) => {
  const o = D.buf(sr, 0.75);
  D.add(o, D.shape(D.filt(D.noise(r, sr, 0.7), sr, 'bp', (t) => 500 + 900 * Math.sin(4.4 * t), 0.7), sr, (t) => D.hump(t, 0.7, 0.18, 0.45)), sr, 0, 1);
  bubbles(o, r, sr, 9, 0.15, 0.65, 260, 800, 0.16);
  return o;
});
function pole(r: Rng, sr: number): D.Buf {
  const o = D.buf(sr, 0.95);
  D.modes(o, r, sr, 0, 310, [1, 2.3, 3.9], 0.07, 0.6); // the pole knocks the gunwale
  D.add(o, D.shape(D.filt(D.noise(r, sr, 0.8), sr, 'bp', (t) => 900 - 500 * t, 0.7), sr, (t) => D.hump(t, 0.8, 0.12, 0.6)), sr, 0.08, 0.7);
  bubbles(o, r, sr, 8, 0.15, 0.85, 250, 700, 0.14);
  return o;
}
def('pole', { db: -13, far: 32, gap: 0.3 }, pole);
def('oar', { db: -13, far: 32, gap: 0.3 }, pole);

// ───────────────────────────── wood, doors, climbing ─────────────────────────────

/** Stick–slip creak: a wavering rasp through wooden resonances. */
function creak(r: Rng, sr: number, len: number, f: number): D.Buf {
  const src = D.buf(sr, len);
  let ph = 0; const wob = r.range(3, 6);
  for (let i = 0; i < src.length; i++) { const t = i / sr; ph += (f * (1 + 0.35 * Math.sin(wob * t) + 0.25 * (r() - 0.5))) / sr; if (ph >= 1) { ph -= 1; src[i] = r.range(0.6, 1); } }
  const o = D.buf(sr, len);
  for (const [k, q, g] of [[430, 9, 1], [980, 11, 0.8], [1750, 12, 0.45]] as const) D.add(o, D.filt(src.slice(), sr, 'bp', k * r.range(0.92, 1.08), q), sr, 0, g);
  return D.shape(o, sr, (t) => D.hump(t, len, len * 0.25, len * 0.4));
}
def('wood_creak', { db: -15, far: 22, gap: 0.2, prio: 3 }, (r, sr) => creak(r, sr, 0.6, 55));
def('door', { db: -9, far: 32, gap: 0.2 }, (r, sr) => {
  const o = D.buf(sr, 0.95), c = creak(r, sr, 0.5, 70);
  D.add(o, D.gainBy(c, 0.5 / Math.max(D.peak(c), 1e-6)), sr, 0);
  D.partial(o, sr, 0.52, 170, 85, 0.2, 1);
  D.modes(o, r, sr, 0.52, 260, [1, 1.8, 2.9], 0.12, 0.5);
  D.add(o, D.burst(r, sr, 0.05, 'bp', 1200, 0.8, 0.0005, 0.03), sr, 0.52, 0.5);
  return o;
});
def('ladder', { db: -14, far: 18, gap: 0.12, prio: 3, variants: 4 }, (r, sr) => {
  const o = D.buf(sr, 0.22);
  D.modes(o, r, sr, 0, r.range(290, 380), [1, 2.4, 3.6], 0.1, 0.8);
  const c = creak(r, sr, 0.16, 80);
  return D.add(o, D.gainBy(c, 0.2 / Math.max(D.peak(c), 1e-6)), sr, 0.03);
});
def('climb', { db: -15, near: 2, far: 16, gap: 0.12, prio: 3, variants: 4 }, (r, sr) => {
  const o = D.buf(sr, 0.3); // fingers and toes on mudbrick, and crumbs falling
  D.add(o, D.shape(D.filt(D.noise(r, sr, 0.2), sr, 'bp', r.range(1100, 1700), 0.8), sr, (t) => D.hump(t, 0.2, 0.04, 0.12)), sr, 0, 1);
  D.partial(o, sr, 0.01, 180, 110, 0.05, 0.4); grit(o, r, sr, 10, 3200, 0.26, 0.4);
  return o;
});
def('land', { db: -9, near: 2.5, far: 28, gap: 0.12 }, (r, sr) => {
  const o = D.buf(sr, 0.34);
  D.partial(o, sr, 0, 170, 65, 0.16, 1); D.partial(o, sr, 0.03, 140, 60, 0.12, 0.6);
  D.add(o, D.burst(r, sr, 0.25, 'bp', 900, 0.6, 0.004, 0.2), sr, 0, 0.9); grit(o, r, sr, 8, 2400, 0.28, 0.2);
  return o;
});
def('jump', { db: -15, near: 2, far: 14, gap: 0.12, prio: 3 }, (r, sr) => {
  const o = D.buf(sr, 0.3); // a push off the ground and the clothes going with it
  D.partial(o, sr, 0, 190, 110, 0.07, 0.7); D.add(o, D.burst(r, sr, 0.12, 'bp', 1300, 0.7, 0.004, 0.09), sr, 0, 1);
  return D.add(o, D.shape(D.filt(D.noise(r, sr, 0.24), sr, 'bp', 2300, 0.7), sr, (t) => D.hump(t, 0.24, 0.08, 0.14)), sr, 0.04, 0.4);
});
def('crash', { db: -7, near: 4, far: 70, gap: 0.15, prio: 6 }, (r, sr) => {
  const o = D.buf(sr, 1.1); // a stall going over: poles, matting, small wares
  D.partial(o, sr, 0, 190, 75, 0.2, 1);
  for (let i = 0; i < 9; i++) { const at = 0.8 * Math.pow(r(), 1.6), g = 0.9 * Math.exp(-2.2 * at); D.modes(o, r, sr, at, r.range(260, 620), [1, 1.9, 2.8], 0.1, g); D.add(o, D.burst(r, sr, 0.04, 'bp', r.range(1000, 2600), 0.8, 0.0005, 0.03), sr, at, g); }
  return D.add(o, D.burst(r, sr, 0.9, 'bp', 2200, 0.5, 0.02, 0.7), sr, 0, 0.35);
});
def('roll', { db: -12, near: 2.5, far: 22, gap: 0.2 }, (r, sr) => {
  const o = D.buf(sr, 0.6);
  for (let i = 0; i < 4; i++) { D.partial(o, sr, i * 0.12, 130, 75, 0.09, 0.9 - i * 0.18); D.add(o, D.shape(D.filt(D.noise(r, sr, 0.15), sr, 'bp', 1000, 0.6), sr, (t) => D.hump(t, 0.15, 0.04, 0.1)), sr, i * 0.12, 0.8 - i * 0.14); }
  return o;
});
def('slide', { db: -13, near: 2.5, far: 24, gap: 0.3 }, (r, sr) => {
  const o = D.shape(D.filt(D.noise(r, sr, 0.8), sr, 'bp', (t) => 1500 - 950 * t, 0.6), sr, (t) => D.hump(t, 0.8, 0.04, 0.6));
  grit(o, r, sr, 26, 2700, 0.65, 0.3);
  return o;
});
def('eat', { db: -17, near: 1.5, far: 8, gap: 0.3, prio: 2 }, (r, sr) => {
  const o = D.buf(sr, 0.75);
  for (let i = 0; i < 3; i++) { grit(o, r, sr, 9, 1900, 0.09, 0); for (let j = 0; j < 12; j++) D.add(o, D.burst(r, sr, 0.02, 'bp', r.range(900, 2600), 1.5, 0.001, 0.015), sr, i * 0.24 + r() * 0.1, r.range(0.3, 1)); }
  return o;
});
def('drink', { db: -17, near: 1.5, far: 8, gap: 0.4, prio: 2, sr: LO }, (r, sr) => {
  const o = D.buf(sr, 0.95);
  for (let i = 0; i < 3; i++) { D.partial(o, sr, i * 0.3, 210, 480, 0.13, 0.9, 0.02); D.partial(o, sr, i * 0.3 + 0.07, 330, 240, 0.07, 0.4, 0.01); D.add(o, D.burst(r, sr, 0.08, 'bp', 900, 1, 0.02, 0.06), sr, i * 0.3, 0.25); }
  return o;
});

// ───────────────────────────── signals ─────────────────────────────

def('whistle', { db: -9, near: 6, far: 110, variants: 2, gap: 0.4, prio: 7 }, (r, sr) => {
  const o = D.buf(sr, 0.8), air = D.filt(D.noise(r, sr, 0.8), sr, 'bp', 2400, 3);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr, second = t > 0.27;
    const f = second ? 1750 + 950 * D.smooth(0.27, 0.6, t) - 350 * D.smooth(0.62, 0.76, t) : 1900 + 500 * D.smooth(0, 0.18, t);
    ph += (D.TAU * f) / sr;
    const e = second ? D.hump(t - 0.29, 0.48, 0.03, 0.16) : D.hump(t, 0.24, 0.025, 0.07);
    o[i] = e * (Math.sin(ph) + 0.12 * Math.sin(2 * ph) + 0.5 * air[i]!);
  }
  return o;
});
// Alarm from the wall: a ram's or ox horn, two rising blasts.
def('horn', { db: -7, near: 30, far: 700, variants: 1, gap: 3, prio: 9, jitter: 0.01, sr: LO }, (r, sr) => {
  const o = D.buf(sr, 3.2);
  let ph = 0, fl = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr, b = t > 1.25, u = b ? t - 1.25 : t, len = b ? 1.8 : 1.05;
    fl = fl * 0.995 + (r() - 0.5) * 0.01;
    const f = (b ? 220 : 147) * (0.93 + 0.07 * D.smooth(0, 0.12, u)) * (1 + 0.006 * Math.sin(33 * t) + fl * 0.08);
    ph += (D.TAU * f) / sr;
    const e = D.hump(u, len, 0.09, 0.3), br = 0.75 + e * 1.2; // louder is brassier
    o[i] = e * Math.tanh(br * (Math.sin(ph) + 0.6 * Math.sin(2 * ph + 0.4) + 0.35 * Math.sin(3 * ph) + 0.2 * Math.sin(5 * ph)));
  }
  return D.filt(o, sr, 'lp', 2200);
});
/** Plucked notes on the lyre at given times, for interface cues in the game's own instrument. */
function lyre(r: Rng, sr: number, len: number, notes: [number, number, number][], sustain = 0.996): D.Buf {
  const o = D.buf(sr, len);
  for (const [at, f, g] of notes) { const p = D.pluck(r, sr, f, Math.min(len - at, 2.2), 0.45, sustain); D.add(o, D.gainBy(p, g / Math.max(D.peak(p), 1e-6)), sr, at); }
  return o;
}
const ui: Opt = { bus: 'sfx', variants: 1, near: 1000, far: 2000, prio: 8, jitter: 0 };
def('ui_tick', { ...ui, db: -20, gap: 0.03 }, (r, sr) => { const o = D.buf(sr, 0.05); D.modes(o, r, sr, 0, 1500, [1, 2.2], 0.03, 1); return o; });
def('ui_open', { ...ui, db: -17 }, (r, sr) => { const o = D.buf(sr, 0.22); D.modes(o, r, sr, 0, 620, [1, 2.3], 0.05, 0.7); D.modes(o, r, sr, 0.07, 930, [1, 2.3], 0.07, 0.8); return o; });
def('ui_close', { ...ui, db: -17 }, (r, sr) => { const o = D.buf(sr, 0.22); D.modes(o, r, sr, 0, 930, [1, 2.3], 0.05, 0.7); D.modes(o, r, sr, 0.07, 620, [1, 2.3], 0.07, 0.8); return o; });
def('discover', { ...ui, db: -14, gap: 0.6 }, (r, sr) => lyre(r, sr, 2, [[0, 440, 0.7], [0.16, 660, 0.8]], 0.998));
def('job_start', { ...ui, db: -11, gap: 0.6 }, (r, sr) => { const o = lyre(r, sr, 1.6, [[0, 220, 0.8], [0.14, 330, 0.8], [0.28, 440, 0.9]]); return D.add(o, frameDrum(r, sr, 'dum'), sr, 0.28, 0.6); });
def('job_done', { ...ui, db: -9, gap: 1 }, (r, sr) => {
  const o = lyre(r, sr, 3, [[0, 220, 0.8], [0.12, 330, 0.7], [0.24, 440, 0.8], [0.36, 495, 0.8], [0.6, 660, 1], [0.6, 330, 0.7], [0.62, 220, 0.8]], 0.998);
  for (const [t, k] of [[0, 'dum'], [0.24, 'tek'], [0.36, 'tek'], [0.6, 'dum']] as const) D.add(o, frameDrum(r, sr, k), sr, t, 0.6);
  return o;
});
def('job_fail', { ...ui, db: -11, gap: 1 }, (r, sr) => { const o = lyre(r, sr, 2.4, [[0, 330, 0.8], [0.22, 293.3, 0.8], [0.44, 220, 0.8], [0.8, 165, 1]], 0.997); return D.add(o, frameDrum(r, sr, 'dum'), sr, 0.8, 0.9); });
def('heat_up', { ...ui, db: -9, gap: 0.8 }, (r, sr) => { const o = D.buf(sr, 0.9); D.add(o, frameDrum(r, sr, 'dum'), sr, 0, 1); D.add(o, frameDrum(r, sr, 'dum'), sr, 0.16, 1); D.add(o, frameDrum(r, sr, 'slap'), sr, 0.32, 0.8); return o; });
def('arrest', { ...ui, db: -7, gap: 1.5, sr: LO }, (r, sr) => { const o = D.buf(sr, 2.4); D.add(o, kettledrum(r, sr), sr, 0, 1); D.add(o, kettledrum(r, sr), sr, 0.42, 0.8); D.add(o, D.gainBy(lyre(r, sr, 1.8, [[0, 110, 1], [0.02, 146.7, 0.7], [0.04, 116.5, 0.6]]), 0.7), sr, 0.42); return o; });

// ───────────────────────────── instruments ─────────────────────────────

function frameDrum(r: Rng, sr: number, k: 'dum' | 'tek' | 'slap'): D.Buf {
  const o = D.buf(sr, k === 'dum' ? 0.55 : 0.22);
  if (k === 'dum') { D.partial(o, sr, 0, 125, 82, 0.5, 1, 0.002); D.partial(o, sr, 0, 190, 131, 0.28, 0.4, 0.002); D.add(o, D.burst(r, sr, 0.07, 'bp', 800, 0.8, 0.001, 0.055), sr, 0, 1.8); }
  else { const f = k === 'tek' ? 390 : 260; D.modes(o, r, sr, 0, f, [1, 1.59, 2.14, 2.65], 0.13, 0.7); D.add(o, D.burst(r, sr, 0.08, 'bp', k === 'tek' ? 3200 : 1500, 0.7, 0.0006, k === 'tek' ? 0.05 : 0.07), sr, 0, 1.1); }
  return o;
}
/** The lilissu: a bronze kettledrum with a bull's hide, beaten slowly in the temple rite. */
function kettledrum(r: Rng, sr: number): D.Buf {
  const o = D.buf(sr, 1.9);
  [[1, 1, 1.8], [1.5, 0.55, 1.4], [1.99, 0.4, 1.1], [2.44, 0.25, 0.8]].forEach(([k, g, d]) => D.partial(o, sr, 0, 68 * k! * 1.12, 68 * k!, d!, g!, 0.004));
  return D.add(o, D.burst(r, sr, 0.12, 'lp', 520, 0.7, 0.002, 0.09), sr, 0, 0.8);
}
const inst: Opt = { bus: 'music', gap: 0, near: 1000, far: 2000, prio: 8, jitter: 0.004 };
def('drum_dum', { ...inst, db: -8, variants: 3 }, (r, sr) => frameDrum(r, sr, 'dum'));
def('drum_tek', { ...inst, db: -12, variants: 4 }, (r, sr) => frameDrum(r, sr, 'tek'));
def('drum_slap', { ...inst, db: -11, variants: 3 }, (r, sr) => frameDrum(r, sr, 'slap'));
def('drum', { db: -8, near: 5, far: 90, gap: 0.05, prio: 6, variants: 3 }, (r, sr) => frameDrum(r, sr, 'dum'));
def('lilissu', { db: -8, near: 65, far: 1300, gap: 0.3, prio: 6, sr: LO, jitter: 0.01 }, kettledrum);
/** Lyre strings at three base pitches; music.ts retunes the nearest. */
for (const [n, f] of [['lyre_low', 110], ['lyre_mid', 220], ['lyre_high', 440]] as const)
  def(n, { ...inst, db: -12, variants: 2, jitter: 0.001 }, (r, sr) => D.filt(D.pluck(r, sr, f, 2.6, 0.42, f < 200 ? 0.997 : 0.9985), sr, 'lp', 5200));
/** A double-reed pipe at 330 Hz: a narrow pulse through a nasal resonance, with a player's breath. */
def('pipe', { ...inst, db: -15, variants: 2, jitter: 0.002 }, (r, sr) => {
  const len = 2.6, o = D.buf(sr, len), air = D.filt(D.noise(r, sr, len), sr, 'bp', 1500, 0.8);
  let ph = 0, dr = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr; dr = dr * 0.999 + (r() - 0.5) * 0.002;
    ph += (330 * (0.985 + 0.015 * D.smooth(0, 0.08, t)) * (1 + 0.006 * D.smooth(0.3, 0.9, t) * Math.sin(D.TAU * 5 * t) + dr * 0.1)) / sr; if (ph >= 1) ph -= 1;
    const e = D.hump(t, len, 0.05, 0.4);
    o[i] = e * (Math.exp(-(((ph - 0.5) / 0.09) ** 2)) - 0.16 + air[i]! * 0.05);
  }
  const body = D.filt(o.slice(), sr, 'bp', 1050, 2.2), hi = D.filt(o.slice(), sr, 'bp', 2300, 3);
  return D.add(D.add(D.gainBy(D.filt(o, sr, 'lp', 900), 0.35), body, sr, 0, 1), hi, sr, 0, 0.5);
});

// ───────────────────────────── animals ─────────────────────────────

/** An animal throat: a buzzing pulse at a moving pitch through formants. */
function throat(r: Rng, sr: number, len: number, f0: (t: number) => number, env: (t: number) => number, forms: [number, number, number][], rough: number): D.Buf {
  const src = D.buf(sr, len); let ph = 0, jit = 0;
  for (let i = 0; i < src.length; i++) {
    const t = i / sr; if ((i & 63) === 0) jit = r() - 0.5;
    ph += (f0(t) * (1 + rough * jit * 0.5)) / sr; if (ph >= 1) ph -= 1;
    src[i] = env(t) * ((ph < 0.35 ? Math.sin((Math.PI * ph) / 0.35) : 0) - 0.22 + (r() - 0.5) * rough);
  }
  const o = D.buf(sr, len);
  for (const [f, q, g] of forms) D.add(o, D.filt(src.slice(), sr, 'bp', f, q), sr, 0, g);
  return o;
}
def('donkey_bray', { db: -8, near: 6, far: 160, variants: 3, gap: 0.8, prio: 5, sr: LO, files: ['donkey_bray.ogg'] }, (r, sr) => {
  const n = 4, unit = r.range(0.62, 0.72), len = n * unit + 0.4;
  // "Hee" (drawn in, high, rasping) and "haw" (let out, low, loud), slowing.
  return throat(r, sr, len, (t) => { const u = (t % unit) / unit; return u < 0.42 ? 430 + 200 * u : 235 - 60 * u; },
    (t) => { const i = Math.floor(t / unit), u = t - i * unit; if (i >= n) return 0; return (u < unit * 0.42 ? 0.45 * D.hump(u, unit * 0.4, 0.05, 0.08) : D.hump(u - unit * 0.42, unit * 0.56, 0.04, 0.16)) * (1 - i * 0.13); },
    [[620, 3, 1], [1250, 4, 0.9], [2300, 5, 0.45]], 0.42);
});
const bleat = (f: number, trem: number, forms: [number, number, number][]): Recipe['make'] => (r, sr) => {
  const len = r.range(0.6, 0.95), p = f * r.range(0.92, 1.1);
  return throat(r, sr, len, (t) => p * (1.08 - 0.2 * (t / len)) * (1 + 0.05 * Math.sin(D.TAU * trem * t)), (t) => D.hump(t, len, 0.05, 0.22) * (0.62 + 0.38 * Math.sin(D.TAU * trem * t)), forms, 0.15);
};
def('sheep', { db: -11, near: 4, far: 80, variants: 4, gap: 0.25, sr: LO, files: ['sheep_baa.ogg'] }, bleat(165, 8, [[620, 4, 1], [1500, 5, 0.8], [2500, 6, 0.35]]));
def('goat', { db: -11, near: 4, far: 80, variants: 4, gap: 0.25, sr: LO }, bleat(270, 11, [[800, 4, 1], [1900, 5, 0.9], [3000, 6, 0.4]]));
def('dog_bark', { db: -9, near: 5, far: 140, variants: 4, gap: 0.18, prio: 5, sr: LO }, (r, sr) => {
  const o = D.buf(sr, 0.6), n = r.int(1, 2), base = r.range(280, 420);
  for (let i = 0; i < n; i++) {
    const d = throat(r, sr, 0.2, (t) => base * (0.8 + 0.7 * Math.sin((Math.PI * Math.min(t, 0.17)) / 0.17)), (t) => D.hump(t, 0.2, 0.015, 0.13), [[700, 2.5, 1], [1300, 3, 0.8], [2400, 4, 0.35]], 0.5);
    D.add(o, d, sr, i * 0.27, 1 - 0.15 * i);
  }
  return o;
});
def('goose', { db: -11, near: 4, far: 90, variants: 3, gap: 0.2, sr: LO }, (r, sr) => {
  const o = D.buf(sr, 0.75);
  for (let i = 0; i < 2; i++) D.add(o, throat(r, sr, 0.26, (t) => (t < 0.09 ? 390 : 560) * r.range(0.99, 1.01), (t) => D.hump(t, 0.26, 0.02, 0.1), [[1100, 5, 1], [2100, 5, 0.8], [3300, 6, 0.4]], 0.3), sr, i * 0.36, 1 - i * 0.2);
  return o;
});
def('ox', { db: -11, near: 5, far: 130, variants: 2, gap: 0.6, sr: LO }, (r, sr) => throat(r, sr, 1.5, (t) => 98 + 34 * Math.sin((Math.PI * t) / 1.5), (t) => D.hump(t, 1.5, 0.25, 0.5), [[320, 3, 1], [720, 4, 0.5], [1500, 5, 0.12]], 0.15));
def('jackal', { db: -14, near: 30, far: 600, variants: 3, gap: 1, sr: LO, prio: 2 }, (r, sr) => {
  const o = D.buf(sr, 3);
  for (let k = 0; k < 3; k++) { const f = r.range(520, 760), len = r.range(1.1, 1.9); D.add(o, throat(r, sr, len, (t) => f * (0.8 + 0.42 * D.smooth(0, 0.35, t) - 0.25 * D.smooth(len - 0.5, len, t)) * (1 + 0.03 * Math.sin(D.TAU * 6 * t)), (t) => D.hump(t, len, 0.12, 0.5), [[900, 2, 1], [1700, 3, 0.35]], 0.06), sr, k * r.range(0.3, 0.5), r.range(0.5, 1)); }
  return o;
});
def('wings', { db: -12, near: 4, far: 50, gap: 0.3, variants: 3 }, (r, sr) => {
  const o = D.buf(sr, 1.5);
  for (let b = 0; b < 5; b++) { let at = r() * 0.15; const rate = r.range(0.062, 0.09); for (let i = 0; at < 1.35; i++, at += rate * (1 + i * 0.012)) D.add(o, D.burst(r, sr, 0.05, 'bp', r.range(700, 1900), 0.7, 0.008, 0.04), sr, at, Math.exp(-1.7 * at) * r.range(0.6, 1)); }
  return o;
});
def('sparrow', { bus: 'ambience', db: -15, near: 6, far: 70, variants: 6, gap: 0.05, prio: 1, jitter: 0.12 }, (r, sr) => {
  const o = D.buf(sr, 0.7); let at = 0; const n = r.int(2, 4);
  for (let i = 0; i < n; i++) { const f = r.range(3100, 4600), d = r.range(0.05, 0.08); chirp(o, sr, at, d, (u) => f * (1.15 - 0.35 * Math.abs(u - 0.4)), 0.8); at += d + r.range(0.05, 0.11); }
  return o;
});
function chirp(o: D.Buf, sr: number, at: number, len: number, f: (u: number) => number, g: number) {
  const s = Math.round(at * sr), n = Math.min(Math.round(len * sr), o.length - s); let ph = 0;
  for (let i = 0; i < n; i++) { const u = i / n; ph += (D.TAU * f(u)) / sr; o[s + i]! += g * D.hump(u, 1, 0.2, 0.45) * (Math.sin(ph) + 0.18 * Math.sin(2 * ph)); }
}
def('dove', { bus: 'ambience', db: -16, near: 7, far: 80, variants: 3, gap: 0.3, prio: 1, sr: LO, jitter: 0.05 }, (r, sr) => {
  const o = D.buf(sr, 1.8), f = r.range(480, 560); // "coo-COO-coo"
  chirp(o, sr, 0, 0.26, () => f, 0.5); chirp(o, sr, 0.36, 0.55, (u) => f * (1.02 + 0.14 * Math.sin(Math.PI * u)), 1); chirp(o, sr, 1.1, 0.4, (u) => f * (1 - 0.06 * u), 0.6);
  return D.add(o, D.filt(D.shape(D.noise(r, sr, 1.5), sr, (t) => D.hump(t, 1.5, 0.3, 0.5)), sr, 'bp', 520, 4), sr, 0, 0.05);
});
def('partridge', { bus: 'ambience', db: -16, near: 10, far: 120, variants: 2, gap: 0.5, prio: 1, sr: LO }, (r, sr) => {
  const o = D.buf(sr, 2);
  for (let i = 0; i < 6; i++) D.add(o, throat(r, sr, 0.15, (t) => 700 + 900 * t, (t) => D.hump(t, 0.15, 0.02, 0.07), [[1700, 4, 1], [2600, 4, 0.7]], 0.5), sr, i * 0.3, 0.5 + 0.1 * i);
  return o;
});
def('frog', { bus: 'ambience', db: -16, near: 5, far: 70, variants: 5, gap: 0.05, prio: 1, sr: LO, jitter: 0.12 }, (r, sr) => {
  const len = r.range(0.35, 0.9), rate = r.range(26, 44), f = r.range(900, 1500), o = D.buf(sr, len);
  for (let at = 0; at < len - 0.05; at += 1 / rate) D.partial(o, sr, at, f * 1.1, f, 0.03, D.hump(at + 0.01, len, len * 0.3, 0.1), 0.002);
  return D.add(o, o.slice(), sr, 0.007, 0.4);
});

// ───────────────────────────── work ─────────────────────────────

const work: Opt = { bus: 'ambience', prio: 2, near: 5, far: 75, gap: 0.05 };
def('hammer_metal', { ...work, db: -12, far: 100, variants: 4 }, (r, sr) => { const o = D.buf(sr, 0.6); D.modes(o, r, sr, 0, 1750, [1, 1.51, 2.27, 3.4], 0.42, 0.8); D.partial(o, sr, 0, 320, 210, 0.05, 0.7); D.add(o, D.burst(r, sr, 0.02, 'hp', 2500, 0.7, 0.0003, 0.012), sr, 0, 0.7); return o; });
def('mallet', { ...work, db: -13, variants: 4 }, (r, sr) => { const o = D.buf(sr, 0.25); D.modes(o, r, sr, 0, 430, [1, 2.1, 3.3], 0.1, 0.9); D.add(o, D.burst(r, sr, 0.03, 'bp', 1800, 0.8, 0.0005, 0.02), sr, 0, 0.6); return o; });
def('pick', { ...work, db: -13, variants: 4, far: 110 }, (r, sr) => { const o = D.buf(sr, 0.7); D.partial(o, sr, 0, 220, 110, 0.08, 0.9); D.add(o, D.burst(r, sr, 0.06, 'bp', 2300, 0.9, 0.0005, 0.045), sr, 0, 3.5); grit(o, r, sr, 26, 1500, 0.6, 1.2); return o; });
def('quern', { ...work, db: -18, near: 3, far: 35, variants: 3, gap: 0.3 }, (r, sr) => {
  const o = D.buf(sr, 1.3); // a saddle quern: a push and a pull
  for (const [at, len, f] of [[0, 0.62, 1300], [0.68, 0.5, 950]] as const) { D.add(o, D.shape(D.filt(D.noise(r, sr, len), sr, 'bp', (t) => f * (1 + 0.4 * t), 0.7), sr, (t) => D.hump(t, len, 0.18, 0.25) * (0.7 + 0.3 * Math.sin(t * 190))), sr, at, 1); }
  return o;
});
def('loom', { ...work, db: -17, near: 3, far: 30, variants: 3, gap: 0.3 }, (r, sr) => { const o = D.buf(sr, 0.9); D.modes(o, r, sr, 0, 340, [1, 2.2], 0.07, 0.7); D.modes(o, r, sr, 0.33, 280, [1, 2.4], 0.08, 0.9); D.add(o, D.shape(D.filt(D.noise(r, sr, 0.25), sr, 'bp', 2500, 0.8), sr, (t) => D.hump(t, 0.25, 0.08, 0.12)), sr, 0.06, 0.3); return o; });
def('shaduf', { ...work, db: -16, near: 6, far: 80, variants: 2, gap: 1 }, (r, sr) => { const o = D.buf(sr, 2.3); D.add(o, creak(r, sr, 1.2, 38), sr, 0, 1.5); const s = splash(r, sr, 0.7, 1); D.add(o, D.gainBy(s, 0.12 / Math.max(D.peak(s), 1e-6)), sr, 1.35); return o; });

// ───────────────────────────── voices ─────────────────────────────

/** Several people at once, not quite together. */
function chorus(r: Rng, sr: number, text: string, kinds: VoiceKind[], spread: number, mel?: Melody): D.Buf {
  const parts = kinds.map((k) => speak(r, sr, text, k, false, mel && { ...mel, notes: mel.notes.map((n) => n * r.range(0.99, 1.01) * (k.tract > 1.2 ? 2 : 1)) }));
  const o = new Float32Array(Math.max(...parts.map((p) => p.length)) + Math.ceil(spread * sr));
  for (const p of parts) D.add(o, p, sr, r() * spread, 1 / Math.max(D.peak(p), 1e-6) / kinds.length);
  return o;
}
const cry = (text: string, sex: 'm' | 'f', notes?: number[], durs?: number[]): Recipe['make'] => (r, sr) => {
  const k = voiceOf(sex, 'adult', r());
  return speak(r, sr, text, { ...k, f0: k.f0 * 1.7 }, true, notes && { notes: notes.map((n) => n * k.f0 * 1.45), durs: durs!, vibrato: 0.01 });
};
const call: Opt = { bus: 'voice', db: -9, near: 5, far: 75, variants: 3, gap: 0.7, prio: 4, sr: LO, jitter: 0.03 };
// Half-sung street cries. The words are composed, not attested (city bible §7).
def('cry_fish', { ...call }, cry('nuunuu, nuunuu bal-Tuu-tum', 'm', [1, 1.33, 1, 1.33, 1.12, 1.33, 1], [0.24, 0.42, 0.2, 0.3, 0.14, 0.3, 0.5]));
def('cry_dates', { ...call }, cry('su-lup-puu Taa-buu-tum', 'f', [1, 1.19, 1.5, 1.33, 1.19, 1], [0.12, 0.14, 0.45, 0.24, 0.26, 0.5]));
def('cry_bread', { ...call }, cry('a-ka-lum em-mum', 'f', [1, 1.12, 1.33, 1.5, 1.12], [0.12, 0.14, 0.34, 0.24, 0.5]));
def('cry_beer', { ...call }, cry('Si-ka-rum Taa-bum', 'f', [1.33, 1.19, 1.12, 1.33, 1], [0.14, 0.14, 0.3, 0.36, 0.45]));
def('cry_thief', { ...call, db: -7, far: 90, prio: 7, gap: 0.5 }, cry('Sar-raa-qum, Sab-taa-Su', 'm'));
def('cry_halt', { ...call, db: -7, far: 80, prio: 7, gap: 0.5 }, cry('i-ziz, man-num at-ta', 'm'));
def('cry_fire', { ...call, db: -7, far: 90, prio: 7, gap: 0.5 }, cry('i-Saa-tum, i-Saa-tum', 'm'));
def('grunt', { bus: 'voice', db: -11, far: 28, variants: 6, gap: 0.08, sr: LO, jitter: 0.1 }, (r, sr, i) => { const k = voiceOf(i % 3 === 2 ? 'f' : 'm', 'adult', r()); return D.shape(speak(r, sr, r.pick(['uum', 'am', 'aaH', 'em']), { ...k, f0: k.f0 * 1.35, breath: 0.4, rate: 1.1 }, true), sr, (t) => Math.exp(-3.5 * t)); });
def('baby', { bus: 'voice', db: -17, near: 4, far: 40, variants: 2, gap: 2, sr: LO, prio: 1 }, (r, sr) => { const k: VoiceKind = { f0: 430, tract: 1.6, breath: 0.2, shake: 0.8, rate: 1 }; return speak(r, sr, 'waa,waa,uwaa', k, false, { notes: [430, 470, 400, 450], durs: [0.6, 0.7, 0.12, 0.9], vibrato: 0.03 }); });
// Boys at the scribal school recite the first sign exercise, tu-ta-ti, nu-na-ni, bu-ba-bi.
def('school_chant', { bus: 'voice', db: -15, near: 4, far: 50, variants: 2, gap: 4, sr: LO, prio: 2, heavy: true, jitter: 0.01 }, (r, sr, i) =>
  chorus(r, sr, i ? 'tu-ta-ti, nu-na-ni, bu-ba-bi, tu-ta-ti, zu-za-zi' : 'tu-ta-ti, nu-na-ni, bu-ba-bi, zu-za-zi, su-sa-si', Array.from({ length: 5 }, () => voiceOf('m', 'child', r())), 0.07));
// Men hauling a boat: a leader calls, the gang answers on the pull (invented words).
def('tow_chant', { bus: 'voice', db: -13, near: 8, far: 140, variants: 2, gap: 5, sr: LO, prio: 2, heavy: true, jitter: 0.01 }, (r, sr) => {
  const men = Array.from({ length: 5 }, () => voiceOf('m', 'adult', r())), lead = speak(r, sr, 'Su-du-da', { ...men[0]!, f0: 170 }, true, { notes: [165, 196, 220], durs: [0.2, 0.22, 0.6] });
  const gang = chorus(r, sr, 'yaa-Ha', men, 0.05, { notes: [147, 110], durs: [0.45, 0.4] }), o = D.buf(sr, 5.2);
  for (let k = 0; k < 2; k++) { D.add(o, lead, sr, k * 2.6, 0.7 / Math.max(D.peak(lead), 1e-6)); D.add(o, gang, sr, 1.25 + k * 2.6, 1 / Math.max(D.peak(gang), 1e-6)); }
  return o;
});
// The dusk lament: a temple singer over the balag, falling by step ("a uru-ĝu", alas my city).
def('lament', { bus: 'voice', db: -11, near: 80, far: 1200, variants: 3, gap: 5, sr: LO, prio: 5, heavy: true, jitter: 0 }, (r, sr, i) => {
  const T = 146.8, lines: [string, number[], number[]][] = [
    ['aa, u-ru-muu', [1.5, 1.333, 1.185, 1.125], [2, 0.5, 0.6, 2.2]],
    ['aa, u-ru-muu ee', [1.333, 1.185, 1.125, 1, 1.125], [1.8, 0.4, 0.5, 1.4, 1.8]],
    ['ee-luu, aa', [1.185, 1.125, 1], [1.6, 1, 2.8]]];
  const [text, n, d] = lines[i % 3]!, k = voiceOf('m', 'old', 0.6);
  return speak(r, sr, text, { ...k, breath: 0.15, shake: 0.4 }, true, { notes: n.map((x) => x * T), durs: d, vibrato: 0.022 });
});
def('balag', { db: -13, near: 60, far: 900, variants: 2, gap: 0.2, sr: LO, prio: 3, jitter: 0 }, (r, sr) => lyre(r, sr, 2.4, [[0, 73.4, 1], [0.03, 110, 0.7]], 0.997));

// ───────────────────────────── loops ─────────────────────────────

const loop: Opt = { bus: 'ambience', loop: true, variants: 1, gap: 0, sr: LO, heavy: true, prio: 9, jitter: 0, near: 3, far: 60 };
def('loop_wind', { ...loop, db: -27 }, (r, sr) => { const x = D.pink(r, sr, 9); return D.loopify(D.filt(D.filt(x, sr, 'lp', 900), sr, 'hp', 70), sr, 1.5); });
def('loop_reeds', { ...loop, db: -28, sr: HI }, (r, sr) => { const x = D.filt(D.noise(r, sr, 7), sr, 'bp', 4200, 0.6); const a = r.range(0, 6); return D.loopify(D.shape(x, sr, (t) => 0.55 + 0.25 * Math.sin(2.1 * t + a) + 0.2 * Math.sin(5.3 * t)), sr, 1); });
def('loop_water', { ...loop, db: -27, near: 5, far: 55 }, (r, sr) => {
  const len = 9, o = D.gainBy(D.filt(D.pink(r, sr, len), sr, 'bp', 480, 0.6), 0.35);
  for (let i = 0; i < 16; i++) { const d = r.range(0.5, 1.1), at = r() * len; D.add(o, D.shape(D.filt(D.noise(r, sr, d), sr, 'bp', r.range(500, 1100), 0.8), sr, (t) => D.hump(t, d, d * 0.35, d * 0.55)), sr, at, r.range(0.25, 0.6), true); }
  const b = D.buf(sr, len); bubbles(b, r, sr, 60, 0, len - 0.2, 320, 1000, 0.09);
  return D.loopify(D.add(o, b, sr), sr, 1);
});
def('loop_river', { ...loop, db: -27, near: 12, far: 110 }, (r, sr) => D.loopify(D.add(D.filt(D.pink(r, sr, 8), sr, 'bp', 320, 0.5), D.shape(D.filt(D.noise(r, sr, 8), sr, 'bp', 1100, 0.7), sr, (t) => 0.1 + 0.05 * Math.sin(1.7 * t)), sr), sr, 1.5));
def('loop_fire', { ...loop, db: -28, near: 2.5, far: 24, sr: HI }, (r, sr) => {
  const len = 6, o = D.gainBy(D.filt(D.pink(r, sr, len), sr, 'lp', 380), 0.16); // roar
  for (let i = 0; i < 90; i++) D.add(o, D.burst(r, sr, 0.02, 'bp', r.range(1100, 5200), 1.2, 0.0004, r.range(0.004, 0.016)), sr, r() * len, Math.pow(r(), 2.5) * 1.8, true);
  return D.loopify(o, sr, 0.5);
});
def('loop_crickets', { ...loop, db: -32, sr: HI }, (r, sr) => {
  const len = 8, o = D.buf(sr, len);
  for (let c = 0; c < 6; c++) {
    const f = r.range(3700, 4900), g = r.range(0.25, 1), per = r.range(0.55, 1), rate = r.range(42, 58);
    for (let at = r() * per; at < len; at += per * r.range(0.93, 1.07)) for (let p = 0; p < 7; p++) D.partial(o, sr, at + p / rate, f, f, 0.016, g, 0.004);
  }
  return D.loopify(o, sr, 0.4);
});
/** The city talking: many far voices, blurred by walls. `close` is a crowd round about, `far` the whole town. */
const murmur = (voices: number, lp: number): Recipe['make'] => (r, sr) => {
  const len = 9, o = D.buf(sr, len);
  for (let v = 0; v < voices; v++) {
    const k = voiceOf(r.chance(0.6) ? 'm' : 'f', r.pick(['young', 'adult', 'adult', 'old', 'child'] as const), r());
    for (let at = r() * 3; at < len; ) { const p = speak(r, sr, babble(r, r.int(3, 9)), k, r.chance(0.08)); D.add(o, p, sr, at, r.range(0.25, 1) / Math.max(D.peak(p), 1e-6), true); at += p.length / sr + r.range(0.3, 2.2); }
  }
  const echo = o.slice(); // walls smear the words
  for (const [d, g] of [[0.031, 0.5], [0.067, 0.4], [0.113, 0.3], [0.171, 0.22]] as const) D.add(o, echo, sr, d, g, true);
  return D.loopify(D.filt(D.filt(o, sr, 'lp', lp), sr, 'hp', 160), sr, 0.8);
};
def('loop_murmur', { ...loop, db: -27 }, murmur(15, 2300));
def('loop_city', { ...loop, db: -29 }, murmur(22, 750));

export const RECIPES: Readonly<Record<string, Recipe>> = R;
export const NAMES = Object.keys(R);
export const LOOPS = NAMES.filter((n) => R[n]!.loop);
/** Other names callers might reasonably use. */
export const ALIAS: Record<string, string> = {
  bark: 'dog_bark', bray: 'donkey_bray', silver: 'coins', break: 'pot_break', smash: 'jar_smash', step: 'footstep_dust',
  footstep: 'footstep_dust', shove: 'thud', hit: 'punch', strike: 'punch', throw: 'whoosh', gong: 'lilissu', kettledrum: 'lilissu', creak: 'wood_creak',
  hurt: 'grunt', vault: 'climb', swing: 'whoosh',
};

/** Compute one take of a sound, levelled and safe to play. Deterministic. */
export function render(name: string, take = 0): { data: D.Buf; sr: number } | null {
  const q = Object.hasOwn(R, name) ? R[name]! : null;
  if (!q) return null;
  const x = q.make(rng(hash32('audio', name, take)), q.sr, take);
  return { data: q.loop ? D.level(x, q.db) : D.finish(x, q.sr, q.db), sr: q.sr };
}

/** A line of speech: babble for the kind of person, by length. Used through the same cache as the rest. */
export interface SpeechKey { sex: 'm' | 'f'; age: 'child' | 'young' | 'adult' | 'old'; shout: boolean; syl: number; take: number }
export function renderSpeech(k: SpeechKey): { data: D.Buf; sr: number } {
  const r = rng(hash32('speech', k.sex, k.age, k.shout ? 1 : 0, k.syl, k.take)), v = voiceOf(k.sex, k.age, 0.5);
  if (k.shout) v.f0 *= 1.5;
  return { data: D.finish(speak(r, LO, babble(r, k.syl), v, k.shout), LO, k.shout ? -7 : -11), sr: LO };
}
