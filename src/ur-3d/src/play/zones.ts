import type { Building, CityApi, Game, Npc, System, Vec3 } from '../core/api';

/**
 * Where the player may not be (docs/v2/play.md §5): house courts, private roofs by night, the
 * closed parts of the precinct. This only says what he is doing; the people decide who saw it.
 */
export interface Zone { kind: 'trespass' | 'sacrilege'; building: number; part: 'court' | 'inside' | 'roof' | 'stair' | 'stage' | 'ground' }

/** Seconds he may be there before it counts: cutting across a court is forgiven. */
const GRACE = 2.5;
/** A doorkeeper's warning gives him this long to turn back. */
const WARNED = 3;
/** Gone this long, the next visit is a new one. */
const REARM = 30;
const EVERY = 15; // steps: 4 Hz
/** How far eyes are looked for; the people module has the last word. */
const EYES = 45;
/** This far inside the outer face of the wall is still only the doorway. */
const SILL = 0.7;

export function classifyAt(city: CityApi, p: Vec3, night: boolean): Zone | null {
  const said = city.zoneAt?.(p);
  if (said === 'open') return null;
  const i = city.buildingAt(p.x, p.z), b = city.plan.buildings[i];
  if (said === 'closed') return { kind: 'sacrilege', building: i, part: 'ground' };
  if (!b || b.kind === 'ziggurat') return onZiggurat(city, p);
  if (i === city.plan.home || b.ruined || b.kind === 'ruin' || b.access === 'public' || b.kind === 'chapel') return null;
  const roof = p.y > b.baseY + b.height - 0.4, dx = p.x - b.x, dz = p.z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot);
  const x = dx * c - dz * s, z = dx * s + dz * c;
  const k = b.court, court = !!k && Math.abs(x - k.ox) < k.hx && Math.abs(z - k.oz) < k.hz;
  if (!roof && !court && (Math.abs(x) > b.hx - SILL || Math.abs(z) > b.hz - SILL)) return null;
  const part = roof ? 'roof' : court ? 'court' : 'inside';
  // The quarter's own temples stand open to those who come to pray, by day.
  if (b.access === 'sacred') return b.district === 'precinct' || night ? { kind: 'sacrilege', building: i, part } : null;
  return roof && !night ? null : { kind: 'trespass', building: i, part };
}

/** Its stairs run out in front of it (bible §2.1), beyond the footprint the plan knows. */
function onZiggurat(city: CityApi, p: Vec3): Zone | null {
  const b = zigguratOf(city);
  if (!b || p.y < b.baseY + 0.9) return null;
  const dx = p.x - b.x, dz = p.z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot), x = dx * c - dz * s, z = dx * s + dz * c;
  if (Math.abs(x) <= b.hx && Math.abs(z) <= b.hz) return { kind: 'sacrilege', building: b.id, part: 'stage' };
  const middle = Math.abs(x) < 5 && z < 0 && z > -b.hz - 36, sides = Math.abs(x) < b.hx + 1.5 && z < 0 && z > -b.hz - 4.5;
  return middle || sides ? { kind: 'sacrilege', building: b.id, part: 'stair' } : null;
}
const zig = new WeakMap<object, Building | null>();
function zigguratOf(city: CityApi): Building | null {
  let b = zig.get(city.plan);
  if (b === undefined) zig.set(city.plan, (b = city.plan.buildings.find((q) => q.kind === 'ziggurat') ?? null));
  return b;
}

interface Visit { zone: Zone; since: number; left: number; warned: number; done: boolean; at: Vec3 }

export class ZonesSystem implements System {
  readonly name = 'zones';
  private game!: Game;
  private t = 0;
  private now = 0;
  private visits = new Map<number, Visit>();

  init(game: Game) {
    this.game = game;
    // Judged, or woken in his bed: the slate is clean.
    game.events.on('player-respawned', () => this.visits.clear());
    game.events.on('game-loaded', () => this.visits.clear());
  }

  /** Where he is now, if he should not be. */
  current: Zone | null = null;

  fixedUpdate(dt: number) {
    this.now += dt;
    if (++this.t % EVERY) return;
    const g = this.game, pl = g.player, m = pl.mode;
    const free = m !== 'seized' && m !== 'cutscene' && m !== 'sleeping' && m !== 'down';
    const z = (this.current = free ? classifyAt(g.city, pl.position, g.clock.isNight()) : null);
    for (const [id, v] of this.visits) {
      if (z?.building === id) continue;
      if (v.left < 0) {
        v.left = this.now;
        // Nobody came while he was there. The deed was done all the same.
        if (!v.done && free && this.now - v.since > GRACE && !v.warned) this.tell(v);
      }
      if (this.now - v.left > REARM) this.visits.delete(id);
    }
    if (!z) return;
    let v = this.visits.get(z.building);
    if (!v) this.visits.set(z.building, (v = { zone: z, since: this.now, left: -1, warned: 0, done: false, at: pl.position }));
    if (v.left >= 0) { v.left = -1; if (!v.done) { v.since = this.now; v.warned = 0; } }
    v.zone = z; v.at = { x: pl.position.x, y: pl.position.y, z: pl.position.z };
    if (v.done) return;
    if (z.kind === 'sacrilege' && !v.warned) {
      const k = this.keeper();
      // He hears the step on the brick and turns round: heads go to the noise.
      if (k) { g.events.emit('noise', { at: { ...pl.position }, radius: 16, kind: 'step' }); g.npcs.say(k.id, "Stand back. This is the god's house.", { shout: true }); v.warned = this.now; return; }
    }
    if (this.now - (v.warned || v.since) < (v.warned ? WARNED : GRACE)) return;
    if (this.eyes()) this.tell(v);
  }

  private tell(v: Visit) {
    v.done = true;
    const n = this.game.npcs, b = this.game.city.plan.buildings[v.zone.building];
    const home = v.zone.kind === 'trespass' ? n.residentsOf?.(v.zone.building) ?? [] : [];
    const victim = home.find((a) => a.active && !a.indoors) ?? home[0];
    this.game.events.emit('crime', { kind: v.zone.kind, at: v.at, ...(victim ? { victim: victim.id } : {}), what: b?.name ?? (v.zone.part === 'roof' ? 'another man\'s roof' : 'another man\'s house') });
  }

  private eyes(): boolean {
    const g = this.game, p = g.player.position;
    return g.npcs.near(p, EYES, (n) => n.active && g.npcs.canSee(n.id, p, g.player.visibility ?? 1)).length > 0;
  }
  /** One who keeps the door, near enough to speak to him. */
  private keeper(): Npc | null {
    const g = this.game, p = g.player.position;
    return g.npcs.near(p, 16, (n) => n.active && (n.role === 'watch' || n.role === 'soldier' || n.role === 'priest') && n.state !== 'down' && n.state !== 'chasing' && Math.abs(n.position.y - p.y) < 7)[0] ?? null;
  }
}
