import * as THREE from 'three';
import { Layer, type Game } from '../core/api';
import type { City } from './queries';
import { SURFACES } from './queries';
import { COARSE, FINE, fieldAt, isMeadow } from './plan/terrain';
import { WATER_LEVEL } from './plan/data';
import { Net } from './net';

/**
 * The ground, the water and the bridges as meshes and colliders (docs/v2/city.md §2).
 *
 * What is solid and what is drawn are made apart. Solid is the full grid, cut to the walls' lines: at boot what lies
 * within SOLID of the start, the rest of the world in the first seconds of play, and always before he can get there.
 * Drawn, the ground is tiles: close by, the same full grid with its cuts, a mesh for each tile, made as the eye comes
 * near and let go behind it; further off, coarser nets (net.ts) of every tile, all in one batch for each material.
 * Each coarser net lies a little lower than the finer, so that no line of sight slips in between them.
 */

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

/** Room to build a piece of ground in, used again for the next. */
class Bench {
  nv = 0; ni = 0;
  pos: Float32Array; nor: Float32Array; col: Float32Array; index: Uint32Array;
  constructor(room: number) { this.pos = new Float32Array(3 * room); this.nor = new Float32Array(3 * room); this.col = new Float32Array(3 * room); this.index = new Uint32Array(6 * room); }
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

const inFine = (x: number, z: number) => x >= FINE.x0 && x < FINE_X1 && z >= FINE.z0 && z < FINE_Z1;
/** Normals in four bytes' worth of room, colours in floats (they go above 1). */
const packNormals = (nor: Float32Array, nv: number) => { const o = new Int16Array(nv * 4); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) o[i * 4 + k] = Math.round(nor[i * 3 + k]! * 32767); return new THREE.BufferAttribute(o, 4, true); };

/** One of the two height grids with all that is known of its points: how each looks, and which walls cut its squares. */
class Sheet {
  readonly q: typeof FINE | typeof COARSE; readonly h: Float32Array;
  private surf: Uint8Array; private water: Float32Array; private tread: Uint8Array | null; private noise: (x: number, z: number) => number;
  private T: typeof TINT.city; readonly floors: City['floors'];
  /** Which floors touch which squares: there the earth is cut to the wall's line. 0 none, k + 1 floor k alone, −n the list n. */
  private cutAt: Int32Array; private cuts: number[][] = [[]];
  /** The floors whose middles lie in this sheet. */
  private own: number[] = [];

  constructor(city: City, readonly kind: 'city' | 'field') {
    const town = kind === 'city', g = city.ground;
    this.q = town ? FINE : COARSE; this.h = town ? g.fine : g.coarse; this.surf = town ? city.fineSurface : city.coarseSurface; this.water = town ? g.fineWater : g.coarseWater;
    this.tread = town ? city.fineTread : null; this.noise = g.noise; this.T = TINT[kind]; this.floors = city.floors;
    const { x0, z0, step, nx, nz } = this.q; this.cutAt = new Int32Array(nx * nz);
    this.floors.forEach((f, k) => {
      if ((f.x > FINE.x0 && f.x < FINE_X1 && f.z > FINE.z0 && f.z < FINE_Z1) !== town) return;
      this.own.push(k);
      const { ex, ez } = spread(f), half = step / 2, reach = half * (Math.abs(f.c) + Math.abs(f.s));
      for (let iz = Math.max(0, Math.floor((f.z - ez - z0) / step)); iz <= Math.min(nz - 2, Math.floor((f.z + ez - z0) / step)); iz++) for (let ix = Math.max(0, Math.floor((f.x - ex - x0) / step)); ix <= Math.min(nx - 2, Math.floor((f.x + ex - x0) / step)); ix++) {
        const dx = x0 + ix * step + half - f.x, dz = z0 + iz * step + half - f.z;
        if (Math.abs(dx * f.c - dz * f.s) >= f.hx + reach || Math.abs(dx * f.s + dz * f.c) >= f.hz + reach) continue;
        const c = iz * nx + ix, l = this.cutAt[c]!; if (!l) this.cutAt[c] = k + 1; else if (l > 0) this.cutAt[c] = -(this.cuts.push([l - 1, k]) - 1); else this.cuts[-l]!.push(k);
      }
    });
  }

