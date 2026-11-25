// Seeded randomness (docs/engine/README.md §4): xoshiro128** with 32-bit integer arithmetic,
// and named sub-streams keyed by "{seed}|{key}". Never Math.random.

import { sha256Bytes, utf8Encode } from "./hash.ts";

const rotl = (x: number, k: number) => ((x << k) | (x >>> (32 - k))) >>> 0;
const TWO_32 = 0x100000000;

export class Rng {
  private s: Uint32Array;

  constructor(words: readonly number[]) {
    if (words.length !== 4) throw new Error("xoshiro128** needs four 32-bit state words");
    this.s = Uint32Array.from(words.map((w) => w >>> 0));
    if (this.s.every((w) => w === 0)) throw new Error("xoshiro128** state must not be all zero");
  }

  /** Next raw 32-bit unsigned output. */
  u32(): number {
    const s = this.s;
    const result = Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9) >>> 0;
    const t = (s[1] << 9) >>> 0;
    s[2] ^= s[0];
    s[3] ^= s[1];
    s[1] ^= s[2];
    s[0] ^= s[3];
    s[2] ^= t;
    s[3] = rotl(s[3], 11);
    return result;
  }

  /** Uniform integer in [0, n) for 1 <= n <= 2^32, unbiased by rejection. */
  below(n: number): number {
    if (!Number.isSafeInteger(n) || n < 1 || n > TWO_32) throw new Error(`below(${n}): n out of range`);
    const limit = TWO_32 - (TWO_32 % n);
    for (;;) {
      const v = this.u32();
      if (v < limit) return v % n;
    }
  }

  /** True with probability bp / 10000. */
  chance(bp: number): boolean {
    return this.below(10000) < bp;
  }

  /** Pick one value by integer weights with a single below(sum) draw. */
  weighted<T>(pairs: readonly (readonly [T, number])[]): T {
    let sum = 0;
    for (const [, w] of pairs) sum += w;
    if (sum <= 0) throw new Error("weighted: weights must sum to more than zero");
    let v = this.below(sum);
    for (const [value, w] of pairs) {
      if (v < w) return value;
      v -= w;
    }
    throw new Error("unreachable");
  }
}

function firstWords(text: string): number[] {
  const h = sha256Bytes(utf8Encode(text));
  const w: number[] = [];
  for (let i = 0; i < 4; i++) w.push(((h[i * 4] << 24) | (h[i * 4 + 1] << 16) | (h[i * 4 + 2] << 8) | h[i * 4 + 3]) >>> 0);
  return w;
}

/** The four state words of stream `key` for `seed` (§4). */
export function streamWords(seed: number, key: string): number[] {
  const w = firstWords(`${seed}|${key}`);
  if (w.every((x) => x === 0)) return firstWords(`${seed}|${key}|z`);
  return w;
}

/** A fresh generator for the named sub-stream. Streams are created on demand and never shared. */
export function stream(seed: number, key: string): Rng {
  return new Rng(streamWords(seed, key));
}
