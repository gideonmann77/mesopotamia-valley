// The skyline (§7 shot 1, §2.11 vignettes): a side view of Ur across the water — date palms,
// low suburbs, the long rampart with pale gaps, rooftops and the dark ziggurat of three stages.
// The title paints it at dawn in autumn rain; the district vignette paints a strip of it in
// silhouette in the current grade's colours. Deterministic for a given key.

import type { FigureSpec } from "./figures/spec.ts";
import { alpha, mix, mixT, outlineOf, tok, type Colour } from "./palette.ts";
import { frange, rngFor } from "./rng.ts";
import { Pen } from "./tiles/pen.ts";
import { bird, boat } from "./ambient/effects.ts";

export interface SkylineOpts {
  key: string;
  /** the people in the title's boat: named figures only (client §2.8) */
  crew?: FigureSpec[];
  /** 0 = full colour dawn painting (title), 1 = flat silhouette (vignette) */
  silhouette: number;
  /** the sky to paint (the vignette's watch); default the title's dawn with rain clouds */
  sky?: { top: Colour; low: Colour; clouds: boolean; firstLight: boolean };
  /** colour toward which the silhouette tones (the grade) */
  tone: Colour;
  rain: boolean;
  t: number;
  /** horizon as a fraction of height */
  horizon?: number;
  /** show the river in the foreground with reflections */
  river?: boolean;
  ziggurat?: boolean;
}

function palmSil(p: Pen, x: number, base: number, h: number, lean: number, c: Colour, frond: Colour, t: number, ph: number) {
  const ctx = p.ctx;
  const tx = x + lean * h, ty = base - h;
  ctx.beginPath();
  ctx.moveTo(x - 2.2, base);
  ctx.quadraticCurveTo(x + lean * h * 0.4, base - h * 0.55, tx - 1.2, ty);
  ctx.lineTo(tx + 1.2, ty);
  ctx.quadraticCurveTo(x + lean * h * 0.4 + 2.5, base - h * 0.55, x + 2.2, base);
  ctx.closePath();
  p.fill(c);
  const sway = Math.sin(t * 0.8 + ph) * 0.05;
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI / 2 + (k - 4) * 0.42 + sway + (k % 2 ? 0.08 : 0);
    const len = h * (0.34 + (k % 3) * 0.05);
    const ex = tx + Math.cos(a) * len, ey = ty + Math.sin(a) * len * 0.55 + len * 0.42;
    const mx = tx + Math.cos(a) * len * 0.5, my = ty + Math.sin(a) * len * 0.5 - 4;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.quadraticCurveTo(mx + 2, my + 5, tx, ty + 2);
    p.fill(frond);
  }
}

/** The title's sky: top and horizon colours and how the bands run between them. */
export const TITLE_SKY = { top: mixT("night", "dawn", 0.3), low: mixT("sky-haze", "dawn", 0.35), curve: (k: number) => k * k * k };
/** Where the title's words sit, as fractions of the height from the top of the sky to the horizon. */
export const TITLE_TEXT_BAND: readonly [number, number] = [0.15, 0.5];
/** The sky behind the title's words at fraction f of the horizon height, lightened by the palest cloud bank over it. */
export function titleSkyAt(f: number): [number, number, number] {
  const c = mix(mix(TITLE_SKY.top, TITLE_SKY.low, TITLE_SKY.curve(f)), tok("sky-haze"), TITLE_CLOUD_LIGHT);
  return [c.r, c.g, c.b];
}
const TITLE_CLOUD_LIGHT = 0.1;

export type SkyWatch = "dawn" | "morning" | "midday" | "afternoon" | "evening" | "night";

/**
 * The district vignette's sky (§2.11): the current watch's sky in bands from top to horizon,
 * clouds only when the weather has them, the warm first light only at dawn.
 */
export function vignetteSky(watch: SkyWatch, weather: string): { top: Colour; low: Colour; clouds: boolean; firstLight: boolean } {
  const clouds = weather === "cloud" || weather === "rain" || weather === "heavy_rain";
  const sky: Record<SkyWatch, [Colour, Colour]> = {
    dawn: [TITLE_SKY.top, TITLE_SKY.low],
    morning: [mixT("canal-light", "sky-haze", 0.45), tok("sky-haze")],
    midday: [mixT("sky-haze", "dust", 0.2), mixT("sky-haze", "dust", 0.55)],
    afternoon: [mixT("canal-light", "sky-haze", 0.3), mixT("sky-haze", "ochre", 0.25)],
    evening: [mixT("night", "dawn", 0.55), mixT("ochre", "lamp", 0.4)],
    night: [tok("night"), mixT("night", "moon", 0.5)],
  };
  const [top, low] = sky[watch];
  return { top, low, clouds, firstLight: watch === "dawn" };
}

