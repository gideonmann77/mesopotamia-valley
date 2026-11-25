// The precinct's own monuments (docs/world/districts.md, district.precinct; docs/client/README.md
// §3.1, §13): Hammurabi's diorite stela on its platform in court C7 with rows of stela bases, the
// limestone stand for a basin, the walled burial ground of the en-priestesses, the walled-up
// Dublamah gate where oaths are sworn and bread is left, and the gate of Nanna with the gods'
// emblems; temple courts paved in baked brick set in bitumen, worn paler where people walk.

import { cellTile, idx } from "../map/grid.ts";
import { alpha, mix, mixT, outlineOf, tok } from "../palette.ts";
import { frange, rngFor } from "../rng.ts";
import { T, type TileEnv } from "./env.ts";
import type { Pen } from "./pen.ts";

const BIT = () => tok("bitumen");

export const placeAt = (e: TileEnv, x: number, y: number) =>
  x < 0 || y < 0 || x >= e.g.w || y >= e.g.h ? null : e.g.regionOf[idx(e.g, x, y)];

/** The place of a tile or, for a monument that is not floor, of the court round it. */
export const courtPlace = (e: TileEnv, x: number, y: number) =>
  placeAt(e, x, y) ?? [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dy]) => placeAt(e, x + dx, y + dy)).find((v) => v) ?? null;

const COURT_CACHE = new WeakMap<TileEnv, Map<string, Set<number>>>();
/**
 * The open court round a place's letter: its temple-court floor and what stands on it, reached
 * from the letter without crossing a wall or a door. A court holding another place's door has no
 * region of its own (it is shared ground), so the region map cannot name it.
 */
export function courtOf(e: TileEnv, id: string): Set<number> {
  let m = COURT_CACHE.get(e);
  if (!m) { m = new Map(); COURT_CACHE.set(e, m); }
  const hit = m.get(id);
  if (hit) return hit;
  const g = e.g, out = new Set<number>();
  const pi = g.places.get(id);
  if (pi) {
    const q = [pi.at];
    out.add(idx(g, pi.at.x, pi.at.y));
    while (q.length) {
      const c = q.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = c.x + dx, ny = c.y + dy;
        if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
        const i = idx(g, nx, ny), k = cellTile(g, nx, ny);
        if (out.has(i) || !(k === "temple_court" || k === "stela" || k === "well")) continue;
        out.add(i);
        q.push({ x: nx, y: ny });
      }
    }
  }
  m.set(id, out);
  return out;
}

/** The stela tile of court C7 that holds Hammurabi's stela: the westernmost, nearest the south-west gate (UE VII p. 54). */
export function hammurabiAt(e: TileEnv): number {
  const st = [...courtOf(e, "place.gipar_court_c7")].filter((i) => cellTile(e.g, i % e.g.w, Math.floor(i / e.g.w)) === "stela");
  return st.length ? st.reduce((a, b) => (b % e.g.w < a % e.g.w || (b % e.g.w === a % e.g.w && b > a) ? b : a)) : -1;
}

/**
 * Court C7's bitumen-coated bench (UE VII pp. 54–55): along the west and east walls of the court,
 * on court floor tiles that a temple wall (not a door) closes on that side.
 */
export function c7Bench(e: TileEnv, x: number, y: number): "w" | "e" | null {
  if (!courtOf(e, "place.gipar_court_c7").has(idx(e.g, x, y)) || cellTile(e.g, x, y) !== "temple_court" || e.g.cells[idx(e.g, x, y)].letter) return null;
  if (x > 0 && cellTile(e.g, x - 1, y) === "temple_wall") return "w";
  if (x < e.g.w - 1 && cellTile(e.g, x + 1, y) === "temple_wall") return "e";
  return null;
}

/** The bench itself: a low brick bench, bitumen-coated, with a dull lit top edge. */
export function drawBench(p: Pen, X: number, Y: number, side: "w" | "e") {
  const bx = side === "w" ? X : X + T - 9;
  p.begin().poly([bx, Y, bx + 9, Y, bx + 9, Y + T, bx, Y + T]).fillOutline(mixT("bitumen", "baked-brick-plum", 0.25));
  p.line(side === "w" ? bx + 8.4 : bx + 0.6, Y, side === "w" ? bx + 8.4 : bx + 0.6, Y + T, alpha(tok("sky-haze"), 0.35), 1);
  p.rect(side === "w" ? bx + 9 : bx - 3, Y, 3, T, alpha(BIT(), 0.25));
}

