// Maps (§2.3-§2.5, §6, §11): parsing with the legend, walkability, A*, camera zoom, seeded
// variation (C1), edge jitter (C2), legend coverage and ambient emitters (C3), over every district
// of the real content.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import type { District, Legend } from "../../../src/back-to-ur/engine/types/content.ts";
import { parseDistrict, canWalk, cellTile, idx, type Grid } from "../../../src/back-to-ur/web/src/map/grid.ts";
import { findPath } from "../../../src/back-to-ur/web/src/map/path.ts";
import { chooseZoom, clampCamera, ZOOMS } from "../../../src/back-to-ur/web/src/map/camera.ts";
import { computeVariants, vertexJitter, VARIED_KINDS } from "../../../src/back-to-ur/web/src/tiles/variation.ts";
import { TILE_RENDERERS } from "../../../src/back-to-ur/web/src/tiles/kinds.ts";
import { ambientEmitters, AMBIENT_KINDS } from "../../../src/back-to-ur/web/src/ambient/emitters.ts";
import { CONTENT_DIR } from "./paths.ts";

const { content } = loadContent(CONTENT_DIR);
const sets: [string, District[], Legend][] = [["content", content!.districts, content!.legend]];
const LEGEND = content!.legend;

const contentGrid = (id: string) => parseDistrict(content!.districts.find((d) => d.id === id)!, LEGEND);

describe("grid (§2.5, engine §3.1)", () => {
  const g = contentGrid("district.karum");
  it("parses the map with the legend", () => {
    expect([g.w, g.h]).toEqual([40, 28]);
    expect(cellTile(g, 0, 0)).toBe("water");
    expect(cellTile(g, 8, 1)).toBe("house_wall");
    expect(cellTile(g, 36, 13)).toBe("well");
  });
  it("finds places with their letter, door, region and the street tile before the door", () => {
    const a = g.places.get("place.toll_station")!;
    expect(a.at).toEqual({ x: 9, y: 10 });
    expect(a.door).toEqual({ x: 8, y: 10 });
    expect(a.front).toEqual({ x: 7, y: 10 });
    expect(a.region.length).toBeGreaterThan(3);
    const e = g.places.get("place.boat_landing")!;
    expect(e.door).toBeNull();
    expect(e.region).toEqual([idx(g, 4, 16)]);
  });
  it("draws letters as the ground they stand on and exits as their path", () => {
    expect(cellTile(g, 9, 10)).toBe("roof"); // toll station: a roofed room
    expect(cellTile(g, 9, 18)).toBe("street"); // quay market
    expect(cellTile(g, 4, 16)).toBe("quay"); // boat landing
    expect(cellTile(g, 0, 12)).toBe("bridge"); // exit 1 starts the bridge
    expect(g.cells[idx(g, 0, 12)].exit?.to).toBe("district.rampart");
  });
  it("walks yes/slow tiles; inside tiles only from inside their place; never beside tiles", () => {
    expect(canWalk(g, 7, 10, null)).toBe(true); // street
    expect(canWalk(g, 8, 1, null)).toBe(false); // wall
    expect(canWalk(g, 10, 10, null)).toBe(false); // toll station room, outside
    expect(canWalk(g, 10, 10, "place.toll_station")).toBe(true);
    expect(canWalk(g, 36, 13, null)).toBe(false); // well: beside
    expect(canWalk(g, 8, 10, null)).toBe(true); // door
    expect(canWalk(g, -1, 10, null)).toBe(false);
  });
});

describe("place letters inside an open court (§2.5 preamble, #24)", () => {
  // a temple court of bitumen ("_") with a walled shrine whose letter stands in the court beside its door
  const legend = { ...LEGEND, "_": { tile: "temple_court", walk: "yes" }, "#": { tile: "temple_wall", walk: "no" }, "+": { tile: "door", walk: "yes" }, ".": { tile: "street", walk: "yes" } } as unknown as Legend;
  const d = { id: "district.t", name: "T", map: [
    "#######",
    "#_____#",
    "#__+__#",
    "#__a__#",
    "#_____#",
    "###.###",
  ], places: { a: "place.a" }, exits: [] } as unknown as District;
  const g = parseDistrict(d, legend);
  it("draws a letter with three or more court neighbours as the court's ground, never a lone roof", () => {
    expect(cellTile(g, 3, 3)).toBe("temple_court");
  });
  it("a letter in a roofed room beside its door stays a roof", () => {
    const g2 = parseDistrict({ ...d, map: ["#######", "#==+==#", "#=rra=#", "#=====#", "#######"], places: { a: "place.a" } } as unknown as District, { ...legend, "=": { tile: "house_wall", walk: "no" }, r: { tile: "roof", walk: "yes" } } as unknown as Legend);
    expect(cellTile(g2, 4, 2)).toBe("roof");
  });
});

