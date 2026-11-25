// Houses as houses (docs/client/README.md §3.1): the solid mass of house walls and roofed rooms is
// split into lots, one per house. A lot is the rooms and court of one house (a place's region, or
// an unnamed house's rooms) with the walls round it; solid blocks of wall that hold no drawn room
// are the roofs of unnamed neighbours, cut into lots of a few tiles. Each lot gets its own roof
// tone, parapet height and roof furniture, chosen so that no two adjoining lots share a tone or
// their main piece of furniture. Seeded from the district id and tile coordinates only. Pure.

import { cellTile, DIRS4, idx, type Grid } from "../map/grid.ts";
import { mixT, type Colour } from "../palette.ts";
import { rngFor, type Rand } from "../rng.ts";

export type RoofFinish = "mud" | "whitewash" | "weathered" | "patched";

/** Roof tops, light and dry so they stand clear of the darker street earth (§3.1). */
export const ROOF_TONES: readonly { finish: RoofFinish; colour: Colour }[] = [
  { finish: "mud", colour: mixT("mudbrick", "dust", 0.3) },
  { finish: "mud", colour: mixT("mudbrick", "reed-dry", 0.3) },
  { finish: "mud", colour: mixT("dust", "mudbrick", 0.45) },
  { finish: "whitewash", colour: mixT("whitewash", "dust", 0.14) },
  { finish: "whitewash", colour: mixT("wool-cream", "whitewash", 0.4) },
  { finish: "weathered", colour: mixT("whitewash-smoked", "mudbrick-shade", 0.38) },
  { finish: "weathered", colour: mixT("whitewash-smoked", "mudbrick", 0.6) },
  { finish: "patched", colour: mixT("mudbrick", "mudbrick-shade", 0.18) },
];

export const ROOF_THINGS = ["mats", "dates", "jars", "ladder", "washing", "platform", "dung", "reeds", "grinding", "doves"] as const;
export type RoofThing = (typeof ROOF_THINGS)[number];

export interface Lot {
  id: number;
  /** the place whose rooms the lot holds, if lettered */
  place: string | null;
  /** house-wall, roof and door tiles drawn as this lot's roof mass */
  tiles: number[];
  /** court tiles open to the sky inside the lot */
  court: number[];
  /** a one-tile garden or boundary wall, drawn as a plain wall cap without furniture */
  thin: boolean;
  /** index into ROOF_TONES */
  tone: number;
  /** parapet height in px (1-3) */
  parapet: number;
  /** roof furniture, main piece first */
  things: RoofThing[];
  /** the tile its main furniture stands on, -1 for none */
  thingAt: number;
  /** the tiles of every piece of furniture, parallel to `things` */
  thingTiles: number[];
  /** tiles of a small open court cut into an unnamed house's roof (it has no court on the map) */
  well: number[];
  /** a stair head or ladder hatch tile, -1 for none */
  stairAt: number;
  /** 0 (poor) - 1 (rich): baked footing courses and whitewash */
  rich: number;
}

export interface Lots {
  /** per cell: its lot, -1 for none (courts are not part of the roof mass) */
  lotOf: Int32Array;
  /** per cell: 1 where an unnamed house's light-well opens in its roof */
  wellAt: Uint8Array;
  /** per cell: the lot whose court it is, -1 for none */
  courtOf: Int32Array;
  lots: Lot[];
}

const WEALTH: Record<string, number> = {
  "district.karum": 0.45, "district.rampart": 0.2, "district.old_quarter": 0.55,
  "district.clergy_quarter": 0.9, "district.precinct": 1, "district.fields": 0.75,
};
export const districtWealth = (id: string) => WEALTH[id] ?? 0.5;

/**
 * A place letter standing in a temple court behind a temple door is parsed as a roofed room (the
 * parser only knows rooms and courts inside buildings); it is court ground, not a house roof.
 */
export function isLoneRoof(g: Grid, x: number, y: number): boolean {
  const c = g.cells[idx(g, x, y)];
  if (!c || c.tile !== "roof" || !c.letter) return false;
  return !DIRS4.some((d) => { const k = cellTile(g, x + d.x, y + d.y); return k === "house_wall" || k === "roof" || k === "courtyard"; });
}

