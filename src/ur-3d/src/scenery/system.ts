import * as THREE from 'three';
import type { Game, System } from '../core/api';
import { Flock, type View } from './flock';
import { models } from './furniture';
import { buildHorizon } from './horizon';
import { Lights } from './lights';
import { arrange, type Arrangement } from './place';
import { flocks } from './sowing';
import { Solids, Stage } from './stage';

/** How far detail reaches, and how thick the ground cover is, by quality. */
const REACH = { low: 0.55, medium: 0.72, high: 1 } as const, THICK = { low: 0.45, medium: 0.75, high: 1 } as const;

/** Everything fixed that is neither ground nor building: trees, reeds, crops, wells, ovens, washing (docs/v2/city.md §8). */
export class ScenerySystem implements System {
  readonly name = 'scenery';
  arrangement!: Arrangement;
  flocks: Flock[] = []; stage!: Stage; solids!: Solids; lights!: Lights;
  private game!: Game;
  private cam = new THREE.PerspectiveCamera(); private pv = new THREE.Matrix4(); private frustum = new THREE.Frustum();
  private view: View = { x: 0, y: 0, z: 0, frustum: this.frustum, quality: 1, budget: 0, stamp: 0 };
  private at = new THREE.Vector3(1e9, 0, 0); private dir = new THREE.Vector3(); private seen = new THREE.Vector3(); private stageAt = new THREE.Vector3(1e9, 0, 0);
  private lightTick = 0; private solidTick = 0; private again = false;

  init(game: Game) {
    this.game = game;
    const t0 = performance.now(), a = (this.arrangement = arrange(game.city)), t1 = performance.now();
    game.city.coverAt = (x, z) => a.site.reeds(x, z);
    const ground = (x: number, z: number) => game.city.heightAt(x, z);
    this.flocks = flocks(a, ground).map((d) => new Flock(game, d, ground));
    this.stage = new Stage(game, models(), a.puts); this.solids = new Solids(game, a.solids); this.lights = new Lights(game, a.glows, a.smokes);
    for (const f of this.flocks) game.scene.add(f.group);
    game.scene.add(this.stage.group, buildHorizon(game, game.city.plan));
    game.events.on('hour', () => { this.lightTick = 0; });
    game.events.on('settings-changed', () => { this.at.set(1e9, 0, 0); this.stageAt.set(1e9, 0, 0); });
    console.info(`[scenery] placing ${(t1 - t0).toFixed(0)} ms, building ${(performance.now() - t1).toFixed(0)} ms: ${a.trees.length} trees, ${a.beds.length} beds, ${a.puts.length} things, ${a.solids.length} solids`);
  }

  /** Colliders must stand before the player gets there, however he gets there. */
  fixedUpdate() {
    if (this.solidTick-- > 0) return; this.solidTick = 12;
    const p = this.game.player?.position; if (p) this.solids.refresh(p.x, p.z);
  }

  update() {
    const { camera, settings } = this.game, p = camera.position; camera.getWorldDirection(this.dir);
    if (p.distanceTo(this.at) > 25) this.lightTick = 0;
    if (this.lightTick-- <= 0) { this.lightTick = 45; this.lights.refresh(p.x, p.z); }
    const moved = p.distanceTo(this.at), scale = REACH[settings.quality];
    if (Math.hypot(p.x - this.stageAt.x, p.z - this.stageAt.z) > 5) { this.stageAt.copy(p); this.stage.refresh(p.x, p.z, scale); }
    if (!this.again && moved < 2.5 && this.dir.dot(this.seen) > 0.9962) return; // 5°
    this.at.copy(p); this.seen.copy(this.dir);
    // Looked for with a wider eye than the camera's, so a turn of the head finds things ready.
    this.cam.position.copy(p); this.cam.quaternion.copy(camera.quaternion); this.cam.fov = Math.min(120, camera.fov + 14); this.cam.aspect = camera.aspect * 1.12; this.cam.near = 0.1; this.cam.far = 4000; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
    const v = this.view; v.x = p.x; v.y = p.y; v.z = p.z; v.quality = THICK[settings.quality]; v.stamp++; v.budget = moved > 25 ? 1e9 : 14;
    this.again = false;
    for (const f of this.flocks) { f.refresh(v, scale); if (f.hungry) this.again = true; }
  }
}
