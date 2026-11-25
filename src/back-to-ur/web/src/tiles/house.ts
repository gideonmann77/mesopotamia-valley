// Houses as buildings (docs/client/README.md §2.5 house_wall, door, roof, courtyard; §3.1). The
// solid mass of house walls and roofed rooms is one plateau H = 16 cut into lots (lots.ts): each
// lot's roof is a single mass in its own tone with a parapet round it; its south faces show mud
// plaster over baked-brick footings (taller on richer houses) and its east edges a narrow return
// face, so every building edge that faces south or east reads as a wall; doors are dark arched
// openings with thresholds; courts are open wells with their hearth, jars and loom.

import { cellTile, idx } from "../map/grid.ts";
import { alpha, mix, mixT, outlineOf, tok, type Colour, type TokenName } from "../palette.ts";
import { frange, pick, rngFor, type Rand } from "../rng.ts";
import { M, T, tilePoly, V, type TileEnv } from "./env.ts";
import { isHouseMass, ROOF_TONES, type Lot, type RoofThing } from "./lots.ts";
import type { Pen } from "./pen.ts";
import { detailRng } from "./variation.ts";

export const HOUSE_H = 16;
const ch = (e: TileEnv, x: number, y: number) => e.v.choice[idx(e.g, x, y)] ?? [];
const BIT = () => tok("bitumen");
const DOORWAY = () => mixT("bitumen", "mudbrick-deep", 0.22);

export function lotAt(e: TileEnv, x: number, y: number): Lot | null {
  if (x < 0 || y < 0 || x >= e.g.w || y >= e.g.h) return null;
  const l = e.lots.lotOf[idx(e.g, x, y)];
  return l >= 0 ? e.lots.lots[l] : null;
}

/** A roof tile of the place the player is inside: faded so the room below shows. */
export function isFadedRoof(e: TileEnv, x: number, y: number): boolean {
  return !!e.faded && cellTile(e.g, x, y) === "roof" && e.g.regionOf[idx(e.g, x, y)] === e.faded;
}

/** Part of the drawn house plateau (a faded roof is not: the walls round it show their faces). */
export const massAt = (e: TileEnv, x: number, y: number) =>
  isHouseMass(e.g, x, y) && !isFadedRoof(e, x, y) && !e.lots.wellAt[idx(e.g, x, y)];

/** The roof colour of a lot, weathered by the season. */
export function lotTone(e: TileEnv, lot: Lot): Colour {
  const base = ROOF_TONES[lot.tone].colour;
  if (e.season.mud) return mix(base, tok("mudbrick-shade"), 0.16);
  if (e.season.dusty) return mix(base, tok("dust"), 0.25);
  return base;
}

/** How far a lot's street wall stands back from the line on its north side (0-4.5 px), so a row
 * of houses along a lane steps in and out instead of running as one ruled edge. */
export function setbackOf(e: TileEnv, lot: Lot): number {
  return [0, 0, 1.5, 3, 4.5][rngFor(`${e.g.id}:setback:${lot.id}`)() * 5 | 0];
}

/** The tile's cap polygon, its north points pulled in by the lot's setback where it faces out. */
function capPoly(e: TileEnv, x: number, y: number, H: number) {
  const P = tilePoly(e, x, y, -H);
  const lot = lotAt(e, x, y);
  if (lot && !massAt(e, x, y - 1)) {
    const sb = setbackOf(e, lot);
    // NW, N-mid and NE; a corner shared with a neighbour that does not step keeps its place
    P[3] += sb;
    if (!massAt(e, x - 1, y) || lotAt(e, x - 1, y)?.id === lot.id) P[1] += sb;
    if (!massAt(e, x + 1, y) || lotAt(e, x + 1, y)?.id === lot.id) P[5] += sb;
  }
  return P;
}

function capEdge(e: TileEnv, x: number, y: number, side: number, H: number): number[] {
  const P = capPoly(e, x, y, H);
  const at = (k: number) => [P[(k % 8) * 2], P[(k % 8) * 2 + 1]];
  return [...at(side * 2), ...at(side * 2 + 1), ...at(side * 2 + 2)];
}

/** Cap path with rounded convex corners (4 px) where the mass turns (§2.5: corners are rounded). */
function capPath(p: Pen, e: TileEnv, x: number, y: number, H: number) {
  const P = capPoly(e, x, y, H);
  const out = [!massAt(e, x, y - 1), !massAt(e, x + 1, y), !massAt(e, x, y + 1), !massAt(e, x - 1, y)];
  const corner = [out[0] && out[3], out[0] && out[1], out[2] && out[1], out[2] && out[3]];
  const ctx = p.ctx;
  const pt = (k: number) => [P[(k % 8) * 2], P[(k % 8) * 2 + 1]] as const;
  const R = 5;
  ctx.beginPath();
  for (let c = 0; c < 4; c++) {
    const cp = pt(c * 2);
    if (corner[c]) {
      const toward = (a: readonly number[], b: readonly number[]) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        return [a[0] + (dx / l) * R, a[1] + (dy / l) * R];
      };
      const a = toward(cp, pt(c * 2 + 7)), b = toward(cp, pt(c * 2 + 1));
      if (c === 0) ctx.moveTo(a[0], a[1]); else ctx.lineTo(a[0], a[1]);
      ctx.quadraticCurveTo(cp[0], cp[1], b[0], b[1]);
    } else if (c === 0) ctx.moveTo(cp[0], cp[1]);
    else ctx.lineTo(cp[0], cp[1]);
    const mid = pt(c * 2 + 1);
    ctx.lineTo(mid[0], mid[1]);
  }
  ctx.closePath();
  return { out, corner };
}

const INWARD = [[0, 1], [-1, 0], [0, -1], [1, 0]] as const;
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

