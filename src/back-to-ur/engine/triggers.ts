// Lesson triggers (docs/engine/README.md §16). Each fires once per game.

export const TRIGGERS = [
  "arrival", "royal_pass_shown", "first_silver_weighed", "first_unreadable_tablet", "first_purchase",
  "first_sale", "first_haggle_refused", "first_overloaded", "first_price_season_turn", "first_sign_learned",
  "first_tier_reached", "first_reading_heard", "first_envelope", "first_tablet_written", "first_loan_made",
  "first_loan_taken", "first_pledge", "first_payment_received", "first_default", "first_pre_edict_tablet",
  "first_rebel_date", "first_job_offered", "first_clue", "first_witness_asked", "first_search_attempt",
  "first_summons", "first_hearing", "first_oath_ordered", "first_oath_sworn", "first_settlement",
  "first_verdict", "first_seizure", "first_cheated_noticed", "first_false_weights_detected", "first_need_low",
  "first_rain", "first_roof_leak", "first_cold_without_cloak", "first_illness", "first_combat", "first_wound",
  "first_festival", "first_rite", "first_dream", "first_evening_home", "first_night_home", "first_standing_band",
  "first_rumour_heard", "first_rumour_about_player", "first_codex_entry", "flight_begins",
] as const;

export type FixedTrigger = (typeof TRIGGERS)[number];
/** A fixed trigger, or a parametric one: first_enter:<place id>, first_meet:<person id>, first_secret:<person id>. */
export type Trigger = FixedTrigger | `first_enter:${string}` | `first_meet:${string}` | `first_secret:${string}`;

const FIXED = new Set<string>(TRIGGERS);

/** Whether a string names a §16 trigger (parametric families must name a place or person id). */
export function isTrigger(t: string): boolean {
  if (FIXED.has(t)) return true;
  if (t.startsWith("first_enter:")) return /^place\.[a-z0-9_]{1,47}$/.test(t.slice(12));
  if (t.startsWith("first_meet:")) return /^person\.[a-z0-9_]{1,47}$/.test(t.slice(11));
  if (t.startsWith("first_secret:")) return /^person\.[a-z0-9_]{1,47}$/.test(t.slice(13));
  return false;
}

/** The id a parametric trigger names (place or person), or null. */
export function triggerTarget(t: string): string | null {
  if (t.startsWith("first_enter:")) return t.slice(12);
  if (t.startsWith("first_meet:")) return t.slice(11);
  if (t.startsWith("first_secret:")) return t.slice(13);
  return null;
}
