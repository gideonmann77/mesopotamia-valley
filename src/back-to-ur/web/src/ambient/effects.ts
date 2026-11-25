// Ambient motion and weather (docs/client/README.md §2.7, §2.9, §2.10): water ripples, smoke,
// birds, washing, boats, rain, cloud shadows, wind, dust and mist. Every function is a pure
// function of the animation clock `t` and seeded ids, so a frozen clock (shot mode, reduced
// motion) gives one fixed pose and identical views draw identical pixels (C9).

import { alpha, mix, mixT, outlineOf, tok } from "../palette.ts";
import { fnv1a, frange, mulberry32, rngFor } from "../rng.ts";
import { T } from "../map/camera.ts";
import type { Pen } from "../tiles/pen.ts";
import { drawFigure } from "../figures/people.ts";
import type { FigureSpec } from "../figures/spec.ts";

export interface View2D { x0: number; y0: number; x1: number; y1: number }

/** Two-tone ripple strokes drifting across a water tile. */
export function ripples(p: Pen, tx: number, ty: number, t: number, wind: boolean, rain: boolean) {
  const r = mulberry32(fnv1a(`rip:${tx}:${ty}`));
  const n = 2;
  const amp = wind ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const ph = r() * 10, sp = frange(r, 1.2, 2.4) * amp;
    const ox = ((ph * 7 + t * sp) % 40) - 4;
    const oy = frange(r, 4, 28);
    const len = frange(r, 4, 8);
    const x = tx * T + ox, y = ty * T + oy;
    if (ox < 0 || ox > 30) continue;
    p.line(x, y, x + len, y, alpha(tok("canal-light"), 0.55), 0.9);
    p.line(x + 1, y + 1.2, x + len - 1, y + 1.2, alpha(mixT("canal", "bitumen", 0.25), 0.5), 0.8);
  }
  if (rain) {
    for (let i = 0; i < 2; i++) {
      const ph = r() * 3;
      const age = (t + ph) % 1.2;
      const cx = tx * T + frange(r, 4, 28), cy = ty * T + frange(r, 4, 28);
      p.begin().ellipse(cx, cy, 1 + age * 4, (1 + age * 4) * 0.45).stroke(alpha(tok("canal-light"), 0.6 * (1 - age / 1.2)), 0.6);
    }
  }
}

/** Rain rings on a puddle position. */
export function puddleRings(p: Pen, x: number, y: number, t: number, seed: number) {
  const age = (t + (seed % 100) / 37) % 1;
  p.begin().ellipse(x, y, 0.5 + age * 3.5, (0.5 + age * 3.5) * 0.45).stroke(alpha(tok("canal-light"), 0.55 * (1 - age)), 0.5);
}

/** Smoke: 4-8 soft overlapping puffs rising and drifting with the wind. */
export function smoke(p: Pen, x: number, y: number, t: number, key: string, opts: { wind: boolean; low: boolean; strength: number; puffs?: number }) {
  const r = rngFor(`smoke:${key}`);
  const n = opts.puffs ?? 6;
  const life = 5;
  const ph = r() * life;
  const drift = opts.wind ? 6 : 2.2;
  const rise = opts.low ? 3 : 7;
  for (let i = 0; i < n; i++) {
    const age = (t + ph + (i * life) / n) % life;
    const f = age / life;
    const px = x + drift * age + Math.sin(age * 1.7 + i) * 1.6;
    const py = y - rise * age - (opts.low ? 0 : f * f * 6);
    const rad = 2.5 + f * 7;
    const a = (1 - f) * 0.55 * opts.strength * Math.min(1, age * 2);
    p.begin().circle(px, py, rad).fill(alpha(mixT("whitewash-smoked", "dust", 0.3), a));
  }
}

/** Oven, door or lamp glow drawn additively. */
export function glow(p: Pen, x: number, y: number, radius: number, strength: number) {
  const g = p.ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, alpha(tok("lamp"), strength).css());
  g.addColorStop(0.45, alpha(tok("lamp"), strength * 0.35).css());
  g.addColorStop(1, alpha(tok("lamp"), 0).css());
  p.ctx.fillStyle = g;
  p.ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** A bird as three strokes with a wingbeat; `flap` in [0, 1). */