/** The tall pass for every tile of a house mass. */
export function houseTall(p: Pen, e: TileEnv, x: number, y: number, bare = false) {
  const lot = lotAt(e, x, y);
  if (!lot || isFadedRoof(e, x, y)) return;
  if (e.lots.wellAt[idx(e.g, x, y)]) return lightWell(p, e, x, y, lot);
  const H = HOUSE_H;
  const i = idx(e.g, x, y);
  const top = lotTone(e, lot);
  const X = x * T, Y = y * T - H;
  const { out } = capPath(p, e, x, y, H);
  p.fill(top);
  // one mass, no tile grid: the fill runs a little past the tile so neighbouring caps of the same
  // roof meet without an anti-aliased seam (outer edges are covered by the outline below)
  p.stroke(top, 1.4);
  p.ctx.save();
  capPath(p, e, x, y, H);
  p.ctx.clip();
  roofTexture(p, e, x, y, lot, top);
  // parapets: a lit band along every edge the lot does not share with itself, and the shade it
  // casts on the roof just inside; higher parapets throw a wider shade
  const sideOf = (s: number) => {
    const [dx, dy] = SIDES[s];
    const o = lotAt(e, x + dx, y + dy);
    return { other: !o || o.id !== lot.id || !massAt(e, x + dx, y + dy), mass: massAt(e, x + dx, y + dy) };
  };
  const pw = 1.6 + lot.parapet * 0.9;
  const lit = mix(top, tok("whitewash"), lot.thin ? 0.12 : 0.3);
  const shade = alpha(mix(top, tok("mudbrick-deep"), 0.45), 0.55);
  if (!lot.thin) {
    for (let s = 0; s < 4; s++) {
      if (!sideOf(s).other) continue;
      const edge = capEdge(e, x, y, s, H);
      p.begin().poly(edge, false).stroke(lit, pw * 2);
      const [ix, iy] = INWARD[s];
      p.ctx.save();
      p.ctx.translate(ix * (pw + 0.2), iy * (pw + 0.2));
      p.begin().poly(edge, false).stroke(shade, s === 0 || s === 3 ? 1.6 + lot.parapet * 0.5 : 1.3 + lot.parapet * 0.3);
      p.ctx.restore();
    }
  } else {
    // a plain wall top: a rounded coping, lit along its length
    p.withAlpha(0.5, () => p.rect(X, Y + 12, T, 3, mix(top, tok("whitewash"), 0.25)));
  }
  if (lot.stairAt === i) stairHead(p, X, Y, ch(e, x, y), top);
  else if (!lot.thin && !bare && lot.thingTiles.indexOf(i) < 0 && cellTile(e.g, x, y) !== "door") roofDetail(p, e, x, y, lot, top, sideOf(0).other);
  p.ctx.restore();
  // the outline of the mass, and the seam where two houses' parapets meet
  for (let s = 0; s < 4; s++) {
    const sd = sideOf(s);
    if (!sd.other) continue;
    const edge = capEdge(e, x, y, s, H);
    if (!out[s] && sd.mass) p.begin().poly(edge, false).stroke(alpha(mix(top, tok("mudbrick-deep"), 0.7), 0.9), p.hair * 1.6);
  }
  capPath(p, e, x, y, H);
  p.ctx.save();
  // stroke only the outer edges by clipping the full outline stroke to sides that face outward
  for (let s = 0; s < 4; s++) {
    if (!out[s]) continue;
    p.begin().poly(capEdge(e, x, y, s, H), false).stroke(outlineOf(top));
  }
  p.ctx.restore();
  const k = cellTile(e.g, x, y);
  if (k === "door") doorOnCap(p, e, x, y, top);
  const ti = lot.thingTiles.indexOf(i);
  if (ti >= 0 && !lot.thin && !bare) roofThing(p, e, X, Y, lot, ti);
  // the faces: south (with its door when the door opens south) and the east return
  if (!massAt(e, x, y + 1)) {
    southFace(p, e, x, y, lot, k === "door" && e.facing.get(i) === "S");
    if (!lot.thin && k !== "door" && (x * 7 + lot.id * 3) % 5 === 0) roofDrain(p, e, x, y, lot);
  }
  if (!massAt(e, x + 1, y)) eastFace(p, e, x, y, lot);
}

/** Lot-level texture: world-anchored, quiet, and different by finish. Never a field of cracks. */
function roofTexture(p: Pen, e: TileEnv, x: number, y: number, lot: Lot, top: Colour) {
  const r = detailRng(e.g, e.v, x, y, "rooftex");
  const X = x * T, Y = y * T - HOUSE_H;
  const fin = ROOF_TONES[lot.tone].finish;
  if (fin === "mud") {
    if (r() < 0.55) p.begin().ellipse(X + frange(r, 6, 26), Y + frange(r, 6, 26), frange(r, 6, 11), frange(r, 4, 7)).fill(alpha(mix(top, r() < 0.5 ? tok("mudbrick-shade") : tok("dust"), 0.4), 0.35));
    for (let k = 0; k < 5; k++) {
      const fx = X + frange(r, 2, 30), fy = Y + frange(r, 2, 30), a = frange(r, 0, 3.14);
      p.line(fx, fy, fx + Math.cos(a) * 2.4, fy + Math.sin(a) * 2.4, alpha(tok("reed-dry"), 0.55), p.hair);
    }
  } else if (fin === "whitewash") {
    // limewash over mud: brush sweeps, a grey bloom of grime in the hollows, hairline crazing
    for (let k = 0; k < 2; k++) {
      const bx = X + frange(r, 2, 18), by = Y + frange(r, 4, 28), l = frange(r, 9, 16);
      p.line(bx, by, bx + l, by + frange(r, -1.5, 1.5), alpha(mix(top, tok("whitewash-smoked"), 0.6), 0.55), 1.4);
    }
    if (r() < 0.5) {
      const cx = X + frange(r, 6, 26), cy = Y + frange(r, 6, 26);
      p.begin().ellipse(cx, cy, frange(r, 5, 9), frange(r, 3, 5)).fill(alpha(mix(top, tok("mudbrick-shade"), 0.35), 0.35));
    }
    if (r() < 0.35) {
      let cx = X + frange(r, 4, 28), cy = Y + frange(r, 4, 14);
      p.ctx.beginPath(); p.ctx.moveTo(cx, cy);
      for (let k = 0; k < 4; k++) { cx += frange(r, -3, 3); cy += frange(r, 2, 4); p.ctx.lineTo(cx, cy); }
      p.stroke(alpha(mix(top, tok("mudbrick-deep"), 0.5), 0.5), p.hair);
    }
  } else if (fin === "weathered") {
    // the mud showing through old whitewash
    if (r() < 0.7) {
      const cx = X + frange(r, 4, 28), cy = Y + frange(r, 4, 28);
      const pts: number[] = [];
      for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28; const m = frange(r, 3, 8); pts.push(cx + Math.cos(a) * m * 1.4, cy + Math.sin(a) * m); }
      p.begin().poly(pts).fill(alpha(mixT("mudbrick", "dust", 0.2), 0.6));
    }
  } else if (fin === "patched") {
    // fresh mud slapped over old: soft-edged darker patches
    if (r() < 0.6) {
      const cx = X + frange(r, 6, 26), cy = Y + frange(r, 6, 26);
      const pts: number[] = [];
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28; const m = frange(r, 4, 9); pts.push(cx + Math.cos(a) * m * 1.3, cy + Math.sin(a) * m * 0.9); }
      p.begin().poly(pts).fill(alpha(mix(top, tok("mudbrick-shade"), 0.4), 0.55));
    }
  }

}

