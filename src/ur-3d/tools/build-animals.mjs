// Make the small animal models the game ships from Quaternius's CC0 originals.
//   node tools/build-animals.mjs <dir with Donkey.glb and Bull.glb>
// Merges each model into one mesh whose vertex colours are a painted coat (no textures),
// keeps only the clips the game uses, drops constant tracks, and writes
// public/models/animals/{donkey,ox}.glb.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

globalThis.FileReader ??= class { // GLTFExporter wants one; Node has only Blob
  readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); }
};
const src = process.argv[2];
if (!src) { console.error('usage: node tools/build-animals.mjs <source dir>'); process.exit(1); }
const out = path.resolve('public/models/animals');
fs.mkdirSync(out, { recursive: true });

const C = (hex) => new THREE.Color(hex);
const mix = (a, b, t) => a.clone().lerp(b, Math.max(0, Math.min(1, t)));
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

/** Coats, painted on the bind pose. p: position 0..1 of the box (x across, y up, z tail→nose). */
const coats = {
  donkey(mat, p, n) {
    const dun = C(0x8d7b68), dark = C(0x2c241e), pale = C(0xcfc3b0), hoof = C(0x2a2320);
    if (/Eye_Dark/.test(mat)) return C(0x0c0907);
    if (/Eye_White/.test(mat)) return C(0x1a120c);
    if (/Hooves/.test(mat)) return hoof;
    if (/Hair/.test(mat)) return dark;
    if (/Muzzle/.test(mat)) return C(0x3a302b);
    if (/Main_Dark/.test(mat)) return C(0x3b312a);
    if (/Main_Light/.test(mat)) return mix(pale, dun, p.y > 0.78 && p.z < 0.93 ? 0.75 : 0.15); // no staring rings about the eyes
    let c = dun.clone();
    c = mix(c, pale, ss(0.1, -0.75, n.y) * ss(0.25, 0.4, p.y) * 0.85);          // belly
    c = mix(c, dark, (1 - ss(0.02, 0.06, Math.abs(p.x - 0.5))) * ss(0.4, 0.9, n.y) * 0.8);      // dorsal stripe
    if (p.y < 0.3) c = mix(c, C(0xa99a86), ss(0.3, 0.12, p.y) * 0.6);           // legs paler
    return c;
  },
  ox(mat, p, n) {
    const red = C(0x80603f), dark = C(0x3d2c1f), pale = C(0xbfa684);
    if (/Eye_Black/.test(mat)) return C(0x0c0907);
    if (/Eye_White/.test(mat)) return C(0x2a2018);
    if (/Hooves/.test(mat)) return C(0x2b211a);
    if (/Horns/.test(mat)) return C(0xb9a988);
    if (/Muzzle/.test(mat)) return C(0x4a342a);
    let c = mix(red, dark, ss(0.62, 0.95, p.z) * 0.5);
    c = mix(c, pale, ss(0.0, -0.8, n.y) * 0.6);
    c = mix(c, dark, ss(0.28, 0.08, p.y) * 0.55);
    return c;
  },
};

async function build(file, name, height, clips) {
  const b = fs.readFileSync(path.join(src, file));
  const gltf = await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '');
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  const parts = [];
  root.traverse((o) => { if (o.isSkinnedMesh) parts.push(o); });
  const skel = parts[0].skeleton;
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  // Everything in world space at the rest pose (Y up, nose to +Z), as a soup of triangles.
  const pos = [], mats = [], si = [], sw = [];
  const box = new THREE.Box3();
  for (const m of parts) {
    const g = m.geometry;
    for (let q = 0; q < g.index.count; q++) {
      const i = g.index.getX(q);
      v.fromBufferAttribute(g.attributes.position, i);
      m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld);
      box.expandByPoint(v);
      pos.push(v.x, v.y, v.z); mats.push(m.material.name);
      const w = [0, 1, 2, 3].map((k) => g.attributes.skinWeight.getComponent(i, k)), sum = w.reduce((a, x) => a + x, 0) || 1;
      let acc = 0;
      for (let k = 0; k < 4; k++) {
        const bone = m.skeleton.bones[g.attributes.skinIndex.getComponent(i, k)];
        si.push(Math.max(0, skel.bones.indexOf(bone)));
        const x = k < 3 ? Math.round((w[k] / sum) * 255) : 255 - acc; acc += x; sw.push(Math.max(0, x));
      }
    }
  }
  const size = box.getSize(new THREE.Vector3());
  console.log(name, 'parts', parts.length, 'size', size.toArray().map((x) => x.toFixed(2)));
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g = toCreasedNormals(g, 1.05); // round the flat-shaded facets, keep real edges
  const col = new Uint8Array(pos.length);
  for (let i = 0; i < mats.length; i++) {
    v.fromBufferAttribute(g.attributes.position, i); n.fromBufferAttribute(g.attributes.normal, i);
    const p = { x: (v.x - box.min.x) / size.x, y: (v.y - box.min.y) / size.y, z: (v.z - box.min.z) / size.z };
    const c = coats[name](mats[i], p, n).clone();
    c.multiplyScalar(0.9 + 0.2 * noise(Math.round(v.x * 200 / size.x), Math.round(v.y * 200 / size.y), Math.round(v.z * 200 / size.z)));
    col[i * 3] = Math.min(255, c.r * 255); col[i * 3 + 1] = Math.min(255, c.g * 255); col[i * 3 + 2] = Math.min(255, c.b * 255);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(si), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(sw), 4, true));
  g = mergeVertices(g, size.y * 1e-5);
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.name = name;
  for (const m of parts) m.parent.remove(m);
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(skel.bones), new THREE.Matrix4());
  const anims = clips.map((c) => {
    const a = gltf.animations.find((q) => q.name === c) ?? gltf.animations.find((q) => q.name.endsWith('|' + c));
    if (!a) throw new Error(`${name}: no clip ${c}; has ${gltf.animations.map((q) => q.name)}`);
    const k = a.clone(); k.name = c;
    k.tracks = k.tracks.filter((t) => !/\.scale$/.test(t.name)).map((t) => {
      // A track that never moves keeps one key.
      const s = t.getValueSize(); let still = true;
      for (let i = s; i < t.values.length && still; i++) if (Math.abs(t.values[i] - t.values[i % s]) > 1e-4) still = false;
      if (still) { t.times = t.times.slice(0, 1); t.values = t.values.slice(0, s); }
      return t;
    });
    return k.optimize();
  });
  root.userData = { height, source: 'Quaternius, CC0' };
  const bin = await new GLTFExporter().parseAsync(root, { binary: true, animations: anims, onlyVisible: false });
  fs.writeFileSync(path.join(out, name + '.glb'), Buffer.from(bin));
  console.log(`${name}.glb ${(bin.byteLength / 1024).toFixed(0)} KB, ${g.index.count / 3} triangles, ${g.attributes.position.count} vertices, clips ${clips}`);
}

await build('Donkey.glb', 'donkey', 1.45, ['Idle', 'Idle_2', 'Idle_Headlow', 'Eating', 'Walk', 'Gallop', 'Gallop_Jump', 'Attack_Kick']);
await build('Bull.glb', 'ox', 1.5, ['Idle', 'Idle_2', 'Eating', 'Walk', 'Gallop']);
