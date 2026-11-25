// Small pictures used across panels, drawn in code from palette tokens (docs/client/README.md §1
// "no bitmap art", §2.2): the carrying pack (and a donkey's panniers) filled to the load, a
// knotted-cord marker for the map, a lamp, a door. Each is inline SVG; meaning is always also in
// text beside it (§10 colour independence).

import { alpha, mix, outlineOf, tok, type TokenName } from "../palette.ts";

const c = (t: TokenName) => tok(t).css();
const o = (t: TokenName) => outlineOf(tok(t)).css();

/** A carrying pack (a bundle on a tumpline) filled to `frac` of capacity; over 1 bulges and gains a madder strap. */
export function packSvg(frac: number, panniers = false): string {
  const f = Math.max(0, Math.min(1.2, frac));
  const fillH = 26 * Math.min(1, f);
  const over = f > 1;
  const pack = `<path d="M8 10q12 -6 24 0l3 30q-15 6 -30 0z" fill="${c("wool-cream")}" stroke="${o("wool-brown")}" stroke-width="1.5" stroke-linejoin="round"/>
  <clipPath id="packclip"><path d="M8 10q12 -6 24 0l3 30q-15 6 -30 0z"/></clipPath>
  <rect x="0" y="${40 - fillH}" width="40" height="${fillH + 4}" fill="${c("wool-brown")}" clip-path="url(#packclip)"/>
  <path d="M8 10q12 -6 24 0l3 30q-15 6 -30 0z" fill="none" stroke="${o("wool-brown")}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M12 8q8 -10 16 0" fill="none" stroke="${over ? c("madder") : c("palm-trunk")}" stroke-width="2.2" stroke-linecap="round"/>
  ${[18, 26, 34].map((y) => `<path d="M6 ${y}h28" stroke="${alpha(tok("bitumen"), 0.18).css()}" stroke-width="1"/>`).join("")}`;
  const pan = panniers ? `<g transform="translate(40 8)"><path d="M2 8h14l-2 22h-10z" fill="${c("reed-dry")}" stroke="${o("reed-dry")}" stroke-width="1.5"/><path d="M20 8h14l-2 22h-10z" fill="${c("reed-dry")}" stroke="${o("reed-dry")}" stroke-width="1.5"/><path d="M4 8q14 -10 28 0" fill="none" stroke="${c("palm-trunk")}" stroke-width="1.6"/></g>` : "";
  return `<svg viewBox="0 0 ${panniers ? 80 : 40} 44" aria-hidden="true">${pack}${pan}</svg>`;
}

/** A knotted cord: the commission marker on the plan (§5.8). */
export function cordSvg(x: number, y: number, s = 1): string {
  const col = c("madder"), knot = mix(tok("madder"), tok("bitumen"), 0.35).css();
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0q-6 -10 0 -18q6 -6 10 -2" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/><circle cx="0" cy="-18" r="3.6" fill="${knot}" stroke="${o("madder")}" stroke-width="1"/><circle cx="-2" cy="-8" r="2.6" fill="${knot}"/><path d="M0 0l-3 6M0 0l3 6" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/></g>`;
}

/** The player's marker on the plan: a small standing figure in the plaque style. */
export function playerMarkSvg(x: number, y: number): string {
  return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="1" rx="7" ry="2.4" fill="${alpha(tok("bitumen"), 0.3).css()}"/><path d="M-5 0l2 -14h6l2 14z" fill="${c("wool-cream")}" stroke="${o("wool-brown")}" stroke-width="1.3"/><path d="M-4 -6h8" stroke="${c("madder")}" stroke-width="1.6"/><circle cx="0" cy="-17.5" r="3.6" fill="${c("terracotta")}" stroke="${o("terracotta")}" stroke-width="1.3"/><path d="M-3.6 -19q3.6 -4 7.2 0" fill="${c("wool-cream")}" stroke="${o("wool-brown")}" stroke-width="1"/></g>`;
}

/** An oil lamp set down (the death scene) — lit, with a warm glow. */
export function lampSvg(x: number, y: number): string {
  return `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="-10" rx="22" ry="16" fill="${alpha(tok("lamp"), 0.18).css()}"/><path d="M-12 0q12 -10 22 -4l6 -2q-2 6 -6 6z" fill="${c("terracotta")}" stroke="${o("terracotta")}" stroke-width="1.4"/><path d="M15 -6q2 -8 -1 -12q4 4 3 12z" fill="${c("lamp")}"/></g>`;
}

export const sealBossSvg = () => `<svg viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5" fill="${c("madder")}" stroke="${mix(tok("madder"), tok("bitumen"), 0.5).css()}" stroke-width="1.4"/></svg>`;