/**
 * What a real mud roof has between its furniture (§3.1): reed mats of different ages, a darker
 * patch of fresh plaster, sleeping mats, a low reed windbreak along the north parapet. Laid on a
 * lattice (one tile in three of every row, shifted per lot) so no roof field larger than about
 * three tiles square is plain.
 */
function roofDetail(p: Pen, e: TileEnv, x: number, y: number, lot: Lot, top: Colour, northOut: boolean) {
  const r = rngFor(`${e.g.id}:roofdetail:${x}:${y}`);
  const on = (x + 2 * y + lot.id) % 3 === 0 ? r() < 0.7 : r() < 0.06;
  if (!on) return;
  const X = x * T, Y = y * T - HOUSE_H;
  const reed = tok("reed-dry");
  const mat = (cx: number, cy: number, w: number, h: number, c: Colour, a: number) => {
    p.ctx.save();
    p.ctx.translate(cx, cy);
    p.ctx.rotate(a);
    p.begin().poly([-w / 2, -h / 2, w / 2, -h / 2 + 0.6, w / 2 - 0.4, h / 2, -w / 2 + 0.5, h / 2 - 0.4]).fill(c);
    for (let k = -w / 2 + 2; k < w / 2; k += 2.2) p.line(k, -h / 2 + 0.6, k, h / 2 - 0.6, alpha(mix(c, tok("mudbrick-deep"), 0.4), 0.55), p.hair);
    p.line(-w / 2, -h / 2, w / 2, -h / 2 + 0.6, alpha(outlineOf(c), 0.6), p.hair);
    p.line(-w / 2 + 0.5, h / 2 - 0.4, w / 2 - 0.4, h / 2, alpha(outlineOf(c), 0.6), p.hair);
    p.ctx.restore();
  };
  const kinds = northOut ? ["oldmat", "freshmat", "plaster", "windbreak", "windbreak", "sleeping"] : ["oldmat", "freshmat", "plaster", "plaster", "sleeping", "oldmat"];
  const kind = pick(r, kinds);
  const cx = X + frange(r, 11, 21), cy = Y + frange(r, 12, 20);
  switch (kind) {
    case "oldmat": // a mat left out for years, gone grey and frayed
      mat(cx, cy, frange(r, 16, 22), frange(r, 11, 15), mix(reed, tok("whitewash-smoked"), 0.55), frange(r, -0.25, 0.25));
      p.line(cx - 6, cy + 6, cx - 3, cy + 8, alpha(reed, 0.6), p.hair);
      break;
    case "freshmat": // this year's reed mat, still yellow
      mat(cx, cy, frange(r, 17, 23), frange(r, 11, 14), mix(reed, tok("barley-gold"), 0.2), frange(r, -0.2, 0.2));
      break;
    case "plaster": { // a patch of fresh mud plaster, darker and smoother, with trowel arcs
      const pts: number[] = [];
      const rx = frange(r, 8, 12), ry = frange(r, 6, 9);
      for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.28; const m = frange(r, 0.8, 1.1); pts.push(cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m); }
      const c = mix(top, tok("mudbrick-shade"), 0.38);
      p.begin().poly(pts).fill(alpha(c, 0.8));
      for (let k = 0; k < 2; k++) { p.begin(); p.ctx.arc(cx - 2 + k * 5, cy + 1, 4, 3.6, 5.6); p.stroke(alpha(mix(c, tok("whitewash"), 0.25), 0.7), p.hair); }
      break;
    }
    case "windbreak": { // a low fence of reed bundles along the north parapet
      const y0 = Y + 3.5 + (lot.parapet * 0.9);
      p.rect(X + 1, y0 + 5, T - 2, 3, alpha(tok("bitumen"), 0.16));
      p.rect(X + 1, y0, T - 2, 5.5, reed);
      for (let k = X + 2; k < X + T - 1; k += 1.7) p.line(k, y0 + 0.4, k, y0 + 5.1, alpha(outlineOf(reed), 0.5), p.hair);
      p.line(X + 1, y0 + 2.8, X + T - 1, y0 + 2.8, tok("palm-trunk"), 0.9);
      p.line(X + 1, y0 + 5.5, X + T - 1, y0 + 5.5, outlineOf(reed), p.hair);
      break;
    }
    case "sleeping": { // a sleeping mat with a folded blanket and a bolster at its head
      const w = 20, h = 10;
      mat(cx, cy, w, h, mix(reed, tok("wool-cream"), 0.15), frange(r, -0.12, 0.12));
      const bl = pick(r, [tok("wool-brown"), mixT("wool-cream", "wool-brown", 0.35), mixT("madder", "wool-brown", 0.45)]);
      p.begin().poly([cx - 1, cy - h / 2 + 1, cx + w / 2 - 1, cy - h / 2 + 1.4, cx + w / 2 - 1.4, cy + h / 2 - 1, cx - 1, cy + h / 2 - 1.2]).fill(bl);
      p.line(cx + 3, cy - h / 2 + 1.2, cx + 3, cy + h / 2 - 1.2, alpha(outlineOf(bl), 0.6), p.hair);
      p.begin().ellipse(cx - w / 2 + 3, cy, 1.8, h / 2 - 1.6).fill(tok("wool-cream"));
      break;
    }
  }
}

/** A terracotta roof spout through the south parapet, and the dark stain the water leaves below. */
function roofDrain(p: Pen, e: TileEnv, x: number, y: number, lot: Lot) {
  const F = faceRect(e, x, y, HOUSE_H);
  const sx = x * T + 9 + ((lot.id * 5) % 14), sy = Math.min(F[1], F[5]);
  const stain = alpha(tok(e.season.mud ? "mud-wet" : "mudbrick-deep"), e.season.mud ? 0.6 : 0.35);
  p.begin().poly([sx - 1.6, sy + 2, sx + 1.6, sy + 2, sx + 2.6, sy + HOUSE_H - footingPx(lot.rich) + 1, sx - 2.4, sy + HOUSE_H - footingPx(lot.rich) + 1]).fill(stain);
  const t = mixT("terracotta", "mudbrick-shade", 0.25);
  p.begin().poly([sx - 1.5, sy - 1.5, sx + 1.5, sy - 1.5, sx + 1.4, sy + 2.2, sx - 1.4, sy + 2.2]).fill(t);
  p.begin().ellipse(sx, sy + 2.2, 1.3, 0.6).fill(BIT());
}

