import * as THREE from 'three';
import { Layer, type Game } from '../core/api';
import type { City } from './queries';
import { SURFACES } from './queries';
import { COARSE, FINE, fieldAt, isMeadow } from './plan/terrain';
import { WATER_LEVEL } from './plan/data';

/** The ground, the water and the bridges as meshes and colliders (docs/v2/city.md §2). */

const lin = (hex: number) => new THREE.Color(hex);
/** Vertex colours multiply the material, so a wanted colour is divided by the material's own. */
const over = (hex: number, base: number): [number, number, number] => { const a = lin(hex), b = lin(base); return [a.r / b.r, a.g / b.g, a.b / b.b]; };
const DUST = 0xab9069, FIELD = 0x8a7050;
const look = (base: number) => ({
  dust: over(0xac9169, base), trodden: over(0xb39a72, base), mudbrick: over(0xab9168, base), bakedbrick: over(0xa98863, base), mud: over(0x7a654c, base), bed: over(0x4c4434, base),
  stubble: over(0xb79c60, base), stubble2: over(0xa98d55, base), plough: over(0x7d6244, base), plough2: over(0x8c7050, base), green: over(0x76803f, base), fallow: over(0xa58d66, base), salt: over(0xcfc4ab, base), sesame: over(0x8a8644, base), grass: over(0x918850, base),
});
const TINT = { city: look(DUST), field: look(FIELD) };

const CHUNK = 64; // quads a side: 128 m of the fine grid, 256 m of the coarse

export class Ground {
  private chunks: { mesh: THREE.Mesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry; x: number; z: number; r: number; isFar: boolean }[] = [];
  readonly group = new THREE.Group();
  private bridgeColliders: number[] = [];
  private bridgeMesh: THREE.Mesh | null = null;

  constructor(private game: Game, private city: City) {
    this.group.name = 'city:ground';
    this.build(FINE, city.ground.fine, city.fineSurface, city.ground.fineWater, 'city');
    this.build(COARSE, city.ground.coarse, city.coarseSurface, city.ground.coarseWater, 'field');
    this.water();
    this.bridges();
    game.scene.add(this.group);
  }

