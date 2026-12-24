/**
 * What the loading screen shows and what the start of the game cost (docs/v2/architecture.md, "ready ≤ 10 s").
 * Every phase is measured (`performance.measure('boot:<name>')`, `window.__ur.bootTimes`) and named in words.
 */
export interface BootTime { phase: string; ms: number; at: number }

/** System → what is said while it starts, and about how much of the wait it is (any unit). */
const STEPS: Record<string, [string, number]> = {
  engine: ['Waking the river…', 3], render: ['Mixing the light…', 4], city: ['Laying out the city…', 20], houses: ['Raising the walls…', 6], monuments: ['Stacking the ziggurat…', 6],
  scenery: ['Planting the palms…', 6], props: ['Filling the storerooms…', 4], npcs: ['Calling the neighbours…', 4], animals: ['Loading the donkeys…', 10], boats: ['Mooring the boats…', 2],
  pursuits: ['Opening the taverns…', 1], shaders: ['Firing the bricks…', 25], light: ['Raising the sun…', 5], measure: ['Trying your graphics card…', 8],
};
/** Where the bar stands when the script itself has arrived. The page moves it up to here (index.html). */
const FROM = 0.3;

/** One painted frame, or a moment where none is painted (a hidden tab). */
export const painted = () => new Promise<void>((ok) => { const t = setTimeout(ok, 100); requestAnimationFrame(() => { clearTimeout(t); setTimeout(ok, 0); }); });

export class Boot {
  readonly times: BootTime[] = [];
  private since = performance.now(); private name = ''; private sum = 0; private done = 0;
  private bar = document.getElementById('loading-bar'); private step = document.getElementById('loading-step');

  constructor(systems: readonly string[] = Object.keys(STEPS)) {
    this.expect(systems);
    this.push('download and parse', 0, this.since);
  }
  /** Which phases there will be. */
  expect(systems: readonly string[]) { this.sum = systems.reduce((a, s) => a + (STEPS[s]?.[1] ?? 0.3), 0); }
  private push(phase: string, from: number, to: number) {
    this.times.push({ phase, ms: Math.round(to - from), at: Math.round(to) });
    try { performance.measure('boot:' + phase, { start: from, end: to }); } catch { /* old browser */ }
  }

  /** The phase before is over, this one begins. Resolves when the page has shown it. */
  async begin(name: string, show = true) {
    this.end(); this.name = name; this.since = performance.now();
    const s = STEPS[name]; if (s && this.step) this.step.textContent = s[0];
    this.part(0);
    if (show) { await painted(); this.since = performance.now(); }
  }
  /** How much of this phase is done, 0..1. */
  part(f: number) { if (this.bar) this.bar.style.transform = `scaleX(${(FROM + (1 - FROM) * Math.min(1, (this.done + f * (STEPS[this.name]?.[1] ?? 0.3)) / this.sum)).toFixed(3)})`; }
  end() {
    if (!this.name) return;
    this.push(this.name, this.since, performance.now()); this.done += STEPS[this.name]?.[1] ?? 0.3; this.name = '';
  }
  finish() {
    this.end(); const total = performance.now(); this.times.push({ phase: 'ready', ms: Math.round(total), at: Math.round(total) });
    performance.mark('boot:ready');
    console.info(`[boot] ready in ${(total / 1000).toFixed(1)} s: ` + this.times.filter((t) => t.ms > 40 && t.phase !== 'ready').map((t) => `${t.phase} ${t.ms}`).join(', ') + ' ms');
  }
}