export function bird(p: Pen, x: number, y: number, size: number, flap: number, colour = tok("whitewash-smoked")) {
  const w = Math.sin(flap * Math.PI * 2) * size * 0.6;
  p.ctx.beginPath();
  p.ctx.moveTo(x - size, y - w);
  p.ctx.quadraticCurveTo(x - size * 0.4, y - size * 0.3, x, y);
  p.ctx.quadraticCurveTo(x + size * 0.4, y - size * 0.3, x + size, y - w);
  p.stroke(outlineOf(colour), 1.6);
  p.ctx.beginPath();
  p.ctx.moveTo(x - size, y - w);
  p.ctx.quadraticCurveTo(x - size * 0.4, y - size * 0.3, x, y);
  p.ctx.quadraticCurveTo(x + size * 0.4, y - size * 0.3, x + size, y - w);
  p.stroke(colour, 0.9);
}

/** A dove sitting on a roof, pecking; now and then it takes a short flight. */
export function dove(p: Pen, x: number, y: number, t: number, key: string) {
  const r = rngFor(`dove:${key}`);
  const ph = r() * 20;
  const cycle = (t + ph) % 14;
  const c = mixT("silver", "whitewash", 0.3);
  if (cycle > 11) {
    const f = (cycle - 11) / 3;
    const fx = x + Math.sin(f * Math.PI) * 26, fy = y - 10 - Math.sin(f * Math.PI) * 18;
    bird(p, fx, fy, 3.2, (t * 4) % 1, c);
    return;
  }
  const peck = Math.sin((t + ph) * 2) > 0.6 ? 1.2 : 0;
  p.begin().ellipse(x, y - 2, 2.8, 1.8).fillOutline(c);
  p.begin().circle(x + 2.4, y - 3.6 + peck, 1.1).fillOutline(c);
  p.line(x - 2.4, y - 2, x - 4, y - 1, outlineOf(c), 0.8);
}

/** An egret standing in the shallows; it lifts off at intervals. */
export function egret(p: Pen, x: number, y: number, t: number, key: string) {
  const r = rngFor(`egret:${key}`);
  const ph = r() * 30;
  const cycle = (t + ph) % 24;
  const c = tok("whitewash");
  if (cycle > 20) {
    const f = (cycle - 20) / 4;
    bird(p, x + f * 60, y - 14 - f * 40, 5, (t * 2.5) % 1, c);
    return;
  }
  p.line(x, y, x, y - 6, tok("bitumen"), 0.6);
  p.line(x + 1.2, y, x + 1, y - 6, tok("bitumen"), 0.6);
  p.begin().ellipse(x + 0.5, y - 8.5, 3.6, 2.2, -0.2).fillOutline(c);
  const look = Math.sin((t + ph) * 0.8) > 0 ? 1 : -1;
  p.ctx.beginPath();
  p.ctx.moveTo(x + 2.6, y - 9.4);
  p.ctx.quadraticCurveTo(x + 4, y - 13, x + 3 + look, y - 15);
  p.stroke(outlineOf(c), 1.8);
  p.ctx.beginPath();
  p.ctx.moveTo(x + 2.6, y - 9.4);
  p.ctx.quadraticCurveTo(x + 4, y - 13, x + 3 + look, y - 15);
  p.stroke(c, 1);
  p.line(x + 3 + look, y - 15, x + 3 + look * 4, y - 14.4, tok("ochre"), 0.7);
}

/** A kite circling high over the fields. */
export function kite(p: Pen, cx: number, cy: number, t: number) {
  const a = t * 0.35;
  bird(p, cx + Math.cos(a) * 60, cy + Math.sin(a) * 26 - 40, 6, (t * 0.6) % 1, mixT("wool-brown", "haematite", 0.3));
}

