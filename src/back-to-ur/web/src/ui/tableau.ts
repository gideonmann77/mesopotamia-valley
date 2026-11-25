// Side-view tableaux for the court frieze, the combat stage, the rites and the death scene
// (docs/client/README.md §5.10–§5.13): the map's own figures (figures/people.ts, recorded to SVG
// through figures/svgctx.ts, as the dialogue portraits are) set before backdrops drawn here from
// palette tokens. Every backdrop is fixed: nothing in it depends on the game's hidden state (§8).
// Units are figure units (a standing adult is about 40 tall); `FIG_SCALE` px per unit on screen.

import { drawFigure, type Pose } from "../figures/people.ts";
import { figureSpec, type FigureSpec } from "../figures/spec.ts";
import { SvgCtx } from "../figures/svgctx.ts";
import { alpha, mix, tok, type Colour, type TokenName } from "../palette.ts";
import { rngFor } from "../rng.ts";
import { Pen, type Ctx2D } from "../tiles/pen.ts";

export const FIG_SCALE = 4;

export interface Fig { spec: FigureSpec; x: number; y: number; pose?: Partial<Pose>; cls?: string; label?: string }

const REST: Pose = { dir: 1, back: false, walk: null, gesture: 0, shift: 0, contrast: 1 };

/** One figure as an SVG group (its own recording, so it can be moved on its own). */
export function figureG(f: Fig): string {
  const ctx = new SvgCtx();
  const pen = new Pen(ctx as unknown as Ctx2D, FIG_SCALE, 2);
  drawFigure(pen, f.spec, f.x, f.y, { ...REST, ...f.pose });
  const inner = ctx.svg("0 0 1 1").replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  const aria = f.label ? ` role="img" aria-label="${f.label.replace(/"/g, "&quot;")}"` : "";
  return `<g class="fig ${f.cls ?? ""}" style="transform-origin:${f.x}px ${f.y}px; transform-box: view-box"${aria}>${inner}</g>`;
}

/** The player's figure: a free man of the merchant class, as on the map. */
export const playerSpec = (): FigureSpec => ({ ...figureSpec({ id: "player", role: "merchant", sex: "m", class: "awilum" }), cloth: "wool-cream", trim: "madder", head: "turban", carry: "none" });
export const personSpec = (p: { id: string; role: string; sex: "m" | "f"; class: string } | null, fallbackRole = "townsman"): FigureSpec =>
  figureSpec(p ?? { id: `anon:${fallbackRole}`, role: fallbackRole, sex: "m", class: "free" });

