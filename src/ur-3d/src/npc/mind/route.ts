import type { Vec3 } from '../../core/api';

/** A polyline being walked: `i` is the point ahead. Used by both tiers of the simulation. */
export class Route {
  i = 1;
  /** Sideways shift from the centre line on the current segment, metres to the right. */
  side = 0;
  /** Segment for which `side` was worked out. */
  sideFor = -1;
  constructor(readonly pts: Vec3[]) { if (pts.length < 2) this.i = pts.length; }
  get done() { return this.i >= this.pts.length; }
  get end(): Vec3 { return this.pts[this.pts.length - 1]!; }

  /** Move `pos` a distance along the line. True when the end is reached. */
  advance(dist: number, pos: Vec3): boolean {
    while (this.i < this.pts.length) {
      const t = this.pts[this.i]!;
      const dx = t.x - pos.x, dy = t.y - pos.y, dz = t.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > dist) {
        const k = dist / d;
        pos.x += dx * k; pos.y += dy * k; pos.z += dz * k;
        return false;
      }
      dist -= d;
      pos.x = t.x; pos.y = t.y; pos.z = t.z;
      this.i++;
    }
    return true;
  }

  /** Metres left from `pos`. */
  remaining(pos: Vec3): number {
    let l = 0, x = pos.x, z = pos.z;
    for (let k = this.i; k < this.pts.length; k++) {
      const p = this.pts[k]!;
      l += Math.hypot(p.x - x, p.z - z); x = p.x; z = p.z;
    }
    return l;
  }
}
