// The evidence mark (§5.0 rule 4, §5.9): since the calm interface, the record mark of ui/record.ts —
// a tiny clay tablet, solid, half or outline, with the "From the record" popover. `badge` is kept as
// the name the panels call. Shape alone tells the three apart; the evidence words are never drawn.

import type { Mark } from "../../../engine/types/content.ts";
import { recordLegend, recordMark, recordSvg } from "./record.ts";

export const badgeSvg = recordSvg;

/**
 * A record mark. `compact`: it sits inside another control (a picture with a tooltip, no popover of
 * its own); `source`: the citation its popover shows; `surface` "reader" for the codex, cards and
 * the epilogue, which keep their marks whatever the setting.
 */
export function badge(mark: Mark, compact = false, _quiet = false, source?: string | null, surface: "play" | "reader" = "play", thing?: string | null): HTMLElement {
  return recordMark(mark, source ?? null, surface, compact && !_quiet, thing);
}

/** The legend at the head of the codex (§5.9 "About the record"). */
export const badgeLegend = recordLegend;
