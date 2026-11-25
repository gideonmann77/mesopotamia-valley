// One renderer per tile id (docs/client/README.md §2.5). Ground renderers paint the flat layer of
// a district (cached per district, month and weathering stage); tall renderers paint what has
// height (walls, roofs, palms, ovens...) with the south face visible and the top shifted up the
// screen (§2.3), into per-row strips so figures interleave by row. Pure apart from the canvas
// passed in.

import { cellAt, cellTile, idx } from "../map/grid.ts";
import { alpha, mix, mixT, outlineOf, tok, type Colour, type TokenName } from "../palette.ts";
import { fnv1a, frange, pick, type Rand } from "../rng.ts";
import { M, T, tileEdge, tilePoly, V, type TileEnv } from "./env.ts";
import type { Pen } from "./pen.ts";
import { detailRng } from "./variation.ts";
import { courtTall, doorOnCap, houseTall, massAt } from "./house.ts";
import { isLoneRoof } from "./lots.ts";
import { basinStand, c7Bench, courtOf, hammurabiAt, drawBench, courtPlace, emblemStandard, enGrave, hammurabiStela, isDublamahWall, isNannaGate, placeAt, stelaBase, templePaving, walledGate, wornPaths } from "./precinct.ts";

export type DrawFn = (p: Pen, e: TileEnv, x: number, y: number) => void;
export interface TileRenderer {
  ground: DrawFn;
  /** height above the tile drawn by tall(), for strip sizing */
  tall?: DrawFn;
}

const BIT = () => tok("bitumen");
const ch = (e: TileEnv, x: number, y: number) => e.v.choice[idx(e.g, x, y)] ?? [];
const rnd = (e: TileEnv, x: number, y: number, kind: string, salt = "d"): Rand => detailRng(e.g, e.v, x, y, kind, salt);
const kindAt = (e: TileEnv, x: number, y: number) => cellTile(e.g, x, y);

// ---------------------------------------------------------------------------------------------
// Height groups (§2.3): house walls, roofs and their doors make one plateau H = 16; temple walls
// H = 24; the city wall H = 24.

export const HOUSE = new Set(["house_wall", "roof"]);
export function groupOf(e: TileEnv, x: number, y: number): string | null {
  const k = kindAt(e, x, y);
  if (k === "house_wall") return "house";
  if (k === "roof") return isLoneRoof(e.g, x, y) ? null : "house";
  if (k === "temple_wall") return e.zigCells.has(idx(e.g, x, y)) ? "zig" : "temple";
  if (k === "wall") return "wall";
  if (k === "door") return doorGroup(e, x, y);
  return null;
}
function doorGroup(e: TileEnv, x: number, y: number): string {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const k = kindAt(e, x + dx, y + dy);
    if (k === "temple_wall") return "temple";
    if (k === "wall") return "wall";
  }
  return "house";
}
export const heightOf = (grp: string | null) => (grp === "temple" || grp === "wall" ? 24 : grp === "house" ? 16 : 0);
const sameGroup = (e: TileEnv, x: number, y: number, grp: string) => groupOf(e, x, y) === grp;

// ---------------------------------------------------------------------------------------------
// Ground colours by season

/** Street earth: darker than the roofs so lanes read as lanes between houses (§3.1). */
function streetBase(e: TileEnv): Colour {
  const s = e.season;
  if (s.mud) return mixT("mud-wet", "earth-trodden", 0.3);
  if (s.dusty) return mixT("earth-trodden", "dust", 0.3);
  return mixT("earth-trodden", "mudbrick-deep", 0.2);
}
const alleyBase = (e: TileEnv) => mix(streetBase(e), tok("mudbrick-deep"), 0.22);

function groveBase(e: TileEnv): Colour {
  const s = e.season;
  const b = s.mud ? mixT("mud-wet", "earth-trodden", 0.5) : s.dusty ? mixT("earth-trodden", "dust", 0.35) : tok("earth-trodden");
  return mix(b, tok("palm-green"), 0.14);
}

/** The ground colour drawn under a tile (used for under-object ground and the base pass). */
export function groundColour(e: TileEnv, x: number, y: number): Colour {
  const k = kindAt(e, x, y);
  switch (k) {
    case "street": return streetBase(e);
    case "alley": return alleyBase(e);
    case "courtyard": return mixT("baked-brick", "mudbrick", 0.5);
    case "water": return tok("canal");
    case "bridge": return tok("canal");
    case "quay": return mixT("baked-brick", "mudbrick", 0.35);
    case "field": return fieldBase(e);
    case "palm": return groveBase(e);
    case "reed": return mix(tok("mud-wet"), tok("reed-green"), 0.25);
    case "open": return e.season.dusty ? mixT("earth-trodden", "dust", 0.5) : mixT("earth-trodden", "dust", 0.25);
    case "rampart": return e.season.mud ? mixT("mudbrick", "mud-wet", 0.25) : tok("mudbrick");
    case "rubble": return mixT("mudbrick", "dust", 0.25);
    case "temple_court": return mixT("bitumen", "mudbrick-deep", 0.42);
    case "roof": return mixT("mudbrick", "mudbrick-shade", 0.25);
    default: {
      // objects stand on the ground of their neighbours
      for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) {
        const n = kindAt(e, x + dx, y + dy);
        if (["street", "alley", "courtyard", "temple_court", "open", "quay", "palm"].includes(n)) return groundColour(e, x + dx, y + dy);
      }
      return tok("mudbrick-deep");
    }
  }
}

/** A plot's stage: in the ploughing month plots differ (ploughed, last year's stubble, sown). */
export function plotStage(e: TileEnv, plot: number): string {
  return e.season.field === "ploughed" ? (["ploughed", "stubble", "ploughed", "sown"] as const)[fnv1a(`${e.g.id}:pst:${plot}`) % 4] : e.season.field;
}

function fieldBase(e: TileEnv): Colour {
  switch (e.season.field) {
    case "ploughed": return mixT("earth-trodden", "mud-wet", 0.45);
    case "sprouts": return mixT("mud-wet", "earth-trodden", 0.4);
    case "green_low": return mixT("mud-wet", "barley-green", 0.45);
    case "green_tall": return mixT("barley-green", "palm-green", 0.18);
    case "gold": return tok("barley-gold");
    case "harvest": return mixT("barley-gold", "earth-trodden", 0.25);
    case "stubble": return mixT("barley-gold", "earth-trodden", 0.5);
    default: return mixT("earth-trodden", "dust", 0.55);
  }
}

// ---------------------------------------------------------------------------------------------
// Ground renderers

/** Base pass for every tile: its jittered polygon in its ground colour. */
export function groundBase(p: Pen, e: TileEnv, x: number, y: number) {
  p.begin().poly(tilePoly(e, x, y)).fill(groundColour(e, x, y));
}

/** Soft tonal patches that cross tile edges so the ground never reads as a grid. */
function patches(p: Pen, e: TileEnv, x: number, y: number, base: Colour, toward: TokenName[], n: number, maxA: number) {
  const r = rnd(e, x, y, "patch");
  for (let i = 0; i < n; i++) {
    const c = mix(base, tok(pick(r, toward)), frange(r, 0.08, maxA));
    p.begin().ellipse(x * T + frange(r, 2, 30), y * T + frange(r, 2, 30), frange(r, 5, 15), frange(r, 3, 9), frange(r, 0, 3.14)).fill(alpha(c, 0.6));
  }
}

function sherd(p: Pen, x: number, y: number, r: Rand, c: Colour) {
  const s = frange(r, 1.2, 2.4);
  const a = frange(r, 0, 3.14);
  p.begin().poly([x + Math.cos(a) * s, y + Math.sin(a) * s, x + Math.cos(a + 2) * s * 0.8, y + Math.sin(a + 2) * s * 0.8, x + Math.cos(a + 4) * s, y + Math.sin(a + 4) * s]).fill(c);
}
function straw(p: Pen, x: number, y: number, r: Rand, c: Colour) {
  const a = frange(r, 0, 3.14), l = frange(r, 2, 4);
  p.line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, c, p.hair);
}

function puddle(p: Pen, e: TileEnv, x: number, y: number, r: Rand, big: boolean) {
  const cx = x * T + frange(r, 9, 23), cy = y * T + frange(r, 10, 24);
  const rx = frange(r, 6, big ? 12 : 8), ry = rx * frange(r, 0.38, 0.5);
  const ring = (k: number) => {
    const pts: number[] = [];
    for (let j = 0; j < 11; j++) {
      const a = (j / 11) * Math.PI * 2, m = frange(r, 0.8, 1.12);
      pts.push(cx + Math.cos(a) * rx * m * k, cy + Math.sin(a) * ry * m * k);
    }
    return pts;
  };
  // wet dark mud round it; the water darker still, holding a bright slip of reflected sky
  p.begin().poly(ring(1.35)).fill(alpha(tok("mud-wet"), 0.6));
  const water = ring(1);
  p.begin().poly(water).fill(mixT("mud-wet", "canal", 0.22));
  p.ctx.save();
  p.begin().poly(water);
  p.ctx.clip();
  // a hollow, not a stone: the near (upper) rim casts its shade on the water, the sky shows far down
  p.begin().ellipse(cx, cy - ry * 0.95, rx * 1.1, ry * 0.45).fill(alpha(tok("bitumen"), 0.3));
  p.begin().ellipse(cx + rx * 0.15, cy + ry * 0.55, rx * 0.55, ry * 0.2).fill(alpha(tok("sky-haze"), 0.4));
  p.ctx.restore();
  p.line(cx + rx * 0.1, cy + ry * 0.35, cx + rx * 0.55, cy + ry * 0.3, alpha(tok("canal-light"), 0.6), p.hair);
}

function nearWall(e: TileEnv, x: number, y: number): number {
  // bit mask of sides with a wall-ish neighbour: 1 N, 2 E, 4 S, 8 W
  let m = 0;
  const w = (k: string) => k === "house_wall" || k === "wall" || k === "temple_wall" || k === "roof" || k === "door" || k === "shrine";
  if (w(kindAt(e, x, y - 1))) m |= 1;
  if (w(kindAt(e, x + 1, y))) m |= 2;
  if (w(kindAt(e, x, y + 1))) m |= 4;
  if (w(kindAt(e, x - 1, y))) m |= 8;
  return m;
}

/** A field path: two worn ruts between grass verges, outside the town (fields district alleys). */
function fieldPath(p: Pen, e: TileEnv, x: number, y: number) {
  const r = rnd(e, x, y, "fpath");
  const X = x * T, Y = y * T;
  const ns = kindAt(e, x, y - 1) === "alley" || kindAt(e, x, y + 1) === "alley";
  const verge = e.season.dusty ? mixT("reed-dry", "dust", 0.4) : mixT("barley-green", "reed-green", 0.4);
  p.begin().poly(tilePoly(e, x, y)).fill(mixT("earth-trodden", "dust", 0.25));
  for (let i = 0; i < 26; i++) {
    const t = r(), side = r() < 0.5 ? -1 : 1, off = 10 + frange(r, 0, 6);
    const gx = ns ? X + 16 + side * off : X + t * T, gy = ns ? Y + t * T : Y + 16 + side * off;
    p.line(gx, gy, gx + frange(r, -1, 1), gy - frange(r, 1.5, 3), verge, 0.8);
  }
  const rut = alpha(mixT("mudbrick-shade", "mud-wet", e.season.mud ? 0.6 : 0.2), 0.55);
  for (const o of [-3.5, 3.5]) {
    if (ns) p.line(X + 16 + o + frange(r, -0.6, 0.6), Y, X + 16 + o + frange(r, -0.6, 0.6), Y + T, rut, 1.3);
    else p.line(X, Y + 16 + o + frange(r, -0.6, 0.6), X + T, Y + 16 + o + frange(r, -0.6, 0.6), rut, 1.3);
  }
  if (e.season.puddles && r() < 0.3) puddle(p, e, x, y, r, e.season.mud);
}

/**
 * The Broad Street of the planned southern quarter: wider, straighter and kept cleaner than the
 * old lanes, with a covered baked-brick drain down its middle (between its two rows) and a kerb
 * of baked brick along the house fronts.
 */
function streetRun(e: TileEnv, x: number, y: number) {
  let a = x, b = x;
  while (kindAt(e, a - 1, y) === "street") a--;
  while (kindAt(e, b + 1, y) === "street") b++;
  return b - a + 1;
}

function broadStreet(p: Pen, e: TileEnv, x: number, y: number) {
  const X = x * T, Y = y * T;
  const r = rnd(e, x, y, "broad");
  const down = kindAt(e, x, y + 1) === "street" && streetRun(e, x, y + 1) >= 8;
  p.withAlpha(0.35, () => p.begin().poly(tilePoly(e, x, y)).fill(mixT("dust", "earth-trodden", 0.35)));
  for (let k = 0; k < 2; k++) { const bx = X + frange(r, 2, 26), by = Y + frange(r, 4, 28); p.begin(); p.ctx.arc(bx, by, 6, 3.6, 5.4); p.stroke(alpha(tok("dust"), 0.45), p.hair); }
  if (down) {
    // the drain's cover slabs along the lower edge of the upper row
    const dy = Y + T - 3;
    p.rect(X, dy - 0.5, T, 7, alpha(tok("bitumen"), 0.2));
    for (let k = 0; k < 4; k++) {
      const sx = X + k * 8 + 0.5, c = mix(mixT("baked-brick", "mudbrick-shade", 0.3), tok("baked-brick-pale"), frange(r, 0, 0.25));
      p.rect(sx, dy, 7.2, 5.6, c);
      p.line(sx, dy + 0.3, sx + 7.2, dy + 0.3, alpha(tok("dust"), 0.4), 0.5);
    }
    if ((x * 7) % 9 === 0) { p.rect(X + 12, dy + 1, 8, 3.6, alpha(tok("bitumen"), 0.75)); p.line(X + 13, dy + 2.8, X + 19, dy + 2.8, alpha(tok("canal"), e.season.mud ? 0.8 : 0.3), 0.8); }
  }
  // the kerb along a house front
  if (kindAt(e, x, y - 1) === "house_wall" || kindAt(e, x, y - 1) === "door") {
    p.rect(X, Y, T, 3.2, mixT("baked-brick", "mudbrick-shade", 0.35));
    p.line(X, Y + 3.2, X + T, Y + 3.2, alpha(tok("bitumen"), 0.35), 0.6);
  }
  if (kindAt(e, x, y + 1) === "house_wall" || kindAt(e, x, y + 1) === "door") p.rect(X, Y + T - 3, T, 3, mixT("baked-brick", "mudbrick-shade", 0.35));
}

