import type { CrimeEvent, NpcId, NpcRole, Vec2 } from '../core/api';

/** The rules of heat (docs/v2/play.md §5), with no game attached. All numbers of the table live here. */

/** Lowest points of each level 0..5. */
export const LEVEL_FLOOR = [0, 10, 25, 50, 90, 140] as const;
export const DROP_SECONDS = 30;
export const FAST_DECAY = 3;
/** Points stop here, so that a rampage does not take all night to live down. */
export const MAX_POINTS = 200;

export function levelOf(points: number): number {
  let l = 0;
  for (let i = 1; i < LEVEL_FLOOR.length; i++) if (points >= LEVEL_FLOOR[i]!) l = i;
  return l;
}
/** Highest whole number of points in a level. */
export const bandTop = (level: number) => (level >= 5 ? Infinity : LEVEL_FLOOR[level + 1]! - 1);
export const searchSeconds = (level: number) => 25 + 10 * level;

// ── what was done ──

/** A crime as the judges and the table see it. */
export type Offence =
  | 'theft' | 'temple_theft' | 'damage' | 'shove' | 'strike' | 'strike_watch'
  | 'animal_theft' | 'boat_theft' | 'trespass' | 'sacrilege' | 'evading' | 'smuggling';

export interface CrimeContext {
  victimRole?: NpcRole | null;
  /** It happened in a temple's building, or the thing was a temple's. */
  sacred?: boolean;
}

export function classify(e: CrimeEvent, ctx: CrimeContext = {}): Offence {
  switch (e.kind) {
    case 'theft': return ctx.sacred || ctx.victimRole === 'priest' ? 'temple_theft' : 'theft';
    case 'sacrilege': return (e.value ?? 0) > 0 ? 'temple_theft' : 'sacrilege';
    case 'trespass': return ctx.sacred ? 'sacrilege' : 'trespass';
    case 'assault': return ctx.victimRole === 'watch' || ctx.victimRole === 'soldier' ? 'strike_watch' : 'strike';
    default: return e.kind;
  }
}

export function pointsFor(o: Offence, value = 0): number {
  switch (o) {
    case 'shove': return 4;
    case 'trespass': return 5;
    case 'damage': return 6;
    case 'evading': return 8;
    case 'theft': case 'smuggling': return 10 + Math.max(0, value) / 36;
    case 'strike': return 15;
    case 'animal_theft': case 'boat_theft': return 20;
    case 'sacrilege': return 25;
    case 'strike_watch': return 30;
    case 'temple_theft': return 40;
  }
}

/** What the record keeps for the judges. */
export interface HeatRecord extends CrimeEvent { offence?: Offence; witness?: NpcId }

// ── the meter ──

export class HeatMeter {
  points = 0;
  record: HeatRecord[] = [];
  private search = 0;
  private cool = 0;
  private searched = false;
  /** Length of the search just finished, while its first drop is still to come. */
  private lead = 0;

  get level() { return levelOf(this.points); }

  /** Direct points; anything added means the cry has just been raised, so the search starts over. */
  add(points: number) {
    // While they still search for him a matter may lose weight, but the level only climbs: it goes down by the clock (`update`), or is closed (`clear`).
    const least = points < 0 && this.searching ? LEVEL_FLOOR[this.level]! : 0;
    this.points = Math.min(MAX_POINTS, Math.max(least, this.points + points));
    this.restart();
  }
  witness(e: HeatRecord, points: number) { this.record.push(e); this.add(points); }
  /** What has been made good is struck out, if nobody has been sent for yet. True if anything was. */
  withdraw(which: (r: HeatRecord) => boolean, worth: (r: HeatRecord) => number): boolean {
    const gone = this.level < 2 ? this.record.filter(which) : [];
    if (!gone.length) return false;
    this.record = this.record.filter((r) => !gone.includes(r));
    this.points = Math.max(0, this.points - gone.reduce((n, r) => n + worth(r), 0));
    if (!this.record.length) this.clear();
    return true;
  }
  clear() { this.points = 0; this.record = []; this.restart(); }

  private restart() { this.search = 0; this.cool = 0; this.searched = false; this.lead = 0; }

  update(dt: number, seen: boolean, fast: boolean) {
    if (this.points <= 0) return;
    if (seen) { this.restart(); return; }
    const level = this.level;
    if (level > 0 && !this.searched) {
      this.search += dt;
      if (this.search < searchSeconds(level)) return;
      this.searched = true; this.lead = searchSeconds(level);
      return;
    }
    this.cool += dt * (fast ? FAST_DECAY : 1);
    if (this.cool < DROP_SECONDS) return;
    this.cool = 0; this.lead = 0;
    if (level > 0) this.points = bandTop(level - 1);
    else this.clear();
  }

  /** True while they are still going over the ground where he was last seen. */
  get searching() { return this.level > 0 && !this.searched; }

  /** 0..1 toward the next drop. */
  get cooling() {
    const level = this.level;
    if (level === 0) return 0;
    if (!this.searched) return this.search / (searchSeconds(level) + DROP_SECONDS);
    return Math.min(1, (this.lead + this.cool) / (this.lead + DROP_SECONDS));
  }

  toJSON() { return { points: this.points, record: this.record }; }
  fromJSON(d: any) {
    this.clear();
    this.points = Math.min(MAX_POINTS, Math.max(0, Number(d?.points) || 0));
    this.record = Array.isArray(d?.record) ? d.record : [];
  }
}

// ── bribes, pursuit ──

export const BRIBE_REACH = 3.5;
export const bribePrice = (level: number) => 20 * level * level;

export function canBribe(o: { level: number; role: NpcRole; distance: number; seizing: boolean; grains: number }): boolean {
  return o.level >= 1 && o.level <= 3 && o.role === 'watch' && !o.seizing
    && o.distance <= BRIBE_REACH && o.grains >= bribePrice(o.level);
}

export interface Roster { role: 'watch' | 'soldier'; count: number; /** How many of them go to cut him off. */ ahead: number }

export function rosterFor(level: number): Roster {
  if (level >= 5) return { role: 'soldier', count: 8, ahead: 3 };
  if (level === 4) return { role: 'soldier', count: 8, ahead: 3 };
  if (level === 3) return { role: 'watch', count: 5, ahead: 2 };
  if (level === 2) return { role: 'watch', count: 3, ahead: 0 };
  return { role: 'watch', count: 0, ahead: 0 };
}

/** Moving faster than a walk, and away from the man who called. */
export function isEvading(me: Vec2, vel: Vec2, caller: Vec2): boolean {
  const speed = Math.hypot(vel.x, vel.z);
  if (speed < 5) return false;
  const dx = me.x - caller.x, dz = me.z - caller.z, d = Math.hypot(dx, dz) || 1;
  return (vel.x * dx + vel.z * dz) / (speed * d) > 0.3;
}

/**
 * Hidden, as opposed to merely crouching or out at night: in reeds or a crowd, which halve
 * `visibility` once more (player module). Thresholds sit just above those products.
 */
export function isHidden(visibility: number, crouching: boolean, daylight: number): boolean {
  const cover = daylight > 0.35 ? 0.51 : 0.28;
  return visibility <= (crouching ? cover / 2 : cover);
}
