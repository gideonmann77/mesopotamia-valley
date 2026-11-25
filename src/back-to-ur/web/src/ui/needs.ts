// Need marks (§5.2): small pictures, one per need, each with four drawn states — not bars or
// numbers. food = round flat loaf; drink = beer jar; rest = sleeping mat; clothing = folded shawl;
// house = roof; donkey = donkey head. Level 0 is best, 3 worst; three pips under each picture
// show what is left (solid) and what is gone (open), so the state never rests on colour alone. Inline SVG from palette tokens.

import { tok, mix, type TokenName } from "../palette.ts";

export type Need = "food" | "drink" | "rest" | "clothing" | "house" | "donkey";
export const NEEDS: Need[] = ["food", "drink", "rest", "clothing", "house", "donkey"];

export const NEED_WORDS: Record<Need, [string, string, string, string]> = {
  food: ["fed", "peckish", "hungry", "starving"],
  drink: ["slaked", "thirsty", "parched", "faint with thirst"],
  rest: ["rested", "tired", "weary", "exhausted"],
  clothing: ["well dressed", "worn", "frayed", "in rags"],
  house: ["sound", "patched", "sagging", "holed"],
  donkey: ["fed", "fine", "thin", "lying down"],
};
export const NEED_NAMES: Record<Need, string> = { food: "Food", drink: "Drink", rest: "Rest", clothing: "Clothing", house: "Roof", donkey: "Donkey" };
/** What each state means, in a short sentence (the label's second half, §5.2). */
export const NEED_SENSE: Record<Need, [string, string, string, string]> = {
  food: ["You have eaten", "You could eat", "Eat soon", "Eat now"],
  drink: ["You have drunk", "You could drink", "Drink soon", "Drink now"],
  rest: ["You have slept", "You could sleep", "Sleep soon", "Sleep now"],
  clothing: ["Your clothes are whole", "Your clothes are wearing thin", "Mend or buy clothes soon", "You need clothes now"],
  house: ["The roof will keep the rain out", "The roof has been patched", "It needs replastering before the rains", "It lets the rain in: replaster it now"],
  donkey: ["Your donkey has eaten", "Your donkey is well", "Feed your donkey soon", "Feed your donkey now"],
};
/** The word shown under a mark at the two worst states, so "low" reads without colour. */
export const needLow = (level: number): string | null => (level >= 3 ? "very low" : level === 2 ? "low" : null);
/** The one-time note on the pips (§5.2), the first time a need drops. */
export const PIPS_NOTE = "Each mark is a need, and the three dots under it show what is left: solid dots are left, open dots are gone. Point at a mark or focus it to read it in words.";

const c = (t: TokenName) => tok(t).css();
const ink = () => mix(tok("ink"), tok("bitumen"), 0.2).css();
const S = (body: string) => `<svg viewBox="0 0 26 26" aria-hidden="true">${body}</svg>`;

function loaf(l: number) {
  const crust = c("ochre"), crumb = c("dust");
  const o = `stroke="${ink()}" stroke-width="1.3" stroke-linejoin="round"`;
  if (l === 0) return `<ellipse cx="13" cy="14" rx="10" ry="7.5" fill="${crust}" ${o}/><path d="M7 12q6-4 12 0M8 16q5-3 10 0" fill="none" stroke="${c("terracotta")}" stroke-width="1.1"/>`;
  if (l === 1) return `<path d="M3 14a10 7.5 0 0 1 20-2q-2.4 .6-2.6 2.6q-2.2-.4-3 1.6q-1.6-1.4-3 .2A10 7.5 0 0 1 3 14Z" fill="${crust}" ${o}/><path d="M7 12q5-4 10-1" fill="none" stroke="${c("terracotta")}" stroke-width="1.1"/>`;
  if (l === 2) return `<path d="M3 14a10 7.5 0 0 1 10-7.5V21.5A10 7.5 0 0 1 3 14Z" fill="${crust}" ${o}/><path d="M13 6.5V21.5" stroke="${crumb}" stroke-width="2"/>`;
  return `<g fill="${crust}" ${o}><circle cx="8" cy="16" r="2"/><circle cx="14" cy="18" r="1.6"/><circle cx="18" cy="14" r="1.3"/><circle cx="11" cy="12" r="1.1"/></g>`;
}

