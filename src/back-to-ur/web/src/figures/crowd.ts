// Where each person stands (docs/client/README.md §2.8 "Crowding"): the view puts everyone on a
// spot's tile, before a place's door (`at_door`), inside a place, or at an open place; the client
// gives each one tile so that no two stand on one tile and nobody stands on a door, an exit or a
// place's letter (where the player comes in). A spot taken twice, a door waited at by several, or
// a busy open place spills to the nearest free tiles. Deterministic: the same view gives the same
// tiles. A figure in the player's way steps aside (`asideTile`). Pure.

import { canWalk, cellAt, idx, type Grid, type Pt } from "../map/grid.ts";
import { findPath } from "../map/path.ts";
import { rngFor } from "../rng.ts";

export interface CrowdEntry { id: string; place: string | null; at_door: boolean; spot: string | null; x: number | null; y: number | null }
export interface Placed {
  tile: Pt;
  /** inside a building: seen only when the player is in the same place */
  room: string | null;
}

/** Tiles nobody stands on: doors, exits and the letters of places (where the player comes in). */
function reserved(g: Grid): Set<number> {
  const out = new Set<number>();
  for (const p of g.places.values()) {
    out.add(idx(g, p.at.x, p.at.y));
    if (p.door) out.add(idx(g, p.door.x, p.door.y));
  }
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (cellAt(g, x, y)?.exit) out.add(idx(g, x, y));
  return out;
}

/** Breadth-first from a tile to the nearest tile `ok` accepts (the start itself first). */
function nearest(g: Grid, from: Pt, ok: (x: number, y: number) => boolean, pass: (x: number, y: number) => boolean, limit = 400): Pt | null {
  const seen = new Set<number>([idx(g, from.x, from.y)]);
  const q: Pt[] = [from];
  for (let n = 0; q.length && n < limit; n++) {
    const p = q.shift()!;
    if (ok(p.x, p.y)) return p;
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const nx = p.x + dx, ny = p.y + dy;
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h || seen.has(idx(g, nx, ny))) continue;
      seen.add(idx(g, nx, ny));
      if (pass(nx, ny)) q.push({ x: nx, y: ny });
    }
  }
  return null;
}

/**
 * One tile per person. Order: people at spots (their own tile first), then those waiting at doors,
 * then those at open places, then those inside buildings; within each, by id. People inside a
 * building take its free floor nearest its letter, every other tile first, so a room reads as
 * people standing apart.
 */
export function placeCrowd(g: Grid, people: readonly CrowdEntry[], _inside: string | null): Map<string, Placed> {
  const out = new Map<string, Placed>();
  const res = reserved(g);
  const taken = new Set<number>();
  const fronts = new Set([...g.places.values()].filter((p) => p.door).map((p) => idx(g, p.front.x, p.front.y)));
  const street = (x: number, y: number) => canWalk(g, x, y, null) && !res.has(idx(g, x, y));
  const free = (x: number, y: number) => street(x, y) && !taken.has(idx(g, x, y));
  // a door's front is kept for whoever waits at that door; others stand clear of it
  const clear = (x: number, y: number) => free(x, y) && !fronts.has(idx(g, x, y));
  const passable = (x: number, y: number) => !!cellAt(g, x, y) && (cellAt(g, x, y)!.walk !== "no" || !!g.regionOf[idx(g, x, y)]);
  const take = (id: string, t: Pt | null, room: string | null = null) => {
    if (!t) return;
    taken.add(idx(g, t.x, t.y));
    out.set(id, { tile: { x: t.x, y: t.y }, room });
  };
  const by = (a: CrowdEntry, b: CrowdEntry) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const spots = people.filter((p) => p.spot && p.x !== null && p.y !== null).sort(by);
  const doors = people.filter((p) => !out.has(p.id) && !p.spot && p.at_door && p.place && g.places.has(p.place)).sort(by);
  const rest = people.filter((p) => !p.spot && !p.at_door && p.place && g.places.has(p.place)).sort(by);
  const open = rest.filter((p) => !g.places.get(p.place!)!.door);
  const rooms = rest.filter((p) => !!g.places.get(p.place!)!.door);

  for (const p of spots) {
    const s = { x: p.x!, y: p.y! };
    take(p.id, clear(s.x, s.y) ? s : nearest(g, s, clear, passable));
  }
  for (const p of doors) {
    const f = g.places.get(p.place!)!.front;
    take(p.id, free(f.x, f.y) ? f : nearest(g, f, clear, passable));
  }
  for (const p of open) {
    const pi = g.places.get(p.place!)!;
    take(p.id, nearest(g, pi.at, clear, passable));
  }
  const perRoom = new Map<string, Pt[]>();
  for (const p of rooms) {
    const pi = g.places.get(p.place!)!;
    let tiles = perRoom.get(pi.id);
    if (!tiles) {
      const all = pi.region
        .map((i) => ({ x: i % g.w, y: Math.floor(i / g.w) }))
        .filter((t) => !res.has(idx(g, t.x, t.y)) && canWalk(g, t.x, t.y, pi.id))
        .sort((a, b) => Math.max(Math.abs(a.x - pi.at.x), Math.abs(a.y - pi.at.y)) - Math.max(Math.abs(b.x - pi.at.x), Math.abs(b.y - pi.at.y)) || a.y - b.y || a.x - b.x);
      // every other tile first, then the ones between
      tiles = [...all.filter((_, i) => i % 2 === 0), ...all.filter((_, i) => i % 2 === 1)];
      perRoom.set(pi.id, tiles);
    }
    const t = tiles.find((x) => !taken.has(idx(g, x.x, x.y))) ?? pi.at;
    take(p.id, t, pi.id);
  }
  return out;
}

/**
 * A free walkable neighbour for someone the player is walking into (§2.8 "Figures yield to the
 * player"): orthogonal first, then diagonal, never a tile in `avoid` (the player's tile and the
 * next steps of his way), a taken tile, a door or an exit.
 */
export function asideTile(g: Grid, from: Pt, taken: ReadonlySet<number>, avoid: readonly Pt[], inside: string | null): Pt | null {
  const res = reserved(g);
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = from.x + dx, y = from.y + dy;
    if (!canWalk(g, x, y, inside) || res.has(idx(g, x, y)) || taken.has(idx(g, x, y))) continue;
    if (avoid.some((a) => a.x === x && a.y === y)) continue;
    return { x, y };
  }
  return null;
}

/**
 * The festival's processional way (§2.10): in the precinct from the Gate of Nanna to the great
 * court of Nanna and back; in the old quarter, there and back between the two street tiles
 * farthest apart along its main way (seeded by the district, never by the game). Null when none.
 */
export function processionLoop(g: Grid): Pt[] | null {
  const a = g.places.get("place.gate_of_nanna"), b = g.places.get("place.nanna_great_court");
  const loop = (from: Pt, to: Pt) => {
    const there = findPath(g, from, to, null, 6000);
    return there && there.length > 6 ? [from, ...there, ...[...there].reverse().slice(1)] : null;
  };
  if (a && b) return loop(a.at, b.at);
  const streets: Pt[] = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if ((cellAt(g, x, y)?.tile === "street") && canWalk(g, x, y, null) && !cellAt(g, x, y)?.letter) streets.push({ x, y });
  if (streets.length < 2) return null;
  const r = rngFor(`${g.id}:procession`);
  const s0 = streets[Math.floor(r() * streets.length)];
  let far = s0, fd = -1;
  for (const s of streets) { const d = Math.abs(s.x - s0.x) + Math.abs(s.y - s0.y); if (d > fd && d < 26) { fd = d; far = s; } }
  return loop(s0, far);
}
