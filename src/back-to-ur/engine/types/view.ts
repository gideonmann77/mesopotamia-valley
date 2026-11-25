import type { FlightItem } from "./actions.ts";
// The player-visible view (docs/engine/README.md §17.2). Built by engine/view.ts as a pure
// whitelist projection of the state. The client mirrors these types.

import type { Watch } from "../calendar.ts";
import type { Band } from "../money.ts";
import type { ActionType } from "./actions.ts";
import type { King, LineFact, LineSide, Mark, Season, SeasonTag, TabletKind, Venue } from "./content.ts";
import type { Phase } from "./state.ts";

export type Level = 0 | 1 | 2 | 3;

export type ViewSign =
  | { glyph: string; id?: string; translit?: string; damaged?: boolean }
  | { unlisted: number };

/** §17.2: a flight candidate, as `flight_take` takes it, with its label and bulk */
export interface FlightEntry { item: FlightItem; label: string; bulk_milli: number;
  /** §24.7 a helped townsperson: why he is offered; once asked, his answer and whether he comes */
  why?: string; answer?: string; coming?: boolean }

export interface ViewTablet {
  id: string;
  kind_known: TabletKind | null;
  /** §7.1 the king's tablet (never offered to break or hide) */
  kings: boolean;
  state_word: "held" | "settled" | "broken" | "voided" | "lost" | "hidden" | "uncollectable";
  physical: {
    condition: "intact" | "damaged" | "broken";
    envelope: { present: boolean; intact: boolean };
    seals: number;
    lines: number;
    where: "carried" | "house" | "hidden" | "elsewhere" | "lost";
  };
  lines: {
    side: LineSide;
    signs: ViewSign[];
    translit?: string;
    translation?: string;
    heard?: { from: string; text: string };
  }[];
  facts_read: Partial<Record<LineFact, boolean>>;
  seals: { owner_known: string | null; formula?: string; signs: ViewSign[]; matches_seen: boolean | null }[];
}

