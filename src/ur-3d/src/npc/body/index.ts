import type { Game } from '../../core/api';
import type { Bodies } from './api';
import { parsePeople } from './data';
import { Crowd, loadAtlas } from './crowd';

/**
 * People: real bodies, clothed and animated (docs/v2/README.md "The city is alive").
 * One loader, one crowd; the npc module and the player's third-person view both use this.
 */
let shared: Promise<Bodies> | null = null, owner: Game | null = null;

export function createBodies(game: Game): Promise<Bodies> {
  if (shared && owner === game) return shared;
  owner = game;
  return (shared = (async () => {
    const base = import.meta.env.BASE_URL + 'models/';
    const [ab, atlas] = await Promise.all([
      fetch(base + 'people.bin').then((r) => { if (!r.ok) throw new Error('people.bin: ' + r.status); return r.arrayBuffer(); }),
      loadAtlas(base),
    ]);
    return new Crowd(game, parsePeople(ab), atlas);
  })());
}
export { BodyDemo } from './demo';
