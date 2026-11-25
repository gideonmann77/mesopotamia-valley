// The ziggurat (docs/client/README.md §2.11): a massive stepped block, three stages of H = 32,
// cased in dark baked brick set in bitumen (inferred), with a central stair; the summit shrine a
// small, plain, low block, slightly hazed, with no detail (its form is unknown). Never more than
// three stages, never blue, never a columned temple.

import { alpha, mix, mixT, outlineOf, tok } from "../palette.ts";
import { T, type Rect } from "./env.ts";
import type { Pen } from "./pen.ts";
import { rngFor, frange } from "../rng.ts";

export const ZIG_STAGE_H = 32;

export interface ZigStage { x0: number; x1: number; yTop: number; yFace: number; yBase: number }

/** Stages in world px: top surface from yTop to yFace, south face from yFace to yBase. */
export function zigStages(z: Rect): ZigStage[] {
  const X0 = z.x0 * T, X1 = (z.x1 + 1) * T, Y0 = z.y0 * T, Y1 = (z.y1 + 1) * T;
  const inset = [[0, 0, 0], [44, 30, 46], [104, 54, 92]];
  return inset.map(([ix, iyN, sy], k) => ({
    x0: X0 + ix, x1: X1 - ix,
    yTop: Y0 + iyN - (k + 1) * ZIG_STAGE_H,
    yFace: Y1 - sy - (k + 1) * ZIG_STAGE_H,
    yBase: Y1 - sy - k * ZIG_STAGE_H,
  }));
}

