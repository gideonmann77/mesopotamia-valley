import type { Game, PropKind, System } from '../core/api';
import { beforeEyes } from './heat-util';

/** What a mouthful does: health, and how much beer is in it. */
const FARE: Partial<Record<PropKind, { verb: string; name: string; health: number; beer?: number }>> = {
  bread: { verb: 'Eat', name: 'the bread', health: 15 },
  dates: { verb: 'Eat', name: 'the dates', health: 15 },
  fish: { verb: 'Eat', name: 'the fish', health: 18 },
  onions: { verb: 'Eat', name: 'the onions', health: 6 },
  beer_jug: { verb: 'Drink', name: 'the beer', health: 10, beer: 1 },
};
/** Food that goes into the bag rather than the hands. */
const BAG: Record<string, { verb: string; name: string; health: number; beer?: number }> = {
  'item.bread': { verb: 'Eat', name: 'some bread', health: 15 },
  'item.grilled_fish': { verb: 'Eat', name: 'a fish', health: 18 },
  'item.stew': { verb: 'Eat', name: 'the stew', health: 22 },
  'item.onions': { verb: 'Eat', name: 'an onion', health: 6 },
  'item.beer_bowl': { verb: 'Drink', name: 'a bowl of beer', health: 8, beer: 0.5 },
};
const SOBER_SECONDS = 90;

/** Food, drink and their small effects (docs/v2/play.md §6). There is no hunger. */
export class NeedsSystem implements System {
  readonly name = 'needs';
  private game!: Game;
  private tipsy = 0;
  private warmed = new Set<number>();

  init(game: Game) {
    this.game = game;
    game.events.on('day-started', () => this.warmed.clear());
    game.interact.add({
      id: 'needs:hand', radius: 2, priority: -0.8, hold: 0.4,
      position: () => beforeEyes(game),
      prompt: () => {
        const h = game.props.held, f = h && FARE[h.kind];
        return f ? `${f.verb} ${f.name}${h.owner !== null ? ' (not paid for)' : ''}` : null;
      },
      onUse: () => {
        const h = game.props.held, f = h && FARE[h.kind];
        if (!h || !f) return;
        // Eating what is still the stallholder's is the end of any chance to pay for it.
        if (h.owner !== null) game.events.emit('crime', { kind: 'theft', at: { ...game.player.position }, value: h.value, victim: h.owner, what: f.name });
        game.props.remove(h.id);
        this.take(f);
      },
    });
    game.interact.add({
      id: 'needs:bag', radius: 2, priority: -0.95, hold: 0.4,
      position: () => beforeEyes(game),
      // Offered only when it would do him good, so that it does not nag.
      prompt: () => { const f = game.player.health < 70 && !game.props.held && this.fromBag(); return f ? `${f.fare.verb} ${f.fare.name}` : null; },
      onUse: () => { const f = this.fromBag(); if (f && game.wallet.take(f.id, 1)) this.take(f.fare); },
    });
  }

  private fromBag() {
    for (const [id, fare] of Object.entries(BAG)) if (this.game.wallet.has(id)) return { id, fare };
    return null;
  }

  private take(f: { health: number; beer?: number }) {
    const g = this.game;
    g.player.health = Math.min(100, g.player.health + f.health);
    g.player.restoreStamina?.();
    g.audio.play(f.beer ? 'drink' : 'eat', { at: g.player.position });
    if (!f.beer) return;
    this.tipsy = Math.min(1, this.tipsy + 0.35 * f.beer);
    const p = g.player.position, b = g.city.plan.buildings[g.city.buildingAt(p.x, p.z)];
    const tavern = b?.kind === 'tavern' || g.city.buildingsNear(p.x, p.z, 14).some((x) => x.kind === 'tavern');
    if (!tavern) return;
    for (const n of g.npcs.near(p, 8) ?? []) {
      if (this.warmed.has(n.id)) continue;
      this.warmed.add(n.id);
      n.regard = Math.min(100, n.regard + 5);
    }
  }

  fixedUpdate(dt: number) {
    if (this.tipsy <= 0) return;
    this.tipsy = Math.max(0, this.tipsy - dt / SOBER_SECONDS);
    const p = this.game.player;
    if ('tipsy' in p) p.tipsy = this.tipsy;
  }
}
