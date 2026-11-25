// The pictured balance (docs/client/README.md §5.5): a beam on a poplar post with two copper pans
// on cords. The good on offer sits in the left pan, drawn by kind; the price sits in the right
// pan as haematite weight stones (duck weights and ovoid sphendonoids) composed by the weight-set
// layout, then small silver pieces for grains. The beam leans while a price is quoted and settles
// level over 600 ms (a damped swing) when a deal is struck; reduced motion snaps. The false set
// of weights is drawn exactly like the true one. Inline SVG from palette tokens only.

import { alpha, mix, outlineOf, tok, type Colour, type TokenName } from "../palette.ts";
import { rngFor } from "../rng.ts";
import { measureSet, SETTLE_MS, weightSet, type Stone } from "./weights.ts";

const c = (t: TokenName) => tok(t).css();
const ol = (t: TokenName) => outlineOf(tok(t)).css();
const LW = 1.5;
const W = 400, H = 300;
const PIVOT = { x: 200, y: 74 };
const ARM = 128;
const PAN_Y = 196; // pan rim, relative to the hang point at y = PIVOT.y

export type GoodKind = "jar" | "cloth" | "sack" | "barley" | "fish" | "loaf" | "ingot" | "mat" | "beads" | "blade" | "animal" | "bricks" | "dates" | "bundle" | "bowl";

/** The drawing for a good, from its id (content ids are the same in every game). */
export function goodKind(id: string): GoodKind {
  const k = id.replace(/^(good|item)\./, "");
  if (/barley|sesame$/.test(k)) return "barley";
  if (/dates/.test(k)) return "dates";
  if (/oil|ghee|beer$|jar|salt/.test(k)) return "jar";
  if (/beer_bowl|stew/.test(k)) return "bowl";
  if (/textile|wool|tunic|shawl|cloth|sleeping_mat/.test(k)) return "cloth";
  if (/fish/.test(k)) return "fish";
  if (/bread|onion/.test(k)) return "loaf";
  if (/tin|copper$|bitumen/.test(k)) return "ingot";
  if (/reed_mats/.test(k)) return "mat";
  if (/carnelian|bead|amulet|figurine|plaque/.test(k)) return "beads";
  if (/knife|axe|sword|club|weights|seal/.test(k)) return "blade";
  if (/sheep|ox|cow|calf|goat|pig|lamb|donkey/.test(k)) return "animal";
  if (/brick|straw_clay/.test(k)) return "bricks";
  return "bundle";
}

const path = (d: string, fill: TokenName | Colour, extra = "") => {
  const col = typeof fill === "string" ? tok(fill) : fill;
  return `<path d="${d}" fill="${col.css()}" stroke="${outlineOf(col).css()}" stroke-width="${LW}" stroke-linejoin="round" ${extra}/>`;
};
const ell = (cx: number, cy: number, rx: number, ry: number, fill: TokenName | Colour, extra = "") => {
  const col = typeof fill === "string" ? tok(fill) : fill;
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${col.css()}" stroke="${outlineOf(col).css()}" stroke-width="${LW}" ${extra}/>`;
};
const line = (d: string, col: string, w = 1) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;

