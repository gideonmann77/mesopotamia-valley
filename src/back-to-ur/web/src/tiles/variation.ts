// Seeded variation (docs/client/README.md §2.4, C1, C2). Each tile kind has a variant signature:
// a short tuple of the choices made for it. If a tile's signature equals that of its west or
// north neighbour of the same kind, the next variant in sequence is taken, so no two
// orthogonally adjacent tiles of the same kind are identical. Edges are jittered at every grid
// vertex by 0.5-2 px so no straight edge reads as ruled. Pure.

import { cellTile, idx, type Grid } from "../map/grid.ts";
import { fnv1a, irange, mulberry32, variantRng, type Rand } from "../rng.ts";

/** Number of options per choice, per tile kind (the signature's dimensions). */
export const SIGNATURE_DIMS: Record<string, readonly number[]> = {
  wall: [6, 5, 2, 4], // break profile, scar position, bond, gully
  rampart: [5, 4, 3], // hatch angle, heap placement, footpath
  rubble: [5, 3, 4], // heap shape, count (2-4), basket (0 = basket)
  street: [4, 8, 25, 6], // marks (3-6), mark layout, refuse heap (0 = heap), patch
  alley: [4, 8, 12, 6],
  house_wall: [18, 2, 5, 5], // baked courses (index into the district range), bond offset, crack, stain
  door: [3, 2, 2, 3], // arch height, leaf open, pivot side, threshold
  courtyard: [6, 6, 4], // missing brick, cracked brick, pots
  water: [8, 4], // ripple phase, bank reeds
  quay: [4, 6, 3], // post spacing, cargo, stain
  field: [6, 6], // edge jitter set, tufts (furrow angle is per plot)
  palm: [4, 5, 5, 3], // height, lean, frond count (7-11), crown turn
  reed: [6, 4, 3], // clump size, plumes, lean
  shrine: [3, 2, 2], // guardians (left, right, both), lamp niche, step count
  temple_wall: [3, 4, 2], // recess depth, stain, buttress phase
  temple_court: [4, 4, 3], // mat direction, sheen, base
  stela: [3, 3, 2], // slab height, relief, base
  well: [4, 2, 3], // jar position, rope side, rim stones
  oven: [3, 3, 2], // size, crack, ash
  roof: [4, 4, 4, 3], // mat pattern, stair corner, patch, edge wear
  bridge: [3, 4, 2], // plank count, knots, rail side
  open: [6, 5, 30], // patches, tufts, goat (0 = goat)
  stall: [6, 3, 2], // goods, shutter, bench
  unknown: [1],
};

export const VARIED_KINDS: ReadonlySet<string> = new Set(Object.keys(SIGNATURE_DIMS).filter((k) => k !== "unknown"));

export interface Variants {
  /** per cell: the signature as a string ("" for unvaried kinds) */
  sig: string[];
  /** per cell: the choices (same as the signature tuple) */
  choice: number[][];
  /** per cell: the variant sequence number taken */
  bump: number[];
}

const choicesFor = (dims: readonly number[], r: Rand) => dims.map((n) => irange(r, 0, n - 1));

export function computeVariants(g: Grid): Variants {
  const n = g.w * g.h;
  const sig: string[] = new Array(n).fill("");
  const choice: number[][] = new Array(n).fill(null).map(() => []);
  const bump: number[] = new Array(n).fill(0);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const kind = cellTile(g, x, y);
    const dims = SIGNATURE_DIMS[kind];
    if (!dims || !VARIED_KINDS.has(kind)) continue;
    const i = idx(g, x, y);
    const west = x > 0 && cellTile(g, x - 1, y) === kind ? sig[idx(g, x - 1, y)] : null;
    const north = y > 0 && cellTile(g, x, y - 1) === kind ? sig[idx(g, x, y - 1)] : null;
    for (let b = 0; b < 64; b++) {
      const c = choicesFor(dims, variantRng(g.id, x, y, kind, b));
      const s = c.join(".");
      if (s !== west && s !== north) {
        sig[i] = s;
        choice[i] = c;
        bump[i] = b;
        break;
      }
    }
  }
  return { sig, choice, bump };
}

/** The free-form generator for a cell's drawing details, after its signature choices. */
export const detailRng = (g: Grid, v: Variants, x: number, y: number, kind: string, salt = "d") =>
  variantRng(g.id, x, y, `${kind}:${salt}`, v.bump[idx(g, x, y)]);

/** Jitter of the grid vertex (vx, vy) in px: each axis ±(0.5-2), shared by every edge using it. */
export function vertexJitter(districtId: string, vx: number, vy: number): [number, number] {
  const r = mulberry32(fnv1a(`${districtId}:v:${vx}:${vy}`));
  const a = 0.5 + r() * 1.5, b = 0.5 + r() * 1.5;
  return [r() < 0.5 ? -a : a, r() < 0.5 ? -b : b];
}

/** Jitter of an edge's mid-point between two vertices (segments are half a tile). */
export function midJitter(districtId: string, vx2: number, vy2: number): [number, number] {
  return vertexJitter(districtId, vx2 + 1000, vy2 + 1000);
}
