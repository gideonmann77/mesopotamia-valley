import type { CityApi, Vec2 } from '../core/api';

/**
 * Where boats can go: a grid over the harbours, canals, moat and the river beside the city,
 * made once from the depth of the water, and ways through it that keep to the middle.
 */
export const CELL = 2;
/** Water deeper than this carries a loaded boat, metres. */
const DRAUGHT = 0.35;

export class WaterWays {
  readonly x0: number; readonly z0: number; readonly nx: number; readonly nz: number;
  /** Cells to the nearest bank, 0 on land; and which connected water a cell belongs to. */
  readonly room: Uint8Array;
  readonly part: Int16Array;
  /** Cells in each connected water, by part. */
  readonly sizes: number[] = [0];

  constructor(city: CityApi) {
    const line = city.plan.wall.line, lx = line.map((p) => p.x), lz = line.map((p) => p.z);
    const box = { x0: Math.min(...lx) - 330, x1: Math.max(...lx) + 110, z0: Math.min(...lz) - 110, z1: Math.max(...lz) + 130 };
    const bodies = city.plan.water.filter((w) => w.kind === 'canal' || w.kind === 'harbour' || w.kind === 'river');
    this.x0 = box.x0; this.z0 = box.z0;
    const nx = (this.nx = Math.ceil((box.x1 - box.x0) / CELL)), nz = (this.nz = Math.ceil((box.z1 - box.z0) / CELL));
    const room = (this.room = new Uint8Array(nx * nz)), part = (this.part = new Int16Array(nx * nz));
    for (const w of bodies) {
      const o = w.outline;
      let lo = Infinity, hi = -Infinity;
      for (const p of o) { lo = Math.min(lo, p.z); hi = Math.max(hi, p.z); }
      for (let iz = Math.max(0, Math.ceil((lo - box.z0) / CELL)); iz <= Math.min(nz - 1, (hi - box.z0) / CELL); iz++) {
        const z = box.z0 + iz * CELL, xs: number[] = [];
        for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const a = o[j]!, b = o[i]!; if (a.z > z !== b.z > z) xs.push(((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x); }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let ix = Math.max(0, Math.ceil((xs[k]! - box.x0) / CELL)); ix <= Math.min(nx - 1, (xs[k + 1]! - box.x0) / CELL); ix++) {
          const c = iz * nx + ix;
          if (!room[c] && bedAt(city, box.x0 + ix * CELL, z) < w.level - DRAUGHT) room[c] = 255;
        }
      }
    }
    // Distance to the bank, two passes.
    const at = (x: number, z: number) => (x < 0 || z < 0 || x >= nx || z >= nz ? 0 : room[z * nx + x]!);
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) if (room[z * nx + x]) room[z * nx + x] = 1 + Math.min(200, at(x - 1, z), at(x, z - 1), at(x - 1, z - 1), at(x + 1, z - 1));
    for (let z = nz - 1; z >= 0; z--) for (let x = nx - 1; x >= 0; x--) { const c = z * nx + x; if (room[c]) room[c] = Math.min(room[c]!, 1 + Math.min(at(x + 1, z), at(x, z + 1), at(x + 1, z + 1), at(x - 1, z + 1))); }
    // Connected waters.
    const stack: number[] = [];
    for (let c = 0; c < room.length; c++) {
      if (!room[c] || part[c]) continue;
      const id = this.sizes.length; let n = 0;
      stack.push(c); part[c] = id;
      while (stack.length) {
        const q = stack.pop()!, x = q % nx, z = (q - x) / nx; n++;
        for (const [dx, dz] of STEP4) { const X = x + dx, Z = z + dz, d = Z * nx + X; if (X >= 0 && Z >= 0 && X < nx && Z < nz && room[d] && !part[d]) { part[d] = id; stack.push(d); } }
      }
      this.sizes.push(n);
    }
  }

  private cell(x: number, z: number) {
    const ix = Math.round((x - this.x0) / CELL), iz = Math.round((z - this.z0) / CELL);
    return ix < 0 || iz < 0 || ix >= this.nx || iz >= this.nz ? -1 : iz * this.nx + ix;
  }
  private spot(c: number): Vec2 { const x = c % this.nx; return { x: this.x0 + x * CELL, z: this.z0 + ((c - x) / this.nx) * CELL }; }
  wet(x: number, z: number) { const c = this.cell(x, z); return c >= 0 && this.room[c]! > 0; }
  /** Metres of water to the bank, roughly. */
  clear(x: number, z: number) { const c = this.cell(x, z); return c < 0 ? 0 : Math.max(0, this.room[c]! - 0.5) * CELL; }
  partAt(x: number, z: number) { const c = this.cell(x, z); return c < 0 ? 0 : this.part[c]!; }

  /** The nearest water with this much room, within `reach` metres; in `part` if given. */
  near(x: number, z: number, room = 1, reach = 40, part = 0): Vec2 | null {
    const cx = Math.round((x - this.x0) / CELL), cz = Math.round((z - this.z0) / CELL), R = Math.ceil(reach / CELL);
    let best = -1, bd = Infinity;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const X = cx + dx, Z = cz + dz, d = dx * dx + dz * dz;
      if (d >= bd || d > R * R || X < 0 || Z < 0 || X >= this.nx || Z >= this.nz) continue;
      const c = Z * this.nx + X;
      if (this.room[c]! >= room && (!part || this.part[c] === part)) { best = c; bd = d; }
    }
    return best < 0 ? null : this.spot(best);
  }

  /** The way by water, keeping off the banks, as a smooth line of points; null if there is none. */
  route(from: Vec2, to: Vec2): Vec2[] | null {
    const a = this.near(from.x, from.z), b = this.near(to.x, to.z, 1, 40, a ? this.partAt(a.x, a.z) : 0);
    if (!a || !b) return null;
    const { nx, nz, room } = this, s = this.cell(a.x, a.z), t = this.cell(b.x, b.z), n = nx * nz;
    const g = new Float32Array(n).fill(Infinity), came = new Int32Array(n).fill(-1), tx = t % nx, tz = (t - tx) / nx;
    const hn: number[] = [], hf: number[] = [];
    const push = (i: number, f: number) => { let k = hn.length; hn.push(i); hf.push(f); while (k > 0) { const p = (k - 1) >> 1; if (hf[p]! <= f) break; hn[k] = hn[p]!; hf[k] = hf[p]!; k = p; } hn[k] = i; hf[k] = f; };
    const pop = () => {
      const top = hn[0]!, i = hn.pop()!, f = hf.pop()!, L = hn.length;
      if (L) { let k = 0; for (;;) { let c = 2 * k + 1; if (c >= L) break; if (c + 1 < L && hf[c + 1]! < hf[c]!) c++; if (hf[c]! >= f) break; hn[k] = hn[c]!; hf[k] = hf[c]!; k = c; } hn[k] = i; hf[k] = f; }
      return top;
    };
    const far = (x: number, z: number) => Math.hypot(x - tx, z - tz);
    g[s] = 0; push(s, 0);
    while (hn.length) {
      const f = hf[0]!, c = pop();
      if (c === t) break;
      const x = c % nx, z = (c - x) / nx;
      if (f > g[c]! + far(x, z) + 1e-2) continue;
      for (const [dx, dz] of STEP8) {
        const X = x + dx, Z = z + dz;
        if (X < 0 || Z < 0 || X >= nx || Z >= nz) continue;
        const d = Z * nx + X, r = room[d]!;
        if (!r || (dx && dz && (!room[z * nx + X] || !room[Z * nx + x]))) continue;
        const v = g[c]! + (dx && dz ? 1.414 : 1) * (1 + 5 / (r * r));
        if (v < g[d]! - 1e-4) { g[d] = v; came[d] = c; push(d, v + far(X, Z)); }
      }
    }
    if (came[t]! < 0 && t !== s) return null;
    const raw: Vec2[] = [];
    for (let c = t; c >= 0; c = came[c]!) raw.push(this.spot(c));
    raw.reverse();
    return this.smooth(raw);
  }

  /** Round off the steps of the grid without touching the bank. */
  private smooth(p: Vec2[]): Vec2[] {
    const q = p.map((v) => ({ ...v }));
    for (let pass = 0; pass < 14; pass++) for (let i = 1; i < q.length - 1; i++) {
      const x = (q[i - 1]!.x + q[i]!.x * 2 + q[i + 1]!.x) / 4, z = (q[i - 1]!.z + q[i]!.z * 2 + q[i + 1]!.z) / 4;
      if (this.clear(x, z) >= Math.min(CELL * 1.4, this.clear(q[i]!.x, q[i]!.z))) { q[i]!.x = x; q[i]!.z = z; }
    }
    return q.filter((_, i) => i % 2 === 0 || i === q.length - 1);
  }
}
const STEP4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const STEP8 = [...STEP4, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** The bottom under the water: under a bridge, that beside it (heightAt answers with the deck). */
export function bedAt(city: CityApi, x: number, z: number): number {
  for (const b of city.bridges ?? []) {
    const L = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z) || 1, ux = (b.b.x - b.a.x) / L, uz = (b.b.z - b.a.z) / L;
    const t = (x - b.a.x) * ux + (z - b.a.z) * uz, o = -(x - b.a.x) * uz + (z - b.a.z) * ux, half = b.width / 2 + 0.3;
    if (t < 0 || t > L || Math.abs(o) > half) continue;
    const at = (s: number) => city.heightAt(b.a.x + ux * t - uz * s, b.a.z + uz * t + ux * s);
    return Math.max(at(half + 0.4), at(-half - 0.4));
  }
  return city.heightAt(x, z);
}
