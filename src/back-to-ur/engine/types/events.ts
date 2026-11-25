// Event types (docs/engine/README.md §17.3). Each event is {type, t: {day, watch}, text, data};
// `text` is final English from content templates; `data` holds only player-visible ids and numbers.

import type { Watch } from "../calendar.ts";

export const EVENT_TYPES = [
  "time_passed", "day_began", "month_began", "year_began", "weather", "festival", "scheduled",
  "ambient", "arrived", "entered", "met", "said", "bought", "sold", "haggle_refused",
  "cheated_noticed", "weights_checked", "false_weights_detected", "spoiled", "loan_written",
  "payment", "default", "extended", "forgiven", "pledge_taken", "pledge_forfeited", "pledge_ran",
  "tablet_received", "tablet_broken", "tablet_lost", "tablet_found", "envelope_opened",
  "reading_heard", "sign_learned", "tier_reached", "job_offered", "job_accepted", "clue",
  "job_closed", "summons", "hearing", "oath_ordered", "oath_sworn", "settled", "verdict", "fine",
  "detained", "released", "standing_band", "rumour", "dream", "divination", "rite_done",
  "misfortune", "windfall", "illness", "recovered", "need_low", "ate", "fainted", "roof_leak",
  "house_collapsed", "donkey", "combat_began", "combat_round", "combat_ended", "death",
  "codex_unlocked", "lesson", "city_empties", "flight_choice", "departed", "game_over",
  "hook_taken", "hook_done", "hook_refused", "hook_lapsed", "favour_used",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export type EventData = Record<string, string | number | boolean | null | (string | number)[]>;

export interface GameEvent {
  type: EventType;
  t: { day: number; watch: Watch };
  text: string;
  data: EventData;
}
