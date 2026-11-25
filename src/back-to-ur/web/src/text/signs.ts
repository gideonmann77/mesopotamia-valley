// Sign-gloss logic (docs/client/README.md §5.6, §9, §11): which glyphs get a gloss, and what the
// transliteration and translation toggle may reveal. Pure: it reads only what the view sends —
// a sign is known when the view gives it an id AND the player's literacy lists that id; a line is
// readable when the view sends its `translit`; a translation appears only where the view supplies
// one (readable) or the player heard it read aloud. Nothing is ever inferred from the glyph.

import type { Mark } from "../../../engine/types/content.ts";
import type { View, ViewSign, ViewTablet } from "../../../engine/types/view.ts";

export type KnownSign = View["literacy"]["known_signs"][number];
type Line = ViewTablet["lines"][number];

export type Gloss =
  | { kind: "known"; id: string; glyph: string; translit: string; reading: string; meaning: string; mark: Mark; source?: string }
  | { kind: "unknown"; glyph: string }
  | { kind: "unlisted"; n: number }
  | { kind: "damaged"; glyph: string };

export const UNREADABLE = "You cannot read this yet";

export function signGloss(s: ViewSign, known: readonly KnownSign[]): Gloss {
  if ("unlisted" in s) return { kind: "unlisted", n: Math.max(1, s.unlisted | 0) };
  if (s.damaged) return { kind: "damaged", glyph: s.glyph };
  const k = s.id ? known.find((x) => x.id === s.id) : undefined;
  if (!k) return { kind: "unknown", glyph: s.glyph };
  return { kind: "known", id: k.id, glyph: s.glyph, translit: s.translit ?? k.translit, reading: k.reading, meaning: k.meaning, mark: k.mark, ...(k.source ? { source: k.source } : {}) };
}

/** The accessible name of a sign (§5.6). */
export function signLabel(g: Gloss): string {
  switch (g.kind) {
    case "known": return `${firstReading(g.translit)}: ${g.meaning}`;
    case "unknown": return "a sign you cannot read";
    case "unlisted": return "signs this game does not draw";
    case "damaged": return "a sign lost to damage";
  }
}

/** "ud / u₄ / babbar" → "ud"; "20 (niš)" → "20". */
export function firstReading(translit: string): string {
  return translit.split("/")[0].replace(/\s*\(.*$/, "").trim() || translit.trim();
}

/** The transliteration row under a line: whole when readable, else masked (§5.6). */
export function maskedTranslit(line: Line, known: readonly KnownSign[]): string {
  if (line.translit) return line.translit;
  const out: string[] = [];
  for (const s of line.signs) {
    const g = signGloss(s, known);
    if (g.kind === "damaged") {
      if (out[out.length - 1] !== "[...]") out.push("[...]");
    } else if (g.kind === "known") out.push(firstReading(g.translit));
    else if (g.kind === "unlisted") out.push(Array.from({ length: g.n }, () => "x").join("-"));
    else out.push("x");
  }
  return out.join(" ");
}

/** The translation row: the view's translation, or what was heard read aloud, or "…". */
export function translationOf(line: Line): { text: string; from: string | null } {
  if (line.translation) return { text: line.translation, from: null };
  if (line.heard) return { text: line.heard.text, from: line.heard.from };
  return { text: "…", from: null };
}

/** none: nothing readable at all (the toggle says only UNREADABLE); full: every line readable. */
export function readability(t: Pick<ViewTablet, "lines" | "seals">, known: readonly KnownSign[]): "none" | "partial" | "full" {
  const lines = t.lines;
  if (lines.length && lines.every((l) => l.translit || l.heard)) return "full";
  const anything = lines.some((l) => l.translit || l.heard || l.signs.some((s) => signGloss(s, known).kind === "known"))
    || (t.seals ?? []).some((s) => s.signs.some((x) => signGloss(x, known).kind === "known"));
  return anything ? "partial" : "none";
}
