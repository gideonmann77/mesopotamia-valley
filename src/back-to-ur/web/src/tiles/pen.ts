// The palette-only drawing API (docs/client/README.md §2.2, §2.3, C7, C8). Every fill and stroke
// goes through a Pen, which accepts only palette colours, and every outline has one weight:
// 1.5 px × zoom, snapped to whole device pixels, in the local fill darkened 55 % toward bitumen.

import { assertPaletteColour, outlineOf, type Colour } from "../palette.ts";

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export class Pen {
  /** outline width in logical px (1.5 at zoom 1), snapped so it is whole device pixels */
  readonly lw: number;
  /** a hairline: one device pixel, at least 0.5 logical px */
  readonly hair: number;

  /**
   * @param scale device pixels per logical px (zoom × devicePixelRatio)
   * @param outlinePx outline width in output px (default 1.5 × scale, snapped); portraits pass
   *   their own so a 6× bust keeps a drawn line rather than a 9 px one
   */
  constructor(readonly ctx: Ctx2D, readonly scale: number, outlinePx?: number) {
    this.lw = Math.max(1, Math.round(outlinePx ?? 1.5 * scale)) / scale;
    this.hair = Math.max(1, Math.round((outlinePx ?? 1.5 * scale) * 0.4)) / scale;
  }

  fillStyle(c: Colour) {
    assertPaletteColour(c);
    this.ctx.fillStyle = c.css();
  }
  strokeStyle(c: Colour) {
    assertPaletteColour(c);
    this.ctx.strokeStyle = c.css();
  }

  begin() { this.ctx.beginPath(); return this; }
  fill(c: Colour) { this.fillStyle(c); this.ctx.fill(); return this; }
  stroke(c: Colour, w = this.lw) {
    this.strokeStyle(c);
    this.ctx.lineWidth = w;
    this.ctx.lineJoin = "round";
    this.ctx.lineCap = "round";
    this.ctx.stroke();
    return this;
  }
  /** Fill the current path and outline it in the outline of that fill. */
  fillOutline(c: Colour) { return this.fill(c).stroke(outlineOf(c)); }
  outline(fill: Colour) { return this.stroke(outlineOf(fill)); }

  rect(x: number, y: number, w: number, h: number, c: Colour) {
    this.fillStyle(c);
    this.ctx.fillRect(x, y, w, h);
  }
  /** Polygon from a flat [x0, y0, x1, y1, ...] list (path only). */
  poly(pts: readonly number[], close = true) {
    const c = this.ctx;
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    if (close) c.closePath();
    return this;
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, rot = 0) {
    this.ctx.moveTo(cx + rx * Math.cos(rot), cy + rx * Math.sin(rot));
    this.ctx.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
    return this;
  }
  circle(cx: number, cy: number, r: number) { return this.ellipse(cx, cy, r, r); }
  line(x1: number, y1: number, x2: number, y2: number, c: Colour, w = this.hair) {
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.stroke(c, w);
  }
  /** Run fn with a temporary global alpha. */
  withAlpha(a: number, fn: () => void) {
    const prev = this.ctx.globalAlpha;
    this.ctx.globalAlpha = prev * a;
    try { fn(); } finally { this.ctx.globalAlpha = prev; }
  }
  save() { this.ctx.save(); }
  restore() { this.ctx.restore(); }
}
