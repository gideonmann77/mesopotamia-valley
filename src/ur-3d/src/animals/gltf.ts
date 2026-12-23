import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { bake, type ClipDef, type Model } from './vat';

export interface Extra {
  /** A piece of gear riding on one bone, in final model space (nose to -Z, feet at 0). */
  geometry: THREE.BufferGeometry; bone: string;
}
export interface FileModel { model: Model; gear: Record<string, Model> }

/** Load a model made by tools/build-animals.mjs and bake its clips (and the same clips for its gear). */
export async function loadAnimal(url: string, height: number, clips: Record<string, { from: string; fps: number; loop?: boolean }>,
                                 gear: Record<string, Extra[]> = {}): Promise<FileModel> {
  const gltf = await new GLTFLoader().loadAsync(url);
  let mesh: THREE.SkinnedMesh | null = null;
  gltf.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh; });
  const m = mesh! as THREE.SkinnedMesh, g = m.geometry, skel = m.skeleton;
  gltf.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromBufferAttribute(g.attributes.position as THREE.BufferAttribute);
  const s = height / (box.max.y - box.min.y);
  // The files look along +Z with feet at y = 0; ours look along -Z.
  const fit = new THREE.Matrix4().makeRotationY(Math.PI).scale(new THREE.Vector3(s, s, s));
  fit.multiply(new THREE.Matrix4().makeTranslation(0, -box.min.y, -(box.min.z * 0.5 + box.max.z * 0.5)));
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const byName = new Map(gltf.animations.map((a) => [a.name, a]));
  const defs: ClipDef[] = Object.entries(clips).map(([name, c]) => ({ name, duration: byName.get(c.from)!.duration, fps: c.fps, loop: c.loop ?? true }));
  const mats = skel.bones.map(() => new THREE.Matrix4());
  let posed = '';
  const pose = (clip: string, t: number) => {
    const key = clip + t;
    if (key === posed) return;
    posed = key;
    mixer.stopAllAction();
    const a = mixer.clipAction(byName.get(clips[clip]!.from)!);
    a.reset(); a.loop = THREE.LoopRepeat; a.play();
    mixer.setTime(Math.min(t, a.getClip().duration - 1e-4));
    gltf.scene.updateMatrixWorld(true);
    for (let i = 0; i < mats.length; i++) mats[i]!.copy(fit).multiply(skel.bones[i]!.matrixWorld).multiply(skel.boneInverses[i]!).multiply(m.bindMatrix);
  };
  const P = g.attributes.position!.array as Float32Array, N = g.attributes.normal!.array as Float32Array;
  const SI = g.attributes.skinIndex!, SW = g.attributes.skinWeight!;
  const count = g.attributes.position!.count;
  const bi = new Uint8Array(count * 4), bw = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) { bi[i * 4 + k] = SI.getComponent(i, k); bw[i * 4 + k] = SW.getComponent(i, k); }
  const model = bake(out(g, fit), defs, (op, on, clip, t) => {
    pose(clip, t);
    for (let i = 0; i < count; i++) {
      const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!, a = N[i * 3]!, b = N[i * 3 + 1]!, c = N[i * 3 + 2]!;
      let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 4; k++) {
        const w = bw[i * 4 + k]!;
        if (w === 0) continue;
        const e = mats[bi[i * 4 + k]!]!.elements;
        px += w * (e[0]! * x + e[4]! * y + e[8]! * z + e[12]!); py += w * (e[1]! * x + e[5]! * y + e[9]! * z + e[13]!); pz += w * (e[2]! * x + e[6]! * y + e[10]! * z + e[14]!);
        nx += w * (e[0]! * a + e[4]! * b + e[8]! * c); ny += w * (e[1]! * a + e[5]! * b + e[9]! * c); nz += w * (e[2]! * a + e[6]! * b + e[10]! * c);
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      op[i * 3] = px; op[i * 3 + 1] = py; op[i * 3 + 2] = pz; on[i * 3] = nx / l; on[i * 3 + 1] = ny / l; on[i * 3 + 2] = nz / l;
    }
  });
  const gearOut: Record<string, Model> = {};
  const back = fit.clone().invert(), v = new THREE.Vector3(), n = new THREE.Vector3(), full = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const [name, parts] of Object.entries(gear)) {
    const merged = join(parts.map((p) => p.geometry));
    const bones = parts.map((p) => skel.bones.findIndex((b) => THREE.PropertyBinding.sanitizeNodeName(b.name) === p.bone || b.name === p.bone));
    if (bones.some((b) => b < 0)) throw new Error(`gear ${name}: no such bone among ${skel.bones.map((b) => b.name)}`);
    posed = '';
    gearOut[name] = bake(merged, defs, (op, on, clip, t) => {
      pose(clip, t);
      let i = 0;
      parts.forEach((p, k) => {
        full.copy(mats[bones[k]!]!).multiply(back); nm.getNormalMatrix(full);
        const gp = p.geometry.attributes.position!, gn = p.geometry.attributes.normal!;
        for (let q = 0; q < gp.count; q++, i++) {
          v.fromBufferAttribute(gp, q).applyMatrix4(full).toArray(op, i * 3);
          n.fromBufferAttribute(gn, q).applyMatrix3(nm).normalize().toArray(on, i * 3);
        }
      });
    });
  }
  return { model, gear: gearOut };
}

/** The drawn geometry: rest positions (for the coat's grain) in final space, colours, index. */
function out(g: THREE.BufferGeometry, fit: THREE.Matrix4) {
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', g.attributes.position!.clone()); o.setAttribute('normal', g.attributes.normal!.clone());
  o.setAttribute('color', g.attributes.color!.clone()); o.setIndex(g.index);
  o.applyMatrix4(fit);
  return o;
}

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  for (const p of parts) {
    const base = pos.length / 3, a = p.attributes.position!, n = p.attributes.normal!, c = p.attributes.color;
    for (let i = 0; i < a.count; i++) {
      pos.push(a.getX(i), a.getY(i), a.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      if (c) col.push(c.getX(i), c.getY(i), c.getZ(i)); else col.push(1, 1, 1);
    }
    if (p.index) for (let i = 0; i < p.index.count; i++) idx.push(base + p.index.getX(i));
    else for (let i = 0; i < a.count; i++) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
/** Paint a whole geometry one colour (or by a function of position). */
export function tint(g: THREE.BufferGeometry, c: number | ((x: number, y: number, z: number) => THREE.Color)): THREE.BufferGeometry {
  const a = g.attributes.position!, arr = new Float32Array(a.count * 3), k = typeof c === 'number' ? new THREE.Color(c) : null;
  for (let i = 0; i < a.count; i++) (k ?? (c as (x: number, y: number, z: number) => THREE.Color)(a.getX(i), a.getY(i), a.getZ(i))).toArray(arr, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