function stairHead(p: Pen, X: number, Y: number, c: number[], top: Colour) {
  // a hatch with the top of the stair going down, a low kerb round it
  const sx = X + ((c[1] ?? 0) % 2 ? 6 : 15), sy = Y + ((c[1] ?? 0) < 2 ? 7 : 13);
  const kerb = mix(top, tok("mudbrick-shade"), 0.25);
  p.begin().poly([sx, sy, sx + 10, sy, sx + 10, sy + 10, sx, sy + 10]).fill(mixT("mudbrick-deep", "bitumen", 0.25));
  for (let k = 0; k < 3; k++) p.rect(sx + 1, sy + 4 + k * 2.2, 8, 1.3, mixT("mudbrick-shade", "mudbrick-deep", k * 0.3));
  p.begin().poly([sx, sy, sx + 10, sy, sx + 10, sy + 10, sx, sy + 10]).stroke(kerb, 1.4);
}

// ---------------------------------------------------------------------------------------------
// Faces

function faceRect(e: TileEnv, x: number, y: number, H: number) {
  const [ax, ay] = V(e, x, y + 1), [bx, by] = V(e, x + 1, y + 1);
  const [mx, my] = M(e, 2 * x + 1, 2 * y + 2);
  return [ax, ay - H, mx, my - H, bx, by - H, bx, by, mx, my, ax, ay];
}

/** Baked-brick footing courses: 3-20 courses drawn as 2-10 px, by the house's wealth (§3.1). */
export function footingPx(rich: number) {
  return 2 + Math.round(rich * 8);
}

function southFace(p: Pen, e: TileEnv, x: number, y: number, lot: Lot, door: boolean) {
  const H = HOUSE_H;
  const c = ch(e, x, y);
  const r = detailRng(e.g, e.v, x, y, "sface");
  const F = faceRect(e, x, y, H);
  const court = (cellTile(e.g, x, y + 1) === "courtyard" && e.lots.courtOf[idx(e.g, x, y + 1)] >= 0) || !!e.lots.wellAt[idx(e.g, x, Math.min(e.g.h - 1, y + 1))];
  const fin = ROOF_TONES[lot.tone].finish;
  // street fronts are mud plaster in shade; rich fronts are left in bare baked brick; courts are whitewashed
  const bareBrick = !court && !lot.thin && lot.rich > 0.82 && fin === "whitewash";
  const plaster = court
    ? (fin === "mud" || fin === "patched" ? mixT("whitewash-smoked", "mudbrick", 0.3) : (c[3] ?? 0) >= 3 ? tok("whitewash-smoked") : mixT("whitewash", "whitewash-smoked", 0.4))
    : mix(mixT("mudbrick-shade", "mudbrick-deep", 0.12), lotTone(e, lot), 0.1);
  // each stretch of plaster has its own age: a slightly different wash per tile, and on some a
  // patch of newer or older mud (§13 criterion 7: no two neighbouring wall tiles identical)
  const wash = bareBrick ? mixT("baked-brick", "mudbrick-shade", 0.25)
    : mix(plaster, tok(pick(r, (court ? ["whitewash", "whitewash-smoked", "dust"] : ["mudbrick", "mudbrick-deep", "dust", "earth-trodden"]) as TokenName[])), frange(r, 0.06, 0.2));
  p.begin().poly(F).fill(wash);
  p.ctx.save();
  p.begin().poly(F);
  p.ctx.clip();
  if (!bareBrick && r() < 0.6) {
    const px = x * T + frange(r, -4, 20), pw2 = frange(r, 9, 18), py = F[1] + frange(r, 1, 5), ph = frange(r, 5, H - 4);
    const pts: number[] = [];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28; pts.push(px + pw2 / 2 + Math.cos(a) * pw2 / 2 * frange(r, 0.8, 1.1), py + ph / 2 + Math.sin(a) * ph / 2 * frange(r, 0.8, 1.1)); }
    p.begin().poly(pts).fill(alpha(mix(wash, tok(pick(r, (court ? ["whitewash-smoked", "mudbrick"] : ["mudbrick-shade", "mudbrick", "dust"]) as TokenName[])), 0.5), 0.45));
  }
  const yb = Math.max(F[1], F[11]) + H;
  const band = bareBrick ? H : lot.thin ? 2 + (c[0] ?? 0) % 3 : footingPx(lot.rich);
  const top = yb - band;
  if (!court || lot.rich > 0.5) {
    const brick = mix(tok("baked-brick"), tok(pick(r, ["baked-brick-plum", "mudbrick-shade", "baked-brick"] as TokenName[])), 0.25);
    p.rect(x * T - 1, top, T + 2, band + 2, brick);
    const rows = Math.max(1, Math.round(band / 2));
    const rh = band / rows;
    for (let j = 0; j < rows; j++) {
      const ry = top + j * rh;
      p.line(x * T, ry, x * T + T, ry, alpha(tok("mudbrick-deep"), 0.75), p.hair);
      const off = ((j + (c[1] ?? 0)) % 2) * 3;
      for (let bx = x * T - off; bx < x * T + T; bx += j % 2 ? 4 : 7) p.line(bx, ry, bx, ry + rh, alpha(tok("mudbrick-deep"), 0.55), p.hair);
      // a few kiln-flared bricks
      if (r() < 0.4) p.rect(x * T + frange(r, 0, 26), ry + 0.4, frange(r, 3, 6), rh - 0.6, alpha(tok(pick(r, ["baked-brick-pale", "baked-brick-plum"] as TokenName[])), 0.7));
    }
    p.line(x * T, top, x * T + T, top, alpha(tok("mudbrick-deep"), 0.9), p.hair * 1.4);
  }
  if (!bareBrick) {
    // straw flecks and rain streaks in the plaster; a crack on some
    for (let k = 0; k < 4; k++) {
      const fx = x * T + frange(r, 1, 31), fy = top - frange(r, 1, Math.max(2, H - band - 1));
      p.line(fx, fy, fx + frange(r, 0.8, 1.8), fy + frange(r, -0.5, 0.5), alpha(tok(court ? "whitewash-smoked" : "reed-dry"), 0.5), p.hair);
    }
    const streak = e.season.mud ? alpha(tok("mudbrick-deep"), 0.55) : alpha(mixT("mudbrick-shade", "mudbrick-deep", 0.5), 0.35);
    for (let k = 0; k < 1 + (c[3] ?? 0) % 3; k++) {
      const sx = x * T + frange(r, 2, 30);
      p.line(sx, F[1] + 0.5, sx + frange(r, -0.3, 0.3), F[1] + frange(r, 3, Math.max(4, H - band)), streak, p.hair);
    }
    if (court) p.withAlpha(0.35, () => p.begin().ellipse(x * T + frange(r, 6, 26), F[1] + 3, 8, 3).fill(tok("whitewash-smoked")));
  }
  // the parapet's lip throws a thin shade on the face just below the roof edge
  p.rect(x * T - 1, Math.min(F[1], F[5]) - 1, T + 2, 2.2, alpha(tok("mudbrick-deep"), 0.35));
  p.ctx.restore();
  if (door) southDoor(p, e, x, y, F, lot);
  // outline: bottom and the ends
  const o = outlineOf(plaster);
  p.begin().poly([F[10], F[11], F[8], F[9], F[6], F[7]], false).stroke(o);
  if (!massAt(e, x - 1, y)) p.line(F[0], F[1], F[10], F[11], o, p.lw);
  if (!massAt(e, x + 1, y)) p.line(F[4], F[5], F[6], F[7], o, p.lw);
}

