/**
 * Keeps the frame rate by giving up picture: first resolution, a little at a time, then the next lower
 * tier; and takes back what it gave up when there is room again. What turns out too dear is tried again
 * ever more seldom, so it does not see-saw. Pure: fed with frame times, answers with what to do.
 *
 * It judges by the frame three in ten are slower than, not by the mean: a hitch is no reason to blur the city.
 */
export type Verdict = null | 'scale' | 'drop' | 'raise';
/** Slower than SLOW_MS is too slow, faster than FAST_MS is as good as a 60 Hz screen shows. */
export const SLOW_MS = 21, FAST_MS = 17.6, LEAST = 0.6;
/** Seconds of play in which it looks every EARLY_LOOK seconds; later every LOOK. */
export const EARLY_FOR = 20, EARLY_LOOK = 0.8, LOOK = 2;
/** With the least resolution, still slower than this: a tier must go. */
const HOPELESS_MS = 27;
const EASE = 6, RAISE_AFTER = 90;

const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const round = (s: number) => Math.max(LEAST, Math.min(1, Math.round(s * 20) / 20));

export class Governor {
  private ring: number[] = []; private time = 0; private quiet = 0.5; private age = 0;
  private now: number; private good = 0; private easy = 0;
  /** Looks in a row in which a drop of resolution changed nothing: it is not the pixels that are slow. */
  private vain = 0; private before = 0;
  /** The scale that was last found too dear, and how long to let it be. */
  private dear = 9; private wait = 25; private banned = 0;
  private raised = false; private slowTier = 0;

  /** `dropped`: play began below the tier that the machine might manage (it was dropped before). */
  constructor(start = 1, private dropped = false) { this.now = round(start); }
  /** Multiplies the resolution setting. */
  get scale() { return this.now; }

  /** The player chose something himself, or a new measurement: start over from here. */
  reset(scale = 1) { this.now = round(scale); this.dropped = this.raised = false; this.dear = 9; this.wait = 25; this.banned = 0; this.fresh(1.5); }
  /** The tier it asked for is on the screen. */
  settled(v: 'drop' | 'raise') { this.dropped = v === 'drop'; if (v === 'raise') this.raised = true; this.now = 1; this.dear = 9; this.banned = 0; this.fresh(1.5); }
  private fresh(s: number) { this.quiet = s; this.ring.length = 0; this.time = this.good = this.easy = this.vain = this.slowTier = 0; }
  private set(s: number) { this.now = round(s); this.ring.length = 0; this.time = 0; this.quiet = 0.25; }

  /** `ms` since the last frame; `lowest`: no tier below this one that it may take; `mayRaise`: there is one above that it dropped. */
  feed(ms: number, o: { lowest: boolean; mayRaise: boolean }): Verdict {
    if (ms > 700 || ms <= 0) { this.ring.length = 0; this.time = 0; this.quiet = 1; return null; } // a hidden tab, or a load
    this.age += ms / 1000; this.banned -= ms / 1000;
    if (this.quiet > 0) { this.quiet -= ms / 1000; return null; }
    this.time += ms / 1000; this.ring.push(ms);
    const early = this.age < EARLY_FOR;
    if (this.time < (early ? EARLY_LOOK : LOOK) || this.ring.length < 8) return null;
    const time = this.time, typical = this.ring.sort((a, b) => a - b)[Math.floor(this.ring.length * 0.7)]!;
    this.ring.length = 0; this.time = 0;

    if (typical > SLOW_MS) {
      this.good = this.easy = 0;
      this.vain = this.before && typical > this.before * 0.95 ? this.vain + 1 : 0;
      this.before = typical;
      const spent = near(this.now, LEAST) || this.vain >= 2;
      if (!spent) {
        // Straight after a step up: that scale is too dear, and will be left alone for longer each time.
        if (this.now > this.dear - 0.01) this.wait = Math.min(600, this.wait * 2);
        this.dear = this.now; this.banned = this.wait;
        this.set(Math.min(this.now - 0.05, this.now * Math.max(0.82, Math.sqrt(17 / typical))));
        return 'scale';
      }
      if (typical > HOPELESS_MS && !o.lowest) { this.slowTier += time; if (this.slowTier >= (early ? 1.5 : 3)) return 'drop'; }
      return null;
    }
    this.vain = 0; this.before = 0; this.slowTier = 0;
    if (typical > FAST_MS) { this.good = this.easy = 0; return null; }
    this.good += time; this.easy += time;
    if (this.good >= EASE && this.now < 0.999) {
      const up = round(this.now + 0.05);
      if (up >= this.dear - 0.01 && this.banned > 0) return null;
      this.good = 0; this.set(up); return 'scale';
    }
    if (this.easy >= RAISE_AFTER && near(this.now, 1) && o.mayRaise && this.dropped && !this.raised) { this.easy = 0; return 'raise'; }
    return null;
  }
}
