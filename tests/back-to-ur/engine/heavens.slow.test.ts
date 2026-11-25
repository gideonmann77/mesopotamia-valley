// §22.1 the statistical test of the heavens (slow suite). heavens.trial(seed, heaven, measure) runs the
// real fortune, dream and detection threshold functions over 75 days with the fixed exposure script, on
// the same stream keys as a game; seeds 1–2000 are pooled per condition (silent and each domain).
// Every domain must show its effect within its band; every other condition (silent included) none; and
// the rows a condition does not touch stay within ±10% of base (F6, F7, F9 everywhere).
import { describe, expect, it } from "vitest";
import { MEASURES, ROW_RATES, trialPool, type Measure } from "../../../src/back-to-ur/engine/heavens_trial.ts";
import { DOMAIN_IDS } from "../../../src/back-to-ur/engine/types/content.ts";
import type { Heaven } from "../../../src/back-to-ur/engine/types/state.ts";
import { idx } from "../fixtures/systems-c/world.ts";

const OWN: Record<Measure, Heaven> = {
  M1: "oath_nanna", M2: "justice_shamash", M3: "dreams_ningal", M4: "sickness_enki", M5: "personal_god", M6: "family_dead",
};
const BANDS: Record<Measure, { other: [number, number]; own: [number, number] }> = {
  M1: { other: [0.85, 1.18], own: [1.75, 2.3] },
  M2: { other: [0.135, 0.165], own: [0.2, 0.25] },
  M3: { other: [0.85, 1.18], own: [1.4, 2.2] },
  M4: { other: [0.85, 1.18], own: [0.33, 0.48] },
  M5: { other: [0.85, 1.18], own: [1.9, 2.75] },
  M6: { other: [0.85, 1.18], own: [1.75, 2.3] },
};
/** Rows each condition touches when no exposure is set (neglect also counts as the condition's effect). */
const TOUCHED: Record<string, string[]> = {
  silent: [], oath_nanna: [], justice_shamash: [], dreams_ningal: [],
  sickness_enki: ["F1"], personal_god: ["F2", "F3"], family_dead: ["F4", "F5", "F8"],
};
const SEEDS = 2000;

describe("statistical test of the heavens (§22.1)", () => {
  it("each domain within its band, every other condition without effect, untouched rows at base", () => {
    const t0 = Date.now();
    const pooled = trialPool(idx, SEEDS);
    const report: string[] = [];
    for (const h of ["silent", ...DOMAIN_IDS] as Heaven[]) {
      for (const m of MEASURES) {
        const v = pooled[h].measures[m];
        const [lo, hi] = OWN[m] === h ? BANDS[m].own : BANDS[m].other;
        report.push(`${h.padEnd(16)} ${m} ${v.toFixed(3)} [${lo}, ${hi}]${v >= lo && v <= hi ? "" : "  FAIL"}`);
        expect(v, `${h} ${m}`).toBeGreaterThanOrEqual(lo);
        expect(v, `${h} ${m}`).toBeLessThanOrEqual(hi);
      }
      for (const [row, base] of Object.entries(ROW_RATES)) {
        if (TOUCHED[h].includes(row)) continue;
        const rate = pooled[h].rows[row];
        report.push(`${h.padEnd(16)} ${row} rate ${(rate * 10000).toFixed(1)} bp vs base ${base}`);
        expect(rate * 10000, `${h} ${row}`).toBeGreaterThanOrEqual(base * 0.9);
        expect(rate * 10000, `${h} ${row}`).toBeLessThanOrEqual(base * 1.1);
      }
    }
    report.push(`runtime ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    console.log(report.join("\n"));
  });
});
