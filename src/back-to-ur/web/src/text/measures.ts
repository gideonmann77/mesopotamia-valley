// Money and measures on first contact (docs/client/README.md §5.2, §5.5, §9). A sum of silver or a
// measure of barley carries a small conversion beside it: in full the first time a game shows that
// measure ("2 grains (of 180 to the shekel)"), in a compact form after ("180 = 1 shekel"). First
// sight is remembered per game in storage, like a first-use gloss; without storage every sum gets
// the full note. The measure words (grain, shekel, mina, sila, bán, gur) carry the glossary's gloss
// wherever they are written. Pure apart from the storage adapter.

import type { KV } from "./terms.ts";

export type Amount = { grains: number } | { sila: number };
type Measure = "shekel" | "mina" | "gur";

/** Which measure a sum needs explained: grains against the shekel, shekels against the mina, sila against the gur. */
function measureOf(a: Amount): { m: Measure; whole?: number } | null {
  if ("grains" in a) {
    const g = Math.max(0, Math.floor(a.grains));
    if (!g) return null;
    if (g >= 10800) return { m: "mina" };
    // a sum written with grains (not whole shekels or their fractions ⅙ … ⅚)
    if (g < 180 ? g % 30 !== 0 : (g % 180) % 30 !== 0) return { m: "shekel" };
    return null;
  }
  const s = Math.max(0, Math.floor(a.sila));
  if (!s) return null;
  if (s % 300 === 0) return { m: "gur", whole: s };
  return { m: "gur" };
}

const FULL: Record<Measure, string> = { shekel: "of 180 to the shekel", mina: "of 60 to the mina", gur: "of 300 to the gur" };
const SHORT: Record<Measure, string> = { shekel: "180 = 1 shekel", mina: "60 = 1 mina", gur: "300 = 1 gur" };

/** The conversion to show beside a sum, full or compact; null when the sum needs none. */
export function measureNote(a: Amount, first: boolean): string | null {
  const m = measureOf(a);
  if (!m) return null;
  if (m.whole) return `${m.whole} sila`;
  return first ? FULL[m.m] : SHORT[m.m];
}

/** First sight of each measure, per game. */
export class MeasureNotes {
  private mem = new Set<string>();
  constructor(private store: KV | null, private gameId: string) {}
  private key() { return `ur.measures.${this.gameId}`; }
  private seen(): Set<string> {
    if (!this.store) return new Set();
    try { return new Set([...JSON.parse(this.store.get(this.key()) ?? "[]") as string[], ...this.mem]); } catch { return new Set(this.mem); }
  }
  /** The note as it would be shown now, without spending the first sight. */
  peek(a: Amount): string | null {
    const m = measureOf(a);
    return measureNote(a, !!m && !this.seen().has(m.m));
  }
  /**
   * The note to show, spending the first sight of its measure. `held` is one view's memory (a
   * panel redrawn keeps the full note it first showed).
   */
  note(a: Amount, held?: Map<string, boolean>): string | null {
    const m = measureOf(a);
    if (!m) return null;
    const seen = this.seen();
    const first = held?.get(m.m) ?? !seen.has(m.m);
    held?.set(m.m, first);
    if (this.store) {
      seen.add(m.m);
      this.mem.add(m.m);
      try { this.store.set(this.key(), JSON.stringify([...seen])); } catch { /* storage blocked: notes stay full */ }
    }
    return measureNote(a, first);
  }
}

export type UnitSegment = { kind: "text"; text: string } | { kind: "unit"; text: string; gloss: string };

const UNIT_WORD = /\b(grains?|shekels?|minas?|sila|bán|gur)\b/g;
const BASE: Record<string, string> = { grain: "grain", grains: "grain", shekel: "shekel", shekels: "shekel", mina: "mina", minas: "mina", sila: "sila", bán: "bán", gur: "gur" };

/** Split text at the measure words, each with its gloss (the bundle's glossary entry for the singular). */
export function unitSegments(text: string, glosses: Record<string, string>): UnitSegment[] {
  const out: UnitSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(UNIT_WORD)) {
    const gloss = glosses[BASE[m[1]]];
    if (!gloss || m.index === undefined) continue;
    if (m.index > last) out.push({ kind: "text", text: text.slice(last, m.index) });
    out.push({ kind: "unit", text: m[1], gloss });
    last = m.index + m[1].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out.length ? out : [{ kind: "text", text }];
}