export function tableau(w: number, h: number, backdrop: string, figs: Fig[], label: string, extra = ""): string {
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label.replace(/"/g, "&quot;")}" preserveAspectRatio="xMidYMax meet">${backdrop}${figs.map(figureG).join("")}${extra}</svg>`;
}

// ---------------------------------------------------------------------------------------------
// Backdrops. Each is a frieze in three planes, like a terracotta plaque in low relief: a banded
// sky (flat bands, no gradient), a hazed far plane (rooftops, palms, the ziggurat's mass), and
// the setting itself lit from the left (lit faces, shade faces, a cast shadow on the ground),
// with a little life (doves, a jar, a ladder). Fixed: every variation below comes from a
// constant seed, never from the game.

const col = (t: TokenName | Colour) => (typeof t === "string" ? tok(t) : t);
const f = (t: TokenName | Colour) => col(t).css();
const ol = (t: TokenName | Colour, k = 0.5) => mix(col(t), tok("bitumen"), k).css();
const P = (d: string, fill: TokenName | Colour, sw = 0.5, k = 0.5) => `<path d="${d}" fill="${f(fill)}" stroke="${ol(fill, k)}" stroke-width="${sw}" stroke-linejoin="round"/>`;
const F = (d: string, fill: TokenName | Colour) => `<path d="${d}" fill="${f(fill)}"/>`;
const L = (d: string, stroke: TokenName | Colour, sw = 0.5, a = 1) => `<path d="${d}" fill="none" stroke="${alpha(col(stroke), a).css()}" stroke-width="${sw}" stroke-linecap="round"/>`;
const A = (d: string, fill: TokenName | Colour, a: number) => `<path d="${d}" fill="${alpha(col(fill), a).css()}"/>`;

export type SkyTone = "day" | "dawn" | "dusk" | "night" | "inside";

/** Flat sky bands from the top down to the horizon, then the far haze. */
function sky(w: number, horizon: number, tone0: SkyTone): string {
  // a place card drawn at another watch than day swaps the day sky for that watch's sky
  const tone = tone0 === "day" && skyOverride ? skyOverride : tone0;
  const sets: Record<SkyTone, Colour[]> = {
    day: [mix(tok("sky-haze"), tok("dawn"), 0.35), tok("sky-haze"), mix(tok("sky-haze"), tok("wool-cream"), 0.45), mix(tok("wool-cream"), tok("dust"), 0.35)],
    dawn: [mix(tok("dawn"), tok("moon"), 0.25), tok("dawn"), mix(tok("dawn"), tok("wool-cream"), 0.45), mix(tok("wool-cream"), tok("lamp"), 0.25)],
    dusk: [mix(tok("night"), tok("moon"), 0.5), mix(tok("moon"), tok("dawn"), 0.45), mix(tok("dawn"), tok("madder"), 0.3), mix(tok("ochre"), tok("madder"), 0.35)],
    night: [tok("night"), mix(tok("night"), tok("moon"), 0.45), mix(tok("night"), tok("moon"), 0.7), mix(tok("moon"), tok("dawn"), 0.25)],
    inside: [mix(tok("whitewash-smoked"), tok("bitumen"), 0.3), mix(tok("whitewash-smoked"), tok("bitumen"), 0.2), mix(tok("whitewash-smoked"), tok("bitumen"), 0.12), mix(tok("whitewash-smoked"), tok("bitumen"), 0.06)],
  };
  const bands = sets[tone];
  const hs = [0.34, 0.28, 0.22, 0.16];
  let y = 0, s = "";
  bands.forEach((b, i) => {
    const hh = horizon * hs[i];
    s += `<rect x="${-w}" y="${y.toFixed(2)}" width="${3 * w}" height="${(hh + 0.6).toFixed(2)}" fill="${b.css()}"/>`;
    y += hh;
  });
  return s;
}

/** A date palm in silhouette (far plane) or drawn (near), trunk base at (x, y). */
export function palmSil(x: number, y: number, hgt: number, lean: number, tone: Colour, frond?: Colour): string {
  const top = { x: x + lean, y: y - hgt };
  let s = `<path d="M${x - 1.1} ${y}Q${x + lean * 0.3} ${y - hgt * 0.5} ${top.x - 0.6} ${top.y}h1.2Q${x + lean * 0.3 + 1} ${y - hgt * 0.5} ${x + 1.1} ${y}z" fill="${tone.css()}"/>`;
  const fr = frond ?? tone;
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.05 + (i / 8) * 0.9) + (i % 2 ? 0.08 : -0.05);
    const len = hgt * (0.32 + (i % 3) * 0.05);
    const ex = top.x - Math.cos(a) * len, ey = top.y - Math.sin(a) * len * 0.55 + len * 0.42;
    const mx = top.x - Math.cos(a) * len * 0.5, my = top.y - Math.sin(a) * len * 0.75;
    s += `<path d="M${top.x} ${top.y}Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}Q${(mx + 0.6).toFixed(1)} ${(my + 1.6).toFixed(1)} ${top.x} ${top.y + 0.8}z" fill="${fr.css()}"/>`;
  }
  return s;
}

/** The far plane: flat roofs with parapets, palms and, if asked, the ziggurat's stepped mass. */
function farCity(w: number, base: number, tone: Colour, seed: string, zig: number | null = null): string {
  const r = rngFor(`tableau-far:${seed}`);
  const dark = mix(tone, tok("bitumen"), 0.12);
  let s = "";
  if (zig !== null) {
    const zt = mix(tone, tok("bitumen"), 0.08);
    s += F(`M${zig - 36} ${base}V${base - 12}H${zig - 26}V${base - 21}H${zig - 16}V${base - 28}H${zig + 16}V${base - 21}H${zig + 26}V${base - 12}H${zig + 36}V${base}Z`, zt);
    s += F(`M${zig - 5} ${base - 28}v-5h10v5z`, mix(zt, tok("sky-haze"), 0.3));
    s += A(`M${zig - 3} ${base}L${zig - 2} ${base - 28}h4L${zig + 3} ${base}z`, tok("wool-cream"), 0.12);
  }
  let x = -w;
  while (x < 2 * w) {
    const bw = 8 + r() * 14, bh = 4 + r() * 7;
    s += F(`M${x.toFixed(1)} ${base}V${(base - bh).toFixed(1)}h${bw.toFixed(1)}V${base}z`, r() < 0.5 ? tone : dark);
    if (r() < 0.25) s += palmSil(x + bw * 0.6, base - bh + 1, 10 + r() * 8, (r() - 0.5) * 4, mix(tone, tok("palm-green"), 0.25));
    x += bw - 0.5;
  }
  return s;
}

/** Ground from y down: a far strip, the middle earth, a darker near band and a few marks. */
function earth(w: number, h: number, y: number, t: TokenName | Colour = "earth-trodden", seed = "g"): string {
  const base = col(t);
  const r = rngFor(`tableau-earth:${seed}`);
  let s = `<rect x="${-w}" y="${y}" width="${3 * w}" height="${h - y}" fill="${base.css()}"/>`;
  s += `<rect x="${-w}" y="${y}" width="${3 * w}" height="${((h - y) * 0.28).toFixed(2)}" fill="${mix(base, tok("dust"), 0.25).css()}"/>`;
  s += `<rect x="${-w}" y="${(y + (h - y) * 0.72).toFixed(2)}" width="${3 * w}" height="${((h - y) * 0.28 + 1).toFixed(2)}" fill="${mix(base, tok("mudbrick-deep"), 0.25).css()}"/>`;
  s += L(`M${-w} ${y}H${2 * w}`, mix(base, tok("bitumen"), 0.5), 0.5);
  for (let i = 0; i < Math.round(w / 3); i++) {
    const mx = -w + r() * 3 * w, my = y + 1.5 + r() * (h - y - 2.5);
    const kind = r();
    s += kind < 0.4 ? F(`M${mx.toFixed(1)} ${my.toFixed(1)}l1.6 -.5l.6 .9l-1.5 .5z`, "terracotta")
      : kind < 0.7 ? L(`M${mx.toFixed(1)} ${my.toFixed(1)}l2.2 -.4`, "reed-dry", 0.4)
      : A(`M${mx.toFixed(1)} ${my.toFixed(1)}a1.4 .5 0 1 0 2.8 0a1.4 .5 0 1 0 -2.8 0z`, "mudbrick-deep", 0.35);
  }
  return s;
}

/** A dove at rest (two strokes and a body). */
const dove = (x: number, y: number, dir = 1) => P(`M${x} ${y}q${dir * 2} -2.2 ${dir * 4} -.6l${dir * 1} -.8l${dir * .2} 1q${-dir * 1.4} 1.6 ${-dir * 4.2} 1.3z`, mix(tok("whitewash"), tok("dawn"), 0.35), 0.3);

/** A crescent standard of the moon god on a pole, with madder ribbons; base at (x, y). */
function standard(x: number, y: number, hgt: number, ribbons = true): string {
  const top = y - hgt;
  return F(`M${x - 2.2} ${y}h4.4l-.8 -3h-2.8z`, "bitumen")
    + P(`M${x - 0.6} ${y - 3}V${top + 4}h1.2V${y - 3}z`, "palm-trunk", 0.3)
    + (ribbons ? L(`M${x + 0.6} ${top + 6}q3 4 1 9M${x + 0.6} ${top + 6}q4.5 2 4 8`, "madder", 0.7) : "")
    + P(`M${x - 5.5} ${top}a5.5 5.5 0 0 0 11 0a4.2 4.2 0 0 1 -11 0z`, "copper", 0.4)
    + `<circle cx="${x}" cy="${top + 4.6}" r="1.1" fill="${f("copper")}" stroke="${ol("copper")}" stroke-width=".3"/>`;
}

/** A baked-brick band: courses of alternating header and stretcher, `rows` high. */
function brickBand(x0: number, x1: number, y0: number, rows: number, rh = 1.6): string {
  let s = F(`M${x0} ${y0}H${x1}V${y0 + rows * rh}H${x0}Z`, "baked-brick");
  for (let i = 1; i < rows; i++) s += L(`M${x0} ${y0 + i * rh}H${x1}`, "baked-brick-plum", 0.25, 0.8);
  for (let i = 0; i < rows; i++) {
    const off = i % 2 ? 1.6 : 0;
    for (let x = x0 + off; x < x1; x += 3.2) s += L(`M${x.toFixed(1)} ${y0 + i * rh}v${rh}`, "baked-brick-plum", 0.2, 0.6);
  }
  return s;
}

/** Shallow buttress-and-recess rhythm on a façade from x0 to x1, lit from the left. */
function recesses(x0: number, x1: number, top: number, bot: number, step: number, face: Colour): string {
  let s = "";
  for (let x = x0 + step * 0.5; x < x1 - step * 0.3; x += step) {
    s += F(`M${x.toFixed(1)} ${top}h${(step * 0.4).toFixed(1)}V${bot}h${(-step * 0.4).toFixed(1)}z`, mix(face, tok("bitumen"), 0.13));
    s += F(`M${x.toFixed(1)} ${top}h${(step * 0.12).toFixed(1)}V${bot}h${(-step * 0.12).toFixed(1)}z`, mix(face, tok("bitumen"), 0.26));
  }
  return s;
}

/** The temple gate of the oath, the Gate of Nanna: a buttressed whitewashed façade on a baked-brick
 *  footing, twin towers, a deep arched door with stepped reveals and steps up to it, the god's
 *  crescent standards either side, the ziggurat's mass beyond. */
export function gateBackdrop(w: number, h: number, gy: number): string {
  const cx = w / 2;
  const face = mix(tok("whitewash"), tok("mudbrick"), 0.35), shade = mix(face, tok("bitumen"), 0.2);
  let s = sky(w, gy - 18, "day");
  s += farCity(w, gy - 18, mix(tok("sky-haze"), tok("mudbrick"), 0.5), "gate", w - 22);
  // terrace wall of the precinct receding either side
  s += F(`M${-w} ${gy}V${gy - 26}H${2 * w}V${gy}Z`, mix(tok("mudbrick"), tok("dawn"), 0.2));
  s += recesses(-w, 2 * w, gy - 25, gy - 3, 9, mix(tok("mudbrick"), tok("dawn"), 0.2));
  s += L(`M${-w} ${gy - 26}H${2 * w}`, mix(tok("mudbrick"), tok("bitumen"), 0.45), 0.6);
  // the façade
  const fx0 = cx - 62, fx1 = cx + 62, ft = gy - 54;
  s += A(`M${fx1} ${gy}l10 0l-6 -${gy - ft - 6}h-4z`, "bitumen", 0.18);
  s += P(`M${fx0} ${gy}V${ft}H${fx1}V${gy}Z`, face, 0.6);
  s += recesses(fx0, fx1, ft + 4, gy - 9, 10.4, face);
  s += F(`M${fx0} ${ft}H${fx1}v2.4H${fx0}z`, shade);
  s += brickBand(fx0, fx1, gy - 9, 5, 1.8);
  // towers
  for (const [tx, tw] of [[cx - 30, 16], [cx + 14, 16]] as const) {
    s += P(`M${tx} ${gy}V${gy - 72}h${tw}V${gy}Z`, face, 0.6);
    s += F(`M${tx + tw * 0.62} ${gy - 72}h${tw * 0.38}V${gy}h${-tw * 0.38}z`, shade);
    s += F(`M${tx - 1} ${gy - 72}h${tw + 2}v2.6h${-tw - 2}z`, mix(face, tok("bitumen"), 0.3));
    s += brickBand(tx, tx + tw, gy - 9, 5, 1.8);
    s += F(`M${tx + 4} ${gy - 60}h2.4v8h-2.4z`, mix(face, tok("bitumen"), 0.45));
  }
  // the door: stepped reveals into the dark, steps up to it
  const dt = gy - 40;
  s += P(`M${cx - 14} ${gy - 4}V${dt + 8}Q${cx} ${dt - 4} ${cx + 14} ${dt + 8}V${gy - 4}Z`, shade, 0.5);
  s += F(`M${cx - 11} ${gy - 4}V${dt + 9}Q${cx} ${dt} ${cx + 11} ${dt + 9}V${gy - 4}Z`, mix(shade, tok("bitumen"), 0.3));
  s += F(`M${cx - 8} ${gy - 4}V${dt + 10}Q${cx} ${dt + 3} ${cx + 8} ${dt + 10}V${gy - 4}Z`, "bitumen");
  s += F(`M${cx - 8} ${gy - 4}V${dt + 10}l3 1V${gy - 4}z`, mix(tok("poplar"), tok("bitumen"), 0.35));
  s += P(`M${cx - 18} ${gy}v-2.2h36V${gy}Z`, "baked-brick", 0.4) + P(`M${cx - 15} ${gy - 2.2}v-2h30v2Z`, "baked-brick-pale", 0.4);
  // the emblem poles before the towers, and the crescent over the door
  s += standard(cx - 36, gy + 1, 58) + standard(cx + 36, gy + 1, 58);
  s += P(`M${cx - 4} ${dt - 6}a4 4 0 0 0 8 0a3 3 0 0 1 -8 0z`, "copper", 0.4);
  // life: doves on the parapet, a jar by the step
  s += dove(cx - 50, ft - 0.2) + dove(cx - 44, ft - 0.2, -1) + dove(cx + 22, gy - 72.2);
  s += P(`M${cx + 21} ${gy}q-3 -1 -2.6 -4q.4 -3 2.2 -3.4v-1h2.8v1q1.8 .4 2.2 3.4q.4 3 -2.6 4z`, "terracotta", 0.4);
  return s + earth(w, h, gy, "earth-trodden", "gate") + A(`M${fx0 + 8} ${gy}h${fx1 - fx0 + 4}l-3 2.4H${fx0 + 4}z`, "bitumen", 0.16);
}

/** The judges' bench in a temple courtyard: a reed awning on palm posts over a baked-brick bench,
 *  the court's whitewashed wall with its rhythm behind, a palm over the wall, the crescent. */
export function benchBackdrop(w: number, h: number, gy: number): string {
  const cx = w / 2;
  const wall = mix(tok("whitewash"), tok("mudbrick"), 0.25);
  let s = sky(w, gy - 44, "day");
  s += farCity(w, gy - 44, mix(tok("sky-haze"), tok("mudbrick"), 0.5), "bench", 40);
  s += palmSil(w - 26, gy - 44, 26, -3, tok("palm-trunk"), tok("palm-green")) + palmSil(18, gy - 44, 22, 3, tok("palm-trunk"), mix(tok("palm-green"), tok("reed-green"), 0.3));
  s += P(`M${-w} ${gy}V${gy - 46}H${2 * w}V${gy}Z`, wall, 0.5);
  s += recesses(-w, 2 * w, gy - 42, gy - 8, 12, wall);
  s += F(`M${-w} ${gy - 46}H${2 * w}v2.4H${-w}z`, mix(wall, tok("bitumen"), 0.22));
  s += brickBand(-w, 2 * w, gy - 8, 4, 2);
  // the awning and its shadow
  s += A(`M${cx - 58} ${gy - 44}h116l8 44h-132z`, "bitumen", 0.1);
  s += P(`M${cx - 62} ${gy - 52}h124l-6 -7h-112z`, "reed-dry", 0.5);
  for (let x = cx - 56; x < cx + 58; x += 4) s += L(`M${x} ${gy - 52}l${(x - cx) * 0.05} -6.6`, mix(tok("reed-dry"), tok("bitumen"), 0.35), 0.35);
  s += L(`M${cx - 62} ${gy - 52}h124`, mix(tok("reed-dry"), tok("bitumen"), 0.5), 0.8);
  s += P(`M${cx - 57} ${gy - 52}h2.2V${gy}h-2.2zM${cx + 55} ${gy - 52}h2.2V${gy}h-2.2z`, "palm-trunk", 0.4);
  s += P(`M${cx - 46} ${gy}v-11h92v11z`, "baked-brick", 0.5) + F(`M${cx - 46} ${gy - 11}h92v1.6h-92z`, "baked-brick-pale");
  s += dove(cx - 40, gy - 59.2) + dove(14, gy - 46.2, -1);
  return s + earth(w, h, gy, "baked-brick-pale", "bench");
}

/** A lane between house walls (combat, death): two house fronts of different height and tone with
 *  baked footings, a gap where the lane turns and the city shows beyond, a ladder and a mat on a
 *  roof, a water jar and a refuse heap; dusk when `dusk`, with the door closed and a lamp's glow. */
export function laneBackdrop(w: number, h: number, gy: number, dusk = false, door = true): string {
  const dim = (c: Colour) => (dusk ? mix(c, tok("moon"), 0.38) : c);
  const wallA = dim(tok("mudbrick")), wallB = dim(mix(tok("whitewash-smoked"), tok("mudbrick"), 0.4));
  let s = sky(w, gy - 30, dusk ? "dusk" : "day");
  s += farCity(w, gy - 30, dusk ? mix(tok("night"), tok("moon"), 0.75) : mix(tok("sky-haze"), tok("mudbrick"), 0.5), "lane", w * 0.66);
  const gap0 = w * 0.6, gap1 = w * 0.72;
  // the far lane seen through the gap: a lit end wall
  s += F(`M${gap0} ${gy}V${gy - 34}H${gap1}V${gy}Z`, dim(mix(tok("mudbrick"), tok("dust"), 0.35)));
  s += F(`M${gap0} ${gy}V${gy - 34}h3V${gy}Z`, dim(mix(tok("mudbrick"), tok("bitumen"), 0.25)));
  // house A (left, taller) and house B (right)
  const aTop = gy - 52, bTop = gy - 44;
  s += P(`M${-w} ${gy}V${aTop}Q${gap0 * 0.5} ${aTop - 1.2} ${gap0} ${aTop + 0.6}V${gy}Z`, wallA, 0.6);
  s += F(`M${-w} ${aTop}Q${gap0 * 0.5} ${aTop - 1.2} ${gap0} ${aTop + 0.6}v2.4H${-w}z`, mix(wallA, tok("bitumen"), 0.2));
  s += F(`M${gap0 - 5} ${aTop + 0.6}h5V${gy}h-5z`, mix(wallA, tok("bitumen"), 0.14));
  s += P(`M${gap1} ${gy}V${bTop}H${2 * w}V${gy}Z`, wallB, 0.6);
  s += F(`M${gap1} ${bTop}H${2 * w}v2.2H${gap1}z`, mix(wallB, tok("bitumen"), 0.2));
  s += brickBand(-w, gap0, gy - 7, 4, 1.75) + brickBand(gap1, 2 * w, gy - 5, 3, 1.75);
  // rain streaks and plaster patches
  const r = rngFor("tableau-lane");
  for (let i = 0; i < 14; i++) {
    const x = r() * w;
    if (x > gap0 - 2 && x < gap1 + 2) continue;
    const top = x < gap0 ? aTop + 3 : bTop + 3;
    s += L(`M${x.toFixed(1)} ${top}v${(6 + r() * 12).toFixed(1)}`, mix(wallA, tok("bitumen"), 0.35), 0.5, 0.35);
  }
  s += A(`M${w * 0.14} ${gy - 30}q6 -3 12 0q2 6 -3 8q-8 1 -9 -8z`, mix(tok("mudbrick"), tok("dust"), 0.5), dusk ? 0.3 : 0.6);
  // roof things: a ladder head, a mat over the parapet
  s += L(`M${w * 0.3} ${aTop + 1}l1.5 -9M${w * 0.3 + 4} ${aTop + 1}l1.5 -9M${w * 0.3 + 0.4} ${aTop - 1.6}h4M${w * 0.3 + 0.9} ${aTop - 4.6}h4M${w * 0.3 + 1.3} ${aTop - 7.4}h4`, dim(tok("poplar")), 0.7);
  s += P(`M${w * 0.82} ${bTop}h14v7h-14z`, dim(tok("reed-dry")), 0.4);
  for (let x = w * 0.82 + 2; x < w * 0.82 + 14; x += 2.4) s += L(`M${x.toFixed(1)} ${bTop}v7`, dim(mix(tok("reed-dry"), tok("bitumen"), 0.3)), 0.3);
  // the door (arched, poplar, pivot side), with a lamp's line under it at dusk
  if (door) {
    const dx = w * 0.42, dtop = gy - 30;
    s += P(`M${dx - 1.5} ${gy}V${dtop + 5}q9.5 -9 19 0V${gy}z`, mix(wallA, tok("bitumen"), 0.3), 0.5);
    s += P(`M${dx} ${gy}V${dtop + 5.5}q8 -7.5 16 0V${gy}z`, dim(mix(tok("poplar"), tok("bitumen"), 0.15)), 0.6);
    s += L(`M${dx + 8} ${dtop + 1.5}V${gy}M${dx + 2} ${gy - 14}h3`, mix(tok("poplar"), tok("bitumen"), 0.55), 0.5);
    s += F(`M${dx - 3} ${gy}h22v-1.4h-22z`, dim(tok("baked-brick")));
    if (dusk) s += F(`M${dx + 1} ${gy - 1.4}h14v-.8h-14z`, "lamp");
  } else {
    // a wayside niche with a guardian figure painted red
    const nx = w * 0.46;
    s += F(`M${nx} ${gy - 18}v-10q4 -4 8 0v10z`, mix(wallA, tok("bitumen"), 0.35));
    s += P(`M${nx + 2.6} ${gy - 18}v-6q1.4 -2.2 2.8 0v6z`, "madder", 0.3);
  }
  // a water jar on a stand, a refuse heap against the wall
  s += P(`M${w * 0.07} ${gy}q-3.4 -1 -3 -5q.5 -3.4 2.6 -4v-1.2h3.4v1.2q2 .6 2.6 4q.4 4 -3 5z`, dim(tok("terracotta")), 0.4);
  s += P(`M${w * 0.88} ${gy}q4 -5 9 -4.6q5 .4 8 4.6z`, dim(mix(tok("mud-wet"), tok("reed-dry"), 0.3)), 0.4);
  s += F(`M${w * 0.9} ${gy - 2}l1.8 -.6l.5 1z`, "terracotta") + L(`M${w * 0.93} ${gy - 2.4}l2.4 -.8`, "reed-dry", 0.4);
  if (!dusk) s += dove(w * 0.2, aTop - 0.6) + dove(w * 0.86, bTop - 0.4, -1);
  s += earth(w, h, gy, dim(tok("earth-trodden")), dusk ? "lane-dusk" : "lane");
  s += A(`M${-w} ${gy}H${gap0 + 6}l-3 3H${-w}z`, "bitumen", 0.14);
  if (dusk) s += `<rect x="${-w}" width="${3 * w}" height="${h}" fill="${alpha(tok("night"), 0.25).css()}"/>`;
  return s;
}

/** The altar close-up of an offering: inside a corner chapel, whitewash greyed by smoke, light
 *  falling through the door from the left across a reed-mat floor, a stepped mudbrick altar with
 *  two lamps before the god's niche (a still silhouette), clay plaques on the wall, an incense
 *  stand. Identical in every game. */
export function altarBackdrop(w: number, h: number, gy: number): string {
  const cx = w / 2;
  const wall = mix(tok("whitewash-smoked"), tok("mudbrick"), 0.25);
  let s = `<rect x="${-w}" width="${3 * w}" height="${gy}" fill="${wall.css()}"/>`;
  // the side wall in perspective at the left, with the door and the light it lets in
  s += F(`M${-w} 0H0L26 14V${gy - 14}L0 ${gy}H${-w}Z`, mix(wall, tok("bitumen"), 0.2));
  s += F(`M7 ${gy - 6}V${gy - 50}q5 -6 10 -4V${gy - 11}Z`, mix(tok("dust"), tok("wool-cream"), 0.4));
  s += A(`M17 ${gy - 11}L${cx - 2} ${gy - 2}L${cx + 18} ${h}H4Z`, "wool-cream", 0.22);
  s += A(`M17 ${gy - 54}L60 ${gy - 30}L58 ${gy - 6}L17 ${gy - 11}Z`, "wool-cream", 0.12);
  // the back wall: smoke-darkened band at the top, plaster seams
  s += `<rect x="26" y="0" width="${2 * w}" height="12" fill="${mix(wall, tok("bitumen"), 0.12).css()}"/>`;
  s += L(`M26 14H${2 * w}`, mix(wall, tok("bitumen"), 0.3), 0.5);
  // the god's niche: three stepped frames, the figure a still dark silhouette
  const nt = gy - 82;
  s += F(`M${cx - 26} ${gy - 28}V${nt + 14}Q${cx} ${nt - 6} ${cx + 26} ${nt + 14}V${gy - 28}Z`, mix(wall, tok("bitumen"), 0.14));
  s += F(`M${cx - 20} ${gy - 28}V${nt + 16}Q${cx} ${nt} ${cx + 20} ${nt + 16}V${gy - 28}Z`, mix(wall, tok("bitumen"), 0.3));
  s += F(`M${cx - 14} ${gy - 28}V${nt + 18}Q${cx} ${nt + 6} ${cx + 14} ${nt + 18}V${gy - 28}Z`, mix(wall, tok("bitumen"), 0.48));
  s += F(`M${cx - 6} ${gy - 30}l1.5 -18q-3 -6 3 -9q2.4 -4 3 0q6 3 3 9l1.5 18z`, mix(tok("poplar"), tok("bitumen"), 0.6));
  s += P(`M${cx - 4} ${nt + 12}a4 4 0 0 0 8 0a3 3 0 0 1 -8 0z`, "copper", 0.3);
  // clay plaques on the wall
  for (const px of [cx - 52, cx + 44]) s += P(`M${px} ${gy - 66}h9v13h-9z`, "terracotta", 0.4) + F(`M${px + 3} ${gy - 55}v-7q1.5 -3 3 0v7z`, mix(tok("terracotta"), tok("bitumen"), 0.3));
  // the altar: two steps of plastered mudbrick
  s += A(`M${cx + 30} ${gy}l14 0l-12 -30h-2z`, "bitumen", 0.16);
  s += P(`M${cx - 30} ${gy}V${gy - 18}H${cx + 30}V${gy}Z`, "mudbrick", 0.6);
  s += F(`M${cx + 18} ${gy - 18}h12V${gy}h-12z`, "mudbrick-shade");
  s += P(`M${cx - 24} ${gy - 18}V${gy - 30}H${cx + 24}V${gy - 18}Z`, mix(tok("mudbrick"), tok("whitewash"), 0.3), 0.6);
  s += F(`M${cx + 15} ${gy - 30}h9v12h-9z`, mix(tok("mudbrick-shade"), tok("whitewash"), 0.2));
  s += F(`M${cx - 26} ${gy - 30}h52v1.8h-52z`, "mudbrick-deep");
  s += brickBand(cx - 30, cx + 30, gy - 5, 3, 1.6);
  // two lamps on the altar, their glow on the niche
  for (const lx of [cx - 19, cx + 17]) {
    s += A(`M${lx - 9} ${gy - 33}a9 9 0 1 0 18 0a9 9 0 1 0 -18 0z`, "lamp", 0.14);
    s += P(`M${lx - 3.4} ${gy - 30}q3.4 2.4 6.8 0l1.6 -1.4h-10z`, "terracotta", 0.3);
    s += F(`M${lx + 2.4} ${gy - 31.4}q1.4 -4.4 -.4 -6.4q2.6 2.4 1.6 6.4z`, "lamp");
  }
  // the reed-mat floor
  s += `<rect x="${-w}" y="${gy}" width="${3 * w}" height="${h - gy}" fill="${f("reed-dry")}"/>`;
  for (let x = -w; x < 2 * w; x += 5) s += L(`M${x} ${gy}l${(x - cx) * 0.18} ${h - gy}`, mix(tok("reed-dry"), tok("bitumen"), 0.25), 0.35);
  for (let y = gy + 2.5; y < h; y += 2.5) s += L(`M${-w} ${y}H${2 * w}`, mix(tok("reed-dry"), tok("bitumen"), 0.18), 0.25);
  s += L(`M${-w} ${gy}H${2 * w}`, mix(tok("reed-dry"), tok("bitumen"), 0.5), 0.6);
  // the incense stand (terracotta, a bowl on a tall foot)
  s += P(`M${cx + 39} ${gy}l1.2 -21h1.6l1.2 21z`, "terracotta", 0.4) + P(`M${cx + 35} ${gy - 23}h10l-1.4 2.4h-7.2z`, "terracotta", 0.4);
  s += A(`M${cx + 40} ${gy - 23}m-3 0a3 .9 0 1 0 6 0a3 .9 0 1 0 -6 0z`, "lamp", 0.5);
  return s;
}

/** Smoke rising from the incense stand in a fixed loop (CSS animates `.smoke`). */
export function smoke(x: number, y: number): string {
  let s = "";
  for (let i = 0; i < 3; i++) s += `<path class="smoke s${i}" d="M${x} ${y}q-4 -8 0 -16t0 -16" fill="none" stroke="${alpha(tok("whitewash"), 0.65).css()}" stroke-width="1.6" stroke-linecap="round"/>`;
  return s;
}

/** The night sky over a roof for the dream: banded night, fixed stars, the crescent, the parapet of
 *  the roof the dreamer sleeps on, and the sleeper under a wool blanket on a mat. */
export function dreamBackdrop(w: number, h: number, gy: number): string {
  let s = sky(w, gy, "night");
  s += `<rect x="${-w}" y="${gy}" width="${3 * w}" height="${h - gy}" fill="${mix(tok("night"), tok("mudbrick"), 0.22).css()}"/>`;
  const r = rngFor("tableau-stars");
  for (let i = 0; i < 120; i++) {
    const x = -w + r() * 3 * w, y = r() * (gy - 26), big = r() < 0.15;
    s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${big ? 0.75 : 0.4}" fill="${alpha(tok("wool-cream"), big ? 0.9 : 0.55 + r() * 0.3).css()}"/>`;
  }
  s += P(`M${w * 0.82} 14a7 7 0 1 0 6 11a6 6 0 1 1 -6 -11z`, mix(tok("wool-cream"), tok("lamp"), 0.15), 0.3, 0.2);
  // the far rooftops and the ziggurat in moonlight
  s += farCity(w, gy - 14, mix(tok("night"), tok("moon"), 0.55), "dream", w * 0.22);
  // the roof's parapet and mud floor
  const roof = mix(tok("mudbrick"), tok("moon"), 0.55);
  s += P(`M${-w} ${gy - 14}H${2 * w}V${gy}H${-w}Z`, mix(roof, tok("night"), 0.25), 0.4);
  s += F(`M${-w} ${gy - 14}H${2 * w}v2H${-w}z`, mix(roof, tok("wool-cream"), 0.12));
  s += `<rect x="${-w}" y="${gy}" width="${3 * w}" height="${h - gy}" fill="${roof.css()}"/>`;
  // the sleeper on his mat (drawn at 1.5x about his mat)
  const sx = w * 0.5, sy = gy + 7;
  let z = "";
  z += P(`M${sx - 34} ${sy + 3}h68l-3 -4h-62z`, mix(tok("reed-dry"), tok("moon"), 0.45), 0.4);
  z += P(`M${sx - 24} ${sy}q2 -7 16 -7q18 -1 34 3q4 2 1 4z`, mix(tok("wool-brown"), tok("moon"), 0.35), 0.4);
  z += L(`M${sx - 14} ${sy - 4}q12 -2 26 1`, mix(tok("wool-brown"), tok("bitumen"), 0.4), 0.4);
  z += P(`M${sx - 31} ${sy - 1}a4.2 3.6 0 1 0 8.4 0a4.2 3.6 0 1 0 -8.4 0z`, mix(tok("terracotta"), tok("moon"), 0.45), 0.4);
  z += F(`M${sx - 31} ${sy - 1.6}q2 -4 7 -2.6l-.4 2.6z`, mix(tok("bitumen"), tok("moon"), 0.25));
  // a lamp gone out and a jar by the head
  z += P(`M${sx - 44} ${sy + 3}q-3 -1 -2.6 -4.4q.4 -3 2.4 -3.6v-1h2.6v1q2 .6 2.4 3.6q.4 3.4 -2.6 4.4z`, mix(tok("terracotta"), tok("moon"), 0.45), 0.4);
  s += `<g transform="translate(${sx} ${sy}) scale(1.5) translate(${-sx} ${-sy})">${z}</g>`;
  return s;
}

