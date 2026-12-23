import * as THREE from 'three';
import { Layer, type Game, type Npc, type PropKind, type Vec3 } from '../core/api';
import { Arms, type ArmsPose, type ArmsView } from './arms';
import { clamp, lerp, smooth } from './motion';
import { T } from './tuning';

const FRAGILE = new Set<PropKind>(['jar', 'pot', 'bowl', 'storage_jar', 'tablet', 'beer_jug', 'lamp', 'basket', 'chicken_cage']);

export type HandsPose = ArmsPose;

/** Strike, shove, throw, put down (docs/v2/play.md §3), and the arms that show them. */
export class Hands {
  /** Seconds since the last blow or shove began; large when idle. */
  private strikeT = 9;
  private shoveT = 9;
  private thrownT = 9;
  private pendingStrike = false;
  private pendingShove = false;
  private left = false;
  /** 0..1 while a throw is being drawn back. */
  charge = 0;
  private charging = false;

  constructor(private game: Game) {}
  get busy(): 'strike' | 'shove' | null { return this.strikeT < 0.3 ? 'strike' : this.shoveT < 0.35 ? 'shove' : null; }
  get swing() { return Math.min(1, Math.min(this.strikeT / 0.3, this.shoveT / 0.35)); }

  step(dt: number, enabled: boolean, eye: Vec3, look: Vec3, vel: Vec3) {
    this.strikeT += dt; this.shoveT += dt; this.thrownT += dt;
    const { input, props } = this.game;
    if (!enabled) { this.charging = false; this.charge = 0; this.pendingStrike = this.pendingShove = false; return; }
    const held = props.held;
    if (input.pressed('strike') && !this.game.player.armed && this.strikeT > T.strikeEvery && !this.charging) {
      this.strikeT = 0; this.pendingStrike = true; this.left = !this.left;
      this.game.audio.play('swing', { at: eye, volume: 0.5 });
    }
    if (this.pendingStrike && this.strikeT >= T.strikeWindup) { this.pendingStrike = false; this.hit(eye, look); }

    if (held) {
      if (input.pressed('throw')) { this.charging = true; this.charge = 0; }
      if (this.charging) {
        this.charge = Math.min(1, this.charge + dt / T.throwCharge);
        if (!input.down('throw')) {
          const v = lerp(T.throwMin, T.throwMax, smooth(this.charge));
          this.charging = false; this.charge = 0; this.strikeT = 0; this.thrownT = 0;
          props.release({ x: look.x * v + vel.x * 0.8, y: look.y * v + 1.6 + Math.max(0, vel.y * 0.5), z: look.z * v + vel.z * 0.8 });
          this.game.audio.play('throw', { at: eye, volume: 0.6 });
        }
      }
      if (input.pressed('drop')) { this.charging = false; this.charge = 0; props.release({ x: look.x * 0.8 + vel.x * 0.5, y: 0, z: look.z * 0.8 + vel.z * 0.5 }); }
    } else {
      this.charging = false; this.charge = 0;
      if (input.pressed('throw') && this.shoveT > T.shoveEvery) { this.shoveT = 0; this.pendingShove = true; }
      if (this.pendingShove && this.shoveT >= 0.08) { this.pendingShove = false; this.push(eye, look, vel); }
    }
  }

  /** The person most squarely in front within reach, with nothing solid between. */
  private person(eye: Vec3, look: Vec3, reach: number): Npc | null {
    const lh = Math.hypot(look.x, look.z) || 1;
    let best: Npc | null = null, bs = 0;
    const feet = { x: eye.x, y: eye.y - 1.6, z: eye.z };
    for (const n of this.game.npcs.near(feet, reach + 0.8)) {
      const dx = n.position.x - eye.x, dz = n.position.z - eye.z, d = Math.hypot(dx, dz);
      const dy = n.position.y - feet.y;
      if (d > reach + 0.35 || Math.abs(dy) > 1.4 || n.state === 'down') continue;
      const dot = d < 0.2 ? 1 : (dx * look.x + dz * look.z) / (d * lh);
      if (dot < 0.6) continue;
      const wall = d > 0.3 && this.game.physics.raycast({ x: eye.x, y: eye.y - 0.3, z: eye.z }, { x: dx, y: dy, z: dz }, d - 0.25, Layer.World);
      if (wall) continue;
      const s = dot * 2 + (1 - d / (reach + 0.35));
      if (s > bs) { bs = s; best = n; }
    }
    return best;
  }

  private flat(look: Vec3): Vec3 { const l = Math.hypot(look.x, look.z) || 1; return { x: look.x / l, y: 0, z: look.z / l }; }