/** The wall tile a place stands before (the Dublamah's walled-up gate, the gate of Nanna). */
function wallBehind(e: TileEnv, id: string) {
  const pi = e.g.places.get(id);
  return pi ? { x: pi.at.x, y: pi.at.y - 1 } : null;
}
export const isDublamahWall = (e: TileEnv, x: number, y: number) => {
  const w = wallBehind(e, "place.dublamah");
  return !!w && w.x === x && w.y === y;
};
export const isNannaGate = (e: TileEnv, x: number, y: number) => {
  const w = wallBehind(e, "place.gate_of_nanna");
  return !!w && w.x === x && w.y === y;
};

/**
 * Worn paths across temple courts: from every door in a temple wall straight into the court, and
 * along the row in front of it, so the paving is paler where feet go (computed once per district).
 */
export function wornPaths(e: TileEnv): Set<number> {
  const g = e.g;
  const out = new Set<number>();
  const court = (x: number, y: number) => cellTile(g, x, y) === "temple_court";
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const k = cellTile(g, x, y);
    if (k !== "door" && !g.cells[idx(g, x, y)].letter && !g.cells[idx(g, x, y)].exit) continue;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      let cx = x + dx, cy = y + dy, n = 0;
      while (court(cx, cy) && n < 9) { out.add(idx(g, cx, cy)); cx += dx; cy += dy; n++; }
    }
  }
  return out;
}

/** Slow world-anchored variation in [0, 1]: repairs, re-laid areas, the sheen of old bitumen. */
function swell(X: number, Y: number, k: number) {
  const v = Math.sin(X * 0.021 + k) * Math.sin(Y * 0.017 - k * 0.7) + Math.sin((X + Y) * 0.009 + k * 2.1) * 0.6;
  return Math.max(0, Math.min(1, 0.5 + v * 0.38));
}

/**
 * Temple court paving: square kiln-fired bricks set in bitumen. Each brick has its own tone, some
 * re-laid areas are a different, paler batch, the old bitumen in the joints shines dully in
 * patches, sand drifts into the joints, and the worn ways across the court are smoothed pale.
 */
export function templePaving(p: Pen, e: TileEnv, x: number, y: number, worn: boolean) {
  const X = x * T, Y = y * T;
  const r = rngFor(`${e.g.id}:pave:${x}:${y}`);
  const joint = mixT("baked-brick", "mudbrick-deep", 0.6);
  p.rect(X, Y, T, T, joint);
  const s = 8, gap = 0.9;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const off = 0;
    const bx = X + i * s + gap / 2 - off, by = Y + j * s + gap / 2;
    const cx = bx + s / 2, cy = by + s / 2;
    // the batch: older plum-dark bricks, a paler re-laid batch, and odd kiln-flared ones
    const batch = swell(cx, cy, 1.3);
    let c = mix(mixT("baked-brick", "mudbrick-shade", 0.5), mixT("baked-brick-pale", "mudbrick-shade", 0.35), batch * 0.85);
    c = mix(c, tok(r() < 0.5 ? "baked-brick" : "mudbrick-shade"), frange(r, 0, 0.1));
    if (r() < 0.04) c = mix(c, tok("baked-brick-pale"), 0.3);
    const bw = Math.min(X + T, bx + s - gap) - Math.max(X, bx);
    p.rect(Math.max(X, bx), by, bw, s - gap, c);
    if (off && i === 3) p.rect(X + T - 4 + gap / 2, by, 4 - gap, s - gap, c);
  }
  // sand drifted into the joints in patches
  const sand = swell(X + 16, Y + 16, 4.2);
  if (sand > 0.55) p.withAlpha((sand - 0.55) * 0.9, () => {
    for (let j = 1; j < 4; j++) p.line(X, Y + j * s - 0.1, X + T, Y + j * s - 0.1, tok("dust"), 1);
  });
  // dull shine of old bitumen
  if (swell(X, Y, 7.7) > 0.72) p.begin().ellipse(X + frange(r, 8, 24), Y + frange(r, 8, 24), frange(r, 8, 14), frange(r, 3, 6), frange(r, -0.4, 0.4)).fill(alpha(tok("sky-haze"), 0.08));
  // the worn way: smoothed and pale, with a soft edge (the band is drawn across the tile and
  // toward each worn neighbour so it runs on continuously)
  if (worn) {
    const wc = mixT("mudbrick-shade", "dust", 0.35);
    const W = new Set<string>();
    const g = e.g, cw = (xx: number, yy: number) => cellTile(g, xx, yy) === "temple_court" && WORN_OF(e).has(idx(g, xx, yy));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (cw(x + dx, y + dy)) W.add(`${dx},${dy}`);
    p.ctx.save();
    p.ctx.beginPath(); p.ctx.rect(X, Y, T, T); p.ctx.clip();
    for (const [wd, a] of [[22, 0.1], [14, 0.14], [7, 0.12]] as const) {
      p.ctx.lineCap = "round";
      p.begin(); p.ctx.moveTo(X + 16, Y + 16); p.ctx.lineTo(X + 16.01, Y + 16);
      for (const d of W) { const [dx, dy] = d.split(",").map(Number); p.ctx.moveTo(X + 16, Y + 16); p.ctx.lineTo(X + 16 + dx * 17, Y + 16 + dy * 17); }
      p.stroke(alpha(wc, a), wd);
    }
    p.ctx.restore();
  }
  if (r() < 0.18) {
    // a cracked or missing brick
    const i = Math.floor(r() * 4), j = Math.floor(r() * 4);
    p.rect(X + i * s + 1.5, Y + j * s + 1.5, s - 3, s - 3, alpha(BIT(), 0.55));
    p.line(X + i * s + 2, Y + j * s + 2, X + i * s + 6, Y + j * s + 5, alpha(tok("dust"), 0.3), 0.5);
  }
}
const WORN_CACHE = new WeakMap<TileEnv, Set<number>>();
const WORN_OF = (e: TileEnv) => { let w = WORN_CACHE.get(e); if (!w) { w = wornPaths(e); WORN_CACHE.set(e, w); } return w; };

