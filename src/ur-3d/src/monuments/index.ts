import type { Building, Game, System } from '../core/api';
import { Works } from './works';
import { ziggurat } from './ziggurat';

export const order = 24;
export function createSystems(): System[] { return [new Monuments()]; }

class Monuments implements System {
  readonly name = 'monuments';
  private works!: Works;
  private game!: Game;

  init(game: Game) {
    this.game = game;
    const t0 = performance.now(), w = (this.works = new Works(game)), { plan } = game.city, taken = new Set<number>();
    const z = plan.buildings.find((b) => b.kind === 'ziggurat');
    if (z) { w.add({ near: ziggurat(z), far: ziggurat(z, true), reach: 260 }, z.id); taken.add(z.id); }
    game.city.releasePlaceholders?.((b: Building) => taken.has(b.id));
    w.seal(); w.update(0, 0, 1, true);
    console.info(`[monuments] ${(performance.now() - t0).toFixed(0)} ms, ${w.colliders} colliders, ${w.placed.map((p) => p.mesh.name).length} works`);
  }
  update() { const c = this.game.camera.position; this.works.update(c.x, c.z); }
}
