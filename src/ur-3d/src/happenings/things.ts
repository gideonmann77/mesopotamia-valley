import * as THREE from 'three';
import type { Game, MaterialName, Vec3 } from '../core/api';

/** The few things the street needs that are not in the props' store: made in code, moved by whoever uses them. */
export type ThingKind = 'purse' | 'bier' | 'moonboat' | 'yoke' | 'bricks' | 'net' | 'bread_tray' | 'liver' | 'drum';
export interface Thing { set(x: number, y: number, z: number, yaw?: number, pitch?: number): void; scale(k: number): void; show(v: boolean): void; remove(): void }
const NOTHING: Thing = { set() {}, scale() {}, show() {}, remove() {} };

type Part = [MaterialName, THREE.BufferGeometry, number];
const cyl = (r0: number, r1: number, h: number, n = 9) => new THREE.CylinderGeometry(r1, r0, h, n);
const lathe = (p: number[][], n = 14) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);

function parts(kind: ThingKind): Part[] {
  const out: Part[] = [], add = (m: MaterialName, g: THREE.BufferGeometry, c: number) => out.push([m, g, c]);
  switch (kind) {
    case 'purse':
      add('cloth', lathe([[0, 0], [0.07, 0.01], [0.085, 0.06], [0.06, 0.11], [0.025, 0.135], [0.05, 0.17]]), 0x8a6a45);
      add('rope', new THREE.TorusGeometry(0.03, 0.008, 5, 10).rotateX(Math.PI / 2).translate(0, 0.135, 0), 0x5b4630); break;
    case 'bier': // two poles, a reed mat, someone under a cloth
      for (const x of [-0.33, 0.33]) add('wood', cyl(0.03, 0.03, 2.9).rotateX(Math.PI / 2).translate(x, 0, 0), 0x7a5a3a);
      add('reed_mat', new THREE.BoxGeometry(0.68, 0.03, 1.9).translate(0, 0.03, 0), 0xffffff);
      add('cloth', new THREE.CapsuleGeometry(0.19, 1.3, 5, 12).rotateX(Math.PI / 2).scale(1.15, 0.85, 1).translate(0, 0.2, 0.05), 0xe6dcc6);
      add('cloth', new THREE.SphereGeometry(0.135, 12, 9).scale(1, 0.95, 1.1).translate(0, 0.21, -0.82), 0xe6dcc6);
      for (const z of [-0.45, 0.1, 0.6]) add('rope', new THREE.TorusGeometry(0.2, 0.012, 5, 14).scale(1.12, 0.9, 1).translate(0, 0.2, z), 0x7d6a48); break;
    case 'moonboat': { // Nanna's boat: a crescent, horns up, a lamp-lit booth amidships, on carrying poles
      const c = new THREE.TorusGeometry(1.15, 0.19, 9, 34, Math.PI * 0.86).rotateZ(Math.PI * 1.07), p = c.attributes.position!;
      for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.abs(p.getX(i)) / 1.15); p.setZ(i, p.getZ(i) * (1.5 - 1.1 * t * t)); p.setY(i, (p.getY(i) + 1.15) * 0.86); }
      c.computeVertexNormals(); c.rotateY(Math.PI / 2); add('reed', c, 0xe9d28c);
      for (const x of [-0.42, 0.42]) add('wood', cyl(0.035, 0.035, 3.8).rotateX(Math.PI / 2).translate(x, -0.08, 0), 0x7a5a3a);
      add('cloth', new THREE.BoxGeometry(0.42, 0.52, 0.6).translate(0, 0.42, 0), 0xe8dcc0);
      add('cloth', cyl(0.36, 0.05, 0.26, 4).rotateY(Math.PI / 4).translate(0, 0.8, 0), 0x9c3b28);
      const disc = new THREE.TorusGeometry(0.2, 0.035, 7, 20, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(0, 1.28, 0); add('copper', disc, 0xe8c25a);
      add('wood', cyl(0.015, 0.015, 0.3).translate(0, 0.98, 0), 0x7a5a3a); break;
    }
    case 'yoke': // a pole over two men's shoulders, a great jar hung from it
      add('wood', cyl(0.035, 0.03, 2.4).rotateX(Math.PI / 2), 0x7a5a3a);
      add('pottery', lathe([[0, -0.95], [0.08, -0.93], [0.22, -0.7], [0.25, -0.5], [0.17, -0.32], [0.1, -0.26], [0.13, -0.2], [0.1, -0.2]], 16), 0xc79a68);
      add('bitumen', new THREE.SphereGeometry(0.1, 10, 6).scale(1, 0.5, 1).translate(0, -0.2, 0), 0xffffff);
      for (const s of [-1, 1]) add('rope', cyl(0.012, 0.012, 0.75, 5).rotateX(s * 0.32).translate(0, -0.35, s * 0.13), 0x8c7448); break;
    case 'bricks': // a hundred or so as they are stacked, for scaling from the ground up
      for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) for (let z = 0; z < 2; z++) {
        if (y === 4 && x > 3) continue;
        const turn = y % 2, j = ((x * 7 + y * 3 + z * 5) % 5) * 0.012;
        add('bakedbrick', new THREE.BoxGeometry(0.29, 0.085, 0.29).rotateY(j).translate((x - 2.5) * 0.305 + (turn ? 0.06 : 0) + j, 0.045 + y * 0.09, (z - 0.5) * 0.305 + j), [0xffffff, 0xe8d0c0, 0xf4e4d8][(x + y + z) % 3]!);
      } break;
    case 'net': add('rope', new THREE.TorusGeometry(1.1, 0.02, 4, 26).rotateX(Math.PI / 2), 0xb9a878); for (let k = 0; k < 7; k++) add('rope', cyl(0.006, 0.006, 2.1, 3).rotateX(Math.PI / 2).rotateY((k * Math.PI) / 7), 0xb9a878); break;
    case 'bread_tray': add('basket', cyl(0.3, 0.34, 0.07, 16), 0xffffff); for (let k = 0; k < 7; k++) add('mudbrick', cyl(0.11, 0.11, 0.025, 12).translate(Math.cos(k * 1.05) * (k ? 0.17 : 0), 0.06 + (k ? 0 : 0.03), Math.sin(k * 1.05) * (k ? 0.17 : 0)), 0xe2b878); break;
    case 'liver': add('pottery', cyl(0.2, 0.22, 0.03, 16), 0xb98a5c); add('cloth', new THREE.SphereGeometry(0.13, 12, 8).scale(1.1, 0.28, 0.8).translate(0, 0.04, 0), 0x6b2320); break;
    case 'drum': add('wood', cyl(0.2, 0.2, 0.13, 18).rotateX(Math.PI / 2), 0x7a5a3a); for (const s of [-1, 1]) add('cloth', cyl(0.205, 0.205, 0.012, 18).rotateX(Math.PI / 2).translate(0, 0, s * 0.066), 0xdcc9a4); break;
  }
  return out;
}

