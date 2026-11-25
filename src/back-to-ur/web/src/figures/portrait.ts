// Dialogue portraits (§5.4): the same figure spec as the person on the map, drawn at 6× as a
// three-quarter bust, with five expressions by brow and mouth lines. Output is inline SVG.

import { mix, tok } from "../palette.ts";
import { Pen } from "../tiles/pen.ts";
import type { Ctx2D } from "../tiles/pen.ts";
import { BUST_BOX, drawBust, type Expression } from "./people.ts";
import type { FigureSpec } from "./spec.ts";
import { SvgCtx } from "./svgctx.ts";

export const PORTRAIT_SCALE = 6;

/** The portrait ground: a plain wall of whitewashed mud plaster behind the sitter, warm at the top. */
export function portraitSvg(spec: FigureSpec, expr: Expression = "neutral", label = ""): string {
  const ctx = new SvgCtx();
  // 96 px shows the 22-unit box at about 4.4 px a unit; outlines are drawn at 2 px of that
  const p = new Pen(ctx as unknown as Ctx2D, 96 / BUST_BOX.w, 2);
  const { x, y, w, h } = BUST_BOX;
  p.rect(x, y, w, h, mix(tok("whitewash-smoked"), tok("mudbrick"), 0.35));
  p.rect(x, y + h * 0.72, w, h * 0.28, mix(tok("mudbrick"), tok("mudbrick-shade"), 0.4));
  p.line(x, y + h * 0.72, x + w, y + h * 0.72, mix(tok("mudbrick-shade"), tok("bitumen"), 0.3), 0.3);
  // a child is drawn at 0.65 scale on the map; in the portrait the bust is the same size but lower
  if (spec.scale < 1) ctx.translate(0, 4);
  drawBust(p, spec, expr);
  const aria = label ? `role="img" aria-label="${label.replace(/"/g, "&quot;")}"` : `aria-hidden="true"`;
  return ctx.svg(`${x} ${y} ${w} ${h}`, `${aria} preserveAspectRatio="xMidYMid slice"`);
}
