/** Seeded randomness. Gameplay never calls Math.random (docs/v2/architecture.md). */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit hash of integers and strings, for per-object seeds. */
export function hash32(...parts: (number | string)[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) {
    const s = typeof p === 'number' ? String(p) : p;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= 0x7c;
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export interface Rng {
  (): number;
  range(a: number, b: number): number;
  int(a: number, b: number): number;      // inclusive
  pick<T>(arr: readonly T[]): T;
  chance(p: number): boolean;
  /** A normally distributed value (Box–Muller). */
  gauss(mean?: number, sd?: number): number;
}

export function rng(seed: number): Rng {
  const r = mulberry32(seed) as Rng;
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)]!;
  r.chance = (p) => r() < p;
  r.gauss = (mean = 0, sd = 1) => {
    const u = Math.max(r(), 1e-12), v = r();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return r;
}

/** 2D value noise in [0,1], smooth, tileable by nothing: for terrain and wear. */
export function valueNoise2(seed: number): (x: number, y: number) => number {
  const h = (ix: number, iy: number) => hash32(seed, ix, iy) / 4294967296;
  const s = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = s(x - ix), fy = s(y - iy);
    const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

/** Fractal noise in [0,1]. */
export function fbm2(seed: number, octaves = 4): (x: number, y: number) => number {
  const n = valueNoise2(seed);
  return (x, y) => {
    let amp = 0.5, f = 1, sum = 0, norm = 0;
    for (let i = 0; i < octaves; i++) { sum += amp * n(x * f, y * f); norm += amp; amp *= 0.5; f *= 2.03; }
    return sum / norm;
  };
}
