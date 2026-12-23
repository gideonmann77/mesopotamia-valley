/**
 * Pure signal-processing helpers. Every sound in the game is computed by functions that
 * return a mono Float32Array: no WebAudio here, so the same code runs in the page, in a
 * worker, in an offline render and in plain Node tests.
 */
import type { Rng } from '../core/rng';

export type Buf = Float32Array;
export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const db = (d: number) => Math.pow(10, d / 20);
export const toDb = (v: number) => 20 * Math.log10(Math.max(v, 1e-9));
export const buf = (sr: number, seconds: number): Buf => new Float32Array(Math.max(1, Math.round(sr * seconds)));

/** Attack–exponential-decay envelope: 0 at t=0, 1 at `a`, then down 60 dB over `d`. */
export function ad(t: number, a: number, d: number): number {
  if (t < 0) return 0;
  if (t < a) return t / a;
  return Math.exp((-6.9078 * (t - a)) / d);
}
/** Rise over `a`, hold, fall over `r`, for a sound `len` long: a half-cosine at both ends. */
export function hump(t: number, len: number, a: number, r: number): number {
  if (t <= 0 || t >= len) return 0;
  const up = t < a ? 0.5 - 0.5 * Math.cos((Math.PI * t) / a) : 1;
  const dn = t > len - r ? 0.5 - 0.5 * Math.cos((Math.PI * (len - t)) / r) : 1;
  return up * dn;
}

export function noise(r: Rng, sr: number, seconds: number): Buf {
  const o = buf(sr, seconds);
  for (let i = 0; i < o.length; i++) o[i] = r() * 2 - 1;
  return o;
}
/** Roughly pink noise (Paul Kellet's economy filter). */
export function pink(r: Rng, sr: number, seconds: number): Buf {
  const o = noise(r, sr, seconds);
  let a = 0, b = 0, c = 0;
  for (let i = 0; i < o.length; i++) {
    const w = o[i]!;
    a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913;
    o[i] = (a + b + c + w * 0.1848) * 0.2;
  }
  return o;
}

export type FilterType = 'lp' | 'hp' | 'bp';
/** Biquad (RBJ), in place. `f` may be a function of time in seconds (updated every 32 samples). */
export function filt(x: Buf, sr: number, type: FilterType, f: number | ((t: number) => number), q = 0.707): Buf {
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const set = (freq: number) => {
    const w = (TAU * clamp(freq, 10, sr * 0.47)) / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    if (type === 'lp') { b0 = (1 - cs) / 2 / a0; b1 = 2 * b0; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + cs) / 2 / a0; b1 = -2 * b0; b2 = b0; }
    else { b0 = al / a0; b1 = 0; b2 = -b0; }
    a1 = (-2 * cs) / a0; a2 = (1 - al) / a0;
  };
  const moving = typeof f === 'function';
  if (!moving) set(f);
  for (let i = 0; i < x.length; i++) {
    if (moving && (i & 31) === 0) set(f(i / sr));
    const v = x[i]!, y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y;
  }
  return x;
}

/** Multiply by an envelope of time, in place. */
export function shape(x: Buf, sr: number, env: (t: number) => number): Buf {
  for (let i = 0; i < x.length; i++) x[i]! *= env(i / sr);
  return x;
}
/** Add `src` into `dst` at `at` seconds. With `wrap`, what runs off the end comes back at the start (loops). */
export function add(dst: Buf, src: Buf, sr: number, at = 0, gain = 1, wrap = false): Buf {
  let j = Math.round(at * sr);
  for (let i = 0; i < src.length; i++, j++) {
    if (j >= dst.length) { if (!wrap) break; j %= dst.length; }
    if (j >= 0) dst[j]! += src[i]! * gain;
  }
  return dst;
}
/** A sine partial with a bending pitch and exponential decay, added in place. */
export function partial(dst: Buf, sr: number, at: number, f0: number, f1: number, dec: number, gain: number, attack = 0.001): Buf {
  let ph = 0;
  const s = Math.max(0, Math.round(at * sr)), n = Math.min(dst.length - s, Math.round((attack + dec) * sr));
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    ph += (TAU * (f1 + (f0 - f1) * Math.exp((-t * 5) / dec))) / sr;
    dst[s + i]! += Math.sin(ph) * gain * ad(t, attack, dec);
  }
  return dst;
}
/** A burst of filtered noise. */
export function burst(r: Rng, sr: number, len: number, type: FilterType, f: number | ((t: number) => number), q: number, attack: number, dec: number): Buf {
  return shape(filt(noise(r, sr, len), sr, type, f, q), sr, (t) => ad(t, attack, dec));
}
/** Struck-object modes: a handful of inharmonic partials around `f`. */
export function modes(dst: Buf, r: Rng, sr: number, at: number, f: number, ratios: number[], dec: number, gain: number): Buf {
  ratios.forEach((k, i) => partial(dst, sr, at, f * k * r.range(0.985, 1.015), f * k, (dec * r.range(0.8, 1.2)) / (1 + i * 0.45), gain / (1 + i * 0.6), 0.0008));
  return dst;
}
/** Plucked string (Karplus–Strong with a fractional delay and a softened pluck). */
export function pluck(r: Rng, sr: number, f: number, seconds: number, bright = 0.5, sustain = 0.996): Buf {
  const o = buf(sr, seconds), period = sr / f - 0.5, n = Math.floor(period), frac = period - n;
  const line = new Float32Array(n + 1);
  let lp = 0;
  for (let i = 0; i <= n; i++) { lp += (r() * 2 - 1 - lp) * (0.15 + 0.8 * bright); line[i] = lp; }
  // Plucking a fifth of the way along the string thins every fifth harmonic.
  const p = Math.max(1, Math.floor(n / 5)), src = line.slice();
  for (let i = 0; i <= n; i++) line[i] = src[i]! - 0.7 * src[(i + p) % (n + 1)]!;
  let k = 0, last = 0;
  for (let i = 0; i < o.length; i++) {
    const a = line[k]!, b = line[(k + 1) % (n + 1)]!;
    const y = a + (b - a) * (1 - frac);
    o[i] = y;
    line[k] = sustain * 0.5 * (y + last); last = y;
    k = (k + 1) % (n + 1);
  }
  return o;
}

