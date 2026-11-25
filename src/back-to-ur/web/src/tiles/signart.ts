// The small in-world signs at the doors of enterable places (docs/client/README.md §3.1), drawn
// in the world's own terms: a beer jar with straws for the tavern, a balance for a merchant, a
// tablet for the school, the painted guardian for a chapel. Each stands on the street beside its
// door; `foot` is the point where it meets the ground.

import { idx } from "../map/grid.ts";
import { alpha, mixT, outlineOf, tok } from "../palette.ts";
import { T, type TileEnv } from "./env.ts";
import { HOUSE_H, jarAt, basketAt } from "./house.ts";
import type { Pen } from "./pen.ts";
import type { SignKind } from "./signs.ts";

export interface PlacedSign { kind: SignKind; x: number; y: number; /** -1 left of the door, 1 right */ side: 1 | -1; door: number; pair: boolean }

/** Where each enterable door's sign stands, in world px. */
export function placeSigns(e: TileEnv): PlacedSign[] {
  const out: PlacedSign[] = [];
  for (const [di, kind] of e.signs) {
    const x = di % e.g.w, y = Math.floor(di / e.g.w);
    const f = e.facing.get(di);
    if (!f) continue;
    const side: 1 | -1 = (e.v.choice[di]?.[2] ?? 0) ? -1 : 1;
    const pair = kind === "guardian";
    const H = e.zigCells.has(di) ? 24 : wallHeightAround(e, x, y);
    let sx: number, sy: number;
    if (f === "S") { sx = (x + 0.5) * T + side * 13; sy = (y + 1) * T + 2.5; }
    else if (f === "N") { sx = (x + 0.5) * T + side * 13; sy = y * T - H - 1.5; }
    else if (f === "W") { sx = x * T - 5; sy = y * T + 16 - H + (side > 0 ? 13 : -2); }
    else { sx = (x + 1) * T + 6; sy = y * T + 16 - H + (side > 0 ? 13 : -2); }
    out.push({ kind, x: sx, y: sy, side, door: di, pair });
    if (pair && (f === "S" || f === "N")) out.push({ kind, x: sx - side * 26, y: sy, side: (-side) as 1 | -1, door: di, pair });
  }
  return out;
}

function wallHeightAround(e: TileEnv, x: number, y: number) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const k = e.g.cells[idx(e.g, Math.max(0, Math.min(e.g.w - 1, x + dx)), Math.max(0, Math.min(e.g.h - 1, y + dy)))]?.tile;
    if (k === "temple_wall" || k === "wall") return 24;
  }
  return HOUSE_H;
}

