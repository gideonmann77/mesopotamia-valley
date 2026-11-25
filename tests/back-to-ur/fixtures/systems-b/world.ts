// Fixture world for stage 2b part 2 (commissions, law, standing, combat). Built on the systems-a
// fixture (imported, never modified) with courts of every venue, soldiers, a fighter, weapons, the
// verdict / no-claim / sale templates, and jobs of every mode and claim kind. Never depends on the
// real content in src/back-to-ur/content/data/.
import { buildIndex, type ContentIndex } from "../../../../src/back-to-ur/engine/content_index.ts";
import type { ContentSet, Good, Job, Person, Place, SignToken, TabletTemplate, TemplateLine } from "../../../../src/back-to-ur/engine/types/content.ts";
import { systemsWorld } from "../systems-a/world.ts";

const ALL = ["dawn", "morning", "midday", "afternoon", "evening", "night"] as const;
const DAY = ["dawn", "morning", "midday", "afternoon"] as const;
const Q = "district.old_quarter", K = "district.karum", F = "district.fields";

const place = (id: string, district: string, kind: Place["kind"], o: Partial<Place> = {}): Place => ({
  id, name: id, district, letter: "A", kind, who: [], open: [...DAY], closed_on_festivals: false, actions: ["talk"], mark: "invented", ...o,
});

function person(id: string, o: Partial<Person> & { home: string; at?: string }): Person {
  const at = o.at ?? o.home;
  const p: Person = {
    id, name: id.slice(7), name_signs: ["sign.n1", { unlisted: id.slice(7) }], father: "Abum", sex: "m", class: "awilum",
    role: "farmer", home: o.home, faction: "ward", leader: false,
    schedule: { dawn: at, morning: at, midday: at, afternoon: at, evening: "home", night: "home" },
    schedule_overrides: [], traits: { honesty: 50, piety: 50, temper: 50 },
    household: { income_grains: 300, expenses_grains: 200, savings_grains: 1000, barley_sila: 600, harvest_income_grains: 0 },
    seal: { formula: `seal of ${id}`, signs: ["sign.n1", { unlisted: id.slice(7) }] },
    secrets: [{ id: `${id}_s`, text: `SENTINEL_SECRET_${id}`, discover: ["ask_witness"], mark: "invented" }],
    weapon: null, flight: "stay", rebel_associate: false, aims: `SENTINEL_AIMS_${id}`,
    knows: [], public: { appearance: "A person.", bio: "Bio." }, mark: "invented",
  };
  const { at: _a, ...rest } = o;
  return { ...p, ...rest };
}

const flat12 = (v: number) => Array.from({ length: 12 }, () => v);
const good = (id: string, o: Partial<Good>): Good => ({
  id, name: id, written: "NÍG", unit: "count", price_qty: 1, base_price_grains: 10, seasonal: flat12(1000), lot: 1, bulk_milli: 100,
  market_depth: 50, shelf_days: null, decay_bp: 0, mark: "invented", ...o,
});

const L = (side: TemplateLine["side"], signs: SignToken[], translation: string, fact: TemplateLine["fact"]): TemplateLine => ({
  side, translit: signs.map((s) => (typeof s === "string" ? s : s.unlisted)).join(" "), signs, translation, fact,
});
const dateLine = L("reverse", ["sign.iti", "{month}", "sign.ud", "{day}", "sign.mu", "{yearname}"], "Month {month}, day {day}, year {yearname}.", "date");

const TEMPLATES: TabletTemplate[] = [
  {
    id: "tablet.no_claim", kind: "no_claim", mark: "invented", slots: { property: "text", party_a: "person", party_b: "person", witness_n: "person", witness_father_n: "text" }, text_defaults: { property: { translit: "É", gloss: "the house" } },
    lines: [
      L("obverse", [{ unlisted: "aš-šum" }, "{property}"], "Concerning {property},", "clause"),
      L("obverse", ["{party_a}", { unlisted: "a-na" }, "{party_b}"], "{party_a} against {party_b}", "party"),
      L("reverse", [{ unlisted: "IGI" }, "{witness_n}", "sign.tur", "{witness_father_n}"], "Before {witness_n}, son of {witness_father_n}.", "witness"),
      dateLine,
    ],
  },
  {
    id: "tablet.court_verdict", kind: "verdict", mark: "invented", slots: { matter: "text", party_a: "person", party_b: "person", property: "text", witness_n: "person", witness_father_n: "text" }, text_defaults: { matter: { translit: "É", gloss: "the house" }, property: { translit: "É", gloss: "the house" } },
    lines: [
      L("obverse", [{ unlisted: "aš-šum" }, "{matter}"], "Concerning {matter},", "clause"),
      L("obverse", ["{party_a}", { unlisted: "a-na" }, "{party_b}"], "{party_a} raised a claim against {party_b};", "party"),
      L("obverse", ["{property}", { unlisted: "ú-te-ru" }], "They returned {property}.", "clause"),
      L("reverse", [{ unlisted: "IGI" }, "{witness_n}", "sign.tur", "{witness_father_n}"], "Before {witness_n}, son of {witness_father_n}.", "witness"),
      dateLine,
    ],
  },
  {
    id: "tablet.sale_person", kind: "sale", mark: "invented", slots: { person: "person", seller: "person", buyer: "person", price: "sum_silver", witness_n: "person", witness_father_n: "text" },
    lines: [
      L("obverse", ["{person}"], "{person}", "party"),
      L("obverse", [{ unlisted: "KI" }, "{seller}", "{buyer}", { unlisted: "ŠÁM" }], "from {seller}, {buyer} has bought", "party"),
      L("obverse", ["{price}", "sign.ku3"], "for {price}", "sum"),
      L("reverse", [{ unlisted: "IGI" }, "{witness_n}", "sign.tur", "{witness_father_n}"], "Before {witness_n}, son of {witness_father_n}.", "witness"),
      dateLine,
    ],
  },
];