function build(g: Game, kind: ThingKind): THREE.Group {
  const by = new Map<MaterialName, THREE.BufferGeometry[]>(), root = new THREE.Group();
  for (const [m, geo, colour] of parts(kind)) {
    const q = geo.index ? geo.toNonIndexed() : geo, n = q.attributes.position!.count, c = new THREE.Color(colour), arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
    q.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    by.set(m, [...(by.get(m) ?? []), q]);
  }
  for (const [m, list] of by) {
    const out = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]] as const) {
      const all = list.flatMap((q) => Array.from(q.attributes[name]!.array)); out.setAttribute(name, new THREE.Float32BufferAttribute(all, size));
    }
    const mesh = new THREE.Mesh(out, g.look.material(m));
    g.look.shadows?.(mesh, true, true); root.add(mesh);
  }
  return root;
}

/** Hands out things and takes them back. Without a document (tests) they are only pretended. */
export class Things {
  private spare = new Map<ThingKind, THREE.Group[]>();
  /** Handed out and not yet returned. */
  out = 0;
  constructor(private g: Game) {}
  add(kind: ThingKind, at?: Vec3): Thing {
    this.out++;
    let gone = false;
    const back = () => { if (gone) return false; gone = true; this.out--; return true; };
    if (typeof document === 'undefined') return { ...NOTHING, remove: () => { back(); } };
    const o = this.spare.get(kind)?.pop() ?? build(this.g, kind);
    o.visible = true; o.scale.setScalar(1); o.rotation.set(0, 0, 0, 'YXZ'); if (at) o.position.set(at.x, at.y, at.z);
    this.g.scene.add(o);
    return {
      set: (x, y, z, yaw = 0, pitch = 0) => { o.position.set(x, y, z); o.rotation.set(pitch, yaw, 0, 'YXZ'); },
      scale: (k) => { o.scale.set(1, Math.max(0.02, k), 1); }, show: (v) => { o.visible = v; },
      remove: () => { if (!back()) return; this.g.scene.remove(o); const l = this.spare.get(kind); if (l) l.push(o); else this.spare.set(kind, [o]); },
    };
  }
}