/** A row of stela bases along the court's north wall (rows of them stood in C7). */
export function stelaBase(p: Pen, cx: number, cy: number, broken: boolean) {
  const top = mixT("bitumen", "baked-brick-plum", 0.35);
  p.begin().ellipse(cx + 2, cy + 6, 9, 2.5).fill(alpha(BIT(), 0.3));
  p.begin().poly([cx - 8, cy, cx + 8, cy, cx + 8, cy + 5, cx - 8, cy + 5]).fillOutline(mixT("baked-brick", "mudbrick-shade", 0.35));
  p.begin().poly([cx - 8, cy - 5, cx + 8, cy - 5, cx + 8, cy, cx - 8, cy]).fillOutline(top);
  // the socket, and on some a broken stump of stone left in it
  p.rect(cx - 4, cy - 3.6, 8, 2.2, BIT());
  if (broken) p.begin().poly([cx - 3.5, cy - 2.5, cx + 3.5, cy - 2.5, cx + 2.6, cy - 7, cx - 1, cy - 8.4, cx - 3.2, cy - 6]).fillOutline(mixT("haematite", "canal", 0.3));
}

/** Hammurabi's diorite stela on its platform (2.20 m square, 0.90 m high), in court C7. */
export function hammurabiStela(p: Pen, cx: number, base: number) {
  // the platform: baked brick, bitumen-coated top, three courses showing on its south face
  const pw = 30, ph = 10, pd = 16;
  const top = mixT("bitumen", "baked-brick-plum", 0.3);
  const face = mixT("baked-brick", "mudbrick-shade", 0.3);
  p.begin().ellipse(cx + 4, base + 3, pw / 2 + 4, 4).fill(alpha(BIT(), 0.35));
  p.begin().poly([cx - pw / 2, base - ph, cx + pw / 2, base - ph, cx + pw / 2, base, cx - pw / 2, base]).fillOutline(face);
  for (let k = 1; k < 4; k++) p.line(cx - pw / 2, base - ph + k * 2.5, cx + pw / 2, base - ph + k * 2.5, alpha(tok("mudbrick-deep"), 0.7), p.hair);
  p.begin().poly([cx - pw / 2, base - ph - pd, cx + pw / 2, base - ph - pd, cx + pw / 2, base - ph, cx - pw / 2, base - ph]).fillOutline(top);
  // two steps up on the south side
  p.begin().poly([cx - 6, base, cx + 6, base, cx + 6, base - 4, cx - 6, base - 4]).fillOutline(mixT("baked-brick-pale", "mudbrick", 0.4));
  // the stela: tall, black, round-topped, standing on the platform's back half
  const sb = base - ph - pd * 0.35, h = 40, w = 11;
  const stone = mixT("haematite", "bitumen", 0.35);
  p.begin().ellipse(cx + 5, sb + 1, 8, 2.4).fill(alpha(BIT(), 0.45));
  p.begin();
  p.ctx.moveTo(cx - w / 2, sb);
  p.ctx.lineTo(cx - w / 2 + 0.5, sb - h + w / 2);
  p.ctx.quadraticCurveTo(cx, sb - h - 3, cx + w / 2 - 0.5, sb - h + w / 2);
  p.ctx.lineTo(cx + w / 2, sb);
  p.ctx.closePath();
  p.fillOutline(stone);
  // the relief at its top: the king standing before the seated god
  const rel = alpha(mixT("haematite", "silver", 0.45), 0.9);
  p.begin().circle(cx - 2.4, sb - h + 4.5, 1.2).fill(rel);
  p.rect(cx - 3.4, sb - h + 5.8, 2.2, 5, rel);
  p.begin().circle(cx + 2.4, sb - h + 5.5, 1.2).fill(rel);
  p.rect(cx + 1.2, sb - h + 6.8, 3, 3.4, rel);
  p.line(cx - w / 2 + 1.2, sb - h + 12, cx + w / 2 - 1.2, sb - h + 12, alpha(rel, 0.8), p.hair);
  // the columns of the text below, as ruled bands (never legible: §10 no text in the canvas)
  for (let k = 0; k < 9; k++) p.line(cx - w / 2 + 1.4, sb - h + 15 + k * 2.6, cx + w / 2 - 1.4, sb - h + 15 + k * 2.6, alpha(rel, 0.45), p.hair);
  p.line(cx + w / 2 - 1.5, sb - h + 6, cx + w / 2 - 1.2, sb - 1, alpha(tok("silver"), 0.35), 0.8);
}

