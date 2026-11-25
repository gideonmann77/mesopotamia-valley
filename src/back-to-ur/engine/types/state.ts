// Game state (docs/engine/README.md, every system). The state is plain JSON: integers, strings,
// booleans, arrays and objects only (§4: canonical, integer-only). It holds hidden facts; only
// engine/view.ts decides what the player sees, by whitelist.
//
// Every system's fields exist from new_game on (empty until the system is implemented), so later
// stages fill them in without changing this shape. A system that needs a new field adds it here,
// with an initial value in engine/newgame.ts, and documents it in engine/CONTRIBUTING.md.

import type { Watch } from "../calendar.ts";
import type {
  DomainId, Faction, LineFact, LineSide, LoanType, Mark, SignToken, TabletKind, TruthKind, Venue,
  VoidReason, FalseKind, ClaimKind, InvestigateMethod, RemedyKind,
} from "./content.ts";
import type { ActionType, RawAction } from "./actions.ts";

export type Phase = "play" | "flight" | "ended";
export type Heaven = "silent" | DomainId;

/** §9.6 legal climate (hidden). */
export interface LegalClimate {
  edict_at_ur: boolean;
  rebel_dates: "accepted" | "doubted";
  renewals: "new_debt" | "look_through";
  crown_review: "reviewed" | "left";
}

/** Hidden per-game facts drawn at game start (§9.6, §14.1, §15.1). Never in the view. */
export interface HiddenState {
  heaven: Heaven;
  end_day: number;
  climate: LegalClimate;
  /** scripted setup applied by tools and tests (§2.1); recorded so replay reproduces the game */
  setup: Record<string, unknown> | null;
}

// ---------- the player ----------

export type ConditionKind = "fever" | "flux" | "weakness" | "bruised" | "wounded" | "grievous";

export interface Condition {
  kind: ConditionKind;
  days_left: number;
  /** day the condition began */
  since: number;
  /** treated by an āšipu or healer */
  treated?: boolean;
}

export interface WornItem {
  good: string;
  /** 100 → 0 (§7.2) */
  wear: number;
  quality: number;
  warmth: number;
}

export interface Hire {
  id: string;
  kind: string;
  service: string | null;
  days_left: number;
  /** carrier capacity in milli-bulk added (porter 6000, donkey 15000, boat 400000) */
  capacity_milli: number;
}

export interface Rental {
  place: string;
  what: "storage" | "room";
  until_day: number;
}

export interface PlayerState {
  name: string;
  name_signs: SignToken[];
  father: string;
  seal: { formula: string; signs: SignToken[] };
  home: string;
  district: string;
  place: string | null;
  with_person: string | null;
  /** the last words a person spoke to the player (§17.2 here.person.says); absent before anyone speaks */
  heard_from?: { person: string; text: string } | null;
  /** carried silver */
  silver_grains: number;
  /** silver stored at the house */
  house_silver_grains: number;
  needs: { satiety: number; thirst: number; fatigue: number };
  /** consecutive watches with a need at 0 (§7.1) */
  zero_need_watches: number;
  conditions: Condition[];
  worn: { garment: WornItem | null; cloak: WornItem | null; amulet: string | null };
  /** −100..100 per faction (§12.1); only bands are shown */
  standing: Record<Faction, number>;
  detained: { venue: string; until_day: number; case: string | null } | null;
  weights_owned: ("true_set" | "false_set")[];
  visited_places: string[];
  visited_districts: string[];
  /** people the player has met (talked with) */
  met: string[];
  /** word left with the servant of a private house (§5.4 leave_word): its master receives him at home */
  word_left?: { place: string; person: string; day: number }[];
  /** §2.1 a game set up past the toll: no errand is offered in it (#60) */
  past_toll?: boolean;
  /** §17.4.1 questions put to each person in the current watch (`watch_start`: its first moment) */
  talk_count?: { watch_start: number; counts: Record<string, number> };
  /** §17.4.1 the last answer each person gave on each subject, for "As I said" */
  answers?: Record<string, Record<string, string>>;
  /** content events with readings the player has seen (events.md), newest last, at most 12 (§17.4 news) */
  events_seen?: { id: string; day: number }[];
  /** seals the player has seen (owner ids) */
  seals_seen: string[];
  hires: Hire[];
  rentals: Rental[];
  donkey: { owned: boolean; unfed_days: number; lame_days: number } | null;
  house: { roof: number; collapsed: boolean; leaking_today: boolean };
  alive: boolean;
  /** what the player is doing while an action passes time (rest, work, sleep); null between actions (§5.5, §7.1) */
  activity: "rest" | "work" | "sleep" | null;
  /** last day temple standing was lost to poor dress (at most once a day, §7.2); −1 never */
  dress_penalty_day: number;
}

