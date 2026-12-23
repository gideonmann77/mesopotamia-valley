import * as THREE from 'three';

/**
 * One key light (sun, or moon) and a sky/ground fill. Shadows: none, one near map, or three
 * nested maps, each a DirectionalLight of its own; `chunks.ts` shades with the first and picks
 * the finest map that covers the point. Boxes follow the camera in whole texels and turn with
 * the sun in small steps, so nothing crawls; the wide maps are redrawn only now and then.
 */
interface Cascade { light: THREE.DirectionalLight; half: number; every: number; age: number; x: number; y: number; step: number }

const LAYOUT: Record<'near' | 'cascades', { half: number; size: number; every: number }[]> = {
  near: [{ half: 46, size: 2048, every: 1 }],
  cascades: [{ half: 17, size: 2048, every: 1 }, { half: 75, size: 2048, every: 3 }, { half: 340, size: 2048, every: 24 }],
};
const DEPTH = 420;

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

  configure(mode: 'none' | 'near' | 'cascades') {
    if (mode === this.mode) return;
    this.mode = mode;
    for (const k of this.cascades) { k.light.shadow.map?.depthTexture?.dispose(); k.light.shadow.map?.dispose(); this.group.remove(k.light, k.light.target); k.light.dispose(); }
    const layout = mode === 'none' ? [{ half: 0, size: 16, every: 1 }] : LAYOUT[mode];
    this.cascades = layout.map((l, i) => {
      const light = new THREE.DirectionalLight(0xffffff, 1), s = light.shadow, texel = (2 * l.half) / l.size;
      light.castShadow = mode !== 'none';
      s.mapSize.set(l.size, l.size); s.autoUpdate = false; s.needsUpdate = true;
      s.camera.left = s.camera.bottom = -l.half; s.camera.right = s.camera.top = l.half; s.camera.near = 1; s.camera.far = DEPTH * 2; s.camera.updateProjectionMatrix();
      s.bias = -0.00004 - i * 0.00012; s.normalBias = Math.min(texel * 1.6 + 0.012, 0.32); s.radius = i === 0 ? 1.9 : 1.4;
      this.group.add(light, light.target);
      return { light, half: l.half, every: l.every, age: 1e9, x: NaN, y: NaN, step: i === 2 ? texel * 64 : texel };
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
    this.cascades.forEach((k, i) => {
      const l = k.light;
      l.color.copy(color); l.intensity = i === 0 ? intensity : 0.0001;
      if (this.mode === 'none') { l.position.copy(d); l.target.position.set(0, 0, 0); return; }
      this.c.copy(p).addScaledVector(this.fwd, k.half * (i === 2 ? 0.25 : 0.62)).sub(this.anchor);
      const x = Math.round(this.c.dot(this.right) / k.step) * k.step, y = Math.round(this.c.dot(this.up) / k.step) * k.step;
      k.age++;
      const moved = x !== k.x || y !== k.y;
      if (!(turned && (i < 2 || jump || k.age > 6)) && k.age < k.every && !(moved && (i !== 1 || k.age > 1))) return;
      if (intensity <= 0.0005) return;
      k.age = 0; k.x = x; k.y = y;
      const z = this.c.dot(d);
      l.target.position.copy(this.anchor).addScaledVector(this.right, x).addScaledVector(this.up, y).addScaledVector(d, z);
      l.position.copy(l.target.position).addScaledVector(d, DEPTH);
      l.updateMatrixWorld(); l.target.updateMatrixWorld();
      l.shadow.needsUpdate = true;
    });
    // Shading reads direction from the first light even when its map was left alone this frame.
  }
  /** The lights whose shadow maps have been drawn, finest first. */
  maps(): THREE.DirectionalLight[] { return this.mode === 'none' ? [] : this.cascades.map((k) => k.light).filter((l) => l.shadow.map); }
  get shadowMap() { return this.mode === 'none' ? null : (this.key.shadow.map?.depthTexture ?? null); }
}
