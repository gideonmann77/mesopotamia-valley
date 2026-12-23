import { hash32, rng } from '../core/rng';

/** When something happens next, and what: no game in here, only the state of things as numbers. */
export interface Mood { hour: number; day: number; heat: number; /** A job is under way. */ job: boolean; /** Free on foot or riding: not arrested, asleep, in a boat… */ free: boolean; /** 0 dry … 1 the lanes are mud. */ mud?: number }
export interface Choice { id: string; /** Wants dry ground: seldom after rain. */ dry?: boolean; weight(m: Mood): number }

/** Seconds of free roaming between one happening and the next. */
export const GAP: readonly [number, number] = [60, 150];
/** And at least this long after the last has ended. */
const BREATH = 25;
/** Not again until this many others have been. */
export const MEMORY = 7;
/** Tried and found no place for: how long before looking again. */
const RETRY = 6;

export class Director {
  /** Seconds of free roaming still to go. */
  left: number;
  private n = 0;
  readonly recent: string[] = [];
  constructor(private seed: number, private choices: readonly Choice[], first = 35) { this.left = first; }

  static quiet(m: Mood) { return m.job || m.heat >= 2 || !m.free; }

  /** What to try now, best first; empty while it is not yet time. Time only passes while he roams free. */
  step(dt: number, m: Mood, busy: boolean): string[] {
    if (Director.quiet(m)) return [];
    // While one is still going the clock runs on, but leaves a breath after it.
    if (busy) { if (this.left > BREATH) this.left -= dt; return []; }
    this.left -= dt;
    if (this.left > 0) return [];
    const r = rng(hash32(this.seed, 'happening', this.n, m.day, Math.floor(m.hour)));
    this.n++; this.left = RETRY;
    // A weighted shuffle, so that if the first has no place here the next is tried.
    return this.choices.map((c) => ({ id: c.id, w: this.recent.includes(c.id) ? 0 : c.weight(m) * (c.dry ? 1 - 0.85 * (m.mud ?? 0) : 1) })).filter((c) => c.w > 0)
      .map((c) => ({ id: c.id, k: Math.pow(r(), 1 / c.w) })).sort((a, b) => b.k - a.k).map((c) => c.id);
  }
  /** It found its place and began: the clock starts again. */
  began(id: string) {
    this.recent.push(id);
    if (this.recent.length > Math.min(MEMORY, Math.floor(this.choices.length / 2))) this.recent.shift();
    this.left = rng(hash32(this.seed, 'gap', this.n)).range(GAP[0], GAP[1]);
  }
}
