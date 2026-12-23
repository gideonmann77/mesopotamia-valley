import type { Game, System } from '../core/api';
import { buildPlaceholders, PLACEHOLDER_BUILDINGS } from './blocks-placeholder';
import { Ground } from './ground';
import { generatePlan } from './plan';
import { City } from './queries';

export const order = 20;
export function createSystems(): System[] { return [new CitySystem()]; }

/** The city: plan, ground, water, bridges; the buildings are stand-ins until src/city/build. */
class CitySystem implements System {
  readonly name = 'city';
  private game!: Game;
  private ground!: Ground;

  init(game: Game) {
    this.game = game;
    const q = Number(typeof location === 'undefined' ? NaN : new URLSearchParams(location.search).get('city') ?? NaN);
    const t0 = performance.now(), city = new City(generatePlan(Number.isFinite(q) && q > 0 ? q : 1740)), t1 = performance.now();
    game.city = city;
    this.ground = new Ground(game, city);
    const t2 = performance.now();
    if (PLACEHOLDER_BUILDINGS) buildPlaceholders(game, city);
    console.info(`[city] plan ${(t1 - t0).toFixed(0)} ms, ground ${(t2 - t1).toFixed(0)} ms, stand-ins ${(performance.now() - t2).toFixed(0)} ms`);
  }
  update() { const c = this.game.camera.position; this.ground.update(c.x, c.z); }
}
