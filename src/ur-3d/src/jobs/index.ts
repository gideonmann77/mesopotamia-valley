import type { Game, System } from '../core/api';
import { opening } from './defs/opening';
import { oath, tablet, witnesses } from './defs/partnership';
import { runaway } from './defs/runaway';
import { bricks } from './defs/bricks';
import { oil } from './defs/oil';
import { ransom } from './defs/ransom';
import { tin } from './defs/tin';
import { donkeys } from './defs/donkeys';
import { tavern } from './defs/tavern';
import { errands } from './defs/errands';
import type { JobDef } from './types';
import { JobsSystem } from './system';

export const order = 120;
export const JOBS: JobDef[] = [opening, tablet, runaway, bricks, oil, tin, ransom, tavern, donkeys, witnesses, oath];

class Boot extends JobsSystem {
  override init(game: Game) {
    super.init(game);
    if (typeof window === 'undefined') return;
    (window as any).__urJobs = {
      system: this,
      start: (id: string) => { this.abandon(); return this.start(id); },
      skipStep: (out?: string) => this.skip(out),
      /** Call once a step: plays the current step toward an exit. */
      autopilot: (out?: string) => this.autoplay(out),
      step: () => this.run?.step ?? null,
      vars: () => this.run?.vars ?? null,
    };
  }
}

export function createSystems(): System[] {
  // The other modules' playtests drive an empty morning: with ?tool=1 the opening waits to be asked for.
  const q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
  return [new Boot({ defs: JOBS, errands, opening: q.has('tool') && !q.has('opening') ? null : opening.id })];
}