/** The good drawn sitting on y = 0, centred on x = 0, about 70 px wide. */
export function goodSvg(kind: GoodKind, seed = "g"): string {
  const r = rngFor(`scale:${seed}`);
  switch (kind) {
    case "jar":
      return path("M-11 -44h22l-2 6q16 8 15 22q-1 15 -24 16q-23 -1 -24 -16q-1 -14 15 -22z", "terracotta")
        + line("M-16 -24q16 5 32 0", mix(tok("terracotta"), tok("bitumen"), 0.35).css(), 1.2)
        + path("M-12 -48h24v5h-24z", "mudbrick-shade");
    case "bowl":
      return path("M-30 -16h60q-4 16 -30 16t-30 -16z", "terracotta") + ell(0, -16, 30, 5, mix(tok("ochre"), tok("wool-brown"), 0.4));
    case "cloth":
      return path("M-34 -8h68v8h-68z", "wool-cream") + path("M-31 -17h62v9h-62z", mix(tok("wool-cream"), tok("dust"), 0.4))
        + path("M-28 -26h56v9h-56z", "wool-cream") + line("M-28 -21h56", c("madder"), 2)
        + [0, 1, 2, 3, 4, 5, 6].map((i) => line(`M${-26 + i * 8} 0v4`, c("madder"), 1.2)).join("");
    case "sack":
    case "bundle":
      return path("M-24 0q-6 -22 6 -34l6 -6h24l6 6q12 12 6 34z", kind === "sack" ? "reed-dry" : "wool-brown")
        + line("M-12 -40q12 4 24 0", c("palm-trunk"), 2) + line("M-14 -14q6 4 12 0M4 -22q5 3 10 0", alpha(tok("bitumen"), 0.3).css(), 1);
    case "barley": {
      // a measuring vessel (form invented) with heaped grain
      const grains = Array.from({ length: 26 }, () => {
        const a = r() * Math.PI, d = r();
        return `<ellipse cx="${(Math.cos(a) * 24 * d).toFixed(1)}" cy="${(-30 - Math.sin(a) * 12 * d).toFixed(1)}" rx="2.2" ry="1.2" transform="rotate(${Math.round(r() * 180)} ${(Math.cos(a) * 24 * d).toFixed(1)} ${(-30 - Math.sin(a) * 12 * d).toFixed(1)})" fill="${c("barley-gold")}" stroke="${ol("barley-gold")}" stroke-width=".6"/>`;
      }).join("");
      return path("M-30 -30q30 -20 60 0z", "barley-gold") + grains + path("M-30 -30h60l-5 30h-50z", "terracotta")
        + line("M-28 -20h56M-27 -11h54", mix(tok("terracotta"), tok("bitumen"), 0.3).css(), 1);
    }
    case "dates":
      return path("M-30 -22h60l-6 22h-48z", "reed-dry")
        + Array.from({ length: 14 }, (_, i) => ell(-22 + (i % 7) * 7.4, -26 - Math.floor(i / 7) * 6, 3.6, 2.6, mix(tok("palm-trunk"), tok("madder"), 0.25))).join("")
        + line("M-28 -14h56M-26 -7h52", ol("reed-dry"), 0.8);
    case "fish":
      return [0, 1].map((i) => {
        const y = -6 - i * 11, dx = i ? 4 : -2;
        return path(`M${-30 + dx} ${y}q20 -12 46 0l10 -6v12l-10 -6q-26 12 -46 0z`, mix(tok("ochre"), tok("wool-brown"), 0.4))
          + `<circle cx="${-24 + dx}" cy="${y - 1.5}" r="1.4" fill="${c("bitumen")}"/>`;
      }).join("");
    case "loaf":
      // one round flat loaf; the pan shows more as copies (trade-help.ts panLoad)
      return ell(0, -8, 24, 8, "ochre") + line("M-12 -10q12 -5 24 0", c("terracotta"), 1.1);
    case "ingot":
      return ell(0, -8, 30, 9, mix(tok("silver"), tok("haematite"), 0.35)) + ell(-2, -11, 20, 5, mix(tok("silver"), tok("haematite"), 0.15), `stroke-opacity="0"`)
        + ell(10, -20, 18, 6, mix(tok("silver"), tok("haematite"), 0.3));
    case "mat":
      return path("M-34 -16h68a8 8 0 0 1 0 16h-68a8 8 0 0 1 0 -16z", "reed-dry")
        + [-24, -12, 0, 12, 24].map((x) => line(`M${x} -16v16`, ol("reed-dry"), 0.8)).join("") + ell(34, -8, 6, 8, mix(tok("reed-dry"), tok("palm-trunk"), 0.3));
    case "beads":
      return line("M-30 -6q30 -26 60 0", c("wool-brown"), 1)
        + Array.from({ length: 11 }, (_, i) => {
          const t = i / 10, x = -30 + t * 60, y = -6 - Math.sin(t * Math.PI) * 13;
          return ell(x, y, 3.6, 3.2, i % 3 ? "madder" : "terracotta");
        }).join("");
    case "blade":
      return path("M-34 -6h30l4 -3h30q8 3 0 6h-30l-4 -3", "copper") + path("M-36 -9h28v6h-28z", "poplar");
    case "animal":
      return ell(0, -14, 26, 13, "wool-cream") + ell(24, -24, 8, 6, "wool-brown")
        + line("M-16 -2v6M-6 -2v6M8 -2v6M16 -2v6", c("wool-brown"), 2.4)
        + Array.from({ length: 6 }, (_, i) => `<circle cx="${-18 + i * 7}" cy="${-20 + (i % 2) * 4}" r="3.4" fill="none" stroke="${alpha(tok("wool-brown"), 0.45).css()}" stroke-width=".9"/>`).join("");
    case "bricks":
      return [0, 1, 2].map((i) => path(`M${-28 + (i % 2) * 4} ${-8 - i * 9}h52v8h-52z`, i % 2 ? "baked-brick-plum" : "baked-brick")).join("");
  }
}

