// The silver in the pan must read even for small sums (issue #35): hacksilver pieces, rings and
// coils are laid out at a legible minimum size, never overlapping, inside the pan.
import { describe, expect, it } from "vitest";
import { silverLayout, stoneSize, SILVER_MIN_W } from "../../../src/back-to-ur/web/src/ui/scale.ts";
import { weightSet } from "../../../src/back-to-ur/web/src/ui/weights.ts";

describe("silver pieces in the pan", () => {
  it("draws every piece at least the legible minimum width, whatever its weight", () => {
    for (const g of [1, 2, 3, 7, 9, 17, 44]) {
      const { pieces } = weightSet(g);
      const lay = silverLayout(pieces, 0, 90);
      expect(lay.length).toBe(pieces.length);
      for (const p of lay) expect(p.w, `${g}`).toBeGreaterThanOrEqual(SILVER_MIN_W);
    }
    expect(SILVER_MIN_W).toBeGreaterThanOrEqual(9);
  });
  it("keeps pieces inside the pan and apart within a row", () => {
    for (const g of [2, 17, 44, 179]) {
      const lay = silverLayout(weightSet(g).pieces, -45, 90);
      for (const p of lay) {
        expect(p.x - p.w / 2).toBeGreaterThanOrEqual(-45 - 0.01);
        expect(p.x + p.w / 2).toBeLessThanOrEqual(45 + 0.01);
      }
      const rows = new Map<number, typeof lay>();
      for (const p of lay) rows.set(p.row, [...(rows.get(p.row) ?? []), p]);
      for (const r of rows.values()) {
        const s = [...r].sort((a, b) => a.x - b.x);
        for (let i = 1; i < s.length; i++) expect(s[i].x - s[i].w / 2).toBeGreaterThanOrEqual(s[i - 1].x + s[i - 1].w / 2 - 0.01);
      }
    }
  });
  it("draws rings, coils and cut pieces, not one stamped shape (never coins)", () => {
    const kinds = new Set(silverLayout(weightSet(17).pieces, 0, 90).map((p) => p.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(2);
    for (const k of kinds) expect(["coil", "ring", "bar", "scrap"]).toContain(k);
  });
  it("never draws a weight stone smaller than a legible size", () => {
    expect(stoneSize(45, 0.7).w).toBeGreaterThanOrEqual(12);
  });
});
