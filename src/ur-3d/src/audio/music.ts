/**
 * Sparse music. The scales are two of the seven heptatonic tunings named in the Old
 * Babylonian tuning tablet from Ur (UET VII 74), in the usual modern reading, tuned by
 * pure fifths as the tablet's procedure implies. The melodies are invented.
 */
import type { Rng } from '../core/rng';
import type { Mixer } from './mixer';

/** Ratios to the tonic (Pythagorean). The reading of which name is which scale is modern. */
export const MODES = {
  embubum: [1, 9 / 8, 32 / 27, 4 / 3, 3 / 2, 27 / 16, 16 / 9],
  kitmum: [1, 256 / 243, 32 / 27, 4 / 3, 3 / 2, 128 / 81, 16 / 9],
} as const;
export type Mode = keyof typeof MODES;
export const TONIC = 146.8;
export function pitchOf(mode: Mode, degree: number): number {
  const m = MODES[mode], o = Math.floor(degree / 7);
  return TONIC * m[degree - o * 7]! * 2 ** o;
}

export interface Note { t: number; inst: 'lyre' | 'pipe' | 'dum' | 'tek' | 'slap'; f: number; vel: number; len?: number }
export type Mood = 'dawn' | 'dusk' | 'precinct' | 'night';

/** One quiet phrase of 8–20 s, then silence. */
export function phrase(r: Rng, mood: Mood): Note[] {
  const mode: Mode = mood === 'dawn' || mood === 'precinct' ? 'embubum' : 'kitmum', out: Note[] = [];
  const beat = mood === 'night' ? 0.62 : mood === 'dusk' ? 0.54 : 0.47, groups = r.int(3, 5);
  let t = 0, d = r.pick([4, 7, 5]);
  for (let g = 0; g < groups; g++) {
    const last = g === groups - 1, n = r.int(3, 6);
    out.push({ t, inst: 'lyre', f: pitchOf(mode, last ? 0 : r.pick([0, 0, 3, 4]) - 0), vel: 0.6 });
    for (let i = 0; i < n; i++) {
      out.push({ t: t + r() * 0.02, inst: 'lyre', f: pitchOf(mode, d), vel: 0.45 + 0.35 * r() + (i === 0 ? 0.1 : 0) });
      if (r.chance(0.18)) out.push({ t: t + beat / 2, inst: 'lyre', f: pitchOf(mode, d + 1), vel: 0.3 });
      t += beat * r.pick([1, 1, 1, 0.5, 1.5, 2]);
      d = Math.max(0, Math.min(11, d + r.pick(last ? [-1, -1, -2, 1] : [-2, -1, -1, 1, 1, 2, 3])));
    }
    d = last ? 0 : d;
    if (last) out.push({ t, inst: 'lyre', f: pitchOf(mode, 0), vel: 0.7 }, { t: t + 0.03, inst: 'lyre', f: pitchOf(mode, 7), vel: 0.4 });
    t += beat * r.int(2, 4);
  }
  if (mood === 'dusk' || (mood === 'dawn' && r.chance(0.5))) { // a reed pipe answers
    let q = r.pick([7, 8, 9]), u = t * 0.35;
    for (let i = 0, n = r.int(3, 5); i < n; i++) { const len = r.range(0.7, 1.9); out.push({ t: u, inst: 'pipe', f: pitchOf(mode, q), vel: 0.35, len }); u += len; q += r.pick([-1, -1, -2, 1]); }
  }
  return out.sort((a, b) => a.t - b.t);
}

