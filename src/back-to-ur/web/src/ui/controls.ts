// §7.1 as the controls registry: every engine action type has exactly one control in the
// interface — the panel (or prompt surface) that holds it and the words on its button. The type
// is a full Record over ActionType, so a new engine action fails to compile until it has a place.
// Panels take their button words from here; the view decides whether a control is offered.

import type { ActionType } from "../../../engine/types/actions.ts";

export type PanelName =
  | "pause" | "place" | "carry" | "storage" | "movement" | "dialogue" | "trade" | "credit" | "tablet"
  | "commissions" | "court" | "rite" | "combat" | "ending" | "lesson";

export interface Control { panel: PanelName; label: string }

const c = (panel: PanelName, label: string): Control => ({ panel, label });

export const ACTION_CONTROLS: Record<ActionType, Control> = {
  wait: c("pause", "Wait"),
  sleep: c("place", "Sleep"),
  rest: c("place", "Rest"),
  eat: c("carry", "Eat"),
  drink: c("carry", "Drink"),
  wear: c("carry", "Wear"),
  remove: c("carry", "Take off"),
  seek_healer: c("place", "See the healer"),
  repair_house: c("place", "Repair the roof"),
  store: c("storage", "Store"),
  take: c("storage", "Take"),
  travel: c("movement", "Go"),
  enter: c("movement", "Enter"),
  leave: c("movement", "Leave"),
  leave_word: c("movement", "Leave word"),
  approach: c("movement", "Go up to"),
  hire: c("place", "Hire"),
  dismiss: c("place", "Dismiss"),
  rent: c("place", "Rent"),
  work: c("place", "Work here"),
  talk: c("dialogue", "Speak"),
  buy: c("trade", "Buy"),
  sell: c("trade", "Sell"),
  check_weights: c("trade", "Check the weights"),
  give: c("dialogue", "Give…"),
  lend: c("credit", "Lend"),
  borrow: c("credit", "Borrow"),
  collect: c("credit", "Collect"),
  repay: c("credit", "Repay"),
  extend: c("credit", "Extend"),
  forgive: c("credit", "Forgive"),
  forfeit_pledge: c("credit", "Forfeit the pledge"),
  set_work: c("credit", "Set the pledge to work"),
  release: c("credit", "Release"),
  read: c("tablet", "Read"),
  ask_reading: c("tablet", "Ask someone to read it"),
  open_envelope: c("tablet", "Open the envelope"),
  break_tablet: c("tablet", "Break"),
  hide_tablet: c("tablet", "Hide here"),
  retrieve_tablet: c("storage", "Retrieve"),
  request_certificate: c("dialogue", "Declare a lost tablet void"),
  commission_forgery: c("dialogue", "Have a tablet written"),
  study: c("place", "Study"),
  tutor: c("place", "Take a lesson"),
  accept_job: c("commissions", "Accept"),
  decline_job: c("commissions", "Decline"),
  investigate: c("commissions", "Investigate"),
  demand: c("commissions", "Demand"),
  seize: c("commissions", "Seize"),
  request_order: c("commissions", "Ask the judges for an order"),
  search: c("commissions", "Search"),
  return_job: c("commissions", "Report back"),
  denounce: c("commissions", "Denounce"),
  sue: c("court", "Bring a case"),
  appear: c("court", "Appear"),
  swear: c("court", "Swear"),
  refuse_oath: c("court", "Refuse"),
  settle: c("court", "Settle"),
  accept_offer: c("court", "Accept the offer"),
  pay_fine: c("court", "Pay the fine"),
  rite: c("rite", "Make an offering"),
  attack: c("dialogue", "Attack…"),
  stance: c("combat", "Move"),
  after_combat: c("combat", "Decide"),
  flight_take: c("ending", "Take"),
  flight_leave: c("ending", "Leave behind"),
  flight_hide: c("ending", "Hide in the vault"),
  flight_ask: c("ending", "Ask to come"),
  flight_depart: c("ending", "Set out"),
  ack_lesson: c("lesson", "Understood"),
  answer_hook: c("dialogue", "Answer"),
};

export const PANEL_OF_ACTION = (t: ActionType): PanelName => ACTION_CONTROLS[t].panel;
export const labelOf = (t: ActionType): string => ACTION_CONTROLS[t].label;

/** The view offers this action now (the client never offers what the view does not). */
export function offered(actions: readonly string[] | undefined, t: ActionType): boolean {
  return !!actions?.includes(t);
}