export function gainBy(x: Buf, g: number): Buf { for (let i = 0; i < x.length; i++) x[i]! *= g; return x; }
export function drive(x: Buf, k: number): Buf { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i]! * k); return x; }
export function peak(x: Buf): number { let p = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]!); if (a > p) p = a; } return p; }
export function rms(x: Buf): number { let s = 0; for (let i = 0; i < x.length; i++) s += x[i]! * x[i]!; return Math.sqrt(s / x.length); }

/** Remove rumble, bring the peak to `peakDb` dBFS and close both ends so nothing clicks. */
export function finish(x: Buf, sr: number, peakDb: number): Buf {
  filt(x, sr, 'hp', 25);
  const n = Math.min(Math.round(sr * 0.006), x.length >> 1), h = Math.min(Math.round(sr * 0.0004), x.length >> 1);
  for (let i = 0; i < n; i++) x[x.length - 1 - i]! *= i / n;
  for (let i = 0; i < h; i++) x[i]! *= i / h;
  const p = peak(x);
  return p > 1e-7 ? gainBy(x, db(peakDb) / p) : x;
}
/** Make a seamless loop by cross-fading the last `fade` seconds into the start; the result is shorter by `fade`. */
export function loopify(x: Buf, sr: number, fade: number): Buf {
  const f = Math.round(fade * sr), n = x.length - f, o = x.slice(0, n);
  for (let i = 0; i < f; i++) { const t = i / f; o[i] = x[i]! * Math.sqrt(t) + x[n + i]! * Math.sqrt(1 - t); }
  return o;
}
/** Bring a loop to an RMS level, guarding its peak. */
export function level(x: Buf, rmsDb: number): Buf {
  let m = 0; for (const v of x) m += v; m /= x.length;
  for (let i = 0; i < x.length; i++) x[i]! -= m;
  const r = rms(x); if (r < 1e-8) return x;
  gainBy(x, db(rmsDb) / r);
  const top = db(rmsDb + 15);
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]!) > top * 0.7) x[i] = Math.sign(x[i]!) * top * (0.7 + 0.3 * Math.tanh((Math.abs(x[i]!) / top - 0.7) / 0.3));
  return x;
}

/** Magnitude-weighted mean frequency, and the share of energy in a band: for objective checks. */
export function spectrum(x: Buf, sr: number): { centroid: number; band(lo: number, hi: number): number } {
  const N = 2048, pow = new Float64Array(N / 2), re = new Float64Array(N), im = new Float64Array(N);
  const hops = Math.max(1, Math.min(64, Math.floor(x.length / N)));
  for (let h = 0; h < hops; h++) {
    const at = hops === 1 ? 0 : Math.floor(((x.length - N) * h) / (hops - 1));
    for (let i = 0; i < N; i++) { re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos((TAU * i) / N)); im[i] = 0; }
    fft(re, im);
    for (let i = 0; i < N / 2; i++) pow[i]! += re[i]! ** 2 + im[i]! ** 2;
  }
  let a = 0, b = 0, tot = 0;
  for (let i = 1; i < N / 2; i++) { const m = Math.sqrt(pow[i]!); a += m * i; b += m; tot += pow[i]!; }
  return {
    centroid: b ? ((a / b) * sr) / N : 0,
    band: (lo, hi) => { let s = 0; for (let i = 1; i < N / 2; i++) { const f = (i * sr) / N; if (f >= lo && f < hi) s += pow[i]!; } return tot ? s / tot : 0; },
  };
}
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = -TAU / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k), p = i + k, q = p + len / 2;
      const xr = re[q]! * c - im[q]! * s, xi = re[q]! * s + im[q]! * c;
      re[q] = re[p]! - xr; im[q] = im[p]! - xi; re[p]! += xr; im[p]! += xi;
    }
  }
}
