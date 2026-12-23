import type { DynamicBody, PhysicsApi, ShapeDesc, Vec3 } from '../core/api';

/**
 * Which props have a body in the physics world. Thousands stand about the city; only the
 * nearest few dozen are real to the solver. The rest are a picture and a position.
 */
export const WAKE_RADIUS = 6;
export const SLEEP_RADIUS = 9;
export const CAP = 60;
/** Ones a chain reaction may add over the cap before it is refused. */
export const HARD_CAP = 90;

export interface Sleeper {
  readonly id: number;
  body: DynamicBody | null;
  /** Its middle. */
  p: Vec3;
  /** Fixed steps since it last moved. */
  rest: number;
}

export interface WakeHost<T extends Sleeper> {
  describe(t: T): { shape: ShapeDesc; mass: number; friction?: number; q: { x: number; y: number; z: number; w: number } };
  onWake?(t: T): void;
  onSleep?(t: T): void;
}

const d2 = (a: Vec3, b: Vec3) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;

export class WakeSet<T extends Sleeper> {
  readonly awake = new Map<number, T>();
  constructor(private physics: () => PhysicsApi, private host: WakeHost<T>, readonly cap = CAP, readonly hardCap = HARD_CAP) {}

  /** Give it a body. `push` lets a disturbance go over the soft cap. */
  wake(t: T, center: Vec3, push = false): boolean {
    if (t.body) return true;
    if (this.awake.size >= (push ? this.hardCap : this.cap) && !this.evict(center, d2(t.p, center))) return false;
    const s = this.host.describe(t);
    t.body = this.physics().addDynamic(s.shape, { x: t.p.x, y: t.p.y, z: t.p.z }, s.mass, { layer: 2, ref: t.id, part: 'prop' },
      { friction: s.friction ?? 0.75, restitution: 0.12, linearDamping: 0.15, angularDamping: 0.9 });
    t.body.setTransform(t.p, s.q);
    t.rest = 0;
    this.awake.set(t.id, t);
    this.host.onWake?.(t);
    return true;
  }

  /** Take the body away; the thing stays where it lies. */
  sleep(t: T) {
    if (!t.body) return;
    t.body.remove();
    t.body = null;
    this.awake.delete(t.id);
    this.host.onSleep?.(t);
  }

  /** Drop the farthest one at rest that is farther than `than`. */
  private evict(center: Vec3, than: number): boolean {
    let far: T | null = null, fd = than;
    for (const t of this.awake.values()) { const d = d2(t.p, center); if (d > fd && t.rest > 20) { fd = d; far = t; } }
    if (!far) return false;
    this.sleep(far);
    return true;
  }

  /**
   * Now and then: wake what the player is near, nearest first and what stands lowest first
   * at a tie; put to sleep what lies still and is well behind him. Things that are still
   * moving are left alone unless they are very far off.
   */
  manage(center: Vec3, near: Iterable<T>) {
    for (const t of [...this.awake.values()].sort((a, b) => b.p.y - a.p.y)) {
      const d = d2(t.p, center);
      if ((d > SLEEP_RADIUS ** 2 && t.rest > 30) || d > 60 ** 2) this.sleep(t);
    }
    const want = [...near].filter((t) => !t.body && d2(t.p, center) <= WAKE_RADIUS ** 2);
    want.sort((a, b) => d2(a.p, center) - d2(b.p, center));
    for (const t of want) if (!this.wake(t, center)) break;
  }
}