const clue = (method: NonNullable<Job["clues"]>[number]["method"], target: string | null, texts: NonNullable<Job["clues"]>[number]["texts"]) => ({ method, target, texts });
const FROM = { yearname: "yearname.si10", month: 8, day: 1 };

const JOBS: Job[] = [
  {
    id: "job.debt_t", title: "A debt for the god", claim_text: "{debtor} owes me {amount}. Collect it.", giver: "person.iddin", mode: "debt",
    claim: { kind: "silver", against: null, subject: null, amount: { min: 180, max: 360 } }, loan_types: ["simple"],
    truth_weights: { sound: 400, void: 300, false: 300 }, void_reasons: ["paid", "lost_certificate", "edict", "rebel_doubted"],
    false_kinds: ["forged", "invented", "wrong_person"], template: "tablet.simple_loan", reward: { percent: 20 },
    available: { from: FROM, district: Q }, variants: { sound: "SENTINEL_VARIANT_DEBT" }, mark: "invented",
  },
  {
    id: "job.silver_s", title: "Two shekels", claim_text: "Ubar owes me two shekels on a sealed tablet.", giver: "person.mer_a", mode: "scripted",
    claim: { kind: "silver", against: "person.ubar", subject: null, amount: { min: 360, max: 360 } }, template: "tablet.silver_loan",
    truth_weights: { sound: 400, void: 300, false: 300 },
    variants: { sound: "SENTINEL_VARIANT_S", void: "SENTINEL_VARIANT_V", false: "SENTINEL_VARIANT_F" },
    clues: [
      clue("ask_witness", "person.wit_a", { sound: "Wit A saw the silver weighed out." }),
      clue("ask_witness", "person.wit_b", { void: "Wit B saw it repaid." }),
      clue("examine", "place.ubar_house", { false: "No such loan was ever spoken of in his house." }),
      clue("read", "tablet.silver_loan", { all: "A loan of two shekels." }),
    ],
    reward: { grains: 90 }, available: { from: FROM, district: K }, deadline_days: 16, mark: "invented",
  },
  {
    id: "job.person_s", title: "My son", claim_text: "Iddin holds my son without a debt.", giver: "person.ubar", mode: "scripted",
    claim: { kind: "person", against: "person.iddin", subject: "person.ubar_son" },
    truth_weights: { sound: 400, void: 300, false: 300 },
    variants: { sound: "SENTINEL_VARIANT_PS", void: "SENTINEL_VARIANT_PV", false: "SENTINEL_VARIANT_PF" },
    clues: [
      clue("ask_witness", "person.wit_a", { sound: "Wit A says the boy was taken from the road.", false: "Wit A says the boy was sold." }),
      clue("ask_witness", "person.wit_b", { void: "Wit B says a debt was paid." }),
    ],
    reward: { grains: 60 }, available: { from: FROM, district: Q }, mark: "invented",
  },
  {
    id: "job.defence_s", title: "Clear my name", claim_text: "Sin-remeni says I stole his weights.", giver: "person.awil_ilim", mode: "scripted",
    claim: { kind: "defence", against: "person.sin_remeni", subject: null },
    truth_weights: { sound: 400, void: 200, false: 400 },
    variants: { sound: "SENTINEL_VARIANT_DS", void: "SENTINEL_VARIANT_DV", false: "SENTINEL_VARIANT_DF" },
    clues: [clue("examine", "place.workshop", { false: "A mould shaped like the weight." }), clue("ask_witness", "person.wit_b", { sound: "Wit B saw another man take them." })],
    reward: { grains: 120 }, available: { from: FROM, district: Q }, mark: "invented",
  },
  {
    id: "job.culprit_s", title: "Who takes the bricks", claim_text: "Find the thieves.", giver: "person.general", mode: "scripted",
    claim: { kind: "culprit", against: null, subject: null }, truth_weights: { sound: 400, void: 300, false: 300 },
    variants: { sound: "SENTINEL_VARIANT_CS", void: "SENTINEL_VARIANT_CV", false: "SENTINEL_VARIANT_CF" },
    clues: [clue("examine", "place.ruin", { all: "Fresh scrapes in the rubble." })],
    reward: { grains: 180 }, available: { from: FROM }, mark: "invented",
  },
  {
    id: "job.document_s", title: "The sealed accounts", claim_text: "Bring me the accounts from the sealed house.", giver: "person.general", mode: "scripted",
    claim: { kind: "document", against: null, subject: "place.sealed_house" }, truth_weights: { sound: 350, void: 350, false: 300 },
    variants: { sound: "SENTINEL_VARIANT_XS", void: "SENTINEL_VARIANT_XV", false: "SENTINEL_VARIANT_XF" },
    clues: [clue("examine", "place.sealed_house", { all: "The door seal was rolled twice." })],
    reward: { grains: 270 }, available: { from: { yearname: "yearname.si10", month: 8, day: 8 } }, mark: "invented",
  },
  {
    id: "job.errand_greet", title: "Greet", claim_text: "Greet the neighbours properly.", giver: "person.wit_a", mode: "errand",
    goal: { action: "talk", params: { topic: "greet" } }, offer_on: "first_meet:person.wit_a", reward: { grains: 6 }, mark: "invented",
  },
  {
    id: "job.errand_bread", title: "Bread", claim_text: "Buy two loaves.", giver: "person.beltani", mode: "errand",
    goal: { action: "buy", params: { good: "item.bread", qty: 2 } }, reward: { grains: 0 }, mark: "invented",
  },
];