/** The limestone stand that held a basin, with the basin on it. */
export function basinStand(p: Pen, cx: number, base: number) {
  const lime = mixT("whitewash", "dust", 0.25);
  p.begin().ellipse(cx + 2, base + 1, 8, 2.4).fill(alpha(BIT(), 0.3));
  p.begin().poly([cx - 4, base, cx + 4, base, cx + 3, base - 9, cx - 3, base - 9]).fillOutline(lime);
  p.begin().ellipse(cx, base - 10, 8, 3.2).fillOutline(mix(lime, tok("mudbrick-shade"), 0.15));
  p.begin().ellipse(cx, base - 10.4, 6, 2).fill(mixT("canal", "canal-light", 0.3));
  p.begin().ellipse(cx - 1.5, base - 11, 2, 0.6).fill(alpha(tok("sky-haze"), 0.6));
}

/** The en-priestesses' burial ground: vaulted brick tombs, low mounds, offering cups. */
export function enGrave(p: Pen, e: TileEnv, x: number, y: number) {
  const X = x * T, Y = y * T;
  const r = rngFor(`${e.g.id}:grave:${x}:${y}`);
  p.rect(X, Y, T, T, mixT("earth-trodden", "mudbrick-shade", 0.35));
  for (let k = 0; k < 3; k++) p.begin().ellipse(X + frange(r, 4, 28), Y + frange(r, 4, 28), frange(r, 4, 9), frange(r, 2, 4)).fill(alpha(tok("mudbrick-deep"), 0.2));
  const pick = rngFor(`${e.g.id}:tomb:${x}:${y}`)();
  if (pick < 0.42) {
    // a vaulted tomb of baked brick seen from above: the long barrel of the vault, lit along its
    // crown, its south side in shade, its west end showing the arch
    const cx = X + 16 + frange(r, -2, 2), cy = Y + 15;
    const brick = mixT("baked-brick", "mudbrick-shade", 0.35);
    p.begin().ellipse(cx + 3, cy + 7, 14, 3).fill(alpha(BIT(), 0.3));
    p.begin().poly([cx - 12, cy - 6, cx + 12, cy - 6, cx + 12, cy + 6, cx - 12, cy + 6]).fill(brick);
    p.rect(cx - 12, cy + 1, 24, 5, mix(brick, tok("mudbrick-deep"), 0.3));
    p.rect(cx - 12, cy - 3, 24, 2.4, alpha(mix(brick, tok("whitewash"), 0.4), 0.8));
    for (let k = -9; k <= 9; k += 3) p.line(cx + k, cy - 6, cx + k, cy + 6, alpha(tok("mudbrick-deep"), 0.4), p.hair);
    p.begin().poly([cx - 12, cy - 6, cx + 12, cy - 6, cx + 12, cy + 6, cx - 12, cy + 6]).outline(brick);
    if (r() < 0.6) p.begin().ellipse(cx + 14, cy + 6, 2.6, 1.6).fillOutline(tok("terracotta"));
  } else if (pick < 0.72) {
    // an older burial: a low mound with a ring of cups
    const cx = X + 16, cy = Y + 18;
    p.begin().ellipse(cx, cy, 10, 5).fillOutline(mixT("mudbrick", "mudbrick-shade", 0.3));
    p.begin().ellipse(cx - 2, cy - 1.5, 6, 2).fill(alpha(tok("dust"), 0.35));
  }
}

