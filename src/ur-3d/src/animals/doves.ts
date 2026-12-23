import * as THREE from 'three';
import type { Game, Vec3 } from '../core/api';
import { mulberry32 } from '../core/rng';
import type { KindView } from './models';
import { AnimState } from './vat';

/**
 * Flocks of doves on squares and roofs. They peck about until something comes at them fast,
 * then the whole flock goes up at once, wheels over the houses and comes down again.
 */
interface Dove { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; roll: number; hx: number; hz: number; hy: number; wait: number; delay: number; landed: boolean; anim: AnimState; tint: THREE.Color; size: number }
interface Flight { home: Vec3; birds: Dove[]; air: number; turn: number; rand: () => number; near: boolean }

const TINTS = [0xffffff, 0xffffff, 0xd8dce4, 0xb8a89c, 0xf4f4f0, 0x9aa0a8];

export class Doves {
  readonly flights: Flight[] = [];
  constructor(private game: Game) {}

  add(at: Vec3, count: number, seed: number, roof: boolean) {
    const rand = mulberry32(seed), city = this.game.city;
    const birds: Dove[] = [];
    for (let i = 0; i < count; i++) {
      let hx = at.x, hz = at.z, hy = at.y;
      for (let k = 0; k < 6; k++) {
        const a = rand() * 6.28, d = Math.sqrt(rand()) * (roof ? 1.5 : 3), x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d;
        const y = roof ? city.topAt(x, z) : city.heightAt(x, z);
        if (Math.abs(y - at.y) < 0.5 && (roof || city.walkable(x, z))) { hx = x; hz = z; hy = y; break; }
      }
      const anim = new AnimState(); anim.t = rand() * 4; anim.clip = rand() < 0.5 ? 'graze' : 'idle';
      birds.push({ x: hx, y: hy, z: hz, vx: 0, vy: 0, vz: 0, yaw: rand() * 6.28, roll: 0, hx, hz, hy, wait: rand() * 4, delay: 0, landed: true, anim, tint: new THREE.Color(TINTS[Math.floor(rand() * TINTS.length)]!), size: 0.92 + rand() * 0.2 });
    }
    this.flights.push({ home: { ...at }, birds, air: 0, turn: rand() < 0.5 ? 1 : -1, rand, near: false });
  }

  /** Put up every flock within `radius` of the fright. */
  startle(from: Vec3, radius: number) {
    for (const f of this.flights) {
      if (f.air > 0 && !f.birds.some((b) => b.landed)) continue;
      const d = Math.hypot(f.home.x - from.x, f.home.z - from.z);
      if (d > radius + 3 || Math.abs(f.home.y - from.y) > 5) continue;
      this.burst(f, from);
    }
  }
  private burst(f: Flight, from: Vec3) {
    const up = f.birds.filter((b) => b.landed).length;
    f.air = 9 + f.rand() * 5;
    for (const b of f.birds) {
      if (!b.landed) continue;
      const dx = b.x - from.x, dz = b.z - from.z, d = Math.hypot(dx, dz) || 1;
      b.delay = Math.min(0.5, d * 0.05) * f.rand();
      const v = 2.5 + f.rand() * 2.5, s = (f.rand() - 0.5) * 2;
      b.vx = (dx / d) * v + s; b.vz = (dz / d) * v - s; b.vy = 4 + f.rand() * 2.6;
      b.landed = false;
    }
    if (up > 2) {
      this.game.audio.play('wings', { at: f.home });
      this.game.look.burst('feathers', { x: f.home.x, y: f.home.y + 0.5, z: f.home.z }, { count: Math.min(10, 3 + (up >> 1)), spread: 1.4 });
      this.game.look.burst('dust', { x: f.home.x, y: f.home.y + 0.1, z: f.home.z }, { count: 5, spread: 1.2 });
    }
  }