function streetDetail(p: Pen, e: TileEnv, x: number, y: number, isAlley: boolean) {
  if (isAlley && e.g.id === "district.fields" && y > 10) return fieldPath(p, e, x, y);
  const c = ch(e, x, y);
  const base = isAlley ? alleyBase(e) : streetBase(e);
  patches(p, e, x, y, base, e.season.dusty ? ["dust", "mudbrick"] : ["mudbrick-shade", "dust", "mud-wet"], 3, 0.28);
  const r = rnd(e, x, y, "marks");
  rubbleFan(p, e, x, y);
  if (!isAlley && e.g.id === "district.fields" && y < 9 && streetRun(e, x, y) >= 8 && (kindAt(e, x, y + 1) === "street" || kindAt(e, x, y - 1) === "street")) { broadStreet(p, e, x, y); return; }
  // the temple families keep their lanes swept: a paler, cleaner ground with broom marks
  if (e.wealth > 0.85 && !e.season.mud) {
    p.withAlpha(0.3, () => p.begin().poly(tilePoly(e, x, y)).fill(mixT("dust", "earth-trodden", 0.4)));
    for (let k = 0; k < 3; k++) { const bx = x * T + frange(r, 2, 26), by = y * T + frange(r, 4, 28); p.begin(); p.ctx.arc(bx, by, 6, 3.6, 5.4); p.stroke(alpha(tok("dust"), 0.5), p.hair); }
  }
  // wheel-less lanes: faint foot-worn streaks along the lane
  const nm = 3 + (c[0] ?? 0) + (isAlley ? 2 : 0);
  for (let i = 0; i < nm; i++) {
    const mx = x * T + frange(r, 2, 30), my = y * T + frange(r, 2, 30);
    const which = r();
    if (which < 0.45) sherd(p, mx, my, r, pick(r, [tok("terracotta"), mixT("terracotta", "mudbrick", 0.4), tok("baked-brick-pale")]));
    else if (which < 0.8) straw(p, mx, my, r, e.season.mud ? mixT("reed-dry", "mud-wet", 0.4) : tok("reed-dry"));
    else p.begin().ellipse(mx, my, frange(r, 0.9, 1.6), frange(r, 0.7, 1.1)).fill(mixT("mud-wet", "mudbrick-deep", 0.5));
  }
  const walls = nearWall(e, x, y);
  // refuse heap against a wall, one tile in 25 (more in alleys)
  if ((c[2] ?? 1) === 0 && walls) {
    const side = walls & 1 ? 0 : walls & 8 ? 3 : walls & 2 ? 1 : 2;
    const hx = x * T + (side === 3 ? 7 : side === 1 ? 25 : 16), hy = y * T + (side === 0 ? 8 : side === 2 ? 25 : 16);
    p.begin().ellipse(hx, hy, 8, 5).fill(mixT("mudbrick-shade", "mud-wet", 0.4));
    p.begin().ellipse(hx - 1, hy - 1.5, 5.5, 3).fill(mixT("mudbrick-shade", "dust", 0.2));
    for (let i = 0; i < 7; i++) {
      const rr = r();
      if (rr < 0.5) sherd(p, hx + frange(r, -6, 6), hy + frange(r, -3.5, 3), r, tok("terracotta"));
      else straw(p, hx + frange(r, -6, 6), hy + frange(r, -3, 3), r, tok("reed-dry"));
    }
  }
  if (e.season.puddles) {
    const n = e.season.mud ? (r() < 0.16 ? 1 : 0) + (isAlley && r() < 0.1 ? 1 : 0) : r() < 0.05 ? 1 : 0;
    for (let i = 0; i < n; i++) puddle(p, e, x, y, r, e.season.mud);
  }
  if (e.season.dusty && walls) {
    // dust drifted against wall bases
    const d = alpha(tok("dust"), 0.7);
    if (walls & 1) p.begin().poly([...tileEdge(e, x, y, 0), x * T + 26, y * T + 5, x * T + 6, y * T + 6]).fill(d);
    if (walls & 8) p.begin().poly([...tileEdge(e, x, y, 3), x * T + 5, y * T + 10, x * T + 6, y * T + 24]).fill(d);
  }
  if (isAlley && !e.season.dusty) {
    // more refuse in alleys
    for (let i = 0; i < 3; i++) straw(p, x * T + frange(r, 3, 29), y * T + frange(r, 3, 29), r, mixT("reed-dry", "mudbrick-shade", 0.5));
  }
}

function courtyardGround(p: Pen, e: TileEnv, x: number, y: number) {
  if (placeAt(e, x, y) === "place.en_cemetery") return enGrave(p, e, x, y);
  if (e.g.id === "district.fields" && e.lots.courtOf[idx(e.g, x, y)] < 0) return threshingFloor(p, e, x, y);
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "bricks");
  const s = T / 3;
  const joint = alpha(tok("mudbrick-deep"), 0.85);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const k = j * 3 + i;
    const bx = x * T + i * s, by = y * T + j * s;
    if (k === (c[0] ?? 0) + 2 && (c[0] ?? 0) < 3) {
      p.rect(bx, by, s, s, mixT("earth-trodden", "mud-wet", 0.3));
      continue;
    }
    const tone = mix(mixT("baked-brick", "mudbrick", 0.5), tok(pick(r, ["baked-brick-pale", "baked-brick-plum", "mudbrick", "baked-brick"] as TokenName[])), frange(r, 0.05, 0.3));
    p.rect(bx + 0.5, by + 0.5, s - 1, s - 1, tone);
    p.rect(bx + 0.5, by + 0.5, s - 1, 1.2, alpha(tok("baked-brick-pale"), 0.25));
    if (k === (c[1] ?? 0) + 1) p.line(bx + 2, by + 3, bx + s - 3, by + s - 2, alpha(tok("mudbrick-deep"), 0.7), p.hair);
  }
  p.ctx.lineWidth = 1;
  for (let i = 0; i <= 3; i++) {
    p.line(x * T + i * s, y * T, x * T + i * s, y * T + T, joint, p.hair);
    p.line(x * T, y * T + i * s, x * T + T, y * T + i * s, joint, p.hair);
  }
  // wet sheen in the rains: bricks darken, and water stands in a few low joints catching the sky
  if (e.season.mud) {
    p.rect(x * T, y * T, T, T, alpha(tok("mud-wet"), 0.18));
    if ((c[3] ?? 0) === 0) {
      const j = Math.floor(frange(r, 1, 3)) * s;
      p.line(x * T + frange(r, 2, 8), y * T + j, x * T + frange(r, 18, 30), y * T + j, alpha(tok("sky-haze"), 0.5), 1.4);
    }
  }
  // the court's centre drain
  const reg = e.g.regionOf[idx(e.g, x, y)];
  const isCentre = (c[2] ?? 0) === 3 && !reg;
  if (isCentre || courtCentre(e, x, y)) {
    p.begin().circle(x * T + 16, y * T + 16, 3.2).fillOutline(mixT("bitumen", "mudbrick-deep", 0.2));
    p.begin().circle(x * T + 16, y * T + 16, 1.3).fill(BIT());
  }
}

/** Is (x, y) the middle tile of its connected court? */
const FLOORS = new WeakMap<TileEnv, Map<number, { cx: number; cy: number; R: number; first: number }>>();
/** The open court with no house round it in the fields is the threshing floor: a disc of
 * clay-plastered earth trodden in rings, at harvest piled with grain, sheaves round it, a sledge. */
function threshingFloor(p: Pen, e: TileEnv, x: number, y: number) {
  let m = FLOORS.get(e);
  if (!m) {
    m = new Map();
    const seen = new Set<number>();
    for (let yy = 0; yy < e.g.h; yy++) for (let xx = 0; xx < e.g.w; xx++) {
      const i0 = idx(e.g, xx, yy);
      if (seen.has(i0) || kindAt(e, xx, yy) !== "courtyard" || e.lots.courtOf[i0] >= 0) continue;
      const comp: number[] = [];
      const q = [i0];
      seen.add(i0);
      while (q.length) {
        const i = q.pop()!;
        comp.push(i);
        const cx = i % e.g.w, cy = Math.floor(i / e.g.w);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const j = idx(e.g, cx + dx, cy + dy);
          if (!seen.has(j) && kindAt(e, cx + dx, cy + dy) === "courtyard" && e.lots.courtOf[j] < 0) { seen.add(j); q.push(j); }
        }
      }
      const xs = comp.map((i) => i % e.g.w), ys = comp.map((i) => Math.floor(i / e.g.w));
      const f = { cx: ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * T, cy: ((Math.min(...ys) + Math.max(...ys) + 1) / 2) * T, R: Math.min(Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1) * T / 2, first: comp[0] };
      for (const i of comp) m.set(i, f);
    }
    FLOORS.set(e, m);
  }
  const f = m.get(idx(e.g, x, y))!;
  const X = x * T, Y = y * T;
  const r = rnd(e, x, y, "thresh");
  p.begin().poly(tilePoly(e, x, y)).fill(mixT("earth-trodden", "clay-tablet", 0.35));
  p.ctx.save();
  p.begin().poly(tilePoly(e, x, y));
  p.ctx.clip();
  // the beaten disc, trodden into rings by the sledge and the oxen
  p.begin().ellipse(f.cx, f.cy, f.R - 4, f.R - 6).fill(mixT("clay-tablet", "dust", 0.45));
  for (let k = 1; k < 6; k++) p.begin().ellipse(f.cx, f.cy, (f.R - 6) * k / 6, (f.R - 8) * k / 6).stroke(alpha(mixT("clay-tablet-shadow", "earth-trodden", 0.5), 0.35), p.hair * 1.3);
  const harvest = e.season.field === "harvest" || e.season.field === "gold" || e.season.field === "stubble";
  if (harvest) {
    // chaff and straw strewn over the floor
    for (let k = 0; k < 14; k++) { const sx = X + frange(r, 0, 32), sy = Y + frange(r, 0, 32), a = frange(r, 0, 3.14); p.line(sx, sy, sx + Math.cos(a) * 3, sy + Math.sin(a) * 3, alpha(tok("barley-gold"), 0.8), p.hair * 1.2); }
  }
  p.ctx.restore();
  if (!harvest) return;
  const dx = X + 16 - f.cx, dy = Y + 16 - f.cy;
  if (Math.abs(dx) < 16 && Math.abs(dy) < 16) {
    // the grain heap at the centre, winnowed clean on one side
    p.begin().ellipse(f.cx + 3, f.cy + 6, 22, 7).fill(alpha(BIT(), 0.2));
    p.begin().ellipse(f.cx, f.cy, 20, 11).fillOutline(tok("barley-gold"));
    p.begin().ellipse(f.cx - 4, f.cy - 4, 11, 5).fill(alpha(mixT("barley-gold", "wool-cream", 0.5), 0.8));
    for (let k = 0; k < 8; k++) p.line(f.cx - 14 + k * 4, f.cy + 2, f.cx - 13 + k * 4, f.cy + 5, alpha(outlineOf(tok("barley-gold")), 0.4), p.hair);
    // a wooden winnowing fork and a measuring basket at its foot
    p.line(f.cx + 16, f.cy + 10, f.cx + 28, f.cy - 6, tok("poplar"), 1.4);
    basket(p, f.cx - 22, f.cy + 8);
  } else if (Math.hypot(dx, dy) > f.R - 18 && r() < 0.6) {
    // sheaves stood together in stooks round the edge of the floor, ears up
    const sx = X + 16 + frange(r, -6, 6), sy = Y + 20 + frange(r, -4, 4);
    const straw = mixT("barley-gold", "reed-dry", 0.35);
    p.begin().ellipse(sx + 2, sy + 1, 8, 2.2).fill(alpha(BIT(), 0.22));
    for (let k = -1; k <= 1; k++) {
      const bx = sx + k * 5;
      p.begin().poly([bx - 1.6, sy, bx + 1.6, sy, sx + k * 1.2 + 1, sy - 11, sx + k * 1.2 - 1, sy - 11]).fillOutline(straw);
      // the ears fanned out at the top
      for (let j = -1; j <= 1; j++) p.line(sx + k * 1.2, sy - 11, sx + k * 2.2 + j * 1.6, sy - 15, tok("barley-gold"), 1.1);
    }
    p.line(sx - 2.5, sy - 6, sx + 2.5, sy - 6, tok("palm-trunk"), 0.9);
  } else if (r() < 0.15) {
    // the threshing sledge, flints set in its underside
    const sx = X + 8, sy = Y + 18;
    const wood = tok("poplar");
    p.begin().poly([sx, sy, sx + 18, sy - 2, sx + 19, sy + 6, sx + 1, sy + 8]).fillOutline(wood);
    for (let k = 1; k < 4; k++) p.line(sx + k * 4.5, sy - 1, sx + k * 4.5 + 0.5, sy + 7, alpha(outlineOf(wood), 0.6), p.hair);
  }
}

function courtCentre(e: TileEnv, x: number, y: number): boolean {
  let x0 = x, x1 = x, y0 = y, y1 = y;
  while (kindAt(e, x0 - 1, y) === "courtyard") x0--;
  while (kindAt(e, x1 + 1, y) === "courtyard") x1++;
  while (kindAt(e, x, y0 - 1) === "courtyard") y0--;
  while (kindAt(e, x, y1 + 1) === "courtyard") y1++;
  return x1 - x0 >= 2 && y1 - y0 >= 2 && x === Math.floor((x0 + x1) / 2) && y === Math.floor((y0 + y1) / 2);
}

const isWet = (k: string) => k === "water" || k === "bridge";

function waterGround(p: Pen, e: TileEnv, x: number, y: number) {
  const r = rnd(e, x, y, "water");
  const base = e.season.flood ? mixT("canal", "flood-silt", 0.25) : tok("canal");
  p.begin().poly(tilePoly(e, x, y)).fill(base);
  // slow streaks in the water body
  for (let i = 0; i < 3; i++) {
    const sx = x * T + frange(r, 0, 26), sy = y * T + frange(r, 3, 30);
    p.line(sx, sy, sx + frange(r, 4, 10), sy, alpha(tok("canal-light"), 0.18), p.hair);
  }
  const bankW = e.season.water === "low" ? 7 : e.season.water === "brimming" ? 1.6 : 3.6;
  for (let side = 0; side < 4; side++) {
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
    const nk = kindAt(e, x + dx, y + dy);
    if (isWet(nk) || nk === "void") continue;
    const edge = tileEdge(e, x, y, side);
    const inward = [[0, 1], [-1, 0], [0, -1], [1, 0]][side];
    const w = bankW + (nk === "quay" ? -bankW + 0.8 : 0);
    const inner: number[] = [];
    for (let k = 4; k >= 0; k -= 2) inner.push(edge[k] + inward[0] * (w + frange(r, -0.8, 0.8)), edge[k + 1] + inward[1] * (w + frange(r, -0.8, 0.8)));
    const bank = nk === "quay" ? mixT("baked-brick", "bitumen", 0.35) : e.season.water === "low" ? mixT("mud-wet", "earth-trodden", 0.25) : tok("mud-wet");
    p.begin().poly([...edge, ...inner]).fill(bank);
    p.begin().poly(inner, false).stroke(outlineOf(base), p.lw);
    p.ctx.save();
    p.ctx.translate(inward[0] * 1.5, inward[1] * 1.5);
    p.begin().poly(inner, false).stroke(alpha(tok("canal-light"), 0.55), p.hair);
    p.ctx.restore();
  }
}