describe("A* (§6)", () => {
  const g = contentGrid("district.old_quarter");
  it("finds a path around walls with 4-neighbour steps or free diagonals", () => {
    const p = findPath(g, { x: 18, y: 1 }, { x: 30, y: 11 }, null)!;
    expect(p).not.toBeNull();
    expect(p[p.length - 1]).toEqual({ x: 30, y: 11 });
    let prev = { x: 18, y: 1 };
    for (const s of p) {
      expect(canWalk(g, s.x, s.y, null)).toBe(true);
      const dx = s.x - prev.x, dy = s.y - prev.y;
      expect(Math.abs(dx) <= 1 && Math.abs(dy) <= 1).toBe(true);
      if (dx && dy) expect(canWalk(g, prev.x + dx, prev.y, null) && canWalk(g, prev.x, prev.y + dy, null)).toBe(true);
      prev = s;
    }
  });
  it("returns null for an unreachable goal", () => {
    expect(findPath(g, { x: 18, y: 1 }, { x: 4, y: 3 }, null)).toBeNull();
  });
});

describe("camera (§2.3)", () => {
  it("picks the largest zoom fitting 18 tiles on desktop and 11 on a phone", () => {
    expect(ZOOMS).toEqual([1, 1.25, 1.5, 2, 2.5]);
    expect(chooseZoom(1280, false)).toBe(2);
    expect(chooseZoom(1920, false)).toBe(2.5);
    expect(chooseZoom(360, true)).toBe(1);
    expect(chooseZoom(430, true)).toBe(1.2 > 1.25 ? 1.25 : 1);
    expect(chooseZoom(200, true)).toBe(1);
  });
  it("clamps to the map and centres a map smaller than the view", () => {
    expect(clampCamera({ x: -50, y: -50 }, { w: 640, h: 400 }, { w: 1280, h: 896 })).toEqual({ x: 0, y: 0 });
    expect(clampCamera({ x: 2000, y: 2000 }, { w: 640, h: 400 }, { w: 1280, h: 896 })).toEqual({ x: 640, y: 496 });
    expect(clampCamera({ x: 0, y: 0 }, { w: 2000, h: 400 }, { w: 1280, h: 896 }).x).toBe(-360);
  });
  it("lets the view pass the map's edge by the chrome, so the player at an edge is never under the strip or the corner buttons (analysis C18)", () => {
    const pad = { top: 48, bottom: 72 };
    expect(clampCamera({ x: -50, y: -100 }, { w: 640, h: 400 }, { w: 1280, h: 896 }, pad)).toEqual({ x: 0, y: -48 });
    expect(clampCamera({ x: 0, y: 2000 }, { w: 640, h: 400 }, { w: 1280, h: 896 }, pad).y).toBe(496 + 72);
  });
});

describe.each(sets)("districts of the %s", (_name, districts, legend) => {
  it("every legend id has a renderer (legend coverage)", () => {
    for (const e of Object.values(legend)) expect(TILE_RENDERERS, e.tile).toHaveProperty(e.tile);
  });
  for (const d of districts) {
    const g: Grid = parseDistrict(d, legend);
    it(`C1: no two orthogonally adjacent tiles of the same kind share a variant signature in ${d.id}`, () => {
      const v = computeVariants(g);
      let checked = 0;
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const k = cellTile(g, x, y);
        if (!VARIED_KINDS.has(k)) continue;
        const s = v.sig[idx(g, x, y)];
        if (x > 0 && cellTile(g, x - 1, y) === k) { expect(v.sig[idx(g, x - 1, y)]).not.toBe(s); checked++; }
        if (y > 0 && cellTile(g, x, y - 1) === k) { expect(v.sig[idx(g, x, y - 1)]).not.toBe(s); checked++; }
      }
      expect(checked).toBeGreaterThan(50);
    });
    it(`C2: every edge vertex is jittered by 0.5-2 px in ${d.id}`, () => {
      for (let y = 0; y <= g.h; y++) for (let x = 0; x <= g.w; x++) {
        const [dx, dy] = vertexJitter(d.id, x, y);
        expect(Math.abs(dx)).toBeGreaterThanOrEqual(0.5);
        expect(Math.abs(dx)).toBeLessThanOrEqual(2);
        expect(Math.abs(dy)).toBeGreaterThanOrEqual(0.5);
        expect(Math.abs(dy)).toBeLessThanOrEqual(2);
      }
    });
    it(`C3: three kinds of ambient emitter within 12 tiles of every entry point of ${d.id}`, () => {
      const em = ambientEmitters(g);
      for (const k of em) expect(AMBIENT_KINDS).toContain(k.kind);
      for (const ex of d.exits) {
        const near = new Set(em.filter((e) => Math.hypot(e.x - ex.at[0], e.y - ex.at[1]) <= 12).map((e) => e.kind));
        expect(near.size, `${d.id} exit ${ex.digit}: ${[...near].join(",")}`).toBeGreaterThanOrEqual(3);
      }
    });
  }
});

