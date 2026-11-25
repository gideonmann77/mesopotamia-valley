// Content entity types (docs/engine/README.md §3). These mirror the JSON schemas in
// src/back-to-ur/content/schemas/ exactly; the schemas are the authority for validation.
// Pure types: no runtime code.

import type { Watch } from "../calendar.ts";

export type Mark = "attested" | "inferred" | "invented";

/** Common fields on every entity (§3): id, mark, source (required non-empty when attested or inferred), note (never sent). */
export interface Common {
  id: string;
  mark: Mark;
  source?: string;
  note?: string;
}

/** A sign reference on a tablet line, seal or name: a sign id, or an unlearnable unlisted token (§3.8). */
export type SignToken = string | { unlisted: string };

/** §3 date type: the written date. `day` is the written day of the month (1-30). */
export interface ContentDate {
  yearname: string;
  month: number;
  day: number;
}

export type Faction = "ward" | "merchants" | "temple" | "garrison";
export type FactionOrNone = Faction | "none";
export type DomainId =
  | "oath_nanna"
  | "justice_shamash"
  | "dreams_ningal"
  | "sickness_enki"
  | "personal_god"
  | "family_dead";
export const DOMAIN_IDS: readonly DomainId[] = [
  "oath_nanna",
  "justice_shamash",
  "dreams_ningal",
  "sickness_enki",
  "personal_god",
  "family_dead",
];

// ---------- §3.1 districts and legend ----------

export type Walk = "yes" | "no" | "slow" | "inside" | "beside";

export interface LegendEntry {
  tile: string;
  walk: Walk;
  mark: Mark;
  source?: string;
  note?: string;
}

/** legend.json: one character → tile. */
export type Legend = Record<string, LegendEntry>;

export interface DistrictExit {
  digit: string;
  at: [number, number];
  to: string;
  to_digit: string;
  /** default "walk" */
  mode?: "walk" | "boat";
  /** 1-18, default 6 */
  moments?: number;
}

export interface District extends Common {
  name: string;
  outer: boolean;
  map: string[];
  places: Record<string, string>;
  exits: DistrictExit[];
}

// ---------- §3.2 places ----------

export type PlaceKind =
  | "house" | "workshop" | "shop" | "tavern" | "office" | "temple" | "chapel" | "court"
  | "storehouse" | "market" | "landing" | "field" | "yard" | "ruin" | "well";

export type PlaceVerb =
  | "talk" | "buy" | "sell" | "weigh" | "hire" | "rent" | "store" | "lend" | "borrow" | "write"
  | "read" | "swear" | "offer" | "consult" | "eat" | "drink" | "sleep" | "work" | "petition"
  | "search" | "learn";

export type Venue = "elders" | "judges" | "oath";

export interface PlaceTerms {
  /** `months`/`watches`: traded only then (§3.2) */
  goods?: { good: string; sells: boolean; buys: boolean; months?: number[]; watches?: Watch[] }[];
  keeper?: string;
  /** verb → grains, overriding engine defaults */
  fees?: Record<string, number>;
  court?: { venue: Venue; days: number[]; watches: Watch[] };
  hire?: string[];
  remedies?: string[];
  healer?: "asu" | "ashipu";
  school?: boolean;
  standard_weights?: boolean;
  stall?: boolean;
  water?: boolean;
}

export const PLACE_SIGNS = ["beer_jar", "balance", "tablet", "guardian", "loaves", "copper", "crescent", "reed_post", "jars", "halter", "bricks", "shield", "liver", "house"] as const;
export type PlaceSign = (typeof PLACE_SIGNS)[number];

export interface Place extends Common {
  name: string;
  district: string;
  letter: string;
  kind: PlaceKind;
  who: string[];
  owner?: string;
  open: Watch[];
  closed_on_festivals: boolean;
  /** 0-3, default 0 */
  dress?: number;
  actions: PlaceVerb[];
  terms?: PlaceTerms;
  field?: { yield_sila: number };
  sealed?: boolean;
  /** the sign at its door (client §3.1); null for an open place with no door */
  sign?: PlaceSign | null;
}