/** The east return: a narrow face in deeper shade along the mass's east edge (§3.1). */
function eastFace(p: Pen, e: TileEnv, x: number, y: number, lot: Lot) {
  const H = HOUSE_H;
  const E = cellTile(e.g, x + 1, y) === "courtyard" || e.lots.wellAt[idx(e.g, x + 1, y)] ? 6 : 4.5;
  const [ax, ay] = V(e, x + 1, y), [bx, by] = V(e, x + 1, y + 1);
  const court = cellTile(e.g, x + 1, y) === "courtyard" || !!e.lots.wellAt[idx(e.g, x + 1, y)];
  const c = court ? mixT("whitewash-smoked", "mudbrick-shade", 0.35) : mix(mixT("mudbrick-shade", "mudbrick-deep", 0.45), lotTone(e, lot), 0.06);
  const y0 = ay - H + (massAt(e, x, y - 1) && !massAt(e, x + 1, y - 1) ? 0 : E * 0.6);
  const south = !massAt(e, x, y + 1);
  const y1 = south ? by : by - H;
  const pts = [ax, y0, ax + E, y0 + E * 0.6, bx + E, y1, bx, y1];
  p.begin().poly(pts).fill(c);
  // footing courses continue round the corner
  if (south) {
    const band = footingPx(lot.rich);
    p.begin().poly([bx, by - band, bx + E, by - band, bx + E, by, bx, by]).fill(mixT("baked-brick", "mudbrick-deep", 0.35));
  }
  p.begin().poly([ax + E, y0 + E * 0.6, bx + E, y1, bx, y1], false).stroke(outlineOf(c));
}

/** An arched opening in a south face: dark doorway, brick ring, the leaf on its pivot, a threshold. */
function southDoor(p: Pen, e: TileEnv, x: number, y: number, F: number[], lot: Lot) {
  const c = ch(e, x, y);
  const H = HOUSE_H;
  const inner = isInner(e, x, y);
  const base = Math.max(F[7], F[11]);
  const ow = 13, oh = H - 1 - (c[0] ?? 0) * 0.6;
  const ox = x * T + 16 - ow / 2;
  const arch = () => {
    p.begin();
    p.ctx.moveTo(ox, base);
    p.ctx.lineTo(ox, base - oh + ow / 2);
    p.ctx.arc(ox + ow / 2, base - oh + ow / 2, ow / 2, Math.PI, 0);
    p.ctx.lineTo(ox + ow, base);
    p.ctx.closePath();
  };
  // a ring of baked brick round the arch (wider on richer houses)
  const ring = mixT("baked-brick", "mudbrick-shade", 0.3);
  p.ctx.save();
  arch();
  p.stroke(ring, 2.6 + lot.rich * 1.2);
  p.ctx.restore();
  arch();
  p.fill(DOORWAY());
  // the inner floor catches a little light at the bottom
  p.rect(ox + 1.5, base - 2.4, ow - 3, 1.6, alpha(tok("mudbrick-deep"), 0.7));
  const open = (c[1] ?? 0) === 1 || inner;
  const leafC = inner ? tok("reed-dry") : tok("poplar");
  const lw = open ? 3.2 : ow - 3;
  const left = !c[2];
  const lx = left ? ox + 1 : ox + ow - 1 - lw;
  p.begin().poly([lx, base - 0.5, lx, base - oh + 5, lx + lw, base - oh + (open ? 6 : 5), lx + lw, base - 0.5]).fill(leafC).outline(leafC);
  if (!open) for (let k = 1; k < 3; k++) p.line(lx + (lw * k) / 3, base - oh + 6, lx + (lw * k) / 3, base - 1, alpha(outlineOf(leafC), 0.6), p.hair);
  arch();
  p.outline(mixT("mudbrick-shade", "mudbrick-deep", 0.4));
  // pivot stone and the raised threshold, a pale brick step proud of the wall
  p.begin().circle(left ? ox + 1.2 : ox + ow - 1.2, base - 0.6, 1.1).fill(tok("haematite"));
  const step = mixT("baked-brick-pale", "mudbrick", 0.35);
  p.begin().poly([ox - 2.5, base - 0.5, ox + ow + 2.5, base - 0.5, ox + ow + 3.5, base + 2.4, ox - 3.5, base + 2.4]).fill(step).outline(step);
}

function isInner(e: TileEnv, x: number, y: number) {
  const f = e.facing.get(idx(e.g, x, y));
  if (!f) return true;
  const [dx, dy] = f === "N" ? [0, -1] : f === "S" ? [0, 1] : f === "E" ? [1, 0] : [-1, 0];
  return cellTile(e.g, x + dx, y + dy) === "courtyard";
}

/**
 * A doorway in a north, west or east wall is seen from above: a dark slot cut through the wall
 * top with a rounded inner end, the leaf swung against one jamb and a pale threshold at its mouth.
 */