/** Washing on a line across a court: cloths that flap in the wind. */
export function washing(p: Pen, x0: number, y0: number, len: number, t: number, wind: boolean, key: string) {
  const r = rngFor(`wash:${key}`);
  const post = tok("palm-trunk");
  p.line(x0, y0, x0, y0 - 18, post, 1.4);
  p.line(x0 + len, y0, x0 + len, y0 - 18, post, 1.4);
  p.ctx.beginPath();
  p.ctx.moveTo(x0, y0 - 17);
  p.ctx.quadraticCurveTo(x0 + len / 2, y0 - 14, x0 + len, y0 - 17);
  p.stroke(tok("reed-dry"), 0.6);
  const n = 3 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const cx = x0 + 6 + (i * (len - 12)) / Math.max(1, n - 1) - 3;
    const sag = Math.sin(((cx - x0) / len) * Math.PI) * 3;
    const c = [tok("wool-cream"), tok("wool-brown"), tok("madder"), tok("reed-dry"), tok("ochre")][Math.floor(r() * 5)];
    const w = frange(r, 5, 8), h = frange(r, 6, 10);
    const flap = Math.sin(t * (wind ? 5 : 2) + i * 1.3) * (wind ? 2.6 : 1);
    const top = y0 - 16.5 + sag;
    p.begin().poly([cx, top, cx + w, top, cx + w + flap, top + h, cx + flap * 0.6, top + h - 0.6]).fillOutline(c);
  }
}

/** A boat with a dark bitumen hull, up-curved ends and an arched reed cabin (§2.9). */
export function boat(p: Pen, x: number, y: number, dir: 1 | -1, t: number, opts: { crew: FigureSpec[]; pole: boolean; key: string; player?: boolean; bob?: boolean }) {
  const ctx = p.ctx;
  const bob = opts.bob === false ? 0 : Math.sin(t * 1.3 + (fnv1a(opts.key) % 10)) * 0.6;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(dir, 1);
  const hull = tok("bitumen");
  // wake and reflection
  p.begin().ellipse(0, 3, 30, 4).fill(alpha(mixT("canal", "bitumen", 0.4), 0.5));
  p.line(-30, 3, -38, 2, alpha(tok("canal-light"), 0.6), 0.8);
  // hull: long, low, both ends curving up
  p.begin();
  ctx.moveTo(-28, -9);
  ctx.quadraticCurveTo(-26, 0, -14, 1.5);
  ctx.lineTo(14, 1.5);
  ctx.quadraticCurveTo(26, 0, 30, -10);
  ctx.quadraticCurveTo(24, -4, 14, -3);
  ctx.lineTo(-14, -3);
  ctx.quadraticCurveTo(-23, -3.5, -28, -9);
  ctx.closePath();
  p.fill(hull);
  p.stroke(mixT("bitumen", "canal-light", 0.25), p.lw);
  p.line(-20, -2, 20, -2, alpha(tok("canal-light"), 0.35), p.hair);
  // reed cabin with an arched roof
  const reed = tok("reed-dry");
  p.begin();
  ctx.moveTo(-9, -3);
  ctx.lineTo(-9, -9);
  ctx.quadraticCurveTo(-2, -16, 5, -9);
  ctx.lineTo(5, -3);
  ctx.closePath();
  p.fillOutline(reed);
  for (let k = -7; k <= 3; k += 2.5) p.line(k, -3.5, k, -9 - (k > -6 && k < 2 ? 3 : 1), outlineOf(reed), 0.5);
  // bales in the bow
  p.begin().poly([9, -3, 16, -3, 16, -7, 9, -7]).fillOutline(mixT("reed-dry", "wool-brown", 0.3));
  ctx.restore();
  // crew: only named people (client §2.8), passed by the caller
  for (let i = 0; i < opts.crew.length; i++) {
    const s = opts.crew[i];
    const cx = x + dir * (i === 0 ? -20 : 10 + i * 4);
    const work = opts.pole ? Math.sin(t * 1.6 + i) : 0;
    drawFigure(p, { ...s, carry: "none" }, cx, y - 2 + bob, { dir, back: false, walk: null, gesture: 0, shift: work, contrast: 1 });
    if (opts.pole && i === 0) p.line(cx + dir * (2 + work * 2), y - 34, cx - dir * (8 - work * 3), y + 8, tok("poplar"), 1.2);
  }
}

