import { sin as msin, cos as mcos } from './maths';
import { len as mlen } from './geom';
import type { StreetEdge, Surface, WaterBody } from '../../core/api';
import { rng, hash32 } from '../../core/rng';
import { clamp, inside, lattice, lerp, projT, segDist, smooth, toLocal, type P, type Rect } from './geom';
import { BREACHES, BREACH_WIDTH, CREST, CREST_HALF, DREDGED, PASSAGES, POLYS, PRECINCT, QUAY_FACES, RAMPART_HALF, WALL, WATER_LEVEL, toUV } from './data';

/**
 * The ground as two height grids: 2 m squares over the city and its waters, 4 m squares
 * over the rest of the ±1536 m world. Everything that needs a height (the plan, the
 * queries, the mesh, the collider) reads these grids, so they all agree.
 */
/** Least height of a bridge's deck above the plain: a poled boat passes under. */
export const DECK = 1.3;
export const FINE = { x0: -448, z0: -576, step: 2, nx: 641, nz: 769 } as const;
export const COARSE = { x0: -1536, z0: -1536, step: 4, nx: 769, nz: 769 } as const;
const FAR = 99;
/** Ground brought level round a building that stands alone. */
export interface Pad extends Rect { baseY: number; doors: readonly P[]; /** Stands proud on its own terrace: the ground is level all round it. */ place?: boolean; /** Metres over which it runs out. */ blend: number }

/** Heights and distances are kept to these steps, so that a baked plan is exactly the made one (bake.ts). */
export const HEIGHT_STEP = 250, DIST_STEP = 64;

export class Terrain {
  readonly fine = new Float32Array(FINE.nx * FINE.nz);
  readonly coarse = new Float32Array(COARSE.nx * COARSE.nz);
  /** Signed distance to the nearest water's edge (negative in it), exact within ~14 m, else 99. */
  readonly fineWater = new Float32Array(FINE.nx * FINE.nz).fill(FAR);
  readonly coarseWater = new Float32Array(COARSE.nx * COARSE.nz).fill(FAR);
  /** Which body (index + 1 in `water`, the deepest there) covers each vertex; 0 for dry land. */
  readonly fineBody = new Uint8Array(FINE.nx * FINE.nz);
  readonly coarseBody = new Uint8Array(COARSE.nx * COARSE.nz);
  /** Distance to the wall's centre line, exact within the rampart, else 99. Fine grid only. */
  readonly fineWall = new Float32Array(FINE.nx * FINE.nz).fill(FAR);
  readonly noise: (x: number, z: number) => number;

  /** `ready`: the grids will be filled in from a baked plan. */
  constructor(readonly seed: number, readonly water: readonly WaterBody[], ready = false) {
    this.noise = lattice(rng(hash32(seed, 'ground')));
    if (ready) return;
    const mound = this.mound();
    const n = this.noise;
    const plain = (x: number, z: number) => 0.05 + 0.5 * n(x / 90, z / 90) + 0.12 * n(x / 17, z / 17) + fieldRelief(x, z);
    const g = this.fine;
    for (let iz = 0, i = 0; iz < FINE.nz; iz++) for (let ix = 0; ix < FINE.nx; ix++, i++) {
      const x = FINE.x0 + ix * 2, z = FINE.z0 + iz * 2, m = mound(x, z);
      g[i] = m > 0.7 ? m + 0.25 * (n(x / 21, z / 21) - 0.5) : Math.max(m, plain(x, z));
    }
    this.rampart();
    this.terrace();
    this.waterDistance(FINE, this.fineWater, this.fineBody);
    this.waterDistance(COARSE, this.coarseWater, this.coarseBody);
    this.carve(FINE, this.fine, this.fineWater, this.fineBody);
    const c = this.coarse;
    for (let iz = 0, i = 0; iz < COARSE.nz; iz++) for (let ix = 0; ix < COARSE.nx; ix++, i++) {
      c[i] = plain(COARSE.x0 + ix * 4, COARSE.z0 + iz * 4);
    }
    this.carve(COARSE, this.coarse, this.coarseWater, this.coarseBody);
    this.stitch();
  }