function quayGround(p: Pen, e: TileEnv, x: number, y: number) {
  const r = rnd(e, x, y, "quay");
  const wet = e.season.mud;
  // running bond of baked bricks
  const bw = 10.67, bh = 5.33;
  for (let j = 0; j < 6; j++) for (let i = -1; i < 4; i++) {
    const bx = x * T + i * bw + (j % 2 ? bw / 2 : 0), by = y * T + j * bh;
    const c = mix(mixT("baked-brick", "mudbrick", 0.35), tok(pick(r, ["baked-brick-plum", "baked-brick-pale", "mudbrick-shade"] as TokenName[])), frange(r, 0.05, 0.25));
    p.ctx.save();
    p.ctx.beginPath();
    p.ctx.rect(x * T, y * T, T, T);
    p.ctx.clip();
    p.rect(bx + 0.5, by + 0.5, bw - 1, bh - 1, c);
    p.ctx.restore();
  }
  p.withAlpha(0.6, () => {
    for (let j = 0; j <= 6; j++) p.line(x * T, y * T + j * bh, x * T + T, y * T + j * bh, mixT("mudbrick-deep", "bitumen", 0.3), p.hair);
  });
  if (wet) {
    p.rect(x * T, y * T, T, T, alpha(tok("mud-wet"), 0.15));
    if ((ch(e, x, y)[3] ?? 0) === 0) p.line(x * T + 6, y * T + 2 * bh, x * T + 24, y * T + 2 * bh, alpha(tok("sky-haze"), 0.45), 1.2);
  }
  // bitumen coping and the revetment face along the water
  for (let side = 0; side < 4; side++) {
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
    if (!isWet(kindAt(e, x + dx, y + dy))) continue;
    const edge = tileEdge(e, x, y, side);
    p.begin().poly(edge, false).stroke(BIT(), 2.6);
    const inward = [[0, 1], [-1, 0], [0, -1], [1, 0]][side];
    p.ctx.save();
    p.ctx.translate(inward[0] * 2.4, inward[1] * 2.4);
    p.begin().poly(edge, false).stroke(alpha(mixT("baked-brick-pale", "dust", 0.3), 0.8), p.hair);
    p.ctx.restore();
  }
  // landing steps at the place letters on the quay
  const cell = cellAt(e.g, x, y);
  if (cell?.letter) {
    for (let k = 0; k < 4; k++) p.line(x * T + 2 + k * 2.2, y * T + 6, x * T + 2 + k * 2.2, y * T + 26, mixT("baked-brick", "bitumen", 0.5), p.hair);
  }
}

function fieldGround(p: Pen, e: TileEnv, x: number, y: number) {
  const i = idx(e.g, x, y);
  const plot = e.plotOf[i];
  const ang = e.plotAngle[plot] ?? 0;
  const r = rnd(e, x, y, "field");
  // in the ploughing month the plots are at different stages: ploughed behind the teams, last
  // year's stubble still standing, and harrowed and sown
  const st: string = plotStage(e, plot);
  const base = st === "stubble" && e.season.field === "ploughed" ? mixT("barley-gold", "earth-trodden", 0.62)
    : st === "sown" ? mixT("earth-trodden", "mud-wet", 0.28) : fieldBase(e);
  p.ctx.save();
  p.begin().poly(tilePoly(e, x, y));
  p.ctx.clip();
  p.begin().poly(tilePoly(e, x, y)).fill(base);
  // furrows in world coordinates so they run on across the plot
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const spacing = st === "green_tall" || st === "gold" ? 3.2 : st === "sown" ? 2.6 : st === "stubble" ? 5 : 4;
  const cx = x * T + 16, cy = y * T + 16;
  const proj = cx * -sa + cy * ca;
  const k0 = Math.floor((proj - 24) / spacing), k1 = Math.ceil((proj + 24) / spacing);
  const furrow = st === "ploughed" ? mixT("mud-wet", "mudbrick-deep", 0.4) : st === "fallow" ? mixT("earth-trodden", "mudbrick-shade", 0.4) : mix(base, tok("palm-green"), 0.35);
  const ridge = st === "ploughed" ? mixT("earth-trodden", "dust", 0.2) : st === "gold" ? tok("wool-cream") : mix(base, tok("dust"), 0.25);
  for (let k = k0; k <= k1; k++) {
    const d = k * spacing;
    const ox = -sa * d, oy = ca * d;
    const x1 = ox + ca * -2000, y1 = oy + sa * -2000, x2 = ox + ca * 2000, y2 = oy + sa * 2000;
    p.line(x1, y1, x2, y2, alpha(furrow, 0.75), st === "ploughed" ? 1.2 : p.hair);
    p.ctx.save();
    p.ctx.translate(-sa * 1.2, ca * 1.2);
    p.line(x1, y1, x2, y2, alpha(ridge, st === "fallow" ? 0.25 : 0.45), p.hair);
    p.ctx.restore();
  }
  if (st === "sprouts" || st === "green_low") {
    for (let n = 0; n < 26; n++) {
      const sx = x * T + frange(r, 0, 32), sy = y * T + frange(r, 0, 32);
      p.line(sx, sy, sx + frange(r, -0.6, 0.6), sy - frange(r, 1.5, st === "sprouts" ? 2.2 : 3.6), tok("barley-green"), p.hair);
    }
  }
  if (st === "green_tall" || st === "gold" || st === "harvest") {
    const ear = st === "green_tall" ? mixT("barley-green", "wool-cream", 0.2) : mixT("barley-gold", "wool-cream", 0.35);
    const stalk = st === "green_tall" ? mixT("barley-green", "palm-green", 0.45) : mixT("barley-gold", "ochre", 0.4);
    for (let n = 0; n < 34; n++) {
      const sx = x * T + frange(r, -1, 33), sy = y * T + frange(r, 1, 34);
      const h = frange(r, 3, 6);
      p.line(sx, sy, sx + 0.8, sy - h, stalk, p.hair);
      p.begin().ellipse(sx + 0.9, sy - h - 0.6, 0.7, 1.4, 0.3).fill(ear);
    }
  }
  if (st === "stubble" || st === "harvest") {
    for (let n = 0; n < 22; n++) {
      const sx = x * T + frange(r, 0, 32), sy = y * T + frange(r, 0, 32);
      p.line(sx, sy, sx, sy - 1.5, mixT("barley-gold", "ochre", 0.3), p.hair);
    }
  }
  if (st === "fallow") {
    // cracked, dusty earth
    for (let n = 0; n < 3; n++) {
      let px = x * T + frange(r, 2, 30), py = y * T + frange(r, 2, 30);
      p.ctx.beginPath();
      p.ctx.moveTo(px, py);
      for (let s = 0; s < 3; s++) { px += frange(r, -5, 5); py += frange(r, -5, 5); p.ctx.lineTo(px, py); }
      p.stroke(alpha(tok("mudbrick-shade"), 0.6), p.hair);
    }
  }
  // flood water over the low plots in i-ii
  if (e.season.flood && e.plotLow[plot]) {
    // standing silty water: the sky in it, ripples, the tops of the drowned barley poking through
    p.begin().poly(tilePoly(e, x, y)).fill(alpha(mixT("flood-silt", "canal", 0.4), 0.9));
    p.withAlpha(0.25, () => p.begin().ellipse(x * T + frange(r, 6, 26), y * T + frange(r, 6, 26), frange(r, 8, 14), frange(r, 2, 4)).fill(tok("sky-haze")));
    for (let n = 0; n < 4; n++) {
      const sx = x * T + frange(r, 0, 24), sy = y * T + frange(r, 3, 30);
      p.line(sx, sy, sx + frange(r, 5, 12), sy, alpha(tok("canal-light"), 0.65), p.hair * 1.4);
    }
    for (let n = 0; n < 6; n++) {
      const sx = x * T + frange(r, 2, 30), sy = y * T + frange(r, 4, 30);
      p.line(sx, sy, sx + 0.6, sy - 2.5, alpha(tok("barley-gold"), 0.85), p.hair * 1.3);
    }
  }
  p.ctx.restore();
  // jittered plot edges: raised earth bunds between plots (each tile draws its half; the tile
  // south or east of a bund takes its shadow), and an irrigation runnel along one side of each plot
  const bund = mix(mix(base, tok("earth-trodden"), 0.6), tok("dust"), e.season.mud ? 0.1 : 0.3);
  for (let side = 0; side < 4; side++) {
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
    const nb = e.plotOf[idx(e.g, x + dx, y + dy)];
    if (nb === plot && kindAt(e, x + dx, y + dy) === "field") continue;
    const edge = tileEdge(e, x, y, side);
    const inward = [[0, 1], [-1, 0], [0, -1], [1, 0]][side];
    const shifted = (k: number, fn: () => void) => { p.ctx.save(); p.ctx.translate(inward[0] * k, inward[1] * k); fn(); p.ctx.restore(); };
    if (nb >= 0 && kindAt(e, x + dx, y + dy) === "field") {
      shifted(1.3, () => p.begin().poly(edge, false).stroke(bund, 2.8));
      if (side === 0 || side === 3) shifted(2.4, () => p.begin().poly(edge, false).stroke(alpha(tok("bitumen"), 0.22), 0.9));
      else shifted(0.3, () => p.begin().poly(edge, false).stroke(alpha(mix(bund, tok("wool-cream"), 0.4), 0.7), 0.6));
    } else p.begin().poly(edge, false).stroke(alpha(outlineOf(base), 0.8), p.lw);
    if (side === (plot % 2 ? 0 : 3)) {
      // the runnel along the plot's edge: water between two lips of mud
      shifted(3.4, () => {
        p.begin().poly(edge, false).stroke(alpha(tok("mud-wet"), 0.7), 2.6);
        p.begin().poly(edge, false).stroke(e.season.dusty ? alpha(tok("mudbrick-shade"), 0.8) : tok("canal"), 1.3);
        if (!e.season.dusty) p.begin().poly(edge, false).stroke(alpha(tok("canal-light"), 0.45), 0.4);
      });
    }
  }
}

function groveGround(p: Pen, e: TileEnv, x: number, y: number) {
  const r = rnd(e, x, y, "grove");
  patches(p, e, x, y, groveBase(e), ["palm-green", "dust", "mud-wet"], 3, 0.25);
  // fallen fronds and dry tufts
  for (let i = 0; i < 2; i++) {
    const fx = x * T + frange(r, 4, 28), fy = y * T + frange(r, 6, 28), a = frange(r, -0.5, 0.5);
    const c = alpha(mixT("reed-dry", "palm-trunk", 0.3), 0.8);
    p.line(fx, fy, fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, c, p.hair);
    for (let k = 1; k < 4; k++) p.line(fx + Math.cos(a) * k * 2, fy + Math.sin(a) * k * 2, fx + Math.cos(a) * k * 2 + 1.5, fy + Math.sin(a) * k * 2 - 1.5, c, p.hair);
  }
  tufts(p, e, x, y, r, 3);
}

function tufts(p: Pen, e: TileEnv, x: number, y: number, r: Rand, n: number) {
  const green = e.season.greenTufts || e.season.mud;
  const c = green ? tok("reed-green") : mixT("reed-dry", "mudbrick-shade", 0.25);
  for (let i = 0; i < n; i++) {
    const tx = x * T + frange(r, 3, 29), ty = y * T + frange(r, 5, 30);
    for (let k = -1; k <= 1; k++) p.line(tx, ty, tx + k * 1.4, ty - frange(r, 1.8, 3.2), c, p.hair);
  }
}

function openGround(p: Pen, e: TileEnv, x: number, y: number) {
  const r = rnd(e, x, y, "open");
  const base = groundColour(e, x, y);
  patches(p, e, x, y, base, ["dust", "earth-trodden", "mudbrick-shade"], 4, 0.4);
  for (let i = 0; i < 3; i++) sherd(p, x * T + frange(r, 3, 29), y * T + frange(r, 3, 29), r, tok("terracotta"));
  tufts(p, e, x, y, r, 2 + (ch(e, x, y)[1] ?? 0) % 3);
  if (e.season.dusty) {
    for (let n = 0; n < 2; n++) {
      const px = x * T + frange(r, 4, 28), py = y * T + frange(r, 4, 28);
      p.line(px, py, px + frange(r, -6, 6), py + frange(r, -4, 4), alpha(tok("mudbrick-shade"), 0.5), p.hair);
    }
  }
  if (e.season.puddles && r() < (e.season.mud ? 0.35 : 0.1)) puddle(p, e, x, y, r, false);
}

function rampartGround(p: Pen, e: TileEnv, x: number, y: number) {
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "rampart");
  const base = groundColour(e, x, y);
  patches(p, e, x, y, base, ["mudbrick-shade", "dust", "baked-brick-pale"], 3, 0.3);
  // contour hatching: short parallel strokes following the bank
  const ang = [0.2, -0.2, 0.35, -0.35, 0][c[0] ?? 0];
  const hatch = alpha(tok("mudbrick-shade"), 0.75);
  for (let j = 0; j < 6; j++) {
    const yy = y * T + 3 + j * 5 + frange(r, -1, 1);
    const xx = x * T + frange(r, 0, 10);
    const l = frange(r, 6, 14);
    p.line(xx, yy, xx + Math.cos(ang) * l, yy + Math.sin(ang) * l, hatch, p.hair);
  }
  // slope face where the bank falls to lower ground on the south
  const sk = kindAt(e, x, y + 1);
  if (sk !== "rampart" && sk !== "wall" && sk !== "rubble" && sk !== "void") {
    const edge = tileEdge(e, x, y, 2);
    p.begin().poly([...edge, edge[0], edge[1] - 7, edge[4], edge[5] - 7]).fill(alpha(mixT("mudbrick-shade", "mudbrick-deep", 0.3), 0.8));
    for (let k = 0; k < 7; k++) p.line(x * T + 2 + k * 4.5, edge[1] - 6, x * T + 1 + k * 4.5, edge[1] - 0.5, alpha(tok("mudbrick-deep"), 0.7), p.hair);
    if (e.season.gullies && (c[1] ?? 0) === 0) p.begin().ellipse(x * T + 16, edge[1] + 3, 9, 3).fill(alpha(tok("mud-wet"), 0.7));
  }
  // a worn footpath across the bank
  if ((c[2] ?? 0) === 0) {
    const pth = alpha(mixT("dust", "earth-trodden", 0.3), 0.85);
    p.begin();
    p.ctx.moveTo(x * T - 1, y * T + frange(r, 10, 22));
    p.ctx.bezierCurveTo(x * T + 10, y * T + frange(r, 4, 28), x * T + 22, y * T + frange(r, 4, 28), x * T + 33, y * T + frange(r, 10, 22));
    p.stroke(pth, 2.2);
  }
  if (e.season.gullies && (c[1] ?? 0) === 1) {
    let gx = x * T + frange(r, 8, 24), gy = y * T + 2;
    p.ctx.beginPath();
    p.ctx.moveTo(gx, gy);
    while (gy < y * T + 30) { gx += frange(r, -3, 3); gy += frange(r, 3, 6); p.ctx.lineTo(gx, gy); }
    p.stroke(alpha(tok("mud-wet"), 0.8), 1.1);
  }
  if (e.season.dusty) p.withAlpha(0.35, () => p.begin().ellipse(x * T + 16, y * T + 16, 14, 8).fill(tok("dust")));
}