export function doorOnCap(p: Pen, e: TileEnv, x: number, y: number, top: Colour, H = HOUSE_H) {
  const f = e.facing.get(idx(e.g, x, y));
  if (!f || f === "S") return;
  const c = ch(e, x, y);
  const inner = isInner(e, x, y);
  const X = x * T, Y = y * T - H;
  p.ctx.save();
  p.ctx.translate(X + 16, Y + 16);
  p.ctx.rotate(f === "N" ? 0 : f === "E" ? Math.PI / 2 : -Math.PI / 2);
  // in the rotated frame the doorway opens toward -y (the street side)
  const w = 13, d = 19;
  const slot = () => {
    p.begin();
    p.ctx.moveTo(-w / 2, -17);
    p.ctx.lineTo(-w / 2, -17 + d - w / 2);
    p.ctx.arc(0, -17 + d - w / 2, w / 2, Math.PI, 0, true);
    p.ctx.lineTo(w / 2, -17);
    p.ctx.closePath();
  };
  slot();
  p.stroke(mix(top, tok("mudbrick-deep"), 0.35), 2.4);
  slot();
  p.fill(DOORWAY());
  // jambs: the west jamb lit, the east in shade
  p.line(-w / 2 + 0.8, -16, -w / 2 + 0.8, -17 + d - w / 2, alpha(tok("whitewash"), 0.35), 1);
  // the leaf, swung open against a jamb
  const leafC = inner ? tok("reed-dry") : tok("poplar");
  const side = c[2] ? 1 : -1;
  p.begin().poly([side * (w / 2 - 0.8), -15, side * (w / 2 - 3.6), -15, side * (w / 2 - 3.6), -17 + d - 5, side * (w / 2 - 0.8), -17 + d - 5]).fill(leafC).outline(leafC);
  // threshold at the mouth
  const step = mixT("baked-brick-pale", "mudbrick", 0.35);
  p.begin().poly([-w / 2 - 3, -19.5, w / 2 + 3, -19.5, w / 2 + 3, -16.5, -w / 2 - 3, -16.5]).fill(step).outline(step);
  p.ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Roof furniture (§3.1): mats, drying dates, jars, a ladder head, washing, a sleeping platform...

function roofThing(p: Pen, e: TileEnv, X: number, Y: number, lot: Lot, k: number) {
  const r = rngFor(`${e.g.id}:things:${lot.id}:${k}`);
  const cx = X + 16 + frange(r, -3, 3), cy = Y + 16 + frange(r, -2, 3);
  drawThing(p, e, lot.things[k], cx, cy, r, k === 0 ? 1 : 0.85);
}

/** The open court cut into a house's roof: a floor of trodden earth (baked brick in a richer
 * house), the north wall's shadow on it, and the court's things (the faces round it are drawn by
 * the mass tiles: whitewashed south faces on its north side, the east return on its west side). */
function lightWell(p: Pen, e: TileEnv, x: number, y: number, lot: Lot) {
  const X = x * T, Y = y * T;
  const r = rngFor(`${e.g.id}:lightwell:${x}:${y}`);
  const brick = lot.rich > 0.6;
  const floor = brick ? mixT("baked-brick", "mudbrick", 0.45) : mixT("earth-trodden", "mudbrick", 0.25);
  p.begin().poly(tilePoly(e, x, y)).fill(floor);
  if (brick) {
    const s = T / 3;
    for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) p.rect(X + k * s + 0.6, Y + j * s + 0.6, s - 1.2, s - 1.2, mix(floor, tok(pick(r, ["baked-brick-pale", "baked-brick-plum", "mudbrick"] as TokenName[])), frange(r, 0.05, 0.25)));
  } else {
    // trodden earth: a swept patch, a few sherds and straw
    p.begin().ellipse(X + 16, Y + 16, 12, 8).fill(alpha(tok("dust"), 0.25));
    for (let k = 0; k < 3; k++) p.line(X + frange(r, 3, 29), Y + frange(r, 3, 29), X + frange(r, 3, 29), Y + frange(r, 3, 29), alpha(tok("reed-dry"), 0.4), p.hair);
  }
  // the walls' shade: the north wall's along the top, the west wall's down the side
  const W = e.lots.wellAt;
  if (!W[idx(e.g, x, y - 1)]) p.rect(X, Y, T, 9, alpha(tok("bitumen"), 0.3));
  if (!W[idx(e.g, x - 1, y)]) p.rect(X, Y, 9, T, alpha(tok("bitumen"), 0.22));
  // the west wall's inner face stands over the floor just drawn
  const wl = lotAt(e, x - 1, y);
  if (wl && massAt(e, x - 1, y)) eastFace(p, e, x - 1, y, wl);
  courtTall(p, e, x, y);
}