  private build(q: typeof FINE | typeof COARSE, h: Float32Array, surf: Uint8Array, water: Float32Array, kind: 'city' | 'field') {
    const { x0, z0, step, nx, nz } = q, n = CHUNK + 1, size = CHUNK * step, T = TINT[kind], noise = this.city.ground.noise;
    const material = this.game.look.material(kind === 'city' ? 'dust' : 'field');
    const near: number[] = [], far: number[] = [];
    for (const [s, out] of [[1, near], [4, far]] as const) for (let z = 0; z < CHUNK; z += s) for (let x = 0; x < CHUNK; x += s) {
      const a = z * n + x, b = a + s, c = a + s * n, d = c + s;
      out.push(a, c, b, b, c, d); // split from (0,1) to (1,0), as Terrain.height and the collider
    }
    const skirt = (s: number, out: number[]) => {
      // A hem hangs from the far mesh's edge to hide the step to a near neighbour.
      for (let k = 0; k < CHUNK; k += s) for (const [a, b, off] of [[k, k + s, 0], [CHUNK * n + k + s, CHUNK * n + k, n], [(k + s) * n, k * n, 2 * n], [k * n + CHUNK, (k + s) * n + CHUNK, 3 * n]] as const) {
        const i = (v: number) => (off < 2 * n ? v % n : Math.floor(v / n)), A = n * n + off + i(a), B = n * n + off + i(b);
        out.push(a, b, A, b, B, A);
      }
    };
    skirt(4, far);
    const nearIx = new THREE.BufferAttribute(new Uint16Array(near), 1), farIx = new THREE.BufferAttribute(new Uint16Array(far), 1);
    for (let cz = 0; cz < (nz - 1) / CHUNK; cz++) for (let cx = 0; cx < (nx - 1) / CHUNK; cx++) {
      const X = x0 + cx * size, Z = z0 + cz * size;
      const wholly = kind === 'field' && X >= FINE.x0 && Z >= FINE.z0 && X + size <= 832 && Z + size <= 960;
      if (wholly) continue;
      const cut = kind === 'field' && X < 832 && X + size > FINE.x0 && Z < 960 && Z + size > FINE.z0;
      const pos = new Float32Array((n * n + 4 * n) * 3), nor = new Float32Array(pos.length), col = new Float32Array(pos.length), heights = new Float32Array(n * n);
      const at = (ix: number, iz: number) => h[Math.max(0, Math.min(nz - 1, iz)) * nx + Math.max(0, Math.min(nx - 1, ix))]!;
      let lo = Infinity, hi = -Infinity;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const ix = cx * CHUNK + i, iz = cz * CHUNK + j, g = iz * nx + ix, v = j * n + i, x = x0 + ix * step, z = z0 + iz * step, y = h[g]!;
        heights[v] = y; if (y < lo) lo = y; if (y > hi) hi = y;
        pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
        const dx = at(ix - 1, iz) - at(ix + 1, iz), dz = at(ix, iz - 1) - at(ix, iz + 1), l = Math.hypot(dx, 2 * step, dz);
        nor[v * 3] = dx / l; nor[v * 3 + 1] = (2 * step) / l; nor[v * 3 + 2] = dz / l;
        const s = SURFACES[surf[g]!]!, k = 0.9 + 0.2 * noise(x / 13, z / 13);
        let t = s === 'mud' ? (water[g]! < -1 ? T.bed : T.mud) : s === 'mudbrick' ? T.mudbrick : s === 'bakedbrick' ? T.bakedbrick : T.dust;
        if (s === 'field' || s === 'grass' || (s === 'dust' && kind === 'field')) {
          const f = fieldAt(x, z), odd = (f.strip + (f.parcel & 3)) % 2 === 0;
          t = s === 'grass' && isMeadow(x, z) ? T.grass : f.crop === 'stubble' ? (odd ? T.stubble : T.stubble2) : f.crop === 'plough' ? (odd ? T.plough : T.plough2) : T[f.crop];
          if (s === 'dust' && f.crop !== 'fallow' && f.crop !== 'salt') t = T.trodden;
        }
        col[v * 3] = t[0] * k; col[v * 3 + 1] = t[1] * k; col[v * 3 + 2] = t[2] * k;
      }
      for (let e = 0; e < 4; e++) for (let k = 0; k < n; k++) {
        const v = e === 0 ? k : e === 1 ? CHUNK * n + k : e === 2 ? k * n : k * n + CHUNK, o = n * n + e * n + k;
        for (let c = 0; c < 3; c++) { pos[o * 3 + c] = pos[v * 3 + c]!; nor[o * 3 + c] = nor[v * 3 + c]!; col[o * 3 + c] = col[v * 3 + c]!; }
        pos[o * 3 + 1]! -= 2.5;
      }
      const attrs = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), color: new THREE.BufferAttribute(col, 3) };
      const geo = (ix: THREE.BufferAttribute) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', attrs.position); g.setAttribute('normal', attrs.normal); g.setAttribute('color', attrs.color); g.setIndex(ix);
        g.boundingBox = new THREE.Box3(new THREE.Vector3(X, lo - 2.5, Z), new THREE.Vector3(X + size, hi, Z + size)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
        return g;
      };
      const keep = (ix: THREE.BufferAttribute) => {
        if (!cut) return ix;
        // Leave out what the fine grid covers.
        const out: number[] = [];
        for (let t = 0; t < ix.count; t += 3) {
          const v = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)], mx = (pos[v[0]! * 3]! + pos[v[1]! * 3]! + pos[v[2]! * 3]!) / 3, mz = (pos[v[0]! * 3 + 2]! + pos[v[1]! * 3 + 2]! + pos[v[2]! * 3 + 2]!) / 3;
          if (!(mx > FINE.x0 && mx < 832 && mz > FINE.z0 && mz < 960)) out.push(...v);
        }
        return new THREE.BufferAttribute(new Uint16Array(out), 1);
      };
      const g1 = geo(keep(nearIx)), g2 = cut ? g1 : geo(farIx), mesh = new THREE.Mesh(g1, material);
      mesh.name = `ground ${X},${Z}`; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.chunks.push({ mesh, near: g1, far: g2, x: X + size / 2, z: Z + size / 2, r: size * 0.71, isFar: false });
      if (cut) for (let v = 0; v < n * n; v++) if (pos[v * 3]! > FINE.x0 && pos[v * 3]! < 832 && pos[v * 3 + 2]! > FINE.z0 && pos[v * 3 + 2]! < 960) heights[v] = -60; // the fine colliders stand here
      this.game.physics.addHeightfield({ x: X + size / 2, y: 0, z: Z + size / 2 }, size, n, heights, { layer: Layer.World, surface: kind === 'city' ? 'dust' : 'field', part: 'ground' });
    }
  }

  /** One flat sheet over everything wet, in 8 m squares; the banks rise through it. */
  private water() {
    const g = this.city.ground, material = this.game.look.material('water'), N = 384, C = 32;
    const wet = (cx: number, cz: number) => {
      const x = -1536 + cx * 8, z = -1536 + cz * 8;
      for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) if (g.waterDist(x + i * 2, z + j * 2) < 1.5) return true;
      return false;
    };
    for (let bz = 0; bz < N; bz += C) for (let bx = 0; bx < N; bx += C) {
      const pos: number[] = [], nor: number[] = [], col: number[] = [], ix: number[] = [], id = new Map<number, number>();
      const v = (cx: number, cz: number) => {
        const k = cz * (N + 1) + cx; let i = id.get(k);
        if (i === undefined) {
          i = pos.length / 3; id.set(k, i);
          const x = -1536 + cx * 8, z = -1536 + cz * 8, d = Math.max(0, Math.min(1, (WATER_LEVEL - g.height(x, z)) / 2.2));
          pos.push(x, WATER_LEVEL, z); nor.push(0, 1, 0); col.push(1.35 - 0.35 * d, 1.16 - 0.16 * d, 0.9 + 0.1 * d);
        }
        return i;
      };
      for (let z = bz; z < bz + C; z++) for (let x = bx; x < bx + C; x++) if (wet(x, z)) { const a = v(x, z), b = v(x + 1, z), c = v(x, z + 1), d = v(x + 1, z + 1); ix.push(a, c, b, b, c, d); }
      if (!ix.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(ix);
      const mesh = new THREE.Mesh(geo, material); mesh.name = 'water'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    }
  }

  private bridges() {
    const parts: THREE.BufferGeometry[] = [], q = new THREE.Quaternion(), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
    const box = (sx: number, sy: number, sz: number, p: THREE.Vector3, rot: THREE.Quaternion, shade: number) => {
      const g = new THREE.BoxGeometry(sx, sy, sz); g.deleteAttribute('uv');
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position!.count * 3).fill(shade), 3));
      parts.push(g.applyMatrix4(m.compose(p, rot, one)));
    };
    for (const b of this.city.bridges) {
      const A = new THREE.Vector3(b.a.x, b.a.y, b.a.z), B = new THREE.Vector3(b.b.x, b.b.y, b.b.z), dir = B.clone().sub(A), L = dir.length();
      const X = dir.clone().normalize(), Z = X.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(), Y = Z.clone().cross(X);
      q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
      const mid = A.clone().add(B).multiplyScalar(0.5);
      this.bridgeColliders.push(this.game.physics.addStaticBoxQ(mid.clone().addScaledVector(Y, -0.15), { x: L / 2, y: 0.15, z: b.width / 2 }, { x: q.x, y: q.y, z: q.z, w: q.w }, { layer: Layer.World, surface: 'wood', part: 'bridge' }));
      const planks = Math.round(L / 0.42);
      for (let k = 0; k < planks; k++) box(0.38, 0.09, b.width + ((k * 7) % 5) * 0.03, A.clone().addScaledVector(X, ((k + 0.5) / planks) * L).addScaledVector(Y, -0.045), q, 0.85 + ((k * 13) % 7) * 0.045);
      for (const s of [-1, 1]) {
        box(L, 0.24, 0.24, mid.clone().addScaledVector(Y, -0.21).addScaledVector(Z, s * (b.width / 2 - 0.25)), q, 0.75);
        const posts = Math.max(1, Math.round(L / 5));
        for (let k = 0; k <= posts; k++) { const p = A.clone().addScaledVector(X, (k / posts) * L).addScaledVector(Z, s * (b.width / 2 - 0.25)); const bed = this.city.ground.height(p.x, p.z); if (bed < p.y - 0.6) { box(0.26, p.y - bed + 0.4, 0.26, p.setY((p.y + bed) / 2 - 0.3), new THREE.Quaternion(), 0.7); } }
      }
    }
    if (!parts.length) return;
    const merged = mergeBoxes(parts), mesh = new THREE.Mesh(merged, this.game.look.material('wood'));
    mesh.name = 'bridges'; mesh.castShadow = mesh.receiveShadow = true; this.bridgeMesh = mesh;
    this.group.add(mesh);
  }

  /** Take the stand-in bridges away: the monuments module builds the real ones. */
  releaseBridges() {
    for (const h of this.bridgeColliders) this.game.physics.removeStatic(h);
    this.bridgeColliders = [];
    if (this.bridgeMesh) { this.bridgeMesh.removeFromParent(); this.bridgeMesh.geometry.dispose(); this.bridgeMesh = null; }
  }

  /** Far squares are drawn with a sixteenth of the triangles. */
  update(x: number, z: number) {
    for (const c of this.chunks) {
      const far = Math.hypot(c.x - x, c.z - z) - c.r > (c.isFar ? 150 : 170);
      if (far !== c.isFar) { c.isFar = far; c.mesh.geometry = far ? c.far : c.near; }
    }
  }
}

export function mergeBoxes(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let nv = 0, ni = 0;
  for (const p of parts) { nv += p.attributes.position!.count; ni += p.index!.count; }
  const out = new THREE.BufferGeometry(), index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  for (const name of ['position', 'normal', 'color']) {
    const a = new Float32Array(nv * 3); let o = 0;
    for (const p of parts) { a.set(p.attributes[name]!.array, o); o += p.attributes[name]!.array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(a, 3));
  }
  let v = 0, i = 0;
  for (const p of parts) { const x = p.index!; for (let k = 0; k < x.count; k++) index[i++] = x.getX(k) + v; v += p.attributes.position!.count; }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}
