// DOM rendering of term segments (§9): first use italic with the gloss in parentheses; later uses
// italic with a dotted underline and the gloss on hover and focus. Measure words (grain, shekel,
// mina, sila, bán, gur) take a dotted underline with their gloss on hover (and on focus where the
// text is not itself inside a control), and sums carry the measure note of text/measures.ts.

import type { Store } from "../store.ts";
import { browserStorage, Glossary } from "../text/terms.ts";
import { MeasureNotes, unitSegments, type Amount } from "../text/measures.ts";
import { FirstTimes } from "../text/firsts.ts";

/** Glosses for terms: the content bundle's `glossary` (term → gloss, engine §3, §9). */
export function glossesOf(store: Pick<Store, "content">): Record<string, string> {
  return store.content?.glossary ?? {};
}

let glossary: Glossary | null = null;
let glossaryGame = "";
let notes: MeasureNotes | null = null;
let notesGame = "";

/** Measure words in a run of plain text, each with its gloss; `focusable` makes them Tab stops. */
export function renderUnits(store: Pick<Store, "content">, text: string, focusable = false): Node[] {
  return unitSegments(text, glossesOf(store)).map((seg) => {
    if (seg.kind === "text") return document.createTextNode(seg.text);
    const u = document.createElement("span");
    u.className = "unit";
    u.textContent = seg.text;
    u.title = `${seg.text}: ${seg.gloss}`;
    if (focusable) {
      u.tabIndex = 0;
      u.setAttribute("aria-label", `${seg.text} (${seg.gloss})`);
    }
    return u;
  });
}

let firstTimes: FirstTimes | null = null;
let firstsGame = "";
/** One-time first-contact notes of the open game (§5.2, §5.5). */
export function firsts(store: Pick<Store, "gameId">): FirstTimes {
  const game = store.gameId ?? "none";
  if (!firstTimes || firstsGame !== game) {
    firstTimes = new FirstTimes(browserStorage(), game);
    firstsGame = game;
  }
  return firstTimes;
}

/** The first-sight measure notes of the open game (§5.5). */
export function measureNotes(store: Pick<Store, "gameId">): MeasureNotes {
  const game = store.gameId ?? "none";
  if (!notes || notesGame !== game) {
    notes = new MeasureNotes(browserStorage(), game);
    notesGame = game;
  }
  return notes;
}

/**
 * A sum as the player reads it: the words with their glosses, then the measure's conversion in
 * small type ("2 grains (of 180 to the shekel)" the first time, "(180 = 1 shekel)" after). `spend`
 * false shows the note without using up its first sight (a list of prices drawn again and again).
 */
export function sumEl(store: Pick<Store, "content" | "gameId">, text: string, amount: Amount | null, opts: { spend?: boolean; focusable?: boolean; held?: Map<string, boolean> } = {}): HTMLElement {
  const el = document.createElement("span");
  el.className = "sum";
  el.append(...renderUnits(store, text, opts.focusable ?? false));
  if (amount) {
    const n = opts.spend === false ? measureNotes(store).peek(amount) : measureNotes(store).note(amount, opts.held);
    if (n) {
      const s = document.createElement("span");
      s.className = "measure-note";
      s.textContent = ` (${n})`;
      el.append(s);
    }
  }
  return el;
}

export function renderTerms(store: Store, text: string): Node[] {
  const game = store.gameId ?? "none";
  if (!glossary || glossaryGame !== game) {
    glossary = new Glossary(glossesOf(store), browserStorage(), game);
    glossaryGame = game;
  }
  return glossary.render(text).flatMap((seg) => {
    if (seg.kind === "text") return renderUnits(store, seg.text);
    const i = document.createElement("i");
    i.textContent = seg.text;
    if (!seg.gloss) return [i];
    if (seg.first) {
      const span = document.createElement("span");
      span.append(i, ` (${seg.gloss})`);
      return [span];
    }
    i.className = "term";
    i.title = seg.gloss;
    i.tabIndex = 0;
    i.setAttribute("aria-label", `${seg.text} (${seg.gloss})`);
    return [i];
  });
}
