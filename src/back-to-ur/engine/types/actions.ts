// Action types and their params (docs/engine/README.md §17.4). Every action is
// {"type": string, "params": object}. Runtime validation of params lives in engine/params.ts.

import type { InvestigateMethod, LoanType } from "./content.ts";

export type HaggleLevel = 0 | 1 | 2;
export type WeightsChoice = "theirs" | "own_true" | "own_false";
export type TalkTopic = "greet" | "news" | "self" | "work" | "ask_about" | "show_seal" | "show_pass";
export type DueSpec = { month: number; year: number } | "harvest";
export type FlightItem =
  | { silver: true; qty: number }
  | { lot: string; qty?: number }
  | { tablet: string }
  | { person: string };

/** Params of every action type. */
export interface ActionParams {
  // Time and body
  wait: { watches: number };
  sleep: Record<string, never>;
  rest: { watches: number };
  eat: { good: string; lots: number };
  drink: { source: string };
  wear: { good: string };
  remove: { slot: "garment" | "cloak" | "amulet" };
  seek_healer: { place: string };
  repair_house: { method: "self" | "hire" };
  store: { lot?: string; tablet?: string; qty?: number };
  take: { lot?: string; tablet?: string; qty?: number };
  // Movement and hiring
  travel: { district: string; mode?: "walk" | "boat" };
  enter: { place: string };
  leave: Record<string, never>;
  leave_word: { place: string };
  approach: { person: string };
  hire: { kind: string; days: number };
  dismiss: { hire: string };
  rent: { what: "storage" | "room"; months: number };
  work: { watches: number };
  // Talk and trade
  talk: { person: string; topic: TalkTopic; subject?: string };
  buy: { good: string; qty: number; haggle: HaggleLevel; weights: WeightsChoice; eat?: boolean };
  sell: { good: string; qty: number; haggle: HaggleLevel; weights: WeightsChoice };
  check_weights: { person?: string };
  give: { person: string; silver_grains?: number; lot?: string; /** §16 hand over what this errand asks */ job?: string };
  // Credit and tablets
  lend: {
    person: string; kind: "silver" | "barley"; amount: number; loan_type: LoanType; due: DueSpec;
    pledge?: { lot?: string; field?: string; person?: string }; clauses?: string[]; witnesses?: string[];
  };
  borrow: {
    person: string; kind: "silver" | "barley"; amount: number; loan_type: LoanType; due: DueSpec;
    pledge?: { lot?: string; field?: string; person?: string }; clauses?: string[]; witnesses?: string[];
  };
  collect: { tablet: string };
  repay: { tablet: string; amount: number; receipt?: boolean };
  extend: { tablet: string; months: number };
  forgive: { tablet: string };
  forfeit_pledge: { tablet: string };
  set_work: { person: string; level: "none" | "light" | "hard" };
  release: { person: string };
  read: { tablet: string };
  ask_reading: { tablet: string; person: string };
  open_envelope: { tablet: string };
  break_tablet: { tablet: string };
  hide_tablet: { tablet: string };
  retrieve_tablet: { tablet: string };
  request_certificate: { tablet_ref: string; witnesses: string[] };
  commission_forgery: { person: string; template: string; slots: Record<string, string | number> };
  // Literacy
  study: Record<string, never>;
  tutor: { person: string; tablet: string };
  // Commissions
  accept_job: { job: string };
  decline_job: { job: string };
  investigate: { job: string; method: InvestigateMethod; person?: string; target?: string };
  demand: { job: string };
  seize: { job?: string; tablet?: string; target: "goods" | "person" | "field"; item?: string };
  request_order: { job?: string; tablet?: string; kind: string };
  search: { place: string; for: string };
  return_job: { job: string; report: "recovered" | "void" | "false" | "failed" };
  denounce: { job: string; person?: string };
  // Law
  sue: { defendant: string; claim: { kind: string; amount?: number; tablet?: string }; venue: "elders" | "judges" };
  appear: { case: string; evidence: string[]; witnesses: string[] };
  swear: { case: string };
  refuse_oath: { case: string };
  settle: { case: string; amount_grains: number };
  accept_offer: { case: string };
  pay_fine: { case: string; amount_grains: number };
  // Rites, combat, ending, meta
  rite: { remedy: string; question?: string };
  attack: { person: string; weapon?: string };
  stance: { move: "strike" | "guard" | "grapple" | "flee" | "yield" | "speak" };
  after_combat: { choice: "spare" | "kill" | "bind" | "take_purse" };
  flight_take: { item: FlightItem };
  flight_leave: { item: FlightItem };
  flight_hide: { item: FlightItem };
  flight_ask: { person: string };
  flight_depart: Record<string, never>;
  ack_lesson: { lesson: string };
  answer_hook: { hook: string; choice: "take" | "refuse" | "drop" };
}

export type ActionType = keyof ActionParams;

/** Every action type of §17.4, in the spec's table order. */
export const ACTION_TYPES: readonly ActionType[] = [
  "wait", "sleep", "rest", "eat", "drink", "wear", "remove", "seek_healer", "repair_house", "store", "take",
  "travel", "enter", "leave", "leave_word", "approach", "hire", "dismiss", "rent", "work",
  "talk", "buy", "sell", "check_weights", "give",
  "lend", "borrow", "collect", "repay", "extend", "forgive", "forfeit_pledge", "set_work", "release", "read",
  "ask_reading", "open_envelope", "break_tablet", "hide_tablet", "retrieve_tablet", "request_certificate",
  "commission_forgery",
  "study", "tutor",
  "accept_job", "decline_job", "investigate", "demand", "seize", "request_order", "search", "return_job", "denounce",
  "sue", "appear", "swear", "refuse_oath", "settle", "accept_offer", "pay_fine",
  "rite", "attack", "stance", "after_combat", "flight_take", "flight_leave", "flight_hide", "flight_ask",
  "flight_depart", "ack_lesson", "answer_hook",
];

/** An action as received over the API: params are validated at dispatch. */
export interface Action<T extends ActionType = ActionType> {
  type: T;
  params: ActionParams[T];
}

/** The untyped form accepted by the dispatcher before validation. */
export interface RawAction {
  type: string;
  params?: unknown;
}

/** Rejection codes of §17.4 and §21.2. */
export type RejectionCode =
  | "bad_params" | "unknown_action" | "wrong_phase" | "game_over" | "detained" | "in_combat"
  | "not_here" | "closed" | "stale" | "not_enough_silver" | "not_enough_goods" | "overloaded"
  | "no_scribe" | "no_witnesses" | "refused" | "no_claim_tablet" | "not_due" | "session_closed"
  | "capacity" | "no_house" | "unknown_target" | "too_many_jobs" | "already_decided" | "cannot_read"
  | "not_implemented";

/** Actions still allowed in the flight phase (§15.3). */
export const FLIGHT_ACTIONS: readonly ActionType[] = [
  "flight_take", "flight_leave", "flight_hide", "flight_ask", "flight_depart", "ack_lesson",
];

/** Actions allowed while detained (§11.6). */
export const DETAINED_ACTIONS: readonly ActionType[] = ["wait", "sleep", "talk", "settle", "give", "ack_lesson"];

/** Actions allowed with a grievous condition (§7.5). */
export const GRIEVOUS_ACTIONS: readonly ActionType[] = ["rest", "wait", "sleep", "talk", "rite", "seek_healer", "ack_lesson"];