/** A stone's drawn width and height at a pile scale: by weight (cube root), never below legible. */
export function stoneSize(grains: number, scale: number): { w: number; h: number; k: number } {
  const k = Math.min(1.9, Math.max(0.8, Math.cbrt(grains / 180))) * Math.max(scale, 0.8);
  return { w: 19 * k * 1.2, h: 11 * k * 1.2, k: k * 1.2 };
}

function stoneSvg(s: Stone, x: number, y: number, scale: number, i: number): string {
  // y is the pan floor; stones sit on it
  const k = stoneSize(s.grains, scale).k; // a shekel stone ~ 1 unit
  const fill = tok("haematite");
  const hi = mix(tok("haematite"), tok("silver"), 0.45).css();
  if (s.shape === "duck") {
    const w = 15 * k, hh = 9 * k;
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${path(`M${-w} 0q0 ${-hh * 1.5} ${w} ${-hh * 1.3}q${w * 0.9} ${hh * 0.2} ${w} ${hh * 1.3}z`, fill)}`
      + path(`M${w * 0.55} ${-hh * 1.2}q${w * 0.25} ${-hh * 0.9} ${-w * 0.25} ${-hh * 0.95}q${-w * 0.3} ${hh * 0.3} ${-w * 0.05} ${hh * 0.6}`, fill)
      + line(`M${-w * 0.6} ${-hh * 0.7}q${w * 0.4} ${-hh * 0.6} ${w * 0.9} ${-hh * 0.4}`, hi, 1) + `</g>`;
  }
  const w = 9 * k, hh = 5.5 * k;
  const tilt = ((i * 37) % 9) - 4;
  return `<g transform="translate(${x.toFixed(1)} ${(y - hh).toFixed(1)}) rotate(${tilt})">${path(`M${-w} 0q${w} ${-hh * 1.9} ${w * 2} 0q${-w} ${hh * 1.9} ${-w * 2} 0z`, fill)}`
    + line(`M${-w * 0.55} ${-hh * 0.35}q${w * 0.5} ${-hh * 0.6} ${w} ${-hh * 0.45}`, hi, 0.9) + `</g>`;
}

/** The narrowest a drawn silver piece may be (viewBox units; the pan is about 100 wide). */
export const SILVER_MIN_W = 13;
export type SilverKind = "coil" | "ring" | "bar" | "scrap";
export interface SilverPiece { grains: number; kind: SilverKind; x: number; w: number; row: number }

/**
 * Hacksilver for the grains below the smallest stone: a coil for 10, a cut bar for 5, a ring for 2,
 * a scrap for 1 — each at a legible width, laid left to right from x0 and stacked into a second row
 * when the first is full. Silver was weighed, so these are cut pieces, never coins.
 */
export function silverLayout(pieces: number[], x0: number, maxW: number): SilverPiece[] {
  const kindOf = (g: number): SilverKind => (g >= 10 ? "coil" : g >= 5 ? "bar" : g >= 2 ? "ring" : "scrap");
  const widthOf = (g: number) => Math.max(SILVER_MIN_W, 9 + Math.sqrt(g) * 3.2);
  const out: SilverPiece[] = [];
  let x = x0, row = 0;
  for (const g of pieces) {
    const w = widthOf(g);
    if (x + w > x0 + maxW + 0.001 && x > x0) { row++; x = x0 + (row % 2) * 3; }
    out.push({ grains: g, kind: kindOf(g), x: x + w / 2, w, row });
    x += w + 1;
  }
  return out;
}

function silverPieceSvg(p: SilverPiece, y: number, i: number): string {
  const s = tok("silver"), dk = mix(tok("silver"), tok("haematite"), 0.45), hi = mix(tok("silver"), tok("wool-cream"), 0.6);
  const o = outlineOf(s).css();
  const r = p.w / 2;
  const t = `translate(${p.x.toFixed(1)} ${y.toFixed(1)})`;
  switch (p.kind) {
    case "coil": // a spiral of silver wire, seen from above at a slant
      return `<g transform="${t}"><ellipse cx="0" cy="${-r * 0.45}" rx="${r}" ry="${r * 0.45}" fill="none" stroke="${o}" stroke-width="3.6"/><ellipse cx="0" cy="${-r * 0.45}" rx="${r}" ry="${r * 0.45}" fill="none" stroke="${s.css()}" stroke-width="2.2"/>`
        + `<ellipse cx="0" cy="${-r * 0.5}" rx="${r * 0.58}" ry="${r * 0.26}" fill="none" stroke="${o}" stroke-width="3"/><ellipse cx="0" cy="${-r * 0.5}" rx="${r * 0.58}" ry="${r * 0.26}" fill="none" stroke="${hi.css()}" stroke-width="1.6"/></g>`;
    case "ring": // an open ring of the kind used as money-rings
      return `<g transform="${t}"><path d="M${-r + 1} ${-r * 0.5}a${r - 1} ${r * 0.48} 0 1 0 ${r * 0.6} ${-r * 0.42}" fill="none" stroke="${o}" stroke-width="3.8" stroke-linecap="round"/><path d="M${-r + 1} ${-r * 0.5}a${r - 1} ${r * 0.48} 0 1 0 ${r * 0.6} ${-r * 0.42}" fill="none" stroke="${s.css()}" stroke-width="2.3" stroke-linecap="round"/></g>`;
    case "bar": // a cut length of bar, chisel marks on its ends
      return `<g transform="${t} rotate(${i % 2 ? -8 : 6})">${path(`M${-r} -2l2 -3h${p.w - 4}l2 3l-2 3h${-(p.w - 4)}z`, s)}${line(`M${-r + 3} -3.4h${p.w - 7}`, hi.css(), 1)}</g>`;
    default: // a scrap clipped from a larger piece
      return `<g transform="${t}">${path(`M${-r} 0l${r * 0.3} ${-r * 0.9}l${r * 1.1} ${-r * 0.3}l${r * 0.6} ${r * 0.8}l${-r * 0.4} ${r * 0.4}z`, s)}${line(`M${-r * 0.4} ${-r * 0.8}l${r * 0.8} ${-r * 0.2}`, hi.css(), 0.9)}${line(`M${-r * 0.2} ${-r * 0.1}l${r * 0.6} 0`, dk.css(), 0.8)}</g>`;
  }
}

/** Lay the price's stones in a pile on the right pan; returns the svg and the stone labels. */
export function stonesSvg(grains: number): { svg: string; labels: string[] } {
  const { stones, pieces } = weightSet(grains);
  const n = stones.length;
  const scale = n > 6 ? 0.7 : n > 3 ? 0.85 : 1;
  const maxW = 92;
  let x = 0;
  const placed: { s: Stone; w: number }[] = [];
  for (const s of stones) {
    const w = (s.shape === "duck" ? 30 / 19 : 1) * stoneSize(s.grains, scale).w + 3;
    placed.push({ s, w });
    x += w;
  }
  const silverW = silverLayout(pieces, 0, maxW).reduce((a, p) => Math.max(a, p.row === 0 ? p.x + p.w / 2 : 0), 0);
  const total = Math.min(x, maxW) + (pieces.length ? silverW + 4 : 0);
  const shift = -Math.min(total, maxW) / 2;
  let svg = "", rowX = 0, row = 0;
  placed.forEach((p, i) => {
    if (row === 0 && rowX + p.w > maxW) { row = 1; rowX = 6; }
    svg += stoneSvg(p.s, shift + rowX + p.w / 2, -row * 11 * scale, scale, i);
    rowX += p.w;
  });
  if (pieces.length) {
    const room = maxW - rowX - 4;
    const sx = room >= SILVER_MIN_W ? shift + rowX + 4 : -maxW / 2;
    const sy = room >= SILVER_MIN_W ? -row * 11 * scale : -(row + 1) * 12;
    const lay = silverLayout(pieces, sx, room >= SILVER_MIN_W ? room : maxW);
    svg += lay.map((p, i) => silverPieceSvg(p, sy - p.row * 6, i)).join("");
  }
  const labels = stones.map((s) => s.label);
  if (pieces.length) labels.push(`${pieces.reduce((a, b) => a + b, 0)} grains in silver pieces`);
  return { svg, labels };
}

/** A barley price in measuring vessels (form invented): one vessel per gur, bán and sila group. */
export function vesselsSvg(sila: number): string {
  const m = measureSet(sila);
  const parts: string[] = [];
  let x = -30;
  const v = (w: number, hgt: number) => {
    parts.push(`<g transform="translate(${x + w / 2} 0)">${path(`M${-w / 2} ${-hgt}h${w}l-3 ${hgt}h${-w + 6}z`, "terracotta")}${path(`M${-w / 2} ${-hgt}q${w / 2} ${-hgt * 0.5} ${w} 0z`, "barley-gold")}</g>`);
    x += w + 3;
  };
  for (let i = 0; i < Math.min(m.gur, 2); i++) v(28, 22);
  for (let i = 0; i < Math.min(m.ban, 3); i++) v(16, 13);
  if (m.sila) v(10, 8);
  return parts.join("");
}


/** Build the whole scale; the beam and pans are groups the caller moves with `setTilt`. */
export function scaleSvg(opts: { good: string | null; grains: number; label: string; barley?: boolean; copies?: number; mark?: string | null }): string {
  const wood = tok("poplar"), dark = tok("palm-trunk");
  const cord = mix(tok("reed-dry"), tok("palm-trunk"), 0.45).css();
  const pan = (side: "l" | "r", content: string) => {
    const x = side === "l" ? PIVOT.x - ARM : PIVOT.x + ARM;
    const cords = [-46, 0, 46].map((dx) => line(`M${x} ${PIVOT.y + 4}L${x + dx} ${PAN_Y}`, cord, 1.2)).join("");
    const bowl = path(`M${x - 52} ${PAN_Y}q52 30 104 0z`, "copper")
      + `<ellipse cx="${x}" cy="${PAN_Y}" rx="52" ry="7" fill="${mix(tok("copper"), tok("bitumen"), 0.35).css()}" stroke="${outlineOf(tok("copper")).css()}" stroke-width="${LW}"/>`
      + line(`M${x - 40} ${PAN_Y + 9}q40 14 80 0`, alpha(tok("lamp"), 0.5).css(), 1.2);
    return `<g class="pan pan-${side}">${cords}${bowl}<g transform="translate(${x} ${PAN_Y + 3})">${content}</g></g>`;
  };
  // the quantity: up to three copies in the pan, and a ×N mark above it (trade-help.ts panLoad)
  const n = Math.max(1, Math.min(3, opts.copies ?? 1));
  const one = opts.good ? goodSvg(goodKind(opts.good), opts.good) : "";
  const goodPic = !one ? "" : n === 1 ? one
    : Array.from({ length: n }, (_, i) => `<g transform="translate(${(i - (n - 1) / 2) * 22} ${-i * 9}) scale(0.72)">${one}</g>`).join("");
  const markSvg = opts.mark
    ? `<g class="pan-mark"><rect x="-30" y="-84" width="60" height="22" rx="4" fill="${tok("wool-cream").css()}" stroke="${tok("ink").css()}" stroke-width="1"/><text x="0" y="-68" text-anchor="middle" font-size="15" font-weight="600" fill="${tok("ink").css()}">${opts.mark.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text></g>`
    : "";
  const price = opts.barley ? vesselsSvg(opts.grains) : stonesSvg(opts.grains).svg;
  const ground = mix(tok("mudbrick"), tok("wool-cream"), 0.35);
  return `<svg class="scale-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.label.replace(/"/g, "&quot;")}">
  <path d="M30 ${H - 18}q170 -8 340 0" fill="none" stroke="${alpha(tok("mudbrick-shade"), 0.55).css()}" stroke-width="1.2"/>
  <ellipse cx="200" cy="${H - 16}" rx="70" ry="6" fill="${alpha(tok("bitumen"), 0.18).css()}"/>
  ${path(`M160 ${H - 16}q0 -12 12 -12h56q12 0 12 12z`, dark)}
  ${path(`M194 ${H - 28}V${PIVOT.y + 6}q6 -8 12 0V${H - 28}z`, wood)}
  ${line(`M198 ${H - 34}V${PIVOT.y + 16}`, alpha(tok("bitumen"), 0.25).css(), 1)}
  <g class="beam">
    ${path(`M${PIVOT.x - ARM - 10} ${PIVOT.y - 4}h${2 * ARM + 20}q4 4 0 8h${-2 * ARM - 20}q-4 -4 0 -8z`, dark)}
    ${ell(PIVOT.x - ARM - 8, PIVOT.y, 4, 5, "copper")}${ell(PIVOT.x + ARM + 8, PIVOT.y, 4, 5, "copper")}
    ${path(`M${PIVOT.x} ${PIVOT.y - 4}v-18l-3 -4h6l-3 4`, "copper")}
  </g>
  ${ell(PIVOT.x, PIVOT.y, 6, 6, "copper")}
  ${pan("l", goodPic + markSvg)}
  ${pan("r", price)}
  <rect x="0" y="0" width="${W}" height="${H}" fill="${alpha(ground, 0).css()}"/>
</svg>`;
}

/** Move the beam and pans to `deg` (negative: goods' pan down). */
export function setTilt(root: Element, deg: number) {
  const a = (deg * Math.PI) / 180;
  const beam = root.querySelector<SVGGElement>(".beam");
  const l = root.querySelector<SVGGElement>(".pan-l"), r = root.querySelector<SVGGElement>(".pan-r");
  beam?.setAttribute("transform", `rotate(${deg.toFixed(2)} ${PIVOT.x} ${PIVOT.y})`);
  const dx = ARM * (1 - Math.cos(a));
  l?.setAttribute("transform", `translate(${dx.toFixed(2)} ${(-ARM * Math.sin(a)).toFixed(2)})`);
  r?.setAttribute("transform", `translate(${(-dx).toFixed(2)} ${(ARM * Math.sin(a)).toFixed(2)})`);
}

/**
 * Animate the beam from its current angle to `to`. Settling to level (a struck deal) swings once
 * past and comes to rest within SETTLE_MS; other moves ease over 300 ms. Reduced motion snaps.
 */
export class Beam {
  private cur = 0;
  private raf = 0;
  constructor(private root: Element, private reduced: () => boolean) {}
  get angle() { return this.cur; }
  to(deg: number, settle = false) {
    cancelAnimationFrame(this.raf);
    if (this.reduced()) {
      this.cur = deg;
      setTilt(this.root, deg);
      return;
    }
    const from = this.cur, dur = settle ? SETTLE_MS : 300, t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = settle ? 1 - Math.exp(-5 * k) * Math.cos(Math.PI * 2.2 * k) : 1 - (1 - k) * (1 - k);
      this.cur = k >= 1 ? deg : from + (deg - from) * e;
      setTilt(this.root, this.cur);
      if (k < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
  set(deg: number) {
    cancelAnimationFrame(this.raf);
    this.cur = deg;
    setTilt(this.root, deg);
  }
}