/** Ropes between two points, drawn afresh each frame: tow lines, halters, a prisoner's cord. */
export class Ropes {
  private mesh: THREE.InstancedMesh | null = null;
  private list: { a: Vec3; b: Vec3; sag: number }[] = [];
  private n = 0;
  constructor(g: Game, private max = 40) {
    if (typeof document === 'undefined') return;
    const N = 10, r = 0.013, pos: number[] = [], nor: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, y = -4 * t * (1 - t);
      for (let s = 0; s < 4; s++) { const w = (s * Math.PI) / 2; pos.push(Math.cos(w) * r, y, t); nor.push(Math.cos(w), Math.sin(w), 0); }
      if (i) for (let s = 0; s < 4; s++) { const a = (i - 1) * 4 + s, b = (i - 1) * 4 + ((s + 1) % 4); idx.push(a, b, a + 4, b, b + 4, a + 4); }
    }
    // The thickness: a second ring of points a little above, so that the sag scale does not flatten it.
    const geo = new THREE.BufferGeometry(), up = new Float32Array((N + 1) * 4);
    for (let i = 0; i < up.length; i++) up[i] = Math.sin(((i % 4) * Math.PI) / 2) * r;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('aUp', new THREE.BufferAttribute(up, 1)); geo.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({ color: 0x9a8258, roughness: 1, side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aUp;').replace('#include <project_vertex>', 'vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0); mvPosition.y += aUp; mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false;
    g.scene.add(this.mesh); g.look.shadows?.(this.mesh, true, false);
  }
  begin() { this.n = 0; }
  /** From a to b with so many metres of slack in the middle. */
  put(a: Vec3, b: Vec3, sag: number) {
    if (this.n >= this.max) return;
    const l = (this.list[this.n] ??= { a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 0, z: 0 }, sag: 0 });
    this.n++; l.a.x = a.x; l.a.y = a.y; l.a.z = a.z; l.b.x = b.x; l.b.y = b.y; l.b.z = b.z; l.sag = sag;
  }
  private m = new THREE.Matrix4(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private z = new THREE.Vector3();
  draw() {
    const M = this.mesh;
    if (!M) return;
    for (let i = 0; i < this.n; i++) {
      const l = this.list[i]!;
      this.z.set(l.b.x - l.a.x, l.b.y - l.a.y, l.b.z - l.a.z); this.x.set(this.z.z, 0, -this.z.x).normalize(); this.y.set(0, Math.max(0.01, l.sag), 0);
      M.setMatrixAt(i, this.m.makeBasis(this.x, this.y, this.z).setPosition(l.a.x, l.a.y, l.a.z));
    }
    M.count = this.n; M.visible = this.n > 0; if (this.n) M.instanceMatrix.needsUpdate = true;
  }
}
