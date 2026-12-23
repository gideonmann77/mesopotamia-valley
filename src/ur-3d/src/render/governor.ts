/**
 * Keeps the frame rate by giving up picture: first resolution, in steps, then once the next quality
 * tier. It never sees-saws: what was given up comes back at most one step, once, and if that turns out
 * too dear it is given up for good. Pure: fed with frame times, answers with what to do.
 */
export type Verdict = null | 'scale' | 'tier';
export const SLOW_MS = 28, FAST_MS = 17.2, SLOW_FOR = 3, FAST_FOR = 40, STEPS = [1, 0.86, 0.74, 0.64];

export class Governor {
  private step = 0; private time = 0; private frames = 0; private good = 0; private quiet = 4;
  private raised = false; private dropped = false;
  /** Multiplies the resolution setting. */
  get scale() { return STEPS[this.step]!; }

  /** The player chose something himself: start over. `tierGone` = this change is our own drop. */
  reset(ours = false) { this.step = 0; this.rest(4); this.good = 0; if (!ours) { this.dropped = false; this.raised = false; } }
  private rest(s: number) { this.quiet = s; this.time = this.frames = 0; }

  /** `ms` since the last frame; `lowest` = there is no tier below this one. */
  feed(ms: number, lowest: boolean): Verdict {
    if (ms > 700 || ms <= 0) { this.rest(1); return null; } // the tab was hidden, or a load: says nothing
    if (this.quiet > 0) { this.quiet -= ms / 1000; return null; }
    this.time += ms / 1000; this.frames++;
    if (this.time < SLOW_FOR) return null;
    const mean = (this.time * 1000) / this.frames; this.time = this.frames = 0;
    if (mean > SLOW_MS) {
      this.good = 0;
      if (this.step < STEPS.length - 1) { this.step++; this.rest(1); return 'scale'; }
      if (!lowest && !this.dropped) { this.dropped = true; this.rest(4); return 'tier'; }
      return null;
    }
    this.good = mean < FAST_MS ? this.good + SLOW_FOR : 0;
    if (this.good >= FAST_FOR && this.step > 0 && !this.raised) { this.raised = true; this.good = 0; this.step--; this.rest(1); return 'scale'; }
    return null;
  }
}