export function drawZiggurat(p: Pen, z: Rect, districtId: string) {
  const r = rngFor(`${districtId}:ziggurat`);
  const st = zigStages(z);
  // the lowest stage in dark baked brick set in bitumen; the upper courses redder (plum-red)
  const faceOf = (k: number) => [mixT("baked-brick-plum", "bitumen", 0.55), mixT("baked-brick-plum", "bitumen", 0.3), mixT("baked-brick-plum", "baked-brick", 0.2)][k];
  const topOf = (k: number) => mix(faceOf(k), tok("baked-brick-plum"), 0.45);
  const joint = alpha(tok("bitumen"), 0.55);
  const cx = (st[0].x0 + st[0].x1) / 2;
  // the terrace's dark base: the stage stands on it, its shadow pooled at the foot
  p.begin().poly([st[0].x0 - 6, st[0].yBase - 2, st[0].x1 + 6, st[0].yBase - 2, st[0].x1 + 8, st[0].yBase + 6, st[0].x0 - 4, st[0].yBase + 6]).fill(alpha(tok("bitumen"), 0.35));
  st.forEach((s, k) => {
    const tc = topOf(k), face = faceOf(k);
    p.begin().poly([s.x0, s.yTop, s.x1, s.yTop, s.x1, s.yFace, s.x0, s.yFace]).fill(tc);
    for (let y = s.yTop + 6; y < s.yFace; y += 6) p.line(s.x0 + 2, y, s.x1 - 2, y, alpha(outlineOf(tc), 0.3), p.hair);
    for (let i = 0; i < 6; i++) p.begin().ellipse(frange(r, s.x0 + 10, s.x1 - 10), frange(r, s.yTop + 6, s.yFace - 4), frange(r, 6, 18), frange(r, 2, 5)).fill(alpha(tok("mudbrick-shade"), 0.2));
    // the next stage's shadow falls on this one's terrace
    if (k < 2) { const n = st[k + 1]; p.begin().poly([n.x0, n.yBase, n.x1, n.yBase, n.x1 + 6, n.yBase + 7, n.x0 + 4, n.yBase + 7]).fill(alpha(tok("bitumen"), 0.3)); }
    p.begin().poly([s.x0, s.yTop, s.x1, s.yTop, s.x1, s.yFace, s.x0, s.yFace]).outline(tc);
    // south face: courses, and deep buttresses each lit on the west, shaded on the east
    p.begin().poly([s.x0, s.yFace, s.x1, s.yFace, s.x1, s.yBase, s.x0, s.yBase]).fill(face);
    p.ctx.save();
    p.begin().poly([s.x0, s.yFace, s.x1, s.yFace, s.x1, s.yBase, s.x0, s.yBase]);
    p.ctx.clip();
    for (let y = s.yFace + 3; y < s.yBase; y += 3) p.line(s.x0, y, s.x1, y, joint, p.hair);
    for (let row = 0; row < 11; row++) {
      const y = s.yFace + row * 3;
      for (let x = s.x0 - (row % 2) * 4; x < s.x1; x += 8) p.line(x, y, x, y + 3, alpha(joint, 0.5), p.hair);
    }
    for (let x = s.x0 + 10; x < s.x1 - 8; x += 22) {
      p.rect(x, s.yFace, 10, s.yBase - s.yFace, alpha(mix(face, tok("baked-brick"), 0.35), 0.6));
      p.line(x + 0.5, s.yFace, x + 0.5, s.yBase, alpha(tok("baked-brick-pale"), 0.35), 0.8);
      p.rect(x + 10, s.yFace, 3, s.yBase - s.yFace, alpha(tok("bitumen"), 0.45));
    }
    // weep-holes in rows, and pale salt bloom at the foot
    for (let x = s.x0 + 16; x < s.x1 - 6; x += 22) p.rect(x, s.yFace + (s.yBase - s.yFace) * 0.55, 2, 1.6, alpha(tok("bitumen"), 0.85));
    p.withAlpha(0.18, () => p.rect(s.x0, s.yBase - 5, s.x1 - s.x0, 5, tok("dust")));
    p.ctx.restore();
    // the lit lip of each stage
    p.line(s.x0, s.yFace, s.x1, s.yFace, alpha(tok("baked-brick-pale"), 0.55), 1.4);
    p.begin().poly([s.x0, s.yFace, s.x1, s.yFace, s.x1, s.yBase, s.x0, s.yBase]).outline(face);
  });
  // three stairs (Ur-Nammu's ziggurat): the central flight from the ground to the top stage, and
  // two side flights rising along the face of the lowest stage to meet it at a gatehouse
  const s0 = st[0], s1 = st[1], s2 = st[2];
  const sw = 26;
  const stairC = mixT("baked-brick", "baked-brick-pale", 0.25);
  const wing = mixT("baked-brick-plum", "bitumen", 0.5);
  for (const side of [-1, 1]) {
    // in plan the flight runs along the face and stands 12 px out from it; seen from the south its
    // treads are a rising band and its outer side wall a dark wedge down to the ground
    const xo = cx + side * (s0.x1 - s0.x0) * 0.4, xi = cx + side * (sw / 2 + 5);
    const d = 14, H = s0.yBase - s0.yFace;
    p.begin().poly([xo, s0.yBase + d, xi, s0.yBase + d - H, xi, s0.yBase + d, xo, s0.yBase + d]).fill(wing);
    p.begin().poly([xo + side * 4, s0.yBase + d + 1, xi, s0.yBase + d + 1, xi - side * 6, s0.yBase + d + 6, xo + side * 10, s0.yBase + d + 6]).fill(alpha(tok("bitumen"), 0.3));
    const tread = [xo, s0.yBase, xi, s0.yFace, xi, s0.yFace + d, xo, s0.yBase + d];
    p.begin().poly(tread).fill(stairC);
    const n = 14;
    for (let k = 1; k < n; k++) {
      const f = k / n, ax = xo + (xi - xo) * f, ay = s0.yBase - H * f;
      p.line(ax, ay, ax, ay + d, alpha(outlineOf(stairC), 0.6), p.hair);
    }
    p.line(xo, s0.yBase + d, xi, s0.yFace + d, alpha(tok("baked-brick-pale"), 0.6), 1);
    p.begin().poly(tread).outline(stairC);
    // bricks of the side wall
    for (let k = 1; k < 4; k++) { const yy = s0.yBase + d - (H * k) / 4 * 0.9; p.line(xi, Math.max(yy, s0.yFace + d), xi - side * (xi - xo) * (1 - k / 4), s0.yBase + d - 1, alpha(tok("bitumen"), 0.2), p.hair); }
  }
  p.begin().poly([cx - sw / 2 - 5, s0.yBase + 2, cx + sw / 2 + 5, s0.yBase + 2, cx + sw / 2 + 3, s2.yFace, cx - sw / 2 - 3, s2.yFace]).fill(wing);
  p.begin().poly([cx - sw / 2, s0.yBase, cx + sw / 2, s0.yBase, cx + sw / 2 - 2, s2.yFace, cx - sw / 2 + 2, s2.yFace]).fill(stairC);
  for (let y = s2.yFace + 2; y < s0.yBase; y += 3) p.line(cx - sw / 2 + 1, y, cx + sw / 2 - 1, y, alpha(outlineOf(stairC), 0.75), p.hair);
  p.line(cx - sw / 2 + 1, s0.yBase, cx - sw / 2 + 3, s2.yFace, alpha(tok("baked-brick-pale"), 0.45), 0.8);
  p.begin().poly([cx - sw / 2 - 5, s0.yBase + 2, cx + sw / 2 + 5, s0.yBase + 2, cx + sw / 2 + 3, s2.yFace, cx - sw / 2 - 3, s2.yFace]).outline(wing);
  // the gatehouse where the three flights meet, at the top of the first stage
  const gy = s0.yFace, gw = sw + 14;
  p.begin().poly([cx - gw / 2, gy - 12, cx + gw / 2, gy - 12, cx + gw / 2, gy + 4, cx - gw / 2, gy + 4]).fillOutline(faceOf(1));
  p.begin().poly([cx - gw / 2, gy - 18, cx + gw / 2, gy - 18, cx + gw / 2, gy - 12, cx - gw / 2, gy - 12]).fillOutline(topOf(1));
  p.begin(); p.ctx.moveTo(cx - 5, gy + 4); p.ctx.lineTo(cx - 5, gy - 4); p.ctx.arc(cx, gy - 4, 5, Math.PI, 0); p.ctx.lineTo(cx + 5, gy + 4); p.ctx.closePath(); p.fill(tok("bitumen"));
  void s1;
  // the summit shrine: small, plain, low, hazed
  const sh = { x0: cx - 26, x1: cx + 26, y0: s2.yTop + 8, y1: s2.yFace - 4 };
  const shTop = mixT("mudbrick", "baked-brick-plum", 0.4);
  p.begin().poly([sh.x0, sh.y0 - 14, sh.x1, sh.y0 - 14, sh.x1, sh.y1 - 14, sh.x0, sh.y1 - 14]).fill(shTop);
  p.begin().poly([sh.x0, sh.y1 - 14, sh.x1, sh.y1 - 14, sh.x1, sh.y1, sh.x0, sh.y1]).fill(mix(shTop, tok("bitumen"), 0.3));
  p.begin().poly([sh.x0, sh.y0 - 14, sh.x1, sh.y0 - 14, sh.x1, sh.y1, sh.x0, sh.y1]).outline(shTop);
  p.withAlpha(0.4, () => p.begin().ellipse(cx, (sh.y0 + sh.y1) / 2 - 10, 44, 18).fill(tok("sky-haze")));
}

