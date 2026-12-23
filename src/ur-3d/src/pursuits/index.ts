import type { Game, System } from '../core/api';
import { Finds } from './finds';
import { CastNet } from './fishing';
import { PotRange } from './range';
import { Footraces } from './race';
import { Sling } from './sling';
import { Squares } from './squares';
import { Taverns } from './tavern';
import type { Part } from './util';
import { Viewpoints } from './viewpoints';

/** What there is to do in the free city when nobody has asked for anything (docs/v2/README.md "The free city"). */
export const order = 115;
export function createSystems(): System[] { return [new Pursuits()]; }

export class Pursuits implements System {
  readonly name = 'pursuits';
  // Named, so that the tools can reach them: `__ur.game.system('pursuits').squares`.
  readonly sling = new Sling();
  readonly finds = new Finds(this.sling);
  readonly squares = new Squares();
  readonly views = new Viewpoints();
  readonly tavern = new Taverns();
  readonly race = new Footraces();
  readonly range = new PotRange(this.sling);
  readonly net = new CastNet();
  private parts: Part[] = [this.sling, this.finds, this.squares, this.views, this.tavern, this.race, this.range, this.net];

  init(game: Game) { for (const p of this.parts) p.init(game); }
  fixedUpdate(dt: number) { for (const p of this.parts) p.fixed(dt); }
  update(dt: number) { for (const p of this.parts) p.frame?.(dt); }
}
