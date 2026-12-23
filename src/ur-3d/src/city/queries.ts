import type { Anchor, BridgeInfo, Building, CityApi, CityPlan, DistrictId, NavPath, QuayInfo, StreetNode, Surface, Vec2, Vec3, WallRun, WaterBody } from '../core/api';
import { dist, Hash, inside, lerp, lineDist, projT, rectOverlap, toLocal } from './plan/geom';
import { KARUM_QUAY, NORTH_HARBOUR, PRECINCT, WALL_THICK, WATER_LEVEL, WEST_HARBOUR } from './plan/data';
import { floorsOf } from './plan/footing';
import { terrainOf } from './plan';
import { COARSE, DECK, FINE, fieldAt, isMeadow, surfaceOfCrop, type Terrain } from './plan/terrain';

/** Questions about the plan, answered from grids and buckets (CityApi). Pure: no three.js. */

export const SURFACES: Surface[] = ['dust', 'mudbrick', 'bakedbrick', 'mud', 'field', 'grass', 'wood', 'water'];
const S = Object.fromEntries(SURFACES.map((s, i) => [s, i])) as Record<Surface, number>;

/** Shallower than this is wet mud, not water. */
const DRY = 0.05;

export class City implements CityApi {
  readonly ground: Terrain;
  readonly bridges: BridgeInfo[] = [];
  readonly wallRuns: WallRun[];
  readonly quays: QuayInfo[] = quayLines();
  /** Set by the city system when there are stand-ins to take away. */
  releasePlaceholders?: CityApi['releasePlaceholders'];
  releaseWorks?: CityApi['releaseWorks'];
  /** What the ground is made of, vertex for vertex with the height grids. */
  readonly fineSurface = new Uint8Array(FINE.nx * FINE.nz);
  readonly coarseSurface = new Uint8Array(COARSE.nx * COARSE.nz);
  /** How trodden the city's ground is, 0–255: the middle of a lane most. For the eye only. */
  readonly fineTread = new Uint8Array(FINE.nx * FINE.nz);
  private bh = new Hash(12);
  private bhWide = new Hash(48);
  /** Level floors, one or more to a building (footing.ts). */
  readonly floors: { x: number; z: number; hx: number; hz: number; rot: number; c: number; s: number; y: number }[] = [];
  readonly fh = new Hash(12);
  private eh = new Hash(24);
  private wh = new Hash(64);
  private dh = new Map<number, string | null | undefined>();
  private brh = new Hash(16);
  private adjStart: Int32Array; private adjTo: Int32Array; private adjCost: Float32Array;
  private byDistrict = new Map<string, { ids: number[]; cum: number[]; total: number }>();
  private anchorIndex = new Map<string, Anchor[]>();
  /** How many of `plan.anchors` the index holds, and the last of them. */
  private indexed = 0; private lastIndexed: Anchor | undefined;