function jar(l: number) {
  const body = c("terracotta");
  const o = `stroke="${ink()}" stroke-width="1.3" stroke-linejoin="round"`;
  const fills = [0.85, 0.6, 0.3];
  if (l === 3) return `<g transform="rotate(-70 13 15)"><path d="M10 4h6l-1 3q5 3 4 10q-1 6-6 6t-6-6q-1-7 4-10Z" fill="${body}" ${o}/></g><path d="M3 22q4-2 6 0" fill="none" stroke="${c("wool-brown")}" stroke-width="1.2"/>`;
  const level = 23 - fills[l] * 15;
  return `<defs><clipPath id="jarclip${l}"><path d="M10 4h6l-1 3q5 3 4 10q-1 6-6 6t-6-6q-1-7 4-10Z"/></clipPath></defs><path d="M10 4h6l-1 3q5 3 4 10q-1 6-6 6t-6-6q-1-7 4-10Z" fill="${c("clay-tablet-light")}"/><rect x="0" y="${level}" width="26" height="26" fill="${body}" clip-path="url(#jarclip${l})"/><path d="M10 4h6l-1 3q5 3 4 10q-1 6-6 6t-6-6q-1-7 4-10Z" fill="none" ${o}/><path d="M13 1v5" stroke="${c("reed-dry")}" stroke-width="1.4"/>`;
}

function mat(l: number) {
  // a sleeping mat seen from the side, drawn large for 28 px: rolled up (rested), rolled out with
  // its bolster, rumpled, and a figure slumped on it (exhausted)
  const m = c("reed-dry");
  const o = `stroke="${ink()}" stroke-width="1.5" stroke-linejoin="round"`;
  const flat = `<rect x="1.5" y="15" width="23" height="5" rx="1.2" fill="${m}" ${o}/><path d="M6 15v5M10.5 15v5M15 15v5M19.5 15v5" stroke="${c("wool-brown")}" stroke-width="1"/>`;
  const bolster = `<rect x="2.5" y="10.5" width="7" height="4.8" rx="2.4" fill="${c("wool-cream")}" ${o}/>`;
  if (l === 0) return `<rect x="4" y="9" width="17" height="10" rx="5" fill="${m}" ${o}/><circle cx="16" cy="14" r="5" fill="${m}" ${o}/><path d="M16 14m-2.6 0a2.6 2.6 0 1 0 2.6-2.6" fill="none" stroke="${c("wool-brown")}" stroke-width="1.1"/><path d="M8 9.5v9M12 9.5v9" stroke="${c("wool-brown")}" stroke-width="1"/>`;
  if (l === 1) return `${flat}${bolster}`;
  if (l === 2) return `<path d="M1.5 15q4-3 7 0t7 0t9 0v5h-23Z" fill="${m}" ${o}/><path d="M6 14.5v5.5M11 15v5M16 14.5v5.5M20.5 15v5" stroke="${c("wool-brown")}" stroke-width="1"/><rect x="3" y="9.5" width="7" height="4.6" rx="2.3" fill="${c("wool-cream")}" ${o} transform="rotate(-14 6.5 12)"/>`;
  return `${flat}<circle cx="6" cy="11.5" r="3" fill="${c("terracotta")}" ${o}/><path d="M8.5 13q6-4 14 0v2h-14Z" fill="${c("wool-cream")}" ${o}/>`;
}