/** Low sun raking along the stage faces from the west (evening, afternoon) or east (dawn, morning). */
export function zigLight(p: Pen, z: Rect, watch: string) {
  const west = watch === "evening" || watch === "afternoon";
  // lamps at evening and night: the shrine lamp on the top stage, seen across the precinct, and a
  // pair of lamps at the foot of the great stair
  if (watch === "evening" || watch === "night") {
    const st0 = zigStages(z);
    const top = st0.at(-1), foot = st0[0];
    const fx = (foot.x0 + foot.x1) / 2;
    for (const [lx, ly, lr] of [[fx - 44, foot.yBase + 2, 46], [fx + 44, foot.yBase + 2, 46]] as const) {
      const gl = p.ctx.createRadialGradient(lx, ly, 1, lx, ly, lr);
      gl.addColorStop(0, alpha(mixT("lamp", "wool-cream", 0.3), 0.9).css());
      gl.addColorStop(0.3, alpha(tok("lamp"), 0.45).css());
      gl.addColorStop(1, alpha(tok("lamp"), 0).css());
      p.ctx.save(); p.ctx.globalCompositeOperation = "screen"; p.ctx.fillStyle = gl; p.ctx.fillRect(lx - lr, ly - lr, 2 * lr, 2 * lr); p.ctx.restore();
      p.begin().ellipse(lx, ly - 2, 1.6, 3).fill(tok("lamp"));
    }
    if (top) {
      const cx = (top.x0 + top.x1) / 2, cy = top.yTop + 6, r = watch === "night" ? 90 : 70;
      const gl = p.ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      gl.addColorStop(0, alpha(mixT("lamp", "wool-cream", 0.2), 0.85).css());
      gl.addColorStop(0.35, alpha(mixT("lamp", "madder", 0.15), 0.35).css());
      gl.addColorStop(1, alpha(mixT("lamp", "madder", 0.15), 0).css());
      p.ctx.save();
      p.ctx.globalCompositeOperation = "screen";
      p.ctx.fillStyle = gl;
      p.ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      p.ctx.restore();
    }
  }
  if (!west && watch !== "dawn" && watch !== "morning") return;
  const k = watch === "evening" || watch === "dawn" ? 0.75 : 0.2;
  const warm = watch === "evening" ? mixT("lamp", "madder", 0.25) : mixT("lamp", "wool-cream", 0.4);
  for (const s of zigStages(z)) {
    const a = west ? s.x0 : s.x1, b = west ? s.x0 + (s.x1 - s.x0) * 0.6 : s.x1 - (s.x1 - s.x0) * 0.6;
    const gr = p.ctx.createLinearGradient(a, 0, b, 0);
    gr.addColorStop(0, alpha(warm, k).css());
    gr.addColorStop(1, alpha(warm, 0).css());
    p.ctx.save();
    p.ctx.globalCompositeOperation = "screen";
    p.ctx.fillStyle = gr;
    p.ctx.fillRect(s.x0, s.yTop, s.x1 - s.x0, s.yBase - s.yTop);
    p.ctx.restore();
    // the lit edge of the stage's sunward corner
    p.line(a, s.yFace, a, s.yBase, alpha(warm, Math.min(1, k + 0.3)), 2.2);
    // and the stage's top edge, catching the low sun
    if (k > 0.5) p.line(s.x0, s.yTop + 1, s.x1, s.yTop + 1, alpha(warm, 0.8), 1.8);
  }
}
