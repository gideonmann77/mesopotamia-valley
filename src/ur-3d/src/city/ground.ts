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
  dust: over(0xac9169, base), trodden: over(0xb59d76, base), yard: over(0xa0855e, base), mudbrick: over(0xab9168, base), bakedbrick: over(0xa98863, base), mud: over(0x7a654c, base), bed: over(0x4c4434, base),
  stubble: over(0xb79c60, base), stubble2: over(0xa98d55, base), plough: over(0x7d6244, base), plough2: over(0x8c7050, base), green: over(0x76803f, base), fallow: over(0xa58d66, base), salt: over(0xcfc4ab, base), sesame: over(0x8a8644, base), grass: over(0x918850, base),
});
const TINT = { city: look(DUST), field: look(FIELD) };

type RGB = readonly [number, number, number];
const mix = (a: RGB, b: RGB, t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const FINE_X1 = FINE.x0 + (FINE.nx - 1) * 2, FINE_Z1 = FINE.z0 + (FINE.nz - 1) * 2;
type Floor = City['floors'][number];

/** Cut a convex polygon (x, z pairs) at the line where a·x + b·z = d: the side below it, or above. */
function side(g: number[], a: number, b: number, d: number, below: boolean): number[] {
  const out: number[] = [], n = g.length, s = below ? 1 : -1;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n, x = g[i]!, z = g[i + 1]!, X = g[j]!, Z = g[j + 1]!, p = (d - a * x - b * z) * s, q = (d - a * X - b * Z) * s;
    if (p >= -1e-7) out.push(x, z);
    if ((p > 1e-7 && q < -1e-7) || (p < -1e-7 && q > 1e-7)) { const t = p / (p - q); out.push(x + (X - x) * t, z + (Z - z) * t); }
  }
  return out;
}
const areaOf = (g: number[]) => { let s = 0; for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) s += g[j]! * g[i + 1]! - g[i]! * g[j + 1]!; return Math.abs(s) / 2; };
/** What a floor leaves of a polygon, in convex pieces; null when they do not touch. */
function without(g: number[], f: Floor): number[][] | null {
  // Local x = dx·c − dz·s, local z = dx·s + dz·c.
  const lx = f.x * f.c - f.z * f.s, lz = f.x * f.s + f.z * f.c, out: number[][] = [];
  let rest = g;
  const tiny = Math.min(1e-3, areaOf(g) * 0.02);
  for (const [a, b, d, below] of [[f.c, -f.s, lx + f.hx, true], [f.c, -f.s, lx - f.hx, false], [f.s, f.c, lz + f.hz, true], [f.s, f.c, lz - f.hz, false]] as const) {
    const o = side(rest, a, b, d, !below); if (o.length >= 6 && areaOf(o) > 1e-6) out.push(o);
    rest = side(rest, a, b, d, below); if (rest.length < 6 || areaOf(rest) < tiny) return null;
  }
  return out;
}
/** Whether a segment runs along the floor's edge. */
function onEdge(f: Floor, ax: number, az: number, bx: number, bz: number): boolean {
  const x1 = Math.abs((ax - f.x) * f.c - (az - f.z) * f.s) - f.hx, z1 = Math.abs((ax - f.x) * f.s + (az - f.z) * f.c) - f.hz, x2 = Math.abs((bx - f.x) * f.c - (bz - f.z) * f.s) - f.hx, z2 = Math.abs((bx - f.x) * f.s + (bz - f.z) * f.c) - f.hz, e = 1e-3;
  return (Math.abs(x1) < e && Math.abs(x2) < e && z1 < e && z2 < e) || (Math.abs(z1) < e && Math.abs(z2) < e && x1 < e && x2 < e);
}