/** The Dublamah's walled-up gate on a temple wall's south face: the old arch bricked shut, the
 * infill rougher and darker than the wall, bread offerings and a lamp niche at its foot. */
export function walledGate(p: Pen, cx: number, base: number, H: number) {
  const ow = 20, oh = H - 2;
  const arch = (inset: number) => {
    p.begin();
    p.ctx.moveTo(cx - ow / 2 - inset, base);
    p.ctx.lineTo(cx - ow / 2 - inset, base - oh + ow / 2);
    p.ctx.arc(cx, base - oh + ow / 2 - inset, ow / 2 + inset, Math.PI, 0);
    p.ctx.lineTo(cx + ow / 2 + inset, base);
    p.ctx.closePath();
  };
  arch(3);
  p.fill(mixT("whitewash-smoked", "mudbrick-shade", 0.4));
  arch(0);
  const infill = mixT("mudbrick", "mudbrick-shade", 0.45);
  p.fill(infill);
  p.ctx.save();
  arch(0);
  p.ctx.clip();
  for (let k = 0; k < 9; k++) {
    const yy = base - k * 2.6;
    p.line(cx - ow, yy, cx + ow, yy, alpha(tok("mudbrick-deep"), 0.6), p.hair);
    for (let bx = cx - ow / 2 + (k % 2) * 2.5; bx < cx + ow / 2; bx += 5) p.line(bx, yy, bx, yy - 2.6, alpha(tok("mudbrick-deep"), 0.45), p.hair);
  }
  p.ctx.restore();
  arch(0);
  p.outline(infill);
  // loaves on a reed tray and a lamp at its foot
  const tray = tok("reed-dry");
  p.begin().ellipse(cx - 5, base + 1.5, 6, 2).fillOutline(tray);
  for (let k = 0; k < 3; k++) p.begin().ellipse(cx - 8 + k * 3, base, 1.6, 1.1).fill(mixT("ochre", "baked-brick-pale", 0.4));
  p.begin().ellipse(cx + 6, base + 0.5, 2.2, 1.2).fillOutline(tok("terracotta"));
}

/** The emblems of the gods on poles flanking the gate of Nanna: the crescent of Nanna. */
export function emblemStandard(p: Pen, x: number, base: number) {
  const pole = tok("poplar");
  p.begin().ellipse(x + 1.5, base + 0.5, 3.5, 1.2).fill(alpha(BIT(), 0.3));
  p.rect(x - 2.5, base - 2.5, 5, 2.5, mixT("bitumen", "mudbrick-deep", 0.3));
  p.line(x, base - 2, x, base - 34, outlineOf(pole), 2.6);
  p.line(x, base - 2, x, base - 34, pole, 1.3);
  // a disc and the horned crescent above it, in copper
  const cu = tok("copper");
  p.begin().circle(x, base - 36, 2.6).fillOutline(cu);
  p.begin();
  p.ctx.arc(x, base - 41, 5, 0.2, Math.PI - 0.2);
  p.stroke(outlineOf(cu), 2.6);
  p.begin();
  p.ctx.arc(x, base - 41, 5, 0.2, Math.PI - 0.2);
  p.stroke(cu, 1.4);
  // a madder streamer
  p.line(x + 0.8, base - 33, x + 4, base - 28, tok("madder"), 1.1);
}
