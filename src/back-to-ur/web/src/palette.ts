// The palette (docs/client/README.md §2.2). Every colour the client draws is a token, a mix of
// two palette colours, or one of those with an alpha. Colours are branded objects made only here;
// the drawing helpers accept nothing else, so a stray hex string cannot reach the canvas (C8).
// Pure: no DOM.

export const TOKENS = {
  mudbrick: "#B9A07A",
  "mudbrick-shade": "#8F7656",
  "mudbrick-deep": "#6B5640",
  "mud-wet": "#6E5A45",
  "earth-trodden": "#A48B6A",
  dust: "#D8C49C",
  whitewash: "#EDE6D6",
  "whitewash-smoked": "#D3CBBB",
  "baked-brick": "#B0673F",
  "baked-brick-plum": "#8C4A3F",
  "baked-brick-pale": "#C9B47A",
  bitumen: "#1F1B19",
  "reed-dry": "#C8B273",
  "reed-green": "#7E8A4A",
  "palm-green": "#4F6B3A",
  "palm-trunk": "#7A5E3E",
  poplar: "#A68A5E",
  canal: "#4E7A7C",
  "canal-light": "#8FB2AE",
  "flood-silt": "#8C8A6A",
  "barley-green": "#8BA654",
  "barley-gold": "#D9B861",
  "wool-cream": "#EFE3C8",
  "wool-brown": "#9C8466",
  madder: "#9E3B2E",
  ochre: "#C08A3E",
  terracotta: "#B97A4E",
  "clay-tablet": "#C7A27C",
  "clay-tablet-shadow": "#7A5A3E",
  "clay-tablet-light": "#E2C9A2",
  haematite: "#3A3436",
  copper: "#B87333",
  silver: "#C9CCD0",
  dawn: "#8E98A6",
  lamp: "#F2B55A",
  night: "#1E2433",
  moon: "#2A3A66",
  ink: "#2B231C",
  "sky-haze": "#CBD2D3",
} as const;

export type TokenName = keyof typeof TOKENS;

const BRAND = Symbol("palette-colour");

/** A colour built from palette tokens. Construct only through tok, mix and alpha. */
export interface Colour {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
  readonly [BRAND]: true;
  css(): string;
}

const cache = new Map<string, Colour>();

function make(r: number, g: number, b: number, a: number): Colour {
  const R = Math.round(r), G = Math.round(g), B = Math.round(b);
  const A = Math.round(a * 1000) / 1000;
  const key = `${R},${G},${B},${A}`;
  let c = cache.get(key);
  if (!c) {
    const css = `rgba(${key})`;
    c = Object.freeze({ r: R, g: G, b: B, a: A, [BRAND]: true as const, css: () => css });
    cache.set(key, c);
  }
  return c;
}

export function isPaletteColour(c: unknown): c is Colour {
  return typeof c === "object" && c !== null && (c as Record<symbol, unknown>)[BRAND] === true;
}

export function assertPaletteColour(c: unknown): asserts c is Colour {
  if (!isPaletteColour(c)) throw new Error(`not a palette colour: ${String(c)}`);
}

/** A token as a colour. */
export function tok(name: TokenName): Colour {
  const hex = TOKENS[name];
  if (!hex) throw new Error(`unknown palette token: ${name}`);
  return make(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 1);
}

/** Mix a toward b by t (0 = a, 1 = b). Both must be palette colours. */
export function mix(a: Colour, b: Colour, t: number): Colour {
  assertPaletteColour(a);
  assertPaletteColour(b);
  const u = Math.max(0, Math.min(1, t));
  return make(a.r + (b.r - a.r) * u, a.g + (b.g - a.g) * u, a.b + (b.b - a.b) * u, a.a + (b.a - a.a) * u);
}

/** The same colour at opacity a (0-1), multiplied into its existing alpha. */
export function alpha(c: Colour, a: number): Colour {
  assertPaletteColour(c);
  return make(c.r, c.g, c.b, c.a * Math.max(0, Math.min(1, a)));
}

/** Shorthand: mix two tokens. */
export const mixT = (a: TokenName, b: TokenName, t: number) => mix(tok(a), tok(b), t);

/** §2.3: outlines are the local fill darkened by mixing 55 % toward bitumen. */
export const outlineOf = (fill: Colour) => mix(fill, tok("bitumen"), 0.55);