  /** Normal and colour of a grid point, into `nor` and `col` at `v`. */
  look(ix: number, iz: number, nor: Float32Array, col: Float32Array, v: number) {
    const { x0, z0, step, nx, nz } = this.q, { h, T, noise } = this, g = iz * nx + ix, x = x0 + ix * step, z = z0 + iz * step, w = this.water[g]!;
    const at = (i: number, j: number) => h[Math.max(0, Math.min(nz - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))]!;
    let dx = at(ix - 1, iz) - at(ix + 1, iz), dz = at(ix, iz - 1) - at(ix, iz + 1);
    // On a bank the grid's own steps would show as scallops: shade it by the slope of a wider piece.
    if (Math.abs(w) < 7) { dx = (dx * 2 + at(ix - 2, iz) - at(ix + 2, iz) + at(ix - 2, iz - 1) - at(ix + 2, iz - 1) + at(ix - 2, iz + 1) - at(ix + 2, iz + 1)) / 8; dz = (dz * 2 + at(ix, iz - 2) - at(ix, iz + 2) + at(ix - 1, iz - 2) - at(ix - 1, iz + 2) + at(ix + 1, iz - 2) - at(ix + 1, iz + 2)) / 8; }
    const l = Math.sqrt(dx * dx + 4 * step * step + dz * dz);
    nor[v] = dx / l; nor[v + 1] = (2 * step) / l; nor[v + 2] = dz / l;
    const s = SURFACES[this.surf[g]!]!;
    let k = 0.9 + 0.2 * noise(x / 13, z / 13), t: RGB = s === 'mudbrick' ? T.mudbrick : s === 'bakedbrick' ? T.bakedbrick : T.dust;
    if (s === 'mud') t = mix(T.bed, T.mud, Math.max(0, Math.min(1, (w + 0.6) / 2.2))); // dark where it is always wet, paler up the bank
    else if (s === 'mudbrick') k *= 0.86 + 0.26 * noise(x / 3.1, z / 3.1) - 0.1 * (1 - nor[v + 1]!); // rain-cut, patched
    else if (s === 'field' || s === 'grass' || (s === 'dust' && this.kind === 'field')) {
      const f = fieldAt(x, z), odd = (f.strip + (f.parcel & 3)) % 2 === 0;
      t = s === 'grass' && isMeadow(x, z) ? T.grass : f.crop === 'stubble' ? (odd ? T.stubble : T.stubble2) : f.crop === 'plough' ? (odd ? T.plough : T.plough2) : T[f.crop];
      if (s === 'dust' && f.crop !== 'fallow' && f.crop !== 'salt') t = T.trodden;
    } else if (s === 'dust' && this.tread) { t = mix(T.yard, T.trodden, this.tread[g]! / 255); k += 0.1 * (noise(x / 4.3, z / 4.3) - 0.5); }
    col[v] = t[0] * k; col[v + 1] = t[1] * k; col[v + 2] = t[2] * k;
  }

  /** What a square of m × m squares holds: 'none' of this sheet's ground, 'plain' grid, or grid 'cut' by walls or by the edge of the fine sheet. */
  piece(gx: number, gz: number, m: number): 'none' | 'plain' | 'cut' {
    const { x0, z0, step, nx } = this.q, X = x0 + gx * step, Z = z0 + gz * step, e = m * step - 0.01;
    if (this.kind === 'field' && X < FINE_X1 && X + e > FINE.x0 && Z < FINE_Z1 && Z + e > FINE.z0) return inFine(X, Z) && inFine(X + e, Z + e) ? 'none' : 'cut';
    for (let j = 0; j < m; j++) for (let i = 0, c = (gz + j) * nx + gx; i < m; i++, c++) if (this.cutAt[c]) return 'cut';
    return 'plain';
  }

