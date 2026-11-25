// Clay (docs/client/README.md §5.6): a pillow-shaped tablet with rounded corners and a soft bulge
// (a radial shade from clay-tablet-light to clay-tablet), edges in clay-tablet-shadow, fine
// fingerprint and straw texture at about 5 % contrast and faint ruling lines; damage from the view
// (a broken corner with its rough break face, cracks); an envelope as a thicker, puffier case;
// rolled seal impressions in raised relief (the opposite light of wedges) with a presentation
// scene generated from the seal's index; unlisted words as small wedge groups made in code; and a
// low-detail thumbnail for the ledger. Everything is seeded from the tablet id, so a tablet looks
// the same every time it is drawn. Inline SVG from palette tokens only.

import { alpha, mix, tok, type Colour } from "../palette.ts";
import { rngFor } from "../rng.ts";

const css = (c: Colour) => c.css();
const CLAY = tok("clay-tablet"), LIGHT = tok("clay-tablet-light"), SHADOW = tok("clay-tablet-shadow");
let serial = 0;

export interface ClayOpts {
  id: string;
  w: number;
  h: number;
  envelope: boolean;
  /** "intact" | "damaged" (a broken corner) | "broken" (cracked through) */
  condition: "intact" | "damaged" | "broken";
  /** y positions (px) of ruling lines */
  rules: number[];
  /** horizontal inset of the ruling */
  inset: number;
}

type Corner = "tl" | "tr" | "bl" | "br";

/** The tablet outline as a path: a rounded "pillow" with seeded, slightly irregular edges. */
function outline(o: ClayOpts, corner: Corner | null, r: () => number): string {
  const { w, h } = o;
  const m = o.envelope ? 3 : 4; // margin for the drop edge
  const rad = Math.min(w, h) * (o.envelope ? 0.2 : 0.14);
  const j = () => (r() - 0.5) * 3;
  const x0 = m, y0 = m, x1 = w - m, y1 = h - m - 3;
  const cut = Math.min(w, h) * 0.26;
  const jag = (ax: number, ay: number, bx: number, by: number) => {
    let d = "";
    const n = 6;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      d += `L${(ax + (bx - ax) * t + (r() - 0.5) * 9).toFixed(1)} ${(ay + (by - ay) * t + (r() - 0.5) * 9).toFixed(1)}`;
    }
    return d + `L${bx.toFixed(1)} ${by.toFixed(1)}`;
  };
  // walk clockwise from the top-left
  let d = "";
  if (corner === "tl") d += `M${x0} ${y0 + cut}` + jag(x0, y0 + cut, x0 + cut, y0);
  else d += `M${x0} ${y0 + rad}Q${x0 + j()} ${y0 + j()} ${x0 + rad} ${y0}`;
  d += `Q${(x0 + x1) / 2} ${y0 - 2 + j()} ${corner === "tr" ? x1 - cut : x1 - rad} ${y0}`;
  if (corner === "tr") d += jag(x1 - cut, y0, x1, y0 + cut);
  else d += `Q${x1 + j()} ${y0 + j()} ${x1} ${y0 + rad}`;
  d += `Q${x1 + 2 + j()} ${(y0 + y1) / 2} ${x1} ${corner === "br" ? y1 - cut : y1 - rad}`;
  if (corner === "br") d += jag(x1, y1 - cut, x1 - cut, y1);
  else d += `Q${x1 + j()} ${y1 + j()} ${x1 - rad} ${y1}`;
  d += `Q${(x0 + x1) / 2} ${y1 + 2 + j()} ${corner === "bl" ? x0 + cut : x0 + rad} ${y1}`;
  if (corner === "bl") d += jag(x0 + cut, y1, x0, y1 - cut);
  else d += `Q${x0 + j()} ${y1 + j()} ${x0} ${y1 - rad}`;
  d += `Q${x0 - 2 + j()} ${(y0 + y1) / 2} ${x0} ${corner === "tl" ? y0 + cut : y0 + rad}Z`;
  return d;
}

/** The broken corner of a damaged tablet, seeded from its id. */
export function brokenCorner(id: string): Corner {
  return (["tr", "br", "bl", "tl"] as Corner[])[Math.floor(rngFor(`corner:${id}`)() * 4)];
}

