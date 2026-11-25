// The per-district drawing environment: everything the tile renderers need besides the pen,
// derived once from the grid (field plots, roof stairs, the ziggurat block, district wealth).

import { cellTile, DIRS4, idx, type Grid } from "../map/grid.ts";
import { T } from "../map/camera.ts";
import { rngFor } from "../rng.ts";
import type { SeasonState } from "../light.ts";
import { computeVariants, vertexJitter, midJitter, type Variants } from "./variation.ts";
import { computeLots, districtWealth, type Lots } from "./lots.ts";
import { doorFacing, SIGN_KINDS, type Facing, type SignKind } from "./signs.ts";
import { courtProps, type CourtProps } from "./house.ts";

export { T };

export interface Rect { x0: number; y0: number; x1: number; y1: number }

export interface TileEnv {
  g: Grid;
  v: Variants;
  season: SeasonState;
  /** 0 (poor) - 1 (rich): baked courses take the upper range in richer districts */
  wealth: number;
  plotOf: Int32Array;
  plotAngle: number[];
  plotLow: boolean[];
  zig: Rect | null;
  zigCells: Set<number>;
  /** the place the player is inside: its roofs fade to 30 % */
  faded: string | null;
  /** stall shutters are down (evening, night) */
  shutters: boolean;
  /** houses: one lot per house, with its roof tone, parapet and furniture (§3.1) */
  lots: Lots;
  /** door cell → the side that opens onto the street or court */
  facing: Map<number, Facing>;
  /** door cell of an enterable place → its sign (§3.1) */
  signs: Map<number, SignKind>;
  /** per lot: where its court keeps its hearth, jars, loom and quern */
  courtProps: (CourtProps | null)[];
}

export function buildEnv(g: Grid, season: SeasonState, faded: string | null, shutters: boolean, v = computeVariants(g), placeSigns: ReadonlyMap<string, string | null> = new Map(), lots = computeLots(g)): TileEnv {
  const n = g.w * g.h;
  const plotOf = new Int32Array(n).fill(-1);
  const plotAngle: number[] = [];
  const plotLow: boolean[] = [];
  // field plots: each connected run of field tiles is cut into plots of field size (seeded strips
  // 4-7 tiles by 3-6), each with its own furrow angle, never the same as a neighbouring plot's
  const ANGLES = [0, 0.26, 1.57, 1.31, 0.52, 2.62];
  const comp = new Int32Array(n).fill(-1);
  let comps = 0;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (cellTile(g, x, y) !== "field" || comp[idx(g, x, y)] >= 0) continue;
    const id = comps++;
    const r = rngFor(`${g.id}:plots:${x}:${y}`);
    const cw = 4 + Math.floor(r() * 4), chh = 3 + Math.floor(r() * 4), ox = Math.floor(r() * cw), oy = Math.floor(r() * chh);
    const q = [[x, y]];
    const cells: number[][] = [];
    comp[idx(g, x, y)] = id;
    while (q.length) {
      const [cx, cy] = q.pop()!;
      cells.push([cx, cy]);
      for (const d of DIRS4) {
        const nx = cx + d.x, ny = cy + d.y;
        if (cellTile(g, nx, ny) === "field" && comp[idx(g, nx, ny)] < 0) {
          comp[idx(g, nx, ny)] = id;
          q.push([nx, ny]);
        }
      }
    }
    const sub = new Map<string, number>();
    cells.sort((a2, b2) => a2[1] - b2[1] || a2[0] - b2[0]);
    for (const [cx, cy] of cells) {
      const key = `${Math.floor((cx + ox) / cw)}:${Math.floor((cy + oy) / chh)}`;
      let pid = sub.get(key);
      if (pid === undefined) {
        pid = plotAngle.length;
        sub.set(key, pid);
        plotAngle.push(NaN);
        plotLow.push(rngFor(`${g.id}:plotlow:${key}:${id}`)() < 0.55);
      }
      plotOf[idx(g, cx, cy)] = pid;
    }
  }
  // angles, in reading order, avoiding every neighbouring plot's
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const pid = plotOf[idx(g, x, y)];
    if (pid < 0 || !Number.isNaN(plotAngle[pid])) continue;
    const near = new Set<number>();
    for (let yy = 0; yy < g.h; yy++) for (let xx = 0; xx < g.w; xx++) {
      if (plotOf[idx(g, xx, yy)] !== pid) continue;
      for (const d of DIRS4) {
        const nx = xx + d.x, ny = yy + d.y;
        if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
        const o = plotOf[idx(g, nx, ny)];
        if (o >= 0 && o !== pid && !Number.isNaN(plotAngle[o])) near.add(plotAngle[o]);
      }
    }
    const r = rngFor(`${g.id}:plot:${x}:${y}`);
    const start = Math.floor(r() * ANGLES.length);
    let a = ANGLES[start];
    for (let k = 0; k < ANGLES.length; k++) { a = ANGLES[(start + k) % ANGLES.length]; if (!near.has(a)) break; }
    plotAngle[pid] = a;
  }
  // the ziggurat: the largest solid block of temple wall at least 6 × 5 tiles
  let zig: Rect | null = null;
  const zigCells = new Set<number>();
  for (let y = 0; y < g.h && !zig; y++) for (let x = 0; x < g.w && !zig; x++) {
    if (cellTile(g, x, y) !== "temple_wall") continue;
    let w = 0;
    while (cellTile(g, x + w, y) === "temple_wall") w++;
    let h = 0;
    while ([...Array(w).keys()].every((k) => cellTile(g, x + k, y + h) === "temple_wall")) h++;
    // shrink width while the block's rows are not solid
    if (w >= 6 && h >= 5 && w <= 20) {
      // require a non-wall row above and below (so a long wall line is not taken)
      const solidLeft = cellTile(g, x - 1, y + 1) !== "temple_wall" && cellTile(g, x + w, y + 1) !== "temple_wall";
      if (solidLeft) zig = { x0: x, y0: y, x1: x + w - 1, y1: y + h - 1 };
    }
  }
  if (zig) for (let y = zig.y0; y <= zig.y1; y++) for (let x = zig.x0; x <= zig.x1; x++) zigCells.add(idx(g, x, y));
  const facing = new Map<number, Facing>();
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (cellTile(g, x, y) !== "door") continue;
    const f = doorFacing(g, x, y);
    if (f) facing.set(idx(g, x, y), f);
  }
  const signs = new Map<number, SignKind>();
  // §3.1: the door sign is the place's `sign` in the content bundle; null means no sign
  // a door shared by the place behind it and a place in the street before it shows the inside one's sign
  for (const pi of [...g.places.values()].sort((a, b) => (b.region.length > 1 ? 1 : 0) - (a.region.length > 1 ? 1 : 0))) {
    if (pi.door && signs.has(idx(g, pi.door.x, pi.door.y))) continue;
    const s = placeSigns.get(pi.id) ?? null;
    if (pi.door && s && (SIGN_KINDS as readonly string[]).includes(s)) signs.set(idx(g, pi.door.x, pi.door.y), s as SignKind);
  }
  const env: TileEnv = { g, v, season, wealth: districtWealth(g.id), plotOf, plotAngle, plotLow, zig, zigCells, faded, shutters, lots, facing, signs, courtProps: [] };
  env.courtProps = lots.lots.map((l) => (l.court.length || l.well.length ? courtProps(env, l) : null));
  return env;
}