/** Is (x, y) part of a house mass (walls, rooms and their doors)? */
export function isHouseMass(g: Grid, x: number, y: number): boolean {
  const k = cellTile(g, x, y);
  if (k === "house_wall") return true;
  if (k === "roof") return !isLoneRoof(g, x, y);
  if (k !== "door") return false;
  for (const d of DIRS4) {
    const n = cellTile(g, x + d.x, y + d.y);
    if (n === "temple_wall" || n === "wall") return false;
  }
  return true;
}

const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const;

export function computeLots(g: Grid): Lots {
  const n = g.w * g.h;
  const lotOf = new Int32Array(n).fill(-1);
  const courtOf = new Int32Array(n).fill(-1);
  const lots: Lot[] = [];
  const at = (i: number) => [i % g.w, Math.floor(i / g.w)] as const;
  const wealth = districtWealth(g.id);

  // 1. cores: connected rooms and courts of one house (never crossing from one place to another)
  const seen = new Uint8Array(n);
  const coreTile = (x: number, y: number) => { const k = cellTile(g, x, y); return (k === "roof" && !isLoneRoof(g, x, y)) || k === "courtyard"; };
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const i0 = idx(g, x, y);
    if (seen[i0] || !coreTile(x, y)) continue;
    const reg = g.regionOf[i0];
    const comp: number[] = [];
    const q = [i0];
    seen[i0] = 1;
    while (q.length) {
      const i = q.pop()!;
      comp.push(i);
      const [cx, cy] = at(i);
      for (const d of DIRS4) {
        const nx = cx + d.x, ny = cy + d.y;
        if (!coreTile(nx, ny)) continue;
        const j = idx(g, nx, ny);
        if (seen[j] || g.regionOf[j] !== reg) continue;
        seen[j] = 1;
        q.push(j);
      }
    }
    // a court with no house wall round it (a threshing floor, a temple's yard) is not a house
    const housed = comp.some((i) => { const [cx, cy] = at(i); return N8.some(([dx, dy]) => isHouseMass(g, cx + dx, cy + dy) && cellTile(g, cx + dx, cy + dy) !== "roof"); })
      || comp.some((i) => cellTile(g, ...at(i)) === "roof");
    if (!housed) continue;
    comp.sort((a, b) => a - b);
    // a long run of unnamed rooms is several houses side by side: cut it every 4-6 tiles
    let x0 = g.w, x1 = 0;
    for (const i of comp) { const cx = i % g.w; x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); }
    const cutsAt: number[] = [];
    if (!reg && x1 - x0 + 1 >= 9 && !comp.some((i) => cellTile(g, ...at(i)) === "courtyard")) {
      const r = rngFor(`${g.id}:rooms:${comp[0]}`);
      for (let c = x0 + 4 + Math.floor(r() * 3); x1 - c + 1 >= 4; c += 4 + Math.floor(r() * 3)) cutsAt.push(c);
    }
    const part = (i: number) => cutsAt.filter((c) => i % g.w >= c).length;
    for (let k = 0; k <= cutsAt.length; k++) {
      const id = lots.length;
      const lot = newLot(id, reg);
      for (const i of comp) {
        if (part(i) !== k) continue;
        if (cellTile(g, ...at(i)) === "roof") { lotOf[i] = id; lot.tiles.push(i); }
        else { courtOf[i] = id; lot.court.push(i); }
      }
      lots.push(lot);
    }
  }

  // 2. walls and doors round each core go to the nearest core (8-neighbour rings, two deep)
  let frontier: number[] = [];
  for (const l of lots) for (const i of [...l.tiles, ...l.court]) frontier.push(i);
  const owner = (i: number) => (lotOf[i] >= 0 ? lotOf[i] : courtOf[i]);
  for (let ring = 0; ring < 2; ring++) {
    const next: number[] = [];
    for (const i of frontier) {
      const o = owner(i);
      const [cx, cy] = at(i);
      for (const [dx, dy] of N8) {
        const nx = cx + dx, ny = cy + dy;
        if (!isHouseMass(g, nx, ny)) continue;
        const j = idx(g, nx, ny);
        if (lotOf[j] >= 0 || courtOf[j] >= 0) continue;
        // a wall reached only diagonally on the second ring would make ragged lots: skip it
        if (ring === 1 && dx !== 0 && dy !== 0) continue;
        lotOf[j] = o;
        lots[o].tiles.push(j);
        next.push(j);
      }
    }
    frontier = next;
  }

  // 3. solid wall with no drawn room: the roofs of unnamed neighbours, cut into lots
  const rest = new Uint8Array(n);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const i0 = idx(g, x, y);
    if (rest[i0] || lotOf[i0] >= 0 || !isHouseMass(g, x, y)) continue;
    const comp: number[] = [];
    const q = [i0];
    rest[i0] = 1;
    while (q.length) {
      const i = q.pop()!;
      comp.push(i);
      const [cx, cy] = at(i);
      for (const d of DIRS4) {
        const nx = cx + d.x, ny = cy + d.y;
        if (!isHouseMass(g, nx, ny)) continue;
        const j = idx(g, nx, ny);
        if (rest[j] || lotOf[j] >= 0) continue;
        rest[j] = 1;
        q.push(j);
      }
    }
    let x0 = g.w, x1 = 0, y0 = g.h, y1 = 0;
    for (const i of comp) { const [cx, cy] = at(i); x0 = Math.min(x0, cx); x1 = Math.max(x1, cx); y0 = Math.min(y0, cy); y1 = Math.max(y1, cy); }
    const r = rngFor(`${g.id}:lots:${comp[0]}`);
    const cuts = (lo: number, hi: number, sizes: number[]) => {
      const out: number[] = [lo];
      let c = lo;
      while (true) {
        c += sizes[Math.floor(r() * sizes.length)];
        if (c > hi) break;
        // never leave a sliver of one at the end
        if (hi - c + 1 < 2) break;
        out.push(c);
      }
      return out;
    };
    const xs = cuts(x0, x1, [3, 4, 4, 5]);
    const ys = cuts(y0, y1, [2, 3, 3]);
    const cellOf = (cx: number, cy: number) => {
      let a = 0, b = 0;
      while (a + 1 < xs.length && cx >= xs[a + 1]) a++;
      while (b + 1 < ys.length && cy >= ys[b + 1]) b++;
      return `${a}:${b}`;
    };
    const parts = new Map<string, number[]>();
    for (const i of comp.sort((a, b) => a - b)) {
      const k = cellOf(...at(i));
      const list = parts.get(k) ?? [];
      list.push(i);
      parts.set(k, list);
    }
    for (const tiles of parts.values()) {
      // a single stray tile joins a lot beside it rather than standing as a house of its own
      if (tiles.length === 1) {
        const [cx, cy] = at(tiles[0]);
        const nb = DIRS4.map((d) => (cellTile(g, cx + d.x, cy + d.y) === "void" ? -1 : lotOf[idx(g, cx + d.x, cy + d.y)])).find((o) => o >= 0);
        if (nb !== undefined) { lotOf[tiles[0]] = nb; lots[nb].tiles.push(tiles[0]); continue; }
      }
      const id = lots.length;
      const lot = newLot(id, null);
      for (const i of tiles) { lotOf[i] = id; lot.tiles.push(i); }
      lots.push(lot);
    }
  }

  // 3b. a house big enough to have had one gets an open court cut into its roof (§3.1: courts are
  // open wells), at least two rows deep so its north and west inner faces and its floor show
  const wellAt = new Uint8Array(n);
  const solid = (x: number, y: number) => isHouseMass(g, x, y);
  for (const l of lots) {
    if (l.court.length || l.tiles.length < 9) continue;
    const mine = new Set(l.tiles);
    const cand = (x: number, y: number) => {
      const i = idx(g, x, y);
      if (x < 1 || y < 1 || x >= g.w - 1 || y >= g.h - 1 || !mine.has(i)) return false;
      const c = g.cells[i];
      // solid wall or an unnamed room (a named place's rooms are its interior, never cut)
      return (c.tile === "house_wall" || c.tile === "roof") && !g.regionOf[i] && !c.letter && !c.exit;
    };
    const r = rngFor(`${g.id}:well:${l.tiles[0]}`);
    const shapes: [number, number][] = l.tiles.length >= 40 ? [[4, 3], [3, 3], [3, 2], [2, 2], [1, 2]]
      : l.tiles.length >= 16 ? [[3, 2], [2, 2], [2, 3], [1, 2]] : [[2, 2], [1, 2], [2, 3]];
    let chosen: number[] | null = null;
    for (const [w, h] of shapes) {
      const fits: number[][] = [];
      for (const i0 of l.tiles) {
        const [x0, y0] = at(i0);
        const rect: number[] = [];
        let ok = true;
        for (let dy = 0; dy < h && ok; dy++) for (let dx = 0; dx < w && ok; dx++) { if (cand(x0 + dx, y0 + dy)) rect.push(idx(g, x0 + dx, y0 + dy)); else ok = false; }
        if (!ok) continue;
        // walled all round by house mass, and the house keeps a roof of its own
        const inRect = new Set(rect);
        for (const j of rect) {
          const [cx, cy] = at(j);
          for (const [dx, dy] of N8) { const k = idx(g, cx + dx, cy + dy); if (!inRect.has(k) && !solid(cx + dx, cy + dy)) ok = false; }
        }
        if (ok && l.tiles.length - rect.length >= Math.max(5, Math.ceil(l.tiles.length / 2))) fits.push(rect);
      }
      if (fits.length) { chosen = fits[Math.floor(r() * fits.length)]; break; }
    }
    if (!chosen) continue;
    l.well = chosen;
    for (const i of chosen) wellAt[i] = 1;
  }

  // 4. what each lot looks like
  for (const l of lots) {
    l.tiles.sort((a, b) => a - b);
    let bx0 = g.w, bx1 = 0, by0 = g.h, by1 = 0;
    for (const i of l.tiles) { const [cx, cy] = at(i); bx0 = Math.min(bx0, cx); bx1 = Math.max(bx1, cx); by0 = Math.min(by0, cy); by1 = Math.max(by1, cy); }
    l.thin = !l.court.length && !l.tiles.some((i) => cellTile(g, ...at(i)) === "roof") && (bx1 === bx0 || by1 === by0);
    const r = rngFor(`${g.id}:lot:${l.tiles[0] ?? l.court[0]}`);
    l.rich = Math.max(0, Math.min(1, wealth + (r() - 0.5) * 0.5 + (l.court.length >= 6 ? 0.15 : 0)));
  }
  const nbrs = neighbourLists(g, lotOf, lots.length);
  for (const l of lots) {
    const r = rngFor(`${g.id}:lotlook:${l.tiles[0] ?? l.court[0]}`);
    if (l.thin) {
      l.tone = 2;
      l.parapet = 1;
      l.things = [];
      l.thingAt = -1;
      l.thingTiles = [];
      l.stairAt = -1;
      continue;
    }
    const nb = nbrs[l.id].filter((o) => o < l.id && !lots[o].thin).map((o) => lots[o]);
    l.tone = chooseTone(r, l.rich, nb);
    const pars = [1, 2, 3].sort((a, b) => Number(nb.some((o) => o.parapet === a)) - Number(nb.some((o) => o.parapet === b)) || r() - 0.5);
    l.parapet = pars[0];
    const used = new Set(nb.map((o) => o.things[0]));
    const order = shuffle(r, [...ROOF_THINGS]);
    const main = order.find((t) => !used.has(t)) ?? order[0];
    l.things = [main];
    const extra = Math.min(2, Math.floor(l.tiles.length / 10)) + (r() < 0.4 ? 1 : 0);
    for (const t of order) if (l.things.length < 1 + extra && !l.things.includes(t)) l.things.push(t);
    placeThings(g, l, r);
  }
  // later lots may have been placed beside earlier ones that chose before them: settle conflicts
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const l of lots) {
      if (l.thin) continue;
      const nb = nbrs[l.id].map((o) => lots[o]).filter((o) => !o.thin);
      if (nb.some((o) => o.tone === l.tone)) {
        l.tone = chooseTone(rngFor(`${g.id}:retone:${l.id}:${pass}`), l.rich, nb);
        changed = true;
      }
      if (nb.some((o) => o.things[0] === l.things[0])) {
        const used = new Set(nb.map((o) => o.things[0]));
        const alt = ROOF_THINGS.find((t) => !used.has(t) && !l.things.includes(t));
        if (alt) { l.things[0] = alt; changed = true; }
      }
    }
    if (!changed) break;
  }
  return { lotOf, wellAt, courtOf, lots };
}

