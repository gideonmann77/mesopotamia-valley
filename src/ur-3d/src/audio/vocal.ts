/**
 * A small formant voice: a glottal pulse train through moving resonances, with noise for
 * the consonants. It speaks strings of simple syllables ("nuu-nuu bal-tuu-tum"), so street
 * cries have the vowels and rhythm of the composed Akkadian lines in the city bible §7, and
 * ordinary talk is babble out of Akkadian-like syllables. Nothing is meant to be understood.
 *
 * Spelling: a e i u (doubled = long), consonants b d g k q p t T s S(=š) z H(=ḫ) m n l r w y;
 * a space is a short pause, "," a longer one, "-" is ignored.
 */
import { type Rng } from '../core/rng';
import { type Buf, TAU, buf, clamp, lerp } from './dsp';

export interface VoiceKind {
  /** Base pitch in Hz. */
  f0: number;
  /** Vocal tract scale: 1 man, ~1.16 woman, ~1.32 child (formants move up). */
  tract: number;
  /** 0 clear … 1 breathy. */
  breath: number;
  /** Pitch and loudness unsteadiness. */
  shake: number;
  /** Syllable speed; 1 is ordinary. */
  rate: number;
}
export interface Melody {
  /** Pitch of each syllable in Hz (sung lines); otherwise speech intonation is used. */
  notes: number[];
  /** Seconds of each vowel. */
  durs: number[];
  /** Vibrato depth, as a fraction of pitch. */
  vibrato?: number;
}

const VOWEL: Record<string, [number, number, number]> = {
  a: [740, 1230, 2500], e: [450, 1880, 2550], i: [300, 2200, 2950], u: [340, 820, 2300],
};
type Seg = { d: number; v: number; f: [number, number, number]; asp: number; nz: number; nf: number; nq: number; syl: number };
const M: [number, number, number] = [260, 1050, 2200], N: [number, number, number] = [280, 1500, 2500], L: [number, number, number] = [360, 1300, 2700];
const CONS: Record<string, { d: number; v: number; f?: [number, number, number]; nz?: number; nf?: number; gap?: number }> = {
  m: { d: 0.07, v: 0.4, f: M }, n: { d: 0.06, v: 0.4, f: N }, l: { d: 0.055, v: 0.55, f: L }, r: { d: 0.07, v: 0.45, f: [450, 1350, 1800] },
  w: { d: 0.06, v: 0.45, f: [320, 700, 2200] }, y: { d: 0.06, v: 0.5, f: [290, 2100, 2900] },
  b: { d: 0.018, v: 0.2, gap: 0.045, nz: 0.35, nf: 900 }, d: { d: 0.018, v: 0.2, gap: 0.045, nz: 0.4, nf: 3200 }, g: { d: 0.022, v: 0.2, gap: 0.045, nz: 0.4, nf: 1700 },
  p: { d: 0.025, v: 0, gap: 0.06, nz: 0.45, nf: 1100 }, t: { d: 0.028, v: 0, gap: 0.06, nz: 0.6, nf: 4000 }, T: { d: 0.024, v: 0, gap: 0.075, nz: 0.7, nf: 2900 },
  k: { d: 0.03, v: 0, gap: 0.06, nz: 0.55, nf: 1900 }, q: { d: 0.026, v: 0, gap: 0.075, nz: 0.6, nf: 1200 },
  s: { d: 0.1, v: 0, nz: 0.42, nf: 5200 }, S: { d: 0.11, v: 0, nz: 0.5, nf: 2900 }, z: { d: 0.08, v: 0.25, nz: 0.32, nf: 4800 }, H: { d: 0.09, v: 0, nz: 0.42, nf: 1350 },
};

