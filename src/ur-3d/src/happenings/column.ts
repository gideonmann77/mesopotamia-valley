import type { Vec3 } from '../core/api';
import { smoothWay, Trail, type Along } from './trail';
import type { Game } from '../core/api';

/** People walking in file or abreast along one line: a funeral, a wedding, a god's procession. */
export class Column {
  readonly trail: Trail; s: number; v = 0;
  private a: Along = { x: 0, y: 0, z: 0, yaw: 0 };
  constructor(private g: Pick<Game, 'city'>, way: readonly Vec3[], start: number, readonly pace = 0.95) { this.trail = new Trail(smoothWay(way, g.city)); this.s = Math.min(start, this.trail.length); }
  get done() { return this.s >= this.trail.length; }
  /** `held`: something stands in the way. */
  step(dt: number, held = false) { this.v += ((held || this.done ? 0 : this.pace) - this.v) * Math.min(1, dt * 3); this.s = Math.min(this.trail.length, this.s + this.v * dt); }
  /** `back` metres behind the head and `side` metres to the right. */
  at(back: number, side = 0): Along {
    const s = this.s - back, T = this.trail, c = this.g.city;
    T.at(s, this.a, side);
    if (side && !c.walkable(this.a.x, this.a.z)) T.at(s, this.a, side * 0.4);
    return { x: this.a.x, y: c.heightAt(this.a.x, this.a.z), z: this.a.z, yaw: T.yaw(s, 0.6) };
  }
  walker(back: number, side: number, anim = 'walk', still = 'idle') { return () => { const p = this.at(back, side); return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, anim: this.v > 0.15 ? anim : still }; }; }
}