// ---------- §3.3 people ----------

export type PersonClass = "awilum" | "mushkenum" | "wardum";
export type DiscoverMethod = "ask_witness" | "visit_debtor" | "rumour" | "talk";

export interface Seal {
  formula: string;
  signs: SignToken[];
}

export interface ScheduleOverride {
  months?: number[];
  days?: number[];
  festival?: boolean;
  /** only from / until these dates (inclusive), for the months that occur twice (§3.3) */
  from?: ContentDate;
  until?: ContentDate;
  watch: Watch;
  /** place id, "home" or "away" */
  place: string;
}

export interface Person extends Common {
  name: string;
  /** the heading's title in people.md ("courier and agent"); `role` is the word the systems use */
  title?: string;
  name_signs: SignToken[];
  father: string | null;
  sex: "m" | "f";
  class: PersonClass;
  role: string;
  home: string;
  faction: FactionOrNone;
  leader: boolean;
  /** watch → place id, "home" or "away"; all six watches */
  schedule: Record<Watch, string>;
  schedule_overrides: ScheduleOverride[];
  traits: { honesty: number; piety: number; temper: number };
  household: {
    income_grains: number;
    expenses_grains: number;
    savings_grains: number;
    barley_sila: number;
    harvest_income_grains: number;
  };
  seal: Seal | null;
  secrets: { id: string; text: string; discover: DiscoverMethod[]; mark: Mark }[];
  weapon: string | null;
  flight: "go_with_player_if_asked" | "kin" | "stay";
  rebel_associate: boolean;
  aims: string;
  knows: { fact: string; text: string }[];
  public: { appearance: string; bio: string; /** world people.md "Greeting, first meeting" (§17.4.1) */ greeting_first?: string };
}

// ---------- §3.20 townspeople, §3.21 spots ----------

export interface ContentDateRef { yearname: string; month: number; day: number }
export type ChangeKind = "death" | "flight" | "away" | "move" | "marriage" | "birth" | "illness" | "debt" | "sale" | "pledge" | "quarrel" | "lawsuit" | "event";
export interface TownChange {
  kind: ChangeKind;
  date: ContentDateRef;
  person: string;
  text: string;
  to?: string;
  with?: string;
  home?: string;
  until?: ContentDateRef | null;
  if?: { hook: string; outcome: "taken" | "not_taken" };
}
export type HookKind = "loan" | "job" | "trade" | "errand" | "find" | "witness" | "quarrel" | "report" | "redeem" | "rite"
  | "give" | "bring" | "deliver" | "read" | "hire" | "persuade" | "cite" | "shelter" | "vouch" | "escort" | "work" | "talk";