function drawThing(p: Pen, e: TileEnv, kind: RoofThing, cx: number, cy: number, r: Rand, s: number) {
  const reed = tok("reed-dry");
  switch (kind) {
    case "mats": { // a reed mat spread out, another rolled
      const w = 20 * s, h = 13 * s;
      const pts = [cx - w / 2, cy - h / 2, cx + w / 2, cy - h / 2 - 1, cx + w / 2 + 1, cy + h / 2, cx - w / 2 + 1, cy + h / 2 + 0.5];
      p.begin().poly(pts).fill(reed);
      for (let k = 1; k < 6; k++) p.line(cx - w / 2 + (k * w) / 6, cy - h / 2, cx - w / 2 + (k * w) / 6 + 0.5, cy + h / 2, alpha(outlineOf(reed), 0.45), p.hair);
      p.begin().poly(pts).outline(reed);
      if (s >= 1) {
        p.begin().ellipse(cx + 4, cy + h / 2 + 4, 7, 2.4).fillOutline(mixT("reed-dry", "poplar", 0.3));
        p.line(cx + 1, cy + h / 2 + 2, cx + 1, cy + h / 2 + 6.4, outlineOf(reed), p.hair);
      }
      break;
    }
    case "dates": { // dates (or grain in summer) spread on a mat to dry
      const w = 19 * s, h = 13 * s;
      const pts = [cx - w / 2, cy - h / 2, cx + w / 2, cy - h / 2 + 1, cx + w / 2 - 1, cy + h / 2, cx - w / 2 + 1, cy + h / 2];
      p.begin().poly(pts).fillOutline(reed);
      const grain = e.season.dusty && !(e.season.dates === "ripe");
      for (let k = 0; k < 30 * s; k++) {
        const c = grain ? tok("barley-gold") : pick(r, [tok("ochre"), tok("baked-brick-plum"), tok("baked-brick"), tok("madder")]);
        p.begin().circle(cx + frange(r, -w / 2 + 2, w / 2 - 2), cy + frange(r, -h / 2 + 2, h / 2 - 2), 0.95).fill(c);
      }
      break;
    }
    case "jars": { // water and storage jars with a bowl
      jarAt(p, cx - 4 * s, cy + 3 * s, 1.05 * s);
      jarAt(p, cx + 3 * s, cy + 5 * s, 0.85 * s);
      jarAt(p, cx + 8 * s, cy + 1 * s, 0.7 * s);
      p.begin().ellipse(cx - 9 * s, cy + 6 * s, 3 * s, 1.4 * s).fillOutline(tok("terracotta"));
      break;
    }
    case "ladder": { // a roof hatch with a ladder's head leaning out of it, taller than the parapet
      const hx = cx - 6, hy = cy - 1;
      p.begin().poly([hx, hy, hx + 12, hy, hx + 12, hy + 10, hx, hy + 10]).fill(DOORWAY());
      p.begin().poly([hx, hy, hx + 12, hy, hx + 12, hy + 10, hx, hy + 10]).stroke(mixT("mudbrick-shade", "mudbrick-deep", 0.3), 1.2);
      const pole = tok("poplar");
      const a = [hx + 3, hy + 8], b = [hx + 9, hy + 8], ta = [hx - 3, hy - 13], tb = [hx + 3, hy - 14];
      for (const [p0, p1] of [[a, ta], [b, tb]]) {
        p.line(p0[0], p0[1], p1[0], p1[1], outlineOf(pole), 2.8);
        p.line(p0[0], p0[1], p1[0], p1[1], pole, 1.3);
      }
      for (let k = 1; k < 5; k++) {
        const f = k / 5;
        p.line(a[0] + (ta[0] - a[0]) * f, a[1] + (ta[1] - a[1]) * f, b[0] + (tb[0] - b[0]) * f, b[1] + (tb[1] - b[1]) * f, outlineOf(pole), 1.5);
      }
      p.begin().ellipse(hx + 4, hy + 11, 8, 2).fill(alpha(BIT(), 0.15));
      break;
    }
    case "washing": { // two posts, a line, cloths
      const x0 = cx - 11 * s, x1 = cx + 11 * s, py = cy - 6;
      const post = tok("palm-trunk");
      p.line(x0, cy + 4, x0, py, outlineOf(post), 1.8);
      p.line(x1, cy + 4, x1, py, outlineOf(post), 1.8);
      p.line(x0, py + 0.5, x1, py + 1, tok("reed-dry"), 0.8);
      const cloths = [tok("wool-cream"), tok("madder"), tok("wool-brown"), mixT("ochre", "wool-cream", 0.3)];
      for (let k = 0; k < 3; k++) {
        const wx = x0 + 3 + k * 6.5 * s, c = cloths[(k + Math.floor(r() * 4)) % 4];
        p.begin().poly([wx, py + 1, wx + 5 * s, py + 1, wx + 5 * s - 0.3, py + 8 * s, wx + 0.3, py + 7.4 * s]).fillOutline(c);
      }
      break;
    }
    case "platform": { // a sleeping platform of palm ribs on low legs, a striped blanket and a bolster
      const w = 22 * s, h = 12 * s;
      const frame = mixT("palm-trunk", "poplar", 0.4);
      p.begin().ellipse(cx + 2, cy + h / 2 + 2.5, w / 2, 2.4).fill(alpha(BIT(), 0.18));
      p.begin().poly([cx - w / 2, cy - h / 2, cx + w / 2, cy - h / 2, cx + w / 2, cy + h / 2, cx - w / 2, cy + h / 2]).fillOutline(frame);
      for (let k = 1; k < 8; k++) p.line(cx - w / 2 + (k * w) / 8, cy - h / 2 + 1, cx - w / 2 + (k * w) / 8, cy + h / 2 - 1, alpha(outlineOf(frame), 0.55), p.hair);
      const blanket = pick(r, [tok("wool-brown"), mixT("wool-cream", "wool-brown", 0.3), tok("ochre")]);
      p.begin().poly([cx - w / 2 + 6, cy - h / 2 + 1.5, cx + w / 2 - 1.5, cy - h / 2 + 1, cx + w / 2 - 1, cy + h / 2 - 1.5, cx - w / 2 + 6.5, cy + h / 2 - 1]).fillOutline(blanket);
      for (let k = 0; k < 2; k++) p.line(cx - w / 2 + 9 + k * 6, cy - h / 2 + 1.5, cx - w / 2 + 9.5 + k * 6, cy + h / 2 - 1.5, tok("madder"), 1.1);
      p.begin().ellipse(cx - w / 2 + 3.4, cy, 2.2, h / 2 - 1.5).fillOutline(tok("wool-cream"));
      break;
    }
    case "dung": { // dung cakes drying for fuel
      for (let k = 0; k < 8; k++) p.begin().circle(cx - 9 + (k % 4) * 5.5, cy - 3 + Math.floor(k / 4) * 5.5, 2.3 * s).fillOutline(mixT("wool-brown", "mudbrick-deep", 0.45));
      break;
    }
    case "reeds": { // bundles of reeds for mending the roof before the rains
      for (let k = 0; k < 2; k++) {
        const by = cy - 4 + k * 6;
        p.begin().poly([cx - 11 * s, by - 2, cx + 11 * s, by - 3.5, cx + 12 * s, by + 1.5, cx - 10 * s, by + 3]).fillOutline(tok("reed-dry"));
        p.line(cx - 4, by - 2.6, cx - 3, by + 2.4, outlineOf(reed), p.hair);
        p.line(cx + 5, by - 3.2, cx + 6, by + 1.6, outlineOf(reed), p.hair);
      }
      break;
    }
    case "grinding": { // a saddle quern with its rubber, a basket of grain, flour spilled
      p.begin().ellipse(cx - 2, cy + 2, 8 * s, 4 * s).fillOutline(tok("haematite"));
      p.begin().ellipse(cx - 2, cy + 1, 4.6 * s, 1.8 * s).fill(mixT("wool-cream", "dust", 0.3));
      p.begin().ellipse(cx - 3, cy + 0.6, 2.6 * s, 1.4 * s).fillOutline(mixT("haematite", "silver", 0.25));
      basketAt(p, cx + 9 * s, cy + 1);
      break;
    }
    case "doves": { // doves resting on the roof
      for (let k = 0; k < 3; k++) {
        const dx = cx - 8 + k * 7 + frange(r, -1, 1), dy = cy + frange(r, -3, 3);
        const b = mixT("whitewash-smoked", "dawn", 0.35);
        p.begin().ellipse(dx, dy, 2.8, 1.8).fillOutline(b);
        p.begin().circle(dx + (k % 2 ? 2.4 : -2.4), dy - 1.4, 1.2).fillOutline(b);
        p.line(dx + (k % 2 ? -2.4 : 2.4), dy, dx + (k % 2 ? -4.6 : 4.6), dy + 0.6, outlineOf(b), 1.2);
      }
      break;
    }
  }
}

