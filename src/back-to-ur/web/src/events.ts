// Event queue and presenters (docs/client/README.md §7.2, §11). Each engine event type has one
// presenter. Non-modal presenters return at once; modal ones hold the queue until dismissed.
// Unknown types are ignored, never displayed (§8). Pure apart from what presenters do.

import type { EventType, GameEvent } from "../../engine/types/events.ts";

export type Presenter =
  | "frame" | "notice" | "vignette" | "speech" | "trade" | "ledger" | "tablet" | "learned"
  | "commission" | "court" | "standing" | "scene" | "combat" | "ending" | "request" | "favour" | "ignore";

const groups: [Presenter, EventType[]][] = [
  ["frame", ["time_passed", "day_began", "month_began", "year_began"]],
  ["notice", ["weather", "festival", "scheduled", "ambient"]],
  ["vignette", ["arrived", "entered", "met"]],
  ["speech", ["said", "rumour", "lesson"]],
  ["trade", ["bought", "sold", "haggle_refused", "cheated_noticed", "weights_checked", "false_weights_detected", "spoiled"]],
  ["ledger", ["loan_written", "payment", "default", "extended", "forgiven", "pledge_taken", "pledge_forfeited", "pledge_ran"]],
  ["tablet", ["tablet_received", "tablet_broken", "tablet_lost", "tablet_found", "envelope_opened", "reading_heard"]],
  ["learned", ["sign_learned", "tier_reached", "codex_unlocked"]],
  ["commission", ["job_offered", "job_accepted", "clue", "job_closed"]],
  ["court", ["summons", "hearing", "oath_ordered", "oath_sworn", "settled", "verdict", "fine", "detained", "released"]],
  ["standing", ["standing_band"]],
  ["scene", ["dream", "divination", "rite_done"]],
  ["notice", ["misfortune", "windfall", "illness", "recovered", "need_low", "ate", "fainted", "roof_leak", "house_collapsed", "donkey"]],
  ["combat", ["combat_began", "combat_round", "combat_ended"]],
  ["ending", ["death", "city_empties", "flight_choice", "departed", "game_over"]],
  ["request", ["hook_taken", "hook_done", "hook_refused", "hook_lapsed"]],
  ["favour", ["favour_used"]],
];

/** §7.2 as a table: every engine event type → its presenter. */
export const PRESENTER_OF = Object.fromEntries(groups.flatMap(([p, ts]) => ts.map((t) => [t, p]))) as Record<EventType, Presenter>;

/** Presenters that hold the queue until the player dismisses them (§7.2: tablet received/opened, court, combat, scenes, ending). */
export const MODAL_PRESENTERS: ReadonlySet<Presenter> = new Set<Presenter>(["tablet", "court", "scene", "combat", "ending"]);

export function presenterFor(type: string): Presenter {
  return (PRESENTER_OF as Record<string, Presenter>)[type] ?? "ignore";
}

/** How one event is shown: the presenter of §7.2 resolved to a concrete surface. */
export type Presentation =
  | { kind: "ignore" }
  | { kind: "frame"; blackout: boolean }
  | { kind: "vignette" }
  | { kind: "speech"; person: string | null; lesson: string | null; tablet?: string | null }
  | { kind: "learned" }
  /** §5.0 rule 1: the player's own thought above his head, and the log */
  | { kind: "thought" }
  /** the log only (and folded into the word of the day at dawn) */
  | { kind: "log" }
  /** a servant's answer at a door: a line above the door, and the log */
  | { kind: "door" }
  | { kind: "card"; card: "plain" | "trade" | "ledger" | "tablet" | "commission" | "place" | "person" | "court" | "request" | "favour"; modal: false; params?: Record<string, string> }
  | { kind: "panel"; panel: "tablet" | "court" | "combat" | "rite" | "ending"; modal: boolean; params: Record<string, string> };

/** Only these data fields ever leave an event for a panel (§8: unknown fields are ignored). */
const ID_FIELDS = ["tablet", "job", "person", "case", "hook"] as const;

