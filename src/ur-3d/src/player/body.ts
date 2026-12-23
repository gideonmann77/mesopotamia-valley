import type { Game, Looks, PlayerApi, PlayerMode, PropKind, Vec3 } from '../core/api';
import { approach, wrapAngle } from './motion';

/** The people's bodies are shared: he is one figure more in the same crowd. Loaded when first wanted. */
type Crowd = Awaited<ReturnType<typeof import('../npc/body')['createBodies']>>;
type BodyHandle = ReturnType<Crowd['create']>;
type AnimName = Parameters<BodyHandle['setAnim']>[0];

/** What an onlooker can tell of him; from it follows what the figure does. */
export interface BodyLook {
  mode: PlayerMode;
  motion: NonNullable<PlayerApi['motion']>['kind'];
  /** Over the ground, m/s; `up` is how fast he rises. */
  speed: number; up: number;
  grounded: boolean; crouching: boolean; sprinting: boolean;
  holding: PropKind | null;
  /** The boat's way through the water. */
  way?: number;
}
export interface BodyAnim { name: AnimName; speed: number; once?: boolean; fade?: number }

export function bodyAnim(b: BodyLook): BodyAnim {
  const fixed: Partial<Record<PlayerMode, BodyAnim>> = {
    down: { name: 'down', speed: 1 }, sleeping: { name: 'sleep', speed: 1 }, riding: { name: 'ride', speed: 1 },
    boating: { name: 'pole', speed: 0.5 + Math.min(1.2, Math.abs(b.way ?? 0) * 0.5) }, seized: { name: 'idle', speed: 1 }, cutscene: { name: 'idle', speed: 1 },
  };
  const f = fixed[b.mode];
  if (f) return f;
  if (b.mode === 'swimming') return { name: 'swim', speed: 0.5 + Math.min(1, b.speed / 2.4) };
  if (b.mode === 'climbing' || b.mode === 'ladder') return { name: 'climb', speed: Math.abs(b.up) < 0.05 && b.speed < 0.05 ? 0 : Math.max(0.6, Math.hypot(b.up, b.speed) / 1.6) };
  const stick = b.holding === 'stick' || b.holding === 'oar', load = b.holding !== null && !stick;
  switch (b.motion) {
    case 'mantle': return { name: 'climb', speed: 1.6, fade: 0.08 };
    case 'vault': return { name: 'sprint', speed: 0.7, fade: 0.08 };
    case 'roll': return { name: 'cower', speed: 2, fade: 0.06 };
    case 'stumble': return { name: 'stumble', speed: 1.4, once: true };
    case 'strike': return { name: b.holding ? 'strike' : 'punch', speed: 1.3, once: true };
    case 'shove': return { name: 'punch', speed: 1.1, once: true };
  }
  if (b.mode === 'sliding' || b.crouching) return { name: 'cower', speed: 1, fade: 0.12 };
  if (!b.grounded) return { name: load ? 'carry_walk' : 'sprint', speed: 0.25, fade: 0.12 };
  if (b.speed < 0.3) return { name: load ? 'carry_idle' : 'idle', speed: 1 };
  if (load && !b.sprinting) return { name: 'carry_walk', speed: b.speed / 1.35 };
  if (b.sprinting && b.speed > 5) return { name: 'sprint', speed: b.speed / 6 };
  return b.speed > 2.4 ? { name: 'run', speed: b.speed / 3.8 } : { name: 'walk', speed: b.speed / 1.35 };
}

/** Nūr-Sîn (docs/world/protagonist.md): a merchant's son of about thirty-two in a fringed robe of plain wool. */
export const HIM: Looks = { sex: 'm', age: 'adult', build: 'medium', beard: 'short', hair: 'short', dress: 'fringed_robe', headgear: 'none', cloth: 0xcdb88f, trim: 0x6b4a33, skin: 0.55 };

/** The figure in third person. Made once the people's bodies are there; drawn only when the camera is behind him. */
export class PlayerBody {
  private h: BodyHandle | null = null;
  private asked = false;
  private last: BodyAnim | null = null; private lastT = 0;
  private yaw = 0; private fresh = true;

  constructor(private game: Game) {}

  /** `yaw` is where he looks, `turn` where he goes or what he clings to (null: as he stands). */
  draw(dt: number, show: boolean, at: Vec3, look: BodyLook, t: number, yaw: number, turn: number | null) {
    if (!this.h) { if (show) this.make(); return; }
    this.h.setVisible(show);
    if (!show) { this.fresh = true; return; }
    const acting = look.motion === 'strike' || look.motion === 'shove', want = acting ? yaw : turn;
    if (this.fresh) { this.yaw = want ?? yaw; this.fresh = false; this.last = null; }
    if (want !== null) this.yaw += wrapAngle(want - this.yaw) * (1 - approach(1, 0, acting ? 30 : 13, dt));
    this.h.setTransform(at.x, at.y, at.z, this.yaw);
    const a = bodyAnim(look), l = this.last;
    // A second blow begins before the first figure is done with.
    if (!l || l.name !== a.name || Math.abs(l.speed - a.speed) > 0.1 || (a.once && t < this.lastT)) this.h.setAnim(a.name, { speed: a.speed, once: a.once, fade: a.fade ?? 0.15 });
    this.last = a; this.lastT = t;
    if (!this.game.system('npcs')) this.bodies?.update(dt); // else the people's module does it
  }
  private bodies: { update(dt: number): void } | null = null;

  /** Ask for it early: the first look from behind should not wait. */
  make() {
    if (this.asked) return;
    this.asked = true;
    void import('../npc/body').then((m) => m.createBodies(this.game)).then((b) => { this.bodies = b; this.h = b.create(HIM, 1740); this.h.setVisible(false); })
      .catch((e) => console.warn('[player] no body in third person:', e));
  }
}