describe("people inside a room stand where the player meets them (§7 shot 3)", () => {
  const karum = contentGrid("district.karum");
  it("the first person in the toll station stands within one tile of where the player enters", async () => {
    const { roomSpot } = await import("../../../src/back-to-ur/web/src/map/grid.ts");
    const pi = karum.places.get("place.toll_station")!;
    const s0 = roomSpot(karum, "place.toll_station", 0)!;
    expect(Math.max(Math.abs(s0.x - pi.at.x), Math.abs(s0.y - pi.at.y))).toBe(1);
    expect(canWalk(karum, s0.x, s0.y, "place.toll_station")).toBe(true);
    // a second person stands elsewhere, never on the player's tile or the first person's
    const s1 = roomSpot(karum, "place.toll_station", 1)!;
    expect(s1).not.toEqual(s0);
    expect(s1).not.toEqual(pi.at);
  });
});

describe("walking inside a place (§6)", () => {
  const karum = contentGrid("district.karum");
  it("keeps the player inside until he steps out through the door, which leaves the place", async () => {
    const { stepKind } = await import("../../../src/back-to-ur/web/src/map/grid.ts");
    const pi = karum.places.get("place.toll_station")!;
    const door = pi.door!;
    // the toll station's door (8, 10) opens west onto the Quay Road
    expect(stepKind(karum, "place.toll_station", { x: door.x + 1, y: door.y }, door)).toBe("walk");
    expect(stepKind(karum, "place.toll_station", door, { x: door.x - 1, y: door.y })).toBe("leave");
    // a street tile not reached through the door is blocked from inside
    const room = { x: door.x + 1, y: door.y };
    expect(stepKind(karum, "place.toll_station", room, { x: room.x, y: room.y - 3 })).toBe("blocked");
    // outside, the street is walkable and another house is not
    expect(stepKind(karum, null, { x: door.x - 1, y: door.y }, { x: door.x - 2, y: door.y })).toBe("walk");
    expect(stepKind(karum, null, { x: door.x - 1, y: door.y }, room)).toBe("blocked");
  });
});

describe("every place can be walked to (engine §3.1 reachability, as the client walks)", () => {
  for (const d of content!.districts) {
    it(`from every exit of ${d.id}, every place's door (or letter) is reachable`, () => {
      const g = parseDistrict(d, LEGEND);
      for (const ex of g.exits) {
        const start = { x: ex.at[0], y: ex.at[1] };
        for (const pi of g.places.values()) {
          const goal = pi.door ?? pi.at;
          const ok = [goal, ...[[0, 1], [1, 0], [-1, 0], [0, -1]].map(([dx, dy]) => ({ x: goal.x + dx, y: goal.y + dy }))]
            .filter((q) => canWalk(g, q.x, q.y, null)).some((a) => findPath(g, start, a, null, 20000));
          expect(ok, `${pi.id} from exit ${ex.digit}`).toBe(true);
        }
      }
    });
  }
  it("a letter on the street side of a shared door is an open place at the door (the Gate of Nanna)", () => {
    const g = contentGrid("district.precinct");
    const gate = g.places.get("place.gate_of_nanna")!;
    expect(gate.door).toBeNull();
    expect(gate.region).toEqual([idx(g, gate.at.x, gate.at.y)]);
    expect(cellTile(g, gate.at.x, gate.at.y)).toBe("street");
    expect(g.places.get("place.ziggurat_terrace")!.door).toEqual({ x: 16, y: 13 });
  });
});
