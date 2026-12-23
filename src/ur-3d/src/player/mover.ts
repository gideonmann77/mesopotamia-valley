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
    const f = this.floor(below);
    if (!f) return false;
    const y = this.feetY(), p = this.body.position;
    // Round foot on the edge of a kerb or stair: solid ground if the floor under it is near.
    if (f.steep && this.flat(p.x, p.z, y + 0.5, 0.5 + T.stepUp + 0.05) === null) return false;
    const lift = f.y + SKIN - y;
    if (lift > 0.36) return false;
    if (Math.abs(lift) > 1e-4) this.body.setPosition({ x: p.x, y: p.y + lift, z: p.z });
    r.ground = f.tag; r.grounded = true;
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
    if (len > 0.004 && got < len * 0.9) this.stepUp(start, dx, dz, len, got, r);
    if (!this.rest(snap, r)) {
      const d = this.body.move({ x: 0, y: -0.03, z: 0 }, { snap: 0, stepHeight: 0 });
      r.grounded = d.grounded || (touching && d.delta.y > -0.005);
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
    if (r.grounded && want.y <= 0) this.rest(0.05, r);
    return this.done(start, r);
  }

  private done(start: Vec3, r: MoveResult): MoveResult {
    const p = this.body.position;
    r.delta = { x: p.x - start.x, y: p.y - start.y, z: p.z - start.z };
    return r;
  }
}