function fingerprint(cx: number, cy: number, s: number, rot: number, col: string): string {
  let d = "";
  for (let i = 1; i <= 7; i++) {
    const rx = i * 2.1 * s, ry = i * 2.8 * s;
    d += `M${(cx - rx).toFixed(1)} ${cy.toFixed(1)}A${rx.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${(cx + rx).toFixed(1)} ${cy.toFixed(1)}`;
  }
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width=".8" transform="rotate(${rot.toFixed(0)} ${cx.toFixed(0)} ${cy.toFixed(0)})"/>`;
}

/** The clay body behind the lines, sized to the tablet's box in px. */
export function claySvg(o: ClayOpts): string {
  const r = rngFor(`clay:${o.id}:${o.envelope ? "env" : "tab"}`);
  const n = ++serial;
  const corner = o.condition === "damaged" ? brokenCorner(o.id) : null;
  const d = outline(o, corner, r);
  const body = o.envelope ? mix(CLAY, tok("mudbrick"), 0.18) : CLAY;
  const light = o.envelope ? mix(LIGHT, tok("mudbrick"), 0.12) : LIGHT;
  const edge = mix(body, SHADOW, 0.45);
  const sh = (a: number) => css(alpha(SHADOW, a));
  const li = (a: number) => css(alpha(LIGHT, a));
  const [sr, sg, sb] = [SHADOW.r / 255, SHADOW.g / 255, SHADOW.b / 255].map((v) => v.toFixed(3));
  let tex = "";
  // fingerprints and straw, at about 5 % contrast
  for (let i = 0; i < 3; i++) tex += fingerprint(o.w * (0.15 + r() * 0.7), o.h * (0.15 + r() * 0.7), 0.9 + r() * 0.5, r() * 180, sh(0.07));
  for (let i = 0; i < Math.round((o.w * o.h) / 9000) + 4; i++) {
    const x = r() * o.w, y = r() * o.h, a = r() * Math.PI, len = 6 + r() * 14;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    tex += `<path d="M${x.toFixed(1)} ${y.toFixed(1)}Q${((x + x2) / 2 + (r() - 0.5) * 4).toFixed(1)} ${((y + y2) / 2 + (r() - 0.5) * 4).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${sh(0.09)}" stroke-width="1.1" fill="none"/>`
      + `<path d="M${(x + 0.8).toFixed(1)} ${(y + 0.9).toFixed(1)}l${(x2 - x).toFixed(1)} ${(y2 - y).toFixed(1)}" stroke="${li(0.3)}" stroke-width=".6" fill="none"/>`;
  }
  // faint ruling lines: an incised hair with its lit lower lip
  const rules = o.rules.map((y) => `<path d="M${o.inset} ${y.toFixed(1)}Q${o.w / 2} ${(y + (r() - 0.5) * 1.6).toFixed(1)} ${o.w - o.inset} ${(y + (r() - 0.5) * 1.6).toFixed(1)}" stroke="${sh(0.28)}" stroke-width="1" fill="none"/><path d="M${o.inset} ${(y + 1).toFixed(1)}H${o.w - o.inset}" stroke="${li(0.45)}" stroke-width=".8" fill="none"/>`).join("");
  // damage: the break face along a broken corner, a crack through a broken tablet
  let damage = "";
  if (corner) {
    const cx = corner.includes("l") ? 4 : o.w - 4, cy = corner.includes("t") ? 4 : o.h - 7;
    const cut = Math.min(o.w, o.h) * 0.26;
    damage += `<path d="M${cx} ${cy + (corner.includes("t") ? cut : -cut)}L${cx + (corner.includes("l") ? cut : -cut)} ${cy}L${cx + (corner.includes("l") ? cut * 0.62 : -cut * 0.62)} ${cy + (corner.includes("t") ? cut * 0.62 : -cut * 0.62)}Z" fill="${css(alpha(mix(SHADOW, tok("mudbrick-deep"), 0.3), 0.35))}" clip-path="url(#tclip${n})"/>`;
    for (let i = 0; i < 18; i++) {
      const t = r();
      const px = cx + (corner.includes("l") ? 1 : -1) * cut * t * 0.9 + (r() - 0.5) * 10;
      const py = cy + (corner.includes("t") ? 1 : -1) * cut * (1 - t) * 0.9 + (r() - 0.5) * 10;
      damage += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${(0.6 + r() * 1.6).toFixed(1)}" fill="${sh(0.35)}" clip-path="url(#tclip${n})"/>`;
    }
  }
  if (o.condition === "broken" || o.condition === "damaged") {
    let x = o.condition === "broken" ? 6 : o.w * (0.55 + r() * 0.2), y = o.condition === "broken" ? o.h * (0.35 + r() * 0.3) : 6;
    let pd = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const steps = o.condition === "broken" ? 14 : 5;
    for (let i = 0; i < steps; i++) {
      x += o.condition === "broken" ? o.w / steps : (r() - 0.5) * 14;
      y += o.condition === "broken" ? (r() - 0.5) * 18 : 7 + r() * 7;
      pd += `L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    damage += `<path d="${pd}" fill="none" stroke="${css(alpha(tok("bitumen"), o.condition === "broken" ? 0.6 : 0.4))}" stroke-width="${o.condition === "broken" ? 2.2 : 1.2}" stroke-linejoin="round" clip-path="url(#tclip${n})"/>`
      + `<path d="${pd}" transform="translate(1.2 1.4)" fill="none" stroke="${li(0.7)}" stroke-width="1" clip-path="url(#tclip${n})"/>`;
  }
  return `<svg class="clay" width="${o.w}" height="${o.h}" viewBox="0 0 ${o.w} ${o.h}" aria-hidden="true">
<defs>
  <radialGradient id="tpill${n}" cx="42%" cy="34%" r="75%"><stop offset="0" stop-color="${css(light)}"/><stop offset=".62" stop-color="${css(body)}"/><stop offset="1" stop-color="${css(mix(body, SHADOW, 0.28))}"/></radialGradient>
  <filter id="tgrain${n}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="${Math.floor(r() * 999)}"/><feColorMatrix values="0 0 0 0 ${sr} 0 0 0 0 ${sg} 0 0 0 0 ${sb} 0 0 0 .16 -.03"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <clipPath id="tclip${n}"><path d="${d}"/></clipPath>
</defs>
<path d="${d}" transform="translate(1.5 4)" fill="${css(alpha(tok("bitumen"), 0.28))}"/>
<path d="${d}" fill="url(#tpill${n})"/>
<path d="${d}" fill="${css(body)}" filter="url(#tgrain${n})"/>
<g clip-path="url(#tclip${n})">${tex}${rules}</g>
${damage}
<path d="${d}" fill="none" stroke="${css(edge)}" stroke-width="${o.envelope ? 3.5 : 2.5}"/>
<path d="${d}" transform="translate(1.6 1.6) scale(${((o.w - 3.2) / o.w).toFixed(4)} ${((o.h - 3.2) / o.h).toFixed(4)})" fill="none" stroke="${li(0.55)}" stroke-width="1.2" stroke-dasharray="${(o.w * 0.8).toFixed(0)} ${(o.w * 4).toFixed(0)}"/>
<path d="${d}" fill="none" stroke="${css(alpha(tok("bitumen"), 0.45))}" stroke-width="1"/>
</svg>`;
}

/** An unlisted word: n small wedge groups made in code, lighter than real glyphs (§5.6). */
export function unlistedSvg(n: number, seed: string): string {
  const r = rngFor(`unl:${seed}`);
  const w = n * 13 + 2;
  let d = "";
  for (let i = 0; i < n; i++) {
    const x = 3 + i * 13;
    const k = 2 + Math.floor(r() * 3);
    for (let j = 0; j < k; j++) {
      const vertical = r() < 0.55;
      const ox = x + r() * 6, oy = 5 + r() * 9;
      // a wedge: a small triangular head and a tail
      d += vertical
        ? `M${ox.toFixed(1)} ${oy.toFixed(1)}l3 0l-1.5 2.6z M${(ox + 1.5).toFixed(1)} ${(oy + 2.4).toFixed(1)}v${(5 + r() * 4).toFixed(1)}`
        : `M${ox.toFixed(1)} ${oy.toFixed(1)}l0 3l2.6 -1.5z M${(ox + 2.4).toFixed(1)} ${(oy + 1.5).toFixed(1)}h${(4 + r() * 3).toFixed(1)}`;
    }
  }
  const col = css(alpha(SHADOW, 0.6));
  return `<svg class="unl" viewBox="0 0 ${w} 24" width="${w}" height="24" aria-hidden="true"><path d="${d}" fill="${col}" stroke="${col}" stroke-width="1.1" stroke-linejoin="round"/><path d="${d}" transform="translate(.8 .8)" fill="none" stroke="${css(alpha(LIGHT, 0.7))}" stroke-width=".7"/></svg>`;
}

/** A patch where the surface has flaked away and a sign is lost. */
export function flakeSvg(seed: string): string {
  const r = rngFor(`flake:${seed}`);
  let d = "M2 12";
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    d += `L${(16 + Math.cos(a) * (10 + r() * 5)).toFixed(1)} ${(16 + Math.sin(a) * (9 + r() * 5)).toFixed(1)}`;
  }
  d += "Z";
  return `<svg class="flake" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><path d="${d}" fill="${css(mix(CLAY, tok("mudbrick-shade"), 0.35))}" stroke="${css(alpha(SHADOW, 0.6))}" stroke-width="1"/><path d="${d}" transform="translate(1 1)" fill="none" stroke="${css(alpha(LIGHT, 0.6))}" stroke-width=".8"/></svg>`;
}

/**
 * A rolled seal impression: a presentation scene — a worshipper led by a personal god before a
 * seated deity — repeated along the band, drawn as raised relief (lit shapes, shadow below-right).
 * The scene varies with the seal's index on the tablet and the tablet id (content-stable).
 */
export function sealSceneSvg(seed: string, w: number, h: number): string {
  const r = rngFor(`seal:${seed}`);
  const raised = css(mix(LIGHT, CLAY, 0.25)), shadow = css(alpha(SHADOW, 0.75)), lit = css(alpha(LIGHT, 0.95));
  const symbol = Math.floor(r() * 3); // crescent, star, fish
  const hat = r() < 0.5;
  const frame = (x: number) => {
    const s = h / 64;
    const fig = (d: string) => `<path d="${d}" transform="translate(${x + 1.2} 1.2) scale(${s})" fill="${shadow}"/><path d="${d}" transform="translate(${x} 0) scale(${s})" fill="${raised}" stroke="${lit}" stroke-width=".9"/>`;
    // seated deity on a stool, facing left; flounced robe
    const deity = "M74 58h14v-4h-3l-1-14q4-2 3-8q-2-6 -6-6l-2-6q3-1 2-5q-3-4 -7-1l-1 5q-3 1 -4 6l-6 4l1 3l6-2l1 7q-6 4 -5 13l-2 8z";
    // personal god (interceding), arm raised
    const god = "M46 58l2-22q-3-6 0-12l1-5q-2-4 2-6q5 0 4 5l-1 3q3 3 2 8l4-8l3 2l-5 10q1 9 -1 25z";
    // worshipper, hands clasped, cap or bare
    const wor = `M20 58l1-20q-2-6 1-11l1-4q-2-4 2-6q5-1 4 5${hat ? "l3-1" : ""}q2 3 1 6l3 4l-3 3l-1 24z`;
    const sym = symbol === 0 ? "M62 10a6 6 0 1 0 8 -2a4 4 0 1 1 -8 2z" : symbol === 1 ? "M66 4l2 5l5 1l-4 3l1 5l-4 -3l-4 3l1-5l-4-3l5-1z" : "M58 12q8 -6 14 0l3 -3v7l-3 -3q-6 6 -14 -1z";
    return fig(deity) + fig(god) + fig(wor) + fig(sym);
  };
  let s = `<rect x="0" y="0" width="${w}" height="${h}" fill="${css(alpha(SHADOW, 0.12))}"/>`
    + `<path d="M0 .5H${w}M0 ${h - 0.5}H${w}" stroke="${css(alpha(SHADOW, 0.45))}" stroke-width="1"/><path d="M0 2H${w}" stroke="${css(alpha(LIGHT, 0.6))}" stroke-width=".8"/>`;
  const fw = (h / 64) * 96;
  for (let x = -fw * r(); x < w; x += fw) s += frame(x);
  return `<svg class="seal-scene" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" aria-hidden="true">${s}</svg>`;
}

/** A low-detail thumbnail for the ledger: the pillow, a few rows of wedge marks, its state. */
export function tabletThumbSvg(id: string, opts: { envelope: boolean; condition: string; state: string }): string {
  const r = rngFor(`thumb:${id}`);
  const grey = opts.state === "uncollectable" || opts.state === "voided" || opts.state === "lost";
  const body = grey ? mix(CLAY, tok("whitewash-smoked"), 0.55) : opts.envelope ? mix(CLAY, tok("mudbrick"), 0.18) : CLAY;
  const edge = mix(body, SHADOW, 0.5);
  const corner = opts.condition === "damaged" ? brokenCorner(id) : null;
  const w = 40, hgt = 52;
  let d = "M5 4h30q4 0 4 4v36q0 4 -4 4h-30q-4 0 -4 -4v-36q0 -4 4 -4z";
  if (corner === "tr") d = "M5 4h22l3 3l-1 3l4 2l2 6v26q0 4 -4 4h-26q-4 0 -4 -4v-36q0 -4 4 -4z";
  if (corner === "br") d = "M5 4h30q4 0 4 4v26l-3 2l-2 4l-4 1l-3 5h-22q-4 0 -4 -4v-36q0 -4 4 -4z";
  if (corner === "bl") d = "M5 4h30q4 0 4 4v36q0 4 -4 4h-22l-2 -4l-4 -1l-1 -4l-5 -2v-29q0 -4 4 -4z";
  if (corner === "tl") d = "M14 4h21q4 0 4 4v36q0 4 -4 4h-30q-4 0 -4 -4v-27l3 -2l2 -4l4 -2z";
  let marks = "";
  if (!opts.envelope) for (let row = 0; row < 5; row++) {
    let x = 8;
    const y = 11 + row * 8;
    while (x < 31) {
      const k = 2 + r() * 4;
      marks += `M${x.toFixed(1)} ${y}l1.6 0l-.8 1.4zM${(x + 0.8).toFixed(1)} ${y + 1.2}v${(2 + r() * 2).toFixed(1)}`;
      x += k;
    }
  } else marks = "M6 20h28M6 30h28";
  const crack = opts.condition === "broken" ? `<path d="M3 24l7 2l6 -3l7 4l6 -2l8 3" fill="none" stroke="${css(alpha(tok("bitumen"), 0.6))}" stroke-width="1.4"/>` : "";
  const dash = opts.state === "lost" ? ` stroke-dasharray="3 2.5"` : "";
  return `<svg viewBox="0 0 ${w} ${hgt}" aria-hidden="true"><path d="${d}" transform="translate(1 2)" fill="${css(alpha(tok("bitumen"), 0.22))}"/><path d="${d}" fill="${css(body)}" stroke="${css(edge)}" stroke-width="1.6"${dash}/><path d="${marks}" fill="none" stroke="${css(alpha(SHADOW, opts.envelope ? 0.4 : 0.75))}" stroke-width="1"/>${crack}</svg>`;
}

/** Cracks spreading over an envelope and its pieces falling away (opening it, §5.6). */
export function crumbleSvg(w: number, h: number, seed: string): string {
  const r = rngFor(`crumble:${seed}`);
  const cx = w / 2, cy = h / 2;
  let cracks = "";
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + r() * 0.5;
    let x = cx, y = cy, d = `M${cx} ${cy}`;
    for (let k = 0; k < 6; k++) {
      x += Math.cos(a + (r() - 0.5) * 0.8) * (w / 12);
      y += Math.sin(a + (r() - 0.5) * 0.8) * (h / 12);
      d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    cracks += `<path class="crack" d="${d}" pathLength="1" fill="none" stroke="${css(alpha(tok("bitumen"), 0.7))}" stroke-width="2"/>`;
  }
  return `<svg class="crumble" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${cracks}</svg>`;
}
