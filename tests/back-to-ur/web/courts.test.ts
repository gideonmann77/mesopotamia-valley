// Courts are open wells with life in them (docs/client/README.md §3.1): a hearth (or the house's
// oven), storage jars, and in the larger courts a loom, a quern, a tethered goat and a child.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { parseDistrict, type Grid } from "../../../src/back-to-ur/web/src/map/grid.ts";
import { buildEnv } from "../../../src/back-to-ur/web/src/tiles/env.ts";
import { seasonOf } from "../../../src/back-to-ur/web/src/light.ts";
import { CONTENT_DIR } from "./paths.ts";

const { content } = loadContent(CONTENT_DIR);
const grids: Grid[] = (content?.districts ?? []).map((d) => parseDistrict(d, content!.legend));
const season = seasonOf({ month: 8, year: 10, tags: ["sowing"], weather: { kind: "clear", rain: false } });

describe("court life (§3.1)", () => {
  for (const id of ["district.old_quarter", "district.clergy_quarter", "district.karum"]) {
    it(`every open court in ${id} has a hearth or oven and jars, each thing on its own court tile`, () => {
      const g = grids.find((x) => x.id === id)!;
      const e = buildEnv(g, season, null, false);
      let goats = 0, children = 0, courts = 0;
      for (const l of e.lots.lots) {
        const open = [...l.court, ...l.well];
        if (open.length < 2) continue;
        const pr = e.courtProps[l.id];
        expect(pr, `lot ${l.id}`).toBeTruthy();
        courts++;
        const placed = [pr!.hearth, pr!.jars, pr!.loom, pr!.quern, pr!.goat, pr!.child].filter((i) => i >= 0);
        for (const i of placed) expect(open).toContain(i);
        expect(new Set(placed).size).toBe(placed.length);
        expect(pr!.jars, `lot ${l.id}`).toBeGreaterThanOrEqual(0);
        expect(pr!.hearth >= 0 || pr!.oven, `lot ${l.id}`).toBeTruthy();
        if (pr!.goat >= 0) goats++;
        if (pr!.child >= 0) children++;
      }
      expect(courts).toBeGreaterThan(2);
      expect(goats).toBeGreaterThan(0);
      expect(children).toBeGreaterThan(0);
    });
  }
});

import { c7Bench, courtOf, hammurabiAt } from "../../../src/back-to-ur/web/src/tiles/precinct.ts";
import { cellTile } from "../../../src/back-to-ur/web/src/map/grid.ts";

describe("temple court floors (§2 tile table: temple_court; UE VII pp. 54–55)", () => {
  it("draws the bitumen-coated bench of the Gipar's court C7 along a wall of that court, and nowhere else", () => {
    let bench = 0;
    for (const g of grids) {
      const e = buildEnv(g, season, null, false);
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        if (!c7Bench(e, x, y)) continue;
        bench++;
        expect(courtOf(e, "place.gipar_court_c7").has(y * g.w + x), `${g.id} ${x},${y}`).toBe(true);
        expect(cellTile(g, x, y)).toBe("temple_court");
      }
    }
    expect(bench).toBeGreaterThanOrEqual(2);
  });
  it("finds court C7 as the walled court round its letter, though Ningal's door makes it shared ground", () => {
    const g = grids.find((x) => x.id === "district.precinct")!;
    const c7 = courtOf(buildEnv(g, season, null, false), "place.gipar_court_c7");
    expect(c7.size).toBeGreaterThan(20);
    for (const i of c7) expect(["temple_court", "stela", "well"]).toContain(cellTile(g, i % g.w, Math.floor(i / g.w)));
  });
  it("stands Hammurabi's stela on the westernmost stela tile of C7, nearest its south-west gate", () => {
    const g = grids.find((x) => x.id === "district.precinct")!;
    const e = buildEnv(g, season, null, false);
    const stelae = [...courtOf(e, "place.gipar_court_c7")].filter((i) => cellTile(g, i % g.w, Math.floor(i / g.w)) === "stela");
    expect(stelae.length).toBeGreaterThan(0);
    const h = hammurabiAt(e);
    expect(stelae).toContain(h);
    for (const i of stelae) expect(h % g.w).toBeLessThanOrEqual(i % g.w);
  });
});
