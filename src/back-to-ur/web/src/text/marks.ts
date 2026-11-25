// What the evidence marks mean, in words (docs/client/README.md §5.9). Pure.

import type { Mark } from "../../../engine/types/content.ts";

const MEANING: Record<Mark, string> = {
  attested: "Attested: found in the ancient sources.",
  inferred: "Inferred: reasoned from the sources, not found in them.",
  invented: "Invented: made up for the game.",
};

/** The one-line meaning a badge shows on hover and focus. */
export const markMeaning = (m: Mark): string => MEANING[m];

/** The one-time card the first time a badge appears in a game. */
export const EVIDENCE_NOTE = "The small marks beside names say how we know: a solid disc is found in the ancient sources, a half disc is reasoned from them, an open ring is made up for the game. The codex keeps the legend, and every entry names its sources.";
