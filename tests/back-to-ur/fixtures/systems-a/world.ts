// Fixture world for the stage-2b systems (time, movement, needs, trade, credit, tablets, literacy).
// Built in code on a clone of the shared stage-1 fixture's signs, year names, months and codex
// (read-only; the shared files are never edited), with its own districts, places, people, goods,
// services, templates and lessons. Never depends on the real content in src/back-to-ur/content/data/.
import { loadContent } from "../../../../src/back-to-ur/content/loader.ts";
import { buildIndex, type ContentIndex } from "../../../../src/back-to-ur/engine/content_index.ts";
import type {
  ContentSet, District, Good, Lesson, Person, Place, Service, SignToken, TabletTemplate, TemplateLine,
} from "../../../../src/back-to-ur/engine/types/content.ts";
import { FIXTURE_DIR } from "../../helpers.ts";
import { TRIGGERS } from "../../../../src/back-to-ur/engine/triggers.ts";

const ALL_WATCHES = ["dawn", "morning", "midday", "afternoon", "evening", "night"] as const;
const DAY = ["dawn", "morning", "midday", "afternoon"] as const;

const district = (id: string, outer: boolean, exits: District["exits"]): District => ({
  id, name: id, outer, mark: "invented", map: ["#"], places: {}, exits,
});

const place = (id: string, district: string, kind: Place["kind"], o: Partial<Place> = {}): Place => ({
  id, name: id, district, letter: "A", kind, who: [], open: [...DAY], closed_on_festivals: false, actions: ["talk"],
  mark: "invented", ...o,
});

const person = (id: string, o: Partial<Person> & { home: string; at?: string }): Person => {
  const at = o.at ?? o.home;
  const p: Person = {
    id, name: id.slice(7), name_signs: ["sign.n1", { unlisted: id.slice(7) }], father: "Ili", sex: "m", class: "awilum",
    role: "farmer", home: o.home, faction: "ward", leader: false,
    schedule: { dawn: at, morning: at, midday: at, afternoon: at, evening: "home", night: "home" },
    schedule_overrides: [], traits: { honesty: 50, piety: 50, temper: 50 },
    household: { income_grains: 300, expenses_grains: 200, savings_grains: 1000, barley_sila: 600, harvest_income_grains: 0 },
    seal: { formula: `seal of ${id}`, signs: ["sign.n1", { unlisted: id.slice(7) }, "sign.arad", "sign.lugal"] },
    secrets: [{ id: `${id}_s`, text: `SENTINEL_SECRET_${id}`, discover: ["talk"], mark: "invented" }],
    weapon: null, flight: "stay", rebel_associate: false, aims: `SENTINEL_AIMS_${id}`,
    knows: [{ fact: "f", text: `SENTINEL_KNOWS_${id}` }], public: { appearance: "A person.", bio: "Bio." }, mark: "invented",
  };
  const { at: _a, ...rest } = o;
  return { ...p, ...rest };
};

const flat12 = (v: number) => Array.from({ length: 12 }, () => v);
const good = (id: string, o: Partial<Good>): Good => ({
  id, name: id, written: "NÍG", unit: "count", price_qty: 1, base_price_grains: 10, seasonal: flat12(1000), lot: 1, bulk_milli: 100,
  market_depth: 50, shelf_days: null, decay_bp: 0, mark: "invented", ...o,
});
const service = (id: string, kind: Service["kind"], per: Service["per"], price: { grains?: number; sila?: number }): Service => ({
  id, name: id, kind, per, mark: "invented",
  ...(price.grains !== undefined ? { price_grains: price.grains } : {}),
  ...(price.sila !== undefined ? { price_sila: price.sila } : {}),
});

const L = (side: TemplateLine["side"], signs: SignToken[], translation: string, fact: TemplateLine["fact"]): TemplateLine => ({
  side, translit: signs.map((s) => (typeof s === "string" ? s : s.unlisted)).join(" "), signs, translation, fact,
});
const witnessLines: TemplateLine[] = [
  L("reverse", [{ unlisted: "IGI" }, "{witness_1}"], "Before {witness_1}.", "witness"),
  L("reverse", [{ unlisted: "IGI" }, "{witness_2}"], "Before {witness_2}.", "witness"),
  L("reverse", ["sign.iti", "{month}", "sign.ud", "{day}", "sign.mu", "{yearname}"], "Month {month}, day {day}, year {yearname}.", "date"),
  L("envelope", [{ unlisted: "KIŠIB" }, "{party_b}"], "Seal of {party_b}.", "seal"),
];
const loanTemplate = (id: string, loan_type: TabletTemplate["loan_type"], sum: "sum_silver" | "sum_barley", clause: string | null): TabletTemplate => ({
  id, kind: loan_type === "partnership" ? "partnership" : "loan", loan_type, mark: "invented",
  slots: { amount: sum, party_a: "person", party_b: "person", due_month: "month", witness_1: "person", witness_2: "person" },
  lines: [
    L("obverse", ["{amount}", sum === "sum_silver" ? "sign.ku3" : "sign.she"], "{amount}", "sum"),
    L("obverse", [{ unlisted: "KI" }, "{party_a}", "sign.dam", "sign.gar3"], "from {party_a}, the merchant", "party"),
    L("obverse", ["{party_b}", "sign.tur", { unlisted: "ŠU BA.AN.TI" }], "{party_b} has received it.", "party"),
    ...(clause ? [L("obverse", [{ unlisted: clause }, "sign.mu", "sign.lugal"], `${clause}, sworn by the king.`, "clause")] : []),
    L("reverse", ["sign.iti", "{due_month}"], "In month {due_month}", "due"),
    ...witnessLines,
  ],
});

