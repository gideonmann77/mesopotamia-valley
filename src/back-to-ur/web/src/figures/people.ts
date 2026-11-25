// The one figure renderer (docs/client/README.md §2.8): the terracotta-plaque style — flat body
// shapes, one shadow tone, an outline, a large almond eye as a dot in three-quarter view. Adults
// are about 1 tile wide and 1.4 tiles tall; children 0.65. The same drawing at 6× is the dialogue
// portrait (§5.4).

import { alpha, mix, outlineOf, tok, type Colour } from "../palette.ts";
import type { Pen } from "../tiles/pen.ts";
import type { FigureSpec } from "./spec.ts";

export interface Pose {
  /** +1 faces east (right), -1 west */
  dir: 1 | -1;
  /** facing away (north) */
  back: boolean;
  /** walk cycle phase in [0, 1), or null standing */
  walk: number | null;
  /** idle gesture progress 0-1 (0 = at rest) */
  gesture: number;
  /** weight shift -1..1 */
  shift: number;
  /** 1 normal, 0.85 for passers (§2.8) */
  contrast: number;
  /** carried lamp lit (night) */
  lamp?: boolean;
  /** wounded posture (hand to side) */
  wounded?: boolean;
  /** the idle act's phase 0-1 (§2.8), null while walking */
  work?: number | null;
}

export type Expression = "neutral" | "pleased" | "wary" | "angry" | "grieving";

const shade = (c: Colour) => mix(c, tok("bitumen"), 0.22);

/** Lower a figure's contrast toward the street (passers at 85 %). */
function cc(c: Colour, contrast: number) {
  return contrast >= 1 ? c : mix(c, tok("earth-trodden"), 1 - contrast);
}

/**
 * Draw a full figure with its feet at (x, y). Units are logical px; scale from the spec.
 */
export function drawFigure(p: Pen, s: FigureSpec, x: number, y: number, pose: Pose) {
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(x, y);
  // shadow on the ground
  p.begin().ellipse(0, 0.5, 7 * s.scale, 2.4 * s.scale).fill(alpha(tok("bitumen"), 0.28));
  const k = s.scale;
  // the build: taller or shorter (the whole figure), wider or narrower (the body, in body())
  ctx.scale(k * pose.dir, k * (s.height ?? 1));
  // a child at play hops (§2.8 idle acts)
  if (s.act === "play" && pose.work != null && pose.walk === null) ctx.translate(0, -Math.abs(Math.sin(pose.work * Math.PI * 2)) * 2.2);
  body(p, s, pose, false);
  ctx.restore();
}

/** Bust box in figure units (feet at 0, head near y -38): the caller maps it to the portrait. */
export const BUST_BOX = { x: -11, y: -47, w: 22, h: 22 } as const;

/** Head-and-shoulders bust in three-quarter view, facing right toward the speech, in figure units. */
export function drawBust(p: Pen, s: FigureSpec, expr: Expression) {
  body(p, { ...s, scale: 1, carry: s.carry === "axe" ? "axe" : "none", stoop: false }, { dir: 1, back: false, walk: null, gesture: 0, shift: 0, contrast: 1 }, true, expr);
}