// ---------- goods ----------

export type LotWhere = "carried" | "house" | "boat" | `place:${string}`;

export interface Lot {
  lot: string;
  good: string;
  qty: number;
  where: LotWhere;
  acquired_day: number;
  /** held as a pledge (cannot be sold or used, §9.3) */
  pledged_to?: string | null;
  /** wear of a garment taken off (§7.2); absent = 100 */
  wear?: number;
}

// ---------- tablets (§10) ----------

export interface TabletSign {
  /** a sign id, or an unlisted token's text (never sent unless the line is readable) */
  sign?: string;
  unlisted?: string;
}

export interface TabletLine {
  side: LineSide;
  fact: LineFact | null;
  signs: TabletSign[];
  translit: string;
  translation: string;
  /** rendered as the nearest sum (§3.8); never shown */
  approximate?: boolean;
}

export interface TabletSeal {
  owner: string | null;
  formula: string;
  genuine: boolean;
  signs: SignToken[];
}

export interface Tablet {
  id: string;
  kind: TabletKind;
  template: string;
  date: { yearname: string; month: number; day: number };
  parties: Record<string, string>;
  witnesses: string[];
  seals: TabletSeal[];
  sums: { silver_grains: number; barley_sila: number; goods: { good: string; qty: number }[] };
  loan_type: LoanType | null;
  due: { month: number; year: number } | "harvest" | null;
  clauses: string[];
  envelope: { present: boolean; intact: boolean; matches_inner: boolean };
  condition: "intact" | "damaged" | "broken";
  status: "valid" | "voided" | "settled";
  location: "held" | "stored" | "hidden" | "lost" | "destroyed";
  /** who holds it (for location held): "player" or a person id */
  holder: string;
  /** where a stored tablet is kept: "house", or a place id (chapel deposit, rented storage) */
  kept_at: string | null;
  authenticity: "genuine" | "forged";
  tells: ("seal_mismatch" | "dead_witness" | "bad_year_name" | "fresh_clay")[];
  lines: TabletLine[];
  /** indices into the flattened sign list of lost signs */
  damaged_signs: number[];
  uncollectable: boolean;
  /** facts the player has read (line fact → true) */
  facts_read: Partial<Record<LineFact, boolean>>;
  /** heard readings: line index → reader */
  heard: { line: number; from: string; text: string }[];
  /** slot values it was written with (hidden; used by systems) */
  slots: Record<string, string | number | { translit: string; gloss: string }>;
  /** a commissioned forgery: the day it is handed to the player (§10.3) */
  ready_day?: number;
}

// ---------- people ----------

export interface NpcState {
  alive: boolean;
  fled: boolean;
  detained: boolean;
  ill: { kind: ConditionKind; days_left: number } | null;
  pledged_to_player: boolean;
  in_combat: boolean;
  /** monthly budget (§9.4); starts from content household */
  savings_grains: number;
  barley_sila: number;
  /** bribed by the player for a case or reading (§11.3, §10.4) */
  bribed: string[];
  /** discovered secrets (ids) */
  secrets_discovered: string[];
  /** deeds already mentioned to the player (§12.3) */
  mentioned_deeds: string[];
  /** a pledged person's health (§9.3) */
  health: number;
  work_level: "none" | "light" | "hard";
  /** combat vigour lost */
  hurt: number;
  /** sworn falsely on this day (for N1 under oath_nanna, §14.3) */
  false_oath_days: number[];
  /** a slave pledge forfeited to the player (§9.3): now the player's */
  owned_by_player: boolean;
}

// ---------- trade (§8) ----------

export interface TradeRecord {
  seq: number;
  day: number;
  person: string | null;
  good: string;
  side: "buy" | "sell";
  /** grains short-weighted by the counterparty (hidden until weights are checked) */
  short_grains: number;
  checked: boolean;
  /** grains the player gained with false weights on this trade (0 if honest) */
  player_cheat_grains?: number;
  /** the player's false weights were detected on this trade (the trade was undone; a claim of 3× for the law system) */
  detected?: boolean;
}