/**
 * The epilogue's one picture (§5.13): Ur at dawn, emptied. The far city with its ziggurat against
 * a low dawn, smoke standing on the horizon, an empty road, and far off a last few people walking
 * away with bundles on their heads. Fixed: it is the same in every game.
 */
export function emptiedCity(w: number, h: number): string {
  const gy = Math.round(h * 0.66);
  let s = sky(w, gy, "dawn");
  // a low sun just under the horizon
  s += `<circle cx="${w * 0.78}" cy="${gy - 2}" r="9" fill="${alpha(tok("lamp"), 0.55).css()}"/>`;
  s += `<circle cx="${w * 0.78}" cy="${gy - 2}" r="5.5" fill="${mix(tok("lamp"), tok("wool-cream"), 0.4).css()}"/>`;
  const tone = mix(tok("dawn"), tok("mudbrick-deep"), 0.55);
  s += farCity(w, gy, tone, "emptied", w * 0.34);
  // smoke standing straight up in the still air
  for (const [x, hh] of [[w * 0.18, 30], [w * 0.52, 22], [w * 0.62, 36]] as const) {
    s += `<path d="M${x} ${gy - 6}c-3 -${hh * 0.3} 4 -${hh * 0.5} 0 -${hh * 0.75}s3 -${hh * 0.3} -1 -${hh * 0.45}" fill="none" stroke="${alpha(mix(tok("whitewash-smoked"), tok("dawn"), 0.3), 0.7).css()}" stroke-width="${(2.6).toFixed(1)}" stroke-linecap="round"/>`;
  }
  s += earth(w, h, gy, mix(tok("earth-trodden"), tok("dawn"), 0.2), "emptied");
  // the road, narrowing toward the far gap
  s += F(`M${w * 0.3} ${h}L${w * 0.47} ${gy + 1}h${w * 0.03}L${w * 0.62} ${h}z`, mix(tok("dust"), tok("dawn"), 0.25));
  // a dropped basket and a sherd on the road
  s += P(`M${w * 0.4} ${h - 6}q4 3 8 0l-1 -4h-6z`, tok("reed-dry"));
  return s;
}