/** §24.5.2 what a townsperson may owe the player */
export type FavourKind = "price" | "reading" | "witness" | "warning" | "job" | "door" | "goods";
export interface TownHook {
  id: string;
  kind: HookKind;
  /** the world's designer line; never sent */
  text: string;
  /** §24.5.6 the reason he must have to ask it (absent: none) */
  needs?: { days?: number; band?: "known" | "trusted"; by?: string[] };
  /** §24.5.6 raised on approach ("first") or only when asked or after talk ("asked") */
  raise?: "first" | "asked";
  /** §24.5.3 short imperative for the player, and what to do */
  label?: string;
  goal?: string;
  grains?: number;
  job?: string;
  good?: string;
  qty?: number;
  direction?: "buys" | "sells";
  target?: string;
  read?: boolean;
  venue?: "elders" | "judges" | "oath";
  faction?: "ward" | "merchants" | "temple" | "garrison";
  rite?: string;
  remedy?: string;
  place?: string;
  as?: "gift" | "alms" | "bribe" | "payment";
  mode?: "aloud" | "write";
  tier?: number;
  service?: string;
  units?: number;
  for?: "him" | "you";
  by?: "him" | "other";
  knows?: string[];
  risk?: number;
  law?: string;
  watches?: number;
  reward_grains?: number;
  reward_goods?: { good: string; qty: number };
  favour?: FavourKind;
  favour_goods?: { good: string; qty: number };
  /** talk: why it is not a request */
  reason?: string;
  invented?: boolean;
}
export interface Beat {
  from: ContentDateRef;
  until: ContentDateRef | null;
  situation: string | null;
  says: { greet: string; news: string; self: string; alt?: { hook: string; greet?: string; news?: string; self?: string } };
  changes: TownChange[];
  hook: TownHook | null;
}
export interface Looks {
  build: string; age: string; sex: "m" | "f"; garment: string; colour: string; trim: string | null; head: string; beard: boolean; carried: string;
}
export type Tie = { relation: string; person: string } | { relation: string; name: string; drawn: false };
export interface Townsperson extends Person {
  meaning: string;
  age: number;
  title: string;
  district: string;
  looks: Looks;
  voice: string;
  ties: Tie[];
  drawn: true;
  at_end: { fate: "stays" | "leaves" | "dead"; date: ContentDateRef | null; text: string };
  beats: Beat[];
}
export interface Spot { id: string; district: string; x: number; y: number; what: string }

// ---------- §3.4 goods and services ----------

export interface Good extends Common {
  name: string;
  /** how the good is written on a tablet (§3.8): its Sumerian logogram or Akkadian word, transliterated */
  written: string;
  unit: "sila" | "shekel_wt" | "mina" | "count";
  price_qty: number;
  base_price_grains: number;
  /** 12 permille factors, months I-XII, 100-5000 */
  seasonal: number[];
  lot: number;
  bulk_milli: number;
  market_depth: number;
  shelf_days: number | null;
  decay_bp: number;
  food?: { satiety: number; thirst: number } | null;
  clothing?: { slot: "garment" | "cloak"; warmth: number; quality: number } | null;
  weapon?: { attack: number; damage: number; guard: number } | null;
  amulet?: { domain: DomainId } | null;
  household_god?: boolean;
  weights?: "true_set" | "false_set" | null;
  material?: boolean;
}

export type ServiceKind =
  | "porter" | "donkey" | "donkey_driver" | "boat" | "boat_passage" | "scribe" | "scribe_reading"
  | "witness" | "school" | "tutor" | "healer" | "diviner" | "plasterer" | "lodging" | "storage"
  | "room" | "house" | "labour";

export interface Service extends Common {
  name: string;
  kind: ServiceKind;
  price_grains?: number;
  price_sila?: number;
  per: "day" | "use" | "trip" | "month" | "tablet" | "night";
}

// ---------- §3.5 months and rites ----------

export type Season = "spring" | "summer" | "autumn" | "winter";
export type SeasonTag =
  | "sowing" | "first-rains" | "rains" | "mud" | "cold" | "green" | "flood" | "harvest" | "gold"
  | "stubble" | "heat" | "dust" | "glare" | "date-harvest";

export interface MonthWeather {
  rain_bp: number;
  cold: boolean;
  hot: boolean;
  flood: boolean;
  dust: boolean;
}

export interface Month extends Common {
  yearname: string;
  number: number;
  name: string;
  season: Season;
  tags: SeasonTag[];
  farm_work: string;
  weather_text?: string;
  weather: MonthWeather;
  /** day = playable day 1-4 */
  festivals: { rite: string; day: number }[];
  documented: { day: number; text: string; mark: Mark; source?: string; spoiler: boolean }[];
}

export interface Rite extends Common {
  name: string;
  deity: string | null;
  places: string[] | "all";
  closes: PlaceKind[];
  /** a public festival: only these close places, count as festival days for overrides and show in the view (§3.5) */
  public: boolean;
}

// ---------- §3.6 year names ----------

export type King = "samsu_iluna" | "hammurabi" | "rim_sin_i" | "iluni" | "rim_sin_ii";