/** The breach's rubble spills out into the street: broken brick thinning with distance from it. */
function rubbleFan(p: Pen, e: TileEnv, x: number, y: number) {
  let d = 9;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (kindAt(e, x + dx, y + dy) === "rubble") d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dy)));
  if (d > 2) return;
  const r = rnd(e, x, y, "fan");
  for (let k = 0; k < 3; k++) p.withAlpha(d === 1 ? 0.22 : 0.12, () => p.begin().ellipse(x * T + frange(r, 4, 28), y * T + frange(r, 4, 28), frange(r, 5, 11), frange(r, 3, 6), frange(r, 0, 3)).fill(mixT("dust", "baked-brick-pale", 0.3)));
  const n = d === 1 ? 9 : 4;
  for (let i = 0; i < n; i++) sherd(p, x * T + frange(r, 1, 31), y * T + frange(r, 1, 31), r, pick(r, [tok("baked-brick-pale"), mixT("baked-brick", "mudbrick", 0.3), tok("mudbrick-shade")]));
  if (d === 1 && r() < 0.6) {
    // a whole brick or two, kicked off the heap
    const bx = x * T + frange(r, 6, 24), by = y * T + frange(r, 8, 26);
    p.begin().poly([bx, by, bx + 7, by - 1, bx + 7.5, by + 3, bx + 0.5, by + 4]).fillOutline(mixT("baked-brick", "mudbrick", 0.35));
  }
}

/**
 * The bank stands above the street (§13 rampart): where it falls to lower ground its raw earth
 * face shows — a steep scarred slope on the south with the courses of the mudbrick fill exposed
 * and fresh pale scars where bricks were dug out, gentler talus slopes on the east and west.
 */
function rampartTall(p: Pen, e: TileEnv, x: number, y: number) {
  const low = (k: string | null) => k !== "rampart" && k !== "wall" && k !== "rubble" && k !== "void" && k !== null;
  const r = rnd(e, x, y, "bank");
  const X = x * T, Y = y * T;
  const earth = mixT("mudbrick-shade", "mudbrick", 0.35);
  if (low(kindAt(e, x, y + 1))) {
    const H = 14;
    const top = Y + T - H;
    p.begin().poly([X, top, X + T, top + frange(r, -1.5, 1.5), X + T, Y + T + 2, X, Y + T + 2]).fill(earth);
    // courses of the fill, broken and slumped
    for (let j = 0; j < 4; j++) {
      const yy = top + 3 + j * 3;
      let xx = X + frange(r, 0, 6);
      while (xx < X + T) { const l = frange(r, 4, 11); p.line(xx, yy + frange(r, -0.6, 0.6), Math.min(X + T, xx + l), yy + frange(r, -0.6, 0.6), alpha(tok("mudbrick-deep"), 0.55), p.hair); xx += l + frange(r, 2, 6); }
    }
    // gullies cut by rain, and fresh pale scars where bricks were dug out
    for (let k = 0; k < 2; k++) { const gx = X + frange(r, 4, 28); p.line(gx, top + 1, gx + frange(r, -2, 2), Y + T + 1, alpha(tok("mudbrick-deep"), 0.75), 1); }
    const scar = mix(tok("baked-brick-pale"), tok("mudbrick-shade"), e.season.scarAge);
    if (r() < 0.5) {
      const sx = X + frange(r, 3, 20), sy = top + frange(r, 2, 6), w = frange(r, 5, 10);
      p.begin().poly([sx, sy + 1, sx + w * 0.4, sy, sx + w, sy + frange(r, 0, 1.5), sx + w - 1, sy + frange(r, 3, 5), sx + 1, sy + frange(r, 3, 4.5)]).fill(alpha(scar, 0.6));
    }
    // the lip of the bank, lit
    p.line(X, top, X + T, top, alpha(tok("dust"), 0.9), 1.4);
    p.line(X, Y + T + 2, X + T, Y + T + 2, alpha(outlineOf(earth), 0.7), p.hair);
    // the guards' reed shelter against the gate tower, its spears racked beside it
    if (kindAt(e, x + 1, y) === "wall" && kindAt(e, x - 1, y) !== "wall") guardShelter(p, X + 4, top - 1);
  }
  // the cut scarp where the breach was dug through the bank: raw pale earth with the courses of
  // the mudbrick fill exposed, fresh and weathering, its shadow falling into the breach
  const scarCol = mix(mixT("baked-brick-pale", "dust", 0.3), tok("mudbrick-shade"), e.season.scarAge);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1]] as const) {
    if (kindAt(e, x + dx, y + dy) !== "rubble") continue;
    if (dy === 1) {
      const H = 18, top = Y + T - H;
      p.begin().poly([X, top + frange(r, -1.5, 1.5), X + T, top + frange(r, -1.5, 1.5), X + T, Y + T + 3, X, Y + T + 3]).fill(scarCol);
      // the courses of the fill, cut clean: mortar lines and the brick ends between them
      for (let j = 0; j < 6; j++) { const yy = top + 2.5 + j * 3; p.line(X, yy + frange(r, -0.4, 0.4), X + T, yy + frange(r, -0.4, 0.4), alpha(tok("mudbrick-deep"), 0.75), 0.8); for (let bx = X + (j % 2) * 3 + frange(r, 0, 2); bx < X + T; bx += 6) p.line(bx, yy, bx, yy + 3, alpha(tok("mudbrick-deep"), 0.5), 0.5); }
      // a fresh pale gouge where bricks were levered out
      if (r() < 0.6) { const gx = X + frange(r, 3, 20); p.begin().poly([gx, top + 4, gx + 8, top + 3, gx + 9, top + 9, gx + 1, top + 10]).fill(mix(tok("baked-brick-pale"), tok("dust"), 0.3)); p.line(gx, top + 10, gx + 9, top + 9, alpha(tok("mudbrick-deep"), 0.8), 0.8); }
      p.line(X, top, X + T, top, tok("dust"), 1.8);
      p.line(X, top + 1.4, X + T, top + 1.4, alpha(tok("mudbrick-deep"), 0.5), 0.6);
      p.begin().poly([X, Y + T + 3, X + T, Y + T + 3, X + T + 3, Y + T + 9, X + 2, Y + T + 9]).fill(alpha(tok("bitumen"), 0.28));
    } else {
      const ex = dx > 0 ? X + T : X, w = 14;
      p.begin().poly([ex, Y - 1, ex - dx * 2, Y - 1, ex - dx * 1, Y + T + 1, ex, Y + T + 1]).fill(alpha(tok("dust"), 0.9));
      p.begin().poly([ex, Y, ex + dx * w, Y + 2, ex + dx * (w - 1), Y + T, ex, Y + T]).fill(dx > 0 ? mix(scarCol, tok("mudbrick-deep"), 0.25) : scarCol);
      for (let j = 0; j < 9; j++) { const yy = Y + 2 + j * 3.4 + frange(r, -0.8, 0.8); const a0 = frange(r, 0.5, 4), a1 = frange(r, a0 + 3, w - 1); p.line(ex + dx * a0, yy, ex + dx * a1, yy + frange(r, -0.5, 0.9), alpha(tok("mudbrick-deep"), 0.7), 0.7); }
      for (let k = 0; k < 2; k++) { const gy = Y + frange(r, 3, 26); p.begin().poly([ex + dx * 1, gy, ex + dx * frange(r, 4, 8), gy + 1, ex + dx * 2, gy + frange(r, 3, 5)]).fill(alpha(tok("baked-brick-pale"), 0.65)); }
      p.begin().poly([ex + dx * w, Y + 2, ex + dx * (w + 6), Y + 4, ex + dx * (w + 5), Y + T, ex + dx * (w - 1), Y + T]).fill(alpha(tok("bitumen"), dx > 0 ? 0.26 : 0.14));
      p.line(ex + dx * w, Y + 2, ex + dx * (w - 1), Y + T, alpha(tok("mudbrick-deep"), 0.8), 0.9);
    }
  }
  for (const side of [-1, 1]) {
    if (!low(kindAt(e, x + side, y))) continue;
    // a talus slope down to the street beside the bank
    const ex = side < 0 ? X : X + T;
    const w = 8;
    p.begin().poly([ex, Y, ex - side * w, Y, ex - side * w, Y + T, ex, Y + T]).fill(alpha(mix(earth, tok("mudbrick-deep"), side > 0 ? 0.25 : 0), 0.75));
    for (let k = 0; k < 6; k++) { const yy = Y + 3 + k * 5; p.line(ex - side * (w - 1), yy, ex - side * 1, yy + 2, alpha(tok("mudbrick-deep"), 0.5), p.hair); }
    p.begin().poly([ex - side * w, Y, ex - side * (w + frange(r, -1.5, 1.5)), Y + 11, ex - side * (w + frange(r, -1.5, 1.5)), Y + 22, ex - side * w, Y + T], false).stroke(alpha(tok("dust"), 0.35), 1);
  }
}

function guardShelter(p: Pen, x0: number, base: number) {
  const reed = tok("reed-dry"), pole = tok("poplar");
  p.begin().ellipse(x0 + 12, base + 1, 14, 3).fill(alpha(BIT(), 0.3));
  // a lean-to of reed matting on two poles, open to the south
  p.begin().poly([x0, base, x0 + 24, base, x0 + 24, base - 15, x0, base - 15]).fill(mixT("bitumen", "mudbrick-deep", 0.4));
  p.begin().poly([x0 - 2, base - 13, x0 + 26, base - 13, x0 + 24, base - 22, x0, base - 22]).fillOutline(reed);
  for (let k = 0; k < 9; k++) p.line(x0 + 1 + k * 3, base - 21.5, x0 + k * 3, base - 13.5, alpha(outlineOf(reed), 0.5), p.hair);
  for (const px of [x0, x0 + 24]) p.line(px, base, px, base - 14, outlineOf(pole), 1.8);
  // a mat and a water jar inside, spears leaning at the side
  p.rect(x0 + 3, base - 4, 12, 3, mix(reed, tok("mudbrick-shade"), 0.3));
  jar(p, x0 + 19, base - 1, 0.8);
  for (let k = 0; k < 3; k++) {
    const sx = x0 + 27 + k * 2.4;
    p.line(sx, base, sx + 3, base - 24, outlineOf(pole), 1.3);
    p.begin().poly([sx + 3, base - 24, sx + 4.4, base - 28, sx + 2.2, base - 24.6]).fill(tok("copper"));
  }
}

/** Which way people cross a breach: across the wall's line (wall above or below → east-west). */
function breachAxis(e: TileEnv, x: number, y: number): "ew" | "ns" {
  for (let d = 1; d < 9; d++) {
    if (kindAt(e, x, y - d) === "wall" || kindAt(e, x, y + d) === "wall") return "ew";
    if (kindAt(e, x - d, y) === "wall" || kindAt(e, x + d, y) === "wall") return "ns";
  }
  return "ew";
}
const notRubble = (e: TileEnv, x: number, y: number) => kindAt(e, x, y) !== "rubble";
const BREACH = new WeakMap<TileEnv, Map<number, { x0: number; y0: number; x1: number; y1: number }>>();
/** The bounds of the connected run of rubble a tile belongs to. */
function breachBox(e: TileEnv, x: number, y: number) {
  let m = BREACH.get(e);
  if (!m) { m = new Map(); BREACH.set(e, m); }
  const i = idx(e.g, x, y);
  const hit = m.get(i);
  if (hit) return hit;
  const box = { x0: x, y0: y, x1: x, y1: y };
  const seen = [i], q = [[x, y]];
  const mark = new Set([i]);
  while (q.length) {
    const [cx, cy] = q.pop()!;
    box.x0 = Math.min(box.x0, cx); box.x1 = Math.max(box.x1, cx); box.y0 = Math.min(box.y0, cy); box.y1 = Math.max(box.y1, cy);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, j = idx(e.g, nx, ny);
      if (nx < 0 || ny < 0 || nx >= e.g.w || ny >= e.g.h || mark.has(j) || kindAt(e, nx, ny) !== "rubble") continue;
      mark.add(j); seen.push(j); q.push([nx, ny]);
    }
  }
  for (const j of seen) m.set(j, box);
  return box;
}

/**
 * The breach is a wound in the city: raw pale earth dug into pits where bricks were robbed, the
 * heaps pushed to its sides, a footpath worn across it from the traffic through the gap, and
 * weeds starting at its edges as the months pass.
 */
function rubbleGround(p: Pen, e: TileEnv, x: number, y: number) {
  const r = rnd(e, x, y, "rubble");
  const X = x * T, Y = y * T;
  const raw = mix(mixT("baked-brick-pale", "dust", 0.45), tok("mudbrick"), Math.min(1, e.season.scarAge * 1.3));
  p.begin().poly(tilePoly(e, x, y)).fill(raw);
  patches(p, e, x, y, raw, ["mudbrick-shade", "dust", "baked-brick-pale"], 3, 0.3);
  // pits where bricks were dug out, dark on the lit side
  for (let i = 0; i < 2; i++) {
    if (r() < 0.45) continue;
    const px = X + frange(r, 6, 26), py = Y + frange(r, 6, 26), w = frange(r, 4, 7);
    p.begin().ellipse(px, py, w, w * 0.5).fill(alpha(tok("mudbrick-deep"), 0.45));
    p.begin().ellipse(px + 0.8, py + 0.6, w * 0.75, w * 0.32).fill(alpha(tok("mudbrick-shade"), 0.55));
    if (e.season.puddles && r() < 0.5) p.begin().ellipse(px + 1, py + 0.8, w * 0.5, w * 0.2).fill(alpha(tok("canal"), 0.7));
  }
  // the worn path across the breach
  const ax = breachAxis(e, x, y);
  const bb = breachBox(e, x, y);
  const onPath = ax === "ew" ? y === Math.floor((bb.y0 + bb.y1) / 2) : x === Math.floor((bb.x0 + bb.x1) / 2);
  const pth = alpha(mixT("earth-trodden", "dust", 0.35), 0.9);
  p.ctx.save();
  p.begin().poly(tilePoly(e, x, y));
  p.ctx.clip();
  const wob = (k: number) => Math.sin(k * 0.7 + (ax === "ew" ? y : x) * 1.3) * 4;
  p.begin();
  if (ax === "ew") { const cy = Y + 16 + wob(x); p.ctx.moveTo(X - 1, cy); p.ctx.bezierCurveTo(X + 10, cy + 2, X + 22, Y + 16 + wob(x + 1) - 2, X + 33, Y + 16 + wob(x + 1)); }
  else { const cx = X + 16 + wob(y); p.ctx.moveTo(cx, Y - 1); p.ctx.bezierCurveTo(cx + 2, Y + 10, X + 16 + wob(y + 1) - 2, Y + 22, X + 16 + wob(y + 1), Y + 33); }
  if (onPath) { p.stroke(pth, 6); p.stroke(alpha(tok("mudbrick-shade"), 0.25), 0.6); }
  p.ctx.restore();
  // broken brick strewn, thicker toward the breach's sides
  const edgeN = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dy]) => notRubble(e, x + dx, y + dy)).length;
  for (let i = 0; i < 4 + edgeN * 4; i++) sherd(p, X + frange(r, 2, 30), Y + frange(r, 2, 30), r, pick(r, [tok("baked-brick-pale"), tok("mudbrick-shade"), mixT("baked-brick", "mudbrick", 0.4)]));
  // weeds starting along the edges of the wound
  if (e.season.monthsSince >= 1 || e.season.greenTufts) {
    const green = mixT("reed-green", "barley-green", 0.4);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      if (!notRubble(e, x + dx, y + dy)) continue;
      for (let k = 0; k < 2 + Math.min(4, e.season.monthsSince); k++) {
        const wx = X + 16 + dx * 13 + (dy ? frange(r, -14, 14) : frange(r, -2, 2)), wy = Y + 18 + dy * 11 + (dx ? frange(r, -12, 12) : 0);
        for (let b = -1; b <= 1; b++) p.line(wx, wy, wx + b * 1.6, wy - frange(r, 2, 3.6), green, 0.8);
      }
    }
  }
}