function ids(e: GameEvent): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of ID_FIELDS) {
    const v = (e.data as Record<string, unknown>)?.[k];
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

const NEWS = new Set(["weather", "festival", "scheduled", "ambient"]);
const SCENE_OF: Record<string, string> = { dream: "dream", divination: "omen", rite_done: "offering" };
const COURT_HOLDS = new Set(["summons", "oath_ordered", "verdict"]);

export function presentation(e: GameEvent): Presentation {
  const p = presenterFor(e.type);
  const params = ids(e);
  switch (p) {
    case "ignore": return { kind: "ignore" };
    case "frame": return { kind: "frame", blackout: e.type === "month_began" || e.type === "year_began" };
    // §7.2 no notice cards: the world's news goes to the log (and the word of the day); the player's own lot is his thought
    case "notice": return NEWS.has(e.type) ? { kind: "log" } : { kind: "thought" };
    case "vignette":
      if (e.type === "arrived") return { kind: "vignette" };
      // "You meet X." comes as he greets, with him on screen: a record for the log
      if (e.type === "met") return { kind: "log" };
      return { kind: "card", card: "place", modal: false, ...(Object.keys(params).length ? { params } : {}) };
    case "speech": {
      const lesson = e.type === "lesson" && typeof e.data.lesson === "string" ? e.data.lesson : null;
      // a servant's answer at a door: a place and no person (engine leave_word) is a notice card
      if (e.type === "said" && typeof e.data?.place === "string" && !params.person) return { kind: "door" };
      if (e.type === "said") return { kind: "speech", person: params.person ?? null, lesson, tablet: params.tablet ?? null };
      return { kind: "speech", person: params.person ?? null, lesson };
    }
    case "standing": return { kind: "speech", person: params.person ?? null, lesson: null };
    case "learned": return { kind: "learned" };
    case "trade": return { kind: "card", card: "trade", modal: false };
    case "ledger": return { kind: "card", card: "ledger", modal: false, params };
    case "commission": return { kind: "card", card: "commission", modal: false, params };
    // engine §24.5: a request's course, in the person's voice; the Commissions' Requests follow (client §7.2)
    case "request": return { kind: "card", card: "request", modal: false, params };
    // engine §24.5.2: where the favour served (trade panel, court, talk), else a notice (client §7.2)
    case "favour": return { kind: "card", card: "favour", modal: false, params: { ...params, ...(typeof e.data.kind === "string" ? { kind: e.data.kind } : {}) } };
    case "tablet":
      if (e.type === "tablet_received" || e.type === "envelope_opened") return { kind: "panel", panel: "tablet", modal: true, params };
      return { kind: "card", card: "tablet", modal: false, params };
    case "court": return { kind: "panel", panel: "court", modal: COURT_HOLDS.has(e.type), params: { ...params, event: e.type } };
    case "scene": return { kind: "panel", panel: "rite", modal: true, params: { scene: SCENE_OF[e.type] } };
    case "combat": return { kind: "panel", panel: "combat", modal: false, params: { event: e.type } };
    case "ending": {
      const stage = e.type === "death" ? "death" : e.type === "city_empties" || e.type === "flight_choice" ? "carry" : "epilogue";
      return { kind: "panel", panel: "ending", modal: stage !== "carry", params: { stage } };
    }
  }
  return { kind: "ignore" };
}

/** Called for each event; return a promise to hold the queue (modal), or nothing to go on. */
export type Present = (p: Presenter, e: GameEvent) => Promise<void> | void;

export class EventQueue {
  private tail: Promise<void> = Promise.resolve();
  private pending = 0;
  constructor(private present: Present) {}

  /** True when no batch of events is waiting or being presented. */
  get idle() { return this.pending === 0; }

  /** Present the events in order after any still showing. Resolves when all are done. */
  push(events: readonly GameEvent[]): Promise<void> {
    this.pending++;
    const run = async () => {
      try {
        for (const e of events) {
          const p = presenterFor(e.type);
          if (p === "ignore") continue;
          const r = this.present(p, e);
          if (r) await r;
        }
      } finally {
        this.pending--;
      }
    };
    this.tail = this.tail.then(run, run);
    return this.tail;
  }
}
