import { describe, expect, it } from "vitest";
import { Rng, stream, streamWords } from "../../../src/back-to-ur/engine/rng.ts";

describe("engine/rng: xoshiro128** (§4)", () => {
  it("reproduces the published reference vector from state {1, 2, 3, 4}", () => {
    const r = new Rng([1, 2, 3, 4]);
    const out = Array.from({ length: 8 }, () => r.u32());
    expect(out).toEqual([11520, 0, 5927040, 70819200, 2031721883, 1637235492, 1287239034, 3734860849]);
  });

  it("derives named streams from SHA-256 of \"{seed}|{key}\" (reference outputs)", () => {
    const take = (seed: number, key: string) => {
      const r = stream(seed, key);
      return Array.from({ length: 4 }, () => r.u32());
    };
    expect(take(0, "heaven")).toEqual([315564307, 2548463298, 410358443, 2401284309]);
    expect(take(0, "weather/0")).toEqual([442804864, 3045733559, 1492982798, 3324865393]);
    expect(take(1, "heaven")).toEqual([1165318085, 3013256511, 6771119, 1964419292]);
    expect(take(1, "weather/0")).toEqual([269056779, 611052148, 2270313393, 933628251]);
  });

  it("never uses an all-zero state", () => {
    // The state words are always non-zero as a whole for real keys; the fallback is exercised directly.
    const w = streamWords(0, "heaven");
    expect(w.some((x) => x !== 0)).toBe(true);
    expect(() => new Rng([0, 0, 0, 0])).toThrow();
  });

  it("streams are independent: drawing on one key leaves another unchanged", () => {
    const a1 = stream(5, "market/0/district.karum/good.barley");
    const first = a1.u32();
    const other = stream(5, "weather/0");
    for (let i = 0; i < 100; i++) other.u32();
    const a2 = stream(5, "market/0/district.karum/good.barley");
    expect(a2.u32()).toBe(first);
  });

  it("below(n) stays in range and is unbiased by rejection", () => {
    const r = stream(9, "test/below");
    const counts = [0, 0, 0];
    for (let i = 0; i < 30000; i++) {
      const v = r.below(3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(3);
      counts[v]++;
    }
    for (const c of counts) expect(Math.abs(c - 10000)).toBeLessThan(400);
    expect(stream(1, "x").below(1)).toBe(0);
    const big = stream(1, "x").below(2 ** 32);
    expect(Number.isSafeInteger(big)).toBe(true);
    expect(() => stream(1, "x").below(0)).toThrow();
    expect(() => stream(1, "x").below(2 ** 32 + 1)).toThrow();
  });

  it("below rejects draws >= 2^32 - (2^32 mod n)", () => {
    // A generator whose first output is at the top of the range must be rejected for n = 3.
    let calls = 0;
    const fake = Object.create(Rng.prototype) as Rng;
    const values = [0xffffffff, 7];
    fake.u32 = () => values[calls++];
    expect(fake.below(3)).toBe(7 % 3);
    expect(calls).toBe(2);
  });

  it("chance(bp) is below(10000) < bp", () => {
    const a = stream(3, "c");
    const b = stream(3, "c");
    for (let i = 0; i < 50; i++) expect(a.chance(2500)).toBe(b.below(10000) < 2500);
    expect(stream(3, "c").chance(0)).toBe(false);
    expect(stream(3, "c").chance(10000)).toBe(true);
  });

  it("weighted(pairs) uses one below(sum) draw", () => {
    const a = stream(4, "w");
    const b = stream(4, "w");
    const pairs: [string, number][] = [["sound", 500], ["void", 250], ["false", 250]];
    for (let i = 0; i < 50; i++) {
      const v = b.below(1000);
      const expected = v < 500 ? "sound" : v < 750 ? "void" : "false";
      expect(a.weighted(pairs)).toBe(expected);
    }
  });
});