export interface YearName extends Common {
  king: King;
  year: number;
  si_equivalent: { year: number; month_from: number };
  rebel: boolean;
  text: string;
  signs: SignToken[];
}

// ---------- §3.7 signs ----------

export interface Sign extends Common {
  unicode_names: string[];
  translit: string;
  reading: string;
  meaning: string;
  tier: number;
  order: number;
  numeral?: number;
  fraction?: "1/3" | "2/3" | "5/6";
  unit?: "shekel" | "grain" | "mina" | "sila" | "ban" | "gur";
  unit_seq?: string[];
}

// ---------- §3.8 tablet templates ----------

export type TabletKind =
  | "loan" | "receipt" | "sale" | "lease" | "partnership" | "pledge" | "verdict" | "no_claim"
  | "lost_certificate" | "royal_pass" | "letter" | "exercise";
export type LoanType = "hubullum" | "qiptum" | "simple" | "partnership";
export type SlotType = "person" | "sum_silver" | "sum_barley" | "good" | "date" | "month" | "place" | "clause" | "text";
export type LineSide = "obverse" | "reverse" | "envelope";
export type LineFact = "kind" | "party" | "sum" | "date" | "due" | "clause" | "witness" | "seal";

export interface TemplateLine {
  side: LineSide;
  translit: string;
  /** sign ids, "{slot}" references, and unlisted tokens, in writing order */
  signs: SignToken[];
  translation: string;
  fact: LineFact | null;
}

export interface TabletTemplate extends Common {
  kind: TabletKind;
  loan_type?: LoanType;
  slots: Record<string, SlotType>;
  lines: TemplateLine[];
  /** what a `text` slot reads when nothing fills it (§3.8): its transliteration and its English gloss */
  text_defaults?: Record<string, Written>;
}

/** A word or phrase in its two readings: the transliteration on the tablet and the English gloss (§3.8). */
export interface Written { translit: string; gloss: string }

/**
 * A value filling a template slot: an id (person, good, place), a number (grains or sila), a name
 * (a `text` slot given a plain string: the same in both readings), or a word in its two readings.
 */
export type SlotValue = string | number | Written;

/** A tablet spec in content (§3.16, also used by setup.grant.tablets in §2.1). */
export interface TabletSpec {
  template: string;
  slots: Record<string, SlotValue>;
  date: ContentDate;
  /** who holds it: "player" or a person id */
  holder: string;
  /** where it is kept */
  kept: "carried" | "house" | "chapel" | "person";
  /** the chapel or the other person's house, for kept = chapel | person */
  at?: string;
  envelope: { present: boolean; intact: boolean };
  condition: "intact" | "damaged" | "broken";
  /** how many identical tablets (default 1) */
  count?: number;
  /** seal owners rolled on it: person ids, "player", or {"formula"} for an unnamed official */
  sealed_by?: (string | { formula: string; signs?: SignToken[] })[];
  witnesses?: string[];
  parties?: Record<string, string>;
}

// ---------- §3.9 jobs ----------

export type ClaimKind = "silver" | "barley" | "goods" | "person" | "document" | "defence" | "culprit";
export type TruthKind = "sound" | "void" | "false";
export type VoidReason = "edict" | "paid" | "lost_certificate" | "rebel_doubted" | "renewal" | "crown_review";
export type FalseKind = "forged" | "invented" | "wrong_person";
export type InvestigateMethod =
  | "read" | "consult_scribe" | "ask_witness" | "check_date" | "visit_debtor" | "check_seal" | "examine";