/** An altar, stela or well standing in a temple court stands on the court's paving. */
function courtFloorUnder(p: Pen, e: TileEnv, x: number, y: number) {
  if ([[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => kindAt(e, x + dx, y + dy) === "temple_court")) templeCourtGround(p, e, x, y);
}

const WORN = new WeakMap<TileEnv, Set<number>>();
function templeCourtGround(p: Pen, e: TileEnv, x: number, y: number) {
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "court");
  const X = x * T, Y = y * T;
  let worn = WORN.get(e);
  if (!worn) { worn = wornPaths(e); WORN.set(e, worn); }
  // baked brick set in bitumen, paler where feet have worn it
  templePaving(p, e, x, y, worn.has(idx(e.g, x, y)));
  if ((c[1] ?? 0) === 0) sherd(p, X + frange(r, 4, 28), Y + frange(r, 4, 28), r, tok("terracotta"));
  // bitumen-coated bases along the walls: a darker skirt, so the court reads lower than the walls
  const wallN = kindAt(e, x, y - 1) === "temple_wall", wallW = kindAt(e, x - 1, y) === "temple_wall", wallE = kindAt(e, x + 1, y) === "temple_wall";
  if (wallN) { p.rect(X, Y, T, 7, alpha(tok("bitumen"), 0.6)); p.rect(X, Y + 7, T, 5, alpha(tok("bitumen"), 0.25)); }
  if (wallW) p.rect(X, Y, 5, T, alpha(tok("bitumen"), 0.45));
  if (wallE) p.rect(X + T - 4, Y, 4, T, alpha(tok("bitumen"), 0.45));
  // wet sheen in the joints after rain
  if (e.season.mud && r() < 0.25) p.line(X + frange(r, 2, 10), Y + 8 * Math.floor(frange(r, 1, 4)), X + frange(r, 18, 30), Y + 8 * Math.floor(frange(r, 1, 4)), alpha(tok("sky-haze"), 0.4), 1.2);
  // court C7: rows of stela bases along its north wall, and the basin on its limestone stand
  if (courtOf(e, "place.gipar_court_c7").has(idx(e.g, x, y))) {
    if (wallN && kindAt(e, x, y - 1) === "temple_wall" && !e.g.cells[idx(e.g, x, y)].letter && kindAt(e, x - 1, y - 1) !== "door" && kindAt(e, x + 1, y - 1) !== "door") stelaBase(p, X + 16, Y + 14, (x * 3) % 5 === 1);
    if (kindAt(e, x - 1, y) === "stela") basinStand(p, X + 18, Y + 26);
    const bench = c7Bench(e, x, y);
    if (bench && !wallN) drawBench(p, X, Y, bench);
  }
}

function bridgeGround(p: Pen, e: TileEnv, x: number, y: number) {
  waterGround(p, e, x, y);
  const c = ch(e, x, y);
  const horizontal = kindAt(e, x - 1, y) !== "water" || kindAt(e, x + 1, y) !== "water"
    ? !(isWet(kindAt(e, x, y - 1)) && !isWet(kindAt(e, x - 1, y)))
    : true;
  const runH = isWet(kindAt(e, x, y - 1)) || isWet(kindAt(e, x, y + 1)) ? (kindAt(e, x - 1, y) === "bridge" || kindAt(e, x + 1, y) === "bridge" || !isWet(kindAt(e, x - 1, y))) : horizontal;
  const n = 7 + (c[0] ?? 0);
  const log = tok("palm-trunk");
  p.ctx.save();
  if (!runH) {
    p.ctx.translate(x * T + 16, y * T + 16);
    p.ctx.rotate(Math.PI / 2);
    p.ctx.translate(-(x * T + 16), -(y * T + 16));
  }
  // piers
  p.begin().poly([x * T + 2, y * T + 2, x * T + 7, y * T + 2, x * T + 7, y * T + 30, x * T + 2, y * T + 30]).fillOutline(tok("baked-brick"));
  // deck of palm logs across the run
  const w = 26 / n;
  for (let k = 0; k < n; k++) {
    const lx = x * T - 0.5 + k * (33 / n);
    p.begin().poly([lx, y * T + 4, lx + w + 1.6, y * T + 4.5, lx + w + 1.6, y * T + 28, lx, y * T + 28.5]).fill(mix(log, tok("poplar"), (k % 3) * 0.15));
    p.line(lx + 0.6, y * T + 5, lx + 0.6, y * T + 27, alpha(tok("reed-dry"), 0.5), p.hair);
    p.line(lx + w + 1.4, y * T + 5, lx + w + 1.4, y * T + 27.5, outlineOf(log), p.hair);
  }
  p.begin().poly([x * T, y * T + 4, x * T + 32, y * T + 4.5, x * T + 32, y * T + 28, x * T, y * T + 28.5]).outline(log);
  if (e.season.mud) p.withAlpha(0.2, () => p.rect(x * T, y * T + 10, 32, 6, tok("sky-haze")));
  p.ctx.restore();
}

function reedGround(p: Pen, e: TileEnv, x: number, y: number) {
  const r = rnd(e, x, y, "marsh");
  patches(p, e, x, y, groundColour(e, x, y), ["reed-green", "mud-wet"], 3, 0.3);
  // one still pool in some tiles, its sky-lit rim on the far side
  if (!e.season.dusty && r() < 0.45) {
    const px = x * T + frange(r, 9, 23), py = y * T + frange(r, 10, 22), rx = frange(r, 5, 9), ry = frange(r, 2.4, 3.6);
    p.begin().ellipse(px, py, rx + 1.2, ry + 1).fill(alpha(tok("mud-wet"), 0.8));
    p.begin().ellipse(px, py, rx, ry).fill(mixT("canal", "mud-wet", 0.25));
    p.line(px - rx * 0.5, py - ry * 0.4, px + rx * 0.3, py - ry * 0.4, alpha(tok("canal-light"), 0.6), p.hair);
  }
  if (e.season.reeds === "cut") {
    // cut stubble in clumps, and now and then a bundle of cut reed laid to dry
    for (let c = 0; c < 4; c++) {
      const cx = x * T + frange(r, 4, 28), cy = y * T + frange(r, 6, 30);
      for (let i = 0; i < 6; i++) p.line(cx + frange(r, -3, 3), cy + frange(r, -1, 1), cx + frange(r, -3, 3), cy - frange(r, 1.5, 3), mixT("reed-dry", "palm-trunk", 0.3), 0.8);
    }
    if (r() < 0.3) {
      const bx = x * T + frange(r, 8, 22), by = y * T + frange(r, 12, 26);
      p.begin().poly([bx - 8, by, bx + 8, by - 2, bx + 9, by + 1, bx - 7, by + 3]).fillOutline(tok("reed-dry"));
      p.line(bx - 1, by - 1, bx, by + 2, tok("palm-trunk"), 1);
    }
  }
}

function roofFloor(p: Pen, e: TileEnv, x: number, y: number) {
  if (isLoneRoof(e.g, x, y)) {
    p.begin().poly(tilePoly(e, x, y)).fill(mixT("bitumen", "mudbrick-deep", 0.42));
    return templeCourtGround(p, e, x, y);
  }
  // the room's beaten floor, seen when the roof fades
  const r = rnd(e, x, y, "floor");
  patches(p, e, x, y, groundColour(e, x, y), ["mudbrick", "dust"], 2, 0.2);
  if (r() < 0.3) p.begin().poly([x * T + 6, y * T + 8, x * T + 24, y * T + 9, x * T + 23, y * T + 22, x * T + 6, y * T + 21]).fill(alpha(tok("reed-dry"), 0.55));
}

// ---------------------------------------------------------------------------------------------
// Tall renderers: the plateau of walls and roofs, faces, and objects with height.

/** Cap path with rounded convex corners (4 px) on the mass boundary. */
function capPath(p: Pen, e: TileEnv, x: number, y: number, H: number, grp: string) {
  const P = tilePoly(e, x, y, -H);
  const n = !sameGroup(e, x, y - 1, grp), s = !sameGroup(e, x, y + 1, grp);
  const w = !sameGroup(e, x - 1, y, grp), ea = !sameGroup(e, x + 1, y, grp);
  const corner = [n && w, n && ea, s && ea, s && w];
  const ctx = p.ctx;
  ctx.beginPath();
  const pt = (k: number) => [P[(k % 8) * 2], P[(k % 8) * 2 + 1]] as const;
  const R = 4;
  const start = corner[0] ? [pt(0)[0], pt(0)[1] + R] : pt(0);
  ctx.moveTo(start[0], start[1]);
  for (let c = 0; c < 4; c++) {
    const cp = pt(c * 2);
    if (corner[c]) {
      const prev = pt(c * 2 + 7), next = pt(c * 2 + 1);
      const toward = (a: readonly number[], b: readonly number[]) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        return [a[0] + (dx / l) * R, a[1] + (dy / l) * R];
      };
      const a = toward(cp, prev), b = toward(cp, next);
      ctx.lineTo(a[0], a[1]);
      ctx.quadraticCurveTo(cp[0], cp[1], b[0], b[1]);
    } else ctx.lineTo(cp[0], cp[1]);
    const mid = pt(c * 2 + 1);
    ctx.lineTo(mid[0], mid[1]);
  }
  ctx.closePath();
  return { n, s, w, e: ea, P };
}

function strokeCapEdges(p: Pen, e: TileEnv, x: number, y: number, H: number, grp: string, fill: Colour) {
  const o = outlineOf(fill);
  const sides = [!sameGroup(e, x, y - 1, grp), !sameGroup(e, x + 1, y, grp), !sameGroup(e, x, y + 1, grp), !sameGroup(e, x - 1, y, grp)];
  for (let s = 0; s < 4; s++) if (sides[s]) p.begin().poly(tileEdge(e, x, y, s, -H), false).stroke(o);
}

function faceRect(e: TileEnv, x: number, y: number, H: number) {
  const [ax, ay] = V(e, x, y + 1), [bx, by] = V(e, x + 1, y + 1);
  const [mx, my] = M(e, 2 * x + 1, 2 * y + 2);
  return [ax, ay - H, mx, my - H, bx, by - H, bx, by, mx, my, ax, ay];
}

/** A south face: plaster above a band of baked courses, with streaks, flecks and cracks. */
function houseFace(p: Pen, e: TileEnv, x: number, y: number, H: number, opts: { court: boolean; door?: boolean }) {
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "face");
  const F = faceRect(e, x, y, H);
  const plaster = opts.court ? ((c[3] ?? 0) >= 3 ? tok("whitewash-smoked") : tok("whitewash")) : mixT("mudbrick-shade", "mudbrick", 0.15);
  p.begin().poly(F).fill(plaster);
  p.ctx.save();
  p.begin().poly(F);
  p.ctx.clip();
  // baked-brick footing: 3-20 courses as 2-10 px, richer districts in the upper range
  const lo = 3 + Math.round(e.wealth * 6), hi = 8 + Math.round(e.wealth * 12);
  const courses = lo + Math.round(((c[0] ?? 0) / 17) * (hi - lo));
  const band = 2 + ((courses - 3) / 17) * 8;
  const yb = Math.max(F[1], F[11]) + H;
  const top = yb - band;
  p.rect(x * T - 1, top, T + 2, band + 2, mixT("baked-brick", "mudbrick-shade", 0.35));
  const rows = Math.max(1, Math.round(band / 2.2));
  const rh = band / rows;
  for (let j = 0; j < rows; j++) {
    const ry = top + j * rh;
    p.line(x * T, ry, x * T + T, ry, alpha(tok("mudbrick-deep"), 0.7), p.hair);
    const off = ((j + (c[1] ?? 0)) % 2) * 3;
    for (let bx = x * T - off; bx < x * T + T; bx += j % 2 ? 4 : 7) p.line(bx, ry, bx, ry + rh, alpha(tok("mudbrick-deep"), 0.55), p.hair);
  }
  // plaster details: straw flecks, rain streaks, a crack, rising damp
  if (!opts.court) {
    for (let i = 0; i < 5; i++) {
      const fx = x * T + frange(r, 1, 31), fy = top - frange(r, 1, H - band - 1);
      p.line(fx, fy, fx + frange(r, 0.8, 1.8), fy + frange(r, -0.5, 0.5), alpha(tok("reed-dry"), 0.5), p.hair);
    }
  }
  const streak = e.season.mud ? alpha(tok("mudbrick-deep"), 0.6) : alpha(mixT("mudbrick-shade", "mudbrick-deep", 0.5), 0.45);
  for (let i = 0; i < 2 + (c[3] ?? 0) % 3; i++) {
    const sx = x * T + frange(r, 2, 30);
    p.line(sx, F[1] + 0.5, sx + frange(r, -0.3, 0.3), F[1] + frange(r, 3, H - band), streak, p.hair);
  }
  if ((c[2] ?? 0) >= 3) {
    let cx = x * T + frange(r, 6, 26), cy = F[1] + 1;
    p.ctx.beginPath();
    p.ctx.moveTo(cx, cy);
    while (cy < top) { cx += frange(r, -2, 2); cy += frange(r, 2, 4); p.ctx.lineTo(cx, Math.min(cy, top)); }
    p.stroke(alpha(tok("mudbrick-deep"), 0.8), p.hair);
  }
  if ((c[3] ?? 0) === 0 || e.season.mud) p.withAlpha(0.35, () => p.begin().ellipse(x * T + frange(r, 8, 24), top - 1, frange(r, 6, 11), 2.5).fill(tok("mud-wet")));
  p.ctx.restore();
  // rounded ends: a soft darker strip where the face turns
  const westEnd = groupOf(e, x - 1, y) === null || kindAt(e, x - 1, y + 1) === "house_wall";
  const eastEnd = groupOf(e, x + 1, y) === null || kindAt(e, x + 1, y + 1) === "house_wall";
  if (westEnd) p.withAlpha(0.35, () => p.rect(F[0], F[1], 2.5, H, tok("mudbrick-deep")));
  if (eastEnd) p.withAlpha(0.25, () => p.rect(F[4] - 2, F[5], 2, H, tok("mudbrick-deep")));
  // outline: bottom and the ends
  const o = outlineOf(plaster);
  p.begin().poly([F[10], F[11], F[8], F[9], F[6], F[7]], false).stroke(o);
  if (westEnd) p.line(F[0], F[1], F[10], F[11], o, p.lw);
  if (eastEnd) p.line(F[4], F[5], F[6], F[7], o, p.lw);
}