/** The figures of the epilogue scene: a few last people far down the road, walking away. */
export function emptiedCityFigs(w: number, h: number): Fig[] {
  const gy = Math.round(h * 0.66);
  const roles = ["townsman", "water_carrier", "townsman", "elder"];
  return roles.map((role, i) => {
    const base = personSpec(null, role);
    return { spec: { ...base, carry: i === 3 ? "staff" : "basket_head", scale: base.scale * (0.24 - i * 0.025) }, x: w * 0.505 + i * 3.2, y: gy + 6 - i * 1.4, pose: { dir: 1, back: true, contrast: 0.6 } } as Fig;
  });
}

/** Open ground outside the walls: far palms, furrowed earth (place card vignette for fields). */
function fieldsBackdrop(w: number, h: number, gy: number): string {
  let s = sky(w, gy - 8, "day");
  for (let x = -w; x < 2 * w; x += 13) s += palmSil(x + (x % 7), gy - 8, 16 + ((x * 7) % 9), ((x % 5) - 2) * 0.8, mix(tok("palm-green"), tok("sky-haze"), 0.35));
  s += earth(w, h, gy - 8, mix(tok("earth-trodden"), tok("mud-wet"), 0.3), "fields");
  for (let k = 0; k < 7; k++) s += L(`M${-w} ${gy - 4 + k * 2.6}H${2 * w}`, mix(tok("mud-wet"), tok("mudbrick-deep"), 0.4), 0.6);
  return s;
}

