// Need marks show their state without colour (§5.2, §10): three pips under each picture, solid for
// what is left and open for what is gone, plus a spoken label.
import { describe, expect, it } from "vitest";
import { NEEDS, needLabel, needLow, needSvg, PIPS_NOTE } from "../../../src/back-to-ur/web/src/ui/needs.ts";

const solid = (svg: string) => [...svg.matchAll(/<circle cx="(?:8|13|18)" cy="24" r="1.6" fill="([^"]+)"/g)].filter((m) => m[1] !== "none").length;
const open = (svg: string) => [...svg.matchAll(/<circle cx="(?:8|13|18)" cy="24" r="1.6" fill="none"/g)].length;

describe("need marks", () => {
  it("carry three pips: solid for what is left, open for what is gone", () => {
    for (const n of NEEDS) for (const l of [0, 1, 2, 3]) {
      const s = needSvg(n, l);
      expect(solid(s), `${n} ${l}`).toBe(3 - l);
      expect(open(s), `${n} ${l}`).toBe(l);
    }
  });
  it("draw a different picture for every state", () => {
    for (const n of NEEDS) expect(new Set([0, 1, 2, 3].map((l) => needSvg(n, l))).size, n).toBe(4);
  });
  it("name the need and its state, and say in words what it means", () => {
    expect(needLabel("food", 0)).toBe("Food: fed. You have eaten.");
    expect(needLabel("food", 2)).toBe("Food: hungry. Eat soon.");
    expect(needLabel("house", 2)).toBe("Roof: sagging. It needs replastering before the rains.");
    expect(needLabel("rest", 3)).toBe("Rest: exhausted. Sleep now.");
    for (const n of NEEDS) for (const l of [0, 1, 2, 3]) expect(needLabel(n, l)).toMatch(/^[A-Z][a-z]+: [^.]+\. [A-Z][^.]+\.$/);
  });
  it("say 'low' in words at the two worst states, not by colour alone", () => {
    expect([0, 1, 2, 3].map((l) => needLow(l))).toEqual([null, null, "low", "very low"]);
  });
  it("explain the pips once, in two sentences", () => {
    expect(PIPS_NOTE.split(/(?<=\.) /).length).toBe(2);
    expect(PIPS_NOTE).toMatch(/dots/);
  });
});