function shawl(l: number) {
  // a tunic with a fringed hem and a coloured band: whole, faded, torn, rags
  const w = c("wool-cream");
  const o = `stroke="${ink()}" stroke-width="1.3" stroke-linejoin="round"`;
  const fringe = (n: number) => Array.from({ length: n }, (_, i) => `M${7 + i * 2.4} 20v2.6`).join("");
  const tunic = "M8 2h10l6 5-3 3.5-2.5-1.8V20H7.5V8.7L5 10.5 2 7Z";
  if (l === 0) return `<path d="${tunic}" fill="${w}" ${o}/><path d="M7.5 15h11" stroke="${c("madder")}" stroke-width="2"/><path d="${fringe(5)}" stroke="${ink()}" stroke-width="1"/><path d="M11 2q2 2.4 4 0" fill="none" stroke="${ink()}" stroke-width="1"/>`;
  if (l === 1) return `<path d="${tunic}" fill="${mix(tok("wool-cream"), tok("wool-brown"), 0.3).css()}" ${o}/><path d="M7.5 15h11" stroke="${mix(tok("madder"), tok("wool-cream"), 0.5).css()}" stroke-width="2"/><path d="${fringe(3)}" stroke="${ink()}" stroke-width="1"/>`;
  if (l === 2) return `<path d="M8 2h10l6 5-3 3.5-2.5-1.8V20l-2-2-2 2.4-2-2-2 2.2-1-1.6V8.7L5 10.5 2 7Z" fill="${mix(tok("wool-cream"), tok("wool-brown"), 0.5).css()}" ${o}/><path d="M10 7l3 4M15 11l1.5 3" stroke="${ink()}" stroke-width="1"/>`;
  return `<path d="M9 3h7l4 4-3 2v4l2 6-4-2-3 3-2-4-3 1 1-6-3-1 2-4Z" fill="${c("wool-brown")}" ${o}/><path d="M11 8l2 3M14 13l-1 3" stroke="${ink()}" stroke-width="1"/>`;
}

function roof(l: number) {
  const r = c("reed-dry"), wall = c("mudbrick");
  const o = `stroke="${ink()}" stroke-width="1.3" stroke-linejoin="round"`;
  const walls = `<rect x="5" y="12" width="16" height="10" fill="${wall}" ${o}/><rect x="11" y="16" width="4" height="6" fill="${c("mudbrick-deep")}"/>`;
  if (l === 0) return `${walls}<rect x="3" y="8" width="20" height="4" fill="${r}" ${o}/>`;
  if (l === 1) return `${walls}<rect x="3" y="8" width="20" height="4" fill="${r}" ${o}/><rect x="12" y="8" width="5" height="4" fill="${c("mudbrick-shade")}" ${o}/>`;
  if (l === 2) return `${walls}<path d="M3 8h20v4q-10 4-20 0Z" fill="${r}" ${o}/>`;
  return `${walls}<path d="M3 8h7l2 4h-9ZM15 8h8v4h-6Z" fill="${r}" ${o}/><path d="M12 9l-1 3" stroke="${c("canal-light")}" stroke-width="1.2"/>`;
}

function donkey(l: number) {
  const d = mix(tok("wool-brown"), tok("haematite"), 0.35).css();
  const o = `stroke="${ink()}" stroke-width="1.3" stroke-linejoin="round"`;
  const ears = l === 3 ? `<path d="M8 11l-5-3 4 5ZM10 11l-3-5 5 4Z" fill="${d}" ${o}/>` : `<path d="M9 9l-2-7 4 6ZM12 9l1-7 2 7Z" fill="${d}" ${o}/>`;
  const head = l === 3 ? `<path d="M6 13q6-3 15 2q1 3-1 5q-8 1-13-2Z" fill="${d}" ${o}/><path d="M4 22h18" stroke="${ink()}" stroke-width="1"/>` : `<path d="M8 9q5-1 8 4l5 6q1 3-2 3l-6-1q-5-4-5-12Z" fill="${d}" ${o}/>`;
  const thin = l >= 2 ? `<path d="M10 13q2 2 2 5" fill="none" stroke="${ink()}" stroke-width=".9"/>` : "";
  const eye = l === 3 ? "" : `<circle cx="12" cy="12" r=".9" fill="${c("bitumen")}"/>`;
  return `${ears}${head}${thin}${eye}`;
}