export const CHASE_BEAT = 60 / 132 / 2; // an eighth note
export const BAR = CHASE_BEAT * 8;
/** One bar of the chase: 3+3+2 on the frame drum; strings and pipe join as it gets hotter. */
export function chaseBar(r: Rng, tension: number, bar: number): Note[] {
  const out: Note[] = [], e = CHASE_BEAT, v = 0.5 + 0.5 * tension;
  if (tension <= 0.08) return out;
  for (const i of [0, 3, 6]) out.push({ t: i * e, inst: 'dum', f: 0, vel: v * (i ? 0.75 : 1) });
  if (tension > 0.3) for (const i of [1, 2, 4, 5, 7]) if (tension > 0.55 || i !== 5) out.push({ t: i * e, inst: 'tek', f: 0, vel: v * (0.35 + 0.3 * r()) });
  if (tension > 0.5) {
    const riff = [[0, 0, 1, 0, 0, 2, 1, 0], [0, 0, 4, 0, 0, 3, 2, 1]][bar % 4 === 3 ? 1 : 0]!;
    riff.forEach((d, i) => out.push({ t: i * e, inst: 'lyre', f: pitchOf('kitmum', d), vel: v * ([0, 3, 6].includes(i) ? 0.8 : 0.45) }));
  }
  if (tension > 0.7 && bar % 2) out.push({ t: 6 * e, inst: 'slap', f: 0, vel: v }, { t: 7 * e, inst: 'slap', f: 0, vel: v * 0.8 });
  if (tension > 0.8 && bar % 4 === 0) { const d = r.pick([7, 8, 11]); out.push({ t: 0, inst: 'pipe', f: pitchOf('kitmum', d), vel: 0.5, len: 6 * e }, { t: 6 * e, inst: 'pipe', f: pitchOf('kitmum', d - 1), vel: 0.45, len: 5 * e }); }
  return out.sort((a, b) => a.t - b.t);
}

/** Which kind of quiet music suits, if any. */
export function moodAt(hour: number, precinct: boolean): Mood | null {
  if (hour > 5 && hour < 7.2) return 'dawn';
  if (hour > 17.4 && hour < 20) return 'dusk';
  if (precinct && hour > 7 && hour < 18) return 'precinct';
  if (hour > 21 && hour < 23.5) return 'night';
  return null;
}

/** The level of tension for each level of heat, when nobody says otherwise. */
export const tensionOf = (level: number) => [0, 0.2, 0.45, 0.65, 0.85, 1][Math.max(0, Math.min(5, Math.floor(level) || 0))]!;

const STRINGS: [string, number][] = [['lyre_low', 110], ['lyre_mid', 220], ['lyre_high', 440]];

/** Schedules notes a little ahead on the context's clock. */
export class Music {
  private queue: { when: number; n: Note }[] = [];
  private nextBar = 0; private bar = 0; private nextPhrase = 14;
  private felt = 0;
  constructor(private mix: Mixer, private r: Rng) {}

  update(dt: number, hour: number, precinct: boolean, tension: number) {
    const now = this.mix.ctx.currentTime, mood = moodAt(hour, precinct);
    // Rises at once, dies away over a few seconds.
    this.felt += (tension - this.felt) * Math.min(1, dt * (tension > this.felt ? 2.5 : 0.35));
    if (this.felt > 0.09) {
      if (this.nextBar < now - 0.5) { this.nextBar = now + 0.05; this.bar = 0; this.queue.length = 0; }
      if (this.nextBar < now + 0.4) { for (const n of chaseBar(this.r, Math.max(this.felt, tension), this.bar++)) this.queue.push({ when: this.nextBar + n.t, n }); this.nextBar += BAR; }
      this.nextPhrase = now + 25;
    } else if (now > this.nextPhrase) {
      if (mood) { const p = phrase(this.r, mood); for (const n of p) this.queue.push({ when: now + 0.1 + n.t, n }); this.nextPhrase = now + (p.at(-1)?.t ?? 0) + this.r.range(30, 75); }
      else this.nextPhrase = now + 5;
    }
    this.queue = this.queue.filter(({ when, n }) => {
      if (when > now + 0.25) return true;
      if (when > now - 0.1) this.sound(n, when);
      return false;
    });
  }
  private sound(n: Note, when: number) {
    if (n.inst === 'lyre') {
      const [name, base] = STRINGS.reduce((a, b) => (Math.abs(Math.log(b[1] / n.f)) < Math.abs(Math.log(a[1] / n.f)) ? b : a));
      this.mix.play(name, { when, pitch: n.f / base, volume: n.vel });
    } else if (n.inst === 'pipe') this.mix.play('pipe', { when, pitch: n.f / 330, volume: n.vel, length: n.len });
    else this.mix.play('drum_' + n.inst, { when, volume: n.vel });
  }
}