  /** The city mound (bible §1.2): plateaus with easy slopes, falling to the canal and harbours. */
  private mound(): (x: number, z: number) => number {
    const S = 8, x0 = -320, z0 = -520, nx = 131, nz = 170;
    let a = new Float32Array(nx * nz), b = new Float32Array(nx * nz);
    const low = this.water.filter((w) => w.id === 'north_harbour' || w.id === 'west_harbour' || w.id === 'canal');
    const boxes = new Map<readonly P[], number[]>();
    const d = (poly: readonly P[], x: number, z: number) => {
      // Beyond 60 m the box is near enough: nothing slopes so far.
      let k = boxes.get(poly);
      if (!k) boxes.set(poly, (k = [Math.min(...poly.map((q) => q.x)), Math.min(...poly.map((q) => q.z)), Math.max(...poly.map((q) => q.x)), Math.max(...poly.map((q) => q.z))]));
      const far = Math.max(k[0]! - x, x - k[2]!, k[1]! - z, z - k[3]!);
      if (far > 90) return far;
      if (inside(poly, x, z)) return 0;
      let m = Infinity;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) m = Math.min(m, segDist(poly[j]!, poly[i]!, x, z));
      return m;
    };
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const x = x0 + ix * S, z = z0 + iz * S;
      if (!inside(WALL, x, z)) continue;
      let h = 2.6;
      h = Math.max(h, 7 - d(POLYS.AH, x, z) / 24, 7 - d(POLYS.EM, x, z) / 17, 8 - d(PRECINCT, x, z) / 17, 3.4 - d(POLYS.south, x, z) / 40);
      for (const w of low) h = Math.min(h, 1.5 + d(w.outline, x, z) / 12);
      a[iz * nx + ix] = h;
    }
    for (let k = 0; k < 4; k++) {
      for (let iz = 1; iz < nz - 1; iz++) for (let ix = 1; ix < nx - 1; ix++) {
        const i = iz * nx + ix;
        b[i] = (a[i]! * 4 + (a[i - 1]! + a[i + 1]! + a[i - nx]! + a[i + nx]!) * 2 + a[i - nx - 1]! + a[i - nx + 1]! + a[i + nx - 1]! + a[i + nx + 1]!) / 16;
      }
      [a, b] = [b, a];
    }
    return (x, z) => {
      const fx = (x - x0) / S, fz = (z - z0) / S;
      if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return 0;
      const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, i = iz * nx + ix;
      return (a[i]! * (1 - u) + a[i + 1]! * u) * (1 - v) + (a[i + nx]! * (1 - u) + a[i + nx + 1]! * u) * v;
    };
  }

  /** Every fine vertex within R of the segment. */
  private band(grid: typeof FINE | typeof COARSE, a: P, b: P, R: number, fn: (i: number, x: number, z: number) => void) {
    const { x0, z0, step, nx, nz } = grid;
    const ix0 = Math.max(0, Math.ceil((Math.min(a.x, b.x) - R - x0) / step)), ix1 = Math.min(nx - 1, Math.floor((Math.max(a.x, b.x) + R - x0) / step));
    const iz0 = Math.max(0, Math.ceil((Math.min(a.z, b.z) - R - z0) / step)), iz1 = Math.min(nz - 1, Math.floor((Math.max(a.z, b.z) + R - z0) / step));
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) fn(iz * nx + ix, x0 + ix * step, z0 + iz * step);
  }

  private rampart() {
    const w = this.fineWall, g = this.fine, R = RAMPART_HALF + 1;
    WALL.forEach((a, k) => {
      const b = WALL[(k + 1) % WALL.length]!;
      this.band(FINE, a, b, R, (i, x, z) => { const d = segDist(a, b, x, z); if (d < R && d < w[i]!) w[i] = d; });
    });
    for (let iz = 0, i = 0; iz < FINE.nz; iz++) for (let ix = 0; ix < FINE.nx; ix++, i++) {
      const d = w[i]!;
      if (d >= RAMPART_HALF) continue;
      const x = FINE.x0 + ix * 2, z = FINE.z0 + iz * 2;
      let crest = CREST;
      for (const q of BREACHES) {
        const e = mlen(x - q.x, z - q.z);
        // A cut one can run through, its spoil spread to a ramp on both sides.
        if (e < 30) crest = Math.min(crest, lerp(4.4, CREST, smooth((Math.abs(this.along(q, x, z)) - BREACH_WIDTH / 2 + 1) / 6)));
      }
      let h = lerp(crest, g[i]!, clamp((d - CREST_HALF) / (RAMPART_HALF - CREST_HALF), 0, 1));
      // The gates' passages run through the bank at the level of the street.
      for (const q of PASSAGES) if (Math.abs(x - q.x) < 24 && Math.abs(z - q.z) < 24) h = lerp(g[i]!, h, smooth((Math.abs(this.along(q, x, z)) - q.half) / 4));
      g[i] = h;
    }
  }
  /** Distance along the wall from a point on it. */
  private along(q: P, x: number, z: number): number {
    let best = Infinity, ux = 1, uz = 0;
    WALL.forEach((a, k) => {
      const b = WALL[(k + 1) % WALL.length]!, d = segDist(a, b, q.x, q.z);
      if (d < best) { best = d; const l = mlen(b.x - a.x, b.z - a.z); ux = (b.x - a.x) / l; uz = (b.z - a.z) / l; }
    });
    return (x - q.x) * ux + (z - q.z) * uz;
  }

  /** The ziggurat's terrace, +10, with ramps where its two stairs go up. */
  private terrace() {
    const g = this.fine;
    for (let iz = 230; iz < 360; iz++) for (let ix = 170; ix < 300; ix++) {
      const x = FINE.x0 + ix * 2, z = FINE.z0 + iz * 2, { u, v } = toUV(x, z);
      const du = Math.max(-63.5 - u, u - 86.5), dv = Math.max(-39.6 - v, v - 72.4), out = Math.max(du, dv);
      if (out > 1) continue;
      const i = iz * FINE.nx + ix;
      let t = 10;
      if (Math.abs(v - 60) < 3.4 && u > 74) t = lerp(10, g[i]!, smooth((u - 76) / 11));
      if (Math.abs(u - 4) < 3.2 && v > 60) t = lerp(10, g[i]!, smooth((v - 61) / 12));
      g[i] = lerp(t, g[i]!, smooth(out));
    }
  }

  private waterDistance(grid: typeof FINE | typeof COARSE, sd: Float32Array, body: Uint8Array) {
    const { x0, z0, step, nx, nz } = grid, R = 14;
    const own = new Float32Array(nx * nz).fill(FAR);
    for (let wi = 0; wi < this.water.length; wi++) {
      const w = this.water[wi]!, o = w.outline, touched: number[] = [];
      for (let k = 0, j = o.length - 1; k < o.length; j = k++) {
        const a = o[j]!, b = o[k]!;
        this.band(grid, a, b, R, (i, x, z) => {
          const d = segDist(a, b, x, z);
          if (d < R && d < own[i]!) { if (own[i] === FAR) touched.push(i); own[i] = d; }
        });
      }
      // Scan-fill the inside.
      let zmin = Infinity, zmax = -Infinity;
      for (const q of o) { zmin = Math.min(zmin, q.z); zmax = Math.max(zmax, q.z); }
      for (let iz = Math.max(0, Math.ceil((zmin - z0) / step)); iz <= Math.min(nz - 1, Math.floor((zmax - z0) / step)); iz++) {
        const z = z0 + iz * step, xs: number[] = [];
        for (let k = 0, j = o.length - 1; k < o.length; j = k++) {
          const a = o[j]!, b = o[k]!;
          if ((a.z > z) !== (b.z > z)) xs.push(((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x);
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          for (let ix = Math.max(0, Math.ceil((xs[k]! - x0) / step)); ix <= Math.min(nx - 1, Math.floor((xs[k + 1]! - x0) / step)); ix++) {
            const i = iz * nx + ix;
            sd[i] = Math.min(sd[i]!, own[i] === FAR ? -R : -own[i]!);
            if (!body[i] || this.water[body[i]! - 1]!.depth < w.depth) body[i] = wi + 1;
          }
        }
      }
      for (const i of touched) { sd[i] = Math.min(sd[i]!, own[i]!); own[i] = FAR; }
    }
  }

  private carve(grid: typeof FINE | typeof COARSE, g: Float32Array, sd: Float32Array, body: Uint8Array) {
    const { x0, z0, step, nx } = grid;
    const at = (i: number) => ({ x: x0 + (i % nx) * step, z: z0 + Math.floor(i / nx) * step });
    for (let i = 0; i < sd.length; i++) {
      const s = sd[i]!;
      if (s >= 8) continue;
      const { x, z } = at(i);
      if (s >= 0) {
        // Bank: steep by the city's canal and quays, easy by the river and marsh.
        const w = x > -120 && x < 640 && z > -470 && z < 640 ? 2 : 6;
        if (s < w) g[i] = Math.min(g[i]!, lerp(WATER_LEVEL, Math.max(g[i]!, 0.5), Math.sqrt(s / w)));
        continue;
      }
      const b = this.water[body[i]! - 1];
      const depth = b?.depth ?? 2, edge = b?.kind === 'river' ? 14 : b?.kind === 'canal' ? 4 : 8;
      let h = WATER_LEVEL - depth * smooth(-s / edge);
      if (b?.kind === 'harbour' || b?.kind === 'marsh') {
        // Half silted: bars of mud break the surface away from the working quay.
        const bar = this.noise(x / 24 + 40, z / 24 + 7) * 0.7 + this.noise(x / 9, z / 9 + 60) * 0.3 + (b.id === 'west_harbour' ? 0.08 : 0);
        const free = b.id === 'north_harbour' ? smooth((lineSide(x, z) - 22) / 25) : 1;
        h += free * smooth((bar - 0.6) / 0.14) * (depth * smooth(-s / edge) + 0.45);
      }
      g[i] = h;
    }
    this.dredge(grid, g, sd);
  }
  /** Water kept open for boats: basins along the quays and channels to the river; the mud lies elsewhere. */
  private dredge(grid: typeof FINE | typeof COARSE, g: Float32Array, sd: Float32Array) {
    for (const { line, half, depth } of DREDGED) for (let k = 0; k + 1 < line.length; k++) {
      const a = line[k]!, b = line[k + 1]!, side = 4;
      this.band(grid, a, b, half + side, (i, x, z) => {
        if (sd[i]! > -0.6) return;
        g[i] = Math.min(g[i]!, WATER_LEVEL - depth * smooth((half + side - segDist(a, b, x, z)) / side));
      });
    }
    // A built quay goes down sheer: deep water right up to its face.
    for (const { line, land, depth, out } of QUAY_FACES) for (let k = 0; k + 1 < line.length; k++) {
      const a = line[k]!, b = line[k + 1]!, l = mlen(b.x - a.x, b.z - a.z), nx = (land * (b.z - a.z)) / l, nz = (-land * (b.x - a.x)) / l;
      this.band(grid, a, b, out + 4, (i, x, z) => {
        const d = -((x - a.x) * nx + (z - a.z) * nz), t = projT(a, b, x, z), e = Math.abs(d) < 1e-6 ? 0 : segDist(a, b, x, z) - Math.abs(d);
        if (d < -0.5 || t <= 0 || t >= 1 || e > 0.01) return;
        g[i] = Math.min(g[i]!, WATER_LEVEL - depth * smooth((out + 4 - d) / 4));
      });
    }
  }
  /** Make the two grids meet without a crack. */
  private stitch() {
    const c0x = (FINE.x0 - COARSE.x0) / 4, c0z = (FINE.z0 - COARSE.z0) / 4, f = this.fine;
    const mid = (i: number, d: number) => { f[i] = (f[i - d]! + f[i + d]!) / 2; };
    for (let ix = 1; ix < FINE.nx; ix += 2) { mid(ix, 1); mid((FINE.nz - 1) * FINE.nx + ix, 1); }
    for (let iz = 1; iz < FINE.nz; iz += 2) { mid(iz * FINE.nx, FINE.nx); mid(iz * FINE.nx + FINE.nx - 1, FINE.nx); }
    for (let iz = 0; iz < FINE.nz; iz += 2) for (let ix = 0; ix < FINE.nx; ix += 2) {
      this.coarse[(c0z + iz / 2) * COARSE.nx + c0x + ix / 2] = f[iz * FINE.nx + ix]!;
    }
  }

  /**
   * Fit the ground to what stands on it: level pads round the monuments, abutments at the
   * bridges, and the streets eased until none is steeper than 1 in 7. Under the houses it stays
   * as the lanes have it; their floors are laid apart from it (footing.ts).
   */
  shape(sites: readonly Pad[], nodes: readonly P[], edges: readonly Pick<StreetEdge, 'a' | 'b' | 'width' | 'kind' | 'name'>[]) {
    const f = this.fine;
    const best = new Map<number, [number, number]>();
    for (const b of sites) {
      const R = b.blend + 2, c = Math.abs(mcos(b.rot)), s = Math.abs(msin(b.rot)), ex = b.hx * c + b.hz * s + R, ez = b.hx * s + b.hz * c + R;
      this.band(FINE, { x: b.x - ex, z: b.z - ez }, { x: b.x + ex, z: b.z + ez }, 0, (i, x, z) => {
        const l = toLocal(b, x, z), d = mlen(Math.max(0, Math.abs(l.x) - b.hx), Math.max(0, Math.abs(l.z) - b.hz));
        let k = Infinity; for (const q of b.doors) k = Math.min(k, mlen(x - q.x, z - q.z));
        // Earth is brought up over a wall's footings; a bank behind it is left standing, but not before a door.
        const foot = b.baseY - (b.place ? 0.2 : 0.9), up = f[i]! < foot ? 1 - smooth((d - 2) / b.blend) : 0, door = 1 - smooth((k - 3.4) / b.blend), w = Math.max(up, door);
        if (w <= 0 || this.fineWater[i]! < 2.5) return;
        const o = best.get(i); if (!o || w > o[0]) best.set(i, [w, door >= up ? b.baseY : foot]);
      });
    }
    for (const [i, [w, y]] of best) f[i] = lerp(f[i]!, y, w);
    for (const e of edges) if (e.kind === 'bridge') for (const q of [nodes[e.a]!, nodes[e.b]!]) this.band(FINE, q, q, 14, (i, x, z) => {
      if (this.fineWater[i]! > 0.5) f[i] = Math.max(f[i]!, DECK - Math.max(0, mlen(x - q.x, z - q.z) - e.width / 2 - 1.6) / 7);
    });
    // Causeways of reeds and mud keep a man's feet dry.
    for (const e of edges) if (e.name === 'Reed Causeway' && e.kind === 'path') for (const [grid, g] of [[FINE, f], [COARSE, this.coarse]] as const) {
      const a = nodes[e.a]!, b = nodes[e.b]!, half = Math.max(1.6, grid.step * 0.75);
      this.band(grid, a, b, half + 3, (i, x, z) => { g[i] = Math.max(g[i]!, -0.2 - Math.max(0, segDist(a, b, x, z) - half) / 2.5); });
    }
    for (let k = 0; k < 3; k++) this.grade(nodes, edges);
    this.stitch();
    this.pad = undefined;
    const ends = edges.filter((e) => e.kind === 'bridge').flatMap((e) => [nodes[e.a]!, nodes[e.b]!]);
    // Whoever falls in must get out: no natural bank rises faster than a man can climb. Built quays stay sheer.
    for (let iz = 0, i = 0; iz < FINE.nz; iz++) for (let ix = 0; ix < FINE.nx; ix++, i++) {
      const s = this.fineWater[i]!; if (s <= 0 || s > 2.5) continue;
      const cap = WATER_LEVEL + 0.3 + s * 0.9; if (f[i]! <= cap) continue;
      const x = FINE.x0 + ix * 2, z = FINE.z0 + iz * 2;
      if (!ends.some((q) => mlen(q.x - x, q.z - z) < 4.5) && !QUAY_FACES.some(({ line }) => line.some((q, k) => k > 0 && segDist(line[k - 1]!, q, x, z) < 6))) f[i] = cap;
    }
    this.stitch();
    for (const [g, k] of [[this.fine, HEIGHT_STEP], [this.coarse, HEIGHT_STEP], [this.fineWater, DIST_STEP], [this.coarseWater, DIST_STEP], [this.fineWall, DIST_STEP]] as const) for (let i = 0; i < g.length; i++) g[i] = Math.round(g[i]! * k) / k;
  }

  private get scratch() { return (this.pad ??= { sumV: new Float64Array(this.fine.length), sumY: new Float64Array(this.fine.length), top: new Float64Array(this.fine.length) }); }
  private pad: { sumV: Float64Array; sumY: Float64Array; top: Float64Array } | undefined;
  private grade(nodes: readonly P[], edges: readonly Pick<StreetEdge, 'a' | 'b' | 'width' | 'kind'>[]) {
    const f = this.fine, max = 1 / 7.2;
    const h: number[] = [], fixed: boolean[] = [], at = new Int32Array(nodes.length).fill(-1);
    const put = (x: number, z: number, y = this.height(x, z)) => { h.push(y); fixed.push(false); return h.length - 1; };
    const node = (n: number) => (at[n]! >= 0 ? at[n]! : (at[n] = put(nodes[n]!.x, nodes[n]!.z)));
    const A: number[] = [], B: number[] = [], M: number[] = [], runs: { e: Pick<StreetEdge, 'a' | 'b' | 'width'>; ids: number[] }[] = [];
    for (const e of edges) if (e.kind === 'bridge') for (const n of [e.a, e.b]) { const i = node(n); h[i] = Math.max(h[i]!, DECK); fixed[i] = true; }
    for (const e of edges) {
      if (e.kind === 'path' || e.kind === 'stair' || e.kind === 'bridge') continue;
      const a = nodes[e.a]!, b = nodes[e.b]!, L = mlen(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 2)), ids = [node(e.a)];
      for (let k = 1; k < n; k++) ids.push(put(lerp(a.x, b.x, k / n), lerp(a.z, b.z, k / n)));
      ids.push(node(e.b));
      for (let k = 0; k < n; k++) { A.push(ids[k]!); B.push(ids[k + 1]!); M.push((L / n) * max); }
      runs.push({ e, ids });
    }
    for (let k = 0, again = true; k < 400 && again; k++) {
      again = false;
      for (let q = 0, n = A.length; q < n; q++) {
        const p = k & 1 ? n - 1 - q : q, a = A[p]!, b = B[p]!, d = h[b]! - h[a]!, m = M[p]!, over = d > m ? d - m : d < -m ? d + m : 0;
        if (over < 0.004 && over > -0.004) continue;
        if (fixed[a] && fixed[b]) continue;
        again = true;
        if (fixed[a]) h[b]! -= over; else if (fixed[b]) h[a]! += over; else { h[a]! += over / 2; h[b]! -= over / 2; }
      }
    }
    // Lay the eased ways: the full width and a step beside it, then out to the ground as it was.
    const { sumV, sumY, top } = this.scratch, touched: number[] = [];
    for (const { e, ids } of runs) {
      const a = nodes[e.a]!, b = nodes[e.b]!, n = ids.length - 1, full = e.width / 2 + 1.5;
      this.band(FINE, a, b, full + 4, (i, x, z) => {
        const t = projT(a, b, x, z), d = mlen(lerp(a.x, b.x, t) - x, lerp(a.z, b.z, t) - z), w = 1 - smooth((d - full) / 4);
        if (w <= 0 || this.fineWater[i]! < 0.6) return;
        const s = t * n, k = Math.min(n - 1, s | 0), y = lerp(h[ids[k]!]!, h[ids[k + 1]!]!, s - k), v = w / (0.4 + d * d) / (0.4 + d * d);
        // Where two ways run close, the nearer one rules.
        if (sumV[i] === 0) touched.push(i);
        sumV[i]! += v; sumY[i]! += v * y; if (w > top[i]!) top[i] = w;
      });
    }
    for (const i of touched) { f[i] = lerp(f[i]!, sumY[i]! / sumV[i]!, top[i]!); sumV[i] = sumY[i] = top[i] = 0; }
  }

  /** Height of the ground (the bed, under water). Split along the same diagonal as the mesh and the collider. */
  height(x: number, z: number): number {
    let g: Float32Array = this.fine, q: { x0: number; z0: number; step: number; nx: number; nz: number } = FINE;
    let fx = (x - q.x0) / q.step, fz = (z - q.z0) / q.step;
    if (fx < 0 || fz < 0 || fx > q.nx - 1 || fz > q.nz - 1) {
      g = this.coarse; q = COARSE;
      fx = clamp((x - q.x0) / q.step, 0, q.nx - 1); fz = clamp((z - q.z0) / q.step, 0, q.nz - 1);
    }
    const ix = Math.min(q.nx - 2, fx | 0), iz = Math.min(q.nz - 2, fz | 0), u = fx - ix, v = fz - iz, i = iz * q.nx + ix;
    const a = g[i]!, b = g[i + 1]!, c = g[i + q.nx]!, d = g[i + q.nx + 1]!;
    // Diagonal from (0,1) to (1,0).
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
  waterDist(x: number, z: number): number {
    const fx = Math.round((x - FINE.x0) / 2), fz = Math.round((z - FINE.z0) / 2);
    if (fx >= 0 && fz >= 0 && fx < FINE.nx && fz < FINE.nz) return this.fineWater[fz * FINE.nx + fx]!;
    const cx = Math.round((x - COARSE.x0) / 4), cz = Math.round((z - COARSE.z0) / 4);
    return cx >= 0 && cz >= 0 && cx < COARSE.nx && cz < COARSE.nz ? this.coarseWater[cz * COARSE.nx + cx]! : FAR;
  }
  wallDist(x: number, z: number): number {
    const fx = Math.round((x - FINE.x0) / 2), fz = Math.round((z - FINE.z0) / 2);
    return fx >= 0 && fz >= 0 && fx < FINE.nx && fz < FINE.nz ? this.fineWall[fz * FINE.nx + fx]! : FAR;
  }
}

/** Metres north-west of the north harbour's working quay (its south-east side). */
const lineSide = (x: number, z: number) => segDist({ x: 105, z: -258 }, { x: 265, z: -275 }, x, z);

// ── fields ──

export type Crop = 'stubble' | 'plough' | 'green' | 'fallow' | 'salt' | 'sesame';
export interface FieldAt { crop: Crop; strip: number; /** Metres to the parcel's ditch and to its bund. */ ditch: number; bund: number; parcel: number; rot: number }
const fmod = (a: number, b: number) => ((a % b) + b) % b;
const SECTOR = [0.12, -0.32, 0.55], SECTOR_COS = SECTOR.map(mcos), SECTOR_SIN = SECTOR.map(msin);
const CROPS: Crop[] = ['stubble', 'stubble', 'stubble', 'plough', 'plough', 'plough', 'fallow', 'fallow', 'green', 'salt'];

/** Which field a point of the plain lies in: long narrow strips in parcels, turned by sector. */
export function fieldAt(x: number, z: number): FieldAt {
  const sector = x > 640 && z > -260 ? 0 : z < -260 ? 1 : 2;
  const rot = SECTOR[sector]!, c = SECTOR_COS[sector]!, s = SECTOR_SIN[sector]!;
  const a = x * c - z * s, b = x * s + z * c;
  const LU = 236, LV = 132, iu = Math.floor(a / LU), iv = Math.floor(b / LV), fu = fmod(a, LU), fv = fmod(b, LV);
  const parcel = Math.imul(iu * 73856093 ^ iv * 19349663 ^ sector * 83492791, 0x9e3779b1) >>> 0;
  const sesame = mlen(x - 830, z - 470) < 75;
  return {
    crop: sesame ? 'sesame' : CROPS[(parcel >>> 7) % CROPS.length]!, strip: Math.floor(fv / 11), parcel, rot,
    ditch: Math.min(fv, LV - fv), bund: Math.min(fu, LU - fu),
  };
}
/** The river's own land, too wet and too broken to plough: grass and groves. */
export const isMeadow = (x: number, z: number) => (x < -97 && x + 22 * msin(z / 47) + 9 * msin(z / 13) < -128) || (z > 430 && z < 905 && x < 432);
function fieldRelief(x: number, z: number): number {
  if (isMeadow(x, z)) return 0;
  const f = fieldAt(x, z);
  if (f.ditch < 6) return f.ditch < 2.5 ? -0.55 : 0.5 * (1 - (f.ditch - 2.5) / 3.5);
  return f.bund < 5 ? 0.6 * (1 - f.bund / 5) : 0;
}

export const surfaceOfCrop: Record<Crop, Surface> = { stubble: 'field', plough: 'field', green: 'grass', fallow: 'dust', salt: 'dust', sesame: 'grass' };
