// WCAG contrast of every text/ground pair the UI's styles declare, against docs/client/README.md
// §10: body text ≥ 7:1 against its ground, any text ≥ 4.5:1, icons, badges and focus rings ≥ 3:1.
// Pairs are derived from the stylesheets, not listed by hand: every rule that sets a text colour
// or a ground is resolved (custom properties, color-mix with transparency, opacity) over the
// ground it sits on — its own background, else the panel cloth — and measured.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { TOKENS } from "../../../src/back-to-ur/web/src/palette.ts";
import { badgeSvg } from "../../../src/back-to-ur/web/src/ui/badge.ts";
import { titleSkyAt, TITLE_TEXT_BAND } from "../../../src/back-to-ur/web/src/skyline.ts";

const WEB = resolve(__dirname, "../../../src/back-to-ur/web/styles");
const css = ["base.css", "panels.css"].map((f) => readFileSync(resolve(WEB, f), "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");

type RGBA = [number, number, number, number];
const hex = (h: string): RGBA => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 1];
const over = (top: RGBA, ground: RGBA): RGBA => {
  const a = top[3];
  return [top[0] * a + ground[0] * (1 - a), top[1] * a + ground[1] * (1 - a), top[2] * a + ground[2] * (1 - a), 1];
};
const lum = (c: RGBA) => {
  const ch = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
};
export const contrast = (a: RGBA, b: RGBA) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ---- a tiny CSS reader: rules (flattening @media), declarations, :root custom properties
interface Rule { sel: string; decl: Map<string, string> }
function rules(src: string): Rule[] {
  const out: Rule[] = [];
  let i = 0;
  const walk = (end: number) => {
    let start = i;
    while (i < end) {
      const ch = src[i];
      if (ch === "{") {
        const sel = src.slice(start, i).trim();
        let depth = 1, j = i + 1;
        while (depth && j < src.length) { if (src[j] === "{") depth++; else if (src[j] === "}") depth--; j++; }
        const body = src.slice(i + 1, j - 1);
        if (sel.startsWith("@media") || sel.startsWith("@supports")) { const save = i; i = save + 1; walk(j - 1); i = j; }
        else if (!sel.startsWith("@")) {
          const decl = new Map<string, string>();
          for (const d of body.split(/;(?![^(]*\)[^(]*\))(?![^(]*\))/)) {
            const k = d.indexOf(":");
            if (k > 0) decl.set(d.slice(0, k).trim(), d.slice(k + 1).trim().replace(/\s*!important$/, ""));
          }
          out.push({ sel, decl });
        }
        i = j; start = i;
      } else i++;
    }
  };
  walk(src.length);
  return out;
}
const R = rules(css);
const vars = new Map<string, string>();
for (const r of R) if (r.sel === ":root") for (const [k, v] of r.decl) if (k.startsWith("--")) vars.set(k, v);

