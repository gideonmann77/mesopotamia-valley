/**
 * Rooms cut out of a solid block (pure). The block is a rectangle from `bottom` to `top`;
 * each void takes a rectangle of it from `lo` up to `hi` (or the sky). A grid through all
 * the edges decides what every wall, floor, roof and collider is, so what is seen and what
 * is solid cannot disagree. Voids do not overlap.
 */
export interface Void { x0: number; x1: number; z0: number; z1: number; lo: number; /** Infinity: open to the sky. */ hi: number; /** A recess too shallow to matter: seen, but solid to walk into. */ niche?: boolean }
export interface Block { x0: number; x1: number; z0: number; z1: number; bottom: number; top: number; /** Thickness of the roof slab as a collider. */ slab: number }

/** Sides: 0 low z, 1 high x, 2 high z, 3 low x. Along sides 0 and 2 the run is measured in x, else in z. */
export type Side = 0 | 1 | 2 | 3;
export interface Run { side: Side; a: number; b: number; y0: number; y1: number }
export interface Inner<V extends Void> { /** Which way the face looks. */ side: Side; at: number; a: number; b: number; y0: number; y1: number; of: V }
export interface Flat { x0: number; x1: number; z0: number; z1: number }
export interface Solid extends Flat { y0: number; y1: number; part: 'wall' | 'roof' }
export interface Carved<V extends Void> { outer: Run[]; inner: Inner<V>[]; roof: Flat[]; solids: Solid[] }

const EPS = 1e-3;

export function carve<V extends Void>(k: Block, voids: readonly V[]): Carved<V> {
  const lines = (a: number, b: number, v: number[]) => { const o = [a, b, ...v.filter((q) => q > a + EPS && q < b - EPS)].sort((p, q) => p - q); return o.filter((q, i) => !i || q - o[i - 1]! > EPS); };
  const xs = lines(k.x0, k.x1, voids.flatMap((v) => [v.x0, v.x1])), zs = lines(k.z0, k.z1, voids.flatMap((v) => [v.z0, v.z1]));
  const nx = xs.length - 1, nz = zs.length - 1, cell = new Int16Array(nx * nz).fill(-1);
  voids.forEach((v, i) => {
    for (let z = 0; z < nz; z++) { const mz = (zs[z]! + zs[z + 1]!) / 2; if (mz < v.z0 || mz > v.z1) continue; for (let x = 0; x < nx; x++) { const mx = (xs[x]! + xs[x + 1]!) / 2; if (mx > v.x0 && mx < v.x1) cell[z * nx + x] = i; } }
  });
  const at = (x: number, z: number) => (x < 0 || z < 0 || x >= nx || z >= nz ? -2 : cell[z * nx + x]!);
  const outer: Run[] = [], inner: Inner<V>[] = [];

  // Upright faces, merged along each line.
  const scan = (vert: boolean) => {
    const n = vert ? nx : nz, m = vert ? nz : nx, L = vert ? xs : zs, M = vert ? zs : xs;
    for (let i = 0; i <= n; i++) {
      const open = new Map<string, { b: number; put: (b: number) => void }>();
      for (let j = 0; j <= m; j++) {
        const now = new Map<string, () => (b: number) => void>();
        if (j < m) {
          const p = vert ? at(i - 1, j) : at(j, i - 1), q = vert ? at(i, j) : at(j, i), a = M[j]!, line = L[i]!;
          const see = (me: number, it: number, side: Side) => {
            // Faces of `it` as seen from `me`.
            if (me === -1 || it === -2 || me === it) return;
            const mv = me >= 0 ? voids[me]! : null, tv = it >= 0 ? voids[it]! : null;
            const lo = mv ? mv.lo : k.bottom, hi = Math.min(mv ? mv.hi : k.top, k.top);
            const spans: [number, number][] = tv ? [[lo, Math.min(hi, tv.lo)], [Math.max(lo, tv.hi), hi]] : [[lo, hi]];
            for (const [y0, y1] of spans) if (y1 - y0 > EPS) {
              if (mv) now.set(`i${me},${side},${y0},${y1}`, () => (b) => inner.push({ side, at: line, a, b, y0, y1, of: mv }));
              else now.set(`o${side},${y0},${y1}`, () => (b) => outer.push({ side, a, b, y0, y1 }));
            }
          };
          see(p, q, vert ? 3 : 0); see(q, p, vert ? 1 : 2);
        }
        for (const [key, r] of open) if (!now.has(key)) { r.put(M[j]!); open.delete(key); }
        for (const [key, f] of now) if (!open.has(key)) open.set(key, { b: 0, put: f() });
      }
    }
  };
  scan(true); scan(false);

  // Flat things and solids, as few rectangles as a greedy sweep finds.
  const rects = (key: (v: number) => number): (Flat & { key: number })[] => {
    const done = new Uint8Array(nx * nz), out: (Flat & { key: number })[] = [];
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      if (done[z * nx + x]) continue;
      const c = key(cell[z * nx + x]!);
      if (Number.isNaN(c)) continue;
      const same = (i: number, j: number) => !done[j * nx + i] && key(cell[j * nx + i]!) === c;
      let x1 = x + 1; while (x1 < nx && same(x1, z)) x1++;
      let z1 = z + 1;
      for (; z1 < nz; z1++) { let all = true; for (let i = x; i < x1 && all; i++) all = same(i, z1); if (!all) break; }
      for (let j = z; j < z1; j++) for (let i = x; i < x1; i++) done[j * nx + i] = 1;
      out.push({ x0: xs[x]!, x1: xs[x1]!, z0: zs[z]!, z1: zs[z1]!, key: c });
    }
    return out;
  };
  const sky = (v: number) => v >= 0 && voids[v]!.hi >= k.top - EPS, full = (v: number) => v < 0 || !!voids[v]!.niche;
  const roof = rects((v) => (sky(v) && !full(v) ? NaN : 1)), under = k.top - k.slab;
  const solids: Solid[] = roof.map(({ x0, x1, z0, z1 }) => ({ x0, x1, z0, z1, y0: under, y1: k.top, part: 'roof' as const }));
  // Walls, then thresholds and lintels.
  for (const r of rects((v) => (full(v) ? 1 : NaN))) solids.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: k.bottom, y1: under, part: 'wall' });
  for (const r of rects((v) => (!full(v) && voids[v]!.lo > EPS ? voids[v]!.lo : NaN))) solids.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: k.bottom, y1: r.key, part: 'wall' });
  for (const r of rects((v) => (!full(v) && !sky(v) && voids[v]!.hi < under - EPS ? voids[v]!.hi : NaN))) solids.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: r.key, y1: under, part: 'wall' });
  return { outer, inner, roof: roof.map(({ x0, x1, z0, z1 }) => ({ x0, x1, z0, z1 })), solids };
}

export function overlap(a: Flat, b: Flat, pad = 0): boolean { return a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.z0 < b.z1 + pad && b.z0 < a.z1 + pad; }
