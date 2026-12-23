import { Layer, type Game } from '../../core/api';
import type { Agent } from './agent';

/**
 * What is really underfoot. The plan knows the ground; paving, quays, bridges and stairs are laid on
 * it by others, so near the player the soles are set down by a ray onto what is there. The last
 * answer is kept and carried along with the slope of the plan until the next look.
 */
const NEAR2 = 75 * 75;
/** Rays a step for everybody together. */
const BUDGET = 40;
/** A surface up to this far above the soles is one he should be standing on. */
const KNEE_TO_HEAD = 1.6;
const DOWN = { x: 0, y: -1, z: 0 };

export class Footing {
  private left = BUDGET;
  constructor(private game: Game) {}
  begin() { this.left = BUDGET; }

  /** The surface at (x, z) nearest to a man whose soles are at about `y`; null when nothing is there. */
  private look(x: number, y: number, z: number): number | null {
    let from = y;
    for (let k = 0; k < 4; k++) {
      this.left--;
      const o = { x, y: from + KNEE_TO_HEAD, z }, hit = this.game.physics.raycast(o, DOWN, 9, Layer.World);
      if (!hit) return null;
      if (hit.distance < 0.02) { from += 1.2; continue; } // inside something: from higher up
      const at = o.y - hit.distance;
      // Something at knee or chest height: is he to stand on it, or is there more above it still?
      if (at > from + 0.05 && k < 3) { from = at; continue; }
      return at;
    }
    return null;
  }

  /** `plan`: the height the plan gives. `now` in seconds; `force` = at once, whatever it costs. */
  at(a: Agent, x: number, z: number, plan: number, now: number, force = false): number {
    if (a.d2 > NEAR2 && !force) { a.footT = -1e9; return plan; }
    const moved = Math.abs(x - a.footX) + Math.abs(z - a.footZ), age = now - a.footT, fresh = age > 1e6;
    // On a stair or a ramp every pace counts; on the level a look now and then is enough (a stair may begin any moment).
    const due = fresh || Math.abs(plan - a.footPlan) > 1 || moved > (a.footSlope ? 0.15 : 0.4) || age > (moved > 0.05 ? 0.5 : 1.5);
    if (due && (force || this.left > 0)) {
      const was = a.footT > -1e8 ? a.footPlan + a.footLift : plan, y = this.look(x, fresh ? plan : a.position.y, z);
      a.footSlope = !fresh && Math.abs((y ?? plan) - was) > 0.06 + Math.abs(plan - a.footPlan) * 0.2;
      if (y !== null && Math.abs(y - plan) > 0.6) a.footSlope = true; // up on something: its edge is near
      a.footT = now; a.footX = x; a.footZ = z; a.footPlan = plan; a.footLift = y === null ? 0 : y - plan;
    }
    return plan + (a.footT > -1e8 ? a.footLift : 0);
  }

  /** Toward the true height without a jerk; at once when it is a step or more (the drawn body is eased besides). */
  static ease(y: number, to: number, dt: number): number {
    const d = to - y;
    return Math.abs(d) > 0.3 || Math.abs(d) < 0.004 ? to : y + d * Math.min(1, 14 * dt);
  }
}
