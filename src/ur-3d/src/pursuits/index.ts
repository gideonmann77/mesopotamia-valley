import type { Game, Lead, System } from '../core/api';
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

  init(game: Game) { for (const p of this.parts) p.init(game); game.ui.leads?.('pursuits', () => this.leads(game)); }
  /** What can be done near him without being asked: a drink, a game, a race, a climb, and what is still lying about here. */
  private leads(g: Game): Lead[] {
    const me = g.player.position, h = g.clock.hour, here = g.city.districtAt(me.x, me.z), day = h > 7 && h < 18, out: Lead[] = [];
    for (const b of g.city.plan.buildings) if (b.kind === 'tavern' && b.doors[0]) out.push({ id: `tavern.${b.id}`, kind: 'tavern', title: b.name ?? 'A tavern', note: 'beer, news and a wrestler', at: { x: b.doors[0].x, y: b.baseY, z: b.doors[0].z } });
    const raced = this.race.squares.map((s) => ({ x: s.x, z: s.z }));
    for (const a of g.city.anchors('game_board')) {
      if (a.building !== undefined) continue; // those in taverns go with the tavern
      if (day) out.push({ id: `game.${a.id}`, kind: 'game', title: 'A board of twenty squares', at: { x: a.x, y: a.y, z: a.z } });
    }
    if (day) raced.forEach((s, i) => out.push({ id: `race.${i}`, kind: 'race', title: 'The lads who race', note: 'round the block for a pot of barley', at: { x: s.x, y: g.city.heightAt(s.x, s.z), z: s.z } }));
    const views = this.views.left, v = views.filter((q) => g.city.districtAt(q.x, q.z) === here), finds = this.finds.leftIn(here);
    if (v.length) out.push({ id: `view.${v[0]!.id}`, kind: 'view', title: 'A high place to climb', note: `${v.length} not yet climbed here`, at: { x: v[0]!.x, y: v[0]!.y, z: v[0]!.z } });
    if (finds) out.push({ id: 'finds', kind: 'count', title: `${finds} lost ${finds === 1 ? 'thing' : 'things'} still to find here`, note: 'on roofs, in mud, under bridges: listen for the string' });
    return out;
  }
  fixedUpdate(dt: number) { for (const p of this.parts) p.fixed(dt); }
  update(dt: number) { for (const p of this.parts) p.frame?.(dt); }
}