/** The fixture content set (fresh copy each call). */
export function systemsWorld(): ContentSet {
  const base = structuredClone(loadContent(FIXTURE_DIR).content);
  const K = "district.karum", Q = "district.old_quarter", F = "district.fields", C = "district.canal";
  base.districts = [
    district(K, true, [
      { digit: "1", at: [0, 0], to: Q, to_digit: "1", mode: "walk", moments: 6 },
      { digit: "2", at: [0, 0], to: C, to_digit: "1", mode: "boat", moments: 8 },
    ]),
    district(Q, false, [
      { digit: "1", at: [0, 0], to: K, to_digit: "1", mode: "walk", moments: 6 },
      { digit: "2", at: [0, 0], to: F, to_digit: "1", mode: "walk", moments: 4 },
    ]),
    district(F, true, [{ digit: "1", at: [0, 0], to: Q, to_digit: "2", mode: "walk", moments: 4 }]),
    district(C, true, [{ digit: "1", at: [0, 0], to: K, to_digit: "2", mode: "boat", moments: 8 }]),
  ];
  base.places = [
    place("place.toll_station", K, "office", { who: ["person.ipiq_marduk"], actions: ["talk", "weigh", "read"], terms: { standard_weights: true, fees: { read: 0 } } }),
    place("place.quay_market", K, "market", {
      actions: ["buy", "sell", "weigh", "talk", "hire"],
      terms: {
        keeper: "person.sin_remeni", standard_weights: true,
        goods: [
          { good: "good.barley", sells: true, buys: true }, { good: "item.bread", sells: true, buys: false },
          { good: "good.tin", sells: true, buys: true }, { good: "item.cloak", sells: true, buys: true },
          { good: "item.true_weights", sells: true, buys: false }, { good: "good.donkey", sells: true, buys: true },
          { good: "item.straw", sells: true, buys: false },
        ],
        hire: ["service.porter_day", "service.donkey_hire", "service.donkey_driver", "service.boat_hire", "service.boat_passage", "service.plasterer"],
      },
    }),
    place("place.rebel_stall", K, "shop", { who: ["person.rebel_trader"], actions: ["buy", "sell"], terms: { keeper: "person.rebel_trader", goods: [{ good: "good.tin", sells: true, buys: true }] } }),
    place("place.storehouse", K, "storehouse", { actions: ["rent", "store"], terms: { hire: ["service.storage", "service.rent_upstairs"] } }),
    place("place.family_house", Q, "house", { who: ["person.amat_ninsun"], open: [...ALL_WATCHES], actions: ["sleep", "store", "offer", "read"], terms: { remedies: ["remedy.kispum"] } }),
    place("place.cook_shop", Q, "shop", {
      who: ["person.beltani"], open: ["morning", "midday", "afternoon", "evening"], closed_on_festivals: true, actions: ["buy", "eat", "drink", "talk", "sleep"],
      terms: { keeper: "person.beltani", goods: [{ good: "item.bread", sells: true, buys: false }, { good: "good.beer", sells: true, buys: false }], hire: ["service.lodging"] },
    }),
    place("place.well", Q, "well", { open: [...ALL_WATCHES], actions: ["drink"], terms: { water: true } }),
    place("place.scribe_house", Q, "office", {
      who: ["person.awil_ilim", "person.wit_a", "person.wit_b"], actions: ["talk", "write", "lend", "borrow", "read", "learn"],
      terms: { school: true, hire: ["service.scribe_tablet", "service.witness", "service.scribe_reading", "service.school", "service.tutor"] },
    }),
    place("place.gate_of_nanna", Q, "court", { actions: ["petition", "talk"], terms: { court: { venue: "elders", days: [1, 3], watches: ["morning"] } } }),
    place("place.nanna_temple", Q, "temple", { who: ["person.priest"], dress: 2, actions: ["talk", "read", "consult"], terms: { healer: "ashipu", hire: ["service.purification"] } }),
    place("place.asu_house", Q, "house", { who: ["person.asu"], actions: ["consult"], terms: { healer: "asu", hire: ["service.healer_asu"] } }),
    place("place.workshop", Q, "workshop", { actions: ["work"], open: [...DAY, "evening"] }),
    place("place.forger_house", Q, "house", { who: ["person.forger"], actions: ["talk"] }),
    place("place.ubar_house", Q, "house", { who: ["person.ubar", "person.ubar_son", "person.ubar_slave"], open: ["morning"], actions: ["talk"] }),
    place("place.iddin_house", Q, "house", { who: ["person.iddin"], actions: ["talk", "lend", "borrow"] }),
    place("place.barley_field", F, "field", { owner: "person.ubar", field: { yield_sila: 3000 }, actions: ["work"] }),
    place("place.canal_landing", C, "landing", { actions: ["talk"] }),
  ];
  const keep = base.people.filter((p) => p.id !== "person.beltani");
  const beltani = base.people.find((p) => p.id === "person.beltani")!;
  base.people = [
    ...keep,
    { ...beltani, schedule: { dawn: "place.quay_market", morning: "place.cook_shop", midday: "place.cook_shop", afternoon: "place.cook_shop", evening: "place.cook_shop", night: "home" } },
    person("person.sin_remeni", { home: "place.quay_market", role: "merchant", faction: "merchants", traits: { honesty: 20, piety: 40, temper: 30 }, household: { income_grains: 900, expenses_grains: 600, savings_grains: 3000, barley_sila: 3000, harvest_income_grains: 0 } }),
    person("person.rebel_trader", { home: "place.rebel_stall", role: "merchant", faction: "merchants", rebel_associate: true }),
    person("person.awil_ilim", { home: "place.scribe_house", role: "scribe", faction: "temple", traits: { honesty: 80, piety: 60, temper: 20 } }),
    person("person.wit_a", { home: "place.scribe_house", role: "water_carrier", faction: "ward" }),
    person("person.wit_b", { home: "place.scribe_house", role: "water_carrier", faction: "ward" }),
    person("person.priest", { home: "place.nanna_temple", role: "priest", faction: "temple", leader: true }),
    person("person.asu", { home: "place.asu_house", role: "healer_asu", faction: "none" }),
    person("person.forger", { home: "place.forger_house", role: "forger", faction: "none", traits: { honesty: 5, piety: 5, temper: 40 } }),
    person("person.ubar", { home: "place.ubar_house", at: "place.scribe_house", class: "mushkenum", faction: "ward", father: "Ilum-bani", household: { income_grains: 200, expenses_grains: 150, savings_grains: 400, barley_sila: 300, harvest_income_grains: 600 } }),
    person("person.ubar_son", { home: "place.ubar_house", class: "mushkenum", faction: "ward" }),
    person("person.ubar_slave", { home: "place.ubar_house", class: "wardum", faction: "ward", role: "slave" }),
    person("person.iddin", { home: "place.iddin_house", at: "place.scribe_house", role: "merchant", faction: "merchants", leader: true, household: { income_grains: 2000, expenses_grains: 900, savings_grains: 20000, barley_sila: 9000, harvest_income_grains: 0 } }),
    person("person.mer_a", { home: "place.quay_market", role: "merchant", faction: "merchants" }),
    person("person.elder_a", { home: "place.gate_of_nanna", role: "elder", faction: "ward" }),
    person("person.elder_b", { home: "place.gate_of_nanna", role: "elder", faction: "ward" }),
  ];
  const ipiq = base.people.find((p) => p.id === "person.ipiq_marduk")!;
  ipiq.schedule.afternoon = "place.toll_station";
  base.goods = [
    ...base.goods.filter((g) => g.id !== "item.amulet_lamma"),
    good("good.beer", { unit: "sila", price_qty: 10, base_price_grains: 4, lot: 1, bulk_milli: 200, shelf_days: 3, decay_bp: 1000, food: { satiety: 5, thirst: 30 } }),
    good("item.cloak", { base_price_grains: 300, bulk_milli: 400, clothing: { slot: "cloak", warmth: 2, quality: 1 } }),
    good("item.fine_robe", { base_price_grains: 900, bulk_milli: 300, clothing: { slot: "garment", warmth: 1, quality: 3 } }),
    good("item.amulet_lamma", { base_price_grains: 6, amulet: { domain: "personal_god" } }),
    good("item.true_weights", { base_price_grains: 120, weights: "true_set" }),
    good("item.false_weights", { base_price_grains: 60, weights: "false_set" }),
    good("item.straw", { base_price_grains: 5, material: true, bulk_milli: 500 }),
    good("good.donkey", { base_price_grains: 2700, bulk_milli: 0, market_depth: 2 }),
  ];
  base.services = [
    service("service.porter_day", "porter", "day", { grains: 6 }),
    service("service.donkey_hire", "donkey", "day", { sila: 10 }),
    service("service.donkey_driver", "donkey_driver", "day", { grains: 10 }),
    service("service.boat_hire", "boat", "day", { grains: 30 }),
    service("service.boat_passage", "boat_passage", "trip", { grains: 30 }),
    service("service.plasterer", "plasterer", "day", { grains: 6 }),
    service("service.scribe_tablet", "scribe", "tablet", { grains: 18 }),
    service("service.witness", "witness", "use", { grains: 3 }),
    service("service.scribe_reading", "scribe_reading", "use", { grains: 10 }),
    service("service.school", "school", "use", { grains: 30 }),
    service("service.tutor", "tutor", "use", { grains: 20 }),
    service("service.healer_asu", "healer", "use", { grains: 30 }),
    service("service.purification", "healer", "use", { grains: 60 }),
    service("service.lodging", "lodging", "night", { grains: 2 }),
    service("service.storage", "storage", "month", { grains: 20 }),
    service("service.rent_upstairs", "room", "month", { grains: 10 }),
  ];
  base.year_names = [
    ...base.year_names,
    { ...structuredClone(base.year_names[0]), id: "yearname.si7", year: 7, si_equivalent: { year: 7, month_from: 1 }, text: "Year 7" },
  ];
  base.tablet_templates = [
    ...base.tablet_templates,
    loanTemplate("tablet.silver_loan", "hubullum", "sum_silver", "MÁŠ"),
    loanTemplate("tablet.qiptum_loan", "qiptum", "sum_silver", "MÁŠ 1/5"),
    loanTemplate("tablet.barley_loan", "qiptum", "sum_barley", "MÁŠ 1/3"),
    loanTemplate("tablet.barley_loan_interest", "hubullum", "sum_barley", "MÁŠ"),
    loanTemplate("tablet.simple_loan", "simple", "sum_silver", null),
    loanTemplate("tablet.partnership", "partnership", "sum_silver", "TAB.BA"),
    {
      id: "tablet.receipt", kind: "receipt", mark: "invented", slots: { amount: "sum_silver", giver: "person", receiver: "person" },
      lines: [
        L("obverse", ["{amount}", "sign.ku3"], "{amount}", "sum"),
        L("obverse", [{ unlisted: "KI" }, "{giver}"], "from {giver}", "party"),
        L("obverse", ["{receiver}", { unlisted: "ŠU BA.AN.TI" }], "{receiver} has received.", "clause"),
        L("reverse", ["sign.iti", "{month}", "sign.ud", "{day}", "sign.mu", "{yearname}"], "Month {month}, day {day}, year {yearname}.", "date"),
      ],
    },
    {
      id: "tablet.lost_tablet", kind: "lost_certificate", mark: "invented", slots: { amount: "sum_silver", creditor: "person", debtor: "person", witness_1: "person", witness_2: "person" },
      lines: [
        L("obverse", [{ unlisted: "DUB" }, "{amount}", "sign.ku3"], "The tablet of {amount}", "sum"),
        L("obverse", [{ unlisted: "ša" }, "{creditor}", { unlisted: "UGU" }, "{debtor}"], "that {creditor} holds against {debtor}", "party"),
        L("obverse", [{ unlisted: "ḫa-li-iq" }], "is lost.", "clause"),
        ...witnessLines.slice(0, 3),
      ],
    },
  ];
  base.lessons = TRIGGERS.filter((t) => t !== "arrival").map((t): Lesson => ({
    id: `lesson.${t}`, trigger: t, speaker: "person.beltani", text: `Lesson ${t}.`, reminder: `Reminder ${t}.`, codex: [], mark: "invented",
  }));
  base.lessons.push({ id: "lesson.enter_market", trigger: "first_enter:place.quay_market", speaker: "person.beltani", text: "The market.", reminder: "The market.", codex: [], mark: "invented" });
  // a festival that closes markets on playable day 3 of month VIII (day number 2), attended at the temple
  base.rites.push({ id: "rite.closing", name: "The closing", deity: null, places: ["place.nanna_temple"], closes: ["market"], public: true, mark: "invented" });
  const m8 = base.months.find((m) => m.id === "month.si10_08")!;
  m8.festivals = [{ rite: "rite.closing", day: 3 }];
  base.events.push({ id: "event.shock", kind: "scheduled", date: { yearname: "yearname.si10", month: 8, day: 8 }, text: "Ships are late.", effect: { price_shock: { good: "good.tin", permille: 1500, days: 2 } }, mark: "invented" });
  base.scenario.household = ["person.amat_ninsun"];
  return base;
}

let cached: ContentIndex | null = null;
/** The fixture index (built once). */
export function systemsIndex(): ContentIndex {
  cached ??= buildIndex(systemsWorld());
  return cached;
}
