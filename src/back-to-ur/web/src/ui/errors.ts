// Error lines (docs/client/README.md §10). An action the engine refuses keeps state unchanged and
// says why in the engine's words, with no Retry; a server fault or a stale view reads "The scribe
// could not record that (error N). Try again." with Retry. An action the engine
// does not implement yet is said plainly, outside the world's voice, with no Retry: the player is
// told the truth (this build cannot do it), not a story.

import { ApiError } from "../api.ts";
import { labelOf } from "./controls.ts";
import type { ActionType } from "../../../engine/types/actions.ts";

/**
 * Refusals said plainly where the engine's own words would not tell the player what to do
 * (§5.4 requests): what stands in the way and, where there is one, the way round it.
 */
const PLAIN: Record<string, Record<string, (msg: string) => string>> = {
  answer_hook: {
    cannot_read: () => "You cannot yet read well enough to read a tablet aloud before witnesses. Keep at your lessons in the school, and ask again.",
    not_enough_silver: (m) => `You do not carry enough silver for that${/need (.+)$/.test(m) ? `: it needs ${m.match(/need (.+?)\.?$/)![1]}` : ""}. Nothing has changed.`,
    not_enough_goods: () => "You are not carrying the goods for that bargain. Nothing has changed.",
    already_decided: () => "That is already settled between you; there is nothing to answer.",
    not_here: () => "The one who asked is no longer here to answer.",
    unknown_target: () => "That request is no longer open.",
  },
};

export function errorLine(e: unknown, type?: string): { line: string; retry: boolean } {
  const err = e instanceof ApiError ? e : new ApiError(0, "error", String(e));
  const plain = type && err.refusal ? PLAIN[type]?.[err.code] : undefined;
  if (plain) return { line: plain(err.message), retry: false };
  if (err.notImplemented) {
    let what = "This action";
    try { if (type) what = `“${labelOf(type as ActionType)}”`; } catch { /* unknown type */ }
    return { line: `${what} is not in this build of the game yet (the server answered not_implemented). Nothing has changed.`, retry: false };
  }
  if (err.unreachable) return { line: "Connection lost; retrying. Nothing was sent.", retry: false };
  return { line: err.line, retry: !err.refusal };
}

export const OFFLINE_LINE = "Connection lost; retrying. Actions are paused until it returns.";