/** Paint a skyline into a w × h area at the pen's origin. */
export function paintSkyline(p: Pen, w: number, h: number, o: SkylineOpts) {
  const ctx = p.ctx;
  const r = rngFor(`skyline:${o.key}`);
  const hz = h * (o.horizon ?? 0.62);
  const s = o.silhouette;
  // everything on the skyline scales with the painting's height (designed at 720 px)
  const sc = Math.max(0.45, Math.min(1.6, h / 720));
  const toward = (c: Colour, k = 1) => mix(c, o.tone, Math.min(1, s * k));
  // sky: dawn grey-blue to haze at the horizon, in bands (no gradient defaults: painted strokes)
  const vs = o.sky ?? { top: TITLE_SKY.top, low: TITLE_SKY.low, clouds: true, firstLight: true };
  const skyTop = toward(vs.top, 0.35), skyLow = toward(vs.low, 0.35);
  const bands = 14;
  for (let i = 0; i < bands; i++) {
    const y0 = (hz * i) / bands;
    p.rect(0, y0, w, hz / bands + 1, mix(skyTop, skyLow, TITLE_SKY.curve(i / (bands - 1))));
  }
  // the first light low in the east (right): a warm smear under the clouds
  if (s < 0.5 || vs.firstLight && o.sky) {
    for (let i = 0; i < 5; i++) p.withAlpha(0.18 - i * 0.03, () => p.begin().ellipse(w * 0.78, hz - 6, w * (0.18 + i * 0.07), 14 + i * 9).fill(mixT("lamp", "ochre", 0.4)));
  }
  // rain clouds: long soft banks
  for (let i = 0; i < (vs.clouds ? 7 : 0); i++) {
    const cy = frange(r, h * 0.05, hz * 0.6), cw = frange(r, w * 0.2, w * 0.5), cx = frange(r, -0.1 * w, w * 1.1);
    p.withAlpha(0.28, () => p.begin().ellipse(cx, cy, cw, frange(r, 10, 26)).fill(toward(mixT("dawn", "haematite", 0.25), 0.4)));
    p.withAlpha(TITLE_CLOUD_LIGHT, () => p.begin().ellipse(cx + 20, cy - 6, cw * 0.7, frange(r, 6, 14)).fill(toward(tok("sky-haze"), 0.4)));
  }
  // birds in the sky
  if (s < 0.5) for (let i = 0; i < 4; i++) bird(p, w * (0.2 + 0.12 * i) + Math.sin(o.t * 0.3 + i) * 12, hz * (0.3 + 0.08 * (i % 2)), 3.4, (o.t * 1.6 + i * 0.27) % 1, toward(tok("haematite")));

  // far layer: the city mound with rooftops, the ziggurat, the rampart
  const far = toward(mixT("mudbrick-shade", "dawn", 0.45), 1);
  const farShade = toward(mixT("mudbrick-deep", "dawn", 0.4), 1);
  const zx = w * 0.6, zw = Math.min(w * 0.36, 460 * sc), zbase = hz - 22 * sc;
  // the mound and roofs
  ctx.beginPath();
  ctx.moveTo(-10, hz);
  for (let x = -10; x <= w + 10; x += 14) {
    const bump = (Math.floor(frange(r, 0, 3)) * 5);
    ctx.lineTo(x, hz - (18 + bump - Math.sin(x * 0.01) * 4) * sc);
    ctx.lineTo(x + 14, hz - (18 + bump - Math.sin(x * 0.01) * 4) * sc);
  }
  ctx.lineTo(w + 10, hz);
  ctx.closePath();
  p.fill(far);
  // the ziggurat: three stages, dark baked brick, a stair, a small plain shrine, hazed
  if (o.ziggurat !== false) {
    const zc = toward(mixT("baked-brick-plum", "bitumen", 0.5), 0.9);
    const zt = toward(mixT("baked-brick-plum", "dawn", 0.3), 0.9);
    const stages = [[zw, 40 * sc], [zw * 0.68, 34 * sc], [zw * 0.42, 28 * sc]];
    let y = zbase;
    for (const [sw, sh] of stages) {
      p.begin().poly([zx - sw / 2, y, zx + sw / 2, y, zx + sw / 2 - 4, y - sh, zx - sw / 2 + 4, y - sh]).fill(zc);
      p.begin().poly([zx - sw / 2 + 4, y - sh, zx + sw / 2 - 4, y - sh, zx + sw / 2 - 6, y - sh - 2, zx - sw / 2 + 6, y - sh - 2]).fill(zt);
      for (let bx = zx - sw / 2 + 10; bx < zx + sw / 2 - 8; bx += 14) p.line(bx, y - 2, bx, y - sh + 2, alpha(toward(tok("bitumen")), 0.4), p.hair);
      y -= sh + 2;
    }
    // stair
    const sh = 76 * sc;
    p.begin().poly([zx - 13 * sc, zbase, zx + 13 * sc, zbase, zx + 7 * sc, zbase - sh, zx - 7 * sc, zbase - sh]).fill(toward(mixT("baked-brick-plum", "mudbrick-shade", 0.4), 0.9));
    for (let k = 0; k < 18; k++) p.line(zx - 12 * sc + k * 0.3 * sc, zbase - (4 + k * 4) * sc, zx + 12 * sc - k * 0.3 * sc, zbase - (4 + k * 4) * sc, alpha(toward(tok("bitumen")), 0.35), p.hair);
    // summit shrine, low and plain, in haze
    p.begin().poly([zx - 24 * sc, y, zx + 24 * sc, y, zx + 24 * sc, y - 16 * sc, zx - 24 * sc, y - 16 * sc]).fill(toward(mixT("mudbrick", "baked-brick-plum", 0.45), 0.9));
    p.withAlpha(0.35, () => p.begin().ellipse(zx, y - 8 * sc, 60 * sc, 22 * sc).fill(toward(tok("sky-haze"), 0.5)));
  }
  // the rampart: a long earth bank with broken wall stretches and pale gaps
  const bank = toward(mixT("mudbrick", "dawn", 0.3), 1);
  const wallC = toward(mixT("mudbrick-shade", "dawn", 0.25), 1);
  const scar = toward(mixT("baked-brick-pale", "dust", 0.4), 1);
  ctx.beginPath();
  ctx.moveTo(-10, hz + 4);
  ctx.quadraticCurveTo(w * 0.5, hz - 30 * sc, w + 10, hz + 2);
  ctx.lineTo(w + 10, hz + 12 * sc);
  ctx.lineTo(-10, hz + 12 * sc);
  ctx.closePath();
  p.fill(bank);
  const bankY = (x: number) => { const u = (x + 10) / (w + 20); return (1 - u) * (1 - u) * (hz + 4) + 2 * u * (1 - u) * (hz - 30 * sc) + u * u * (hz + 2); };
  let x = -10;
  while (x < w + 10) {
    const len = frange(r, 40, 120) * sc;
    const gap = frange(r, 14, 40) * sc;
    const top = frange(r, 12, 20) * sc;
    // a stretch of wall with a ragged, demolished top
    ctx.beginPath();
    ctx.moveTo(x, bankY(x));
    for (let k = 0; k <= len; k += 6) ctx.lineTo(x + k, bankY(x + k) - top - frange(r, -3, 2) * sc);
    ctx.lineTo(x + len, bankY(x + len));
    ctx.closePath();
    p.fill(wallC);
    // fresh pale scars where bricks were pulled
    for (let k = 0; k < 2; k++) {
      const sx = x + frange(r, 4, len - 10);
      p.begin().poly([sx, bankY(sx) - top + 1, sx + 7, bankY(sx) - top + 2, sx + 5, bankY(sx) - top + 6, sx + 1, bankY(sx) - top + 5]).fill(scar);
    }
    // the gap: pale rubble spilling down
    const gx = x + len;
    p.begin().poly([gx, bankY(gx), gx + gap, bankY(gx + gap), gx + gap * 0.7, bankY(gx + gap) + 5, gx + gap * 0.2, bankY(gx) + 6]).fill(scar);
    x += len + gap;
  }
  // far shade line under the rampart
  p.withAlpha(0.5, () => p.rect(-10, hz + 8, w + 20, 4, farShade));

  // suburbs: low houses with dark doors along the bank
  const sub = toward(mixT("mudbrick", "dawn", 0.15), 1);
  const gb = hz + 16 * sc;
  for (let k = 0; k < Math.ceil(w / (60 * sc)); k++) {
    const bx = k * 60 * sc + frange(r, -10, 10) * sc, bw = frange(r, 22, 40) * sc, bh = frange(r, 10, 18) * sc;
    if (r() < 0.25) continue;
    const roofC = toward(mixT("mudbrick", "dust", 0.25), 1);
    p.begin().poly([bx, gb, bx + bw, gb, bx + bw, gb - bh, bx, gb - bh]).fillOutline(sub);
    p.rect(bx, gb - bh - 2 * sc, bw, 2.5 * sc, roofC);
    p.rect(bx + bw * 0.4, gb - bh * 0.55, 4 * sc, bh * 0.55, toward(tok("mudbrick-deep")));
  }
  // date palms in groups
  const trunk = toward(tok("palm-trunk"), 1), frond = toward(mixT("palm-green", "dawn", 0.2), 1);
  for (let k = 0; k < Math.ceil(w / (40 * sc)); k++) {
    // groves: palms cluster, with gaps where the ziggurat shows through
    const px = k * 40 * sc + frange(r, -12, 12) * sc;
    if (r() < 0.35 || Math.abs(px - zx) < zw * 0.3) continue;
    const ph = frange(r, 44, 92) * sc;
    palmSil(p, px, hz + 20 * sc, ph, frange(r, -0.12, 0.12), trunk, frond, o.t, r() * 6);
  }
  // near bank
  const nb = toward(mixT("mud-wet", "dawn", 0.15), 1);
  ctx.beginPath();
  const wl = hz + 26 * sc;
  ctx.moveTo(-10, hz + 16 * sc);
  for (let xx = -10; xx <= w + 10; xx += 20) ctx.lineTo(xx, hz + 16 * sc + Math.sin(xx * 0.05) * 2);
  ctx.lineTo(w + 10, wl);
  ctx.lineTo(-10, wl);
  ctx.closePath();
  p.fill(nb);
  // reeds at the water's edge
  const reed = toward(tok("reed-dry"), 1);
  for (let xx = 0; xx < w; xx += frange(r, 3, 9)) {
    if (Math.sin(xx * 0.013) < -0.2) continue;
    const rh = frange(r, 8, 22) * sc;
    const lean = Math.sin(o.t * 1.1 + xx) * 1.4;
    p.line(xx, wl, xx + lean + frange(r, -2, 2), wl - rh, reed, 1);
  }
  // the river: still water darkening toward the viewer, broken reflections of the bank
  if (o.river !== false) {
    const bands = 10;
    for (let i = 0; i < bands; i++) {
      const y0 = wl + ((h - wl) * i) / bands;
      p.rect(0, y0, w, (h - wl) / bands + 1, toward(mix(mixT("canal", "dawn", 0.35), mixT("canal", "bitumen", 0.35), i / (bands - 1)), 1));
    }
    // the bank's reflection: a dark, wavering band just under the waterline
    p.withAlpha(0.35, () => p.rect(0, wl, w, 14 * sc, toward(mixT("mudbrick-deep", "canal", 0.5))));
    const rr = rngFor(`skyline-water:${o.key}`);
    for (let i = 0; i < 70; i++) {
      const yy = wl + 4 + Math.pow(rr(), 1.6) * (h - wl - 8);
      const k = (yy - wl) / (h - wl);
      const len = frange(rr, 10, 60) * (0.5 + k);
      const xx = (rr() * (w + 120) + o.t * (4 + k * 8)) % (w + 120) - 60;
      p.line(xx, yy, xx + len, yy, alpha(toward(tok("canal-light")), 0.18 + 0.25 * (1 - k)), 1 + k);
    }
    // the warm light on the water under the dawn
    if (s < 0.5) for (let i = 0; i < 9; i++) {
      const yy = wl + 8 + i * 9 * sc;
      p.line(w * 0.78 - (30 - i * 2) * sc, yy, w * 0.78 + (30 - i * 2) * sc, yy, alpha(tok("lamp"), 0.22 - i * 0.02), 2);
    }
    // a boat with a reed cabin, poled toward the city
    if (s < 0.5) {
      p.ctx.save();
      const bs = 1.6 * sc;
      const bx = w * 0.24 + Math.sin(o.t * 0.05) * 6, by = wl + (h - wl) * 0.42;
      p.ctx.translate(bx, by);
      p.ctx.scale(bs, bs);
      boat(p, 0, 0, 1, o.t, { crew: o.crew ?? [], pole: true, key: "title" });
      p.ctx.restore();
    }
  }
  // rain
  if (o.rain) {
    const n = Math.floor((w * h) / 1400);
    const rr = rngFor("skyrain");
    for (let i = 0; i < n; i++) {
      const sx = rr() * (w + 40), sy = rr() * (h + 40), sp = 220 + rr() * 60;
      const xx = ((sx - o.t * sp * 0.3) % (w + 40) + w + 40) % (w + 40) - 20;
      const yy = ((sy + o.t * sp) % (h + 40)) - 20;
      p.line(xx, yy, xx - 3, yy + 9, alpha(tok("canal-light"), 0.4), 1);
    }
  }
  // a final haze over everything far (atmosphere)
  if (s < 0.5) p.withAlpha(0.12, () => p.rect(0, 0, w, hz + 20, tok("sky-haze")));
  void outlineOf;
}

/** Draw a skyline into a canvas element sized to its CSS box. */
export function skylineCanvas(c: HTMLCanvasElement, o: SkylineOpts) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = c.clientWidth || 800, h = c.clientHeight || 400;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  const ctx = c.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paintSkyline(new Pen(ctx, dpr), w, h, o);
}