  constructor(readonly plan: CityPlan) {
    this.ground = terrainOf(plan);
    const { buildings, nodes, edges, water } = plan;
    buildings.forEach((b, i) => { this.bh.addRect(i, b); this.bhWide.add(i, b.x, b.z, b.x, b.z); for (const f of floorsOf(b)) { this.fh.addRect(this.floors.length, f); this.floors.push({ ...f, c: Math.cos(f.rot), s: Math.sin(f.rot), y: b.baseY }); } });
    water.forEach((w, i) => { const xs = w.outline.map((q) => q.x), zs = w.outline.map((q) => q.z); this.wh.add(i, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)); });
    const deg = new Int32Array(nodes.length + 1);
    edges.forEach((e, i) => {
      const a = nodes[e.a]!, b = nodes[e.b]!;
      this.eh.addSeg(i, a, b, 0); deg[e.a]!++; deg[e.b]!++;
      if (e.kind === 'bridge') {
        const mid = water.find((w) => inside(w.outline, (a.x + b.x) / 2, (a.z + b.z) / 2));
        const k = this.bridges.push({ id: this.bridges.length, water: mid?.id ?? '', ...(e.name ? { name: e.name } : {}), a: { x: a.x, y: Math.max(a.y, DECK) + 0.06, z: a.z }, b: { x: b.x, y: Math.max(b.y, DECK) + 0.06, z: b.z }, width: e.width });
        this.brh.addSeg(k - 1, a, b, e.width);
      }
      const L = dist(a, b);
      for (const key of new Set(['', a.district])) {
        if (e.kind === 'bridge' || (key === '' && (e.kind === 'path' || e.kind === 'stair'))) continue;
        let g = this.byDistrict.get(key);
        if (!g) this.byDistrict.set(key, (g = { ids: [], cum: [], total: 0 }));
        g.total += L; g.ids.push(i); g.cum.push(g.total);
      }
    });
    this.wallRuns = wallRuns(plan);
    // Adjacency in flat arrays.
    this.adjStart = new Int32Array(nodes.length + 1);
    for (let i = 0; i < nodes.length; i++) this.adjStart[i + 1] = this.adjStart[i]! + deg[i]!;
    const fill = this.adjStart.slice(); this.adjTo = new Int32Array(edges.length * 2); this.adjCost = new Float32Array(edges.length * 2);
    for (const e of edges) {
      const c = dist(nodes[e.a]!, nodes[e.b]!) * costOf(e.kind);
      this.adjTo[fill[e.a]!] = e.b; this.adjCost[fill[e.a]!++] = c;
      this.adjTo[fill[e.b]!] = e.a; this.adjCost[fill[e.b]!++] = c;
    }
    this.paint();
  }

  /** Fill the surface grids: fields, city dust, banks, rampart, then the ways. */
  private paint() {
    const g = this.ground, city = this.plan.wall.line;
    const row = (z: number) => {
      const xs: number[] = [];
      for (let k = 0, j = city.length - 1; k < city.length; j = k++) { const a = city[j]!, b = city[k]!; if ((a.z > z) !== (b.z > z)) xs.push(((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x); }
      return xs.sort((a, b) => a - b);
    };
    const plain = (x: number, z: number) => { const f = fieldAt(x, z); return isMeadow(x, z) ? S.grass : x > 634 && x < 776 && z > 72 && z < 294 ? S.dust : f.ditch < 2 ? S.mud : f.ditch < 6 || f.bund < 4 ? S.dust : S[surfaceOfCrop[f.crop]]; };
    for (let iz = 0, i = 0; iz < FINE.nz; iz++) {
      const z = FINE.z0 + iz * 2, xs = row(z);
      for (let ix = 0; ix < FINE.nx; ix++, i++) {
        const x = FINE.x0 + ix * 2, w = g.fineWater[i]!;
        let within = false; for (const c of xs) if (x > c) within = !within;
        this.fineSurface[i] = w < 2.2 ? S.mud : g.fineWall[i]! < 13 ? S.mudbrick : within ? S.dust : plain(x, z);
      }
    }
    for (let iz = 0, i = 0; iz < COARSE.nz; iz++) for (let ix = 0; ix < COARSE.nx; ix++, i++) this.coarseSurface[i] = g.coarseWater[i]! < 5 ? S.mud : plain(COARSE.x0 + ix * 4, COARSE.z0 + iz * 4);
    const { nodes, edges } = this.plan;
    for (const e of edges) {
      const a = nodes[e.a]!, b = nodes[e.b]!;
      if (e.kind !== 'bridge' && a.x > FINE.x0 && a.x < 832 && a.z > FINE.z0 && a.z < 960) {
        const R = e.width / 2 + 1.4, dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
        for (let iz = Math.max(0, Math.ceil((Math.min(a.z, b.z) - R - FINE.z0) / 2)); iz <= Math.min(FINE.nz - 1, (Math.max(a.z, b.z) + R - FINE.z0) / 2); iz++) for (let ix = Math.max(0, Math.ceil((Math.min(a.x, b.x) - R - FINE.x0) / 2)); ix <= Math.min(FINE.nx - 1, (Math.max(a.x, b.x) + R - FINE.x0) / 2); ix++) {
          const x = FINE.x0 + ix * 2 - a.x, z = FINE.z0 + iz * 2 - a.z, t = Math.max(0, Math.min(1, (x * dx + z * dz) / l2)), d = Math.sqrt((x - dx * t) ** 2 + (z - dz * t) ** 2), i = iz * FINE.nx + ix;
          if (d < R) this.fineTread[i] = Math.max(this.fineTread[i]!, 255 * Math.min(1, (R - d) / 1.6));
        }
      }
      const brick = e.kind === 'quay' && e.width > 4 || ((e.kind === 'processional' || e.kind === 'stair' || e.name === 'Precinct Wall Lane') && inside(PRECINCT, (a.x + b.x) / 2 + 0.01, (a.z + b.z) / 2));
      if (!brick && e.kind !== 'path' && e.kind !== 'gate' && e.kind !== 'processional') continue;
      const s = brick ? S.bakedbrick : S.dust;
      for (const [q, grid] of [[FINE, this.fineSurface], [COARSE, this.coarseSurface]] as const) {
        const R = Math.max(e.width / 2, q.step * 0.6), c = (v: number, o: number, n: number) => Math.max(0, Math.min(n - 1, (v - o) / q.step));
        for (let iz = Math.ceil(c(Math.min(a.z, b.z) - R, q.z0, q.nz)); iz <= c(Math.max(a.z, b.z) + R, q.z0, q.nz); iz++) for (let ix = Math.ceil(c(Math.min(a.x, b.x) - R, q.x0, q.nx)); ix <= c(Math.max(a.x, b.x) + R, q.x0, q.nx); ix++) {
          const x = q.x0 + ix * q.step, z = q.z0 + iz * q.step, t = projT(a, b, x, z);
          if (Math.hypot(lerp(a.x, b.x, t) - x, lerp(a.z, b.z, t) - z) <= R && grid[iz * q.nx + ix] !== S.mud) grid[iz * q.nx + ix] = s;
        }
      }
    }
  }

  private bridgeAt(x: number, z: number): number {
    let y = -Infinity;
    for (const i of this.brh.at(x, z)) {
      const b = this.bridges[i]!, L = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z), ux = (b.b.x - b.a.x) / L, uz = (b.b.z - b.a.z) / L;
      const t = (x - b.a.x) * ux + (z - b.a.z) * uz, o = Math.abs((x - b.a.x) * uz - (z - b.a.z) * ux);
      if (t >= 0 && t <= L && o <= b.width / 2) y = Math.max(y, lerp(b.a.y, b.b.y, t / L));
    }
    return y;
  }
  heightAt(x: number, z: number): number {
    for (const i of this.fh.at(x, z)) {
      const f = this.floors[i]!, dx = x - f.x, dz = z - f.z;
      if (Math.abs(dx * f.c - dz * f.s) <= f.hx && Math.abs(dx * f.s + dz * f.c) <= f.hz) return f.y;
    }
    const h = this.ground.height(x, z), l = this.brh.at(x, z);
    return l.length ? Math.max(h, this.bridgeAt(x, z)) : h;
  }
  topAt(x: number, z: number): number {
    const i = this.buildingAt(x, z);
    if (i < 0) return this.heightAt(x, z);
    const b = this.plan.buildings[i]!, l = toLocal(b, x, z);
    if (b.court && Math.abs(l.x - b.court.ox) < b.court.hx && Math.abs(l.z - b.court.oz) < b.court.hz) return b.baseY;
    if (b.loft && Math.abs(l.x - b.loft.ox) < b.loft.hx && Math.abs(l.z - b.loft.oz) < b.loft.hz) return b.baseY + b.height + b.loft.height;
    return b.baseY + b.height;
  }
  surfaceAt(x: number, z: number): Surface {
    if (this.brh.at(x, z).length && this.bridgeAt(x, z) > -Infinity) return 'wood';
    if (this.waterAt(x, z)) return 'water';
    let ix = Math.round((x - FINE.x0) / 2), iz = Math.round((z - FINE.z0) / 2);
    if (ix >= 0 && iz >= 0 && ix < FINE.nx && iz < FINE.nz) return SURFACES[this.fineSurface[iz * FINE.nx + ix]!]!;
    ix = Math.max(0, Math.min(COARSE.nx - 1, Math.round((x - COARSE.x0) / 4))); iz = Math.max(0, Math.min(COARSE.nz - 1, Math.round((z - COARSE.z0) / 4)));
    return SURFACES[this.coarseSurface[iz * COARSE.nx + ix]!]!;
  }
  districtAt(x: number, z: number): DistrictId | null {
    if (Math.abs(x) > this.plan.extent || Math.abs(z) > this.plan.extent) return null;
    // Remember 16 m squares that lie wholly in one district.
    const k = (Math.floor(x / 16) + 512) * 1024 + Math.floor(z / 16) + 512, c = this.dh.get(k);
    if (c) return c;
    const find = (x: number, z: number) => this.plan.districts.find((d) => inside(d.outline, x, z))?.id ?? null;
    if (c === undefined) {
      const x0 = Math.floor(x / 16) * 16, z0 = Math.floor(z / 16) * 16, a = find(x0, z0);
      let same = true;
      for (let i = 0; i <= 4 && same; i++) for (let j = 0; j <= 4 && same; j++) if (find(x0 + i * 4, z0 + j * 4) !== a) same = false;
      this.dh.set(k, same ? a : null);
      if (same) return a;
    }
    return find(x, z);
  }
  buildingAt(x: number, z: number): number {
    for (const i of this.bh.at(x, z)) {
      const b = this.plan.buildings[i]!, dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot);
      if (Math.abs(dx * c - dz * s) <= b.hx && Math.abs(dx * s + dz * c) <= b.hz) return i;
    }
    return -1;
  }
  buildingsNear(x: number, z: number, radius: number): Building[] {
    const out: Building[] = [];
    this.bhWide.query(x - radius, z - radius, x + radius, z + radius, (i) => { const b = this.plan.buildings[i]!; if (Math.hypot(b.x - x, b.z - z) <= radius) out.push(b); });
    return out;
  }
  waterAt(x: number, z: number): WaterBody | null {
    if (this.ground.waterDist(x, z) > 4 || this.ground.height(x, z) > WATER_LEVEL - DRY) return null;
    let best: WaterBody | null = null;
    for (const i of this.wh.at(x, z)) { const w = this.plan.water[i]!; if ((!best || w.depth > best.depth) && inside(w.outline, x, z)) best = w; }
    if (best) return best;
    // Just outside the outline, where the bank dips under all the same.
    let bd = 6;
    this.wh.query(x - 4, z - 4, x + 4, z + 4, (i) => { const w = this.plan.water[i]!, d = lineDist(w.outline, x, z, true); if (d < bd) { bd = d; best = w; } });
    return best;
  }
  depthAt(x: number, z: number): number { return this.waterAt(x, z) ? WATER_LEVEL - this.ground.height(x, z) : 0; }
  walkable(x: number, z: number): boolean {
    if (Math.abs(x) > this.plan.extent || Math.abs(z) > this.plan.extent || this.buildingAt(x, z) >= 0) return false;
    if (this.brh.at(x, z).length && this.bridgeAt(x, z) > -Infinity) return true;
    if (this.waterAt(x, z)) return false;
    if (this.ground.wallDist(x, z) > 2) return true;
    const { gates, breaches } = this.plan.wall; // on the wall itself, but where it is open
    return gates.some((g) => Math.hypot(g.x - x, g.z - z) < g.width / 2 + 0.3) || breaches.some((g) => Math.hypot(g.x - x, g.z - z) < g.width / 2);
  }

  // ── ways ──
  private nearestEdge(x: number, z: number): { e: number; t: number; x: number; z: number; d: number } | null {
    const { nodes, edges } = this.plan;
    let best: { e: number; t: number; x: number; z: number; d: number } | null = null;
    for (let R = 12; R < 4000; R *= 2.5) {
      this.eh.query(x - R, z - R, x + R, z + R, (i) => {
        const e = edges[i]!, a = nodes[e.a]!, b = nodes[e.b]!, t = projT(a, b, x, z), px = lerp(a.x, b.x, t), pz = lerp(a.z, b.z, t), d = Math.hypot(px - x, pz - z);
        if (!best || d < best.d) best = { e: i, t, x: px, z: pz, d };
      });
      if (best && (best as { d: number }).d <= R) break;
    }
    return best;
  }
  private g = new Float32Array(0); private from = new Int32Array(0); private stamp = new Int32Array(0); private run = 0;
  private heapN: number[] = []; private heapF: number[] = [];

  findPath(from: Vec2, to: Vec2): NavPath | null {
    const A = this.nearestEdge(from.x, from.z), B = this.nearestEdge(to.x, to.z);
    if (!A || !B) return null;
    const { nodes, edges } = this.plan, n = nodes.length;
    const mid: Vec2[] = [{ x: A.x, z: A.z }];
    if (A.e !== B.e) {
      if (this.g.length !== n) { this.g = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Int32Array(n); }
      const { g, from: came, stamp } = this, run = ++this.run, hn = this.heapN, hf = this.heapF;
      hn.length = hf.length = 0;
      const push = (i: number, f: number) => {
        let k = hn.length; hn.push(i); hf.push(f);
        while (k > 0) { const p = (k - 1) >> 1; if (hf[p]! <= f) break; hn[k] = hn[p]!; hf[k] = hf[p]!; k = p; }
        hn[k] = i; hf[k] = f;
      };
      const pop = () => {
        const top = hn[0]!, i = hn.pop()!, f = hf.pop()!, L = hn.length;
        if (L) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= L) break; if (c + 1 < L && hf[c + 1]! < hf[c]!) c++; if (hf[c]! >= f) break; hn[k] = hn[c]!; hf[k] = hf[c]!; k = c; } hn[k] = i; hf[k] = f; }
        return top;
      };
      const h = (i: number) => Math.hypot(nodes[i]!.x - B.x, nodes[i]!.z - B.z);
      const relax = (i: number, cost: number, p: number) => { if (stamp[i] !== run || cost < g[i]! - 1e-4) { stamp[i] = run; g[i] = cost; came[i] = p; push(i, cost + h(i)); } };
      const ea = edges[A.e]!, eb = edges[B.e]!, La = dist(nodes[ea.a]!, nodes[ea.b]!) * costOf(ea.kind), Lb = dist(nodes[eb.a]!, nodes[eb.b]!) * costOf(eb.kind);
      relax(ea.a, La * A.t, -1); relax(ea.b, La * (1 - A.t), -1);
      let best = Infinity, end = -1;
      while (hn.length) {
        const f = hf[0]!; if (f >= best) break;
        const i = pop(), gi = g[i]!;
        if (f > gi + h(i) + 1e-2) continue; // an older, worse entry
        const tail = i === eb.a ? Lb * B.t : i === eb.b ? Lb * (1 - B.t) : -1;
        if (tail >= 0 && gi + tail < best) { best = gi + tail; end = i; }
        for (let k = this.adjStart[i]!; k < this.adjStart[i + 1]!; k++) relax(this.adjTo[k]!, gi + this.adjCost[k]!, i);
      }
      if (end < 0) return null;
      const back: Vec2[] = [];
      for (let i = end; i >= 0; i = came[i]!) back.push(nodes[i]!);
      for (let i = back.length - 1; i >= 0; i--) mid.push(back[i]!);
    }
    mid.push({ x: B.x, z: B.z }, to);
    const points: Vec3[] = [{ x: from.x, y: this.heightAt(from.x, from.z), z: from.z }];
    let length = 0;
    for (const q of mid) {
      const p = points[points.length - 1]!, d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < 0.05 && q !== to) continue;
      length += d; points.push({ x: q.x, y: this.heightAt(q.x, q.z), z: q.z });
    }
    return { points, length };
  }
  nearestNode(x: number, z: number): StreetNode {
    const e = this.nearestEdge(x, z)!, g = this.plan.edges[e.e]!;
    return this.plan.nodes[e.t < 0.5 ? g.a : g.b]!;
  }
  randomStreetPoint(rand: () => number, district?: DistrictId): Vec3 {
    const g = this.byDistrict.get(district ?? '') ?? this.byDistrict.get('')!, { nodes, edges } = this.plan;
    let out = { x: 0, z: 0 };
    for (let k = 0; k < 12; k++) {
      const v = rand() * g.total;
      let lo = 0, hi = g.cum.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (g.cum[m]! < v) lo = m + 1; else hi = m; }
      const e = edges[g.ids[lo]!]!, a = nodes[e.a]!, b = nodes[e.b]!, L = dist(a, b) || 1, t = rand(), o = (rand() - 0.5) * Math.max(0, e.width - 1);
      out = { x: lerp(a.x, b.x, t) - ((b.z - a.z) / L) * o, z: lerp(a.z, b.z, t) + ((b.x - a.x) / L) * o };
      if (this.walkable(out.x, out.z) && (!district || this.districtAt(out.x, out.z) === district)) break;
    }
    return { x: out.x, y: this.heightAt(out.x, out.z), z: out.z };
  }
  anchors(kind?: Anchor['kind'], district?: DistrictId): Anchor[] {
    const all = this.plan.anchors;
    if (!kind && !district) return all;
    // Other modules push onto the plan's list: take in what is new, or start again if some are gone.
    if (all.length !== this.indexed || all[all.length - 1] !== this.lastIndexed) {
      if (all.length < this.indexed || all[this.indexed - 1] !== this.lastIndexed) { this.indexed = 0; this.anchorIndex.clear(); }
      const late = this.indexed > 0;
      for (let i = this.indexed; i < all.length; i++) this.index(all[i]!, late);
      this.indexed = all.length; this.lastIndexed = all[all.length - 1];
    }
    const key = district ? `${kind ?? ''}|${district}` : kind!;
    let l = this.anchorIndex.get(key); if (!l) this.anchorIndex.set(key, (l = []));
    return l;
  }
  /** `late`: its owner may have put it in the lists already. */
  private index(a: Anchor, late: boolean) {
    for (const k of [a.kind, a.kind + '|' + a.district, '|' + a.district]) { const l = this.anchorIndex.get(k); if (!l) this.anchorIndex.set(k, [a]); else if (!late || !l.includes(a)) l.push(a); }
  }
  addAnchor(a: Anchor) { this.plan.anchors.push(a); this.forgetPlace(a); }
  removeAnchor(a: Anchor | string) {
    const all = this.plan.anchors, i = typeof a === 'string' ? all.findIndex((q) => q.id === a) : all.indexOf(a);
    if (i < 0) return;
    this.forgetPlace(all[i]!); all.splice(i, 1); this.reindex();
  }
  moveAnchor(a: Anchor, to: Partial<Pick<Anchor, 'x' | 'y' | 'z' | 'rot' | 'district' | 'building'>>) {
    const moved = to.district !== undefined && to.district !== a.district;
    Object.assign(a, to); this.forgetPlace(a);
    if (moved) this.reindex();
  }
  private reindex() { this.indexed = 0; this.lastIndexed = undefined; this.anchorIndex.clear(); }
  private forgetPlace(a: Anchor) { if (a.place) this.places.delete(a.place); }
  private places = new Map<string, ReturnType<CityApi['place']>>();
  place(id: string): ReturnType<CityApi['place']> {
    const key = id.startsWith('place.') ? id : 'place.' + id;
    if (this.places.has(key)) return this.places.get(key)!;
    const { buildings, anchors } = this.plan;
    const b = buildings.find((q) => q.place === key), a = anchors.find((q) => q.place === key && q.kind !== 'bed');
    let out: ReturnType<CityApi['place']> = null;
    if (a && !b) {
      const i = this.buildingAt(a.x, a.z);
      const near = i >= 0 ? buildings[i]! : buildings.reduce((m, q) => (Math.hypot(q.x - a.x, q.z - a.z) < Math.hypot(m.x - a.x, m.z - a.z) ? q : m));
      out = { building: near, door: i >= 0 ? near.doors[0] ?? null : null, anchor: { x: a.x, y: a.y, z: a.z } };
    } else if (b) {
      const d = b.doors[0] ?? null, q = d ? { x: d.x + Math.cos(d.facing) * 0.8, z: d.z - Math.sin(d.facing) * 0.8 } : b;
      out = { building: b, door: d, anchor: { x: q.x, y: this.heightAt(q.x, q.z), z: q.z } };
    }
    this.places.set(key, out);
    return out;
  }
  neighbours(id: number): number[] {
    const b = this.plan.buildings[id]!, R = Math.hypot(b.hx, b.hz) + 1, out = new Set<number>(), wide = { ...b, hx: b.hx + 0.2, hz: b.hz + 0.2 };
    this.bh.query(b.x - R, b.z - R, b.x + R, b.z + R, (i) => { if (i !== id && rectOverlap(wide, this.plan.buildings[i]!) > 0) out.add(i); });
    const d = (i: number) => dist(this.plan.buildings[i]!, b);
    return [...out].sort((p, q) => d(p) - d(q));
  }
  landmark(id: string) { return this.plan.landmarks.find((l) => l.id === id) ?? null; }
}
/** People keep to streets: field paths and the wall's crest are walked when they are truly shorter. Never below 1, so the straight line stays a lower bound. */
function costOf(kind: CityPlan['edges'][number]['kind']): number { return kind === 'path' ? 1.25 : kind === 'stair' ? 1.3 : 1; }