export interface MarketState {
  /** district → good → drift permille (800-1250) */
  drift: Record<string, Record<string, number>>;
  /** person|good refusals until the next day */
  refusals: { person: string; good: string; day: number }[];
  shocks: { good: string; permille: number; until_day: number }[];
  trades: TradeRecord[];
  /** places of these kinds closed for one watch of a day (ambient effect close_places, §3.12) */
  closures?: { day: number; watch: string; kinds: string[] }[];
}

/** Double-entry ledger (§8.6): the sum over accounts never changes. */
export interface Ledger {
  silver: Record<string, number>;
  barley: Record<string, number>;
}

// ---------- credit (§9) ----------

export interface Debt {
  id: string;
  tablet: string | null;
  creditor: string;
  debtor: string;
  kind: "silver" | "barley";
  principal: number;
  loan_type: LoanType;
  due: { month: number; year: number } | "harvest";
  owed: number;
  paid: number;
  status: "open" | "due" | "defaulted" | "extended" | "paid" | "forgiven" | "void";
  penalty_applied: boolean;
  extended_times: number;
  pledge: { kind: "object" | "field" | "person" | "slave"; ref: string } | null;
}

export interface Pledge {
  id: string;
  debt: string;
  kind: "object" | "field" | "person" | "slave";
  ref: string;
  holder: string;
}

// ---------- commissions (§18) ----------

export type JobStatus =
  | "offered" | "accepted" | "investigating" | "acting" | "closed";
export type JobOutcome =
  | "recovered" | "reported_void" | "reported_false" | "failed" | "expired" | "abandoned";

export interface JobInstance {
  id: string;
  job: string;
  status: JobStatus;
  outcome: JobOutcome | null;
  offered_day: number;
  deadline_day: number;
  /** hidden truth and facts */
  truth: TruthKind | null;
  void_reason: VoidReason | null;
  false_kind: FalseKind | null;
  target: string | null;
  amount: number | null;
  tablet: string | null;
  dossier: { method: InvestigateMethod; text: string; source: string }[];
  visited: string[];
  recovered_grains: number;
  /** #47: an errand's goal quantity counted so far (summed across actions) */
  goal_qty?: number;
  // stage 2b part 2 (commissions, §18): all optional so older literal states stay valid
  /** the giver (content person id) */
  giver?: string;
  /** the party the claim is against, resolved (a person id) or null */
  against?: string | null;
  /** the claim's subject (a person, good or place id) */
  subject?: string | null;
  /** goods recovered for the giver (handed over on return_job) */
  recovered_goods?: { good: string; qty: number }[];
  /** the claim's person was recovered, or the document found, or the giver cleared (scripted claims) */
  achieved?: boolean;
  /** hidden: further tablets generated with the facts (a receipt, a certificate, an original) */
  fact_tablets?: string[];
  /** what the player reported (return_job) */
  report?: "recovered" | "void" | "false" | "failed" | null;
  /** courts decided in the player's presence on this job */
  court_result?: "won" | "lost" | "dismissed" | null;
  /** hidden: draws of the instance in order, for tests of the draw discipline */
  draws?: number[];
}

// ---------- law (§11) ----------

export interface CaseState {
  id: string;
  venue: Venue;
  claimant: string;
  defendant: string;
  claim: { kind: ClaimKind | string; amount: number | null; tablet: string | null };
  stage: "filed" | "summoned" | "hearing" | "oath_ordered" | "decided" | "settled";
  session_day: number | null;
  oath_to: string | null;
  /** hidden: whether the statement to be sworn is objectively true */
  statement_true: boolean | null;
  offer_grains: number | null;
  verdict: "claimant" | "defendant" | "dismissed" | null;
  fine_grains: number;
  fine_paid: number;
  job: string | null;
  // stage 2b part 2 (law, §11): optional so older literal states stay valid
  /** day the case was filed */
  filed_day?: number;
  /** the statement to be sworn (shown to the player when he is ordered to swear) */
  statement?: string | null;
  /** a capital matter (judges only; the player is detained) */
  capital?: boolean;
  /** parties excused once for absence (detained or grievously ill) */
  excused?: string[];
  /** the deed the case is about (injury, seizure, false weights) */
  deed?: string | null;
  /** who owes the fine (a person id or "player") and to whom it is paid (ledger account) */
  fine_from?: string;
  fine_to?: string;
  /** restitution owed by the loser to the winner, in grains (paid like a fine) */
  restitution_grains?: number;
  /** the tablet of no claim or verdict written after judgment */
  outcome_tablet?: string | null;
  /** the claimant's evidence and witnesses as presented (ids) */
  evidence?: string[];
  witnesses?: string[];
  /** the party who offered the settlement in `offer_grains` */
  offer_from?: string | null;
}