function body(p: Pen, s: FigureSpec, pose: Pose, bust: boolean, expr: Expression = "neutral") {
  const ctx = p.ctx;
  const C = (c: Colour) => cc(c, pose.contrast);
  const skin = C(tok(s.skin));
  const cloth = C(tok(s.cloth));
  const hair = C(tok(s.hair));
  const trim = s.trim ? C(tok(s.trim)) : null;
  const work = bust ? null : pose.work ?? null;
  const act = work === null ? null : s.act;
  const stoop = s.stoop || act === "grind" || act === "dig" ? 3 : act === "haul" ? 2 : 0;
  const ph = pose.walk ?? 0;
  const swing = pose.walk === null ? 0 : Math.sin(ph * Math.PI * 2);
  const bob = pose.walk === null ? 0 : Math.abs(Math.cos(ph * Math.PI * 2)) * -0.8;
  const shiftX = pose.shift * 0.6;
  ctx.save();
  ctx.translate(shiftX, bob);

  // --- the body's width from the build
  const girth = s.girth ?? 1;
  ctx.save();
  ctx.scale(girth, 1);
  // --- legs and feet
  const legC = skin;
  const footY = 0;
  const lA = swing * 3, lB = -swing * 3;
  const longDress = s.dress === "robe" || s.dress === "flounced" || s.dress === "long_robe";
  if (!bust) {
    const legTop = longDress ? -6 : s.dress === "pleated" ? -8 : -14;
    for (const [lx, off] of [[-2.2, lA], [2.2, lB]] as const) {
      p.begin().poly([lx - 1.3, legTop, lx + 1.3, legTop, lx + 1.1 + off * 0.5, footY - 1.2, lx - 1.1 + off * 0.5, footY - 1.2]).fill(legC);
      p.begin().poly([lx - 1.4 + off * 0.5, footY - 1.6, lx + 2.4 + off * 0.5, footY - 1.4, lx + 2.4 + off * 0.5, footY, lx - 1.4 + off * 0.5, footY]).fill(shade(skin));
      if (s.feet === "sandals") p.line(lx - 1.6 + off * 0.5, footY, lx + 2.6 + off * 0.5, footY, C(tok("poplar")), 0.9);
    }
  }

  // --- load carried on the back with a tumpline (behind the body)
  if (s.carry === "load" && !bust) {
    const b = C(mix(tok("reed-dry"), tok("wool-brown"), 0.3));
    p.begin().poly([-11, -34 + stoop, -3, -35 + stoop, -3, -20, -12, -19]).fillOutline(b);
    p.line(-11, -29, -3, -29.5, C(tok("palm-trunk")), 0.8);
    p.line(-10, -24, -3, -24.5, C(tok("palm-trunk")), 0.8);
    p.line(-4, -35 + stoop, 1, -41 + stoop * 1.4, C(tok("palm-trunk")), 0.8);
  }
  // shield: a tall reed shield at the far side
  if (s.shield && !bust) {
    const sh = C(tok("reed-dry"));
    p.begin().poly([-9, -36, -3, -37, -3, -6, -9, -5]).fillOutline(sh);
    for (let k = 0; k < 4; k++) p.line(-8.5, -32 + k * 7, -3.5, -32.5 + k * 7, outlineOf(sh), 0.6);
  }

  // --- the dress
  const torsoTop = -32 + stoop;
  const lean = stoop * 0.8;
  const bodyPoly = (hem: number, flare: number) => [-5 + lean, torsoTop, 5 + lean, torsoTop, 5.4 + flare, hem, -5.4 - flare, hem];
  const fringe = (y: number, x0: number, x1: number, c: Colour) => {
    for (let fx = x0; fx <= x1; fx += 1.4) p.line(fx, y, fx - 0.2, y + 1.6, c, 0.55);
  };
  const bare = s.dress === "loincloth" || s.dress === "kilt";
  if (bare || s.dress === "pleated") {
    // bare torso (pleated: tunic over one shoulder)
    p.begin().poly([-4.6 + lean, torsoTop, 4.6 + lean, torsoTop, 4.2, -18, -4.2, -18]).fillOutline(skin);
    p.begin().poly([0.8 + lean, torsoTop + 1, 4.6 + lean, torsoTop, 4.2, -18, 1.5, -18]).fill(alpha(shade(skin), 0.6));
  }
  switch (s.dress) {
    case "tunic_shawl": {
      p.begin().poly(bodyPoly(-9, 1.2)).fillOutline(cloth);
      p.begin().poly([1 + lean, torsoTop, 5 + lean, torsoTop, 6.6, -9, 2, -9]).fill(shade(cloth));
      // shawl over the left shoulder, fringed
      const sh = trim ?? C(mix(tok(s.cloth), tok("wool-brown"), 0.35));
      p.begin().poly([-5.4 + lean, torsoTop - 0.5, -1 + lean, torsoTop - 0.5, 5.4, -16, 3, -13, -5.6, -20]).fillOutline(sh);
      fringe(-9, -6.2, 6.2, outlineOf(cloth));
      p.line(-5, -19, 5, -19, C(mix(tok(s.cloth), tok("bitumen"), 0.45)), 1.1);
      break;
    }
    case "pleated": {
      const sk = cloth;
      p.begin().poly([-5.6, -19, 5.6, -19, 6.6, -6, -6.6, -6]).fillOutline(sk);
      for (let k = -4; k <= 4; k += 2) p.line(k, -18, k * 1.15, -6.5, outlineOf(sk), 0.5);
      // tunic over one shoulder
      p.begin().poly([-5 + lean, torsoTop, -1 + lean, torsoTop, 4.6, -19, -5, -19]).fillOutline(C(mix(tok(s.cloth), tok("wool-cream"), 0.3)));
      if (trim) p.line(-5.6, -6.4, 6.6, -6.4, trim, 1.2);
      break;
    }
    case "loincloth": {
      const lc = cloth;
      p.begin().poly([-4.6, -19, 4.6, -19, 4.2, -13, 0, -11.5, -4.2, -13]).fillOutline(lc);
      break;
    }
    case "kilt": {
      p.begin().poly([-5.2, -20, 5.2, -20, 6.2, -10, -6.2, -10]).fillOutline(cloth);
      fringe(-10, -6.2, 6.2, outlineOf(cloth));
      p.line(-5.2, -19.4, 5.2, -19.4, C(tok("wool-brown")), 1);
      p.line(-5.3, -17.8, 5.3, -17.8, C(tok("wool-brown")), 1);
      break;
    }
    case "robe": {
      p.begin().poly(bodyPoly(-1, 2.4)).fillOutline(cloth);
      p.begin().poly([1.2 + lean, torsoTop, 5 + lean, torsoTop, 7.8, -1, 2.4, -1]).fill(shade(cloth));
      fringe(-1.2, -7.6, 7.6, outlineOf(cloth));
      if (trim) p.line(-7.6, -2, 7.6, -2, trim, 1.2);
      break;
    }
    case "flounced": {
      p.begin().poly(bodyPoly(-1, 2.6)).fillOutline(cloth);
      for (let k = 0; k < 4; k++) {
        const fy = -22 + k * 5.4;
        ctx.beginPath();
        for (let fx = -6 - k * 0.6; fx < 6 + k * 0.6; fx += 2) {
          ctx.moveTo(fx, fy);
          ctx.quadraticCurveTo(fx + 1, fy + 1.6, fx + 2, fy);
        }
        p.stroke(outlineOf(cloth), 0.6);
      }
      if (trim) p.line(-7.6, -2, 7.6, -2, trim, 1.2);
      break;
    }
    case "long_robe": {
      p.begin().poly(bodyPoly(-1, 1.8)).fillOutline(cloth);
      p.begin().poly([1 + lean, torsoTop, 5 + lean, torsoTop, 7.2, -1, 2.8, -1]).fill(shade(cloth));
      // the wrapped edge, fringed, running diagonally
      p.line(-4.8 + lean, torsoTop + 2, 4.6, -4, trim ?? outlineOf(cloth), trim ? 1.3 : 0.7);
      fringe(-1.2, -7, 7, outlineOf(cloth));
      if (trim) p.line(-7, -1.6, 7, -1.6, trim, 1.1);
      break;
    }
    case "short_tunic": {
      p.begin().poly(bodyPoly(-12, 1)).fillOutline(cloth);
      break;
    }
    case "tunic": {
      // a plain knee-length tunic, belted, its border in the trim colour
      p.begin().poly(bodyPoly(-8, 1.4)).fillOutline(cloth);
      p.begin().poly([1 + lean, torsoTop, 5 + lean, torsoTop, 6.4, -8, 2, -8]).fill(shade(cloth));
      p.line(-5, -20, 5, -20, C(mix(tok(s.cloth), tok("bitumen"), 0.45)), 1);
      if (trim) p.line(-6.4, -8.6, 6.4, -8.6, trim, 1.2);
      break;
    }
  }
  if (s.cloak) {
    const ck = C(s.cloth === "wool-brown" ? mix(tok("wool-brown"), tok("bitumen"), 0.25) : tok("wool-brown"));
    p.begin().poly([-6 + lean, torsoTop - 1, 6 + lean, torsoTop - 1, 7, -14, -7, -14]).fillOutline(ck);
    if (trim) p.line(-7, -14.4, 7, -14.4, trim, 1);
  }
  ctx.restore();

  // --- arms: the near arm swings or gestures; the far arm is half hidden
  const sh = { x: 4.2 + lean, y: torsoTop + 2 };
  const g = pose.gesture;
  let hand = { x: 5.6 + swing * 2.2, y: -17 };
  if (pose.wounded) hand = { x: 2, y: -20 };
  else if (g > 0) {
    switch (s.gesture) {
      case "point": hand = { x: 5.6 + 6 * g, y: -22 - 7 * g }; break;
      case "weigh": hand = { x: 7.5, y: -20 - 3 * Math.sin(g * Math.PI * 2) }; break;
      case "pray": hand = { x: 3 + lean, y: torsoTop + 4 - 2 * g }; break;
      case "stir": hand = { x: 6 + 2 * Math.cos(g * Math.PI * 4), y: -16 + Math.sin(g * Math.PI * 4) }; break;
      case "nod": hand = { x: 5.4, y: -18 + g }; break;
      case "adjust": hand = { x: 3, y: torsoTop + 3 * (1 - g) }; break;
      default: hand = { x: 5.8, y: -17.5 };
    }
  }
  const armC = bare || s.dress === "pleated" ? skin : cloth;
  if (s.carry === "staff" && !bust) {
    p.line(7.5, -42 + stoop, 8.2, 0, C(tok("palm-trunk")), 1.3);
    hand = { x: 7.7, y: -22 };
  }
  if (s.carry === "axe") {
    // copper axe over the shoulder
    p.line(1 + lean, torsoTop - 3, 8 + lean, torsoTop + 12, C(tok("poplar")), 1.3);
    p.begin().poly([-0.5 + lean, torsoTop - 6, 3 + lean, torsoTop - 4.5, 1.5 + lean, torsoTop - 1, -1.4 + lean, torsoTop - 2]).fillOutline(C(tok("copper")));
    hand = { x: 6 + lean, y: torsoTop + 8 };
  }
  // --- what he carries and does (§2.8): drawn behind or before the near arm
  const wood = C(tok("poplar")), rope = C(mix(tok("reed-dry"), tok("palm-trunk"), 0.35));
  const W = work ?? 0.4;
  const sw = Math.sin(W * Math.PI * 2);
  if (!bust) {
    if (s.carry === "spear") {
      // a spear upright, butt on the ground, leaned on
      p.line(8.6, -46 + stoop, 8.2, 0, wood, 1.1);
      p.begin().poly([8.6, -50 + stoop, 9.8, -46 + stoop, 7.4, -46 + stoop]).fillOutline(C(tok("copper")));
      hand = { x: 8.2, y: act === "lean" ? -27 + sw * 0.6 : -24 };
    }
    if (s.carry === "pole") {
      // the long punting pole, held upright beside him
      p.line(9.4, -58, 8.6, 2, wood, 1.2);
      hand = { x: 8.8, y: act === "pole" ? -26 - sw * 2 : -26 };
    }
    if (s.carry === "tools") {
      if (act === "dig") {
        // a hoe raised and brought down to the ground before him
        const up = (sw + 1) / 2;
        hand = { x: 7 + up, y: -18 - up * 8 };
        const bx = hand.x + 6 - up * 2, by = -1 - up * 14;
        p.line(hand.x - 1, hand.y + 1, bx, by, wood, 1.1);
        p.begin().poly([bx - 0.5, by, bx + 3, by + 1.2, bx + 2.6, by + 2.4, bx - 0.4, by + 1.4]).fillOutline(C(tok("copper")));
      } else {
        // an adze or mattock over the shoulder
        p.line(-2 + lean, torsoTop - 2, 9 + lean, torsoTop + 10, wood, 1.1);
        p.begin().poly([-3.5 + lean, torsoTop - 4, 0 + lean, torsoTop - 3, -1 + lean, torsoTop, -4 + lean, torsoTop - 1]).fillOutline(C(tok("copper")));
        hand = { x: 6.6 + lean, y: torsoTop + 7 };
      }
    }
    if (s.carry === "rope") {
      // a coil over the shoulder; hauling, the line runs back to what he pulls
      p.begin().ellipse(1 + lean, torsoTop + 5, 4.2, 5.6, 0.5).stroke(rope, 1.2);
      if (act === "haul") {
        p.line(3.5 + lean, torsoTop + 2, -12, -1 + sw * 0.4, rope, 0.9);
        hand = { x: 5 + lean, y: torsoTop + 3 };
      }
    }
    if (s.carry === "net") {
      // mending: the net held up before him in both hands, the free hand plying the needle
      const ny = act === "mend" ? -22 : torsoTop + 2;
      const nc = alpha(C(mix(tok("wool-brown"), tok("reed-dry"), 0.4)), 0.95);
      for (let k = 0; k < 5; k++) {
        p.line(3 + k * 2, ny, 4 + k * 2, ny + 11, nc, 0.45);
        p.line(2.5, ny + k * 2.6, 12, ny + 1 + k * 2.6, nc, 0.45);
      }
      p.line(2.5, ny, 12, ny + 1, rope, 0.8);
      hand = act === "mend" ? { x: 7 + sw * 3, y: ny + 4 + Math.cos(W * Math.PI * 4) } : { x: 6, y: ny + 2 };
    }
    if (s.carry === "bread") {
      // flat loaves on a tray carried on the head
      const hy = -38 + stoop * 1.3;
      p.begin().ellipse(1, hy - 6.4, 7, 1.8).fillOutline(C(tok("reed-dry")));
      for (let k = 0; k < 3; k++) p.begin().ellipse(-3 + k * 3.2, hy - 8, 1.9, 1.2).fillOutline(C(mix(tok("barley-gold"), tok("terracotta"), 0.4)));
      hand = { x: 5.4, y: hy - 4 };
    }
    switch (act) {
      case "grind": {
        // kneeling at the quern: the saddle stone on the ground, the rubbing stone pushed to and fro
        p.begin().ellipse(10, -1.4, 6, 2).fillOutline(C(tok("haematite")));
        p.begin().ellipse(10, -2.8, 4.6, 1).fill(C(tok("wool-cream")));
        hand = { x: 8 + sw * 3, y: -5 };
        p.begin().ellipse(hand.x + 1, hand.y + 0.8, 2.2, 1.2).fillOutline(C(tok("mudbrick-deep")));
        break;
      }
      case "sweep": {
        // a broom of palm leaflets swung over the ground
        const bx = 6 + sw * 4;
        hand = { x: 5.4 + sw * 1.5, y: -19 };
        p.line(hand.x, hand.y, bx + 2, -2, wood, 1);
        for (let k = -2; k <= 2; k++) p.line(bx + 2, -2.5, bx + 2 + k * 1.3, 0.2, C(tok("reed-dry")), 0.8);
        break;
      }
      case "write": {
        // the tablet in the far hand at the chest, the stylus hand pressing in
        p.begin().poly([0.5 + lean, -25, 5 + lean, -25.6, 5.4 + lean, -20.6, 0.9 + lean, -20]).fillOutline(C(tok("clay-tablet")));
        hand = { x: 4 + lean + sw * 0.8, y: -23.5 + Math.abs(sw) * 0.6 };
        p.line(hand.x + 0.6, hand.y - 1, hand.x + 2.6, hand.y - 4, wood, 0.7);
        break;
      }
      case "weigh": {
        // a hand balance held up: the beam tips as he weighs
        hand = { x: 7.2, y: -23 };
        const tilt = sw * 1.2;
        p.line(hand.x, hand.y, hand.x, hand.y + 2, C(tok("bitumen")), 0.5);
        p.line(hand.x - 4, hand.y + 2 + tilt, hand.x + 4, hand.y + 2 - tilt, C(tok("palm-trunk")), 0.8);
        for (const [dx, dt] of [[-4, tilt], [4, -tilt]] as const) {
          p.line(hand.x + dx, hand.y + 2 + dt, hand.x + dx, hand.y + 5 + dt, C(tok("bitumen")), 0.4);
          p.begin().ellipse(hand.x + dx, hand.y + 5.4 + dt, 1.6, 0.6).fill(C(tok("copper")));
        }
        break;
      }
      case "music": {
        // a small lyre held to the chest, the near hand on its strings
        p.begin().poly([2 + lean, -30, 9 + lean, -31, 9 + lean, -18, 2.5 + lean, -18]).stroke(wood, 1);
        for (let k = 0; k < 4; k++) p.line(3.5 + lean + k * 1.6, -29.5, 3.5 + lean + k * 1.6, -18.5, C(tok("wool-cream")), 0.3);
        hand = { x: 5 + lean + sw * 1.4, y: -22 };
        break;
      }
      case "pray": hand = { x: 3.4 + lean, y: torsoTop + 1 - Math.abs(sw) }; break;
      case "call": hand = { x: 4.4 + lean, y: torsoTop - 2 - (sw + 1) }; break;
      case "beg": hand = { x: 8, y: -17 + sw * 0.5 }; p.begin().ellipse(9.4, -17.4, 1.8, 0.7).fill(C(tok("terracotta"))); break;
      case "play": hand = { x: 6.5, y: -22 - (sw + 1) * 2 }; break;
      case "stir": hand = { x: 6 + 2 * Math.cos(W * Math.PI * 4), y: -16 + Math.sin(W * Math.PI * 4) }; break;
      case "carry":
        if (s.carry === "load") hand = { x: 3, y: torsoTop + 2 };
        if (s.carry === "jar" && s.sex === "f") hand = { x: 3.4 + lean, y: -38 + stoop * 1.3 - 10 };
        if (s.carry === "jar" && s.sex === "m") hand = { x: 8 + lean, y: torsoTop - 3 };
        break;
    }
  }
  p.begin().poly([sh.x - 1.4, sh.y, sh.x + 1.4, sh.y, hand.x + 1.1, hand.y, hand.x - 1.1, hand.y]).fillOutline(armC);
  p.begin().circle(hand.x, hand.y + 0.6, 1.4).fill(skin);
  if (s.jewel >= 2) p.line(hand.x - 1.2, hand.y - 1.2, hand.x + 1.2, hand.y - 1.6, C(tok("copper")), 0.8);
  if (s.carry === "jar" && !bust) {
    // a woman carries the jar on her head, a man on his shoulder; the jar's clay darker than any
    // skin so it never reads as a second head
    const jc = C(mix(tok("terracotta"), tok("mudbrick-deep"), 0.35));
    if (s.sex === "f") {
      const jx = 0.8 + lean * 1.2, jy = -38 + stoop * 1.3 - 9.5;
      p.begin().ellipse(jx, jy + 4.2, 3, 0.9).fill(C(tok("reed-dry")));
      p.begin().poly([jx - 3.4, jy + 3.6, jx - 4, jy - 0.5, jx - 2.4, jy - 3.8, jx - 1.2, jy - 4.8, jx + 1.2, jy - 4.8, jx + 2.4, jy - 3.8, jx + 4, jy - 0.5, jx + 3.4, jy + 3.6]).fillOutline(jc);
      p.line(jx - 1.4, jy - 4.6, jx + 1.4, jy - 4.6, shade(jc), 0.9);
    } else {
      p.begin().ellipse(7 + lean, torsoTop - 5, 3.2, 4.4, 0.35).fillOutline(jc);
      p.begin().ellipse(6 + lean, torsoTop - 9.2, 1.5, 0.8, 0.35).fill(shade(jc));
    }
  }
  if (s.carry === "ladle" && !bust) p.line(hand.x, hand.y, hand.x + 4, hand.y - 6, C(tok("poplar")), 1);
  if (s.carry === "tablet" && !bust) p.begin().poly([hand.x - 1, hand.y - 4, hand.x + 3, hand.y - 4.5, hand.x + 3.4, hand.y + 0.5, hand.x - 0.6, hand.y + 1]).fillOutline(C(tok("clay-tablet")));
  if (s.carry === "toy" && !bust) p.begin().circle(hand.x + 1.6, hand.y - 1, 1.6).fillOutline(C(tok("terracotta")));
  if (s.carry === "lamp" || pose.lamp) {
    p.begin().ellipse(hand.x + 1.5, hand.y - 0.5, 2.4, 1.2).fillOutline(C(tok("terracotta")));
    if (pose.lamp) p.begin().ellipse(hand.x + 3.6, hand.y - 2, 0.9, 1.6).fill(tok("lamp"));
  }

  // --- neck, jewellery, seal
  const headY = -38 + stoop * 1.3;
  const hx = 0.6 + lean * 1.2;
  p.begin().poly([hx - 1.6, headY + 4, hx + 1.6, headY + 4, hx + 1.8, torsoTop + 0.5, hx - 1.8, torsoTop + 0.5]).fill(skin);
  if (s.jewel >= 1) {
    for (let k = 0; k < Math.min(3, s.jewel); k++) p.line(hx - 2.4, torsoTop - 0.6 + k * 0.9, hx + 2.4, torsoTop - 0.6 + k * 0.9, C(k % 2 ? tok("ochre") : tok("copper")), 0.6);
  }
  if (s.seal) {
    p.line(hx - 1.6, torsoTop, hx + 0.4, torsoTop + 4, C(tok("wool-brown")), 0.5);
    p.begin().poly([hx - 0.2, torsoTop + 3.6, hx + 1.4, torsoTop + 3.6, hx + 1.4, torsoTop + 6.6, hx - 0.2, torsoTop + 6.6]).fill(C(tok("haematite")));
  }

  // --- head (three-quarter view to the right, or the back of the head)
  head(p, s, hx, headY, pose.back, skin, hair, C, bust ? expr : null);

  // --- the hidden-by-default slave lock (only if the content marks it)
  if (s.hairLock) p.line(hx - 4.4, headY, hx - 6.4, headY + 4, hair, 1);
  ctx.restore();
}