/** A gate or door through a temple wall or the city wall (H = 24): the wall runs on over it as a
 * lintel; it opens as a tall arched doorway with stepped reveals in a south face, or as a dark slot
 * through the wall top when it opens north, east or west (§3.1). */
function doorTall(p: Pen, e: TileEnv, x: number, y: number) {
  const grp = doorGroup(e, x, y);
  const H = heightOf(grp);
  const c = ch(e, x, y);
  const capC = grp === "temple" ? mixT("whitewash", "mudbrick", 0.3) : mixT("mudbrick", "dust", 0.12);
  capPath(p, e, x, y, H, grp);
  p.fill(capC);
  strokeCapEdges(p, e, x, y, H, grp, capC);
  const f = e.facing.get(idx(e.g, x, y));
  if (!sameGroup(e, x, y + 1, grp)) {
    if (grp === "temple") templeFace(p, e, x, y);
    else houseFace(p, e, x, y, H, { court: false });
  }
  if (f === "S" || (!f && !sameGroup(e, x, y + 1, grp))) {
    const F = faceRect(e, x, y, H);
    const base = Math.max(F[7], F[11]);
    const ow = 14, oh = H - 3 - (c[0] ?? 0);
    const ox = x * T + 16 - ow / 2;
    const arch = (inset: number) => {
      p.begin();
      p.ctx.moveTo(ox - inset, base);
      p.ctx.lineTo(ox - inset, base - oh + ow / 2);
      p.ctx.arc(ox + ow / 2, base - oh + ow / 2 - inset, ow / 2 + inset, Math.PI, 0);
      p.ctx.lineTo(ox + ow + inset, base);
      p.ctx.closePath();
    };
    // stepped reveals: two recessed frames round the opening
    arch(3.5);
    p.fill(mixT("whitewash-smoked", "mudbrick-shade", 0.35)).outline(tok("whitewash-smoked"));
    arch(1.5);
    p.fill(mixT("mudbrick-shade", "mudbrick-deep", 0.3));
    arch(0);
    p.fill(mixT("bitumen", "mudbrick-deep", 0.22));
    p.rect(ox + 1.5, base - 2.4, ow - 3, 1.6, alpha(tok("mudbrick-deep"), 0.7));
    const step = mixT("baked-brick-pale", "mudbrick", 0.35);
    p.begin().poly([ox - 4.5, base - 0.5, ox + ow + 4.5, base - 0.5, ox + ow + 5.5, base + 2.6, ox - 5.5, base + 2.6]).fill(step).outline(step);
    if (isNannaGate(e, x, y)) { emblemStandard(p, ox - 10, base + 3); emblemStandard(p, ox + ow + 10, base + 3); }
  } else if (f) {
    doorOnCap(p, e, x, y, capC, H);
  }
}

function doorGround(p: Pen, e: TileEnv, x: number, y: number) {
  p.begin().poly(tilePoly(e, x, y)).fill(mixT("mudbrick-deep", "mudbrick-shade", 0.4));
}

/** City wall remnant: H 24, a jagged broken top, courses with baked patches, pale scars. */
function cityWallTall(p: Pen, e: TileEnv, x: number, y: number) {
  const H = 24;
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "wall");
  const cap = mixT("mudbrick", "dust", 0.12);
  const P = tilePoly(e, x, y, -H);
  // break profile: the cap's edges are bitten into by the demolition
  const jag: number[] = [];
  const steps = 6;
  const bite = (k: number) => (k === 0 || k === steps ? 0 : frange(r, 0.5, 4 + (c[0] ?? 0)));
  jag.push(P[0], P[1]);
  for (let k = 1; k < steps; k++) jag.push(P[0] + (k * (P[4] - P[0])) / steps, P[1] + (k * (P[5] - P[1])) / steps + bite(k));
  jag.push(P[4], P[5], P[8], P[9]);
  for (let k = steps - 1; k > 0; k--) jag.push(P[12] + (k * (P[8] - P[12])) / steps, P[13] + (k * (P[9] - P[13])) / steps - bite(k) * 0.4);
  jag.push(P[12], P[13]);
  p.begin().poly(jag).fill(cap);
  // broken brick ends on the top
  for (let i = 0; i < 6; i++) {
    const bx = x * T + frange(r, 2, 26), by = y * T - H + frange(r, 4, 26);
    p.rect(bx, by, frange(r, 3, 6), 2.2, alpha(pick(r, [tok("mudbrick-shade"), tok("baked-brick"), tok("baked-brick-pale")]), 0.75));
  }
  p.begin().poly(jag).outline(cap);
  if (kindAt(e, x, y + 1) !== "wall") {
    const F = faceRect(e, x, y, H);
    const face = mixT("mudbrick-shade", "mudbrick", 0.25);
    p.begin().poly(F).fill(face);
    p.ctx.save();
    p.begin().poly(F);
    p.ctx.clip();
    for (let j = 0; j < 8; j++) {
      const yy = F[1] + j * 3;
      p.line(x * T, yy, x * T + T, yy, alpha(tok("mudbrick-deep"), 0.45), p.hair);
      for (let bx = x * T - ((j + (c[2] ?? 0)) % 2) * 4; bx < x * T + T; bx += 8) p.line(bx, yy, bx, yy + 3, alpha(tok("mudbrick-deep"), 0.3), p.hair);
    }
    // patches of baked brick
    p.rect(x * T + frange(r, 0, 16), F[1] + frange(r, 8, 16), frange(r, 6, 14), 6, alpha(tok("baked-brick"), 0.7));
    // fresh scars where the facing was torn off: pale, weathering toward mudbrick-shade
    const scar = mix(mixT("baked-brick-pale", "dust", 0.5), tok("mudbrick-shade"), e.season.scarAge);
    const sx = x * T + (c[1] ?? 0) * 5;
    p.begin().poly([sx, F[1], sx + 12, F[1] + 1, sx + 9, F[1] + 9, sx + 13, F[1] + 16, sx + 2, F[1] + 18]).fill(scar);
    if (e.season.gullies && (c[3] ?? 0) < 2) p.line(x * T + 20, F[1] + 2, x * T + 21.5, F[1] + 22, alpha(tok("mud-wet"), 0.8), 1);
    p.ctx.restore();
    p.begin().poly([F[10], F[11], F[8], F[9], F[6], F[7]], false).stroke(outlineOf(face));
    if (kindAt(e, x - 1, y) !== "wall") p.line(F[0], F[1], F[10], F[11], outlineOf(face), p.lw);
    if (kindAt(e, x + 1, y) !== "wall") p.line(F[4], F[5], F[6], F[7], outlineOf(face), p.lw);
  }
}

/** Temple face: whitewashed plaster over a baked-brick dado on a bitumen-coated foot, with the
 * buttress-and-niche rhythm of Mesopotamian temples: one stepped niche per tile, its outer reveal
 * in half shade and its inner slot dark, running from under the coping down to the dado. */
function templeFace(p: Pen, e: TileEnv, x: number, y: number) {
  const H = 24;
  const c = ch(e, x, y);
  const F = faceRect(e, x, y, H);
  const upper = mixT("whitewash", "whitewash-smoked", 0.35);
  p.begin().poly(F).fill(upper);
  p.ctx.save();
  p.begin().poly(F);
  p.ctx.clip();
  const yb = Math.max(F[7], F[11]);
  const top = Math.min(F[1], F[5]);
  const baked = mixT("baked-brick", "mudbrick-shade", 0.2);
  const split = yb - 8;
  p.rect(x * T - 1, split, T + 2, 9, baked);
  for (let j = 0; j < 3; j++) p.line(x * T, split + 0.5 + j * 2.4, x * T + T, split + 0.5 + j * 2.4, alpha(tok("mudbrick-deep"), 0.55), p.hair);
  for (let j = 0; j < 3; j++) for (let bx = x * T + (j % 2) * 3; bx < x * T + T; bx += 6) p.line(bx, split + 0.5 + j * 2.4, bx, split + 2.9 + j * 2.4, alpha(tok("mudbrick-deep"), 0.4), p.hair);
  p.rect(x * T - 1, yb - 1.8, T + 2, 2.8, mixT("bitumen", "mudbrick-deep", 0.3));
  if (!isDublamahWall(e, x, y)) {
    const nx = x * T + 16;
    p.rect(nx - 7, top + 3, 14, split - top - 3, alpha(mixT("whitewash-smoked", "mudbrick-shade", 0.5), 0.45));
    p.rect(nx - 1.6, top + 4.5, 3.2, split - top - 4.5, alpha(mixT("mudbrick-shade", "mudbrick-deep", 0.3), 0.55));
    // the west reveals catch the light, the east are in shade
    p.line(nx - 7, top + 3, nx - 7, split, alpha(outlineOf(upper), 0.3), p.hair);
    p.line(nx + 7, top + 3, nx + 7, split, alpha(tok("whitewash"), 0.8), p.hair);
  }
  // the coping's shadow line and smoke-greyed patches
  p.rect(x * T - 1, top, T + 2, 2.6, alpha(tok("mudbrick-shade"), 0.45));
  if ((c[1] ?? 0) === 0) p.withAlpha(0.25, () => p.rect(x * T + 2, top + 4, 8, 7, tok("whitewash-smoked")));
  p.ctx.restore();
  if (isDublamahWall(e, x, y)) walledGate(p, x * T + 16, yb, H);
  p.begin().poly([F[10], F[11], F[8], F[9], F[6], F[7]], false).stroke(outlineOf(upper));
  if (groupOf(e, x - 1, y) !== "temple") p.line(F[0], F[1], F[10], F[11], outlineOf(upper), p.lw);
  if (groupOf(e, x + 1, y) !== "temple") p.line(F[4], F[5], F[6], F[7], outlineOf(upper), p.lw);
}

function templeWallTall(p: Pen, e: TileEnv, x: number, y: number) {
  if (e.zigCells.has(idx(e.g, x, y))) return;
  const H = 24;
  const cap = mixT("whitewash-smoked", "mudbrick", 0.42);
  capPath(p, e, x, y, H, "temple");
  p.fill(cap);
  // the wall top is thick: a coping band round its outer edges and a seam down its middle line
  p.ctx.save();
  capPath(p, e, x, y, H, "temple");
  p.ctx.clip();
  const sides = [!sameGroup(e, x, y - 1, "temple"), !sameGroup(e, x + 1, y, "temple"), !sameGroup(e, x, y + 1, "temple"), !sameGroup(e, x - 1, y, "temple")];
  for (let sd = 0; sd < 4; sd++) if (sides[sd]) p.begin().poly(tileEdge(e, x, y, sd, -H), false).stroke(mix(cap, tok("whitewash"), 0.45), 7);
  for (let sd = 0; sd < 4; sd++) if (sides[sd]) {
    const [ix, iy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][sd];
    p.ctx.save();
    p.ctx.translate(ix * 4.5, iy * 4.5);
    p.begin().poly(tileEdge(e, x, y, sd, -H), false).stroke(alpha(mix(cap, tok("mudbrick-shade"), 0.5), 0.6), 1);
    p.ctx.restore();
  }
  p.ctx.restore();
  strokeCapEdges(p, e, x, y, H, "temple", cap);
  if (groupOf(e, x, y + 1) !== "temple") templeFace(p, e, x, y);
}

function rubbleTall(p: Pen, e: TileEnv, x: number, y: number) {
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "heaps");
  const X = x * T, Y = y * T;
  // heaps shrink as people carry bricks away; they lie against the breach's sides, off the path
  const shrink = 1 - Math.min(0.45, e.season.monthsSince * 0.03);
  const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]].filter(([dx, dy]) => notRubble(e, x + dx, y + dy));
  const n = sides.length ? 2 + (c[1] ?? 0) : (c[1] ?? 0) % 2;
  for (let h = 0; h < n; h++) {
    const sd = sides.length ? sides[h % sides.length] : [0, 0];
    const hx = X + 16 + sd[0] * 9 + frange(r, -6, 6), hy = Y + 20 + sd[1] * 7 + frange(r, -4, 4), s = frange(r, 4.5, 7.5) * shrink;
    p.begin().ellipse(hx, hy, s * 1.3, s * 0.65).fill(alpha(mixT("mudbrick-shade", "mudbrick-deep", 0.3), 0.6));
    for (let k = 0; k < 10; k++) {
      const bx = hx + frange(r, -s, s), by = hy - frange(r, 0, s * 0.9) + Math.abs(bx - hx) * 0.4;
      const fresh = r() < 0.5 - e.season.scarAge * 0.3;
      const col = fresh ? mixT("baked-brick-pale", "dust", 0.4) : pick(r, [tok("mudbrick-shade"), tok("baked-brick-plum"), mixT("baked-brick", "mudbrick-shade", 0.4)]);
      p.begin().poly([bx - 2, by, bx + 2.2, by - 0.4, bx + 2, by + 1.6, bx - 2.1, by + 1.8]).fill(col).stroke(outlineOf(col), p.hair);
    }
  }
  // pulled-down masonry by the standing wall: whole chunks of coursed baked brick, still mortared,
  // fallen and tilted
  if ([[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => kindAt(e, x + dx, y + dy) === "wall")) {
    for (let k = 0; k < 2; k++) {
      const bx = X + frange(r, 6, 22), by = Y + frange(r, 12, 26), w = frange(r, 9, 13), hh = frange(r, 5, 7), tilt = frange(r, -0.35, 0.35);
      p.ctx.save();
      p.ctx.translate(bx, by);
      p.ctx.rotate(tilt);
      p.begin().ellipse(w / 2, hh + 0.5, w * 0.6, 1.6).fill(alpha(tok("bitumen"), 0.25));
      p.begin().poly([0, 0, w, -0.5, w + 0.5, hh, 0.5, hh + 0.4]).fillOutline(tok("baked-brick"));
      p.begin().poly([0, 0, w, -0.5, w - 1.5, -2.5, -1.2, -2]).fillOutline(mixT("baked-brick", "baked-brick-pale", 0.4));
      for (let j = 1; j < 3; j++) p.line(0.3, (hh * j) / 3, w + 0.2, (hh * j) / 3 - 0.2, alpha(tok("baked-brick-plum"), 0.9), 0.5);
      for (let j = 0; j < 3; j++) for (let b = (j % 2) * 2 + 2; b < w; b += 4) p.line(b, (hh * j) / 3, b, (hh * (j + 1)) / 3, alpha(tok("baked-brick-plum"), 0.7), 0.4);
      p.ctx.restore();
    }
  }
  if ((c[2] ?? 1) === 0) basket(p, X + 22, Y + 14);
}