export interface Job extends Common {
  title: string;
  claim_text: string;
  giver: string;
  mode: "debt" | "scripted" | "errand";
  claim?: {
    kind: ClaimKind;
    /** person id, "role:<role>", or null */
    against: string | null;
    subject?: string | null;
    amount?: { min: number; max: number } | null;
  };
  loan_types?: LoanType[];
  truth_weights?: { sound: number; void: number; false: number };
  void_reasons?: VoidReason[];
  false_kinds?: FalseKind[];
  variants?: { sound?: string; void?: string; false?: string };
  clues?: {
    method: InvestigateMethod;
    target: string | null;
    texts: { sound?: string; void?: string; false?: string; all?: string };
  }[];
  template?: string | null;
  /** optional slot values per variant ("all" applies to every variant) */
  tablet?: Partial<Record<TruthKind | "all", Record<string, SlotValue>>> | null;
  /** the date of the job's tablet per variant ("all" applies to every variant); default: the day it is drawn */
  tablet_date?: Partial<Record<TruthKind | "all", ContentDate>> | null;
  laws?: string[];
  reward?: { percent: number } | { grains: number } | { goods: { good: string; qty: number }[] };
  /** `again`: from that date the job may be offered once more, as a new instance, after the first is closed */
  available?: { from: ContentDate; until?: ContentDate; again?: ContentDate; district?: string; standing?: Partial<Record<Faction, number>> };
  deadline_days?: number;
  beats?: Partial<Record<"offer" | "accept" | "success" | "void_found" | "false_found" | "fail", string>>;
  /** errands: matched against accepted actions */
  goal?: { action: string; params: Record<string, unknown> };
  /** errands: the §16 trigger that offers it (default talk with topic work to the giver) */
  offer_on?: string;
  /** errands: where the goal can be done when the goal names no place or person (§16) */
  marks?: string[];
  /** errands: what the person of the first mark calls out when the player passes in his hours (§16) */
  call?: string;
  /** errands: what is handed back when it is done (§16 "Errand returns") */
  returns?: { goods: { good: string; qty: number; /** a meal set before him, eaten at once */ eaten?: boolean }[]; tablets: { template: string; date: ContentDate; slots: Record<string, unknown> }[] };
}

// ---------- §3.10 - §3.15 ----------

export type CodexTopic =
  | "people" | "places" | "law" | "money" | "writing" | "food" | "houses" | "gods" | "calendar"
  | "trade" | "history" | "record";

export interface CodexEntry extends Common {
  topic: CodexTopic;
  title: string;
  body: string;
  /** a §16 trigger (incl. first_enter:<place>, first_meet:<person>), "start", "ask" or "ending" */
  unlock: string;
  spoiler: boolean;
  /** §3.10 world codex.md "Heard in the town": the ask words and the line the person asked says */
  ask?: { label: string; heard: string };
}

export type LawConsequence =
  | "wrongful_seizure_fine" | "distrainee_death_capital" | "distrainee_death_substitute"
  | "slave_distrainee_fine" | "natural_death_no_claim" | "edict_void_interest_loans"
  | "edict_keeps_capital" | "tablet_of_no_claim" | "oath_dispositive" | "false_weights_restitution"
  | "capital_to_king" | "lost_tablet_certificate" | "after_decree_clause" | "night_intruder";

export interface Law extends Common {
  text: string;
  citation: string;
  translation_basis: "roth" | "king" | "westbrook" | "yaron" | "edict";
  consequence: LawConsequence | null;
}

export type EventEffect =
  | "none"
  | "wall_work"
  | { close_places: PlaceKind[] }
  | { price_shock: { good: string; permille: number; days: number } }
  | { unlock_codex: string };

export interface WorldEvent extends Common {
  kind: "fortune" | "ambient" | "system" | "scheduled" | "eve";
  /** fortune: F1-F9, N1, dream_good, dream_bad */
  row?: string;
  /** system: the §17.3 event type */
  event_type?: string;
  /** ambient: months 1-12 */
  months?: number[];
  where?: string | null;
  date?: ContentDate;
  text: string;
  readings?: { pious: string; practical: string };
  effect: EventEffect;
}

export interface Rumour extends Common {
  text: string;
  readings?: { pious?: string; practical?: string };
  about: string | null;
  /** hidden; omitted for report. entries */
  true?: boolean;
  foreshadow: boolean;
  from: ContentDate;
  weight: number;
  heard_at: PlaceKind[];
}

