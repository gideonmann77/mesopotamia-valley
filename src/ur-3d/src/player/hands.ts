import * as THREE from 'three';
import { Layer, type Game, type Npc, type PropKind, type Vec3 } from '../core/api';
import { approach, clamp, lerp, smooth } from './motion';
import { T } from './tuning';

const FRAGILE = new Set<PropKind>(['jar', 'pot', 'bowl', 'storage_jar', 'tablet', 'beer_jug', 'lamp', 'basket', 'chicken_cage']);

export type HandsPose = 'rest' | 'run' | 'reach' | 'hidden';

/** Strike, shove, throw, put down (docs/v2/play.md §3), and the plain arms that show them. */
export class Hands {
  /** Seconds since the last blow or shove began; large when idle. */
  private strikeT = 9;
  private shoveT = 9;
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
    this.strikeT += dt; this.shoveT += dt;
    const { input, props } = this.game;
    if (!enabled) { this.charging = false; this.charge = 0; this.pendingStrike = this.pendingShove = false; return; }
    const held = props.held;
    if (input.pressed('strike') && this.strikeT > T.strikeEvery && !this.charging) {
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
          this.charging = false; this.charge = 0; this.strikeT = 0;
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
      g.audio.play('punch', { at: n.position });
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
      g.audio.play('shove', { at: n.position });
      g.events.emit('noise', { at: { ...eye }, radius: 8, kind: 'fight' });
    }
    const at = { x: eye.x + dir.x * 0.9, y: eye.y - 0.7, z: eye.z + dir.z * 0.9 };
    if (this.pushThings(at, dir, 4.5) && !n) g.events.emit('noise', { at: { ...eye }, radius: 10, kind: 'crash' });
  }

  // ── the arms ──
  private root = new THREE.Group();
  private arms: THREE.Group[] = [];
  private reach = 0;
  private bobT = 0;

  build(camera: THREE.Object3D) {
    const skin = new THREE.MeshStandardMaterial({ color: 0x8d5a3a, roughness: 0.85 });
    const wool = new THREE.MeshStandardMaterial({ color: 0xcbb68c, roughness: 1 });
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.24, 4, 10).rotateX(Math.PI / 2), skin);
      fore.scale.set(1, 0.92, 1); fore.position.z = 0.17;
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.2, 10).rotateX(Math.PI / 2), wool);
      sleeve.position.z = 0.36;
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), skin);
      palm.scale.set(0.95, 0.85, 1.05);
      arm.add(fore, sleeve, palm);
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.03, 3, 6), skin);
        f.position.set((i - 1.5) * 0.02, -0.004, -0.04); f.rotation.x = 0.25;
        arm.add(f);
      }
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.035, 3, 6), skin);
      thumb.position.set(-side * 0.036, -0.014, -0.022); thumb.rotation.set(0.9, 0, side * 0.7);
      arm.add(thumb);
      arm.userData.side = side;
      this.arms.push(arm);
      this.root.add(arm);
    }
    this.root.traverse((o) => { o.frustumCulled = false; });
    camera.add(this.root);
  }

  /** Per frame: place the arms. `stride` in steps. */
  draw(dt: number, pose: HandsPose, stride: number, speed: number, holding: boolean) {
    const show = pose !== 'hidden' && !holding;
    this.root.visible = show;
    if (!show) return;
    this.reach = approach(this.reach, pose === 'reach' ? 1 : 0, 16, dt);
    this.bobT = approach(this.bobT, pose === 'run' ? clamp((speed - 3) / 4.4, 0, 1) : 0, 9, dt);
    for (const arm of this.arms) {
      const side = arm.userData.side as number;
      const punch = this.strikeT < 0.3 && (side < 0) === this.left ? Math.sin(Math.PI * Math.pow(this.strikeT / 0.3, 0.6)) : 0;
      const shove = this.shoveT < 0.35 ? Math.sin(Math.PI * Math.pow(this.shoveT / 0.35, 0.6)) : 0;
      const swing = Math.sin(stride * Math.PI) * side * this.bobT;
      const act = Math.max(punch, shove);
      // Out of view at rest; up and forward when used.
      const x = side * lerp(lerp(0.27, 0.22, this.reach), shove > 0 ? 0.16 : 0.05, act);
      const y = lerp(lerp(-0.42, -0.24, this.bobT) + swing * 0.07, 0.02, this.reach);
      const z = lerp(-0.34 - swing * 0.12, -0.46, this.reach);
      arm.position.set(x, lerp(y, -0.13, act), lerp(z, -0.7, act));
      arm.rotation.set(lerp(lerp(0.35, 0.75, this.bobT), shove > 0 ? 0.35 : 0.08, act) + this.reach * 0.5, side * lerp(0.3, 0.12, act), side * -0.15);
    }
  }
}