  /**
   * The full grid of a square of m × m squares from (gx, gz), cut to the walls' lines, on the bench: its triangles in the
   * index, and apart from them the floors (`shown`, a shade under what the builders lay on them, or `near`, where one
   * stands) with the cut faces of the earth. `dressed`: normals and colours too.
   */
  cut(bench: Bench, gx: number, gz: number, m: number, dressed: boolean) {
    const { q: { x0, z0, step, nx }, h, floors, T, cutAt } = this, n = m + 1, X = x0 + gx * step, Z = z0 + gz * step, size = m * step, town = this.kind === 'city';
    /** Partly under the fine grid, which has that part to itself. */
    const shared = !town && X < FINE_X1 && X + size > FINE.x0 && Z < FINE_Z1 && Z + size > FINE.z0;
    bench.nv = n * n; bench.ni = 0;
    let lo = Infinity, hi = -Infinity;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const v = (j * n + i) * 3, y = h[(gz + j) * nx + gx + i]!; if (y < lo) lo = y; if (y > hi) hi = y;
      bench.pos[v] = X + i * step; bench.pos[v + 1] = y; bench.pos[v + 2] = Z + j * step;
      if (dressed) this.look(gx + i, gz + j, bench.nor, bench.col, v);
    }
    const faces: number[] = [], one = [0], vertex = bench.vertex.bind(bench) as Bench['vertex'];
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      if (shared && inFine(X + i * step, Z + j * step)) continue;
      const own = cutAt[(gz + j) * nx + gx + i]!;
      if (!own) { bench.tri(a, c, b); bench.tri(b, c, d); continue; }
      let by = one;
      if (own > 0) {
        one[0] = own - 1; const f = floors[own - 1]!, dx = X + (i + 0.5) * step - f.x, dz = Z + (j + 0.5) * step - f.z, reach = (step / 2) * (Math.abs(f.c) + Math.abs(f.s));
        if (Math.abs(dx * f.c - dz * f.s) <= f.hx - reach && Math.abs(dx * f.s + dz * f.c) <= f.hz - reach) continue; // all floor
      } else by = this.cuts[-own]!;
      for (const [p, q1, r] of [[a, c, b], [b, c, d]] as const) {
        // Split from (0,1) to (1,0), as Terrain.height. The bench may move when it grows: read it anew.
        const { pos, nor, col } = bench;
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
          for (let k = 0; k < g.length; k += 2) {
            const u = (g[k]! - ox) * sx, v = (g[k + 1]! - oz) * sx, w = 1 - u - v, L = (l: Float32Array, k: number) => l[o * 3 + k]! * w + l[e1 * 3 + k]! * u + l[e2 * 3 + k]! * v;
            ids.push(vertex(g[k]!, L(pos, 1), g[k + 1]!, L(nor, 0), L(nor, 1), L(nor, 2), L(col, 0), L(col, 1), L(col, 2)));
          }
          for (let k = 1; k + 1 < ids.length; k++) bench.tri(ids[0]!, ids[k]!, ids[k + 1]!);
          // Where the earth stands above a floor or below it, its cut face closes the gap.
          for (let k = 0; k < g.length; k += 2) {
            const k2 = (k + 2) % g.length, ax = g[k]!, az = g[k + 1]!, bx = g[k2]!, bz = g[k2 + 1]!;
            for (const fk of by) {
              const f = floors[fk]!; if (!onEdge(f, ax, az, bx, bz)) continue;
              const ya = height(ax, az), yb = height(bx, bz); if (Math.max(Math.abs(ya - f.y), Math.abs(yb - f.y)) < 0.1) break;
              faces.push(ax, az, ya, bx, bz, yb, f.y, fk); break;
            }
          }
        }
      }
    }
    const shown: number[] = [], near: number[] = [], tone = T.mudbrick, box = new THREE.Box3(new THREE.Vector3(X, 0, Z), new THREE.Vector3(X + size, 0, Z + size));
    // A floor is solid once, in the piece its middle is in; it is drawn with every piece that is cut for it, as the next may be drawn coarser.
    for (const k of this.own) {
      const f = floors[k]!, { ex, ez } = spread(f); if (dressed ? f.x + ex < X || f.x - ex > X + size || f.z + ez < Z || f.z - ez > Z + size : Math.floor((f.x - X) / size) || Math.floor((f.z - Z) / size)) continue;
      const P = (a: number, b: number, y: number) => vertex(f.x + a * f.hx * f.c + b * f.hz * f.s, y, f.z - a * f.hx * f.s + b * f.hz * f.c, 0, 1, 0, tone[0] * 0.9, tone[1] * 0.9, tone[2] * 0.9);
      const y = dressed ? f.y - 0.05 : f.y, v = [P(-1, -1, y), P(1, -1, y), P(1, 1, y), P(-1, 1, y)] as const; (dressed ? shown : near).push(v[0], v[3], v[1], v[1], v[3], v[2]);
      lo = Math.min(lo, f.y - 0.05); hi = Math.max(hi, f.y);
      box.min.x = Math.min(box.min.x, f.x - ex); box.max.x = Math.max(box.max.x, f.x + ex); box.min.z = Math.min(box.min.z, f.z - ez); box.max.z = Math.max(box.max.z, f.z + ez);
    }
    for (let k0 = 0; k0 < faces.length; k0 += 8) {
      const [ax, az, ya, bx, bz, yb, fy, k] = faces.slice(k0, k0 + 8) as [number, number, number, number, number, number, number, number], f = floors[k]!;
      // Drawn a hand inside the wall's face, so that the two never fight.
      const ix = f.x - (ax + bx) / 2, iz = f.z - (az + bz) / 2, L = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2) || 1, up = (ya + yb) / 2 > fy; let nX = (bz - az) / L, nZ = -(bx - ax) / L;
      if (nX * ix + nZ * iz < 0) { nX = -nX; nZ = -nZ; }
      const s = up ? 1 : -1, m0 = T.mud, w = 0.07;
      const V = (x: number, y: number, z: number) => vertex(x, y, z, nX * s, 0, nZ * s, m0[0], m0[1], m0[2]);
      const e = [V(ax + nX * w, ya, az + nZ * w), V(bx + nX * w, yb, bz + nZ * w), V(bx + nX * w, fy, bz + nZ * w), V(ax + nX * w, fy, az + nZ * w)] as const;
      // Wind it to face the lower side.
      const turn = ((bz - az) * nX - (bx - ax) * nZ) * s * (up ? 1 : -1) > 0;
      (dressed ? shown : near).push(...(turn ? [e[0], e[1], e[2], e[0], e[2], e[3]] : [e[0], e[2], e[1], e[0], e[3], e[2]]));
    }
    // A hem hangs from the edge, to hide the little step to a coarser neighbour and the end of the world.
    if (dressed) for (let e = 0; e < 4; e++) for (let k = 0; k < m; k += 4) {
      const g = (p: number) => (e === 0 ? p : e === 1 ? m * n + m - p : e === 2 ? (m - p) * n : p * n + m), a = g(k), b = g(k + 4), { pos, nor, col } = bench;
      if (shared) { const x = pos[a * 3]!, z = pos[a * 3 + 2]!; if (x >= FINE.x0 && x <= FINE_X1 && z >= FINE.z0 && z <= FINE_Z1) continue; }
      const drop = (i: number) => vertex(pos[i * 3]!, pos[i * 3 + 1]! - 1.2, pos[i * 3 + 2]!, nor[i * 3]!, nor[i * 3 + 1]!, nor[i * 3 + 2]!, col[i * 3]!, col[i * 3 + 1]!, col[i * 3 + 2]!), A = drop(a), B = drop(b);
      shown.push(a, b, A, b, B, A);
    }
    box.min.y = lo - 1.2; box.max.y = hi;
    return { more: dressed ? shown : near, box };
  }

  /**
   * The heights the coarser nets are laid over: those of the grid, but brought under the floors of buildings, which are
   * not cut out of them.
   */
  private sunk(): Float32Array {
    const { x0, z0, step, nx, nz } = this.q, o = this.h.slice();
    for (const k of this.own) {
      const f = this.floors[k]!, { ex, ez } = spread(f);
      for (let iz = Math.max(0, Math.ceil((f.z - ez - z0) / step)); iz <= Math.min(nz - 1, Math.floor((f.z + ez - z0) / step)); iz++) for (let ix = Math.max(0, Math.ceil((f.x - ex - x0) / step)); ix <= Math.min(nx - 1, Math.floor((f.x + ex - x0) / step)); ix++) {
        const dx = x0 + ix * step - f.x, dz = z0 + iz * step - f.z, i = iz * nx + ix;
        if (Math.abs(dx * f.c - dz * f.s) < f.hx - 0.15 && Math.abs(dx * f.s + dz * f.c) < f.hz - 0.15 && o[i]! > f.y - 0.1) o[i] = f.y - 0.1;
      }
    }
    return o;
  }
  /** How light a point is, roughly and quickly: where that changes the nets keep a line. */
  private tones(): Float32Array {
    const { x0, z0, step, nx, nz } = this.q, o = new Float32Array(nx * nz), { surf, water, tread } = this, K = { dust: 0.5, mudbrick: 0.55, bakedbrick: 0.45, mud: 0, field: 0, grass: 0, wood: 0.5, water: 0 } as Record<string, number>, C = { stubble: 0.6, plough: 0.25, green: 0.3, fallow: 0.5, salt: 0.8, sesame: 0.35 };
    for (let iz = 0, i = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++, i++) {
      const s = SURFACES[surf[i]!]!;
      o[i] = s === 'mud' ? 0.25 * Math.max(0, Math.min(1, (water[i]! + 0.6) / 2.2)) : s === 'field' || s === 'grass' ? C[fieldAt(x0 + ix * step, z0 + iz * step).crop] : s === 'dust' && tread ? 0.44 + (0.12 * tread[i]!) / 255 : K[s]!;
    }
    return o;
  }
  private middle!: Net; private low!: Uint8Array;
  private dress: { id: Int32Array; nor: Float32Array; col: Float32Array } | null = null;
  /** Lay out the tiles, m squares a side, with their far nets. The middle one can be had of `net(…, 0)` from then on. */
  tiles(m: number): { gx: number; gz: number; m: number; nets: THREE.BufferGeometry[] }[] {
    const { x0, z0, step, nx, nz } = this.q, { h } = this, tone = this.tones(), out: ReturnType<Sheet['tiles']> = [];
    const over = (h: Float32Array) => new Net(nx, nz, m, (i, a, b) => Math.abs(h[i]! - (h[a]! + h[b]!) / 2) + TONE * Math.abs(tone[i]! - (tone[a]! + tone[b]!) / 2));
    // Only from fairly near can one look down into a court and see earth on its floor.
    const sunk = this.sunk(), far = over(h); this.middle = over(sunk).settle(NETS[0].allowed); this.low = new Uint8Array(h.length); for (let i = 0; i < h.length; i++) this.low[i] = Math.min(255, Math.round((h[i]! - sunk[i]!) * 100));
    const lay = (gx: number, gz: number, k: number) => { out.push({ gx, gz, m: k, nets: NETS.slice(1).map((_, l) => this.net(gx, gz, k, l + 1, far)) }); };
    for (let gz = 0; gz + m < nz; gz += m) for (let gx = 0; gx + m < nx; gx += m) {
      const X = x0 + gx * step, Z = z0 + gz * step, e = m * step - 0.01, half = m / 2;
      if (this.kind === 'city' || X >= FINE_X1 || X + e <= FINE.x0 || Z >= FINE_Z1 || Z + e <= FINE.z0) lay(gx, gz, m);
      else for (const a of [0, half]) for (const b of [0, half]) if (this.piece(gx + a, gz + b, half) !== 'none') lay(gx + a, gz + b, half); // the fine sheet's edge runs through its middle
    }
    return out;
  }
  net(gx: number, gz: number, m: number, l: number, net = this.middle): THREE.BufferGeometry {
    const { x0, z0, step, nx } = this.q, { h, low } = this, { allowed, wide, drop } = NETS[l]!, { id, nor, col } = (this.dress ??= { id: new Int32Array(h.length).fill(-1), nor: new Float32Array(3 * 33 ** 2), col: new Float32Array(3 * 33 ** 2) });
    const t = net.mesh(gx, gz, l ? allowed : 0, wide, [], m), pts: number[] = [], ix = new Uint32Array(t.length);
    for (let i = 0; i < t.length; i++) { const p = t[i]!; if (id[p]! < 0) { id[p] = pts.length; pts.push(p); } ix[i] = id[p]!; }
    const pos = new Float32Array(pts.length * 3);
    pts.forEach((p, v) => { const i = p % nx, j = (p - i) / nx; id[p] = -1; pos[v * 3] = x0 + i * step; pos[v * 3 + 1] = h[p]! - (l ? 0 : low[p]! / 100) - drop; pos[v * 3 + 2] = z0 + j * step; this.look(i, j, nor, col, v * 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', packNormals(nor, pts.length)); g.setAttribute('color', new THREE.BufferAttribute(col.slice(0, pts.length * 3), 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.computeBoundingBox(); g.computeBoundingSphere(); return g;
  }
}
const spread = (f: Floor) => ({ ex: f.hx * Math.abs(f.c) + f.hz * Math.abs(f.s), ez: f.hx * Math.abs(f.s) + f.hz * Math.abs(f.c) });

const CHUNK = 64; // squares a side of a collider that is a plain height field: 128 m of the fine grid, 256 m of the coarse
/** Solid ground is there within this many metres of him, always. */
const SOLID = 150;
const TILE = 32; // squares a side of what is drawn as one: 64 m, 128 m
/** The coarser nets: how far off they may be (m), their widest triangle (squares), and how much lower they lie. */
const NETS = [{ allowed: 0.13, wide: 4, drop: 0.06 }, { allowed: 0.3, wide: 8, drop: 0.16 }, { allowed: 0.6, wide: 8, drop: 0.32 }] as const;
/** What a change from black to white counts for, in metres of error. */
const TONE = 0.6;
/** The full grid is drawn out to at least the first distance, and each net to the next. */
const REACH = { low: [48, 140, 350], medium: [80, 224, 560], high: [112, 400, 1000] } as const;

interface Tile { sheet: Sheet; gx: number; gz: number; m: number; x: number; z: number; size: number; far: THREE.BatchedMesh; inst: number; nets: number[]; mid: THREE.BatchedMesh; geom: number; midInst: number; level: number; mesh: THREE.Mesh | null; gap: number }

export class Ground {
  private tiles: Tile[] = []; private bench = new Bench(4000);
  /** Solid ground still to be made. */
  private pending: { sheet: Sheet; gx: number; gz: number; x: number; z: number; half: number }[] = []; private stood = { x: 1e9, z: 1e9 };
  readonly group = new THREE.Group();
  private bridgeColliders: number[] = [];
  private bridgeMesh: THREE.Mesh | null = null;
  private at = { x: 1e9, z: 1e9 }; private late = false; private quality = '';

  constructor(private game: Game, private city: City) {
    this.group.name = 'city:ground';
    for (const kind of ['city', 'field'] as const) { const s = new Sheet(city, kind); this.solids(s); this.lay(s); }
    this.water();
    this.bridges();
    const { x, z } = city.plan.start; this.footing(x, z); this.update(x, z);
    this.group.name = 'ground'; game.scene.add(this.group);
  }

  /** Open country is a height field, at once. Where walls cut the earth it is triangles, in quarters, when it is their turn. */
  private solids(s: Sheet) {
    const { x0, z0, step, nx, nz } = s.q, n = CHUNK + 1, half = CHUNK / 2, size = CHUNK * step;
    for (let gz = 0; gz + CHUNK < nz; gz += CHUNK) for (let gx = 0; gx + CHUNK < nx; gx += CHUNK) {
      const what = s.piece(gx, gz, CHUNK); if (what === 'none') continue;
      if (what === 'cut') { for (const a of [0, half]) for (const b of [0, half]) if (s.piece(gx + a, gz + b, half) !== 'none') this.pending.push({ sheet: s, gx: gx + a, gz: gz + b, x: x0 + (gx + a + half / 2) * step, z: z0 + (gz + b + half / 2) * step, half: size / 4 }); continue; }
      const heights = new Float32Array(n * n); for (let j = 0; j < n; j++) heights.set(s.h.subarray((gz + j) * nx + gx, (gz + j) * nx + gx + n), j * n);
      this.game.physics.addHeightfield({ x: x0 + gx * step + size / 2, y: 0, z: z0 + gz * step + size / 2 }, size, n, heights, { layer: Layer.World, surface: s.kind === 'city' ? 'dust' : 'field', part: 'ground' });
    }
  }
  private solid(p: Ground['pending'][number]) {
    const { bench } = this, c = p.sheet.cut(bench, p.gx, p.gz, CHUNK / 2, false).more, ix = new Uint32Array(bench.ni + c.length); ix.set(bench.index.subarray(0, bench.ni)); ix.set(c, bench.ni);
    if (ix.length) this.game.physics.addStaticTrimesh(bench.pos.slice(0, bench.nv * 3), ix, { layer: Layer.World, surface: p.sheet.kind === 'city' ? 'dust' : 'field', part: 'ground' });
  }
  /** Before every step: whatever he could reach or strike from (x, z) is solid. */
  footing(x: number, z: number) {
    if (!this.pending.length || Math.hypot(x - this.stood.x, z - this.stood.z) < 6) return;
    this.stood.x = x; this.stood.z = z;
    this.pending = this.pending.filter((p) => { if (Math.max(Math.abs(p.x - x), Math.abs(p.z - z)) - p.half > SOLID) return true; this.solid(p); return false; });
  }
  /** The rest of the solid ground, for `ms` milliseconds, nearest first. True when there is no more to do. */
  settle(ms = Infinity): boolean {
    const t0 = performance.now(), { x, z } = this.stood; if (this.pending.length > 1) this.pending.sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z));
    while (this.pending.length && performance.now() - t0 < ms) this.solid(this.pending.pop()!);
    return !this.pending.length;
  }

  private batch(name: string, material: 'dust' | 'field' | 'water', pieces: number, nv: number, ni: number) {
    const b = new THREE.BatchedMesh(pieces, nv, ni, this.game.look.material(material)); b.name = name; b.frustumCulled = false; b.matrixAutoUpdate = false; b.raycast = () => {};
    this.group.add(b); return b;
  }
  /** The far nets of all of it, in one batch, and room for the middle ones in another. */
  private lay(s: Sheet) {
    const list = s.tiles(TILE), { x0, z0, step } = s.q, all = list.flatMap((t) => t.nets), sum = (f: (g: THREE.BufferGeometry) => number) => all.reduce((a, g) => a + f(g), 0), material = s.kind === 'city' ? 'dust' : 'field';
    const far = this.batch(`ground far ${s.kind}`, material, list.length, sum((g) => g.attributes.position!.count), sum((g) => g.index!.count)), mid = this.batch(`ground middle ${s.kind}`, material, 64, 16000, 90000);
    for (const t of list) { const nets = t.nets.map((g) => far.addGeometry(g)), level = NETS.length, size = t.m * step; this.tiles.push({ sheet: s, gx: t.gx, gz: t.gz, m: t.m, x: x0 + t.gx * step + size / 2, z: z0 + t.gz * step + size / 2, size, far, inst: far.addInstance(nets[level - 2]!), nets, mid, geom: -1, midInst: -1, level, mesh: null, gap: 0 }); }
  }
  /** Put the middle net of a tile into its batch: in what room is left, or was given up, or in more. */
  private middle(t: Tile) {
    const g = t.sheet.net(t.gx, t.gz, t.m, 0), { mid } = t, nv = g.attributes.position!.count, ni = g.index!.count, short = () => mid.unusedVertexCount < nv || mid.unusedIndexCount < ni;
    if (mid.instanceCount >= mid.maxInstanceCount) mid.setInstanceCount(mid.maxInstanceCount * 2);
    if (mid.geometry.index && short()) { mid.optimize(); if (short()) { const p = mid.geometry; mid.setGeometrySize(Math.ceil(p.attributes.position!.count * 1.4 + nv), Math.ceil(p.index!.count * 1.4 + ni)); } }
    t.geom = mid.addGeometry(g); t.midInst = mid.addInstance(t.geom); mid.setVisibleAt(t.midInst, false);
  }

  /** The full grid of one tile. */
  private near(t: Tile): THREE.Mesh {
    const { kind } = t.sheet, { bench } = this, c = t.sheet.cut(bench, t.gx, t.gz, t.m, true), { nv, ni } = bench, g = new THREE.BufferGeometry(), ix = nv > 65535 ? new Uint32Array(ni + c.more.length) : new Uint16Array(ni + c.more.length);
    ix.set(bench.index.subarray(0, ni)); ix.set(c.more, ni);
    g.setAttribute('position', new THREE.BufferAttribute(bench.pos.slice(0, nv * 3), 3)); g.setAttribute('normal', packNormals(bench.nor, nv)); g.setAttribute('color', new THREE.BufferAttribute(bench.col.slice(0, nv * 3), 3)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    g.boundingBox = c.box; g.boundingSphere = c.box.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, this.game.look.material(kind === 'city' ? 'dust' : 'field')); mesh.name = `ground near ${t.x},${t.z}`; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.visible = false;
    this.group.add(mesh); return mesh;
  }

  /** One flat sheet over everything wet, finest where its colour changes; the banks rise through it. */
  private water() {
    const g = this.city.ground, N = 384, n = N + 1, S = 32, wet = new Uint8Array(N * N), depth = new Float32Array(n * n);
    // Squares of 8 m with water, or its edge, in them.
    for (const [q, d] of [[COARSE, g.coarseWater], [FINE, g.fineWater]] as const) for (let iz = 0, i = 0; iz < q.nz; iz++) for (let ix = 0; ix < q.nx; ix++, i++) if (d[i]! < 1.5) {
      const x = (q.x0 + ix * q.step + 1536) / 8, z = (q.z0 + iz * q.step + 1536) / 8, r = q.step / 16;
      for (let cz = Math.max(0, Math.floor(z - r)); cz <= Math.min(N - 1, z + r); cz++) for (let cx = Math.max(0, Math.floor(x - r)); cx <= Math.min(N - 1, x + r); cx++) wet[cz * N + cx] = 1;
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) depth[j * n + i] = Math.max(0, Math.min(1, (WATER_LEVEL - g.height(-1536 + i * 8, -1536 + j * 8)) / 2.2));
    const net = new Net(n, n, S, (m, a, b) => Math.abs(depth[m]! - (depth[a]! + depth[b]!) / 2)), parts: THREE.BufferGeometry[] = [];
    for (let z = 0; z < N; z += S) for (let x = 0; x < N; x += S) {
      const t = net.mesh(x, z, 0.07, 16), pos: number[] = [], nor: number[] = [], col: number[] = [], ix: number[] = [], id = new Map<number, number>();
      for (let k = 0; k < t.length; k += 3) {
        const xs = [0, 1, 2].map((e) => t[k + e]! % n), zs = [0, 1, 2].map((e) => Math.floor(t[k + e]! / n)); let any = false;
        for (let j = Math.min(...zs); j < Math.max(...zs) && !any; j++) for (let i = Math.min(...xs); i < Math.max(...xs) && !any; i++) any = !!wet[j * N + i];
        if (any) for (let e = 0; e < 3; e++) { const p = t[k + e]!; let v = id.get(p); if (v === undefined) { id.set(p, (v = id.size)); const d = depth[p]!; pos.push(-1536 + xs[e]! * 8, WATER_LEVEL, -1536 + zs[e]! * 8); nor.push(0, 1, 0); col.push(1.35 - 0.35 * d, 1.16 - 0.16 * d, 0.9 + 0.1 * d); } ix.push(v); }
      }
      if (!ix.length) continue;
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(ix); geo.computeBoundingBox(); geo.computeBoundingSphere(); parts.push(geo);
    }
    const mesh = this.batch('water', 'water', parts.length, parts.reduce((a, p) => a + p.attributes.position!.count, 0), parts.reduce((a, p) => a + p.index!.count, 0));
    for (const p of parts) mesh.addInstance(mesh.addGeometry(p));
    mesh.receiveShadow = true;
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

  /**
   * Choose the net of every tile by how far off it is. The nearer ones are made a few milliseconds' worth a frame,
   * nearest first and a little before they are wanted; until then the next coarser stands in. At once if he is carried
   * off somewhere, or is all but on it.
   */
  update(x: number, z: number) {
    const q = this.game.settings?.quality ?? 'high', moved = Math.hypot(x - this.at.x, z - this.at.z);
    if (moved < 3 && !this.late && q === this.quality) return;
    const reach = REACH[q], [r0, r1] = reach, jump = moved > 40 || q !== this.quality, t0 = performance.now(), want: Tile[] = [];
    // Shadows fall no further than the maps reach: on all but high, on the full grid only.
    if (q !== this.quality) for (const t of this.tiles) t.mid.receiveShadow = q === 'high';
    this.quality = q; this.at.x = x; this.at.z = z; this.late = false;
    for (const t of this.tiles) {
      // Measured square, so that the edge between two nets has no corners turned inward.
      t.gap = Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) - t.size / 2;
      if ((!t.mesh && t.gap < r0 + 24) || (t.geom < 0 && t.gap < r1 + 32)) want.push(t);
      if (t.mesh && t.gap > r0 + 72) { t.mesh.removeFromParent(); t.mesh.geometry.dispose(); t.mesh = null; }
      if (t.geom >= 0 && t.gap > r1 + 96) { t.mid.deleteGeometry(t.geom); t.geom = t.midInst = -1; }
    }
    want.sort((a, b) => a.gap - b.gap);
    for (const t of want) {
      if (!(jump && t.gap < r1) && t.gap >= 24 && performance.now() - t0 >= 2.5) { this.late = true; break; }
      if (t.geom < 0) this.middle(t);
      if (!t.mesh && t.gap < r0 + (jump ? 0 : 24)) t.mesh = this.near(t);
    }
    for (const t of this.tiles) {
      // An edge gives way a little late, so that a tile on it does not come and go.
      let level = t.mesh ? 0 : t.geom >= 0 ? 1 : 2; while (level < NETS.length && t.gap >= reach[level]! + (t.level === level ? 8 : 0)) level++;
      if (t.mesh) t.mesh.visible = level === 0;
      if (t.geom >= 0) t.mid.setVisibleAt(t.midInst, level === 1);
      if (level === t.level) continue;
      t.far.setVisibleAt(t.inst, level > 1); if (level > 1) t.far.setGeometryIdAt(t.inst, t.nets[level - 2]!); t.level = level;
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