/** The wall between its openings: gate towers, cut breaches and the harbours' and canal's mouths are left out. */
function wallRuns(plan: CityPlan): WallRun[] {
  const { line, gates, breaches } = plan.wall, out: WallRun[] = [];
  const holes = [...gates.map((g) => ({ x: g.x, z: g.z, r: g.width / 2 + (g.id === 'great_gate' ? 9 : g.id.endsWith('water_gate') ? 6 : g.id === 'south_bridge' ? 7.5 : 1) })), ...breaches.map((b) => ({ x: b.x, z: b.z, r: b.width / 2 + 1 }))];
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length]!, L = dist(a, b), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, n = Math.ceil(L);
    const open = (t: number) => holes.some((h) => Math.hypot(a.x + ux * t - h.x, a.z + uz * t - h.z) < h.r);
    for (let k = 0, from = -1; k <= n; k++) {
      const t = Math.min(L, (k / n) * L), shut = !open(t);
      if (shut && from < 0) from = t;
      if (from >= 0 && (!shut || k === n)) {
        const to = shut ? t : t - L / n;
        if (to - from > 1) out.push({ a: { x: a.x + ux * from, z: a.z + uz * from }, b: { x: a.x + ux * to, z: a.z + uz * to }, thickness: WALL_THICK, height: 5, out: { x: uz, z: -ux } });
        from = -1;
      }
    }
  });
  return out;
}
/** Where the banks are built quays rather than mud. */
function quayLines(): QuayInfo[] {
  const n = NORTH_HARBOUR, w = WEST_HARBOUR;
  return [
    { id: 'karum', name: 'The Quay of Ur', line: KARUM_QUAY, top: 1.2, water: 'moat', landLeft: true },
    { id: 'north_harbour_west', name: 'Harbour Quay', line: [n[5]!, n[4]!, { x: 181, z: -244 }], top: 1.3, water: 'north_harbour', landLeft: false },
    { id: 'north_harbour_east', name: 'Harbour Quay', line: [{ x: 202, z: -251.8 }, n[3]!], top: 1.3, water: 'north_harbour', landLeft: false },
    { id: 'west_harbour', name: 'West Harbour Quay', line: [w[0]!, w[1]!, w[2]!], top: 1.3, water: 'west_harbour', landLeft: true },
  ];
}
export function createCityApi(plan: CityPlan): City { return new City(plan); }
