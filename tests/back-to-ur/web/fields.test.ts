// The land reads as husbandry, not a flat sheet (issue #35, docs/client/README.md §2.5 `field`):
// a run of field tiles is divided into plots of field size, each with its own furrow direction,
// and no two neighbouring plots share one.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { parseDistrict, cellTile, idx, type Grid } from "../../../src/back-to-ur/web/src/map/grid.ts";
import { buildEnv } from "../../../src/back-to-ur/web/src/tiles/env.ts";
import { seasonOf } from "../../../src/back-to-ur/web/src/light.ts";
import { CONTENT_DIR } from "./paths.ts";

const { content } = loadContent(CONTENT_DIR);
const grids: Grid[] = (content?.districts ?? []).map((d) => parseDistrict(d, content!.legend));
const season = seasonOf({ month: 8, year: 10, tags: ["sowing"], weather: { kind: "clear", rain: false } });

describe("field plots", () => {
  const withFields = grids.filter((g) => { for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (cellTile(g, x, y) === "field") return true; return false; });
  it("there are districts with fields", () => expect(withFields.length).toBeGreaterThan(0));
  for (const g of withFields) {
    it(`${g.id}: plots are at most 8 tiles across and neighbouring plots differ in furrow angle`, () => {
      const e = buildEnv(g, season, null, false);
      const box = new Map<number, [number, number, number, number]>();
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const p = e.plotOf[idx(g, x, y)];
        if (p < 0) continue;
        const b = box.get(p) ?? [x, y, x, y];
        box.set(p, [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]);
        for (const [dx, dy] of [[1, 0], [0, 1]]) {
          const q = e.plotOf[idx(g, x + dx, y + dy)];
          if (x + dx < g.w && y + dy < g.h && q >= 0 && q !== p) expect(e.plotAngle[q], `${x},${y}`).not.toBe(e.plotAngle[p]);
        }
      }
      for (const [p, b] of box) {
        expect(b[2] - b[0] + 1, `plot ${p}`).toBeLessThanOrEqual(8);
        expect(b[3] - b[1] + 1, `plot ${p}`).toBeLessThanOrEqual(8);
      }
    });
  }
});
