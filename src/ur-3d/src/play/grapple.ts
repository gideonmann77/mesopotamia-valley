import type { Game, Npc, NpcId, System } from '../core/api';
import { flat } from './heat-util';
import type { HeatSystem } from './heat';
import { GRAB, Struggle } from './grapple-rules';

/**
 * One man's hand on him, and the other man coming (docs/v2/play.md §5 "Caught"): seized means by
 * two. A grab slows him; he tears loose by running and hammering at the keys, or by a shove;
 * if a second man gets there first, it is over.
 */
export class GrappleSystem implements System {
  readonly name = 'grapple';
  private game!: Game;
  private by: NpcId | null = null;
  private fight = new Struggle();
  private heldFor = 0;
  private secondFor = 0;
  private freeUntil = 0;
  private shoveIn = -1;
  private now = 0;

  constructor(private heat: HeatSystem) {}

  init(game: Game) {
    this.game = game;
    game.events.on('player-grabbed', (e) => this.grab(e.by));
    // However it is done, a shove or a blow opens his hand.
    game.events.on('npc-shoved', (e) => { if (e.npc === this.by && e.by === 'player') this.release('shoved'); });
    game.events.on('npc-struck', (e) => { if (e.npc === this.by && e.by === 'player') this.release('shoved'); });
  }

  private get free() { const m = this.game.player.mode; return m !== 'seized' && m !== 'cutscene' && m !== 'sleeping' && m !== 'down' && m !== 'swimming' && m !== 'boating'; }

  private grab(by: NpcId) {
    if (this.by !== null || this.now < this.freeUntil || this.heat.truce || this.heat.frozen || !this.free) return;
    if (this.heat.points <= 0 && !this.heat.record.length) return;
    this.by = by; this.fight = new Struggle(); this.heldFor = this.secondFor = 0; this.shoveIn = -1;
    this.tell();
    this.game.audio.play('thud', { at: this.game.player.position, volume: 0.6 });
  }

  private release(how: 'broke' | 'shoved' | 'lost') {
    const by = this.by, g = this.game;
    if (by === null) return;
    this.by = null; this.freeUntil = this.now + (how === 'lost' ? 0.4 : GRAB.cooldown);
    this.tell();
    if (how === 'broke') {
      g.npcs.loosen?.(by, GRAB.stagger);
      g.audio.play('swing', { at: g.player.position, volume: 0.6 });
    }
    g.events.emit('player-loose', { by, how });
  }
  private tell() {
    this.heat.seizing = this.by;
    this.heat.struggle = this.by === null ? null : { by: this.by, left: this.fight.left };
    this.game.player.hindered = this.by === null ? 1 : GRAB.pace;
  }

  fixedUpdate(dt: number) {
    this.now += dt;
    if (this.by === null) return;
    const g = this.game, p = g.player.position, n = g.npcs.get(this.by), input = g.input;
    const able = (q: Npc) => q.state !== 'down' && q.state !== 'stunned' && Math.abs(q.position.y - p.y) < 1.6;
    if (!n || !able(n) || flat(n.position, p) > GRAB.lost || !this.free || this.heat.truce || this.heat.frozen) return this.release('lost');
    this.heldFor += dt;

    const other = this.heat.chasers().find((q) => q.id !== this.by && able(q) && flat(q.position, p) <= GRAB.reach);
    this.secondFor = other ? this.secondFor + dt : 0;
    if (other && this.secondFor >= GRAB.second && this.heldFor >= GRAB.least) {
      this.by = null; this.freeUntil = this.now + GRAB.cooldown; this.tell();
      g.events.emit('player-seized', { by: other.id });
      return;
    }

    // The man behind him is out of reach of an ordinary shove: held, he need not turn round for it.
    if (input.pressed('throw')) this.shoveIn = 0.14;
    if (this.shoveIn > 0 && (this.shoveIn -= dt) <= 0) {
      const l = flat(n.position, p) || 1;
      g.npcs.shove(n.id, { x: (n.position.x - p.x) / l, y: 0, z: (n.position.z - p.z) / l }, 4.5);
      return;
    }
    const taps = Number(input.pressed('jump')) + Number(input.pressed('sprint'));
    if (this.fight.step(dt, input.down('sprint') && Math.hypot(input.move.x, input.move.y) > 0.3, taps)) return this.release('broke');
    this.tell();
  }
}
