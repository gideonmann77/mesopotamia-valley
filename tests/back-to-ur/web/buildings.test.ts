// The city must read as buildings (docs/client/README.md §3.1): each place's roof one mass with
// its own tone and parapet; neighbours differ in tone and roof furniture; doors face a street and
// carry a sign of what the place is; the place name is offered within two tiles. Pure modules only.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { parseDistrict, cellTile, idx, type Grid } from "../../../src/back-to-ur/web/src/map/grid.ts";
import { computeLots, isLoneRoof, lotNeighbours, ROOF_TONES, ROOF_THINGS } from "../../../src/back-to-ur/web/src/tiles/lots.ts";
import { doorFacing, nameLabels, SIGN_KINDS, placesNear } from "../../../src/back-to-ur/web/src/tiles/signs.ts";
import { buildEnv } from "../../../src/back-to-ur/web/src/tiles/env.ts";
import { seasonOf } from "../../../src/back-to-ur/web/src/light.ts";
import { isPaletteColour, mixT, type Colour } from "../../../src/back-to-ur/web/src/palette.ts";
import { CONTENT_DIR } from "./paths.ts";

const { content } = loadContent(CONTENT_DIR);
const grids: Grid[] = (content?.districts ?? []).map((d) => parseDistrict(d, content!.legend));
const signOf = new Map((content?.places ?? []).map((p) => [p.id, (p as { sign?: string | null }).sign ?? null]));
const isMass = (g: Grid, x: number, y: number) => {
  const k = cellTile(g, x, y);
  return k === "house_wall" || (k === "roof" && !isLoneRoof(g, x, y));
};

