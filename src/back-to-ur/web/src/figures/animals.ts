// Animals (docs/client/README.md §2.9): donkey, sheep, pig, dog and mastiff, goose, water
// buffalo, the tethered goat of open ground, and the ox team ploughing in month viii. Drawn in the
// same flat plaque style as people, with a small idle motion. No camels, chickens or cats (§2.12).

import { alpha, mix, mixT, outlineOf, tok } from "../palette.ts";
import type { Pen } from "../tiles/pen.ts";

export type AnimalKind = "donkey" | "sheep" | "pig" | "dog" | "mastiff" | "goose" | "buffalo" | "goat" | "ox_team";

/** Draw with feet at (x, y), facing dir; `t` is seconds for idle motion (frozen in reduced motion). */
export function drawAnimal(p: Pen, kind: AnimalKind, x: number, y: number, dir: 1 | -1, t: number, walk: number | null = null) {
  const ctx = p.ctx;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  const shadow = (w: number) => p.begin().ellipse(0, 0.5, w, 2).fill(alpha(tok("bitumen"), 0.28));
  const legs = (xs: number[], top: number, c = tok("bitumen"), w = 1.1) => {
    xs.forEach((lx, i) => {
      const sw = walk === null ? 0 : Math.sin((walk + i * 0.5) * Math.PI * 2) * 1.4;
      p.line(lx, top, lx + sw, -0.4, c, w);
    });
  };
  const flick = Math.sin(t * 2.3) > 0.85 ? 1 : 0;
  switch (kind) {
    case "donkey": {
      const c = mixT("wool-brown", "haematite", 0.35);
      shadow(9);
      legs([-6, -3.5, 4, 6.5], -9, mix(c, tok("bitumen"), 0.3), 1.4);
      p.begin().ellipse(0, -12, 9, 4.6).fillOutline(c);
      p.begin().ellipse(0, -9.5, 7, 1.6).fill(alpha(tok("wool-cream"), 0.45));
      // panniers
      p.begin().poly([-5, -15, 3, -15, 3.5, -8, -5.5, -8]).fillOutline(tok("reed-dry"));
      p.line(-5, -12, 3.2, -12, outlineOf(tok("reed-dry")), 0.5);
      // neck and long-eared head, nodding a little
      const nod = Math.sin(t * 0.9) * 0.8;
      p.begin().poly([6, -14, 9, -19 + nod, 12, -18 + nod, 9, -11]).fillOutline(c);
      p.begin().ellipse(12.5, -17 + nod, 3.4, 2, 0.4).fillOutline(c);
      p.begin().poly([9.5, -19.5 + nod, 9, -25 + nod, 10.6, -20 + nod]).fillOutline(c);
      p.begin().poly([11, -19.5 + nod, 11.6, -25 + nod, 12.2, -19.8 + nod]).fillOutline(c);
      p.begin().circle(12.4, -17.6 + nod, 0.5).fill(tok("bitumen"));
      p.line(-9, -13, -11 - flick, -7, mix(c, tok("bitumen"), 0.3), 0.9);
      break;
    }
    case "sheep": {
      const w = mixT("wool-cream", "dust", 0.3);
      shadow(7);
      legs([-4, -1.5, 2.5, 4.5], -6, tok("bitumen"), 1);
      p.begin().ellipse(0, -9, 7, 4.4).fillOutline(w);
      for (let k = -4; k <= 4; k += 2.6) p.begin().circle(k, -11.4, 1.5).fill(alpha(tok("whitewash"), 0.7));
      const graze = Math.sin(t * 0.7) > 0.3 ? 3 : 0;
      p.begin().ellipse(7.2, -9.5 + graze, 2.6, 1.9, 0.3).fillOutline(tok("haematite"));
      p.begin().circle(8, -10 + graze, 0.4).fill(tok("wool-cream"));
      break;
    }
    case "goat": {
      const c = tok("wool-brown");
      shadow(6);
      legs([-3.5, -1.5, 2.5, 4], -6, mix(c, tok("bitumen"), 0.4), 1);
      p.begin().ellipse(0, -8.5, 6, 3.4).fillOutline(c);
      p.begin().poly([4.5, -10, 7.2, -14, 9, -12, 6.6, -9]).fillOutline(c);
      p.line(7.4, -14, 6, -17, outlineOf(c), 0.8);
      p.line(8.2, -13.6, 8.6, -16.6, outlineOf(c), 0.8);
      p.line(8.4, -12, 8.6, -10, outlineOf(c), 0.5);
      // tether to a peg
      p.line(-6, -8, -12, 0, tok("reed-dry"), 0.6);
      p.begin().circle(-12, 0, 0.8).fill(tok("palm-trunk"));
      break;
    }
    case "pig": {
      const c = mixT("haematite", "wool-brown", 0.4);
      shadow(7);
      legs([-4, -2, 2.5, 4], -4, tok("bitumen"), 1.1);
      p.begin().ellipse(0, -6.5, 7, 3.6).fillOutline(c);
      const root = Math.sin(t * 3) * 0.8;
      p.begin().poly([6, -8, 9.5, -6 + root, 9.5, -4 + root, 5.6, -4]).fillOutline(c);
      p.begin().poly([4, -9.4, 5.6, -11, 6, -8.6]).fill(c);
      p.line(-7, -7, -8.4, -8.6, outlineOf(c), 0.6);
      break;
    }
    case "dog":
    case "mastiff": {
      const big = kind === "mastiff";
      const c = big ? mixT("wool-brown", "ochre", 0.3) : mixT("reed-dry", "wool-brown", 0.5);
      const s = big ? 1.25 : 1;
      ctx.scale(s, s);
      shadow(6);
      legs([-4, -2.5, 3, 4.4], -6, mix(c, tok("bitumen"), 0.35), 0.9);
      p.begin().poly([-5, -10, 4, -10.5, 5, -6, -5, -6]).fillOutline(c);
      p.begin().poly([3.8, -10, 6, -13.5, 9.6, -11.5, 7, -9]).fillOutline(c);
      p.begin().poly([5.6, -13.2, 6, -16, 7.4, -13.4]).fillOutline(c);
      p.begin().circle(7.4, -12, 0.45).fill(tok("bitumen"));
      const wag = Math.sin(t * 5) * 1.4;
      p.line(-5, -9.4, -8, -13 + wag, outlineOf(c), 0.9);
      if (big) p.line(4.4, -10.4, 5.4, -8.6, tok("madder"), 1.1);
      break;
    }
    case "goose": {
      const c = mixT("whitewash", "silver", 0.4);
      shadow(4.5);
      p.line(-1, -3, -1.2, -0.3, tok("ochre"), 0.8);
      p.line(1.2, -3, 1.4, -0.3, tok("ochre"), 0.8);
      p.begin().ellipse(0, -5.6, 5, 3).fillOutline(c);
      p.begin().poly([-5, -6, -2, -8, -1, -5]).fill(mix(c, tok("haematite"), 0.3));
      const peck = Math.sin(t * 1.3) > 0.5 ? 4 : 0;
      p.begin();
      ctx.moveTo(3.4, -7);
      ctx.quadraticCurveTo(5.4, -11 + peck, 5.4, -13 + peck * 1.6);
      p.stroke(outlineOf(c), 2.6);
      ctx.beginPath();
      ctx.moveTo(3.4, -7);
      ctx.quadraticCurveTo(5.4, -11 + peck, 5.4, -13 + peck * 1.6);
      p.stroke(c, 1.6);
      p.begin().poly([5.6, -13.4 + peck * 1.6, 8, -12.6 + peck * 1.6, 5.8, -12 + peck * 1.6]).fill(tok("ochre"));
      break;
    }
    case "buffalo": {
      const c = tok("haematite");
      // wallowing: the body half under water
      p.begin().ellipse(0, -3, 11, 4).fillOutline(c);
      p.begin().ellipse(10, -5 + Math.sin(t * 0.6) * 0.6, 3.6, 2.6).fillOutline(c);
      p.begin();
      ctx.moveTo(8.4, -7);
      ctx.quadraticCurveTo(5, -11, 7.4, -12);
      p.stroke(mixT("whitewash-smoked", "haematite", 0.4), 1.2);
      p.line(-11, -1.4, 13, -1.4, alpha(tok("canal-light"), 0.7), 0.8);
      break;
    }
    case "ox_team": {
      // a yoked pair, the far ox darker and a little up the screen, horns, the yoke across both
      // necks, the plough beam back to the share, at 1.2x the single beasts
      ctx.scale(1.2, 1.2);
      const near = mixT("wool-brown", "palm-trunk", 0.35), far = mixT("wool-brown", "haematite", 0.45);
      shadow(17);
      for (const [oy, ox, c] of [[-4.5, 1.5, far], [0, 0, near]] as const) {
        ctx.save();
        ctx.translate(ox, oy);
        legs([-7, -4.5, 4, 6.5], -9, mix(c, tok("bitumen"), 0.4), 1.6);
        p.begin().ellipse(0, -12.5, 9.5, 5).fillOutline(c);
        p.begin().ellipse(-1, -10, 6.5, 1.8).fill(alpha(tok("wool-cream"), 0.18));
        p.begin().poly([7, -15.5, 10.5, -16, 13.5, -11.5, 10, -9.5]).fillOutline(c);
        p.begin().ellipse(12.4, -12, 2.8, 2.3).fillOutline(mix(c, tok("bitumen"), 0.15));
        p.line(10.6, -15.6, 9.6, -19, mix(tok("wool-cream"), tok("dust"), 0.4), 1.1);
        p.line(12.2, -15.4, 14.2, -18.6, mix(tok("wool-cream"), tok("dust"), 0.4), 1.1);
        p.line(-9.4, -13, -11.2, -7 + (flick ? -2 : 0), mix(c, tok("bitumen"), 0.4), 0.9);
        ctx.restore();
      }
      p.line(8.2, -20.5, 9.4, -15.2, tok("poplar"), 2);
      p.line(8.6, -18.4, -22, -4.5, tok("poplar"), 1.4);
      p.begin().poly([-22, -5.5, -26.5, 0.5, -19.5, -0.4]).fillOutline(tok("poplar"));
      p.line(-24.5, -0.2, -28, 0.6, tok("copper"), 1);
      break;
    }
  }
  ctx.restore();
}
