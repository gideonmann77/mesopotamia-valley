// Visual variation only (docs/client/README.md §2.4): FNV-1a 32-bit hashing and the
// mulberry32 generator, integer maths with Math.imul so every browser agrees. Unrelated to the
// engine's generator; never seeded from the game seed or id (§1 Randomness). Pure.

export type Rand = () => number;

/** 32-bit FNV-1a of a string's UTF-16 code units (ids are ASCII). */
export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small fast generator returning floats in [0, 1). */
export function mulberry32(seed: number): Rand {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The generator of §2.4: hash of "{districtId}:{x}:{y}:{kind}". `bump` takes the next variant in sequence. */
export function variantRng(districtId: string, x: number, y: number, kind: string, bump = 0): Rand {
  const seed = fnv1a(`${districtId}:${x}:${y}:${kind}`);
  return mulberry32(bump === 0 ? seed : (seed + Math.imul(bump, 0x9e3779b1)) >>> 0);
}

/** A generator keyed by any string (people by id, emitters, passers). */
export const rngFor = (key: string): Rand => mulberry32(fnv1a(key));

/** Integer in [lo, hi] inclusive. */
export const irange = (r: Rand, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
/** Float in [lo, hi). */
export const frange = (r: Rand, lo: number, hi: number) => lo + r() * (hi - lo);
/** One element of a non-empty array. */
export const pick = <T>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
