// Crowds (client §2.8 "Crowding"): everyone the view sends stands where it puts him — on his
// spot's tile, before a door, inside a place or by an open place — never two on one tile, never on
// a door, an exit or a place's letter, and a figure in the player's way steps aside.
import { describe, expect, it } from "vitest";
import { BUNDLE, realGame } from "./real.ts";
import { parseDistrict, cellAt, canWalk, idx, type Grid } from "../../../src/back-to-ur/web/src/map/grid.ts";
import { asideTile, placeCrowd } from "../../../src/back-to-ur/web/src/figures/crowd.ts";

const grid = (id: string): Grid => parseDistrict(BUNDLE.districts.find((d) => d.id === id)!, BUNDLE.legend);

function check(setup: Record<string, unknown>, min: number) {
  const g0 = realGame(11, setup);
  const v = g0.view();
  const g = grid(v.player.district);
  const placed = placeCrowd(g, v.district.people, null);
  expect(v.district.people.length).toBeGreaterThanOrEqual(min);
  const seen = new Map<number, string>();
  const doors = new Set([...g.places.values()].flatMap((p) => (p.door ? [idx(g, p.door.x, p.door.y)] : [])));
  for (const p of v.district.people) {
    const at = placed.get(p.id);
    expect(at, p.id).toBeTruthy();
    const i = idx(g, at!.tile.x, at!.tile.y);
    expect(seen.get(i), `${p.id} shares ${at!.tile.x},${at!.tile.y} with ${seen.get(i)}`).toBeUndefined();
    seen.set(i, p.id);
    expect(doors.has(i), `${p.id} on a door`).toBe(false);
    const c = cellAt(g, at!.tile.x, at!.tile.y)!;
    expect(c.exit, `${p.id} on an exit`).toBeNull();
    if (p.spot) {
      // on his spot's tile, or the nearest free tile when the engine put two on one spot
      expect(canWalk(g, at!.tile.x, at!.tile.y, null), p.id).toBe(true);
      // a spot the world put on a place's floor behind its door (a content defect) spills to the street
      if (canWalk(g, p.x!, p.y!, null)) expect(Math.abs(at!.tile.x - p.x!) + Math.abs(at!.tile.y - p.y!), p.id).toBeLessThanOrEqual(3);
    }
    if (p.at_door) {
      const pi = g.places.get(p.place!)!;
      expect(Math.abs(at!.tile.x - pi.front.x) + Math.abs(at!.tile.y - pi.front.y), p.id).toBeLessThanOrEqual(3);
    }
  }
  return { v, g, placed };
}

describe("placeCrowd", () => {
  it("places the Quay at dawn (37 people) with no two on a tile", () => {
    check({ place: "place.toll_station", watch: "dawn" }, 30);
  });
  it("places the Old Quarter in the morning", () => {
    check({ place: "place.lane_of_booths", watch: "morning", start_day: 4 }, 20);
  });
  it("places the Precinct on a festival morning, the shared spots and doors spread out", () => {
    const { v } = check({ place: "place.nanna_great_court", watch: "morning", start_day: 6 }, 40);
    expect(v.time.festival).toBeTruthy();
  });
  it("is the same every time for the same view", () => {
    const g0 = realGame(11, { place: "place.toll_station", watch: "dawn" });
    const v = g0.view();
    const g = grid(v.player.district);
    expect([...placeCrowd(g, v.district.people, null)]).toEqual([...placeCrowd(g, v.district.people, null)]);
  });
});

describe("stepping aside (§2.8)", () => {
  it("moves to a free walkable neighbour off the player's way", () => {
    const g = grid("district.karum");
    // a street tile with free neighbours
    let from = { x: 0, y: 0 };
    outer: for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) {
      if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => canWalk(g, x + dx, y + dy, null) && !cellAt(g, x + dx, y + dy)!.exit)) { from = { x, y }; break outer; }
    }
    const player = { x: from.x - 1, y: from.y };
    const next = { x: from.x + 1, y: from.y };
    const to = asideTile(g, from, new Set([idx(g, next.x, next.y)]), [player, next], null)!;
    expect(to).toBeTruthy();
    expect(Math.abs(to.x - from.x) + Math.abs(to.y - from.y)).toBe(1);
    expect(to).not.toEqual(player);
    expect(to).not.toEqual(next);
  });
});