export function basket(p: Pen, bx: number, by: number) {
  const b = tok("reed-dry");
  p.begin().ellipse(bx, by + 3, 4.6, 2).fill(alpha(tok("bitumen"), 0.2));
  p.begin().poly([bx - 4.5, by - 3, bx + 4.5, by - 3, bx + 3.5, by + 3, bx - 3.5, by + 3]).fillOutline(b);
  p.line(bx - 4, by - 1, bx + 4, by - 1, outlineOf(b), p.hair);
  p.line(bx - 3.8, by + 1, bx + 3.8, by + 1, outlineOf(b), p.hair);
}

function shrineTall(p: Pen, e: TileEnv, x: number, y: number) {
  const c = ch(e, x, y);
  const cx = x * T + 16, base = y * T + 24;
  const inCourt = kindAt(e, x, y + 1) === "temple_court" || kindAt(e, x - 1, y) === "temple_court";
  // stepped altar: bitumen-coated base, baked body, whitewashed top
  const body = inCourt ? mixT("baked-brick", "mudbrick", 0.3) : mixT("mudbrick", "whitewash", 0.35);
  p.begin().poly([cx - 11, base + 2, cx + 11, base + 2, cx + 11, base - 2, cx - 11, base - 2]).fillOutline(mixT("bitumen", "mudbrick-deep", 0.2));
  p.begin().poly([cx - 9, base - 2, cx + 9, base - 2, cx + 9, base - 12, cx - 9, base - 12]).fillOutline(body);
  p.begin().poly([cx - 10, base - 12, cx + 10, base - 12, cx + 8, base - 18, cx - 8, base - 18]).fillOutline(tok("whitewash"));
  // steps up on the south side
  for (let k = 0; k < 2 + (c[2] ?? 0); k++) p.line(cx - 4, base - 3 - k * 2.4, cx + 4, base - 3 - k * 2.4, outlineOf(body), p.hair);
  // niche with an offering
  p.begin().poly([cx - 3, base - 12, cx + 3, base - 12, cx + 3, base - 6, cx - 3, base - 6]).fill(mixT("bitumen", "mudbrick-deep", 0.4));
  p.begin().circle(cx, base - 15, 1.6).fill(tok("terracotta"));
  // the red terracotta guardian (bull-man) beside the altar: madder body, black beard and eyes
  const sides = (c[0] ?? 0) === 2 ? [-1, 1] : [(c[0] ?? 0) === 0 ? -1 : 1];
  if (!inCourt) for (const sd of sides) guardian(p, cx + sd * 13, base + 1);
}

function guardian(p: Pen, gx: number, gy: number) {
  const red = tok("madder");
  p.begin().poly([gx - 2.6, gy, gx + 2.6, gy, gx + 2.2, gy - 7, gx - 2.2, gy - 7]).fillOutline(red);
  p.begin().circle(gx, gy - 9, 2.4).fillOutline(red);
  // horns of the bull-man
  p.line(gx - 2, gy - 11, gx - 3.5, gy - 12.8, outlineOf(red), p.hair);
  p.line(gx + 2, gy - 11, gx + 3.5, gy - 12.8, outlineOf(red), p.hair);
  p.begin().poly([gx - 1.6, gy - 8, gx + 1.6, gy - 8, gx, gy - 4.8]).fill(BIT());
  p.begin().circle(gx - 0.9, gy - 9.6, 0.45).fill(BIT());
  p.begin().circle(gx + 0.9, gy - 9.6, 0.45).fill(BIT());
}

function stelaTall(p: Pen, e: TileEnv, x: number, y: number) {
  if (hammurabiAt(e) === idx(e.g, x, y)) return hammurabiStela(p, x * T + 16, y * T + 30);
  const c = ch(e, x, y);
  const cx = x * T + 16, base = y * T + 25;
  const h = 18 + (c[0] ?? 0) * 3;
  const slab = mixT("haematite", "canal", 0.3);
  p.begin().poly([cx - 9, base + 2, cx + 9, base + 2, cx + 8, base - 3, cx - 8, base - 3]).fillOutline(BIT());
  p.begin();
  p.ctx.moveTo(cx - 5.5, base - 3);
  p.ctx.lineTo(cx - 5, base - h + 4);
  p.ctx.quadraticCurveTo(cx, base - h - 1, cx + 5, base - h + 4);
  p.ctx.lineTo(cx + 5.5, base - 3);
  p.ctx.closePath();
  p.fillOutline(slab);
  // a tiny relief panel at its top: a seated figure before a standing one
  const rel = alpha(mixT("haematite", "silver", 0.4), 0.85);
  p.begin().circle(cx - 2, base - h + 5, 1.1).fill(rel);
  p.rect(cx - 3, base - h + 6.2, 2.2, 3.4, rel);
  p.begin().circle(cx + 2.2, base - h + 4.6, 1).fill(rel);
  p.rect(cx + 1.4, base - h + 5.6, 1.8, 4.4, rel);
  for (let k = 0; k < 4; k++) p.line(cx - 3.5, base - h + 12 + k * 2, cx + 3.5, base - h + 12 + k * 2, alpha(rel, 0.6), p.hair);
  p.line(cx + 3.5, base - h + 5, cx + 4, base - 4, alpha(tok("silver"), 0.3), p.hair);
}

function wellTall(p: Pen, e: TileEnv, x: number, y: number) {
  const c = ch(e, x, y);
  const cx = x * T + 16, cy = y * T + 18;
  const brick = mixT("baked-brick", "mudbrick", 0.3);
  p.begin().ellipse(cx, cy + 2, 11, 6).fill(alpha(BIT(), 0.25));
  p.begin().ellipse(cx, cy, 10, 6.2).fillOutline(brick);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    p.line(cx + Math.cos(a) * 6.5, cy + Math.sin(a) * 3.8, cx + Math.cos(a) * 10, cy + Math.sin(a) * 6.2, outlineOf(brick), p.hair);
  }
  p.begin().ellipse(cx, cy - 0.5, 6.2, 3.6).fill(mixT("canal", "bitumen", 0.55));
  p.begin().ellipse(cx - 1.5, cy - 1, 2.4, 0.8).fill(alpha(tok("canal-light"), 0.6));
  // post with the rope over it
  const sx = (c[1] ?? 0) ? cx + 9 : cx - 9;
  p.begin().poly([sx - 1.2, cy + 2, sx + 1.2, cy + 2, sx + 1, cy - 14, sx - 1, cy - 14]).fillOutline(tok("palm-trunk"));
  p.begin();
  p.ctx.moveTo(sx, cy - 13);
  p.ctx.quadraticCurveTo((sx + cx) / 2, cy - 15, cx, cy - 3);
  p.stroke(tok("reed-dry"), 0.8);
  // a jar beside it
  const jx = cx + [-12, 12, -6, 7][c[0] ?? 0], jy = cy + [5, 4, 7, 7][c[0] ?? 0];
  jar(p, jx, jy, 1);
}

export function jar(p: Pen, jx: number, jy: number, s: number) {
  const t = tok("terracotta");
  p.begin().ellipse(jx, jy + 0.5, 3.2 * s, 1.2 * s).fill(alpha(BIT(), 0.25));
  p.begin();
  p.ctx.moveTo(jx - 1.4 * s, jy - 7 * s);
  p.ctx.quadraticCurveTo(jx - 4.2 * s, jy - 4 * s, jx - 1.6 * s, jy);
  p.ctx.lineTo(jx + 1.6 * s, jy);
  p.ctx.quadraticCurveTo(jx + 4.2 * s, jy - 4 * s, jx + 1.4 * s, jy - 7 * s);
  p.ctx.closePath();
  p.fillOutline(t);
  p.line(jx - 1.5 * s, jy - 7 * s, jx + 1.5 * s, jy - 7 * s, outlineOf(t), p.hair);
  p.line(jx - 1.8 * s, jy - 5 * s, jx - 1.2 * s, jy - 2 * s, alpha(tok("clay-tablet-light"), 0.6), p.hair);
}

function ovenTall(p: Pen, e: TileEnv, x: number, y: number) {
  const c = ch(e, x, y);
  const s = 0.85 + (c[0] ?? 0) * 0.1;
  const cx = x * T + 16, base = y * T + 26;
  const t = tok("terracotta");
  p.begin().ellipse(cx, base, 11 * s, 4 * s).fill(alpha(BIT(), 0.25));
  p.begin();
  p.ctx.moveTo(cx - 10 * s, base);
  p.ctx.bezierCurveTo(cx - 11 * s, base - 14 * s, cx - 5 * s, base - 19 * s, cx - 3 * s, base - 19 * s);
  p.ctx.lineTo(cx + 3 * s, base - 19 * s);
  p.ctx.bezierCurveTo(cx + 5 * s, base - 19 * s, cx + 11 * s, base - 14 * s, cx + 10 * s, base);
  p.ctx.closePath();
  p.fillOutline(t);
  p.begin().ellipse(cx, base - 19 * s, 3.2 * s, 1.3 * s).fill(BIT());
  p.begin().ellipse(cx - 3 * s, base - 10 * s, 2.5 * s, 5 * s).fill(alpha(tok("clay-tablet-light"), 0.3));
  // stoke hole and ash
  p.begin().poly([cx - 3, base, cx - 3, base - 4, cx + 3, base - 4, cx + 3, base]).fill(mixT("bitumen", "mudbrick-deep", 0.3));
  if ((c[2] ?? 0) === 0) p.begin().ellipse(cx + 2, base + 3, 5, 1.6).fill(alpha(tok("whitewash-smoked"), 0.7));
  if ((c[1] ?? 0) === 0) p.line(cx + 4 * s, base - 15 * s, cx + 6 * s, base - 8 * s, outlineOf(t), p.hair);
}

function stallTall(p: Pen, e: TileEnv, x: number, y: number) {
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "stall");
  const wood = tok("poplar");
  const x0 = x * T + 2, x1 = x * T + 30, base = y * T + 26;
  // back wall of reed mat in a poplar frame
  p.begin().poly([x0, base - 2, x1, base - 2, x1, base - 22, x0, base - 22]).fillOutline(tok("reed-dry"));
  for (let k = 1; k < 7; k++) p.line(x0 + k * 4, base - 21, x0 + k * 4, base - 3, alpha(outlineOf(tok("reed-dry")), 0.45), p.hair);
  p.line(x0, base - 22, x0, base, outlineOf(wood), 1.6);
  p.line(x1, base - 22, x1, base, outlineOf(wood), 1.6);
  if (e.shutters) {
    // shutter down: closed front
    p.begin().poly([x0 - 1, base + 1, x1 + 1, base + 1, x1 + 1, base - 18, x0 - 1, base - 18]).fillOutline(wood);
    for (let k = 1; k < 4; k++) p.line(x0 + k * 7, base - 17, x0 + k * 7, base, alpha(outlineOf(wood), 0.6), p.hair);
    p.line(x0 + 2, base - 9, x1 - 2, base - 9, alpha(outlineOf(wood), 0.6), p.hair);
    return;
  }
  // the shutter hinged up as a sunshade
  p.begin().poly([x0 - 2, base - 22, x1 + 2, base - 22, x1 + 3, base - 29, x0 - 3, base - 29]).fillOutline(wood);
  p.line(x0 + 3, base - 22, x0 + 1, base - 13, outlineOf(wood), p.hair);
  // raised bench with goods
  p.begin().poly([x0 + 1, base - 7, x1 - 1, base - 7, x1 - 1, base - 4, x0 + 1, base - 4]).fillOutline(mix(wood, tok("palm-trunk"), 0.3));
  p.line(x0 + 3, base - 4, x0 + 3, base + 1, outlineOf(wood), 1.2);
  p.line(x1 - 3, base - 4, x1 - 3, base + 1, outlineOf(wood), 1.2);
  const goods = c[0] ?? 0;
  for (let k = 0; k < 4; k++) {
    const gx = x0 + 5 + k * 6.3, gy = base - 7;
    switch ((goods + k) % 6) {
      case 0: jar(p, gx, gy, 0.7); break;
      case 1: { // fish
        const f = tok("silver");
        p.begin().ellipse(gx, gy - 1.4, 2.8, 1.1, -0.2).fillOutline(f);
        p.begin().poly([gx + 2.4, gy - 1.8, gx + 4, gy - 2.8, gx + 4, gy - 0.4]).fill(f);
        break;
      }
      case 2: // onions
        for (let o = 0; o < 3; o++) p.begin().circle(gx - 1.5 + o * 1.6, gy - 1.3 - (o % 2), 1.2).fillOutline(mixT("whitewash", "ochre", 0.3));
        break;
      case 3: // bundle of cloth
        p.begin().poly([gx - 2.6, gy, gx + 2.6, gy, gx + 2.2, gy - 3.2, gx - 2.2, gy - 3.2]).fillOutline(pick(r, [tok("wool-cream"), tok("madder"), tok("wool-brown")]));
        break;
      case 4: basketSmall(p, gx, gy); break;
      default: // dates
        for (let o = 0; o < 5; o++) p.begin().circle(gx - 2 + (o % 3) * 1.6, gy - 1 - Math.floor(o / 3) * 1.4, 0.8).fill(tok("baked-brick-plum"));
    }
  }
}
function basketSmall(p: Pen, bx: number, by: number) {
  p.begin().poly([bx - 2.8, by - 3, bx + 2.8, by - 3, bx + 2.2, by, bx - 2.2, by]).fillOutline(tok("reed-dry"));
}