const DRAW: Record<Need, (l: number) => string> = { food: loaf, drink: jar, rest: mat, clothing: shawl, house: roof, donkey };

/** How much is left, as three pips under the picture: solid for what is left, open for what is
 * gone, so the state reads without colour (and in greyscale). */
function pips(l: number) {
  return [0, 1, 2].map((i) => {
    const full = i < 3 - l;
    return `<circle cx="${8 + i * 5}" cy="24" r="1.6" fill="${full ? ink() : "none"}" stroke="${ink()}" stroke-width=".9"/>`;
  }).join("");
}
const FIT: Partial<Record<Need, string>> = { food: "translate(-2.6 -4) scale(1.2)", drink: "translate(-1.3 -1.2) scale(1.1 0.98)", house: "translate(-2.6 -5.6) scale(1.2)", donkey: "translate(-1.3 -2.6) scale(1.1)" };

export function needSvg(need: Need, level: number): string {
  const l = Math.max(0, Math.min(3, level));
  const body = FIT[need] ? `<g transform="${FIT[need]}">${DRAW[need](l)}</g>` : `<g transform="translate(0 -1.4)">${DRAW[need](l)}</g>`;
  return S(`${body}${pips(l)}`);
}

export const needLabel = (need: Need, level: number) => {
  const l = Math.max(0, Math.min(3, level));
  return `${NEED_NAMES[need]}: ${NEED_WORDS[need][l]}. ${NEED_SENSE[need][l]}.`;
};

/** Sealed silver bag icon for the strip. */
export function silverBagSvg() {
  const o = `stroke="${ink()}" stroke-width="1.3" stroke-linejoin="round"`;
  return `<svg viewBox="0 0 22 22" width="20" height="20" aria-hidden="true"><path d="M8 6q-6 4-5 10q1 4 8 4t8-4q1-6-5-10Z" fill="${c("wool-brown")}" ${o}/><path d="M7 6h8" stroke="${c("reed-dry")}" stroke-width="2"/><circle cx="11" cy="7.5" r="2" fill="${c("clay-tablet")}" ${o}/><path d="M6 14q5 2 10 0" stroke="${c("silver")}" stroke-width="1"/></svg>`;
}

/** Watch pictogram: sun or moon on a small arc, placed by watch. */
export function watchSvg(watch: string) {
  const pos: Record<string, [number, number]> = { dawn: [4, 15], morning: [7, 9], midday: [13, 6], afternoon: [19, 9], evening: [22, 15], night: [13, 7] };
  const [x, y] = pos[watch] ?? [13, 6];
  const arc = `<path d="M2 19A11 11 0 0 1 24 19" fill="none" stroke="${mix(tok("ink"), tok("wool-cream"), 0.5).css()}" stroke-width="1" stroke-dasharray="1.6 1.6"/><path d="M1 19h24" stroke="${ink()}" stroke-width="1.2"/>`;
  const body = watch === "night"
    ? `<path d="M${x + 3} ${y - 4}a4.5 4.5 0 1 0 0 8a3.4 3.4 0 1 1 0-8Z" fill="${c("silver")}" stroke="${ink()}" stroke-width="1.1"/>`
    : `<circle cx="${x}" cy="${y}" r="3.4" fill="${watch === "dawn" || watch === "evening" ? c("ochre") : c("lamp")}" stroke="${ink()}" stroke-width="1.1"/>`;
  return `<svg viewBox="0 0 26 22" width="26" height="22" aria-hidden="true">${arc}${body}</svg>`;
}