/** The fixture content set (fresh copy each call). */
export function lawWorld(): ContentSet {
  const base = systemsWorld();
  base.places.push(
    place("place.ningublaga", Q, "court", { actions: ["petition", "swear", "talk"], terms: { court: { venue: "judges", days: [2, 4], watches: ["morning", "midday"] } } }),
    place("place.dublamah", Q, "court", { actions: ["swear", "petition", "talk"], terms: { court: { venue: "oath", days: [1, 2, 3, 4], watches: ["morning"] } } }),
    place("place.sealed_house", Q, "house", { actions: ["search", "read"], sealed: true, open: [] }),
    place("place.ruin", F, "ruin", { actions: ["search", "talk"], open: [...ALL] }),
    place("place.barracks", K, "office", { who: ["person.general", "person.soldier_a", "person.soldier_b"], actions: ["talk", "petition"] }),
  );
  // the gate of Nanna also writes (the elders' scribe)
  const gate = base.places.find((p) => p.id === "place.gate_of_nanna")!;
  gate.who = ["person.elder_a", "person.elder_b"];
  base.people.push(
    person("person.general", { home: "place.barracks", role: "general", faction: "garrison", leader: true, weapon: "item.club" }),
    person("person.soldier_a", { home: "place.barracks", role: "soldier", faction: "garrison", class: "mushkenum", weapon: "item.club" }),
    person("person.soldier_b", { home: "place.barracks", role: "soldier", faction: "garrison", class: "mushkenum" }),
    person("person.thug", { home: "place.ruin", role: "labourer", faction: "none", class: "mushkenum", weapon: "item.axe", traits: { honesty: 20, piety: 10, temper: 90 } }),
    person("person.meek", { home: "place.ruin", role: "labourer", faction: "none", class: "mushkenum", traits: { honesty: 60, piety: 60, temper: 0 } }),
  );
  // Ubar's family is in the street of the old quarter in the morning (his house opens only then)
  base.goods.push(
    good("item.club", { base_price_grains: 30, weapon: { attack: 3, damage: 2, guard: 2 } }),
    good("item.axe", { base_price_grains: 60, weapon: { attack: 5, damage: 2, guard: 2 } }),
    good("item.knife", { base_price_grains: 20, weapon: { attack: 2, damage: 1, guard: 1 } }),
  );
  base.tablet_templates.push(...TEMPLATES);
  base.jobs = [...base.jobs, ...JOBS];
  return base;
}

let cached: ContentIndex | null = null;
/** The fixture index (built once). */
export function lawIndex(): ContentIndex {
  cached ??= buildIndex(lawWorld());
  return cached;
}