/** Rain: diagonal 1 px streaks in canal-light at 40 %, screen space, wrapping. */
export function rain(p: Pen, v: View2D, t: number, heavy: boolean, reducedStatic: boolean) {
  const n = Math.floor(((v.x1 - v.x0) * (v.y1 - v.y0)) / (heavy ? 900 : 1800));
  const c = alpha(tok("canal-light"), 0.4);
  const r = mulberry32(1740);
  const W = v.x1 - v.x0 + 40, H = v.y1 - v.y0 + 40;
  for (let i = 0; i < n; i++) {
    const sx = r() * W, sy = r() * H, sp = 260 + r() * 80;
    const tt = reducedStatic ? 0 : t;
    const x = v.x0 - 20 + ((sx - tt * sp * 0.35) % W + W) % W;
    const y = v.y0 - 20 + ((sy + tt * sp) % H + H) % H;
    p.line(x, y, x - 3.5, y + 10, c, 1 / Math.max(1, p.scale) + 0.4);
  }
}

/** Cloud shadows: soft patches drifting over the ground. */
export function cloudShadows(p: Pen, v: View2D, t: number, mapW: number, mapH: number) {
  const r = mulberry32(77);
  for (let i = 0; i < 6; i++) {
    const w = frange(r, 120, 260), h = w * 0.5;
    const x = ((r() * (mapW + 600) + t * 6) % (mapW + 600)) - 300;
    const y = r() * mapH;
    if (x + w < v.x0 || x - w > v.x1 || y + h < v.y0 || y - h > v.y1) continue;
    const g = p.ctx.createRadialGradient(x, y, 0, x, y, w);
    g.addColorStop(0, alpha(tok("bitumen"), 0.12).css());
    g.addColorStop(1, alpha(tok("bitumen"), 0).css());
    p.ctx.fillStyle = g;
    p.ctx.save();
    p.ctx.translate(x, y);
    p.ctx.scale(1, 0.5);
    p.ctx.translate(-x, -y);
    p.ctx.fillRect(x - w, y - w, w * 2, w * 2);
    p.ctx.restore();
  }
}

/** Dust: a haze screen at 25 % with drifting particles. */
export function dustHaze(p: Pen, v: View2D, t: number, reducedStatic: boolean) {
  p.withAlpha(0.25, () => p.rect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0, tok("dust")));
  const r = mulberry32(99);
  const W = v.x1 - v.x0, H = v.y1 - v.y0;
  const tt = reducedStatic ? 0 : t;
  for (let i = 0; i < 90; i++) {
    const x = v.x0 + ((r() * W + tt * (30 + r() * 30)) % W);
    const y = v.y0 + ((r() * H + Math.sin(tt + i) * 6) % H);
    p.begin().circle(x, y, frange(r, 0.6, 1.6)).fill(alpha(mixT("dust", "wool-cream", 0.4), 0.6));
  }
}

/** Mist bands over water and fields at dawn. */
export function mistBand(p: Pen, x: number, y: number, w: number, t: number, seed: number) {
  const drift = Math.sin(t * 0.1 + seed) * 10;
  const g = p.ctx.createRadialGradient(x + drift, y, 0, x + drift, y, w);
  g.addColorStop(0, alpha(tok("sky-haze"), 0.38).css());
  g.addColorStop(1, alpha(tok("sky-haze"), 0).css());
  p.ctx.save();
  p.ctx.translate(x + drift, y);
  p.ctx.scale(1, 0.22);
  p.ctx.translate(-(x + drift), -y);
  p.ctx.fillStyle = g;
  p.ctx.fillRect(x + drift - w, y - w, w * 2, w * 2);
  p.ctx.restore();
}

export const lampSpill = (p: Pen, x: number, y: number) => glow(p, x, y, 22, 0.3);
export const lampGlow = (p: Pen, x: number, y: number) => glow(p, x, y, 3 * T, 0.5);

export { mix };