/** Room to build a chunk in, shared by all of them and let go afterwards. */
class Bench {
  nv = 0; ni = 0;
  pos = new Float32Array(3 * 60000); nor = new Float32Array(3 * 60000); col = new Float32Array(3 * 60000); index = new Uint32Array(300000);
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number): number {
    if (this.nv * 3 + 3 > this.pos.length) for (const k of ['pos', 'nor', 'col'] as const) { const o = this[k]; (this[k] = new Float32Array(o.length * 2)).set(o); }
    const v = this.nv * 3; const { pos, nor, col } = this;
    pos[v] = x; pos[v + 1] = y; pos[v + 2] = z; nor[v] = nx; nor[v + 1] = ny; nor[v + 2] = nz; col[v] = r; col[v + 1] = g; col[v + 2] = b;
    return this.nv++;
  }
  tri(a: number, b: number, c: number) {
    if (this.ni + 3 > this.index.length) { const o = this.index; (this.index = new Uint32Array(o.length * 2)).set(o); }
    this.index[this.ni++] = a; this.index[this.ni++] = b; this.index[this.ni++] = c;
  }
}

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
    const { x0, z0, step, nx, nz } = q, n = CHUNK + 1, size = CHUNK * step, T = TINT[kind], noise = this.city.ground.noise, tread = kind === 'city' ? this.city.fineTread : null;
    const material = this.game.look.material(kind === 'city' ? 'dust' : 'field'), { floors } = this.city;
    const bench = new Bench();
    // Which floors touch which squares: there the earth is cut to the wall's line.
    const cutAt = new Int32Array(nx * nz), cuts: number[][] = [[]], laid = new Map<number, number[]>();
    floors.forEach((f, k) => {
      const inFine = f.x > FINE.x0 && f.x < FINE_X1 && f.z > FINE.z0 && f.z < FINE_Z1;
      if (inFine !== (kind === 'city')) return;
      const ex = f.hx * Math.abs(f.c) + f.hz * Math.abs(f.s), ez = f.hx * Math.abs(f.s) + f.hz * Math.abs(f.c), half = step / 2, reach = half * (Math.abs(f.c) + Math.abs(f.s));
      for (let iz = Math.max(0, Math.floor((f.z - ez - z0) / step)); iz <= Math.min(nz - 2, Math.floor((f.z + ez - z0) / step)); iz++) for (let ix = Math.max(0, Math.floor((f.x - ex - x0) / step)); ix <= Math.min(nx - 2, Math.floor((f.x + ex - x0) / step)); ix++) {
        const dx = x0 + ix * step + half - f.x, dz = z0 + iz * step + half - f.z;
        if (Math.abs(dx * f.c - dz * f.s) >= f.hx + reach || Math.abs(dx * f.s + dz * f.c) >= f.hz + reach) continue;
        const c = iz * nx + ix, l = cutAt[c]!; if (l) cuts[l]!.push(k); else cutAt[c] = cuts.push([k]) - 1;
      }
      const c = Math.floor((f.z - z0) / size) * 1024 + Math.floor((f.x - x0) / size), l = laid.get(c); if (l) l.push(k); else laid.set(c, [k]);
    });
    // A function of its own, so that the engine can warm to it.
    const chunk = (cx: number, cz: number) => {
      const X = x0 + cx * size, Z = z0 + cz * size;
      if (kind === 'field' && X >= FINE.x0 && Z >= FINE.z0 && X + size <= FINE_X1 && Z + size <= FINE_Z1) return;
      /** Partly under the fine grid, which has that part to itself. */
      const shared = kind === 'field' && X < FINE_X1 && X + size > FINE.x0 && Z < FINE_Z1 && Z + size > FINE.z0;
      bench.nv = n * n; bench.ni = 0;
      const { pos, nor, col } = bench; // the grid's own vertices, which come first
      const at = (ix: number, iz: number) => h[Math.max(0, Math.min(nz - 1, iz)) * nx + Math.max(0, Math.min(nx - 1, ix))]!;
      let lo = Infinity, hi = -Infinity;
      const point = (i: number, j: number) => {
        const ix = cx * CHUNK + i, iz = cz * CHUNK + j, g = iz * nx + ix, v = (j * n + i) * 3, x = x0 + ix * step, z = z0 + iz * step, y = h[g]!;
        if (y < lo) lo = y; if (y > hi) hi = y;
        pos[v] = x; pos[v + 1] = y; pos[v + 2] = z;
        let dx = at(ix - 1, iz) - at(ix + 1, iz), dz = at(ix, iz - 1) - at(ix, iz + 1);
        // On a bank the grid's own steps would show as scallops: shade it by the slope of a wider piece.
        if (Math.abs(water[g]!) < 7) { dx = (dx * 2 + at(ix - 2, iz) - at(ix + 2, iz) + at(ix - 2, iz - 1) - at(ix + 2, iz - 1) + at(ix - 2, iz + 1) - at(ix + 2, iz + 1)) / 8; dz = (dz * 2 + at(ix, iz - 2) - at(ix, iz + 2) + at(ix - 1, iz - 2) - at(ix - 1, iz + 2) + at(ix + 1, iz - 2) - at(ix + 1, iz + 2)) / 8; }
        const l = Math.sqrt(dx * dx + 4 * step * step + dz * dz);
        nor[v] = dx / l; nor[v + 1] = (2 * step) / l; nor[v + 2] = dz / l;
        const s = SURFACES[surf[g]!]!;
        let k = 0.9 + 0.2 * noise(x / 13, z / 13), t: RGB = s === 'mudbrick' ? T.mudbrick : s === 'bakedbrick' ? T.bakedbrick : T.dust;
        if (s === 'mud') {
          // Dark where it is always wet, paler up the bank.
          t = mix(T.bed, T.mud, Math.max(0, Math.min(1, (water[g]! + 0.6) / 2.2)));
        } else if (s === 'mudbrick') k *= 0.86 + 0.26 * noise(x / 3.1, z / 3.1) - 0.1 * (1 - nor[v + 1]!); // rain-cut, patched
        else if (s === 'field' || s === 'grass' || (s === 'dust' && kind === 'field')) {
          const f = fieldAt(x, z), odd = (f.strip + (f.parcel & 3)) % 2 === 0;
          t = s === 'grass' && isMeadow(x, z) ? T.grass : f.crop === 'stubble' ? (odd ? T.stubble : T.stubble2) : f.crop === 'plough' ? (odd ? T.plough : T.plough2) : T[f.crop];
          if (s === 'dust' && f.crop !== 'fallow' && f.crop !== 'salt') t = T.trodden;
        } else if (s === 'dust' && tread) { t = mix(T.yard, T.trodden, tread[g]! / 255); k += 0.1 * (noise(x / 4.3, z / 4.3) - 0.5); }
        col[v] = t[0] * k; col[v + 1] = t[1] * k; col[v + 2] = t[2] * k;
      };
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) point(i, j);
      // ── close to: every square, cut to the walls' lines ──
      const faces: number[] = [];
      const vertex = bench.vertex.bind(bench) as Bench['vertex'];
      let any = false;
      for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
        const a = j * n + i, b = a + 1, c = a + n, d = c + 1, x = X + i * step, z = Z + j * step;
        if (shared && x >= FINE.x0 && x < FINE_X1 && z >= FINE.z0 && z < FINE_Z1) continue;
        const own = cutAt[(cz * CHUNK + j) * nx + cx * CHUNK + i]!, by = cuts[own]!;
        if (!own) { bench.tri(a, c, b); bench.tri(b, c, d); continue; }
        any = true;
        for (const [p, q1, r] of [[a, c, b], [b, c, d]] as const) {
          // Split from (0,1) to (1,0), as Terrain.height.
          let parts: number[][] = [[pos[p * 3]!, pos[p * 3 + 2]!, pos[q1 * 3]!, pos[q1 * 3 + 2]!, pos[r * 3]!, pos[r * 3 + 2]!]], whole = true;
          for (const k of by) {
            const f = floors[k]!, out: number[][] = [];
            for (const g of parts) { const l = without(g, f); if (l) { whole = false; out.push(...l); } else out.push(g); }
            parts = out;
          }
          if (whole) { bench.tri(p, q1, r); continue; }
          // Weights of the corner at the right angle and its two neighbours.
          const [o, e1, e2] = p === a ? [a, b, c] : [d, c, b], ox = pos[o * 3]!, oz = pos[o * 3 + 2]!, sx = p === a ? 1 / step : -1 / step;
          const height = (px: number, pz: number) => { const u = (px - ox) * sx, v = (pz - oz) * sx; return pos[o * 3 + 1]! * (1 - u - v) + pos[e1 * 3 + 1]! * u + pos[e2 * 3 + 1]! * v; };
          for (const g of parts) {
            const ids: number[] = [];
            for (let m = 0; m < g.length; m += 2) {
              const u = (g[m]! - ox) * sx, v = (g[m + 1]! - oz) * sx, w = 1 - u - v, L = (l: Float32Array, k: number) => l[o * 3 + k]! * w + l[e1 * 3 + k]! * u + l[e2 * 3 + k]! * v;
              ids.push(vertex(g[m]!, L(pos, 1), g[m + 1]!, L(nor, 0), L(nor, 1), L(nor, 2), L(col, 0), L(col, 1), L(col, 2)));
            }
            for (let m = 1; m + 1 < ids.length; m++) bench.tri(ids[0]!, ids[m]!, ids[m + 1]!);
            // Where the earth stands above a floor or below it, its cut face closes the gap.
            for (let m = 0; m < g.length; m += 2) {
              const m2 = (m + 2) % g.length, ax = g[m]!, az = g[m + 1]!, bx = g[m2]!, bz = g[m2 + 1]!;
              for (const k of by) {
                const f = floors[k]!; if (!onEdge(f, ax, az, bx, bz)) continue;
                const ya = height(ax, az), yb = height(bx, bz); if (Math.max(Math.abs(ya - f.y), Math.abs(yb - f.y)) < 0.1) break;
                faces.push(ax, az, ya, bx, bz, yb, f.y, k); break;
              }
            }
          }
        }
      }
      // The floors themselves, a shade under what the builders lay on them.
      const shown: number[] = [], near: number[] = [], tone = T.mudbrick;
      // A floor belongs to the chunk its middle is in, and may reach out of it.
      let bx0 = X, bz0 = Z, bx1 = X + size, bz1 = Z + size;
      for (const k of laid.get(cz * 1024 + cx) ?? []) {
        const f = floors[k]!, P = (a: number, b: number, y: number) => vertex(f.x + a * f.hx * f.c + b * f.hz * f.s, y, f.z - a * f.hx * f.s + b * f.hz * f.c, 0, 1, 0, tone[0] * 0.9, tone[1] * 0.9, tone[2] * 0.9);
        for (const [l, y] of [[shown, f.y - 0.05], [near, f.y]] as const) { const v = [P(-1, -1, y), P(1, -1, y), P(1, 1, y), P(-1, 1, y)] as const; l.push(v[0], v[3], v[1], v[1], v[3], v[2]); }
        lo = Math.min(lo, f.y - 0.05); hi = Math.max(hi, f.y);
        const ex = f.hx * Math.abs(f.c) + f.hz * Math.abs(f.s), ez = f.hx * Math.abs(f.s) + f.hz * Math.abs(f.c);
        bx0 = Math.min(bx0, f.x - ex); bx1 = Math.max(bx1, f.x + ex); bz0 = Math.min(bz0, f.z - ez); bz1 = Math.max(bz1, f.z + ez);
      }
      for (let m = 0; m < faces.length; m += 8) {
        const [ax, az, ya, bx, bz, yb, fy, k] = faces.slice(m, m + 8) as [number, number, number, number, number, number, number, number], f = floors[k]!;
        // Drawn a hand inside the wall's face, so that the two never fight.
        const ix = f.x - (ax + bx) / 2, iz = f.z - (az + bz) / 2, L = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2) || 1, up = (ya + yb) / 2 > fy; let nX = (bz - az) / L, nZ = -(bx - ax) / L;
        if (nX * ix + nZ * iz < 0) { nX = -nX; nZ = -nZ; }
        const s = up ? 1 : -1, m0 = T.mud, w = 0.07;
        const V = (x: number, y: number, z: number) => vertex(x, y, z, nX * s, 0, nZ * s, m0[0], m0[1], m0[2]);
        const e = [V(ax + nX * w, ya, az + nZ * w), V(bx + nX * w, yb, bz + nZ * w), V(bx + nX * w, fy, bz + nZ * w), V(ax + nX * w, fy, az + nZ * w)] as const;
        // Wind it to face the lower side.
        const turn = ((bz - az) * nX - (bx - ax) * nZ) * s * (up ? 1 : -1) > 0;
        const tri = turn ? [e[0], e[1], e[2], e[0], e[2], e[3]] : [e[0], e[2], e[1], e[0], e[3], e[2]];
        shown.push(...tri); near.push(...tri);
      }
      // ── far off: sixteen squares drawn as one wherever that hides nothing ──
      const far: number[] = [];
      for (let j = 0; j < CHUNK; j += 4) for (let i = 0; i < CHUNK; i += 4) {
        const x = X + i * step, z = Z + j * step;
        if (shared && x >= FINE.x0 && x < FINE_X1 && z >= FINE.z0 && z < FINE_Z1) continue;
        const v = (a: number, b: number) => (j + b) * n + i + a, y = (a: number, b: number) => pos[v(a, b) * 3 + 1]!;
        const A = y(0, 0), B = y(4, 0), C = y(0, 4), D = y(4, 4); let off = 0;
        for (let b = 0; b <= 4; b++) for (let a = 0; a <= 4; a++) { const u = a / 4, w = b / 4, f = u + w <= 1 ? A + (B - A) * u + (C - A) * w : D + (C - D) * (1 - u) + (B - D) * (1 - w); off = Math.max(off, Math.abs(y(a, b) - f)); }
        if (off < (kind === 'city' ? 0.16 : 0.3)) far.push(v(0, 0), v(0, 4), v(4, 0), v(4, 0), v(0, 4), v(4, 4));
        else for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) far.push(v(a, b), v(a, b + 1), v(a + 1, b), v(a + 1, b), v(a, b + 1), v(a + 1, b + 1));
      }
      // A hem hangs from the edge of either to hide the little step between them.
      const hem = (out: number[], s: number) => {
        for (let e = 0; e < 4; e++) for (let k = 0; k < CHUNK; k += s) {
          const g = (m: number) => (e === 0 ? m : e === 1 ? CHUNK * n + CHUNK - m : e === 2 ? (CHUNK - m) * n : m * n + CHUNK), a = g(k), b = g(k + s);
          if (shared) { const x = pos[a * 3]!, z = pos[a * 3 + 2]!; if (x >= FINE.x0 && x <= FINE_X1 && z >= FINE.z0 && z <= FINE_Z1) continue; }
          const drop = (m: number) => vertex(pos[m * 3]!, pos[m * 3 + 1]! - 1.2, pos[m * 3 + 2]!, nor[m * 3]!, nor[m * 3 + 1]!, nor[m * 3 + 2]!, col[m * 3]!, col[m * 3 + 1]!, col[m * 3 + 2]!), A = drop(a), B = drop(b);
          out.push(a, b, A, b, B, A);
        }
      };
      hem(shown, 4); hem(far, 4);
      const { nv } = bench, position = bench.pos.slice(0, nv * 3), attrs = { position: new THREE.BufferAttribute(position, 3), normal: new THREE.BufferAttribute(bench.nor.slice(0, nv * 3), 3), color: new THREE.BufferAttribute(bench.col.slice(0, nv * 3), 3) };
      /** The squares close to, and what else goes with them. */
      const withNear = <T extends Uint16Array | Uint32Array>(make: (n: number) => T, more: number[]): T => { const o = make(bench.ni + more.length); o.set(bench.index.subarray(0, bench.ni)); o.set(more, bench.ni); return o; };
      const wide = nv > 65535, room = (k: number) => (wide ? new Uint32Array(k) : new Uint16Array(k)), geo = (ix: Uint16Array | Uint32Array) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', attrs.position); g.setAttribute('normal', attrs.normal); g.setAttribute('color', attrs.color); g.setIndex(new THREE.BufferAttribute(ix, 1));
        g.boundingBox = new THREE.Box3(new THREE.Vector3(bx0, lo - 1.2, bz0), new THREE.Vector3(bx1, hi, bz1)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
        return g;
      };
      const farIx = room(far.length); farIx.set(far);
      const g1 = geo(withNear(room, shown)), g2 = geo(farIx), mesh = new THREE.Mesh(g1, material);
      mesh.name = `ground ${X},${Z}`; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.chunks.push({ mesh, near: g1, far: g2, x: X + size / 2, z: Z + size / 2, r: size * 0.71, isFar: false });
      const tag = { layer: Layer.World, surface: kind === 'city' ? 'dust' : 'field', part: 'ground' } as const;
      if (any || shared) this.game.physics.addStaticTrimesh(position, withNear((k) => new Uint32Array(k), near), tag);
      else { const heights = new Float32Array(n * n); for (let v = 0; v < n * n; v++) heights[v] = pos[v * 3 + 1]!; this.game.physics.addHeightfield({ x: X + size / 2, y: 0, z: Z + size / 2 }, size, n, heights, tag); }
    };
    for (let cz = 0; cz < (nz - 1) / CHUNK; cz++) for (let cx = 0; cx < (nx - 1) / CHUNK; cx++) chunk(cx, cz);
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