/** The canal at the landing: far bank with palms, the water, a moored boat. */
function riverBackdrop(w: number, h: number, gy: number): string {
  let s = sky(w, gy - 22, "day");
  s += farCity(w, gy - 22, mix(tok("sky-haze"), tok("mudbrick"), 0.45), "river", null);
  s += `<rect x="${-w}" y="${gy - 22}" width="${3 * w}" height="${h - gy + 22}" fill="${tok("canal").css()}"/>`;
  for (let k = 0; k < 9; k++) s += L(`M${(k * 37) % w} ${gy - 16 + (k % 4) * 5}h${10 + (k % 3) * 6}`, tok("canal-light"), 0.7);
  s += P(`M${w * 0.55} ${gy - 4}q20 8 44 0l-4 5h-36z`, mix(tok("bitumen"), tok("mudbrick-deep"), 0.3));
  s += `<rect x="${-w}" y="${gy}" width="${3 * w}" height="${h - gy}" fill="${mix(tok("baked-brick"), tok("mudbrick-shade"), 0.4).css()}"/>`;
  for (let x = -w; x < 2 * w; x += 8) s += L(`M${x} ${gy}v${h - gy}`, alpha(tok("bitumen"), 0.3), 0.5);
  return s;
}

/** The broken wall: a raw bank, a stump of wall and heaps of brick. */
function ruinBackdrop(w: number, h: number, gy: number): string {
  let s = sky(w, gy, "day");
  s += F(`M${-w} ${gy}L${w * 0.1} ${gy - 18}H${w * 0.38}L${w * 0.44} ${gy - 6}H${w * 0.58}L${w * 0.64} ${gy - 20}H${2 * w}V${gy}Z`, mix(tok("mudbrick"), tok("mudbrick-shade"), 0.3));
  for (let k = 0; k < 4; k++) s += L(`M${w * 0.1} ${gy - 15 + k * 3.5}H${w * 0.38}`, alpha(tok("mudbrick-deep"), 0.5), 0.5);
  s += P(`M${w * 0.68} ${gy - 20}h16v-14l-4 -3 -3 4 -4 -2 -5 3z`, mix(tok("baked-brick"), tok("mudbrick-shade"), 0.3));
  s += earth(w, h, gy, tok("dust"), "ruin");
  const r = rngFor("ruin-heap");
  for (let k = 0; k < 24; k++) { const x = w * 0.4 + r() * w * 0.25, y = gy + 2 + r() * 6; s += P(`M${x.toFixed(1)} ${y.toFixed(1)}h4v2h-4z`, r() < 0.5 ? tok("baked-brick-pale") : tok("mudbrick-shade"), 0.3); }
  return s;
}