export interface Power extends Common {
  name: string;
  kind: "god" | "demon" | "ghost" | "dead";
  spheres: string;
  places: string[];
}

export type RemedyKind =
  | "offering" | "purification" | "kispum" | "personal_offering" | "divination" | "dream_reading" | "other";

export interface Remedy extends Common {
  name: string;
  deity: string;
  kind: RemedyKind;
  place_kinds?: PlaceKind[];
  places?: string[];
  cost: { grains: number; goods: { good: string; qty: number }[] };
  moments: number;
  domain: DomainId | null;
  words: string;
  answers?: { text: string; valence: "favourable" | "unfavourable" }[];
}

export interface Lesson extends Common {
  trigger: string;
  /** person id or a role */
  speaker: string;
  text: string;
  reminder: string;
  codex: string[];
}

// ---------- §3.16 scenario ----------

export interface Scenario {
  mark?: Mark;
  source?: string;
  note?: string;
  player: {
    name: string;
    names_allowed: string[];
    name_signs: SignToken[];
    /** name signs of each allowed name, by the people.md rule (extension; see content/data/README.md) */
    names_allowed_signs?: Record<string, SignToken[]>;
    names_allowed_meanings?: Record<string, string>;
    father: string;
    seal: Seal;
    home: string;
  };
  start: {
    district: string;
    place: string | null;
    watch: Watch;
    silver_grains: number;
    goods: { good: string; qty: number }[];
    donkey: boolean;
    garments: string[];
    roof: number;
    house_store: { good: string; qty: number }[];
  };
  known_signs: string[];
  tablets: TabletSpec[];
  household: string[];
  standing: Record<Faction, number>;
}

// ---------- glossary (client §9) ----------

export interface GlossaryEntry { term: string; gloss: string; source: string }

// ---------- the whole content set ----------

export interface ContentSet {
  districts: District[];
  legend: Legend;
  places: Place[];
  people: Person[];
  goods: Good[];
  services: Service[];
  months: Month[];
  rites: Rite[];
  year_names: YearName[];
  signs: Sign[];
  tablet_templates: TabletTemplate[];
  jobs: Job[];
  codex: CodexEntry[];
  laws: Law[];
  powers: Power[];
  remedies: Remedy[];
  events: WorldEvent[];
  rumours: Rumour[];
  lessons: Lesson[];
  scenario: Scenario;
  /** term → plain-English gloss (client §9), rendered from docs/world by tools/content/glossary.ts */
  glossary: GlossaryEntry[];
  /** §3.20 the townspeople (persons beside the principals of `people`) */
  townspeople: Townsperson[];
  /** §3.21 named standing places on the district maps */
  spots: Spot[];
  /** §3.22 the originals behind the citations (optional file; absent → none) */
  artifacts?: import("./artifact.ts").Artifact[];
  /** "sha256:<hex>" of the canonical content */
  digest: string;
  /** resolved glyph (code points as a string) per sign id, written by the content build step (§3.7) */
  glyphs: Record<string, string>;
}

/** Content kinds and their files (§3). */
export const CONTENT_FILES = {
  districts: "districts.json",
  legend: "legend.json",
  places: "places.json",
  people: "people.json",
  goods: "goods.json",
  services: "services.json",
  months: "months.json",
  rites: "rites.json",
  year_names: "year_names.json",
  signs: "signs.json",
  tablet_templates: "tablet_templates.json",
  jobs: "jobs.json",
  codex: "codex.json",
  laws: "laws.json",
  powers: "powers.json",
  remedies: "remedies.json",
  events: "events.json",
  rumours: "rumours.json",
  lessons: "lessons.json",
  scenario: "scenario.json",
  glossary: "glossary.json",
  townspeople: "townspeople.json",
  spots: "spots.json",
} as const;

export type ContentKind = keyof typeof CONTENT_FILES;