export function parse(text: string, kind: VoiceKind, shout: boolean, mel?: Melody): Seg[] {
  const segs: Seg[] = [], rate = kind.rate, T = kind.tract;
  let syl = 0, last: [number, number, number] = VOWEL.a!;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    const rest = (d: number) => segs.push({ d, v: 0, f: last, asp: 0, nz: 0, nf: 1000, nq: 1, syl });
    if (c === ' ') { rest(0.05 / rate); continue; }
    if (c === ',') { rest(0.22 / rate); continue; }
    const vw = VOWEL[c];
    if (vw) {
      const long = text[i + 1] === c; if (long) i++;
      const d = mel ? mel.durs[Math.min(syl, mel.durs.length - 1)]! : ((long ? 0.19 : 0.095) * (shout ? 1.35 : 1)) / rate;
      const open = shout ? 1.12 : 1; // a shouted vowel is more open
      last = [vw[0] * T * open, vw[1] * T, vw[2] * T];
      segs.push({ d, v: 1, f: last, asp: kind.breath, nz: 0, nf: 1000, nq: 1, syl }); syl++;
      continue;
    }
    const k = CONS[c]; if (!k) continue;
    if (k.gap) segs.push({ d: k.gap / rate, v: k.v * 0.35, f: M, asp: 0, nz: 0, nf: 1000, nq: 1, syl });
    segs.push({ d: k.d / rate, v: k.gap ? 0 : k.v, f: k.f ? [k.f[0] * T, k.f[1] * T, k.f[2] * T] : last, asp: 0, nz: k.nz ?? 0, nf: (k.nf ?? 1000) * Math.sqrt(T), nq: 1.6, syl });
  }
  return segs;
}

export function speak(r: Rng, sr: number, text: string, kind: VoiceKind, shout = false, mel?: Melody): Buf {
  const segs = parse(text, kind, shout, mel), nSyl = Math.max(1, segs.reduce((m, s) => Math.max(m, s.syl), 0));
  let total = 0; for (const s of segs) total += s.d;
  const o = buf(sr, total + 0.06), STEP = 32;
  // Per-syllable accents for speech.
  const acc: number[] = []; for (let i = 0; i <= nSyl + 1; i++) acc.push(r.range(-1, 1));
  let ph = 0, si = 0, sEnd = segs[0]?.d ?? 0;
  let amp = 0, nzA = 0, asp = 0, f = [500, 1500, 2500], f0 = kind.f0, gPrev = 0, drift = 0;
  const y = new Float64Array(12), co = new Float64Array(12);
  let n1 = 0, n2 = 0, nb = 0, nc = 0, nd = 0; // consonant noise resonator
  const bw = [90, 120, 180, 260];
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    if (i % STEP === 0) {
      while (si < segs.length - 1 && t >= sEnd) sEnd += segs[++si]!.d;
      const s = segs[si]!, done = t >= total;
      const k = 1 - Math.exp(-STEP / sr / 0.012), kf = 1 - Math.exp(-STEP / sr / 0.02);
      const trill = s.f[2] < 1900 * kind.tract && s.v > 0 && s.v < 0.5 ? 0.6 + 0.4 * Math.sin(TAU * 26 * t) : 1;
      amp += ((done ? 0 : s.v * trill) - amp) * k; nzA += ((done ? 0 : s.nz) - nzA) * Math.min(1, k * 2.5); asp += (s.asp - asp) * k;
      for (let j = 0; j < 3; j++) f[j]! += (s.f[j]! - f[j]!) * kf;
      drift = drift * 0.97 + (r() * 2 - 1) * 0.03;
      let target: number;
      if (mel) {
        const nn = mel.notes, v = mel.vibrato ?? 0.012;
        target = nn[Math.min(s.syl, nn.length - 1)]! * (1 + v * Math.sin(TAU * 5.3 * t) * clamp((t - (sEnd - s.d)) / 0.25, 0, 1));
      } else {
        const u = t / total, fall = shout ? 1.12 - 0.22 * u * u : 1.08 - 0.2 * u;
        target = kind.f0 * fall * (1 + (shout ? 0.1 : 0.07) * lerp(acc[s.syl]!, acc[s.syl + 1]!, clamp(1 - (sEnd - t) / s.d, 0, 1)));
      }
      f0 += (target * (1 + kind.shake * (0.35 * drift + 0.02 * Math.sin(TAU * 6.1 * t))) - f0) * (mel ? 0.06 : 0.12);
      for (let j = 0; j < 4; j++) {
        const fr = clamp(j < 3 ? f[j]! : 3500 * kind.tract, 80, sr * 0.45), R = Math.exp((-Math.PI * bw[j]! * (shout ? 0.85 : 1)) / sr);
        co[j * 3] = 2 * R * Math.cos((TAU * fr) / sr); co[j * 3 + 1] = -R * R; co[j * 3 + 2] = 1 - co[j * 3]! - co[j * 3 + 1]!;
      }
      const w = (TAU * clamp(s.nf, 100, sr * 0.44)) / sr, al = Math.sin(w) / (2 * s.nq);
      nb = al / (1 + al); nc = (2 * Math.cos(w)) / (1 + al);
      nd = (1 - al) / (1 + al);
    }
    ph += f0 / sr; if (ph >= 1) ph -= 1;
    const oq = shout ? 0.42 : 0.56, tp = oq * 0.7;
    const g = ph < tp ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / tp) : ph < oq ? Math.cos((Math.PI / 2) * ((ph - tp) / (oq - tp))) : 0;
    const dg = (g - gPrev) * (sr / f0) * 0.09; gPrev = g;
    const w = r() * 2 - 1;
    let x = amp * (dg * (1 - 0.4 * asp) + w * (0.02 + 0.16 * asp) * (0.3 + g));
    for (let j = 0; j < 4; j++) {
      const v = co[j * 3 + 2]! * x + co[j * 3]! * y[j * 2]! + co[j * 3 + 1]! * y[j * 2 + 1]!;
      y[j * 2 + 1] = y[j * 2]!; y[j * 2] = v; x = v;
    }
    const nv = w * nb + nc * n1 - nd * n2; n2 = n1; n1 = nv;
    o[i] = x * 1.4 + nv * nzA * 0.9;
  }
  return o;
}

