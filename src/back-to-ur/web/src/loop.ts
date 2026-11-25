// The render loop (docs/client/README.md §10, §11): one requestAnimationFrame loop with a fixed
// 1/60 s update step, a frame budget of 16.7 ms and quality steps. The governor is pure so it can
// be tested; the loop drops to 10 fps while a modal panel is open and freezes the clock in shot
// mode (t = 10 s) and in reduced motion.

/** §10's order of quality steps, dropped one at a time. */
export const QUALITY_STEPS = ["weather_half", "birds_off", "water_static", "smoke_one", "glows_flat", "resolution_1x"] as const;

const WINDOW = 60;
const DROP_MS = 20;
const RECOVER_MS = 12;
const RECOVER_AFTER_MS = 10_000;

export class QualityGovernor {
  /** number of steps dropped (0 = full quality) */
  level = 0;
  /** shot mode: full quality, never stepped */
  frozen = false;
  private samples: number[] = [];
  private calmSince: number | null = null;
  /** the last frames' draw times (ms), kept even when frozen, for `frameStats` (§11 playtests) */
  private recent: number[] = [];

  /** Mean, 95th percentile and worst draw time (ms) of the last up to 120 frames. */
  frameStats(): { frames: number; mean_ms: number; p95_ms: number; max_ms: number } {
    const xs = [...this.recent].sort((a, b) => a - b);
    if (!xs.length) return { frames: 0, mean_ms: 0, p95_ms: 0, max_ms: 0 };
    const r = (x: number) => Math.round(x * 100) / 100;
    return { frames: xs.length, mean_ms: r(xs.reduce((a, b) => a + b, 0) / xs.length), p95_ms: r(xs[Math.min(xs.length - 1, Math.floor(xs.length * 0.95))]), max_ms: r(xs[xs.length - 1]) };
  }

  /** Record one frame's work time (ms) at time `now` (ms). */
  frame(ms: number, now: number) {
    this.recent.push(ms);
    if (this.recent.length > 120) this.recent.shift();
    if (this.frozen) return;
    this.samples.push(ms);
    if (this.samples.length > WINDOW) this.samples.shift();
    if (ms < RECOVER_MS) {
      if (this.calmSince === null) this.calmSince = now;
    } else this.calmSince = null;
    if (this.samples.length === WINDOW) {
      const avg = this.samples.reduce((a, b) => a + b, 0) / WINDOW;
      if (avg > DROP_MS && this.level < QUALITY_STEPS.length) {
        this.level++;
        this.samples = [];
        this.calmSince = null;
        return;
      }
    }
    if (this.level > 0 && this.calmSince !== null && now - this.calmSince >= RECOVER_AFTER_MS) {
      this.level--;
      this.calmSince = now;
    }
  }
}

export interface LoopHooks {
  update(dt: number): void;
  draw(t: number, quality: number): void;
}

export class Loop {
  readonly governor = new QualityGovernor();
  /** animation clock in seconds */
  t = 0;
  frozenAt: number | null = null;
  slow = false;
  private last = 0;
  private acc = 0;
  private lastDraw = 0;
  private raf = 0;
  private dirty = true;

  constructor(private hooks: LoopHooks) {}

  start() {
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      const dtMs = this.last ? Math.min(250, now - this.last) : 16.7;
      this.last = now;
      if (this.slow && now - this.lastDraw < 100 && !this.dirty) return;
      this.acc += dtMs / 1000;
      let steps = 0;
      while (this.acc >= 1 / 60 && steps < 8) {
        this.hooks.update(1 / 60);
        if (this.frozenAt === null) this.t += 1 / 60;
        this.acc -= 1 / 60;
        steps++;
      }
      if (steps === 8) this.acc = 0;
      const t0 = performance.now();
      this.hooks.draw(this.frozenAt ?? this.t, this.governor.level);
      this.governor.frame(performance.now() - t0, now);
      this.lastDraw = now;
      this.dirty = false;
    };
    this.raf = requestAnimationFrame(tick);
  }

  invalidate() { this.dirty = true; }
  stop() { cancelAnimationFrame(this.raf); }
}
