import * as THREE from 'three';
import { FAR_LAYER, MID_LAYER, NEAR_LAYER } from './casters';

/**
 * One key light (sun, or moon) and a sky/ground fill. Shadows: none, one near map, or three
 * nested maps, each a DirectionalLight of its own; `chunks.ts` shades with the first and picks
 * the finest map that covers the point. Boxes follow the camera in whole texels and turn with
 * the sun in small steps, so nothing crawls. The wider a map, the seldomer it is drawn and the
 * less goes into it (`casters.ts`), and no two of the wide ones are drawn in one frame.
 */
interface Spec { half: number; size: number; /** least frames between drawings, and most */ every: [number, number]; /** how far the box is pushed ahead, in halves */ ahead: number; /** the grid it moves on, texels */ grid: number; layer: number }
interface Cascade { light: THREE.DirectionalLight; spec: Spec; age: number; x: number; y: number; step: number; turned: boolean }

export const LAYOUT: Record<'near' | 'cascades', Spec[]> = {
  near: [{ half: 34, size: 2048, every: [2, 2], ahead: 0.66, grid: 1, layer: NEAR_LAYER }],
  cascades: [
    { half: 15, size: 2048, every: [1, 1], ahead: 0.66, grid: 1, layer: NEAR_LAYER },
    { half: 58, size: 2048, every: [3, 6], ahead: 0.6, grid: 16, layer: MID_LAYER },
    { half: 190, size: 2048, every: [8, 600], ahead: 0.45, grid: 64, layer: FAR_LAYER },
  ],
};
/** Nothing in the city stands higher than this over the ground its shadow falls on. */
const TALLEST = 30;
const REACH = 420;

/** How far up the light, and down it, a map's box must go so that no caster and no receiver is cut off. */
export function boxDepth(half: number, sinAlt: number): { up: number; down: number } {
  const s = Math.max(0.05, sinAlt), cot = Math.sqrt(1 - Math.min(1, s * s)) / s;
  return { up: Math.min(REACH, half * Math.min(cot, 4) + TALLEST / s), down: Math.min(REACH, half * Math.min(cot, 4) + 30) };
}

export class Lights {
  readonly group = new THREE.Group();
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  /** The direction shadows are drawn from: `dir` moved in steps. */
  readonly stepped = new THREE.Vector3(0, 1, 0);
  private cascades: Cascade[] = [];
  private mode = '';
  private right = new THREE.Vector3(); private up = new THREE.Vector3(); private c = new THREE.Vector3(); private anchor = new THREE.Vector3(1e9, 0, 0);
  private fwd = new THREE.Vector3();

  constructor() { this.group.name = 'lights'; this.group.add(this.hemi); this.configure('none'); }

  get key() { return this.cascades[0]!.light; }
  /** Metres within which a caster can matter to the finest map. */
  get nearReach() { return this.mode === 'none' ? 0 : this.cascades[0]!.spec.half * 2.4 + 12; }

  configure(mode: 'none' | 'near' | 'cascades') {
    if (mode === this.mode) return;
    this.mode = mode;
    for (const k of this.cascades) { k.light.shadow.map?.depthTexture?.dispose(); k.light.shadow.map?.dispose(); this.group.remove(k.light, k.light.target); k.light.dispose(); }
    const layout: Spec[] = mode === 'none' ? [{ half: 0, size: 16, every: [1, 1], ahead: 0, grid: 1, layer: NEAR_LAYER }] : LAYOUT[mode];
    this.cascades = layout.map((spec, i) => {
      const light = new THREE.DirectionalLight(0xffffff, 1), s = light.shadow, texel = (2 * spec.half) / spec.size;
      light.castShadow = mode !== 'none';
      s.mapSize.set(spec.size, spec.size); s.autoUpdate = false; s.needsUpdate = true;
      s.camera.left = s.camera.bottom = -spec.half; s.camera.right = s.camera.top = spec.half;
      s.camera.layers.set(spec.layer);
      s.normalBias = Math.min(texel * 1.6 + 0.012, 0.3); s.radius = i === 0 ? 1.9 : 1.4;
      this.group.add(light, light.target);
      return { light, spec, age: 1e9, x: NaN, y: NaN, step: texel * spec.grid, turned: true };
    });
  }

  /** Call every frame before drawing. `dir` points to the light. */
  update(dir: THREE.Vector3, color: THREE.Color, intensity: number, camera: THREE.Camera, jump: boolean) {
    let turned = jump;
    if (this.stepped.angleTo(dir) > 0.0022) { this.stepped.copy(dir); turned = true; }
    const d = this.stepped, p = camera.position;
    // Texel grid measured from a point near by, so the grid does not slide as the light turns.
    if (this.anchor.distanceToSquared(p) > 64 * 64) { this.anchor.set(Math.round(p.x / 32) * 32, Math.round(p.y / 32) * 32, Math.round(p.z / 32) * 32); turned = true; }
    this.right.set(0, 1, 0).cross(d).normalize(); this.up.crossVectors(d, this.right);
    camera.getWorldDirection(this.fwd); this.fwd.y = 0; this.fwd.normalize();
    let wide = false; // one wide map a frame
    for (let i = 0; i < this.cascades.length; i++) {
      const k = this.cascades[i]!, l = k.light, { half, every, ahead } = k.spec;
      l.color.copy(color); l.intensity = i === 0 ? intensity : 0.0001;
      if (this.mode === 'none') { l.position.copy(d); l.target.position.set(0, 0, 0); return; }
      if (turned) k.turned = true;
      k.age++;
      if (intensity <= 0.0005) continue;
      this.c.copy(p).addScaledVector(this.fwd, half * ahead).sub(this.anchor);
      const x = Math.round(this.c.dot(this.right) / k.step) * k.step, y = Math.round(this.c.dot(this.up) / k.step) * k.step;
      if (every[1] > 1 && !jump) {
        // Turned on his heel or carried off: the box is well out of place, and is put right at once.
        const off = Math.max(Math.abs(x - k.x), Math.abs(y - k.y)), due = k.age >= every[1] || (k.age >= every[0] && (off > half * (i === 2 ? 0.12 : 0) || k.turned));
        if ((i > 0 && wide) || !(due || off > half * 0.4)) continue;
      }
      if (i > 0) wide = true;
      k.age = 0; k.x = x; k.y = y; k.turned = false;
      const s = l.shadow, cam = s.camera, box = boxDepth(half, d.y), z = this.c.dot(d), depth = box.up + box.down;
      cam.near = 0.5; cam.far = depth + 0.5; cam.updateProjectionMatrix();
      s.bias = -(0.03 + i * 0.07) / depth;
      l.target.position.copy(this.anchor).addScaledVector(this.right, x).addScaledVector(this.up, y).addScaledVector(d, z);
      l.position.copy(l.target.position).addScaledVector(d, box.up);
      l.updateMatrixWorld(); l.target.updateMatrixWorld();
      s.needsUpdate = true;
    }
    // Shading reads direction from the first light even when its map was left alone this frame.
  }
  /** The lights whose shadow maps have been drawn, finest first. */
  maps(): THREE.DirectionalLight[] { return this.mode === 'none' ? [] : this.cascades.map((k) => k.light).filter((l) => l.shadow.map); }
  get shadowMap() { return this.mode === 'none' ? null : (this.key.shadow.map?.depthTexture ?? null); }
}
