// §7.1 as a table: every engine action type → the surface of the interface where the player finds
// it. Each surface is one module (here or under panels/) that registers the controls; the view's
// `interactables[].actions` and `actions_available` decide which are offered — the client never
// offers an action the view does not.

import type { ActionType } from "../../../engine/types/actions.ts";

export type Surface =
  | "pause" | "prompt" | "carry" | "storage" | "movement" | "services" | "work" | "dialogue"
  | "trade" | "credit" | "tablet" | "school" | "commissions" | "court" | "rite" | "combat"
  | "ending" | "lesson";

const groups: [Surface, ActionType[]][] = [
  ["pause", ["wait"]],
  ["prompt", ["sleep", "rest", "seek_healer", "repair_house"]],
  ["carry", ["eat", "drink", "wear", "remove"]],
  ["storage", ["store", "take", "retrieve_tablet"]],
  ["movement", ["travel", "enter", "leave", "leave_word", "approach"]],
  ["services", ["hire", "dismiss", "rent"]],
  ["work", ["work"]],
  ["dialogue", ["talk", "give", "request_certificate", "commission_forgery", "answer_hook"]],
  ["trade", ["buy", "sell", "check_weights"]],
  ["credit", ["lend", "borrow", "collect", "repay", "extend", "forgive", "forfeit_pledge", "set_work", "release"]],
  ["tablet", ["read", "ask_reading", "open_envelope", "break_tablet", "hide_tablet"]],
  ["school", ["study", "tutor"]],
  ["commissions", ["accept_job", "decline_job", "investigate", "demand", "seize", "request_order", "search", "return_job", "denounce"]],
  ["court", ["sue", "appear", "swear", "refuse_oath", "settle", "accept_offer", "pay_fine"]],
  ["rite", ["rite"]],
  ["combat", ["attack", "stance", "after_combat"]],
  ["ending", ["flight_take", "flight_leave", "flight_hide", "flight_ask", "flight_depart"]],
  ["lesson", ["ack_lesson"]],
];

export const ACTION_SURFACE = Object.fromEntries(groups.flatMap(([s, ts]) => ts.map((t) => [t, s]))) as Record<ActionType, Surface>;

export function surfaceFor(t: string): Surface | null {
  return (ACTION_SURFACE as Record<string, Surface>)[t] ?? null;
}

/** Short English verb for a prompt or a Nearby button. */
export const VERB_WORDS: Record<string, string> = {
  talk: "Speak with", enter: "Enter", leave: "Leave", travel: "Go to", approach: "Go up to",
  sleep: "Sleep", rest: "Rest", drink: "Drink at", work: "Work at", study: "Study at", rite: "Make an offering at",
  sue: "Bring a case at", seek_healer: "See the healer at", rent: "Rent at", hire: "Hire at",
};

/** The target a click on tile (tx, ty) means: a person first (their body stands on the tile above their feet), then anything else there (§5.3). */
export function pickTarget<T extends { kind: string; tiles: { x: number; y: number }[] }>(targets: T[], tx: number, ty: number): T | undefined {
  const on = (t: T) => t.tiles.some((c) => c.x === tx && (c.y === ty || (t.kind === "person" && c.y === ty + 1)));
  return targets.find((t) => t.kind === "person" && on(t)) ?? targets.find(on);
}