/** An order from elders or judges (§11.5): entering a house, holding a free person, taking a field. */
export interface CourtOrder {
  id: string;
  kind: "enter" | "hold" | "field";
  /** the house or field it opens, or the person it allows to be held */
  target: string;
  job: string | null;
  tablet: string | null;
  granted_day: number;
  until_day: number;
}

/** A seizure by the player (§11.5), lawful or wrongful. */
export interface Seizure {
  id: string;
  kind: "goods" | "person" | "field";
  victim: string;
  /** a lot id, a person id or a field place id */
  ref: string;
  day: number;
  lawful: boolean;
  job: string | null;
  grains: number;
  released: boolean;
  /** day the 4-day limit on holding a free person was found broken (wrongful entry) */
  over_limit_day?: number;
}

// ---------- standing and knowledge (§12) ----------

export interface Deed {
  id: string;
  kind: string;
  actor: string;
  victim: string | null;
  place: string | null;
  district: string;
  t: number;
  witnesses: string[];
  known_by: string[];
  public_in: Faction[];
  /** standing deltas per faction, applied once when the faction learns it */
  deltas: Partial<Record<Faction, number>>;
  // stage 2b part 2 (§12.3, §19.3): optional
  /** the legal charge this deed carries if the victim (or an official) learns who did it */
  charge?: { kind: string; grains: number; capital: boolean; claimant: string } | null;
  /** a case has been opened over it */
  case?: string | null;
}

// ---------- heavens and fortune (§14) ----------

export interface FortuneRecord {
  purified_at: number[];
  personal_offering_at: number[];
  kispum_at: number[];
  /** days on which the player swore an objectively false oath */
  false_oath_days: number[];
  rites_by_month: Record<string, number>;
  last_dream: { day: number; valence: "good" | "bad" } | null;
  rites_done: Partial<Record<RemedyKind, number>>;
  // stage 2b part 3 (fortune, rites): optional so older literal states stay valid
  /** F5 fired at this dawn: that night's sleep at home restores 60 */
  disturbed_day?: number;
  /** F9 fired at this dawn: robbers wait in the outer districts that evening and night */
  robbers_day?: number;
  /** tablets lost by F8 (each may turn up again, 1000 bp a day) */
  lost_tablets?: string[];
  /** N1 misfortunes of NPCs, told as news (text from content) */
  npc_news?: { person: string; day: number; text: string; told: boolean }[];
  /** fortune rows that fired for the player (row, day), for the epilogue-free bookkeeping of tests and the bot coverage */
  fired?: { row: string; day: number }[];
  /** temple sleep taken (§14.4 `other`): the next sleep is there */
  temple_sleep_day?: number;
}

// ---------- combat (§19) ----------

export interface CombatState {
  id: string;
  opponent: string;
  round: number;
  player_vigour: number;
  opponent_vigour: number;
  player_lost: number;
  opponent_lost: number;
  player_struck: boolean;
  opponent_struck: boolean;
  attacked_first: "player" | "opponent";
  outcome: "ongoing" | "opponent_down" | "opponent_yielded" | "player_down" | "player_yielded" | "fled" | "ended" | null;
  // stage 2b part 2 (§19): optional
  /** "robber": an unnamed robber on the road (engine-initiated), else a person fight */
  kind?: "robber" | "person";
  player_weapon?: string | null;
  opponent_weapon?: string | null;
  /** the opponent yielded at some point (harm after yielding is charged, §19.3) */
  opponent_yielded?: boolean;
  /** inside the player's house at night (§19.3 night intruder) */
  night_house?: boolean;
  /** moves of the last round, for the view */
  last_moves?: string[];
  /** after_combat has been chosen */
  settled?: boolean;
}

// ---------- flight and ending (§15) ----------

export interface FlightState {
  capacity_milli: number;
  taken: { kind: "silver" | "lot" | "tablet" | "person"; ref: string; qty: number }[];
  hidden: { kind: "silver" | "lot" | "tablet"; ref: string; qty: number }[];
  asked: string[];
  /** §24.7 a townsperson's answer, in his words */
  answers?: Record<string, string>;
}

export interface EpilogueState {
  cause: "flight" | "death_wound" | "death_sentence";
  lines: string[];
}

/** Neutral counts for the epilogue (§15.4), built only from the player's actions. */
export type EpilogueRecord = Record<string, number>;

// ---------- townspeople (§24) ----------