export function drawSign(p: Pen, s: PlacedSign) {
  const { x, y } = s;
  // every sign casts a small contact shadow so it stands on the ground
  p.begin().ellipse(x, y + 0.6, 5, 1.6).fill(alpha(tok("bitumen"), 0.22));
  switch (s.kind) {
    case "beer_jar": {
      // a big beer jar on a ring stand with two long drinking straws, a bundle of straw beside
      const stand = mixT("terracotta", "mudbrick-deep", 0.3);
      p.begin().ellipse(x, y - 1, 4.6, 1.6).fillOutline(stand);
      jarAt(p, x, y - 1.5, 1.6);
      const straw = tok("reed-dry");
      p.line(x - 0.6, y - 11, x - 5.5, y - 19, outlineOf(straw), 1.8);
      p.line(x + 0.6, y - 11, x + 4.5, y - 20, outlineOf(straw), 1.8);
      p.line(x - 0.6, y - 11, x - 5.5, y - 19, straw, 0.9);
      p.line(x + 0.6, y - 11, x + 4.5, y - 20, straw, 0.9);
      break;
    }
    case "balance": {
      // a post with a beam and two pans hung from it
      const wood = tok("poplar");
      p.line(x, y, x, y - 18, outlineOf(wood), 2.6);
      p.line(x, y, x, y - 18, wood, 1.3);
      p.line(x - 7, y - 16.5, x + 7, y - 16.5, outlineOf(wood), 2.2);
      p.line(x - 7, y - 16.5, x + 7, y - 16.5, tok("copper"), 1);
      const pan = tok("copper");
      for (const sx of [-6.5, 6.5]) {
        p.line(x + sx, y - 16, x + sx - 2.2, y - 10, alpha(outlineOf(pan), 0.8), p.hair);
        p.line(x + sx, y - 16, x + sx + 2.2, y - 10, alpha(outlineOf(pan), 0.8), p.hair);
        p.begin().ellipse(x + sx, y - 9.6, 3, 1.3).fillOutline(pan);
      }
      p.begin().circle(x + 6.5, y - 11, 1.2).fillOutline(tok("haematite"));
      break;
    }
    case "tablet": {
      // a large clay tablet set on a peg in the wall, its lines of wedges showing
      const c = tok("clay-tablet");
      const tw = 9, th = 11, ty = y - 18;
      p.line(x, y, x, ty + th, outlineOf(tok("poplar")), 1.6);
      p.begin();
      p.ctx.roundRect(x - tw / 2, ty, tw, th, 2.2);
      p.fill(c).outline(c);
      for (let k = 0; k < 4; k++) {
        p.line(x - 3, ty + 2.4 + k * 2.3, x + 3, ty + 2.4 + k * 2.3, alpha(tok("clay-tablet-shadow"), 0.5), p.hair);
        for (let w = 0; w < 3; w++) p.begin().poly([x - 2.6 + w * 2, ty + 1.4 + k * 2.3, x - 1.8 + w * 2, ty + 1.4 + k * 2.3, x - 2.2 + w * 2, ty + 2.6 + k * 2.3]).fill(tok("clay-tablet-shadow"));
      }
      p.line(x - tw / 2 + 1, ty + 0.8, x + tw / 2 - 1.5, ty + 0.8, alpha(tok("clay-tablet-light"), 0.9), p.hair);
      break;
    }
    case "guardian": {
      // the painted terracotta bull-man: red body, black beard and eyes, a buckled staff
      const red = tok("madder");
      p.begin().poly([x - 2.2, y - 9, x + 2.2, y - 9, x + 2.4, y - 0.5, x - 2.4, y - 0.5]).fillOutline(mixT("mudbrick", "baked-brick", 0.4));
      p.begin().poly([x - 2.8, y - 9, x + 2.8, y - 9, x + 2.4, y - 17, x - 2.4, y - 17]).fillOutline(red);
      p.begin().circle(x, y - 19.4, 2.5).fillOutline(red);
      p.line(x - 2, y - 21, x - 3.8, y - 23, outlineOf(red), 1);
      p.line(x + 2, y - 21, x + 3.8, y - 23, outlineOf(red), 1);
      p.begin().poly([x - 1.7, y - 18.6, x + 1.7, y - 18.6, x, y - 14.8]).fill(tok("bitumen"));
      p.begin().circle(x - 0.9, y - 20.1, 0.5).fill(tok("bitumen"));
      p.begin().circle(x + 0.9, y - 20.1, 0.5).fill(tok("bitumen"));
      p.line(x + s.side * 3.2, y - 8.5, x + s.side * 3.2, y - 20, outlineOf(tok("ochre")), 1.3);
      break;
    }
    case "loaves": {
      // the serving hatch: a ledge with round loaves on it
      const ledge = mixT("baked-brick", "mudbrick", 0.3);
      p.begin().poly([x - 7, y - 7, x + 7, y - 7, x + 7, y, x - 7, y]).fillOutline(ledge);
      for (let k = 0; k < 3; k++) p.begin().ellipse(x - 4.5 + k * 4.5, y - 8.6, 2.4, 1.6).fillOutline(mixT("ochre", "terracotta", 0.4));
      p.begin().ellipse(x - 2.2, y - 11, 2.2, 1.5).fillOutline(mixT("ochre", "barley-gold", 0.4));
      break;
    }
    case "copper": {
      // a copper cauldron and an axe-head hung from a peg
      const cu = tok("copper");
      p.line(x, y, x, y - 17, outlineOf(tok("poplar")), 2);
      p.line(x - 5, y - 16, x + 5, y - 16, outlineOf(tok("poplar")), 1.6);
      p.begin().ellipse(x - 3.5, y - 10, 3.2, 2.8).fillOutline(cu);
      p.line(x - 3.5, y - 16, x - 3.5, y - 12.6, outlineOf(cu), p.hair);
      p.begin().poly([x + 2.5, y - 14, x + 6.5, y - 13, x + 6, y - 9, x + 3, y - 10]).fillOutline(cu);
      p.line(x + 4.4, y - 16, x + 4.4, y - 13.6, outlineOf(cu), p.hair);
      break;
    }
    case "crescent": {
      // the moon god's standard: a staff crowned by a copper crescent
      const pole = tok("poplar");
      p.line(x, y, x, y - 22, outlineOf(pole), 2.4);
      p.line(x, y, x, y - 22, pole, 1.1);
      const c = mixT("copper", "ochre", 0.3);
      p.begin();
      p.ctx.arc(x, y - 25, 4, Math.PI * 0.05, Math.PI * 0.95, true);
      p.ctx.arc(x, y - 24, 2.6, Math.PI * 0.9, Math.PI * 0.1, false);
      p.ctx.closePath();
      p.fillOutline(c);
      p.begin().poly([x, y - 20, x + 4, y - 19, x + 3.6, y - 14, x, y - 15]).fillOutline(tok("madder"));
      break;
    }
    case "reed_post": {
      // a tied reed-bundle post with a cloth streamer
      const reed = tok("reed-dry");
      p.begin().poly([x - 1.8, y, x + 1.8, y, x + 1.4, y - 22, x - 1.4, y - 22]).fillOutline(reed);
      for (let k = 0; k < 4; k++) p.line(x - 1.8, y - 4 - k * 5, x + 1.8, y - 4.6 - k * 5, outlineOf(reed), 1);
      p.begin().circle(x, y - 24.5, 2.8).stroke(outlineOf(reed), 1.8);
      p.begin().poly([x + 1.4, y - 20, x + 6, y - 18, x + 5, y - 12, x + 1.4, y - 15]).fillOutline(tok("madder"));
      break;
    }
    case "jars": {
      // sealed storage jars, their mouths stopped with clay
      for (const [dx, sc] of [[-4, 1.3], [3.5, 1.15]] as const) {
        jarAt(p, x + dx, y, sc);
        p.begin().ellipse(x + dx, y - 7 * sc, 1.8 * sc, 0.9 * sc).fillOutline(tok("clay-tablet-light"));
      }
      break;
    }
    case "halter": {
      // a tethering post with a halter rope and a nose-bag
      const post = tok("palm-trunk");
      p.begin().poly([x - 1.4, y, x + 1.4, y, x + 1.2, y - 15, x - 1.2, y - 15]).fillOutline(post);
      p.begin();
      p.ctx.moveTo(x + 1, y - 12);
      p.ctx.quadraticCurveTo(x + 6, y - 9, x + 4, y - 4);
      p.stroke(tok("reed-dry"), 1);
      basketAt(p, x - 5, y - 1);
      break;
    }
    case "bricks": {
      // a stack of baked bricks and the wooden mould
      const b = tok("baked-brick");
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - (r === 2 ? 1 : 0); k++) {
        const bx = x - 7 + k * 5 + (r % 2) * 2.5, by = y - 2.6 - r * 2.6;
        p.begin().poly([bx, by, bx + 4.8, by, bx + 4.8, by + 2.5, bx, by + 2.5]).fillOutline(r === 1 ? tok("baked-brick-plum") : b);
      }
      const m = tok("poplar");
      p.begin().poly([x + 6, y - 4, x + 12, y - 4, x + 12, y, x + 6, y]).stroke(outlineOf(m), 1.6);
      break;
    }
    case "shield": {
      // a tall reed shield leaning on the wall, an axe beside it
      const sh = mixT("reed-dry", "wool-brown", 0.3);
      p.begin();
      p.ctx.roundRect(x - 4, y - 20, 8, 20, 3);
      p.fillOutline(sh);
      for (let k = 1; k < 4; k++) p.line(x - 4 + k * 2, y - 19, x - 4 + k * 2, y - 1, alpha(outlineOf(sh), 0.5), p.hair);
      p.line(x + 6, y, x + 7.5, y - 14, outlineOf(tok("poplar")), 1.6);
      p.begin().poly([x + 6.5, y - 14, x + 10.5, y - 15, x + 10, y - 11, x + 7, y - 11.5]).fillOutline(tok("copper"));
      break;
    }
    case "liver": {
      // a clay model of a sheep's liver on a peg, as diviners kept them
      const c = tok("clay-tablet");
      p.line(x, y, x, y - 10, outlineOf(tok("poplar")), 1.6);
      p.begin();
      p.ctx.moveTo(x - 6, y - 14);
      p.ctx.bezierCurveTo(x - 7, y - 21, x + 1, y - 22, x + 2, y - 18);
      p.ctx.bezierCurveTo(x + 6, y - 21, x + 8, y - 14, x + 4, y - 11);
      p.ctx.bezierCurveTo(x + 1, y - 9, x - 5, y - 9, x - 6, y - 14);
      p.fillOutline(c);
      p.line(x - 3, y - 16, x + 2, y - 13, alpha(tok("clay-tablet-shadow"), 0.8), p.hair);
      p.begin().circle(x + 3, y - 16, 0.8).fill(tok("clay-tablet-shadow"));
      break;
    }
    case "house": {
      // a household's water jar on its stand by the threshold, with a dipper
      p.begin().poly([x - 3.2, y, x + 3.2, y, x + 2.6, y - 3, x - 2.6, y - 3]).fillOutline(mixT("baked-brick", "mudbrick", 0.4));
      jarAt(p, x, y - 2.8, 1.15);
      p.begin().ellipse(x + 4.2, y - 9.5, 1.6, 0.8).fillOutline(tok("terracotta"));
      break;
    }
  }
}