function newLot(id: number, place: string | null): Lot {
  return { id, place, tiles: [], court: [], thin: false, tone: 0, parapet: 2, things: [], thingAt: -1, thingTiles: [], well: [], stairAt: -1, rich: 0.5 };
}

function shuffle<T>(r: Rand, xs: T[]): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

function chooseTone(r: Rand, rich: number, nb: readonly Lot[]): number {
  const u = r();
  const pref: RoofFinish = u < 0.1 + rich * 0.45 ? "whitewash" : u < 0.35 + rich * 0.35 ? "weathered" : u < 0.5 + rich * 0.3 ? "patched" : "mud";
  const tones = new Set(nb.map((o) => o.tone));
  const fams = new Set(nb.map((o) => ROOF_TONES[o.tone].finish));
  const jitter = ROOF_TONES.map(() => r());
  let best = 0, bs = Infinity;
  ROOF_TONES.forEach((t, i) => {
    const s = (tones.has(i) ? 100 : 0) + (fams.has(t.finish) ? 10 : 0) + (t.finish !== pref ? 3 : 0) + jitter[i];
    if (s < bs) { bs = s; best = i; }
  });
  return best;
}

/** Choose where a lot's furniture and stair head stand: roof tiles away from its edge if it has any. */
function placeThings(g: Grid, l: Lot, r: Rand) {
  const lotOfTile = new Set(l.tiles);
  const wells = new Set(l.well);
  const nearWell = (x: number, y: number) => N8.some(([dx, dy]) => wells.has(idx(g, x + dx, y + dy)));
  const inner = l.tiles.filter((i) => {
    const x = i % g.w, y = Math.floor(i / g.w);
    return !wells.has(i) && !nearWell(x, y) && DIRS4.every((d) => lotOfTile.has(idx(g, x + d.x, y + d.y)));
  });
  const pool = inner.length ? inner : l.tiles.filter((i) => !wells.has(i) && cellTile(g, i % g.w, Math.floor(i / g.w)) !== "door");
  l.thingTiles = [];
  if (!pool.length) { l.things = l.things.slice(0, 1); return; }
  const free = shuffle(r, [...pool]);
  // spread the pieces out: no two on orthogonally touching tiles while there is room
  for (let k = 0; k < l.things.length; k++) {
    const far = free.find((i) => l.thingTiles.every((j) => Math.abs((i % g.w) - (j % g.w)) + Math.abs(Math.floor(i / g.w) - Math.floor(j / g.w)) > 1));
    const t = far ?? free.find((i) => !l.thingTiles.includes(i));
    if (t === undefined) break;
    l.thingTiles.push(t);
  }
  l.things = l.things.slice(0, Math.max(1, l.thingTiles.length));
  l.thingAt = l.thingTiles[0] ?? -1;
  if (l.tiles.length >= 8 && r() < 0.4) {
    const rest = pool.filter((i) => !l.thingTiles.includes(i));
    if (rest.length) l.stairAt = rest[Math.floor(r() * rest.length)];
  }
}

function neighbourLists(g: Grid, lotOf: Int32Array, count: number): number[][] {
  const sets = Array.from({ length: count }, () => new Set<number>());
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const a = lotOf[idx(g, x, y)];
    if (a < 0) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (x + dx >= g.w || y + dy >= g.h) continue;
      const b = lotOf[idx(g, x + dx, y + dy)];
      if (b >= 0 && b !== a) { sets[a].add(b); sets[b].add(a); }
    }
  }
  return sets.map((s) => [...s].sort((a, b) => a - b));
}

/** Every pair of lots that share an edge, each pair once (a < b). */
export function lotNeighbours(g: Grid, L: Lots): [number, number][] {
  const out: [number, number][] = [];
  neighbourLists(g, L.lotOf, L.lots.length).forEach((nb, a) => { for (const b of nb) if (a < b) out.push([a, b]); });
  return out;
}