describe("lots: one house, one shape (§3.1)", () => {
  it("has content to test", () => expect(grids.length).toBe(6));
  for (const g of grids) {
    const L = computeLots(g);
    it(`every house wall and roof tile of ${g.id} belongs to a lot`, () => {
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (isMass(g, x, y)) expect(L.lotOf[idx(g, x, y)], `${x},${y}`).toBeGreaterThanOrEqual(0);
    });
    it(`each place with a door in ${g.id} has its own lot holding its rooms`, () => {
      for (const pi of g.places.values()) {
        if (!pi.door || cellTile(g, pi.door.x, pi.door.y) !== "door") continue;
        const rooms = pi.region.filter((i) => isMass(g, i % g.w, Math.floor(i / g.w)));
        if (!rooms.length) continue;
        const lots = new Set(rooms.map((i) => L.lotOf[i]));
        expect(lots.size, pi.id).toBe(1);
        const lot = L.lots[[...lots][0]];
        expect(lot.place, pi.id).toBe(pi.id);
      }
    });
    it(`no two adjoining lots in ${g.id} share a roof tone or their roof furniture`, () => {
      let pairs = 0;
      for (const [a, b] of lotNeighbours(g, L)) {
        const A = L.lots[a], B = L.lots[b];
        if (A.thin || B.thin) continue;
        expect(A.tone, `${g.id} lots ${a}/${b}`).not.toBe(B.tone);
        expect(A.things[0], `${g.id} lots ${a}/${b}`).not.toBe(B.things[0]);
        pairs++;
      }
      // the crowded quarters are built wall to wall
      if (g.id === "district.old_quarter" || g.id === "district.clergy_quarter") expect(pairs).toBeGreaterThan(10);
    });
    it(`every house of nine or more tiles in ${g.id} has an open court, at least two rows deep, walled north and west`, () => {
      for (const l of L.lots) {
        if (l.thin || l.tiles.length < 9 || l.court.length) continue;
        // a named place's rooms are its interior and are never cut; a hut of one room has no court
        const xs = l.tiles.map((i) => i % g.w), ys = l.tiles.map((i) => Math.floor(i / g.w));
        if (l.place || Math.max(...xs) - Math.min(...xs) < 3 || Math.max(...ys) - Math.min(...ys) < 3) continue;
        expect(l.well.length, `${g.id} lot ${l.id} (${l.tiles.length} tiles)`).toBeGreaterThanOrEqual(2);
        const rows = new Set(l.well.map((i) => Math.floor(i / g.w)));
        expect(rows.size, `${g.id} lot ${l.id}`).toBeGreaterThanOrEqual(2);
        for (const i of l.well) {
          const x = i % g.w, y = Math.floor(i / g.w);
          // the well is cut into the roof: never on a door or a place's own room, and walled round
          expect(["house_wall", "roof"]).toContain(cellTile(g, x, y));
          expect(g.regionOf[i]).toBeFalsy();
          for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
            const j = idx(g, x + dx, y + dy);
            // (a house's own door may open into it)
            expect(L.wellAt[j] === 1 || isMass(g, x + dx, y + dy) || cellTile(g, x + dx, y + dy) === "door", `${x + dx},${y + dy}`).toBe(true);
          }
        }
      }
    });
    it(`lots of ${g.id} are deterministic`, () => {
      const L2 = computeLots(g);
      expect([...L2.lotOf]).toEqual([...L.lotOf]);
      expect(L2.lots.map((l) => [l.tone, l.parapet, l.things.join()])).toEqual(L.lots.map((l) => [l.tone, l.parapet, l.things.join()]));
    });
  }
  it("a place letter in a temple court is court ground, not a house roof", () => {
    const pr = grids.find((g) => g.id === "district.precinct")!;
    // the Ningal temple's letter (27, 21) stands in its court behind the door (27, 20)
    expect(cellTile(pr, 27, 21)).toBe("temple_court"); // §2.5: drawn as the court's ground (#24)
    expect(computeLots(pr).lotOf[idx(pr, 27, 21)]).toBe(-1);
    const oq = grids.find((g) => g.id === "district.old_quarter")!;
    // the family house's letter (23, 20) is in a roofed room
    expect(isLoneRoof(oq, 23, 20)).toBe(false);
  });
  it("roof tones and furniture come from the palette and the spec's list", () => {
    for (const t of ROOF_TONES) expect(isPaletteColour(t.colour)).toBe(true);
    for (const k of ["mats", "dates", "jars", "ladder", "washing", "platform"]) expect(ROOF_THINGS).toContain(k);
    // plain mud plaster, fresh whitewash, weathered whitewash and patched are all present
    expect(new Set(ROOF_TONES.map((t) => t.finish))).toEqual(new Set(["mud", "whitewash", "weathered", "patched"]));
  });
  it("roof tones span a clear range of value, from fresh whitewash to old grey-brown, all above the street", () => {
    const lum = (c: Colour) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
    const ls = ROOF_TONES.map((t) => lum(t.colour));
    expect(Math.max(...ls) - Math.min(...ls)).toBeGreaterThan(0.24);
    const street = lum(mixT("earth-trodden", "mudbrick-deep", 0.2));
    for (const l of ls) expect(l).toBeGreaterThan(street + 0.06);
    // weathered whitewash reads grey-brown, clearly darker than fresh
    const fresh = ROOF_TONES.filter((t) => t.finish === "whitewash").map((t) => lum(t.colour));
    const old = ROOF_TONES.filter((t) => t.finish === "weathered").map((t) => lum(t.colour));
    expect(Math.min(...fresh) - Math.max(...old)).toBeGreaterThan(0.1);
  });
  it("richer districts get more whitewash than poor ones", () => {
    const share = (id: string) => {
      const g = grids.find((x) => x.id === id)!;
      const L = computeLots(g).lots.filter((l) => !l.thin);
      return L.filter((l) => ROOF_TONES[l.tone].finish === "whitewash").length / L.length;
    };
    expect(share("district.clergy_quarter")).toBeGreaterThan(share("district.rampart"));
  });
});

