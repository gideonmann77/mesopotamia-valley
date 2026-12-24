import * as THREE from 'three';

/**
 * Shader programs, made ahead of need and never waited for in play.
 *
 * Making one costs a graphics driver 20–500 ms. three makes it at the moment a thing is first drawn, and the
 * whole page waits. Here instead each kind of thing (material × what its geometry has) is handed to the driver
 * early, a few at a time; the driver works on them beside the game (KHR_parallel_shader_compile); and until
 * one is done, what would need it is left out of the picture. Nothing is drawn with a program that is not ready.
 */
type Drawn = THREE.Object3D & { material: THREE.Material | THREE.Material[]; geometry: THREE.BufferGeometry };
interface Program { isReady(): boolean; getUniforms(): unknown }
interface Entry { mat: THREE.Material; obj: Drawn; stage: number; state: 0 | 1 | 2; programs: Program[] }
/** Lights, fog and target that programs are made for: those on the screen now, or those of a tier to come. */
export interface Stage { id: number; scene: THREE.Scene; toneMapping: THREE.ToneMapping; target: THREE.WebGLRenderTarget | null }

/** What of a thing, besides its material, decides which program it needs (three's own cache key, the part that varies here). */
export function kindOf(o: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material): number {
  const b = o as THREE.BatchedMesh & { _colorsTexture?: unknown }, i = o as THREE.InstancedMesh, a = g.attributes;
  return (b.isBatchedMesh ? 1 | (b._colorsTexture ? 2 : 0) : 0) | (i.isInstancedMesh ? 4 | (i.instanceColor ? 8 : 0) : 0)
    | (a.normal ? 16 : 0) | (m.vertexColors && a.color?.itemSize === 4 ? 32 : 0) | ((o as THREE.SkinnedMesh).isSkinnedMesh ? 64 : 0);
}
const drawable = (o: THREE.Object3D): o is Drawn => !!(o as THREE.Mesh).isMesh || !!(o as THREE.Points).isPoints || !!(o as THREE.Line).isLine || !!(o as THREE.Sprite).isSprite;

export class Warmer {
  /** Off: everything is drawn at once and three makes programs as it goes (tools, screenshots). */
  gate = false;
  private known = new WeakMap<THREE.Material, Map<number, Entry>>();
  private queue: Entry[] = []; private started: Entry[] = [];
  readonly parallel: boolean;
  private stage!: Stage;

  constructor(private r: THREE.WebGLRenderer, private cam: THREE.Camera) {
    this.parallel = !!r.extensions.get('KHR_parallel_shader_compile');
    const draw = r.renderBufferDirect, self = this;
    r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      // Only the view itself: shadow maps (no scene) and full-screen passes have few and small programs of their own.
      if (self.gate && camera === cam && scene && !self.ready(material, geometry, object as Drawn)) return;
      draw.call(r, camera, scene, geometry, material, object, group);
    };
  }

  /** What is on the screen from now on. */
  use(stage: Stage) { this.stage = stage; }
  /** Programs asked for and not yet there. */
  get waiting() { return this.queue.length + this.started.length; }

  private entry(mat: THREE.Material, g: THREE.BufferGeometry, obj: Drawn, stage: number): Entry {
    let kinds = this.known.get(mat); if (!kinds) this.known.set(mat, (kinds = new Map()));
    const k = kindOf(obj, g, mat) + stage * 128;
    let e = kinds.get(k); if (!e) { kinds.set(k, (e = { mat, obj, stage, state: 0, programs: [] })); this.queue.push(e); }
    return e;
  }
  private ready(mat: THREE.Material, g: THREE.BufferGeometry, obj: Drawn) {
    const e = this.entry(mat, g, obj, this.stage.id);
    if (e.state === 0 && this.queue[0] !== e) { const i = this.queue.indexOf(e); if (i > 0) { this.queue.splice(i, 1); this.queue.unshift(e); } } // wanted now
    return e.state === 2;
  }

  /** Put in the queue whatever under `root` will need a program, `first` ones ahead of the rest. */
  add(root: THREE.Object3D, stage = this.stage, first?: (o: Drawn) => boolean): Entry[] {
    const out: Entry[] = [];
    root.traverse((o) => {
      // Things that are only there to cast a shadow, and batches with nothing in them yet, are never drawn in the view.
      if (!drawable(o) || !o.layers.test(this.cam.layers) || !(o.geometry?.attributes.position || (o as unknown as THREE.Sprite).isSprite) || (first && !first(o))) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) { const e = this.entry(m, o.geometry, o, stage.id); if (e.state !== 2 && !out.includes(e)) out.push(e); }
    });
    return out;
  }

  /** Hand one to the driver. Costs this thread the writing of the shader's text, a millisecond or three. */
  private start(e: Entry, stage: Stage) {
    const r = this.r, tone = r.toneMapping, target = r.getRenderTarget();
    // A stand-in without its children: `compile` goes down the tree, and they have entries of their own.
    const one = Object.create(e.obj, { children: { value: [] }, material: { value: e.mat }, visible: { value: true } }) as THREE.Object3D;
    try { r.toneMapping = stage.toneMapping; r.setRenderTarget(stage.target); r.compile(one, this.cam, stage.scene); }
    catch (err) { console.warn('[render] ' + e.mat.name, err); }
    finally { r.toneMapping = tone; r.setRenderTarget(target); }
    e.programs = [...((r.properties.get(e.mat) as { programs?: Map<string, Program> }).programs?.values() ?? [])]; e.state = 1;
  }

  /** Once a frame, or in a loop behind the loading screen: up to `n` handed over, and as many taken into use. */
  pump(n: number, stages: readonly Stage[] = [this.stage]) {
    const at = this.started.length;
    // Without the extension nobody can say when a program is done: let the driver have a frame, then wait for one at a time.
    let use = this.parallel ? n * 2 : 1;
    for (let i = 0; i < at && use > 0; ) {
      const e = this.started[i]!;
      if (!e.programs.every((p) => p.isReady())) { i++; continue; }
      for (const p of e.programs) p.getUniforms();
      e.state = 2; this.started.splice(i, 1); use--;
      if (i >= this.started.length) break;
    }
    // Not all at once: the driver's own threads are few, and a queue there cannot be reordered.
    for (let k = 0; k < n && this.queue.length && this.started.length < 24; k++) {
      const e = this.queue.shift()!, stage = stages.find((s) => s.id === e.stage);
      if (!stage) { this.known.get(e.mat)?.forEach((v, key, m) => { if (v === e) m.delete(key); }); k--; continue; } // of a tier that never came
      this.start(e, stage); this.started.push(e);
    }
  }
}