/** Jittered grid vertex in px; the map border is left straight so the map edge has no gaps. */
export function V(e: TileEnv, vx: number, vy: number): [number, number] {
  if (vx <= 0 || vy <= 0 || vx >= e.g.w || vy >= e.g.h) return [vx * T, vy * T];
  const [dx, dy] = vertexJitter(e.g.id, vx, vy);
  return [vx * T + dx, vy * T + dy];
}

/** Jittered mid-point of a tile edge (vx2, vy2 in half tiles). */
export function M(e: TileEnv, vx2: number, vy2: number): [number, number] {
  const onBorder = vx2 <= 0 || vy2 <= 0 || vx2 >= e.g.w * 2 || vy2 >= e.g.h * 2;
  if (onBorder) return [(vx2 * T) / 2, (vy2 * T) / 2];
  const [dx, dy] = midJitter(e.g.id, vx2, vy2);
  // a mid-point only moves across its edge
  const horizontal = vy2 % 2 === 0;
  return horizontal ? [(vx2 * T) / 2, (vy2 * T) / 2 + dy] : [(vx2 * T) / 2 + dx, (vy2 * T) / 2];
}

/** The tile's outline as 8 jittered points (corners and edge mid-points), clockwise from top-left. */
export function tilePoly(e: TileEnv, x: number, y: number, dy = 0): number[] {
  const p = [
    V(e, x, y), M(e, 2 * x + 1, 2 * y), V(e, x + 1, y), M(e, 2 * x + 2, 2 * y + 1),
    V(e, x + 1, y + 1), M(e, 2 * x + 1, 2 * y + 2), V(e, x, y + 1), M(e, 2 * x, 2 * y + 1),
  ];
  return p.flatMap(([a, b]) => [a, b + dy]);
}

/** One edge of the tile (0 north, 1 east, 2 south, 3 west) as 3 jittered points. */
export function tileEdge(e: TileEnv, x: number, y: number, side: number, dy = 0): number[] {
  const P = tilePoly(e, x, y, dy);
  const at = (k: number) => [P[(k % 8) * 2], P[(k % 8) * 2 + 1]];
  return [...at(side * 2), ...at(side * 2 + 1), ...at(side * 2 + 2)];
}