let skyOverride: SkyTone | null = null;
const WATCH_SKY: Record<string, SkyTone> = { dawn: "dawn", morning: "day", midday: "day", afternoon: "day", evening: "dusk", night: "night" };

/**
 * A small drawn picture of a place, by its kind, for the head of the place card, under the
 * current watch's sky; at evening and night the whole picture takes the watch's grade (§2.6).
 */
export function placeVignette(kind: string, watch = "morning", w = 240, h = 78): string {
  const gy = h - 6;
  skyOverride = WATCH_SKY[watch] ?? "day";
  try {
    const grade = watch === "evening" ? { c: mix(tok("madder"), tok("night"), 0.5), a: 0.3 } : watch === "night" ? { c: tok("moon"), a: 0.5 } : null;
    const tint = grade ? `<rect x="0" y="0" width="${w}" height="${h}" fill="${grade.c.css()}" opacity="${grade.a}" style="mix-blend-mode:multiply"/>` : "";
    return placeVignetteBody(kind, w, h, gy).replace("</svg>", `${tint}</svg>`);
  } finally {
    skyOverride = null;
  }
}

function placeVignetteBody(kind: string, w: number, h: number, gy: number): string {
  const back = kind === "temple" ? gateBackdrop(w, h, gy)
    : kind === "chapel" ? altarBackdrop(w, h, gy)
      : kind === "court" || kind === "office" ? benchBackdrop(w, h, gy)
        : kind === "field" || kind === "yard" ? fieldsBackdrop(w, h, gy)
          : kind === "landing" ? riverBackdrop(w, h, gy)
            : kind === "ruin" ? ruinBackdrop(w, h, gy)
              : laneBackdrop(w, h, gy, false, true);
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" preserveAspectRatio="xMidYMax meet">${back}</svg>`;
}