export function jarAt(p: Pen, jx: number, jy: number, s: number) {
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

export function basketAt(p: Pen, bx: number, by: number) {
  const b = tok("reed-dry");
  p.begin().ellipse(bx, by + 3, 4.6, 2).fill(alpha(BIT(), 0.2));
  p.begin().poly([bx - 4.5, by - 3, bx + 4.5, by - 3, bx + 3.5, by + 3, bx - 3.5, by + 3]).fillOutline(b);
  p.line(bx - 4, by - 1, bx + 4, by - 1, outlineOf(b), p.hair);
  p.line(bx - 3.8, by + 1, bx + 3.8, by + 1, outlineOf(b), p.hair);
}

// ---------------------------------------------------------------------------------------------
// Courts: open wells in the roof mass with their floor, hearth, jars and loom (§3.1).

export interface CourtProps {
  hearth: number; jars: number; loom: number; quern: number;
  /** a goat tethered to a peg, a child at play (tiles, -1 for none) */
  goat: number; child: number;
  /** the house cooks at its oven instead of a hearth */
  oven: boolean;
}

/** Where each house's court keeps its things (court or light-well tiles by index, -1 for none). */
export function courtProps(e: TileEnv, lot: Lot): CourtProps {
  const g = e.g;
  const r = rngFor(`${g.id}:court:${lot.id}`);
  const open = [...lot.court, ...lot.well];
  const tiles = open.filter((i) => !g.cells[i].letter && !g.cells[i].exit);
  const hasOven = open.some((i) => { const x = i % g.w, y = Math.floor(i / g.w); return [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => cellTile(g, x + dx, y + dy) === "oven"); });
  const res: CourtProps = { hearth: -1, jars: -1, loom: -1, quern: -1, goat: -1, child: -1, oven: hasOven };
  if (tiles.length < 2) return res;
  const by = (pred: (x: number, y: number) => boolean) => tiles.filter((i) => pred(i % g.w, Math.floor(i / g.w)));
  const isOpen = (x: number, y: number) => open.includes(idx(g, x, y));
  // a tile with open ground south of it shows whole; one against the south wall only its top half
  const deep = by((x, y) => isOpen(x, y + 1));
  const north = by((x, y) => !isOpen(x, y - 1));
  const used = new Set<number>();
  const take = (...lists: number[][]) => {
    for (const list of lists) {
      const free = list.filter((i) => !used.has(i));
      if (!free.length) continue;
      const i = free[Math.floor(r() * free.length)];
      used.add(i);
      return i;
    }
    return -1;
  };
  // the hearth against the north wall (its face is the one seen), unless the house has an oven
  if (!hasOven) res.hearth = take(north, tiles);
  res.jars = take(by((x, y) => !isOpen(x - 1, y) || !isOpen(x + 1, y)), tiles);
  if (tiles.length >= 6) res.loom = take(deep);
  if (tiles.length >= 4 && r() < 0.6) res.quern = take(tiles);
  if (tiles.length >= 4 && r() < 0.5) res.goat = take(deep);
  if (tiles.length >= 3 && r() < 0.6) res.child = take(deep);
  return res;
}

/** The tall pass for a court tile: its hearth, jars, loom or quern. */
export function courtTall(p: Pen, e: TileEnv, x: number, y: number) {
  const i = idx(e.g, x, y);
  const l = e.lots.courtOf[i] >= 0 ? e.lots.courtOf[i] : e.lots.wellAt[i] ? e.lots.lotOf[i] : -1;
  if (l < 0) return;
  const pr = e.courtProps[l];
  if (!pr) return;
  const X = x * T, Y = y * T;
  if (pr.hearth === i) hearth(p, X + 16, Y + 14);
  if (pr.jars === i) {
    const left = !(cellTile(e.g, x - 1, y) === "courtyard" || e.lots.wellAt[idx(e.g, x - 1, y)]);
    const jx = left ? X + 7 : X + 24;
    jarAt(p, jx, Y + 12, 1.1);
    jarAt(p, jx + (left ? 6 : -6), Y + 16, 0.9);
    jarAt(p, jx + (left ? 1 : -1), Y + 22, 0.75);
  }
  if (pr.goat === i) {
    // the goat's peg, its tether and a little fodder
    p.begin().ellipse(X + 9, Y + 24, 5, 2).fill(alpha(tok("reed-dry"), 0.7));
    p.line(X + 9, Y + 23, X + 9, Y + 18, outlineOf(tok("poplar")), 2);
    p.line(X + 9, Y + 19, X + 26, Y + 15, alpha(tok("reed-dry"), 0.9), p.hair * 1.3);
  }
  if (pr.loom === i) loom(p, X + 16, Y + 18, rngFor(`${e.g.id}:loom:${i}`));
  if (pr.quern === i) {
    p.begin().ellipse(X + 14, Y + 20, 7, 3.5).fillOutline(tok("haematite"));
    p.begin().ellipse(X + 14, Y + 19, 4, 1.6).fill(mixT("wool-cream", "dust", 0.3));
    basketAt(p, X + 25, Y + 19);
  }
}

/** A cooking range: a horseshoe of baked brick round embers, a pot on it. */
function hearth(p: Pen, cx: number, cy: number) {
  const brick = mixT("baked-brick", "mudbrick-shade", 0.3);
  p.begin().ellipse(cx, cy + 2, 10, 5).fill(alpha(tok("whitewash-smoked"), 0.5));
  p.begin().poly([cx - 8, cy + 4, cx - 8, cy - 3, cx + 8, cy - 3, cx + 8, cy + 4, cx + 5, cy + 4, cx + 5, cy, cx - 5, cy, cx - 5, cy + 4]).fillOutline(brick);
  p.begin().ellipse(cx, cy + 2.5, 3.4, 1.4).fill(mixT("lamp", "baked-brick", 0.45));
  // a round-bellied pot
  const pot = mixT("terracotta", "mudbrick-deep", 0.25);
  p.begin().ellipse(cx, cy - 5, 5, 4).fillOutline(pot);
  p.begin().ellipse(cx, cy - 8.4, 3, 1).fill(BIT());
}

/** A horizontal ground loom: two beams pegged out, the warp, a woven band growing. */
function loom(p: Pen, cx: number, cy: number, r: Rand) {
  const w = 20, h = 12;
  const beam = tok("poplar");
  const cloth = pick(r, [tok("wool-cream"), mixT("wool-cream", "wool-brown", 0.4)]);
  for (let k = 0; k < 9; k++) p.line(cx - w / 2 + 2 + k * 2, cy - h / 2, cx - w / 2 + 2 + k * 2, cy + h / 2, alpha(tok("wool-cream"), 0.85), p.hair);
  p.begin().poly([cx - w / 2 + 1, cy + h / 2 - 5, cx + w / 2 - 1, cy + h / 2 - 5, cx + w / 2 - 1, cy + h / 2, cx - w / 2 + 1, cy + h / 2]).fillOutline(cloth);
  if (r() < 0.6) p.rect(cx - w / 2 + 1.5, cy + h / 2 - 3.6, w - 3, 1.2, tok("madder"));
  p.line(cx - w / 2 - 1, cy - h / 2, cx + w / 2 + 1, cy - h / 2, outlineOf(beam), 2.2);
  p.line(cx - w / 2 - 1, cy + h / 2, cx + w / 2 + 1, cy + h / 2, outlineOf(beam), 2.2);
  for (const [px, py] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.begin().circle(cx + px * (w / 2 + 1.5), cy + py * (h / 2), 1.1).fill(tok("palm-trunk"));
}
