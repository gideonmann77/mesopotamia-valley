// District maps (docs/client/README.md §2.5, engine §3.1, world districts.md): parse the ASCII
// map with the shared legend and the district's own letters and digits; walkability; places
// with their door, region and the street tile in front of the door. Pure.

import type { District, DistrictExit, Legend, Walk } from "../../../engine/types/content.ts";

export interface Pt { x: number; y: number }

export interface Cell {
  ch: string;
  /** the tile id the cell is drawn as */
  tile: string;
  walk: Walk;
  /** the place whose letter stands here */
  letter: string | null;
  exit: DistrictExit | null;
}

export interface PlaceInfo {
  id: string;
  letter: string;
  at: Pt;
  /** the door orthogonally next to the letter, or null for an open place */
  door: Pt | null;
  /** the walkable tile outside the door (where an `at_door` person stands), or the letter itself */
  front: Pt;
  /** cell indices of the place's floor (letter, rooms and courts behind its door) */
  region: number[];
}

export interface Grid {
  id: string;
  name: string;
  w: number;
  h: number;
  cells: Cell[];
  places: Map<string, PlaceInfo>;
  /** cell index → place id for the region of a lettered building */
  regionOf: (string | null)[];
  exits: DistrictExit[];
}

export const idx = (g: Grid, x: number, y: number) => y * g.w + x;
export const inBounds = (g: Grid, x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h;
export const cellAt = (g: Grid, x: number, y: number): Cell | null => (inBounds(g, x, y) ? g.cells[idx(g, x, y)] : null);
/** The drawn tile id, "void" outside the map. */
export const cellTile = (g: Grid, x: number, y: number) => cellAt(g, x, y)?.tile ?? "void";

export const DIRS4: readonly Pt[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

/** Open walkable ground of the streets: a room or court that touches it is not closed behind a door. */
const OPEN_GROUND = ["street", "alley", "quay", "bridge", "open", "field", "palm", "rampart", "rubble", "reed"];

const GROUND_FOR_MARKERS = new Set(["street", "alley", "courtyard", "roof", "quay", "bridge", "temple_court", "field", "palm", "open", "rampart", "rubble", "reed"]);

export function parseDistrict(d: District, legend: Legend): Grid {
  const h = d.map.length;
  const w = Math.max(...d.map.map((r) => [...r].length));
  const exitsByDigit = new Map(d.exits.map((e) => [e.digit, e]));
  const cells: Cell[] = [];
  for (let y = 0; y < h; y++) {
    const row = [...d.map[y]];
    for (let x = 0; x < w; x++) {
      const ch = row[x] ?? " ";
      const leg = legend[ch];
      if (leg) cells.push({ ch, tile: leg.tile, walk: leg.walk, letter: null, exit: null });
      else if (d.places[ch]) cells.push({ ch, tile: "", walk: "yes", letter: d.places[ch], exit: null });
      else if (exitsByDigit.has(ch)) cells.push({ ch, tile: "", walk: "yes", letter: null, exit: exitsByDigit.get(ch)! });
      // §2.5: an unknown id is drawn as earth-trodden (and fails the coverage test)
      else cells.push({ ch, tile: "unknown", walk: "no", letter: null, exit: null });
    }
  }
  const g: Grid = { id: d.id, name: d.name, w, h, cells, places: new Map(), regionOf: new Array(w * h).fill(null), exits: d.exits };

  // Letters and digits are drawn as the ground they stand on: the commonest ground among their
  // orthogonal neighbours (world legend: "drawn as the tile it stands on"); street if none.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = cells[y * w + x];
    if (c.tile) continue;
    if (c.exit?.mode === "boat") { c.tile = "quay"; continue; }
    const count = new Map<string, number>();
    for (const dd of DIRS4) {
      const n = cellAt(g, x + dd.x, y + dd.y);
      if (n && n.tile && GROUND_FOR_MARKERS.has(n.tile)) count.set(n.tile, (count.get(n.tile) ?? 0) + 1);
    }
    let best = "street", bc = 0;
    for (const [k, v] of count) if (v > bc || (v === bc && k === "street")) { best = k; bc = v; }
    // §2.5: a letter standing inside an open court (three or more of its four neighbours court
    // ground) is drawn as that court's ground; the place is marked by its door and sign (#24)
    const courts = (count.get("temple_court") ?? 0) + (count.get("courtyard") ?? 0);
    if (c.letter && courts >= 3) { c.tile = (count.get("temple_court") ?? 0) >= (count.get("courtyard") ?? 0) ? "temple_court" : "courtyard"; continue; }
    // a letter beside a door is inside a building: its floor is roof or court only; a letter with
    // street on its other sides stands outside the door (an open place at a gate) and keeps the street
    const besideDoor = DIRS4.some((dd) => cellAt(g, x + dd.x, y + dd.y)?.tile === "door");
    const streetSide = OPEN_GROUND.some((k) => (count.get(k) ?? 0) > 0);
    if (c.letter && besideDoor && !streetSide && best !== "courtyard" && best !== "roof") best = count.has("courtyard") ? "courtyard" : "roof";
    c.tile = best;
  }

  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = cells[y * w + x];
    if (!c.letter) continue;
    const at = { x, y };
    let door: Pt | null = null;
    for (const dd of DIRS4) if (cellAt(g, x + dd.x, y + dd.y)?.tile === "door") { door = { x: x + dd.x, y: y + dd.y }; break; }
    let region = [y * w + x];
    let front: Pt = at;
    if (door) {
      // the floor behind the door: flood over roof and court tiles, never through walls or doors
      const seen = new Set<number>([y * w + x]);
      const q: Pt[] = [at];
      while (q.length) {
        const p = q.pop()!;
        for (const dd of DIRS4) {
          const nx = p.x + dd.x, ny = p.y + dd.y;
          const n = cellAt(g, nx, ny);
          if (!n || seen.has(ny * w + nx)) continue;
          if ((n.tile === "roof" || n.tile === "courtyard" || n.tile === "temple_court") && !n.exit && !n.letter) {
            seen.add(ny * w + nx);
            q.push({ x: nx, y: ny });
          }
        }
      }
      // a floor that runs out onto open ground other than through the door is not behind it: the
      // letter stands on the street side of the door (the Gate of Nanna before the ziggurat's door)
      // and is an open place there, with no region of its own; so is a court that holds another
      // place's door, which anyone may cross to reach it
      const leaks = [...seen].some((i) => DIRS4.some((dd) => {
        const nx = (i % w) + dd.x, ny = Math.floor(i / w) + dd.y;
        const n = cellAt(g, nx, ny);
        if (!n || seen.has(ny * w + nx) || (nx === door!.x && ny === door!.y)) return false;
        // another place's door in this court makes it shared ground (Ningal's temple in the Gipar court)
        return OPEN_GROUND.includes(n.tile) || !!n.exit || n.tile === "door";
      }));
      if (leaks) {
        g.places.set(c.letter, { id: c.letter, letter: c.ch, at, door: null, front: at, region });
        continue;
      }
      region = [...seen].sort((a, b) => a - b);
      const ddx = door.x - x, ddy = door.y - y;
      const out = { x: door.x + ddx, y: door.y + ddy };
      front = cellAt(g, out.x, out.y) ? out : door;
      for (const i of region) g.regionOf[i] = c.letter;
    }
    g.places.set(c.letter, { id: c.letter, letter: c.ch, at, door, front, region });
  }
  return g;
}