export interface View {
  phase: Phase;
  time: {
    yearname: string;
    king: King;
    year: number;
    month: number;
    month_id: string;
    day: number;
    date_day: number;
    watch: Watch;
    moments_left: number;
    season: Season;
    tags: SeasonTag[];
    weather: { rain: boolean; kind: string; cold: boolean; hot: boolean };
    festival: null | { rite: string; name: string; deity: string | null };
  };
  player: {
    district: string;
    place: string | null;
    with_person: string | null;
    silver_grains: number;
    /** §7.1 the king's tablet has been shown at the toll (it is not offered again) */
    pass_shown: boolean;
    inventory: { lot: string; good: string; qty: number; where: "carried" | "house" | "boat" }[];
    carry: { capacity_milli: number; load_milli: number; carriers: { kind: string; capacity_milli: number; /** the id `dismiss` takes; null for the owned donkey */ hire: string | null }[] };
    needs: { food: Level; drink: Level; rest: Level; clothing: Level; house: Level; donkey: Level | null };
    conditions: { kind: string; days_left: number }[];
    worn: { garment: string | null; cloak: string | null; amulet: string | null };
    standing: { ward: Band; merchants: Band; temple: Band; garrison: Band };
    detained: boolean;
    seal: { formula: string };
    name: string;
    weights_owned: ("true_set" | "false_set")[];
    visited_places: string[];
    visited_districts: string[];
  };
  district: {
    id: string;
    /** §17.2, §24.6: every person present this watch, principals and townspeople */
    people: {
      id: string; name: string; role: string; title: string; place: string | null; at_door: boolean;
      spot: string | null; x: number | null; y: number | null;
      looks: { build: string; age: string; sex: "m" | "f"; garment: string; colour: string; trim: string | null; head: string; beard: boolean; carried: string } | null;
      met: boolean; situation: string | null; activity: string;
    }[];
    interactables: { target: string; kind: "person" | "place" | "exit"; verb: string; actions: ActionType[] }[];
    places_open: string[];
    /** §17.2: what each place that cannot be entered now says at its door (no action needed) */
    doors: { place: string; kind: "closed" | "private" | "expects" | "sealed"; label: string; line: string; opens: string | null }[];
  };
  here: {
    place: string | null;
    market: { good: string; ask: [number, number, number]; bid: [number, number, number]; per_qty: number; refused: boolean }[];
    services: { service: string; kind: string; price_grains: number | null; price_sila: number | null; per: string }[];
    /** `subjects`: what this person can speak of, most relevant first (§17.4) */
    person: {
      id: string; says: string; subjects: string[];
      /** §17.4.1 "Ask about…" in the world's words, and how many of the three free questions are left this watch */
      topics: { subject: string; label: string }[];
      free: number;
      /** §24.6 the request he has made and the player has not answered */
      hook?: {
        id: string; kind: string; grains: number | null; good: string | null; target: string | null;
        /** §24.6 additions: the request in a few words, what to do, where (place or spot id), how many, what he would owe */
        label?: string; goal?: string; place?: string | null; qty?: number | null; favour?: string | null; reward_grains?: number | null; reward_goods?: { good: string; qty: number } | null;
      } | null;
    } | null;
    /** §17.2: inside a place where nobody is this watch, who keeps it and when to come back */
    empty?: string | null;
    /** §17.2 the here verbs: what can be done where he stands, with cost and, when not now, why */
    verbs: HereVerb[];
  };
  tablets: ViewTablet[];
  credit: { tablet: string; role: "creditor" | "debtor"; counterparty: string; due_label?: string; owed_grains?: number; status_word: string;
    /** what is pledged on the debt (a lot, a field place, a person), if anything */
    pledge: { kind: "object" | "field" | "person" | "slave"; ref: string } | null }[];
  jobs: {
    id: string; title: string; giver: string; claim_text: string; reward: string; status: string;
    deadline_day: number; /** the deadline as a written date, e.g. "8/IX/Si 10" */ deadline_label: string; tablet: string | null;
    /** `now`: that place can be entered, or that person met there, this watch (§17.2) */
    markers: { district: string; place: string | null; person: string | null; now: boolean }[];
    dossier: { method: string; text: string; source: string }[];
    /** an errand's goal as its giver asks it (an action and its params); null for other commissions */
    goal: { action: string; params: Record<string, unknown> } | null;
    /** §16 "Usual places": one stable sentence of where and when the goal can be done; null when none */
    usually: string | null;
    /** §16 the guide: when it next can be done, while it cannot be now */
    next: string | null;
    /** §16 "The buyer calls out": his line while the errand can be done with him now */
    call: { person: string; text: string } | null;
    /** §16 the panel the errand concerns ("tablets": Tablets & debts is marked while it is open) */
    concerns: "tablets" | null;
  }[];
  /** §16 "The guide": where the one primary label leads, the other errands, and why the lead is not the first */
  guide: { primary: GuideTarget | null; others: GuideTarget[]; why: string | null };
  cases: { id: string; venue: Venue; role: "claimant" | "defendant"; stage: string; session: string | null; /** the game day and watch of the session */ session_day: number | null; session_watch: Watch | null;
    /** the other party; the claim as brought (its tablet only if held); tablets shown and still held; the fine the player still owes */
    counterparty: string; claim: { kind: string; amount_grains: number | null; tablet: string | null }; evidence: string[]; fine_due_grains: number;
    statement?: string; offer?: number; options: ActionType[] }[];
  literacy: {
    known_signs: { id: string; translit: string; reading: string; meaning: string; tier: number; mark: Mark; source?: string }[];
    exposure: Record<string, number>;
    tiers_reached: number[];
  };
  codex: { unlocked: string[]; extra: { id: string; title: string; body: string; mark: Mark; source?: string }[]; precedents: string[] };
  rumours_heard: { text: string; where: string; day: number }[];
  combat: null | { opponent: string; round: number; player_vigour: Level; opponent_vigour: Level; moves: string[] };
  flight: null | { capacity_milli: number; load_milli: number; candidates: FlightEntry[]; taken: FlightEntry[]; hidden: FlightEntry[] };
  epilogue: null | { cause: string; lines: string[]; coda: { id: string; title: string; body: string; mark: Mark; source?: string } | null };
  lessons_pending: { id: string; trigger: string }[];
  actions_available: ActionType[];
  /** §24.6 the requests the player has taken (and those closed since the last dawn) */
  requests?: { id: string; person: string; kind: string; label: string; goal: string; status: "asked" | "taken" | "done" | "failed" | "lapsed" | "refused";
    reason: "lapsed" | "failed" | "dropped" | null; words: string; asked_day: number; until_day: number; until_label: string;
    place: string | null; target: string | null; good: string | null; qty: number | null; grains: number | null; venue: string | null; remedy: string | null;
    favour: string | null; reward_grains: number | null; reward_goods: { good: string; qty: number } | null }[];
  /** §24.6 the favours owed to the player */
  favours?: { id: string; person: string; kind: string; label: string; how: string }[];
  /** §24.6 what the player has learned of the people he has spoken with (#55) */
  people_met: { id: string; name: string; title: string; first_day: number; last: { day: number; watch: string; district: string; place: string | null };
    said: string | null; situation: string | null; fate: "dead" | "departed" | null; spoke_of: string[] }[];
}

/** §17.2 a here verb: the action it sends, what it costs, whether it can be done now and why not. */
export interface HereVerb {
  verb: string;
  label: string;
  action: { type: string; params: Record<string, unknown> } | null;
  moments: number;
  grains: number;
  ok: boolean;
  why: string | null;
  primary: boolean;
}

/** §16 a guide target: an open errand at its first marker, or the player's house (`job` null). */
export interface GuideTarget { job: string | null; title: string; district: string; place: string | null; person: string | null }