/** A request's course (§24.5): asked, then taken, done, refused or lapsed. */
export interface TownHookState {
  /** failed: persuasion that did not move him, a kept thing found (outcome not taken) */
  status: "asked" | "taken" | "done" | "refused" | "lapsed" | "failed";
  day: number;
  /** a silver reward owed, paid when the giver is next spoken with */
  owed?: number;
  /** a goods reward owed, given when the giver is next spoken with */
  owed_goods?: { good: string; qty: number };
  /** lapsed without ever being answered (asked, then ignored past its window) */
  unanswered?: boolean;
  /** deliver: what was put in the player's hands (to go back if it lapses) */
  held?: { good?: string; qty?: number; grains?: number };
  /** §24.6 the day he asked it and his words then */
  asked_day?: number;
  words?: string;
  /** §24.5.5 why a lapsed or failed request closed */
  reason?: "lapsed" | "failed" | "dropped";
}

/** §24.6 people_met: what the player has learned of a person he has spoken with (#55). */
export interface TownMet {
  first_day: number;
  /** talk actions with him, in all (§24.5.6 raising) */
  talks: number;
  last: { day: number; watch: string; district: string; place: string | null };
  said: string | null;
  /** told of his death or departure */
  fate: "dead" | "departed" | null;
  spoke_of: string[];
}

/** §24.5.2 a favour a townsperson owes the player. */
export interface TownFavour {
  id: string;
  person: string;
  kind: "price" | "reading" | "witness" | "warning" | "job" | "door" | "goods";
  /** the request it was earned by */
  hook: string;
  day: number;
  goods?: { good: string; qty: number };
}

export interface TownState {
  /** by hook id */
  hooks: Record<string, TownHookState>;
  /** person → index of the beat whose situation the player knows (§24.3) */
  known: Record<string, number>;
  /** person → what he has told: the news of a beat, the knows items, the changes of others he spoke of */
  told: Record<string, { news_beat: number; knows: number; mentions: string[] }>;
  /** §24.5.2 favours owed and not yet used */
  favours?: TownFavour[];
  /** §24.6 people_met, by person, in the order first met */
  people?: Record<string, TownMet>;
}

// ---------- the whole state ----------

export interface GameState {
  /** state format version */
  version: 1;
  seed: number;
  /** number of actions applied */
  seq: number;
  phase: Phase;
  /** absolute time t = d·36 + watch·6 + moment (§5.1) */
  t: number;
  hidden: HiddenState;
  /** draws consumed per persisted random stream (streams resumed across actions) */
  rng: Record<string, number>;
  weather: { day: number; rain: boolean; kind: "rain" | "heavy_rain" | "dust" | "wind" | "cloud" | "clear" };
  player: PlayerState;
  inventory: Lot[];
  tablets: Record<string, Tablet>;
  literacy: { known_signs: string[]; exposure: Record<string, number>; tiers_reached: number[] };
  people: Record<string, NpcState>;
  market: MarketState;
  ledger: Ledger;
  debts: Record<string, Debt>;
  pledges: Record<string, Pledge>;
  jobs: Record<string, JobInstance>;
  cases: Record<string, CaseState>;
  deeds: Record<string, Deed>;
  fortune: FortuneRecord;
  rumours_heard: { id: string; text: string; where: string; day: number }[];
  /** rumour and report ids in the air (arrived by date, or drawn for foreshadowing); hidden (rumours.ts) */
  rumours_air?: string[];
  /** §20 coverage encounters placed at day 60 (hidden; never in a view) */
  encounters?: { robbery: boolean };
  codex: { unlocked: string[]; extra: { id: string; title: string; body: string; mark: Mark; source?: string }[]; precedents: string[] };
  lessons: { fired: string[]; pending: { id: string; trigger: string }[] };
  combat: CombatState | null;
  flight: FlightState | null;
  epilogue: EpilogueState | null;
  record: EpilogueRecord;
  /** id counters: lot, tablet, debt, case, deed, job, hire, combat */
  counters: Record<string, number>;
  /** the last accepted action (for systems that need it) */
  last_action: { type: ActionType; seq: number } | null;
  /** townspeople's requests and what they have told (§24); absent in saves from before them */
  town?: TownState;
  /** law and commissions bookkeeping (stage 2b part 2, §11.5, §18.1) */
  law: { orders: CourtOrder[]; seizures: Seizure[]; last_offer_day: number; paid_at_door: string[] };
}

/** A save's action log entry (§21.1). */
export type LoggedAction = RawAction;

export type { Watch };