function head(p: Pen, s: FigureSpec, hx: number, hy: number, back: boolean, skin: Colour, hair: Colour, C: (c: Colour) => Colour, expr: Expression | null) {
  const ctx = p.ctx;
  const R = 4.6;
  // hair behind the head
  if (s.head === "bare_long" || s.head === "curls") {
    p.begin().poly([hx - 4.6, hy - 2, hx + 2, hy - 4, hx - 1.6, hy + 6.5, hx - 6, hy + 5.5]).fillOutline(hair);
  }
  if (s.head === "headband") p.begin().ellipse(hx - 3.2, hy + 3.2, 3, 3.4).fillOutline(hair);
  // the head: an oval slightly forward
  p.begin().ellipse(hx + 0.4, hy, R * 0.92, R).fillOutline(skin);
  if (!back) {
    // nose bump and chin toward the right
    p.begin().poly([hx + 4, hy - 1.2, hx + 5.6, hy + 1.3, hx + 4, hy + 1.8]).fill(skin);
    p.line(hx + 4.1, hy - 1.2, hx + 5.6, hy + 1.3, outlineOf(skin), 0.55);
    // the large almond eye as a dot
    if (expr) {
      p.begin().ellipse(hx + 2.4, hy - 0.6, 1.2, 0.75).fill(C(tok("wool-cream")));
      p.begin().circle(hx + 2.6, hy - 0.6, 0.58).fill(tok("bitumen"));
      p.line(hx + 1.1, hy - 0.5, hx + 3.6, hy - 1.3, outlineOf(skin), 0.35);
    } else p.begin().ellipse(hx + 2.5, hy - 0.6, 0.95, 0.7).fill(tok("bitumen"));
    if (s.head !== "turban" && s.head !== "shaven" && s.jewel >= 1 && s.sex === "f") p.begin().circle(hx - 0.6, hy + 2, 0.8).fill(C(tok("ochre")));
  }
  // beard: full, squared, rippled
  if (s.beard && !back) {
    const bc = hair;
    p.begin().poly([hx - 1.8, hy + 1.2, hx + 4.2, hy + 2.2, hx + 4, hy + 6.8, hx + 0.4, hy + 7.6, hx - 2, hy + 4.5]).fillOutline(bc);
    for (let k = 0; k < 3; k++) p.line(hx - 1 + k * 1.6, hy + 3, hx - 0.8 + k * 1.6, hy + 7, alpha(tok("wool-brown"), 0.4), 0.45);
  }
  // expressions (portraits only): brow and mouth lines
  if (expr && !back) {
    const ink = alpha(tok("bitumen"), 0.85);
    const brow: Record<Expression, [number, number]> = { neutral: [0, 0], pleased: [-0.3, -0.2], wary: [0.4, -0.5], angry: [0.6, 0.8], grieving: [-0.6, 0.6] };
    const [b0, b1] = brow[expr];
    p.line(hx + 1, hy - 2 + b0, hx + 3.8, hy - 2.3 + b1 * -1, ink, 0.55);
    if (!s.beard) {
      const my = hy + 3;
      ctx.beginPath();
      ctx.moveTo(hx + 2, my);
      const curve = expr === "pleased" ? 0.8 : expr === "grieving" || expr === "angry" ? -0.6 : 0;
      ctx.quadraticCurveTo(hx + 3, my + curve, hx + 3.9, my - (expr === "wary" ? 0.3 : 0));
      p.stroke(ink, 0.5);
    } else {
      const my = hy + 3.4;
      const curve = expr === "pleased" ? 0.6 : expr === "grieving" || expr === "angry" ? -0.5 : 0;
      ctx.beginPath();
      ctx.moveTo(hx + 2.4, my);
      ctx.quadraticCurveTo(hx + 3.2, my + curve, hx + 4, my);
      p.stroke(tok("wool-cream"), 0.45);
    }
    if (expr === "grieving") p.line(hx + 2.7, hy - 0.1, hx + 2.6, hy + 1.6, alpha(tok("canal-light"), 0.8), 0.35);
  }
  // headgear
  switch (s.head) {
    case "turban": {
      const tc = C(mix(tok(s.cloth === "wool-cream" ? "wool-brown" : "wool-cream"), tok("reed-dry"), 0.2));
      p.begin().ellipse(hx + 0.2, hy - 2.6, R * 1.04, 2.8).fillOutline(tc);
      p.line(hx - 3.8, hy - 2.6, hx + 4, hy - 3.4, outlineOf(tc), 0.5);
      break;
    }
    case "bare_long":
    case "cap_hair":
      ctx.save();
      p.begin().ellipse(hx + 0.4, hy, R * 0.92, R);
      ctx.clip();
      p.begin().poly([hx - 6, hy - 6, hx + 6, hy - 6, hx + (back ? 6 : 1.6), hy - 1.8, hx - 1, hy - 2, hx - 6, hy + (s.head === "cap_hair" ? 0 : 4)]).fill(hair);
      ctx.restore();
      break;
    case "curls":
      ctx.save();
      p.begin().ellipse(hx + 0.4, hy, R * 0.92, R);
      ctx.clip();
      p.begin().poly([hx - 6, hy - 6, hx + 6, hy - 6, hx + 5, hy - 2.4, hx - 2, hy - 1.6, hx - 6, hy + 4]).fill(hair);
      ctx.restore();
      p.begin().circle(hx - 3.6, hy + 2.6, 1.6).fillOutline(hair);
      p.begin().circle(hx - 2.4, hy + 4.6, 1.3).fillOutline(hair);
      break;
    case "headband":
      ctx.save();
      p.begin().ellipse(hx + 0.4, hy, R * 0.92, R);
      ctx.clip();
      p.begin().poly([hx - 6, hy - 6, hx + 6, hy - 6, hx + 5, hy - 2.6, hx - 6, hy + 3]).fill(hair);
      ctx.restore();
      p.line(hx - 4, hy - 1.6, hx + 4.2, hy - 3.4, C(s.trim ? tok(s.trim) : tok("ochre")), 1);
      break;
    case "shaven":
      p.line(hx - 2, hy - 3.6, hx + 1.4, hy - 4.2, alpha(tok("clay-tablet-light"), 0.6), 0.6);
      break;
    case "veil": {
      // a head-cloth over the hair, falling behind to the shoulders
      const vc = C(s.trim ? tok(s.trim) : mix(tok(s.cloth), tok("wool-cream"), 0.5));
      p.begin().poly([hx - 5, hy + 7, hx - 5.6, hy - 1, hx - 3, hy - 5.2, hx + 2, hy - 5.6, hx + 4.6, hy - 2.6, hx + 3.2, hy - 1.6, hx - 1.4, hy - 2.4, hx - 2.2, hy + 7.6]).fillOutline(vc);
      break;
    }
  }
  if (s.carry === "basket_head") {
    p.begin().poly([hx - 5, hy - 5, hx + 5, hy - 5, hx + 4, hy - 9, hx - 4, hy - 9]).fillOutline(C(tok("reed-dry")));
  }
}