describe("doors and signs (§3.1)", () => {
  it("finds the street side of a door", () => {
    const oq = grids.find((g) => g.id === "district.old_quarter")!;
    // the family house door (23, 19) opens north onto the Lane of the Ovens
    expect(doorFacing(oq, 23, 19)).toBe("N");
    // Ili-ippalsam's door (23, 12) opens north onto the street of Amurrum
    expect(doorFacing(oq, 23, 12)).toBe("N");
    const k = grids.find((g) => g.id === "district.karum")!;
    // the tavern's door (17, 11) opens south onto the Gate Road
    expect(doorFacing(k, 17, 11)).toBe("S");
    // the toll station's door (8, 10) opens west onto the Quay Road
    expect(doorFacing(k, 8, 10)).toBe("W");
  });
  it("draws each door's sign from the bundle's places[].sign, and none where it is null (§3.1)", () => {
    const season = seasonOf({ month: 8, year: 10, tags: ["sowing"], weather: { kind: "clear", rain: false } });
    let n = 0;
    for (const g of grids) {
      const env = buildEnv(g, season, null, false, undefined, signOf);
      for (const pi of g.places.values()) {
        if (!pi.door) continue;
        // a door shared by a place inside and one in the street before it carries the inside place's sign
        const inside = [...g.places.values()].find((o) => o.door && o.door.x === pi.door!.x && o.door.y === pi.door!.y && o.region.length > 1) ?? pi;
        const drawn = env.signs.get(idx(g, pi.door.x, pi.door.y)) ?? null;
        expect(drawn, pi.id).toBe(signOf.get(inside.id) ?? null);
        if (drawn) { expect(SIGN_KINDS, pi.id).toContain(drawn); n++; }
      }
    }
    expect(n).toBeGreaterThan(30);
  });
  it("gives the UI screen-placed name labels for places within two tiles, skipping the prompted one", () => {
    const oq = grids.find((g) => g.id === "district.old_quarter")!;
    const names: Record<string, string> = { "place.family_house": "Your family's house" };
    const shift = (wx: number, wy: number) => ({ x: wx - 100, y: wy - 50 });
    const labels = nameLabels(oq, { x: 21, y: 18 }, shift, (id) => names[id] ?? id);
    const fam = labels.find((l) => l.id === "place.family_house")!;
    expect(fam.text).toBe("Your family's house");
    expect(fam.x).toBeCloseTo(23.5 * 32 - 100, 0);
    expect(fam.y).toBeLessThan(19 * 32 - 50);
    expect(nameLabels(oq, { x: 21, y: 18 }, shift, (id) => id, { skip: "place.family_house" }).map((l) => l.id)).not.toContain("place.family_house");
    expect(nameLabels(oq, { x: 5, y: 18 }, shift, (id) => id).map((l) => l.id)).not.toContain("place.family_house");
    // never more than three at once, and no two on top of each other
    const many = nameLabels(oq, { x: 21, y: 18 }, shift, (id) => id, { range: 6 });
    expect(many.length).toBeLessThanOrEqual(3);
    for (let i = 0; i < many.length; i++) for (let j = i + 1; j < many.length; j++) expect(Math.abs(many[i].x - many[j].x) >= 110 || Math.abs(many[i].y - many[j].y) >= 22).toBe(true);
  });
  it("offers place names within two tiles of the player, nearest first", () => {
    const oq = grids.find((g) => g.id === "district.old_quarter")!;
    // standing in the lane two tiles north-west of the family house door (23, 19)
    const near = placesNear(oq, { x: 21, y: 18 }, 2);
    expect(near.map((n) => n.id)).toContain("place.family_house");
    expect(placesNear(oq, { x: 5, y: 18 }, 2).map((n) => n.id)).not.toContain("place.family_house");
    const fam = near.find((n) => n.id === "place.family_house")!;
    expect(fam.anchor.x).toBeCloseTo(23.5 * 32, 0);
  });
});
