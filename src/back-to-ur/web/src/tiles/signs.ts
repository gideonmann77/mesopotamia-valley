// Doors are visible and marked (docs/client/README.md §3.1): which way a door opens onto the
// street, the small sign of what an enterable place is (drawn in the world's own terms), and the
// places whose name is offered when the player is within two tiles. Which sign a door carries is
// the place's `sign` in the content bundle (engine §3.2). Pure.

import { T } from "../map/camera.ts";
import { cellTile, DIRS4, idx, type Grid, type Pt } from "../map/grid.ts";

export type Facing = "N" | "S" | "E" | "W";

export const SIGN_KINDS = [
  "beer_jar", // tavern: a beer jar with drinking straws
  "balance", // merchant, toll: a balance hung by the door
  "tablet", // school: a clay tablet set in the wall
  "guardian", // chapel: the painted red bull-man guardian
  "loaves", // cook-shop: loaves on the hatch sill
  "copper", // coppersmith: a copper vessel and axe-head hung up
  "crescent", // temple of the moon god and his household: a crescent standard
  "reed_post", // other temples and courts: a reed-bundle post with streamers
  "jars", // storehouse: sealed storage jars
  "halter", // yard: a tethering post with a halter
  "bricks", // mason: a stack of baked bricks and a mould
  "shield", // guard post: a tall reed shield and an axe
  "liver", // diviner: a clay liver model on a peg
  "house", // a dwelling: a water jar by the threshold and a rolled reed screen
] as const;
export type SignKind = (typeof SIGN_KINDS)[number];

const OUTSIDE = new Set(["street", "alley", "open", "quay", "temple_court", "palm", "field", "rubble", "rampart", "bridge", "reed"]);

/** The side of a door that opens onto the street (or a court), south first when it has two. */
export function doorFacing(g: Grid, x: number, y: number): Facing | null {
  const own = g.regionOf[idx(g, x, y)];
  const dirs: [Facing, number, number][] = [["S", 0, 1], ["N", 0, -1], ["E", 1, 0], ["W", -1, 0]];
  const place = [...g.places.values()].find((p) => p.door && p.door.x === x && p.door.y === y) ?? null;
  const inside = (nx: number, ny: number) => !!place && place.region.includes(idx(g, nx, ny));
  for (const [f, dx, dy] of dirs) if (OUTSIDE.has(cellTile(g, x + dx, y + dy)) && !inside(x + dx, y + dy)) return f;
  for (const [f, dx, dy] of dirs) {
    if (cellTile(g, x + dx, y + dy) !== "courtyard" || inside(x + dx, y + dy)) continue;
    if (own && g.regionOf[idx(g, x + dx, y + dy)] === own) continue;
    return f;
  }
  return null;
}

export interface NearPlace { id: string; dist: number; /** world px above the door (or the open place) */ anchor: Pt }

/** Places whose door (or open ground) is within `range` tiles of the player, nearest first. */
export function placesNear(g: Grid, at: Pt, range = 2): NearPlace[] {
  const out: NearPlace[] = [];
  for (const p of g.places.values()) {
    const c = p.door ?? p.at;
    const dist = Math.max(Math.abs(c.x - at.x), Math.abs(c.y - at.y));
    if (dist > range) continue;
    out.push({ id: p.id, dist, anchor: { x: (c.x + 0.5) * T, y: c.y * T - (p.door ? 20 : 8) } });
  }
  return out.sort((a, b) => a.dist - b.dist || a.id.localeCompare(b.id));
}

export interface NameLabel { id: string; text: string; x: number; y: number }

/**
 * The names the UI shows for places within reach (§3.1: the place's name appears when the player
 * is within two tiles). The canvas draws no text (§10), so this hands the DOM layer screen points:
 * `project` maps world px to screen px (the game's own `project`), `nameOf` gives the display
 * name. Nearest first, at most `max`, none overlapping a nearer one, and never the place already
 * named by the interaction prompt (`skip`).
 */
export function nameLabels(
  g: Grid, at: Pt, project: (wx: number, wy: number) => { x: number; y: number }, nameOf: (id: string) => string,
  opts: { range?: number; max?: number; skip?: string | null } = {},
): NameLabel[] {
  const out: NameLabel[] = [];
  for (const n of placesNear(g, at, opts.range ?? 2)) {
    if (n.id === opts.skip) continue;
    const s = project(n.anchor.x, n.anchor.y - 14);
    if (out.some((o) => Math.abs(o.x - s.x) < 110 && Math.abs(o.y - s.y) < 22)) continue;
    out.push({ id: n.id, text: nameOf(n.id), x: s.x, y: s.y });
    if (out.length >= (opts.max ?? 3)) break;
  }
  return out;
}

/** The street tile in front of a door, and the side the sign stands on. */
export function signSpot(g: Grid, door: Pt): { front: Pt; facing: Facing } | null {
  const f = doorFacing(g, door.x, door.y);
  if (!f) return null;
  const d = DIRS4[["N", "E", "S", "W"].indexOf(f)];
  return { front: { x: door.x + d.x, y: door.y + d.y }, facing: f };
}