  private hit(eye: Vec3, look: Vec3) {
    const g = this.game, dir = this.flat(look);
    const held = g.props.held;
    const n = this.person(eye, look, T.strikeReach);
    if (n) {
      g.npcs.strike(n.id, held?.kind === 'stick' ? T.stickDamage : T.strikeDamage, dir);
      if (held && FRAGILE.has(held.kind)) g.props.smash(held.id, { x: dir.x * 3, y: 1, z: dir.z * 3 });
      g.events.emit('noise', { at: { ...eye }, radius: 12, kind: 'fight' });
      return;
    }
    const at = { x: eye.x + look.x * 1.1, y: eye.y + look.y * 1.1 - 0.15, z: eye.z + look.z * 1.1 };
    let best = null as ReturnType<Game['props']['get']>, bd = 1.0;
    for (const p of g.props.near(at, 1.0)) {
      if (p.held || p.broken) continue;
      const d = Math.hypot(p.position.x - at.x, p.position.y - at.y, p.position.z - at.z);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) {
      if (FRAGILE.has(best.kind)) g.props.smash(best.id, { x: dir.x * 4, y: 1, z: dir.z * 4 });
      else this.pushThings(at, dir, 4);
      g.events.emit('noise', { at: { ...eye }, radius: 14, kind: 'crash' });
      return;
    }
    const wall = g.physics.raycast(eye, look, 1.2, Layer.World);
    if (wall) { g.audio.play('thud', { at: wall.point, volume: 0.6 }); g.look.burst('dust', wall.point, { count: 5 }); g.events.emit('noise', { at: { ...eye }, radius: 5, kind: 'thud' }); }
  }

  private pushThings(at: Vec3, dir: Vec3, speed: number): boolean {
    let any = false;
    for (const b of this.game.physics.dynamicsNear(at, 0.9)) {
      const v = b.linvel();
      b.setLinvel({ x: v.x + dir.x * speed, y: v.y + speed * 0.35, z: v.z + dir.z * speed });
      any = true;
    }
    return any;
  }

  private push(eye: Vec3, look: Vec3, vel: Vec3) {
    const g = this.game, dir = this.flat(look);
    const n = this.person(eye, look, T.strikeReach);
    if (n) {
      // A shove at a run knocks harder.
      g.npcs.shove(n.id, dir, T.shoveForce + clamp(vel.x * dir.x + vel.z * dir.z, 0, 8) * 0.5);
      g.events.emit('noise', { at: { ...eye }, radius: 8, kind: 'fight' });
    }
    const at = { x: eye.x + dir.x * 0.9, y: eye.y - 0.7, z: eye.z + dir.z * 0.9 };
    if (this.pushThings(at, dir, 4.5) && !n) g.events.emit('noise', { at: { ...eye }, radius: 10, kind: 'crash' });
  }

  // ── the arms ──
  private arms = new Arms();
  private inv = new THREE.Matrix4(); private hv = new THREE.Vector3();
  private view: ArmsView = { pose: 'hidden', stride: 0, speed: 0, strike: 9, shove: 9, thrown: 9, left: false, charge: 0, held: null };

  build(camera: THREE.Object3D) { this.arms.build(camera); }

  /**
   * Per frame, before the camera is moved: where the held thing stood in the last picture. The props
   * module places it after us, so this is a frame old; in the view it hardly moves, so nobody sees it.
   */
  mark(camera: THREE.Camera) {
    const h = this.game.props.held;
    if (!h) { this.view.held = null; return; }
    camera.updateMatrixWorld(); this.inv.copy(camera.matrixWorld).invert();
    this.hv.set(h.position.x, h.position.y, h.position.z).applyMatrix4(this.inv);
    // Just taken up, it is still where it lay: the hands come up as it does.
    const v = (this.view.held ??= { kind: h.kind, x: 0, y: 0, z: 0 }), far = this.hv.z > -0.2 || this.hv.length() > 1.6;
    v.kind = h.kind; v.x = far ? 0.27 : this.hv.x; v.y = far ? -0.6 : this.hv.y; v.z = far ? -0.6 : this.hv.z;
  }
  draw(dt: number, pose: HandsPose, stride: number, speed: number) {
    const v = this.view;
    v.pose = pose; v.stride = stride; v.speed = speed; v.strike = this.strikeT; v.shove = this.shoveT; v.thrown = this.thrownT; v.left = this.left; v.charge = this.charge;
    this.arms.draw(dt, v);
  }
}