  step(dt: number, view: Vec3) {
    for (const f of this.flights) {
      const away = Math.hypot(f.home.x - view.x, f.home.z - view.z);
      f.near = away < 220;
      if (away > 130) continue;
      if (f.air > 0) f.air -= dt;
      const clear = away > 7 || Math.abs(view.y - f.home.y) > 3;
      const settle = f.air <= 0 && clear;
      if (f.air <= 0 && !clear && f.birds.some((b) => !b.landed)) f.air = 2.5;
      for (const b of f.birds) {
        if (b.landed) {
          b.wait -= dt;
          if (b.wait <= 0) {
            const r = f.rand();
            b.wait = 1 + f.rand() * 4;
            b.anim.play(r < 0.5 ? 'graze' : r < 0.75 ? 'idle' : 'walk');
            if (r >= 0.75) { b.yaw = Math.atan2(-(b.hx - b.x) + (f.rand() - 0.5) * 2, -(b.hz - b.z) + (f.rand() - 0.5) * 2); b.wait = 0.6 + f.rand(); }
          }
          if (b.anim.clip === 'walk') {
            b.x -= Math.sin(b.yaw) * 0.32 * dt; b.z -= Math.cos(b.yaw) * 0.32 * dt;
            if (Math.hypot(b.x - b.hx, b.z - b.hz) > 1.4) { b.anim.play('idle'); }
          }
          continue;
        }
        if (b.delay > 0) { b.delay -= dt; continue; }
        // In the air: wheel about the home spot, keep together, then come down on the own place.
        let ax: number, ay: number, az: number, top = 9.5;
        const lead = b.hx - f.home.x, off = b.hz - f.home.z;
        if (settle) {
          const dx = b.hx - b.x, dy = b.hy + 0.02 - b.y, dz = b.hz - b.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy) || 1;
          if (d < 0.35) { b.landed = true; b.x = b.hx; b.y = b.hy; b.z = b.hz; b.vx = b.vy = b.vz = 0; b.roll = 0; b.anim.play('idle'); b.wait = 0.5 + f.rand() * 2; continue; }
          top = Math.min(8, 1.2 + d * 0.8);
          const wantY = flat > 5 ? dy + flat * 0.35 : dy;
          ax = (dx / d) * top - b.vx; az = (dz / d) * top - b.vz; ay = Math.max(-3.5, Math.min(3.5, wantY)) - b.vy;
          ax *= 3; ay *= 3; az *= 3;
        } else {
          const rx = b.x - f.home.x - lead * 0.6, rz = b.z - f.home.z - off * 0.6, r = Math.hypot(rx, rz) || 1, R = 11 + lead;
          const tx = (-rz / r) * f.turn, tz = (rx / r) * f.turn, pull = (R - r) * 0.35;
          ax = (tx + (rx / r) * pull) * 8 - b.vx; az = (tz + (rz / r) * pull) * 8 - b.vz;
          ay = (f.home.y + 8.5 + off * 0.8 + Math.sin(f.air * 1.3 + lead) - b.y) * 1.2 - b.vy;
          ax *= 1.3; az *= 1.3; ay *= 1.4;
        }
        b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
        const v = Math.hypot(b.vx, b.vy, b.vz);
        if (v > top + 2) { const k = (top + 2) / v; b.vx *= k; b.vy *= k; b.vz *= k; }
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const yaw = Math.atan2(-b.vx, -b.vz);
        let dy = yaw - b.yaw; dy -= Math.round(dy / (Math.PI * 2)) * Math.PI * 2;
        b.yaw += dy * Math.min(1, 8 * dt); b.roll += (Math.max(-0.8, Math.min(0.8, dy * 3)) - b.roll) * Math.min(1, 5 * dt);
        b.anim.play(b.vy < -0.6 && !settle ? 'glide' : 'fly');
      }
    }
  }

  private m = new THREE.Matrix4(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  draw(dt: number, view: KindView, cam: THREE.Vector3, seen: (x: number, y: number, z: number, r: number) => boolean) {
    for (const f of this.flights) {
      if (!f.near || !seen(f.home.x, f.home.y + 4, f.home.z, 20)) continue;
      for (const b of f.birds) {
        const flying = !b.landed && b.delay <= 0;
        b.anim.advance(dt, flying && b.vy > 2 ? 1.25 : 1);
        const d = Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z);
        this.e.set(flying ? Math.max(-0.5, Math.min(0.6, b.vy * 0.09)) : 0, b.yaw, b.roll);
        this.m.compose(this.p.set(b.x, b.y, b.z), this.q.setFromEuler(this.e), this.s.setScalar(b.size));
        (d > 14 && view.far ? view.far : view.near).put(this.m, b.anim, b.tint);
      }
    }
  }
}
