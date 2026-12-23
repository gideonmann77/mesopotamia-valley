import type * as THREE from 'three';
import { Layer, type Game, type Vec3 } from '../core/api';
import { approach, clamp, lerp, smooth } from './motion';
import { T } from './tuning';

/** What the rig needs to know of the body each fixed step. */
export interface BodyView {
  feet: Vec3;
  /** Height of the eye over the feet wanted now. */
  eyeHeight: number;
  speed: number;
  grounded: boolean;
  sprinting: boolean;
  strafe: number;
  sliding: boolean;
  bob: boolean;
  /** Feet moved up or down this step by stepping, not by jumping or climbing. */
  stepDy: number;
  /** Stride phase in steps. */
  stride: number;
  gait: number;
  roll: number;
  down: boolean;
  lean: number;
}

interface Pose { /** Height of the feet. */ feet: number; x: number; y: number; z: number; pitch: number; roll: number; fov: number }
const pose = (): Pose => ({ feet: 0, x: 0, y: 0, z: 0, pitch: 0, roll: 0, fov: 0 });

/**
 * The camera (docs/v2/play.md §2 "Feel"). Everything that moves is computed in fixed
 * steps and drawn interpolated between the last two; the look itself is applied at once.
 */
export class CameraRig {
  private a = pose();
  private b = pose();
  private eyeH = T.height - T.eyeBelowTop;
  private stepOff = 0;
  private bobAmt = 0;
  private dip = 0;
  private dipV = 0;
  private slideTilt = 0;
  private strafe = 0;
  private fov = 0;
  private collapse = 0;
  private lean = 0;
  private dist: number = T.tpDistance;
  thirdPerson = false;
  /** Where the feet are drawn, between the steps and eased over kerbs as the view is. */
  readonly feet: Vec3 = { x: 0, y: 0, z: 0 };

  /** A landing or a blow: pushes the view down by a spring. */
  kick(v: number) { this.dipV -= v; }

  snap(feet: Vec3, eyeHeight: number) {
    this.eyeH = eyeHeight; this.stepOff = 0; this.dip = 0; this.dipV = 0;
    this.compute(feet, 0, 0);
    Object.assign(this.a, this.b);
  }

  fixed(dt: number, v: BodyView) {
    Object.assign(this.a, this.b);
    this.eyeH = approach(this.eyeH, v.eyeHeight, v.sliding ? 20 : 14, dt);
    this.stepOff = clamp(this.stepOff - v.stepDy, -0.7, 0.7) * Math.exp(-13 * dt);
    // Critically damped spring for landings.
    const k = 190, c = 24;
    this.dipV += (-k * this.dip - c * this.dipV) * dt;
    this.dip = clamp(this.dip + this.dipV * dt, -0.45, 0.1);
    const moving = v.grounded && v.speed > 0.6 && !v.sliding;
    this.bobAmt = approach(this.bobAmt, v.bob && moving ? clamp(v.speed / T.sprint, 0.25, 1) : 0, 9, dt);
    this.slideTilt = approach(this.slideTilt, v.sliding ? 1 : 0, 11, dt);
    this.strafe = approach(this.strafe, v.strafe * clamp(v.speed / T.walk, 0, 1), 8, dt);
    this.fov = approach(this.fov, v.sprinting || v.sliding ? 8 * smooth((v.speed - 4.6) / 2.4) : 0, 6, dt);
    this.collapse = approach(this.collapse, v.down ? 1 : 0, v.down ? 5 : 8, dt);
    this.lean = approach(this.lean, v.lean, 12, dt);
    const s = Math.sin(v.stride * Math.PI * 2) * 0.034 * this.bobAmt;
    const side = Math.sin(v.stride * Math.PI) * this.bobAmt;
    this.compute(v.feet, s + v.gait, side);
    this.b.roll = -this.strafe * 0.014 + side * 0.0035 + this.slideTilt * 0.055 + this.collapse * 1.15;
    this.b.pitch = this.dip * 0.16 - v.roll * 0.35 + this.lean;
    this.b.fov = this.fov;
    this.b.y -= Math.sin(clamp(v.roll, 0, 1) * Math.PI) * 0.1;
  }

  private side = 0;
  private compute(feet: Vec3, bobY: number, side: number) {
    this.b.x = feet.x; this.b.z = feet.z; this.b.feet = feet.y + this.stepOff;
    this.side = side * 0.016;
    this.b.y = feet.y + lerp(this.eyeH, 0.32, this.collapse) + this.stepOff + this.dip + bobY;
  }

  /** Draw: `alpha` between the last two fixed steps. */
  render(game: Game, cam: THREE.PerspectiveCamera, alpha: number, yaw: number, pitch: number, dt: number, feetY: number) {
    const { a, b } = this;
    let x = lerp(a.x, b.x, alpha), y = lerp(a.y, b.y, alpha), z = lerp(a.z, b.z, alpha);
    this.feet.x = x; this.feet.y = lerp(a.feet, b.feet, alpha); this.feet.z = z;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    x += cy * this.side; z -= sy * this.side;
    // Smoothing must not lift the eye through a ceiling.
    if (b.y > feetY + 0.3) {
      const up = game.physics.raycast({ x, y: feetY + 0.3, z }, { x: 0, y: 1, z: 0 }, y - feetY - 0.3 + 0.12, Layer.World);
      if (up) y = Math.min(y, up.point.y - 0.12);
    }
    const p = clamp(pitch + lerp(a.pitch, b.pitch, alpha), -1.55, 1.55);
    if (this.thirdPerson) {
      const cp = Math.cos(p);
      const back = { x: sy * cp, y: -Math.sin(p) + 0.12, z: cy * cp };
      // Over the right shoulder, as far as there is room.
      const side = game.physics.spherecast({ x, y: y + 0.1, z }, 0.18, { x: cy, y: 0, z: -sy }, 0.4, Layer.World);
      const sh = side ? Math.max(0, side.distance - 0.03) : 0.4;
      const px = x + cy * sh, py = y + 0.1, pz = z - sy * sh;
      const hit = game.physics.spherecast({ x: px, y: py, z: pz }, 0.2, back, T.tpDistance, Layer.World);
      const want = hit ? Math.max(0.05, hit.distance - 0.03) : T.tpDistance;
      this.dist = want < this.dist ? want : approach(this.dist, want, 6, dt);
      const l = Math.hypot(back.x, back.y, back.z);
      x = px + (back.x / l) * this.dist; y = py + (back.y / l) * this.dist; z = pz + (back.z / l) * this.dist;
    } else this.dist = 0.6;
    cam.position.set(x, y, z);
    cam.rotation.set(p, yaw, this.thirdPerson ? 0 : lerp(a.roll, b.roll, alpha), 'YXZ');
    const fov = game.settings.fov + lerp(a.fov, b.fov, alpha);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
