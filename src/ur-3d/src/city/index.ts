import type { CityPlan, Game, System } from '../core/api';
import { readPlan } from './bake';
import { Placeholders, PLACEHOLDER_BUILDINGS } from './blocks-placeholder';
import { Ground } from './ground';
import { generatePlan } from './plan';
import { City } from './queries';

export const order = 20;
export function createSystems(): System[] { return [new CitySystem()]; }

/** The city everyone plays in comes ready made; any other seed, or a missing file, is laid out here and now. */
async function planOf(seed: number): Promise<CityPlan> {
  if (seed === 1740 && typeof fetch === 'function' && typeof location !== 'undefined') {
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}plan-1740.bin`);
      if (r.ok) return await readPlan(new Uint8Array(await r.arrayBuffer()));
    } catch (e) { console.warn('[city] no baked plan, making one:', e); }
  }
  return generatePlan(seed);
}

/** The city: plan, ground, water, bridges; the buildings are stand-ins until src/city/build. */
class CitySystem implements System {
  readonly name = 'city';
  private game!: Game;
  private ground!: Ground;

  async init(game: Game) {
    this.game = game;
    const q = Number(typeof location === 'undefined' ? NaN : new URLSearchParams(location.search).get('city') ?? NaN);
    const t0 = performance.now(), city = new City(await planOf(Number.isFinite(q) && q > 0 ? q : 1740)), t1 = performance.now();
    game.city = city;
    this.ground = new Ground(game, city);
    const t2 = performance.now();
    const standIns = PLACEHOLDER_BUILDINGS ? new Placeholders(game, city) : null;
    city.releasePlaceholders = (filter) => {
      const gone = new Set(city.plan.buildings.filter(filter).map((b) => b.id));
      standIns?.release((owner) => gone.has(owner));
    };
    city.releaseWorks = (what) => { if (what === 'wall') standIns?.releaseWall(); else this.ground.releaseBridges(); };
    console.info(`[city] plan ${(t1 - t0).toFixed(0)} ms, ground ${(t2 - t1).toFixed(0)} ms, stand-ins ${(performance.now() - t2).toFixed(0)} ms`);
  }
  fixedUpdate() { const p = this.game.player?.position; if (p) this.ground.footing(p.x, p.z); }
  update() { const c = this.game.camera.position; this.ground.settle(3); this.ground.update(c.x, c.z); }
}
