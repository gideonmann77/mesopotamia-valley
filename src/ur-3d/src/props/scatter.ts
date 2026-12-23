import * as THREE from 'three';

/**
 * Shards and spilled bits: too many and too small for the physics world. Each flies a
 * ballistic arc, bounces off what `floor` finds below it, comes to rest and later fades.
 */
export interface Bit {
  p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; spin: THREE.Vector3;
  r: number; age: number; life: number; still: boolean; bounces: number; scale: number;
  /** Rolls a little when it lands (dates, onions). */
  round: boolean;
}
export const GRAVITY = 9.81 * 1.6;
export const FADE = 1.5;

export class Scatter<T> {
  readonly bits: (Bit & { data: T })[] = [];
  private dq = new THREE.Quaternion(); private ax = new THREE.Vector3();
  constructor(readonly cap: number, private floor: (p: THREE.Vector3, drop: number) => number | null, private gone: (b: T) => void) {}

  add(b: Pick<Bit, 'p' | 'v' | 'r'> & Partial<Bit>, data: T) {
    if (this.bits.length >= this.cap) this.kill(0);
    this.bits.push({ q: new THREE.Quaternion(), spin: new THREE.Vector3(), age: 0, life: 20, still: false, bounces: 0, scale: 1, round: false, ...b, data });
  }
  private kill(i: number) { const [b] = this.bits.splice(i, 1); this.gone(b!.data); }

  step(dt: number) {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.age += dt;
      if (b.age >= b.life) { this.kill(i); continue; }
      b.scale = Math.min(1, (b.life - b.age) / FADE);
      if (b.still) continue;
      b.v.y -= GRAVITY * dt;
      const speed = b.spin.length();
      if (speed > 0.01) b.q.premultiply(this.dq.setFromAxisAngle(this.ax.copy(b.spin).divideScalar(speed), speed * dt)).normalize();
      if (b.v.y < 0) {
        const drop = -b.v.y * dt + b.r;
        const y = this.floor(b.p, drop + 0.02);
        if (y !== null && b.p.y + b.v.y * dt <= y + b.r) {
          b.p.x += b.v.x * dt; b.p.z += b.v.z * dt; b.p.y = y + b.r;
          b.bounces++;
          const hard = -b.v.y;
          b.v.y = hard > 1.2 ? hard * 0.3 : 0;
          const keep = b.round ? 0.82 : 0.5; b.v.x *= keep; b.v.z *= keep; b.spin.multiplyScalar(0.55);
          if (b.v.y === 0 && b.v.x * b.v.x + b.v.z * b.v.z < 0.03 || b.bounces > 40) this.rest(b);
          continue;
        }
      }
      b.p.addScaledVector(b.v, dt);
      if (b.age > 6) b.still = true;
    }
  }
  /** Lie flat: turn the thin axis (y of the shape) up. */
  private rest(b: Bit) {
    b.still = true; b.v.set(0, 0, 0);
    if (b.round) return;
    this.ax.set(0, 1, 0).applyQuaternion(b.q);
    this.dq.setFromUnitVectors(this.ax, new THREE.Vector3(0, this.ax.y < 0 ? -1 : 1, 0));
    b.q.premultiply(this.dq).normalize();
  }
}