/** Can the player stand on (x, y)? `inside` is the place the player has entered, if any. */
export function canWalk(g: Grid, x: number, y: number, inside: string | null): boolean {
  const c = cellAt(g, x, y);
  if (!c) return false;
  const owner = g.regionOf[idx(g, x, y)];
  if (owner) return owner === inside;
  if (c.walk === "yes" || c.walk === "slow") return true;
  return false;
}

/**
 * Where the n-th person inside a room stands (§7 shot 3: the player who walks in meets them).
 * The player enters on the place's letter tile; people take the room's walkable tiles nearest
 * to it, in order, never the letter tile itself or the door.
 */
export function roomSpot(g: Grid, placeId: string, n: number): { x: number; y: number } | null {
  const pi = g.places.get(placeId);
  if (!pi) return null;
  const tiles = pi.region
    .map((i) => ({ x: i % g.w, y: Math.floor(i / g.w) }))
    .filter((t) => !(t.x === pi.at.x && t.y === pi.at.y) && !(pi.door && t.x === pi.door.x && t.y === pi.door.y) && canWalk(g, t.x, t.y, placeId))
    .sort((a, b) => Math.max(Math.abs(a.x - pi.at.x), Math.abs(a.y - pi.at.y)) - Math.max(Math.abs(b.x - pi.at.x), Math.abs(b.y - pi.at.y)) || a.y - b.y || a.x - b.x);
  if (!tiles.length) return { x: pi.at.x, y: pi.at.y };
  // spread people out: every other tile, wrapping
  return tiles[(n * 2) % tiles.length];
}

/**
 * One step of the player (§6). Inside a place he walks only its rooms and its door; stepping
 * from the door onto the street outside leaves the place (`leave`). Outside, the street and open
 * ground are walkable and buildings are not (their doors are entered by the prompt).
 */
export function stepKind(g: Grid, inside: string | null, from: { x: number; y: number }, to: { x: number; y: number }): "walk" | "leave" | "blocked" {
  if (!inside) return canWalk(g, to.x, to.y, null) ? "walk" : "blocked";
  const pi = g.places.get(inside);
  const door = pi?.door ?? null;
  const isDoor = (p: { x: number; y: number }) => !!door && door.x === p.x && door.y === p.y;
  if (isDoor(to) || g.regionOf[idx(g, to.x, to.y)] === inside) return canWalk(g, to.x, to.y, inside) || isDoor(to) ? "walk" : "blocked";
  if (isDoor(from) && canWalk(g, to.x, to.y, null)) return "leave";
  return "blocked";
}

/** Step cost for paths: slow tiles cost double. */
export const stepCost = (g: Grid, x: number, y: number) => (cellAt(g, x, y)?.walk === "slow" ? 2 : 1);

/** The place that owns a door tile, if any. */
export function placeOfDoor(g: Grid, x: number, y: number): PlaceInfo | null {
  for (const p of g.places.values()) if (p.door && p.door.x === x && p.door.y === y) return p;
  return null;
}