/** Resolve a colour expression to RGBA (alpha kept), or null if it is not a plain colour. */
function colour(expr: string): RGBA | null {
  const e = expr.trim();
  if (e === "transparent") return [0, 0, 0, 0];
  if (/^#[0-9a-f]{6}$/i.test(e)) return hex(e);
  const v = /^var\((--[\w-]+)\)$/.exec(e);
  if (v) { const x = vars.get(v[1]); return x ? colour(x) : null; }
  const m = /^color-mix\(in srgb,\s*(.+?)\s+(\d+(?:\.\d+)?)%\s*,\s*(.+?)(?:\s+(\d+(?:\.\d+)?)%)?\)$/.exec(e);
  if (m) {
    const a = colour(m[1]), b = colour(m[3]);
    if (!a || !b) return null;
    const p = Number(m[2]) / 100;
    // premultiplied interpolation, as browsers do
    const aa = a[3] * p, ba = b[3] * (1 - p), al = aa + ba;
    if (al === 0) return [0, 0, 0, 0];
    return [(a[0] * aa + b[0] * ba) / al, (a[1] * aa + b[1] * ba) / al, (a[2] * aa + b[2] * ba) / al, al];
  }
  return null;
}
/** The first top-level word of a value (parentheses kept whole). */
function firstWord(v: string): string {
  let depth = 0;
  for (let i = 0; i < v.length; i++) {
    if (v[i] === "(") depth++;
    else if (v[i] === ")") depth--;
    else if (depth === 0 && /\s/.test(v[i])) return v.slice(0, i);
  }
  return v;
}
const groundOf = (d: Map<string, string>) => {
  const b = d.get("background-color") ?? d.get("background");
  if (!b) return null;
  return colour(firstWord(b));
};

const CLOTH = hex(TOKENS["wool-cream"]);
const INK = hex(TOKENS.ink);
const CLAY = hex(TOKENS["clay-tablet"]);
const ruleBg = (sel: string) => { const r = R.find((x) => x.sel === sel); return r ? groundOf(r.decl) : null; };
const TITLE_SKY: RGBA = [...titleSkyAt(TITLE_TEXT_BAND[1]), 1] as RGBA;
// grounds that are not the cloth: the dark page, the title's painted sky, the clay of a tablet
const SPECIAL: [RegExp, () => RGBA][] = [
  [/^#blackout/, () => hex(TOKENS.night)],
  [/^#title (h1|\.sub|\.credit|\.title-card)$|^#opening-caption|^#vignette \.label/, () => TITLE_SKY],
  [/^\.seal-ins \.sign/, () => over(ruleBg(".seal-ins")!, CLAY)],
  [/^\.sign\b|^\.gloss-glyph|^\.seal-ins$/, () => CLAY],
];
// cuneiform glyphs are drawn marks, read through their transliteration: graphics, 3:1 (§10)
const GRAPHIC = /^\.sign\b|^\.seal-ins( \.sign)?$|^\.gloss-glyph/;
// decorative shapes that carry no text
const DECOR = /::before|::after|\.k-cord|\.k-fig|\.plan-cloth|#dimmer|\.seg-mark|\.crumble|\.clay-box|#city|#stage|^html|^body\b(?!\.)|^\*|svg|\.scale-svg|\.need\[data-bad\]|\.tablet-stage$|\.pic\b|\.lg-thumb|#vignette$|\[disabled\]|\.learned-new|^(from|to|\d+%)$|\.sign\.known$|\.unlisted|\.damaged/;
/** A rule's own text colour, else the colour of the rule it is a state of (`.btn.primary:hover` → `.btn.primary`). */
function textOf(r: Rule): string | undefined {
  const c = r.decl.get("color");
  if (c) return c;
  const base = r.sel.replace(/:(hover|focus-visible|focus|active)\b|\[[^\]]*\]/g, "").trim();
  return base !== r.sel ? R.find((x) => x.sel === base && x.decl.has("color"))?.decl.get("color") : undefined;
}

interface Pair { sel: string; text: RGBA; ground: RGBA; need: number }
function pairs(): Pair[] {
  const out: Pair[] = [];
  for (const r of R) {
    if (r.sel === ":root" || DECOR.test(r.sel)) continue;
    const c = textOf(r);
    const g = groundOf(r.decl);
    if (!r.decl.get("color") && !g) continue;
    if (c && /currentColor|inherit/.test(c)) continue;
    const base = SPECIAL.find(([re]) => re.test(r.sel))?.[1]() ?? CLOTH;
    const ground = g ? over(g, base) : base;
    let text = c ? colour(c) : INK;
    if (!text) continue;
    text = over(text, ground);
    // opacity fades text against the ground behind it, unless the element carries its own ground
    const op = r.decl.get("opacity");
    if (op && !g) text = over([...text.slice(0, 3), Number(op)] as RGBA, ground);
    const fs = r.decl.get("font-size") ?? "";
    const body = (/face-body/.test(r.decl.get("font-family") ?? "") && !/fs-small|0\.875/.test(fs)) || /fs-body/.test(fs);
    out.push({ sel: r.sel, text, ground, need: GRAPHIC.test(r.sel) ? 3 : body ? 7 : 4.5 });
  }
  return out;
}

describe("contrast of the UI's text against its ground (§10)", () => {
  const ps = pairs();
  it("finds the pairs in the stylesheets", () => {
    expect(ps.length).toBeGreaterThan(60);
    // the stylesheet's tokens are the palette's
    for (const [k, v] of Object.entries(TOKENS)) expect(vars.get(`--${k}`)?.toLowerCase(), k).toBe(v.toLowerCase());
  });
  it("every text is at least 4.5:1 and body text at least 7:1", () => {
    const short = ps.map((p) => ({ ...p, ratio: contrast(p.text, p.ground) })).filter((p) => p.ratio < p.need)
      .map((p) => `${p.sel}: ${p.ratio.toFixed(2)} < ${p.need}`);
    expect(short).toEqual([]);
  });
  it("the title's words read against the painted sky behind them", () => {
    for (let f = TITLE_TEXT_BAND[0]; f <= TITLE_TEXT_BAND[1]; f += 0.05) expect(contrast(CLOTH, [...titleSkyAt(f), 1] as RGBA), String(f)).toBeGreaterThanOrEqual(4.5);
  });
  it("badges and the focus ring are at least 3:1 against the cloth", () => {
    for (const mark of ["attested", "inferred", "invented"] as const) {
      const svg = badgeSvg(mark);
      const best = Math.max(...[...svg.matchAll(/stroke="(rgba\([^)]*\))"(?: stroke-opacity="([\d.]+)")?/g)].map((m) => {
        const [r, g, b, a] = m[1].slice(5, -1).split(",").map(Number);
        return contrast(over([r, g, b, a * Number(m[2] ?? 1)], CLOTH), CLOTH);
      }));
      expect(best, mark).toBeGreaterThanOrEqual(3);
    }
    // focus: the lamp ring with an ink inner ring; one of the two shows on every ground
    for (const g of [CLOTH, hex(TOKENS.whitewash), hex(TOKENS.madder), hex(TOKENS.night), hex(TOKENS["clay-tablet"])]) {
      expect(Math.max(contrast(hex(TOKENS.lamp), g), contrast(INK, g))).toBeGreaterThanOrEqual(3);
    }
  });
});