/** Syllables in the mouth-shape of Akkadian, for talk that is not meant to be understood. */
const SYL = ['lu', 'Sal', 'maa', 'ta', 'ki', 'ma', 'Si', 'kas', 'pam', 'a', 'na', 'bi', 'tim', 'ul', 'i', 'di', 'be', 'lii', 'Sum', 'um', 'mat', 'wi', 'lum', 'ka', 'nii', 'kam', 'Su', 'qul', 'er', 'Se', 'Tup', 'pam', 'Ha', 'aS', 'ri', 'ir', 'ram', 'bel', 'tii'];
export function babble(r: Rng, syllables: number): string {
  let s = '', word = 0;
  for (let i = 0; i < syllables; i++) {
    s += r.pick(SYL);
    if (++word >= 2 && i < syllables - 1 && r.chance(0.4)) { s += ' '; word = 0; } else s += '-';
  }
  return s;
}

export type Age = 'child' | 'young' | 'adult' | 'old';
/** The voice of a person by sex and age. `id` in [0,1) spreads individuals around the type. */
export function voiceOf(sex: 'm' | 'f', age: Age, id = 0.5): VoiceKind {
  const k: VoiceKind = sex === 'm' ? { f0: 118, tract: 1, breath: 0.12, shake: 0.25, rate: 1 } : { f0: 205, tract: 1.16, breath: 0.18, shake: 0.25, rate: 1.05 };
  if (age === 'child') Object.assign(k, { f0: 290, tract: 1.34, breath: 0.15, rate: 1.12 });
  if (age === 'young') { k.f0 *= 1.1; k.rate *= 1.06; }
  if (age === 'old') { k.f0 *= sex === 'm' ? 1.12 : 0.9; k.breath += 0.25; k.shake = 0.9; k.rate *= 0.85; }
  k.f0 *= 0.88 + 0.26 * id; k.tract *= 0.97 + 0.06 * ((id * 7.13) % 1);
  return k;
}
