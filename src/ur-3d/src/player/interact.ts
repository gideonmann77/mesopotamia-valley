import { Layer, type Game, type Interactable, type InteractApi, type Vec3 } from '../core/api';
import { interactScore } from './motion';

const posOf = (i: Interactable): Vec3 => (typeof i.position === 'function' ? i.position() : i.position);

/** The E key: which thing is offered, tap or hold (docs/v2/play.md §1, §10). */
export class Interact implements InteractApi {
  private items = new Map<string, Interactable>();
  current: Interactable | null = null;
  holdProgress = 0;
  private spent = false;
  private tick = 0;

  constructor(private game: Game) {}
  add(i: Interactable) { this.items.set(i.id, i); }
  remove(id: string) {
    const it = this.items.get(id);
    this.items.delete(id);
    if (it && this.current === it) { this.current = null; this.holdProgress = 0; }
  }

  private score(i: Interactable, eye: Vec3, look: Vec3): number {
    const p = posOf(i);
    const r = i.radius ?? 2.2;
    const dx = p.x - eye.x, dz = p.z - eye.z;
    const h = Math.hypot(dx, dz);
    if (h > r) return -1;
    // Reach is from the body's whole height: a thing on the ground is as near as one at the chest.
    const dy = Math.max(0, p.y - eye.y, eye.y - 1.6 - p.y);
    const distance = Math.hypot(h, dy);
    // Mostly the compass direction, with some weight on looking up or down at it.
    const l3 = Math.hypot(dx, p.y - eye.y, dz) || 1;
    const f3 = (dx * look.x + (p.y - eye.y) * look.y + dz * look.z) / l3;
    const lh = Math.hypot(look.x, look.z) || 1;
    const fh = h < 0.05 ? 1 : (dx * look.x + dz * look.z) / (h * lh);
    const away = Math.acos(Math.max(-1, Math.min(1, f3))) - Math.atan2(i.size ?? 0.15, l3);
    return interactScore({ off: Math.max(0, away) * 180 / Math.PI, aim: i.aim, distance, radius: r, facing: fh * 0.5 + f3 * 0.5 + 0.1, priority: i.priority ?? 0, current: i === this.current });
  }

  private clear(eye: Vec3, p: Vec3): boolean {
    const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z, d = Math.hypot(dx, dy, dz);
    if (d < 0.6) return true;
    const hit = this.game.physics.raycast(eye, { x: dx, y: dy, z: dz }, d, Layer.World);
    // A donkey's own body does not hide him, nor the rope he is tied by.
    return !hit || hit.distance > d - 0.5 || hit.tag?.part === 'beast';
  }

  /** One fixed step. Returns true if E was taken by something. */
  step(dt: number, eye: Vec3, look: Vec3, enabled: boolean): boolean {
    const input = this.game.input;
    if (!enabled) { this.current = null; this.holdProgress = 0; return false; }
    if (this.tick++ % 4 === 0 || (this.current && !this.items.has(this.current.id)) || input.pressed('use')) this.choose(eye, look);
    if (!input.down('use')) { this.spent = false; this.holdProgress = 0; }
    const c = this.current;
    if (!c) return false;
    if (!c.hold) {
      if (input.pressed('use')) { this.spent = true; c.onUse(); return true; }
      return false;
    }
    if (input.down('use') && !this.spent) {
      this.holdProgress = Math.min(1, this.holdProgress + dt / c.hold);
      if (this.holdProgress >= 1) { this.spent = true; this.holdProgress = 0; c.onUse(); }
      return true;
    }
    return input.pressed('use');
  }

  private choose(eye: Vec3, look: Vec3) {
    let best: Interactable | null = null, bestScore = 0;
    for (const i of this.items.values()) {
      const s = this.score(i, eye, look);
      if (s <= bestScore || i.prompt() === null || !this.clear(eye, posOf(i))) continue;
      best = i; bestScore = s;
    }
    if (best !== this.current) { this.current = best; this.holdProgress = 0; }
  }
}
