// Resolution of cuneiform sign names against the official Unicode 16.0 character names
// (@unicode/unicode-16.0.0), for check-content and the content build step (§3.7).
// A code point is never guessed or typed in: every glyph comes from a name.

import names from "@unicode/unicode-16.0.0/Names/index.mjs";

export const CUNEIFORM_MIN = 0x12000;
export const CUNEIFORM_MAX = 0x1254f;

let byName: Map<string, number> | null = null;

function index(): Map<string, number> {
  if (!byName) {
    byName = new Map();
    for (const [cp, name] of names as Map<number, string>) byName.set(name, cp);
  }
  return byName;
}

/** The code point of an official Unicode character name, or null if no character has that name. */
export function resolveSignName(name: string): number | null {
  return index().get(name) ?? null;
}

/** Resolve every name of a sign into its glyph string; errors for unknown names or names outside the cuneiform blocks. */
export function glyphFor(unicodeNames: readonly string[]): { glyph: string; errors: string[] } {
  const errors: string[] = [];
  let glyph = "";
  for (const n of unicodeNames) {
    const cp = resolveSignName(n);
    if (cp === null) errors.push(`"${n}" does not resolve to a Unicode 16.0 character name`);
    else if (cp < CUNEIFORM_MIN || cp > CUNEIFORM_MAX) {
      errors.push(`"${n}" resolves to U+${cp.toString(16).toUpperCase()}, outside U+12000–U+1254F`);
    } else glyph += String.fromCodePoint(cp);
  }
  return { glyph, errors };
}
