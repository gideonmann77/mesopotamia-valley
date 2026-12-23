import { Layer, type CharacterBody, type MoveResult, type PhysicsApi, type Vec3 } from '../core/api';
import { T } from './tuning';

const SKIN = 0.02, PROBE = 0.27, DOWN: Vec3 = { x: 0, y: -1, z: 0 };

/**
 * Moving the capsule. Rapier's character controller does the sliding and the stepping up,
 * but on its own it now and then refuses a step for no reason and sinks a few centimetres
 * (up to 0.25 m) into flat ground when told to press down or snap. So on the ground it is
 * only asked to move sideways; the height comes from a sphere swept down under the body.
 */
export class Mover {
  constructor(private ph: PhysicsApi, readonly body: CharacterBody) {}

  private feetY() { return this.body.position.y - this.body.height / 2; }

  /** The floor the round foot of the capsule would rest on, looking `below` metres under the feet. */
  private floor(below: number) {
    const p = this.body.position, y0 = this.feetY() + 0.62;
    const hit = this.ph.spherecast({ x: p.x, y: y0, z: p.z }, PROBE, DOWN, 0.62 - PROBE + below, Layer.World | Layer.Prop);
    if (!hit || hit.distance < 1e-4) return null;
    return { y: y0 - hit.distance - PROBE, steep: Math.abs(hit.normal.y) < 0.6, tag: hit.tag };
  }

  /** Height of the flat floor under a point, seen from knee height, or null. */
  private flat(x: number, z: number, fromY: number, down: number) {
    const hit = this.ph.raycast({ x, y: fromY, z }, DOWN, down, Layer.World);
    return hit && hit.distance > 1e-4 && hit.normal.y > 0.6 ? hit.point.y : null;
  }

  private rest(below: number, r: MoveResult): boolean {
    const y = this.feetY(), p = this.body.position;
    const f = this.floor(below);
    // Shape casts against very large boxes sometimes miss or mislead; a plain ray does not.
    const under = this.flat(p.x, p.z, y + 0.5, 0.5 + Math.max(below, T.stepUp + 0.05));
    let to: number | null = null;
    if (f && (!f.steep || under !== null)) to = f.y;       // steep but floor near: the edge of a kerb or stair
    if (under !== null && under - y <= 0.36 && (to === null || to < under - 0.01 || to > under + T.stepUp + 0.05)) {
      to = y - under <= below ? under : null;
    }
    if (to === null) return false;
    const lift = to + SKIN - y;
    if (lift > 0.36 || lift < -below - 0.1) return false;
    if (Math.abs(lift) > 1e-4) this.body.setPosition({ x: p.x, y: p.y + lift, z: p.z });
    if (f) r.ground = f.tag;
    r.grounded = true;
    return true;
  }

  /** Lift, go on, set down: for a kerb or stair in the way. */
  private stepUp(start: Vec3, dx: number, dz: number, len: number, got: number, r: MoveResult): boolean {
    const h = this.body.height, y = start.y - h / 2;
    const n = r.wallNormal, l = n ? Math.hypot(n.x, n.z) : 0;
    const ax = n && l > 0.3 ? -n.x / l : dx / len, az = n && l > 0.3 ? -n.z / l : dz / len;
    if (ax * dx + az * dz <= 0) return false;
    const reach = this.body.radius + 0.1;
    const top = this.flat(start.x + ax * reach, start.z + az * reach, y + T.stepUp + 0.12, T.stepUp + 0.1);
    if (top === null || top - y > T.stepUp - SKIN + 0.01 || top - y < 0.01) return false;
    const after = { ...this.body.position };
    this.body.setPosition(start);
    const up = this.body.move({ x: 0, y: top - y + 0.05, z: 0 }, { snap: 0, stepHeight: 0 }).delta.y;
    const m = this.body.move({ x: dx, y: 0, z: dz }, { snap: 0, stepHeight: 0 }).delta;
    if (up < top - y || Math.hypot(m.x, m.z) < got + 0.002) { this.body.setPosition(after); return false; }
    r.hitWall = false;
    return true;
  }

  /** On the ground: sideways, up steps, and down to whatever floor is within `snap`. */
  walk(dx: number, dz: number, snap: number): MoveResult {
    const start = { ...this.body.position }, len = Math.hypot(dx, dz);
    let r = this.body.move({ x: dx, y: 0, z: dz }, { snap: 0, stepHeight: 0 });
    let got = Math.hypot(r.delta.x, r.delta.z);
    if (len > 0.004 && got < len * 0.15) {
      const first = { ...this.body.position }, r1 = r;
      this.body.setPosition({ x: start.x, y: start.y + 0.03, z: start.z });
      r = this.body.move({ x: dx, y: 0, z: dz }, { snap: 0, stepHeight: 0 });
      got = Math.hypot(r.delta.x, r.delta.z);
      if (got < len * 0.15) { this.body.setPosition(first); r = r1; }
    }
    const touching = r.grounded;
    const stepped = len > 0.004 && got < len * 0.9 && this.stepUp(start, dx, dz, len, got, r);
    if (!this.rest(snap, r)) {
      const before = { ...this.body.position };
      const d = this.body.move({ x: 0, y: -0.03, z: 0 }, { snap: 0, stepHeight: 0 });
      if (d.delta.y < -0.035) { this.body.setPosition(before); d.grounded = false; }
      r.grounded = stepped || d.grounded || (touching && d.delta.y > -0.005);
      if (d.ground) r.ground = d.ground;
    }
    return this.done(start, r);
  }

  /** In the air. */
  fly(want: Vec3): MoveResult {
    const start = { ...this.body.position };
    let r = this.body.move(want, { snap: 0, stepHeight: 0.12 });
    if (Math.hypot(r.delta.x, r.delta.y, r.delta.z) < 1e-4 && Math.hypot(want.x, want.z) > 0.01 && !r.grounded) {
      r = this.body.move({ x: want.x, y: 0, z: want.z }, { snap: 0, stepHeight: 0 });
    }
    const p = { ...this.body.position };
    // It must not fall further than asked, nor through a floor that lay in the way.
    if (p.y < start.y + Math.min(0, want.y) - 0.01) this.body.setPosition({ x: p.x, y: (p.y = start.y + Math.min(0, want.y)), z: p.z });
    if (want.y <= 0) {
      const h = this.body.height, feet = p.y - h / 2;
      const hit = this.ph.raycast({ x: p.x, y: start.y, z: p.z }, DOWN, start.y - feet, Layer.World);
      if (hit && hit.distance > 1e-4 && hit.normal.y > 0.6 && hit.point.y > feet) {
        this.body.setPosition({ x: p.x, y: hit.point.y + SKIN + h / 2, z: p.z });
        r.grounded = true; r.ground = hit.tag;
      } else if (r.grounded) this.rest(0.05, r);
    }
    return this.done(start, r);
  }

  private done(start: Vec3, r: MoveResult): MoveResult {
    const p = this.body.position;
    r.delta = { x: p.x - start.x, y: p.y - start.y, z: p.z - start.z };
    return r;
  }
}

/**
 * Whether something solid is in a standing man's place. The overlap test gives a false
 * alarm now and then on very large boxes, so a hit must hold a finger's breadth away too.
 */
export function blocked(ph: PhysicsApi, feet: Vec3, radius: number, height: number): boolean {
  return ph.capsuleBlocked(feet, radius, height, Layer.World)
    && ph.capsuleBlocked({ x: feet.x + 0.013, y: feet.y + 0.011, z: feet.z - 0.017 }, radius - 0.022, height - 0.02, Layer.World);
}