function quayTall(p: Pen, e: TileEnv, x: number, y: number) {
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "cargo");
  const waterSide = isWet(kindAt(e, x - 1, y)) ? -1 : isWet(kindAt(e, x + 1, y)) ? 1 : 0;
  // palm-log mooring posts along the water edge
  if (waterSide && (c[0] ?? 0) < 2) {
    const px = x * T + (waterSide < 0 ? 5 : 27), py = y * T + 10 + (c[0] ?? 0) * 8;
    const log = tok("palm-trunk");
    p.begin().ellipse(px, py + 1, 2.6, 1.1).fill(alpha(BIT(), 0.3));
    p.begin().poly([px - 1.6, py + 1, px + 1.6, py + 1, px + 1.4, py - 8, px - 1.4, py - 8]).fillOutline(log);
    p.begin().ellipse(px, py - 8, 1.4, 0.6).fill(mix(log, tok("reed-dry"), 0.4));
    p.line(px + 1.2, py - 5, px + (waterSide < 0 ? -4 : 4), py - 2, tok("reed-dry"), 0.8);
  }
  if (waterSide && (c[0] ?? 0) === 0 && (c[2] ?? 0) === 0) {
    // a gangplank run out over the water to a boat being unloaded
    const gx = x * T + (waterSide < 0 ? 0 : T), gy = y * T + 20;
    const wood = mixT("poplar", "palm-trunk", 0.3);
    p.begin().poly([gx, gy - 3, gx + waterSide * 22, gy - 1, gx + waterSide * 22, gy + 3, gx, gy + 3]).fillOutline(wood);
    for (let k = 1; k < 5; k++) p.line(gx + waterSide * k * 4.4, gy - 2.6, gx + waterSide * k * 4.4, gy + 3, alpha(outlineOf(wood), 0.6), p.hair);
  }
  // cargo: bales, jars and baskets on part of the quay
  const cargo = c[1] ?? 0;
  if (cargo < 3) {
    const bx = x * T + (waterSide < 0 ? 20 : 12), by = y * T + 14 + frange(r, 0, 10);
    if (cargo === 0) bale(p, bx, by);
    else if (cargo === 1) { jar(p, bx - 3, by + 4, 0.9); jar(p, bx + 3, by + 5, 0.85); }
    else basket(p, bx, by + 2);
  }
}

/**
 * The landing behind the quay (§13 quay): goods set down between the boats and the booths —
 * stacked bales, jar stacks, coiled rope, nets drying on poles, a porter's sledge. Only on street
 * tiles within two tiles of the quay edge, and never on the tile straight in front of a door.
 */
function landingTall(p: Pen, e: TileEnv, x: number, y: number) {
  if (e.g.id !== "district.karum") return;
  let near = 0;
  for (let d = 1; d <= 2 && !near; d++) if (kindAt(e, x - d, y) === "quay" || kindAt(e, x + d, y) === "quay") near = d;
  if (!near) return;
  if ([[0, -1], [0, 1], [1, 0], [-1, 0]].some(([dx, dy]) => kindAt(e, x + dx, y + dy) === "door" || kindAt(e, x + dx, y + dy) === "stall")) return;
  const r = rnd(e, x, y, "landing");
  const u = r();
  if (u > 0.62) return;
  const X = x * T, Y = y * T;
  if (u < 0.16) {
    // bales of wool and reed-wrapped cargo, two on the ground and one on top
    bale(p, X + 10, Y + 20); bale(p, X + 21, Y + 22); bale(p, X + 15, Y + 13);
  } else if (u < 0.3) {
    // a stack of jars: a row of four with two laid on them, stoppered with clay
    for (let k = 0; k < 4; k++) jar(p, X + 6 + k * 6.5, Y + 26, 0.85);
    for (let k = 0; k < 2; k++) {
      const jx = X + 11 + k * 9, jy = Y + 16;
      p.begin().ellipse(jx, jy, 5.2, 2.6).fillOutline(tok("terracotta"));
      p.begin().circle(jx - 4.6, jy, 1.4).fill(mixT("mudbrick", "dust", 0.4));
    }
  } else if (u < 0.4) {
    // coiled palm-fibre rope
    const cx = X + 16 + frange(r, -5, 5), cy = Y + 20;
    const rope = mixT("palm-trunk", "reed-dry", 0.45);
    p.begin().ellipse(cx + 1, cy + 2, 9, 3.5).fill(alpha(BIT(), 0.25));
    for (let k = 0; k < 4; k++) p.begin().ellipse(cx, cy, 8 - k * 1.8, 4 - k * 0.9).stroke(k % 2 ? rope : outlineOf(rope), 1.3);
    p.line(cx + 8, cy, cx + 14, cy + 4, rope, 1.3);
  } else if (u < 0.52) {
    // a net drying on two poles
    const pole = tok("poplar");
    const ax = X + 4, bx = X + 28, top = Y + 4, base = Y + 26;
    p.begin().ellipse(X + 16, base + 1, 13, 2).fill(alpha(BIT(), 0.2));
    for (const px of [ax, bx]) { p.line(px, base, px, top, outlineOf(pole), 2.2); p.line(px, base, px, top, pole, 1); }
    const net = alpha(mixT("reed-dry", "wool-brown", 0.4), 0.85);
    p.begin();
    p.ctx.moveTo(ax, top + 1);
    p.ctx.quadraticCurveTo(X + 16, top + 9, bx, top + 1);
    p.ctx.lineTo(bx - 2, base - 4);
    p.ctx.quadraticCurveTo(X + 16, base - 1, ax + 2, base - 4);
    p.ctx.closePath();
    p.fill(alpha(mixT("reed-dry", "wool-brown", 0.4), 0.25));
    for (let k = 1; k < 7; k++) p.line(ax + k * 3.4, top + 2 + Math.sin(k / 7 * 3.14) * 5, ax + 1 + k * 3.3, base - 3, net, p.hair);
    for (let k = 1; k < 4; k++) p.line(ax + 1, top + 1 + k * 5, bx - 1, top + 1 + k * 5 + 2, net, p.hair);
    // floats of gourd along the head rope
    for (let k = 0; k < 3; k++) p.begin().circle(ax + 6 + k * 7, top + 3 + Math.sin((k + 1) / 4 * 3.14) * 4, 1.3).fill(tok("ochre"));
  } else {
    // a porter's sledge with sacks of barley
    const sx = X + 6, sy = Y + 22;
    const wood = tok("poplar");
    p.line(sx, sy + 3, sx + 22, sy + 3, outlineOf(wood), 2.2);
    p.line(sx - 2, sy + 1, sx + 1, sy + 3.5, outlineOf(wood), 1.6);
    for (let k = 0; k < 3; k++) {
      const c = mixT("reed-dry", "wool-cream", 0.4);
      p.begin().ellipse(sx + 4 + k * 7, sy - 1, 4, 3.4).fillOutline(c);
      p.line(sx + 3 + k * 7, sy - 4, sx + 5 + k * 7, sy - 4, outlineOf(c), 0.9);
    }
  }
}

export function bale(p: Pen, bx: number, by: number) {
  const b = mixT("reed-dry", "wool-brown", 0.25);
  p.begin().ellipse(bx, by + 4.5, 7, 2).fill(alpha(BIT(), 0.25));
  p.begin().poly([bx - 6, by + 4, bx + 6, by + 4, bx + 6, by - 3, bx - 6, by - 3]).fillOutline(b);
  p.begin().poly([bx - 6, by - 3, bx + 6, by - 3, bx + 4, by - 6, bx - 4, by - 6]).fillOutline(mix(b, tok("wool-cream"), 0.25));
  p.line(bx - 1, by - 5.8, bx - 1, by + 4, tok("palm-trunk"), 0.9);
  p.line(bx + 3, by - 5, bx + 3, by + 4, tok("palm-trunk"), 0.9);
}

// ---------------------------------------------------------------------------------------------
// Palms and reeds: trunks are static; crowns and clumps sway (drawn per frame from sprites).

export function palmTrunk(p: Pen, e: TileEnv, x: number, y: number) {
  const g = palmGeom(e, x, y);
  const t = tok("palm-trunk");
  p.begin().ellipse(g.bx, g.by, 5, 2).fill(alpha(BIT(), 0.22));
  p.begin();
  p.ctx.moveTo(g.bx - 2.6, g.by);
  p.ctx.quadraticCurveTo(g.bx - 2.2 + g.lean * 0.4, g.by - g.h * 0.5, g.tx - 1.6, g.ty);
  p.ctx.lineTo(g.tx + 1.6, g.ty);
  p.ctx.quadraticCurveTo(g.bx + 2.2 + g.lean * 0.4, g.by - g.h * 0.5, g.bx + 2.6, g.by);
  p.ctx.closePath();
  p.fillOutline(t);
  // diamond leaf scars up the trunk
  const scar = alpha(mixT("palm-trunk", "bitumen", 0.45), 0.85);
  for (let k = 2; k < g.h - 2; k += 3) {
    const f = k / g.h;
    const sx = g.bx + (g.tx - g.bx) * f * f, sy = g.by - k;
    p.line(sx - 1.8, sy + 0.8, sx, sy - 0.4, scar, p.hair);
    p.line(sx, sy - 0.4, sx + 1.8, sy + 0.8, scar, p.hair);
  }
}

export interface PalmGeom { bx: number; by: number; tx: number; ty: number; h: number; lean: number; fronds: number; turn: number }
export function palmGeom(e: TileEnv, x: number, y: number): PalmGeom {
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "palmpos");
  const h = 34 + (c[0] ?? 0) * 7;
  const lean = ((c[1] ?? 2) - 2) * 3;
  const bx = x * T + 16 + frange(r, -5, 5), by = y * T + 24 + frange(r, -4, 5);
  return { bx, by, tx: bx + lean, ty: by - h, h, lean, fronds: 7 + (c[2] ?? 0), turn: (c[3] ?? 0) * 0.4 };
}

/** The crown of fronds, drawn around (0, 0) = the trunk top. */
export function palmCrown(p: Pen, e: TileEnv, x: number, y: number) {
  const g = palmGeom(e, x, y);
  const r = rnd(e, x, y, "crown");
  const green = tok("palm-green");
  const dark = mixT("palm-green", "bitumen", 0.3);
  const light = mixT("palm-green", "barley-green", 0.35);
  const fronds: { a: number; l: number; dry: boolean }[] = [];
  for (let k = 0; k < g.fronds; k++) fronds.push({ a: g.turn + (k / g.fronds) * Math.PI * 2 + frange(r, -0.2, 0.2), l: frange(r, 13, 19), dry: r() < 0.12 });
  // back fronds first (pointing up), then the drooping front ones
  fronds.sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
  for (const f of fronds) {
    const dx = Math.cos(f.a), dy = Math.sin(f.a) * 0.55;
    const ex = dx * f.l, ey = dy * f.l + 6 + Math.abs(dx) * 4;
    const mx = dx * f.l * 0.5, my = dy * f.l * 0.5 - 5;
    const col = f.dry ? mixT("reed-dry", "ochre", 0.3) : dy > 0.1 ? green : dark;
    // the frond: a tapered leaf with pinnae ticks
    const nx = -dy, ny = dx;
    const w = 2.6;
    p.begin();
    p.ctx.moveTo(0, 0);
    p.ctx.quadraticCurveTo(mx + nx * w, my + ny * w, ex, ey);
    p.ctx.quadraticCurveTo(mx - nx * w, my - ny * w, 0, 0);
    p.fillOutline(col);
    for (let k = 1; k < 6; k++) {
      const t = k / 6;
      const px = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * mx + t * t * ex;
      const py = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * my + t * t * ey;
      p.line(px, py, px + nx * 3.2 + dx * 1.5, py + ny * 3.2 + 2, col, p.hair);
      p.line(px, py, px - nx * 3.2 + dx * 1.5, py - ny * 3.2 + 2, col, p.hair);
    }
    if (!f.dry && dy > 0) p.line(mx * 0.3, my * 0.3 - 1, mx, my - 1, alpha(light, 0.8), p.hair);
  }
  // fruit clusters by month: green in v, yellow-red in vi-vii
  if (e.season.dates !== "none") {
    const fc = e.season.dates === "green" ? mixT("palm-green", "barley-green", 0.5) : tok("ochre");
    for (let k = 0; k < 3; k++) {
      const ax = (k - 1) * 3.5, ay = 4;
      for (let d = 0; d < 6; d++) p.begin().circle(ax + frange(r, -1.6, 1.6), ay + frange(r, 0, 4), 0.95).fill(d % 3 === 0 && e.season.dates === "ripe" ? tok("madder") : fc);
    }
  }
  p.begin().circle(0, 0.5, 2).fill(mixT("palm-trunk", "palm-green", 0.3));
}

export function reedClump(p: Pen, e: TileEnv, x: number, y: number, ox: number, oy: number) {
  const c = ch(e, x, y);
  const r = rnd(e, x, y, "reeds");
  const st = e.season.reeds;
  if (st === "cut") return;
  const col = st === "green" ? tok("reed-green") : tok("reed-dry");
  const n = 6 + (c[0] ?? 0) * 2;
  for (let k = 0; k < n; k++) {
    const bx = ox + frange(r, -8, 8), h = frange(r, 9, 17), lean = frange(r, -2.5, 2.5) + ((c[2] ?? 1) - 1);
    p.begin();
    p.ctx.moveTo(bx, oy);
    p.ctx.quadraticCurveTo(bx + lean * 0.3, oy - h * 0.6, bx + lean, oy - h);
    p.stroke(k % 3 === 0 ? outlineOf(col) : col, 1.1);
    if (k % 3 === 0 && (c[1] ?? 0) > 0) p.begin().ellipse(bx + lean, oy - h - 1.5, 1.2, 2.6, lean * 0.1).fill(st === "green" ? mixT("reed-dry", "wool-cream", 0.3) : tok("wool-cream"));
  }
}

// ---------------------------------------------------------------------------------------------

const noop: DrawFn = () => {};

/** The registry: one renderer per legend tile id (§2.5), plus `unknown` (drawn as earth-trodden). */
export const TILE_RENDERERS: Record<string, TileRenderer> = {
  wall: { ground: noop, tall: cityWallTall },
  rampart: { ground: rampartGround, tall: rampartTall },
  rubble: { ground: rubbleGround, tall: rubbleTall },
  street: { ground: (p, e, x, y) => streetDetail(p, e, x, y, false), tall: landingTall },
  alley: { ground: (p, e, x, y) => streetDetail(p, e, x, y, true) },
  house_wall: { ground: noop, tall: houseTall },
  door: { ground: doorGround, tall: (p, e, x, y) => (massAt(e, x, y) ? houseTall(p, e, x, y) : doorTall(p, e, x, y)) },
  courtyard: { ground: courtyardGround, tall: courtTall },
  water: { ground: waterGround },
  quay: { ground: quayGround, tall: quayTall },
  field: { ground: fieldGround },
  palm: { ground: groveGround, tall: palmTrunk },
  reed: { ground: reedGround },
  shrine: { ground: courtFloorUnder, tall: shrineTall },
  temple_wall: { ground: noop, tall: templeWallTall },
  temple_court: { ground: templeCourtGround },
  stela: { ground: courtFloorUnder, tall: stelaTall },
  well: { ground: courtFloorUnder, tall: wellTall },
  oven: { ground: noop, tall: ovenTall },
  roof: { ground: roofFloor, tall: houseTall },
  bridge: { ground: bridgeGround },
  open: { ground: openGround },
  stall: { ground: noop, tall: stallTall },
  unknown: { ground: (p, e, x, y) => p.begin().poly(tilePoly(e, x, y)).fill(tok("earth-trodden")) },
};

/** Tall kinds whose footprint casts a wall shadow (§2.6). */
export const SHADOW_KINDS = new Set(["wall", "house_wall", "roof", "door", "temple_wall", "shrine", "stela", "oven", "stall", "well"]);
