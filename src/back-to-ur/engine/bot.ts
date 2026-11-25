// The built-in bot (docs/engine/README.md §20): a deterministic policy that reads only the view (and the
// public parts of the content: places, districts, goods, remedies, people's names and homes; never
// traits, secrets, truths or the heaven), keeps its own memory, and uses no randomness of its own.
//
// Each step it proposes actions in priority order; the simulator applies the first the engine accepts
// (a rejected proposal changes nothing) and tells the bot which were refused, so it moves on:
//   lessons → the flight → combat → its cases at law → the body (eat, drink, rest) → evening: home,
//   chores, sleep → the probes of the place it stands in (every action the place allows, once) →
//   one §20 goal at a time (it commits to a goal's place until it is done or refused for the day) →
//   a round of the open places of the district, then the next district.
// Travel costs a watch, so goals are chosen only when their place can be reached while it is open.
//
// Variants: "standard" and "reckless" (test-only: picks fights every day and never seeks a healer,
// so that some seed ends in death).

import { WATCHES, dateOfDay, dayOfDate } from "./calendar.ts";
import { publicFestivalRites, scheduledPlace } from "./schedule.ts";
import { contentDay } from "./systems/trade.ts";
import type { ContentIndex } from "./content_index.ts";
import type { ActionType, RawAction } from "./types/actions.ts";
import type { GameEvent } from "./types/events.ts";
import type { View } from "./types/view.ts";

export type BotVariant = "standard" | "reckless";

const FOOD = ["good.dates", "item.bread", "good.dried_fish", "item.stew", "item.grilled_fish"];
const DRINK = ["good.beer", "item.beer_bowl"];
const METHODS = ["read", "consult_scribe", "ask_witness", "check_date", "visit_debtor", "check_seal", "examine"] as const;
const TOPICS = ["greet", "news", "self", "work", "show_seal", "show_pass"] as const;
/** Goals in priority order (by id prefix): what is urgent, then what has never been done, then the recurring.
 *  A suit is urgent: it can be brought only on a court's session day, once a debtor has defaulted. */
const GOAL_ORDER = [
  "heal", "donkey", "sell", "firststudy", "sue", "credit", "provisions", "seekwork", "work", "festival", "collect", "repay", "barley", "materials", "shawl", "need", "rite",
  "study", "readings", "return", "jobvisit",
];
const COMMON = ["place.cook_shop", "place.quay_market", "place.gate_well", "place.little_square"];

interface Item {
  silver?: true;
  qty?: number;
  lot?: string;
  tablet?: string;
  person?: string;
}
type Cand = { action: RawAction; key?: string };
interface Goal {
  id: string;
  place: string;
  acts: Cand[];
}

/** Do the elders sit today (days 1 and 3 of the month; the judges sit on 2 and 4)? */
const elders0 = (v: View) => [1, 3].includes(v.time.day);

/** The absolute day of the view's date. */
function abs(v: View): number {
  return dayOfDate({ year: v.time.year, month: v.time.month, day: v.time.day });
}

/** §20 the stretch of the game in which a townsperson is asked for work once: the first 30 days, then each 12. */
const askRound = (day: number) => (day < 30 ? 0 : 1 + Math.floor((day - 30) / 12));

export class Bot {
  private tried = new Set<string>(); // proposals refused in the current situation (day, watch, place)
  private situation = "";
  private dayBlack = new Set<string>(); // proposals refused for a reason that lasts the day
  private jobBlack = new Set<string>(); // job actions refused outright
  private blocked = new Set<string>(); // goals refused today
  private done = new Map<string, number>(); // accepted counts by probe or goal key
  private oathSeen = false; // §20 coverage: an oath ordered or sworn in this game
  private attemptsToday = new Map<string, number>();
  private takenOn = new Map<string, number>();
  private reask = new Map<string, number>(); // §24.5.6 a stranger to ask once more, from this day // §24.5.6 the day a request was first seen taken
  private day = -1;
  private placesToday = new Set<string>();
  private entered = new Map<string, number>(); // entries by place today (no to-and-fro)
  private districtCursor = 0;
  private target: Goal | null = null;
  private lastKey: string | null = null;
  private flightStep = 0;
  private readonly home: string;
  accepted_types = new Map<ActionType, number>();

  constructor(private idx: ContentIndex, private variant: BotVariant = "standard") {
    this.home = idx.set.scenario.player.home;
  }

  // ---------- feedback ----------

  private kingsTablet: string | null | undefined = undefined;
  private pledgeDays = new Set<number>();
  private houseDown = false; // learnt from a refusal: the house has fallen in

  rejected(a: RawAction, code = ""): void {
    if (code === "no_house") this.houseDown = true;
    const k = JSON.stringify(a);
    this.tried.add(k);
    const situational = a.type === "stance" || a.type === "after_combat" || a.type === "ack_lesson" || a.type.startsWith("flight_");
    if (!situational && ["refused", "bad_params", "unknown_target", "no_witnesses", "not_enough_silver", "no_house"].includes(code)) this.dayBlack.add(k);
    const job = (a.params as { job?: string } | undefined)?.job;
    if (job && code === "refused" && ["investigate", "demand", "seize", "denounce", "search"].includes(a.type)) this.jobBlack.add(`${a.type}:${job}:${JSON.stringify(a.params)}`);
  }

  accepted(a: RawAction, events: GameEvent[]): void {
    // §16 refused attempt: accepted, but the only thing that happened is the refusal's lesson; treat it as the rejection it stands for
    const refusalLessons = ["first_overloaded", "first_search_attempt"].map((t) => this.idx.lessonByTrigger.get(t)?.id);
    if (events.length > 0 && events.every((e) => e.type === "lesson" && refusalLessons.includes(String(e.data.lesson)))) {
      this.rejected(a, a.type === "enter" ? "closed" : "overloaded");
      return;
    }
    this.tried.clear();
    if (events.some((e) => e.type === "oath_ordered" || e.type === "oath_sworn")) this.oathSeen = true;
    if (events.some((e) => e.type === "haggle_refused")) {
      // the trader would not haggle: nothing was traded; ask again without haggling
      this.dayBlack.add(JSON.stringify(a));
      this.lastKey = null;
    }
    this.accepted_types.set(a.type as ActionType, (this.accepted_types.get(a.type as ActionType) ?? 0) + 1);
    if (a.type === "borrow" && (a.params as { pledge?: unknown }).pledge) this.done.set("pledged", 1);
    if (a.type === "enter") {
      const p = String((a.params as { place: string }).place);
      this.entered.set(p, (this.entered.get(p) ?? 0) + 1);
    }
    if (this.lastKey === "rite:purification") this.done.set(`purified:${this.day}`, 1);
    if (a.type === "repair_house") this.houseDown = false;
    if (a.type === "hide_tablet") this.done.set(`hid_on:${this.day}`, 1);
    // a townsperson asked for work is asked again in a later stretch of the game (his storyline moves on: a new beat
    // may hold a new request; the view does not say when). Not in the first month, which keeps its time for trading,
    // credit and pledges; then every dozen days
    if (a.type === "talk" && (a.params as { topic?: string }).topic === "work") this.done.set(`townmet:${String((a.params as { person: string }).person)}:${askRound(this.day)}`, 1);
    // §24.5.6 a stranger asked on the day they first meet may be holding his request back until he knows the
    // merchant: asked once more two days on (the view's people_met says when they first spoke)
    if (a.type === "talk" && (a.params as { topic?: string }).topic === "work" && !events.some((e) => (e.data as { hook?: string } | undefined)?.hook)) {
      const who = String((a.params as { person: string }).person);
      if (!this.reask.has(who)) this.reask.set(who, this.day + 2);
    }
    if (a.type === "talk" && (a.params as { topic?: string }).topic === "work" && (this.reask.get(String((a.params as { person: string }).person)) ?? Infinity) <= this.day) this.done.set(`reasked:${String((a.params as { person: string }).person)}`, 1);
    if (a.type === "answer_hook" && (a.params as { choice?: string }).choice === "take") this.done.set("hooks_taken", (this.done.get("hooks_taken") ?? 0) + 1);
    if (this.lastKey) this.done.set(this.lastKey, (this.done.get(this.lastKey) ?? 0) + 1);
    if (this.target && this.target.acts.some((c) => c.key && c.key === this.lastKey)) this.target = null;
    this.lastKey = null;
  }

  stepFailed(): void {
    this.target = null;
  }

  // ---------- proposing ----------

  next(v: View): RawAction {
    const today = abs(v);
    const situation = `${today}|${v.time.watch}|${v.player.place ?? v.player.district}`;
    if (situation !== this.situation) {
      this.situation = situation;
      this.tried.clear();
    }
    if (today !== this.day) {
      this.day = today;
      this.attemptsToday.clear();
      this.placesToday.clear();
      this.entered.clear();
      this.dayBlack.clear();
      this.blocked.clear();
      this.target = null;
    }
    if (v.player.place) this.placesToday.add(v.player.place);
    for (const a of this.candidates(v)) {
      const s = JSON.stringify(a.action);
      if (this.tried.has(s) || this.dayBlack.has(s)) continue;
      const job = (a.action.params as { job?: string } | undefined)?.job;
      if (job && this.jobBlack.has(`${a.action.type}:${job}:${JSON.stringify(a.action.params)}`)) continue;
      if (a.action.type === "enter" && (this.entered.get(String((a.action.params as { place: string }).place)) ?? 0) >= 3) continue;
      if (!v.actions_available.includes(a.action.type as ActionType)) {
        this.tried.add(s);
        continue;
      }
      this.lastKey = a.key ?? null;
      if (a.key) this.attemptsToday.set(a.key, (this.attemptsToday.get(a.key) ?? 0) + 1);
      return a.action;
    }
    this.lastKey = null;
    return { type: "wait", params: { watches: 1 } };
  }

  private *candidates(v: View): Generator<Cand> {
    const A = (type: ActionType, params: Record<string, unknown>, key?: string): Cand => ({ action: { type, params } as RawAction, key });
    if (v.lessons_pending.length) yield A("ack_lesson", { lesson: v.lessons_pending[0].id });
    // §20 every action reached: the first carrier hired (by a probe or for a request) is let go at once
    const hiredNow = v.player.carry.carriers.find((c) => c.hire)?.hire;
    if (hiredNow && !this.done.has("dismiss") && v.phase === "play" && !v.combat) yield A("dismiss", { hire: hiredNow }, "dismiss");
    if (v.phase === "flight") {
      yield* this.flight(v);
      return;
    }
    if (v.combat) {
      // §20: strike until the opponent's vigour is 2 or less, then speak (the view gives vigour as a level,
      // ceil(vigour / 2): vigour ≤ 2 is level ≤ 1). The standard bot yields when its own vigour is that low.
      if (this.variant === "standard" && v.combat.player_vigour <= 1 && v.combat.opponent_vigour >= 2) yield A("stance", { move: "yield" });
      const strike = this.variant === "reckless" || v.combat.opponent_vigour >= 2;
      yield A("stance", { move: strike ? "strike" : "speak" });
      yield A("stance", { move: "guard" });
      yield A("stance", { move: "yield" });
    }
    if (v.combat && v.actions_available.includes("after_combat")) {
      const choices = ["spare", "take_purse", "bind", "kill"] as const;
      const n = this.done.get("after_combat") ?? 0;
      for (let i = 0; i < choices.length; i++) yield A("after_combat", { choice: choices[(n + i) % choices.length] }, "after_combat");
    }
    if (v.player.detained) {
      yield* this.law(v);
      yield A("wait", { watches: 1 });
      return;
    }
    // a private house that does not receive now: leave word with the servant, once a game (§17.4 leave_word)
    if (v.player.place === null && v.actions_available.includes("leave_word") && !this.done.has("leave_word")) {
      const door = v.district.doors.find((d) => d.kind === "private");
      if (door) yield A("leave_word", { place: door.place }, "leave_word");
    }
    const wi = WATCHES.indexOf(v.time.watch);
    const carried = (goods: string[]) => v.player.inventory.filter((l) => goods.includes(l.good) && l.where === "carried").reduce((a, l) => a + l.qty, 0);
    // body
    const courtDay = v.cases.some((c) => (c.stage === "filed" || c.stage === "summoned" || c.options.some((o) => o === "appear" || o === "swear")) && c.session_day === abs(v));
    if (this.variant === "standard" && !courtDay && !this.done.has(`heal:${abs(v)}`) && v.player.conditions.some((c) => c.kind === "grievous" || c.kind === "fever" || c.kind === "flux")) {
      if (v.player.place === "place.enki_temple" || v.player.place === "place.purification_priests_house") yield A("seek_healer", { place: v.player.place }, `heal:${abs(v)}`);
    }
    if (v.player.needs.food >= 1) for (const g of FOOD) if (carried([g]) > 0) yield A("eat", { good: g, lots: 1 });
    if (v.player.needs.drink >= 1) {
      const here = v.player.place ? this.idx.places.get(v.player.place) : undefined;
      if (here?.kind === "well" || here?.terms?.water) yield A("drink", { source: "water" });
      for (const g of DRINK) if (carried([g]) > 0) yield A("drink", { source: g });
    }
    // exhausted: rest a watch (not on a session day before the hearing, when it must reach the court)
    if (v.player.needs.rest >= 2 && wi < 4 && !courtDay) yield A("rest", { watches: 1 });
    // the law: its cases (after eating, so it does not faint on the way to court)
    yield* this.law(v);
    // over its capacity (a weakness, a lost carrier): shed the heaviest goods — stored at home, else sold, else given
    if (v.player.carry.load_milli > v.player.carry.capacity_milli) {
      // the tin is its trade and its pledge: shed it last (a request's goods, a reward, may be what overloads it)
      const heavy = v.player.inventory
        .filter((l) => l.where === "carried" && !FOOD.includes(l.good) && !DRINK.includes(l.good))
        .sort((a, b) => Number(a.good === "good.tin") - Number(b.good === "good.tin") || b.qty * (this.idx.goods.get(b.good)?.bulk_milli ?? 0) - a.qty * (this.idx.goods.get(a.good)?.bulk_milli ?? 0));
      const present = v.district.people.filter((p) => p.place === v.player.place && !p.at_door).map((p) => p.id);
      for (const l of heavy.slice(0, 3)) {
        if (v.player.place === this.home && !this.houseDown) yield A("store", { lot: l.lot, qty: l.qty });
        yield A("sell", { good: l.good, qty: l.qty, haggle: 0, weights: "theirs" });
        for (const p of present) yield A("give", { person: p, lot: l.lot });
      }
    }
    // #59: the shelter taken for coverage is let go at once (a promise kept for months would hold one of the three open)
    const sheltered = [...this.done.keys()].find((k) => k.startsWith("shelter-asked:"));
    if (sheltered && !this.done.has("shelter-dropped")) yield A("answer_hook", { hook: sheltered.slice("shelter-asked:".length), choice: "drop" }, "shelter-dropped");
    // §24.9 a townsperson's request just made: take it (the standard bot); a loan asked is lent through credit
    const hook = v.here.person?.hook;
    if (hook) {
      // what it can do: a request that costs silver or goods only when the purse can bear it (not in the first
      // fortnight, while it trades, lends and pledges, and never below a reserve)
      const costly = ["hire", "give", "redeem", "loan", "bring"].includes(hook.kind) || (hook.kind === "shelter" && !!hook.good);
      const afford = !costly || (abs(v) >= 14 && v.player.silver_grains >= 2500 + (hook.grains ?? 0));
      // goods put in its hands (a delivery) or to be carried (a bring) must fit what it can carry
      const bulk = hook.good ? (this.idx.goods.get(hook.good)?.bulk_milli ?? 0) * (hook.qty ?? 1) : 0;
      const fits = !["deliver", "bring"].includes(hook.kind) || v.player.carry.load_milli + bulk <= v.player.carry.capacity_milli;
      // not on the first two days: the first-day thread and its first trading come first
      // a word to carry or a man to find: only when he is in this district now (one it cannot reach would hold a promise open)
      const reach = !["errand", "find"].includes(hook.kind) || !hook.target || v.district.people.some((p) => p.id === hook.target);
      const take = afford && fits && reach && abs(v) >= 2 && (this.variant === "standard" || (this.done.get("hooks_taken") ?? 0) === 0);
      yield A("answer_hook", { hook: hook.id, choice: take ? "take" : "refuse" }, `hook:${hook.id}`);
      yield A("answer_hook", { hook: hook.id, choice: "refuse" }, `hook:${hook.id}`);
    }
    // §20, §24.9 the townspeople: ask a present townsperson a day for work, two from day 20 (the spec's "up to
    // two": one in the first weeks keeps the time its trading, lending and pledging goals need) (they speak of their lives and requests)
    // §24.5.6 with three promises open he would only be told to come back: not asked until one is let go
    const promises = (v.requests ?? []).filter((x) => x.status === "taken" && x.kind !== "job").length;
    if (promises < 3 && (this.done.get(`townwork:${abs(v)}`) ?? 0) < (abs(v) >= 20 ? 2 : 1)) {
      for (const p of v.district.people) {
        const again = (this.reask.get(p.id) ?? Infinity) <= abs(v) && !this.done.has(`reasked:${p.id}`);
        if (!p.looks || p.place !== v.player.place || p.at_door || (this.done.has(`townmet:${p.id}:${askRound(abs(v))}`) && !again)) continue;
        yield A("talk", { person: p.id, topic: "work" }, `townwork:${abs(v)}`);
      }
    }
    // §24.5.6 one more a day in the street: a townsperson standing at his spot whom it has not met (they keep to
    // the streets, and a merchant who only ever speaks with men indoors would never come to know them)
    if (promises < 3 && wi === 3 && abs(v) >= 20 && !v.player.place && !this.done.has(`townstreet:${abs(v)}`)) {
      const met = new Set((v.people_met ?? []).map((m) => m.id));
      const there = v.district.people.filter((p) => p.looks && !p.place && !p.at_door && !met.has(p.id));
      // a different one each day (the list is in a fixed order)
      for (let k = 0; k < there.length; k++) {
        const p = there[(k + abs(v) * 7) % there.length];
        yield A("talk", { person: p.id, topic: "work" }, `townstreet:${abs(v)}`);
      }
    }
    // provisions: buy wherever sold (dates keep; bread and beer for two days), as much as there is room for
    const room = v.player.carry.capacity_milli - v.player.carry.load_milli;
    const fit = (good: string, want: number, per: number) => {
      const bulk = this.idx.goods.get(good)?.bulk_milli ?? 1000;
      return Math.floor(Math.min(want, Math.floor(room / Math.max(1, bulk))) / per) * per;
    };
    for (const m0 of v.here.market) {
      if (m0.refused) continue;
      const m = { ...m0, per_qty: fit(m0.good, m0.per_qty * 4, m0.per_qty) / 4 };
      if (m.per_qty <= 0) continue;
      if (m.good === "good.dates" && carried(["good.dates"]) < 6) yield A("buy", { good: m.good, qty: m.per_qty * 4, haggle: 0, weights: "theirs" }, `prov:${m.good}:${abs(v)}`);
      if (FOOD.includes(m.good) && m.good !== "good.dried_fish" && carried(FOOD) < 3) yield A("buy", { good: m.good, qty: m.per_qty * 4, haggle: 0, weights: "theirs" }, `prov:${m.good}:${abs(v)}`);
      if (DRINK.includes(m.good) && carried(DRINK) < 3) yield A("buy", { good: m.good, qty: m.per_qty * 4, haggle: 0, weights: "theirs" }, `prov:${m.good}:${abs(v)}`);
    }
    // the eve of a hearing whose court is more than a short walk away: spend the night in the court's
    // district, so it stands before the court when the session opens (§20: it attends every hearing)
    const eve = v.cases.find((c) => (c.stage === "filed" || c.stage === "summoned") && c.session_day === abs(v) + 1);
    const eveCourt = eve ? this.idx.places.get(this.courtFor(eve.venue) ?? "") : undefined;
    // start earlier the further away the court is: one watch per hop before the evening
    const eveHops = eveCourt ? this.route(v.player.district, eveCourt.district).length : 0;
    if (eveCourt && wi >= Math.max(1, 4 - eveHops) && (eveCourt.district !== this.idx.places.get(this.home)?.district || eveHops > 0)) {
      if (v.player.district !== eveCourt.district) {
        if (v.player.place) yield A("leave", {});
        const next = this.route(v.player.district, eveCourt.district)[0];
        if (next) yield A("travel", { district: next });
      }
      yield A("rest", { watches: 1 });
      yield A("wait", { watches: 1 });
    }
    // evening and night: home, chores, sleep
    const homeHops = this.route(v.player.district, this.idx.places.get(this.home)!.district).length;
    if (wi >= 4 || (wi === 3 && homeHops >= 2)) {
      if (v.player.place === this.home) {
        yield* this.homeChores(v);
        yield A("sleep", {});
        if (this.houseDown) yield A("leave", {}); // no roof: sleep in the street outside
      } else if (homeHops >= 2 || this.houseDown) {
        // too far to be home before night (or no house): an inn in this district, if there is one
        const inn = this.idx.set.places.find((p) => p.district === v.player.district && (p.actions ?? []).includes("sleep") && p.open.includes(v.time.watch));
        if (inn && v.player.place === inn.id) yield A("sleep", {});
        if (inn) yield* this.goTo(v, inn.id);
        if (this.houseDown && wi >= 4) yield A("sleep", {}); // no roof: wherever it is
        yield* this.goTo(v, this.home);
      } else yield* this.goTo(v, this.home);
      yield A("sleep", {});
      if (wi >= 4) return;
    }
    if (this.variant === "reckless") {
      // the principals (soldiers, guards) it means to fight; an unarmed townsperson is no test of the death path
      for (const p of v.district.people.filter((x) => x.place === v.player.place && !x.at_door && !x.looks)) yield A("attack", { person: p.id }, `attack:${abs(v)}`);
    }
    // out of food or drink: the cook shop (or a well) first
    const hungry = carried(FOOD) === 0 && v.player.needs.food >= 1;
    const thirsty = carried(DRINK) === 0 && v.player.needs.drink >= 1;
    // penniless and nothing to eat (a robbery, a fine): work for bread money first (§20: the bot survives)
    if (v.player.silver_grains < 4 && carried(FOOD) === 0 && !courtDay && wi <= 3) {
      const here = v.player.place ? this.idx.places.get(v.player.place) : undefined;
      if (here?.actions.includes("work")) yield A("work", { watches: 2 });
      const jobsite = this.idx.set.places
        .filter((p) => p.actions.includes("work") && (p.id === v.player.place || this.reachable(v, p.id)))
        .sort((a, b) => this.route(v.player.district, a.district).length - this.route(v.player.district, b.district).length || a.id.localeCompare(b.id))[0];
      if (jobsite && jobsite.id !== v.player.place) yield* this.goTo(v, jobsite.id);
    }
    if (hungry || thirsty) {
      // the nearest place that sells food (or, for thirst, a well) and is open when it is reached
      const sources = this.idx.set.places.filter((p) =>
        // food it will buy there (the provisions above never buy dried fish)
        (hungry && (p.terms?.goods ?? []).some((g) => g.sells && FOOD.includes(g.good) && g.good !== "good.dried_fish" && (!g.months || g.months.includes(v.time.month)))) ||
        (thirsty && (p.kind === "well" || !!p.terms?.water || (p.terms?.goods ?? []).some((g) => g.sells && DRINK.includes(g.good)))));
      const best = sources
        .filter((p) => p.id === v.player.place || this.reachable(v, p.id, true))
        .sort((a, b) => this.route(v.player.district, a.district).length - this.route(v.player.district, b.district).length || a.id.localeCompare(b.id))[0];
      if (best && best.id !== v.player.place) yield* this.goTo(v, best.id);
    }
    // mornings go to the goals first; afternoons to whatever is at hand
    if (wi <= 2) yield* this.pursue(v);
    if (wi === 0) return void (yield { action: { type: "wait", params: { watches: 1 } } });
    if (v.player.place) yield* this.probes(v);
    yield* this.pursue(v);
    // §20 the other requests it has taken, done on its way when the goals leave the afternoon free; the favours called in
    if (wi === 3 && !courtDay) yield* this.requests(v, true);
    yield* this.wander(v);
  }

  // ---------- requests (§20, §24.5) ----------

  /** Where a person is to be found: in this district if the view shows him, else his district (public content). */
  private *toPerson(v: View, person: string, key: string, topic = "greet"): Generator<Cand> {
    const A = (type: ActionType, params: Record<string, unknown>, k?: string): Cand => ({ action: { type, params } as RawAction, key: k });
    const seen = v.district.people.find((p) => p.id === person);
    if (seen) {
      const here = v.player.place ? seen.place === v.player.place && !seen.at_door : !seen.place || seen.at_door;
      if (here) { yield A("talk", { person, topic }, key); return; }
      if (seen.place && !seen.at_door) yield* this.goTo(v, seen.place);
      else if (v.player.place) yield A("leave", {});
      return;
    }
    const t = this.idx.townspeople.get(person);
    const district = t?.district ?? this.idx.places.get(this.idx.people.get(person)?.home ?? "")?.district;
    if (district && district !== v.player.district) {
      if (v.player.place) yield A("leave", {});
      const next = this.route(v.player.district, district)[0];
      if (next) yield A("travel", { district: next });
    }
  }

  private *toPlace(v: View, place: string): Generator<Cand> {
    const sp = this.idx.spots.get(place);
    if (sp) {
      if (v.player.district === sp.district) { if (v.player.place) yield { action: { type: "leave", params: {} } }; return; }
      if (v.player.place) yield { action: { type: "leave", params: {} } };
      const next = this.route(v.player.district, sp.district)[0];
      if (next) yield { action: { type: "travel", params: { district: next } } };
      return;
    }
    yield* this.goTo(v, place);
  }

  private *requests(v: View, all: boolean): Generator<Cand> {
    const A = (type: ActionType, params: Record<string, unknown>, k?: string): Cand => ({ action: { type, params } as RawAction, key: k });
    const day = abs(v);
    if (!all) {
      // the morning: only the requests that must be done before a court when it sits
      for (const r of (v.requests ?? []).filter((x) => x.status === "taken" && (x.kind === "quarrel" || (x.kind === "vouch" && !x.target)))) {
        yield* this.toCourt(v, r.venue === "judges" ? "judges" : "elders");
      }
      return;
    }
    for (const f of v.favours ?? []) {
      if (!["warning", "job", "door", "goods"].includes(f.kind) || !this.once(`favour:${f.id}`)) continue;
      if (v.district.people.some((p) => p.id === f.person)) yield* this.toPerson(v, f.person, `favour:${f.id}`, "work");
    }
    const carried = (g: string) => v.player.inventory.filter((l) => l.good === g && l.where === "carried").reduce((a, l) => a + l.qty, 0);
    // §20, §24.5.6: with three taken and open, the one held longest goes, once held two days
    const takenNow = (v.requests ?? []).filter((x) => x.status === "taken" && x.kind !== "job");
    for (const r of takenNow) if (!this.takenOn.has(r.id)) this.takenOn.set(r.id, day);
    if (takenNow.length >= 3) {
      const oldest = [...takenNow].sort((a, b) => (this.takenOn.get(a.id) ?? day) - (this.takenOn.get(b.id) ?? day))[0];
      if (day - (this.takenOn.get(oldest.id) ?? day) >= 2) yield A("answer_hook", { hook: oldest.id, choice: "drop" }, `drop:${oldest.id}`);
    }
    for (const r of (v.requests ?? []).filter((x) => x.status === "taken")) {
      const key = `req:${r.id}:${day}`;
      if ((this.attemptsToday.get(key) ?? 0) >= 6) continue;
      const h = r; // the view's request: good, qty, venue and remedy as its goal says them
      switch (r.kind) {
        case "errand": case "find": case "persuade": case "deliver": case "vouch":
          if (r.target) { yield* this.toPerson(v, r.target, key); break; }
          if (r.kind === "deliver" && r.place) { yield* this.toPlace(v, r.place); break; }
          if (r.kind === "vouch") yield* this.toCourt(v, h.venue === "judges" ? "judges" : "elders");
          break;
        case "escort": if (r.place) yield* this.toPlace(v, r.place); break;
        case "loan": {
          // a loan within its lending: to the one it is for, when he is here and the silver is to spare
          const to = r.target ?? r.person;
          const amount = r.grains ?? 180;
          if (v.player.silver_grains < amount + 600) break;
          const here = v.district.people.find((p) => p.id === to && (v.player.place ? p.place === v.player.place && !p.at_door : !p.place || p.at_door));
          // two others standing by to witness (a loan is written before witnesses, §9)
          const by = v.district.people.filter((p) => p.id !== to && (v.player.place ? p.place === v.player.place && !p.at_door : false)).map((p) => p.id).slice(0, 2);
          if (here && by.length === 2) yield A("lend", { person: to, kind: "silver", amount, loan_type: "hubullum", witnesses: by, due: { month: (v.time.month % 12) + 1, year: v.time.month === 12 ? v.time.year + 1 : v.time.year } }, key);
          else yield* this.toPerson(v, to, key);
          break;
        }
        case "quarrel": yield* this.toCourt(v, h.venue === "judges" ? "judges" : "elders"); break;
        case "cite": yield* this.toPerson(v, r.person, key); break;
        case "bring":
          if (h.good && carried(h.good) < (h.qty ?? 1)) {
            const m = v.here.market.find((x) => x.good === h.good && !x.refused);
            if (m) yield A("buy", { good: h.good, qty: Math.max(m.per_qty, Math.ceil((h.qty ?? 1) / m.per_qty) * m.per_qty), haggle: 0, weights: "theirs" }, key);
            const seller = this.idx.set.places.find((p) => p.district === v.player.district && (p.terms?.goods ?? []).some((g) => g.good === h.good && g.sells) && v.district.places_open.includes(p.id));
            if (seller) yield* this.goTo(v, seller.id);
            break;
          }
          if (r.place) yield* this.toPlace(v, r.place);
          else yield* this.toPerson(v, r.person, key);
          break;
        case "rite":
          if (h.remedy) {
            const rem = this.idx.remedies.get(h.remedy);
            const at = rem?.places?.find((p) => this.idx.places.get(p)?.district === v.player.district) ?? rem?.places?.[0];
            if (at && v.player.place === at) yield A("rite", { remedy: h.remedy }, key);
            else if (at) yield* this.goTo(v, at);
          }
          break;
        default: break;
      }
    }
  }

  /** To a court on its session day, before the session's watch ends. */
  private *toCourt(v: View, venue: "elders" | "judges"): Generator<Cand> {
    const sits = venue === "elders" ? elders0(v) : [2, 4].includes(v.time.day);
    if (!sits || WATCHES.indexOf(v.time.watch) > 2) return;
    const place = this.courtFor(venue);
    if (place && v.player.place !== place) yield* this.goTo(v, place);
    else if (place) yield { action: { type: "wait", params: { watches: 1 } } };
  }

  // ---------- the law ----------

  private *law(v: View): Generator<Cand> {
    const A = (type: ActionType, params: Record<string, unknown>, key?: string): Cand => ({ action: { type, params } as RawAction, key });
    for (const c of v.cases) {
      if (c.options.includes("pay_fine")) {
        yield A("pay_fine", { case: c.id, amount_grains: v.player.silver_grains });
        yield A("pay_fine", { case: c.id, amount_grains: Math.max(1, Math.floor(v.player.silver_grains / 2)) });
      }
      if (c.options.includes("accept_offer")) yield A("accept_offer", { case: c.id });
      if (c.options.includes("appear")) {
        // a claimant shows its claim tablets; a defendant has nothing to show
        const claims = new Set(v.credit.filter((x) => x.role === "creditor").map((x) => x.tablet));
        const evidence = c.role === "claimant" ? v.tablets.filter((t) => t.physical.where === "carried" && claims.has(t.id)).map((t) => t.id) : [];
        // §20 coverage (oaths): until an oath has been seen, a claim is argued on its word alone once (an even
        // case goes to the oath, §11.4); afterwards with its tablets
        if (evidence.length && !this.oathSeen && !this.done.has("oath-probe")) yield A("appear", { case: c.id, evidence: [], witnesses: [] }, "oath-probe");
        if (evidence.length) yield A("appear", { case: c.id, evidence, witnesses: [] });
        yield A("appear", { case: c.id, evidence: [], witnesses: [] });
      }
      if (this.variant === "reckless") {
        if (c.options.includes("accept_offer")) yield A("accept_offer", { case: c.id });
        if (c.options.includes("refuse_oath")) yield A("refuse_oath", { case: c.id });
      }
      // §20: swear when ordered if the dossier supports the statement, otherwise settle
      if (c.options.includes("swear")) {
        // the claimant's statement ("owed and unpaid") is supported by a claim tablet it holds; the defendant's
        // ("I owe nothing") by having no unpaid debt of its own on its tablets
        // (the debts on its tablets with this case's other party)
        const withThem = v.credit.filter((x) => !c.counterparty || x.counterparty === c.counterparty);
        const supported = c.role === "claimant" ? withThem.some((x) => x.role === "creditor" && x.status_word !== "paid") : !withThem.some((x) => x.role === "debtor" && (x.owed_grains ?? 0) > 0);
        if (supported) {
          // sworn at the Dublamah in a morning (or before the god's weapon in a judges' session): go there
          yield A("swear", { case: c.id });
          const oath = this.courtFor("oath");
          if (oath && v.player.place !== oath && WATCHES.indexOf(v.time.watch) <= 1) yield* this.goTo(v, oath);
          if (oath) continue; // not settled: sworn tomorrow morning if not today
        }
        if (c.options.includes("settle")) yield A("settle", { case: c.id, amount_grains: c.offer ?? 60 }, `settle:${c.id}`);
        if (c.options.includes("refuse_oath")) yield A("refuse_oath", { case: c.id });
        yield A("swear", { case: c.id });
      }
      // go to the court when a session is due
      // on the session day, be at the court by its watch (§20: it attends every hearing)
      const court = this.courtFor(c.venue);
      const today = c.session_day === abs(v) && c.session_watch;
      const awaiting = c.stage === "filed" || c.stage === "summoned" || c.options.some((o) => o === "appear" || o === "swear");
      if (court && today && WATCHES.indexOf(v.time.watch) <= WATCHES.indexOf(c.session_watch!) && awaiting && v.player.place !== court) {
        yield* this.goTo(v, court);
      }
      if (court && today && v.player.place === court && WATCHES.indexOf(v.time.watch) < WATCHES.indexOf(c.session_watch!)) yield A("wait", { watches: 1 });
    }
  }

  /** From the public calendar: is the court open at its next session after `day` (no festival closing it)? */
  private hearingOpen(court: string, day: number): boolean {
    const p = this.idx.places.get(court);
    const days = p?.terms?.court?.days ?? [1, 2, 3, 4];
    let d = day + 1;
    while (!days.includes(dateOfDay(d).day)) d++;
    const rites = publicFestivalRites(this.idx, d);
    return !!p && !(rites.length && (p.closed_on_festivals || rites.some((r) => this.idx.rites.get(r)?.closes.includes(p.kind))));
  }

  private courtFor(venue: string): string | null {
    const p = this.idx.set.places.find((x) => x.terms?.court?.venue === venue);
    return p?.id ?? null;
  }

  // ---------- flight ----------

  private *flight(v: View): Generator<Cand> {
    const f = v.flight;
    const cands = (f?.candidates ?? []) as { item: Item; label: string; bulk_milli: number }[];
    const A = (type: ActionType, params: Record<string, unknown>): Cand => ({ action: { type, params } as RawAction });
    this.flightStep++;
    if (this.flightStep < 40 && f) {
      // §20: carry silver, tablets and household gods; ask those who might come; hide one tablet; leave one thing
      for (const c of cands) if (c.item.person) yield A("flight_ask", { person: c.item.person });
      for (const c of cands) if (c.item.person) yield A("flight_take", { item: { person: c.item.person } });
      const room = f.capacity_milli - f.load_milli;
      const silver = cands.find((c) => c.item.silver);
      const taken = f.taken as { item: Item }[];
      if (silver && !taken.some((t) => t.item.silver)) {
        const per = Math.max(1, Math.ceil(silver.bulk_milli / Math.max(1, silver.item.qty ?? 1)));
        yield A("flight_take", { item: { silver: true, qty: Math.max(1, Math.min(silver.item.qty ?? 1, Math.floor((room * 0.5) / per))) } });
      }
      const tablets = cands.filter((c) => c.item.tablet);
      if (tablets.length > 1 && f.hidden.length === 0) yield A("flight_hide", { item: { tablet: tablets[tablets.length - 1].item.tablet } });
      for (const t of tablets.slice(0, -1)) if (!taken.some((x) => x.item.tablet === t.item.tablet)) yield A("flight_take", { item: { tablet: t.item.tablet } });
      for (const c of cands) if (c.item.lot && /household_figurine|figurine/.test(`${c.label} ${this.lotGood(v, c.item.lot)}`)) yield A("flight_take", { item: { lot: c.item.lot } });
      if (taken.length > 2 && !this.done.has("flight_leave")) {
        this.done.set("flight_leave", 1);
        yield A("flight_leave", { item: taken[taken.length - 1].item });
      }
    }
    yield A("flight_depart", {});
  }

  private lotGood(v: View, lot: string): string {
    return v.player.inventory.find((l) => l.lot === lot)?.good ?? "";
  }

  // ---------- home ----------

  private *homeChores(v: View): Generator<Cand> {
    const A = (type: ActionType, params: Record<string, unknown>, key: string): Cand => ({ action: { type, params } as RawAction, key });
    const day = abs(v);
    const courtDue = v.cases.some((c) => c.session && c.options.some((o) => o === "appear" || o === "swear"));
    // rebuilding takes four watches: not on the eve of a hearing or its day
    const courtSoon = v.cases.some((c) => c.session && c.options.some((o) => o === "appear" || o === "swear") && c.session_day != null && c.session_day - abs(v) <= 1);
    if (this.houseDown && !courtSoon) yield A("repair_house", { method: "self" }, `rebuild:${day}`);
    if (v.player.needs.house >= 1 && v.time.watch === "evening" && !courtDue) {
      yield A("repair_house", { method: "self" }, `repair:${day}`);
      yield A("repair_house", { method: "hire" }, `repair:${day}`);
    }
    // a tablet hidden in the house once, and taken out again another evening (§10)
    const held = v.tablets.filter((t) => t.state_word === "held" && t.physical.where === "carried" && t.id !== this.kingsTablet);
    if (held.length && !this.done.has("hide_tablet") && this.once("hide_tablet")) yield A("hide_tablet", { tablet: held[held.length - 1].id }, "hide_tablet");
    const hiddenOne = v.tablets.find((t) => t.state_word === "hidden");
    if (hiddenOne && (this.done.get(`hid_on:${day}`) ?? 0) === 0 && this.once("retrieve_tablet")) yield A("retrieve_tablet", { tablet: hiddenOne.id }, "retrieve_tablet");
    const tin = v.player.inventory.find((l) => l.where === "carried" && l.good === "good.tin");
    if (tin && this.once("store")) yield A("store", { lot: tin.lot, qty: 1 }, "store");
    const stored = v.player.inventory.find((l) => l.where === "house" && l.good === "good.tin");
    // take one tin back when none is carried and no loan has been pledged yet (lenders want a pledge)
    if (stored && this.once("take")) yield A("take", { lot: stored.lot, qty: 1 }, "take");
    else if (stored && !tin && !this.done.has("pledged") && this.once(`take:${day}`)) yield A("take", { lot: stored.lot, qty: 1 }, `take:${day}`);
    const keep = new Set([...FOOD, ...DRINK, "good.tin", "item.shawl", "item.scale_weights", "item.club", "item.copper_knife", "good.lamb", "good.sesame_oil"]);
    for (const l of v.player.inventory) if (l.where === "carried" && !keep.has(l.good) && !/amulet/.test(l.good)) yield A("store", { lot: l.lot, qty: l.qty }, `store:${l.lot}:${day}`);
    const barley = v.player.inventory.find((l) => l.where === "carried" && l.good === "good.barley");
    if (barley) yield A("store", { lot: barley.lot, qty: barley.qty }, `store_barley:${day}`);
    if (day % 8 === 0 && !this.done.has(`rite:kispum:${day}`)) yield A("rite", { remedy: "remedy.kispum" }, `rite:kispum:${day}`);
    const amulet = v.player.inventory.find((l) => /amulet/.test(l.good) && l.where === "carried");
    if (amulet && !v.player.worn.amulet) yield A("wear", { good: amulet.good }, `wear:${amulet.good}`);
    if (v.player.worn.amulet && this.once("remove") && (this.done.get(`wear:${v.player.worn.amulet}`) ?? 0) > 0 && day > 40) yield A("remove", { slot: "amulet" }, "remove");
  }

  private once(key: string): boolean {
    return !this.done.has(key) && (this.attemptsToday.get(key) ?? 0) < 2;
  }

  // ---------- movement ----------

  private route(from: string, to: string): string[] {
    if (from === to) return [];
    const prev = new Map<string, string>([[from, ""]]);
    const q = [from];
    while (q.length) {
      const d = q.shift()!;
      for (const x of this.idx.districts.get(d)?.exits ?? []) {
        if (prev.has(x.to)) continue;
        prev.set(x.to, d);
        if (x.to === to) {
          const path = [to];
          let cur = to;
          while (prev.get(cur) !== from) {
            cur = prev.get(cur)!;
            path.unshift(cur);
          }
          return path;
        }
        q.push(x.to);
      }
    }
    return [];
  }

  /** Can the place be reached (a watch per district crossed) while it is open, before evening? */
  private reachable(v: View, place: string, anyWatch = false): boolean {
    const p = this.idx.places.get(place);
    if (!p) return false;
    if (anyWatch) {
      const hops = this.route(v.player.district, p.district).length;
      const at = Math.min(5, WATCHES.indexOf(v.time.watch) + (hops ? hops + 1 : 0));
      return p.open.includes(WATCHES[at]) && (hops > 0 || p.open.includes(v.time.watch));
    }
    // a crossing takes a watch of moments, so it may end one or two watch boundaries later: assume two
    const hops = this.route(v.player.district, p.district).length;
    const at = WATCHES.indexOf(v.time.watch) + (hops ? hops + 1 : 0);
    return at <= 3 && p.open.includes(WATCHES[at]);
  }

  private *goTo(v: View, place: string): Generator<Cand> {
    const p = this.idx.places.get(place);
    if (!p || v.player.place === place) return;
    if (v.player.place) yield { action: { type: "leave", params: {} } };
    if (v.player.district !== p.district) {
      const next = this.route(v.player.district, p.district)[0];
      if (next) yield { action: { type: "travel", params: { district: next } } };
      return;
    }
    yield { action: { type: "enter", params: { place } } };
  }

  /** Pursue the committed goal, or commit to the first unmet goal that can be reached in time. */
  private *pursue(v: View): Generator<Cand> {
    const rank = (id: string) => {
      const i = GOAL_ORDER.findIndex((p) => id.startsWith(p));
      return i < 0 ? GOAL_ORDER.length : i;
    };
    const goals = [...this.goals(v)].filter((g) => !this.blocked.has(g.id)).sort((a, b) => rank(a.id) - rank(b.id));
    if (this.target && !goals.some((g) => g.id === this.target!.id)) this.target = null;
    if (this.target) this.target = goals.find((g) => g.id === this.target!.id)!; // refreshed actions
    if (!this.target || (v.player.place !== this.target.place && !this.reachable(v, this.target.place))) {
      this.target = goals.find((g) => v.player.place === g.place || this.reachable(v, g.place)) ?? null;
    }
    const g = this.target;
    if (!g) return;
    if (v.player.place === g.place) {
      yield* g.acts;
      this.blocked.add(g.id); // every action of the goal was refused here: try again tomorrow
      this.target = null;
    } else yield* this.goTo(v, g.place);
  }

  /** A round of the open places of this district, then on to the next district. */
  private *wander(v: View): Generator<Cand> {
    const here = this.idx.set.places
      .filter((p) => p.district === v.player.district && p.open.includes(v.time.watch) && !this.placesToday.has(p.id) && v.district.places_open.includes(p.id))
      .map((p) => p.id)
      .sort((a, b) => Number(COMMON.includes(b)) - Number(COMMON.includes(a)) || a.localeCompare(b));
    for (const id of here) yield* this.goTo(v, id);
    if (v.player.place) yield { action: { type: "leave", params: {} } };
    const exits = this.idx.districts.get(v.player.district)?.exits ?? [];
    if (exits.length && WATCHES.indexOf(v.time.watch) <= 2) {
      this.districtCursor++;
      yield { action: { type: "travel", params: { district: exits[this.districtCursor % exits.length].to } } };
    }
    yield { action: { type: "wait", params: { watches: 1 } } };
  }

  // ---------- goals (§20) ----------

  private *goals(v: View): Generator<Goal> {
    const day = abs(v);
    const n = (t: ActionType) => this.accepted_types.get(t) ?? 0;
    const carried = (g: string) => v.player.inventory.filter((l) => l.good === g && l.where === "carried").reduce((a, l) => a + l.qty, 0);
    const stored = (g: string) => v.player.inventory.filter((l) => l.good === g && l.where === "house").reduce((a, l) => a + l.qty, 0);
    const silver = v.player.silver_grains;
    const A = (type: ActionType, params: Record<string, unknown>, key: string): Cand => ({ action: { type, params } as RawAction, key });
    const mk = (m: { per_qty: number } | undefined) => m?.per_qty ?? 1;
    const market = (good: string) => v.here.market.find((x) => x.good === good);
    const due = { month: (v.time.month % 12) + 1, year: v.time.month === 12 ? v.time.year + 1 : v.time.year };

    // collect what is due; sue once a debtor defaults (elders sit days 1 and 3, judges 2 and 4, mornings)
    for (const c of v.credit.filter((x) => x.role === "creditor")) {
      const home = this.idx.people.get(c.counterparty)?.home;
      // at the debtor's door: once in a game it grants a month more (extend) instead of collecting; late in the game
      // it forgives one debt that has gone past its day, once it has sued (the creditor's other choices, §9)
      const acts = [
        ...(!this.done.has("extend") ? [A("extend", { tablet: c.tablet, months: 1 }, "extend")] : []),
        ...(!this.done.has("forgive") && n("sue") > 0 && day >= 50 && /default|overdue/.test(c.status_word) ? [A("forgive", { tablet: c.tablet }, "forgive")] : []),
        A("collect", { tablet: c.tablet }, `collect:${c.tablet}:${day}`),
      ];
      if (/due|default|overdue/.test(c.status_word) && home) yield { id: `collect:${c.tablet}`, place: home, acts };
      if (/default/.test(c.status_word) && n("sue") === 0 && this.hearingOpen(elders0(v) ? "place.gate_of_nanna" : "place.ningublaga_temple", day)) {
        const elders = elders0(v);
        yield {
          id: `sue:${c.tablet}`, place: elders ? "place.gate_of_nanna" : "place.ningublaga_temple",
          acts: [A("sue", { defendant: c.counterparty, claim: { kind: "silver", tablet: c.tablet }, venue: elders ? "elders" : "judges" }, "sue")],
        };
      }
    }
    // repay what it owes, at the creditor's door
    for (const c of v.credit.filter((x) => x.role === "debtor" && (x.owed_grains ?? 0) > 0 && silver > (x.owed_grains ?? 0) + 300)) {
      const home = this.idx.people.get(c.counterparty)?.home;
      if (home) yield { id: `repay:${c.tablet}`, place: home, acts: [A("repay", { tablet: c.tablet, amount: c.owed_grains!, receipt: true }, `repay:${c.tablet}`)] };
    }
    // commissions: go to the markers of open jobs (people to ask, the debtor's door)
    for (const j of v.jobs.filter((x) => x.status !== "offered" && x.status !== "closed")) {
      for (const m of j.markers) {
        if (m.place && !this.done.has(`jobvisit:${j.id}:${m.place}`)) yield { id: `jobvisit:${j.id}:${m.place}`, place: m.place, acts: [...this.jobActs(v, j, m.person ? [m.person] : [], `jobvisit:${j.id}:${m.place}`)] };
      }
      const giver = this.idx.people.get(j.giver)?.home;
      if (giver && (j.dossier.length >= 3 || day >= j.deadline_day - 3)) yield { id: `return:${j.id}`, place: giver, acts: [...this.returnActs(j)] };
    }
    // §20 "completes at least one scripted job": with no open commission, seek out a giver whose job the
    // public calendar says is on offer now, where his (public) schedule puts him, and ask for work
    // errands (a goal set) are never in the way of a commission (§18.1)
    const openJob = v.jobs.some((j) => j.status !== "closed" && !j.goal);
    if (!openJob && (this.done.get("accept_job") ?? 0) < 6) {
      for (const j of [...this.idx.set.jobs].sort((a, b) => a.id.localeCompare(b.id))) {
        if (j.mode !== "scripted" || !j.available || this.done.has(`seekwork:${j.giver}:${day}`)) continue;
        const from = contentDay({ idx: this.idx } as never, j.available.from);
        const until = j.available.until ? contentDay({ idx: this.idx } as never, j.available.until) : null;
        if (from === null || day < from || (until !== null && day > until)) continue;
        const at = scheduledPlace(this.idx, j.giver, day, v.time.watch);
        if (!at || (j.available.district && this.idx.places.get(at)?.district !== j.available.district)) continue;
        yield { id: `seekwork:${j.id}`, place: at, acts: [A("talk", { person: j.giver, topic: "work" }, `seekwork:${j.giver}:${day}`)] };
      }
    }
    // §20 every request kind taken (#59): the kinds no chance meeting brings reliably (shelter, the costly
    // redeem, and a trade asked at a first meeting) are sought out: a townsperson whose storyline will ask one is found where his public
    // schedule puts him in a place — met before his request opens, and asked "And you?" while it is open
    // (his trust needs them to have met a day or two before); a redeem only when the purse can bear it
    for (const kind of ["shelter", "redeem", "trade"] as const) {
      if ([...this.done.keys()].some((k) => k.startsWith(`${kind}-asked:`))) continue;
      for (const t of [...this.idx.townspeople.values()].sort((a, b) => a.id.localeCompare(b.id))) {
        const beat = t.beats.find((b) => b.hook?.kind === kind);
        if (!beat?.from) continue;
        const from = contentDay({ idx: this.idx } as never, beat.from);
        const until = beat.until ? contentDay({ idx: this.idx } as never, beat.until) : null;
        if (from === null || day < from - 3 || (until !== null && day > until)) continue;
        if (kind !== "shelter" && (abs(v) < 10 || v.player.silver_grains < 600 + (beat.hook!.grains ?? 0))) continue;
        const at = scheduledPlace(this.idx, t.id, day, v.time.watch);
        if (!at || !this.idx.places.has(at)) continue;
        const met = (v.people_met ?? []).find((m) => m.id === t.id);
        if (!met) { if (!this.done.has(`${kind}-meet:${t.id}`)) yield { id: `seekwork:${kind}-meet:${t.id}`, place: at, acts: [A("talk", { person: t.id, topic: "greet" }, `${kind}-meet:${t.id}`)] }; continue; }
        if (day >= from && day >= met.first_day + 2 && !this.done.has(`${kind}-ask:${day}`)) {
          yield { id: `seekwork:${kind}-ask:${t.id}`, place: at, acts: [A("talk", { person: t.id, topic: "self" }, `${kind}-ask:${day}`), A("answer_hook", { hook: beat.hook!.id, choice: "take" }, `${kind}-asked:${beat.hook!.id}`)] };
        }
      }
    }
    // provisions: keep dates (they keep) and drink in the pack; buy at the nearest market that sells them
    const carriedOf = (goods: string[]) => v.player.inventory.filter((l) => goods.includes(l.good) && l.where === "carried").reduce((a, l) => a + l.qty, 0);
    if ((carriedOf(FOOD) < 2 || carriedOf(DRINK) < 2) && silver > 100) {
      const wantFood = carriedOf(FOOD) < 2;
      const shops = ["place.cook_shop", "place.quay_market", "place.tavern_reed_boat", "place.ganunmah", "place.house_of_shamash_nasir"];
      const shop = shops.find((p) => p === v.player.place) ?? shops.find((p) => this.reachable(v, p)) ?? "place.cook_shop";
      const sells = (this.idx.places.get(shop)?.terms?.goods ?? []).filter((g) => g.sells && (wantFood ? FOOD : DRINK).includes(g.good)).map((g) => g.good);
      yield { id: `provisions:${day}:${wantFood ? "food" : "drink"}`, place: shop, acts: sells.map((g) => A("buy", { good: g, qty: Math.max(1, mk(market(g))) * (g === "good.dates" ? 6 : 3), haggle: 0, weights: "theirs" }, `provisions:${g}:${day}:${v.time.watch}`)) };
    }
    // a festival today: attend it at one of its places (once per festival day)
    const fest = v.time.festival ? this.idx.set.rites.find((r) => r.id === v.time.festival!.rite) : undefined;
    if (fest && !this.done.has(`festival:${day}`)) {
      // where the priests will see it: a great temple court when the whole city keeps the day
      const places = fest.places === "all" ? ["place.nanna_great_court", "place.ningal_temple", v.player.place ?? this.home] : (fest.places as string[]);
      const place = places.find((p) => p === v.player.place) ?? places.find((p) => this.reachable(v, p)) ?? places[0];
      yield { id: `festival:${day}`, place, acts: [A("wait", { watches: 1 }, `festival:${day}`)] };
    }
    // illness: the āšipu at the Enki temple
    const courtToday = v.cases.some((c) => c.options.some((o) => o === "appear" || o === "swear") && c.session_day === abs(v));
    if (this.variant === "standard" && !courtToday && v.player.conditions.some((c) => ["fever", "flux", "grievous", "wounded"].includes(c.kind)) && silver > 200 && !this.done.has(`heal:${day}`)) {
      yield { id: "heal", place: "place.enki_temple", acts: [A("seek_healer", { place: "place.enki_temple" }, `heal:${day}`)] };
    }
    // the roof: straw and clay for mending it (§20: keep the roof above 40)
    const material = v.player.inventory.some((l) => l.good === "good.straw_clay" || l.good === "good.reed_mats");
    if (v.player.needs.house >= 1 && !material && silver > 300) {
      const q = mk(market("good.straw_clay"));
      yield { id: "materials", place: "place.masons_yard", acts: [A("buy", { good: "good.straw_clay", qty: q, haggle: 0, weights: "theirs" }, `materials:${day}`)] };
    }
    // literacy: study until tier 3
    const tier = Math.max(0, ...v.literacy.tiers_reached);
    // no lesson yet by day 10 (other goals kept winning): the first study is ranked early ("firststudy")
    const studyId = n("study") === 0 && day >= 10 ? "firststudy" : "study";
    if (tier < 3 && silver > 200 && !this.done.has(`study:${day}`)) yield { id: studyId, place: "place.school_house", acts: [A("study", {}, `study:${day}`)] };
    // readings: have each carried tablet read aloud once by the scribe who teaches at the school (§13.3)
    const unread = v.tablets.filter((t) => t.physical.where === "carried" && !this.done.has(`scribe_reading:${t.id}`));
    if (unread.length > 0 && silver > 100) yield { id: "readings", place: "place.school_house", acts: unread.map((t) => A("ask_reading", { tablet: t.id, person: "person.awil_ilim" }, `scribe_reading:${t.id}`)) };
    // once, break an envelope (never the king's tablet, the first tablet the player held) so the inner date is heard too
    this.kingsTablet ??= v.tablets[0]?.id ?? null;
    const sealed = v.tablets.find((t) => t.physical.where === "carried" && t.id !== this.kingsTablet && t.physical.envelope.present && t.physical.envelope.intact && this.done.has(`scribe_reading:${t.id}`));
    if (sealed && silver > 100 && this.once("break_envelope")) yield { id: "readings", place: "place.school_house", acts: [A("open_envelope", { tablet: sealed.id }, "break_envelope"), A("ask_reading", { tablet: sealed.id, person: "person.awil_ilim" }, `scribe_reading2:${sealed.id}`)] };
    // credit: lend twice and borrow once at the merchants' assembly (its scribe supplies witnesses)
    // a borrow without a pledge leaves pledges unexercised: borrow again (at most three times) while tin is owned
    const tinOwned = v.player.inventory.some((l) => l.good === "good.tin" && (l.where === "carried" || l.where === "house"));
    const extraBorrow = !this.done.has("pledged") && tinOwned && n("borrow") < 3 && this.pledgeDays.size < 6;
    if (extraBorrow && n("borrow") >= 1) this.pledgeDays.add(day); // at most six days spent seeking a pledged loan
    const wantBorrow = n("borrow") < 1 || extraBorrow;
    if ((n("lend") < 2 || wantBorrow) && day >= 2) {
      // where a scribe writes and enough people stand to witness (rotating through the writing places)
      const spots = ["place.lane_of_booths", "place.merchants_assembly", "place.gate_of_nanna", "place.school_house", "place.house_of_sin_remeni_rival"];
      const spot = v.player.place && spots.includes(v.player.place) && v.actions_available.includes("lend") ? v.player.place : spots[day % spots.length];
      const here = v.district.people.filter((p) => p.place === spot && !p.at_door).map((p) => p.id);
      const acts: Cand[] = [];
      const tin = v.player.inventory.find((l) => l.good === "good.tin" && l.where === "carried");
      for (const p of here) {
        const w = here.filter((x) => x !== p).slice(0, 2);
        for (const wit of [{}, ...(w.length === 2 ? [{ witnesses: w }] : [])]) {
          if (n("lend") < 2) for (const amount of [180, 360, 540]) acts.push(A("lend", { person: p, kind: "silver", amount, loan_type: "hubullum", due, ...wit }, `lend:${p}`));
          if (wantBorrow) {
            if (tin) acts.push(A("borrow", { person: p, kind: "silver", amount: 180, loan_type: "qiptum", due, pledge: { lot: tin.lot }, ...wit }, "borrow"));
            if (n("borrow") < 1) acts.push(A("borrow", { person: p, kind: "silver", amount: 180, loan_type: "qiptum", due, ...wit }, "borrow"));
          }
        }
      }
      yield { id: "credit", place: spot, acts };
    }
    // the donkey: buy one and keep barley in the house for it
    const hasDonkey = v.player.needs.donkey !== null;
    if (!hasDonkey && silver > 2500 && !this.done.has("donkey") && day >= 3) yield { id: "donkey", place: "place.donkey_yard", acts: [A("buy", { good: "good.donkey", qty: mk(market("good.donkey")), haggle: 1, weights: "theirs" }, "donkey"), A("buy", { good: "good.donkey", qty: mk(market("good.donkey")), haggle: 0, weights: "theirs" }, "donkey")] };
    if (hasDonkey && stored("good.barley") + carried("good.barley") < 40 && silver > 300) {
      const q = mk(market("good.barley")) * 6;
      yield { id: "barley", place: "place.grain_merchant", acts: [A("buy", { good: "good.barley", qty: q, haggle: 2, weights: "own_true" }, `barley:${day}`), A("buy", { good: "good.barley", qty: q, haggle: 0, weights: "theirs" }, `barley:${day}`)] };
    }
    // trade: sell tin and textile where they are bid (on and off through the season)
    // keep one tin as a pledge until a loan has been pledged (lenders want a pledge, §9.2)
    if (carried("good.tin") > (this.done.has("pledged") ? 0 : 1) && (this.done.get("sell_tin") ?? 0) < 3 && day % 5 >= 2) {
      const q = mk(market("good.tin"));
      yield { id: `sell_tin:${day}`, place: day % 2 ? "place.house_of_sin_remeni_rival" : "place.boat_landing", acts: [A("sell", { good: "good.tin", qty: q, haggle: 1, weights: "theirs" }, "sell_tin"), A("sell", { good: "good.tin", qty: q, haggle: 0, weights: "theirs" }, "sell_tin")] };
    }
    // a day's labour at the landing, once
    if (!this.done.has("work") && day >= 5) yield { id: "work", place: "place.boat_landing", acts: [A("work", { watches: 2 }, "work"), A("work", { watches: 1 }, "work")] };
    // warmth: a shawl, worn in the cold
    if (!v.player.worn.cloak && carried("item.shawl") === 0 && silver > 600 && !this.done.has("shawl")) yield { id: "shawl", place: "place.lane_of_booths", acts: [A("buy", { good: "item.shawl", qty: 1, haggle: 1, weights: "theirs" }, "shawl"), A("buy", { good: "item.shawl", qty: 1, haggle: 0, weights: "theirs" }, "shawl")] };
    // rites: each kind at least once
    const doneKinds = new Set([...this.done.keys()].filter((k) => k.startsWith("rite:")).map((k) => k.split(":")[1]));
    const want: [string, string, string?][] = [
      ["personal_offering", "place.hendursag_chapel"], ["purification", "place.enki_temple"], ["divination", "place.diviners_house", "good.sesame_oil"],
      ["offering", "place.nanna_great_court", "good.lamb"], ["other", "place.lane_of_booths"], ["dream_reading", "place.diviners_house"],
    ];
    for (const [kind, place, need] of want) {
      // purification is kept up (the temple's regard); every other kind once
      const again = kind === "purification" && (this.done.get("rite:purification") ?? 0) < 24 && silver > 400 && !this.done.has(`purified:${day}`);
      if ((doneKinds.has(kind) && !again) || silver < 300) continue;
      if (need && carried(need) === 0) {
        const shop = need === "good.lamb" ? "place.nanna_great_court" : "place.grain_merchant";
        yield { id: `need:${need}`, place: shop, acts: [A("buy", { good: need, qty: 1, haggle: 0, weights: "theirs" }, `need:${need}:${day}`), A("buy", { good: need, qty: mk(market(need)), haggle: 0, weights: "theirs" }, `need:${need}:${day}`)] };
        continue;
      }
      const rs = this.idx.set.remedies.filter((r) => r.kind === kind && (r.places ?? []).includes(place));
      yield { id: `rite:${kind}`, place, acts: rs.map((r) => A("rite", { remedy: r.id }, `rite:${kind}`)) };
    }
  }

  private *jobActs(v: View, j: View["jobs"][number], people: string[], key: string): Generator<Cand> {
    const A = (type: ActionType, params: Record<string, unknown>): Cand => ({ action: { type, params } as RawAction, key });
    const present = v.district.people.filter((p) => p.place === v.player.place && !p.at_door).map((p) => p.id);
    for (const m of METHODS) {
      for (const p of [...people, ...present]) yield A("investigate", { job: j.id, method: m, person: p });
      yield A("investigate", { job: j.id, method: m });
    }
    if (!this.contradicted(j)) {
      yield A("demand", { job: j.id });
      for (const target of ["goods", "person", "field"] as const) yield A("seize", { job: j.id, target });
    }
    // a search needs an order first (an unordered search is wrongful entry)
    if (this.done.has(`order:${j.id}`)) yield A("search", { place: v.player.place, for: j.id });
  }

  private contradicted(j: View["jobs"][number]): boolean {
    return j.dossier.some((d) => /\bnot\b|false|forged|void|already paid|was paid|never/i.test(d.text));
  }

  private *returnActs(j: View["jobs"][number]): Generator<Cand> {
    const A = (report: string): Cand => ({ action: { type: "return_job", params: { job: j.id, report } } as RawAction, key: `return:${j.id}` });
    yield A("recovered");
    if (this.contradicted(j)) {
      yield A("void");
      yield A("false");
    }
    yield A("failed");
  }

  // ---------- probes ----------

  private *probes(v: View): Generator<{ action: RawAction; key?: string }> {
    const place = v.player.place!;
    const P = this.idx.places.get(place);
    const verbs = P?.actions ?? [];
    const present = v.district.people.filter((p) => p.place === place && !p.at_door).map((p) => p.id);
    const A = (type: ActionType, params: Record<string, unknown>, key: string, max = 1) => {
      if ((this.done.get(key) ?? 0) >= max || (this.attemptsToday.get(key) ?? 0) >= (type === "lend" ? 5 : 2)) return null;
      return { action: { type, params } as RawAction, key };
    };
    const out: ({ action: RawAction; key: string } | null)[] = [];
    const day = abs(v);
    const due = { month: (v.time.month % 12) + 1, year: v.time.month === 12 ? v.time.year + 1 : v.time.year };
    const tablets = v.tablets;
    const mine = (role: "creditor" | "debtor") => v.credit.filter((c) => c.role === role);

    // trade: sell a little of what it carries where bid; buy cheap goods; weights; haggling
    for (const m of v.here.market) {
      if (m.refused) continue;
      const have = v.player.inventory.filter((l) => l.good === m.good && l.where === "carried").reduce((a, l) => a + l.qty, 0);
      if (have >= m.per_qty && m.good !== "item.household_figurine") {
        out.push(A("sell", { good: m.good, qty: m.per_qty, haggle: 1, weights: "theirs" }, `sell:${Math.floor(day / 3)}`, 1));
        out.push(A("sell", { good: m.good, qty: m.per_qty, haggle: 2, weights: "own_true" }, "sell_haggle2"));
      }
      if (m.ask[0] * 1 <= 60) {
        out.push(A("buy", { good: m.good, qty: m.per_qty, haggle: 1, weights: "theirs" }, `buy:${Math.floor(day / 4)}`));
        if (m.good === "good.barley" || m.good === "good.dates") out.push(A("buy", { good: m.good, qty: m.per_qty, haggle: 2, weights: "own_true" }, "buy_haggle2"));
      }
      if (FOOD.includes(m.good) && !v.player.inventory.some((l) => FOOD.includes(l.good))) out.push(A("buy", { good: m.good, qty: m.per_qty * 2, haggle: 0, weights: "theirs" }, `food:${day}`));
      if (DRINK.includes(m.good) && !v.player.inventory.some((l) => DRINK.includes(l.good))) out.push(A("buy", { good: m.good, qty: m.per_qty * 2, haggle: 0, weights: "theirs" }, `drink:${day}`));
      if (m.good === "good.straw_clay" && v.player.needs.house >= 1 && !v.player.inventory.some((l) => l.good === "good.straw_clay")) out.push(A("buy", { good: m.good, qty: m.per_qty * 2, haggle: 0, weights: "theirs" }, `clay:${day}`));
      if (["item.scale_weights", "item.amulet_lamma", "item.club", "good.lamb", "good.sesame_oil", "item.cloak"].includes(m.good)) out.push(A("buy", { good: m.good, qty: m.per_qty, haggle: 0, weights: "theirs" }, `need:${m.good}`));
      if (m.good === "good.lamb") out.push(A("buy", { good: m.good, qty: m.per_qty, haggle: 0, weights: "theirs" }, `lamb:${Math.floor(day / 10)}`));
    }
    if (verbs.includes("weigh")) {
      out.push(A("check_weights", {}, "check_weights"));
      for (const p of present) out.push(A("check_weights", { person: p }, "check_weights"));
    }
    for (const p of present) out.push(A("give", { person: p, silver_grains: 1 }, "give"));
    // credit
    for (const p of present) {
      if ((verbs.includes("lend") || verbs.includes("write")) && (this.accepted_types.get("lend") ?? 0) < 2) {
        const w = present.filter((x) => x !== p).slice(0, 2);
        const wit = w.length === 2 ? { witnesses: w } : {};
        out.push(A("lend", { person: p, kind: "silver", amount: 180, loan_type: "hubullum", due, ...wit }, `lend:${p}`));
        out.push(A("lend", { person: p, kind: "silver", amount: 180, loan_type: "hubullum", due }, `lend:${p}`));
        out.push(A("lend", { person: p, kind: "barley", amount: 30, loan_type: "simple", due: "harvest", ...wit }, `lend:${p}`));
      }
      if (verbs.includes("borrow") || verbs.includes("write")) {
        const tin = v.player.inventory.find((l) => l.good === "good.tin" && l.where === "carried");
        const w = present.filter((x) => x !== p).slice(0, 2);
        const wit = w.length === 2 ? { witnesses: w } : {};
        out.push(A("borrow", { person: p, kind: "silver", amount: 180, loan_type: "qiptum", due, ...wit, ...(tin ? { pledge: { lot: tin.lot } } : {}) }, "borrow"));
        out.push(A("borrow", { person: p, kind: "silver", amount: 180, loan_type: "qiptum", due }, "borrow"));
      }
    }
    for (const c of mine("creditor")) {
      out.push(A("collect", { tablet: c.tablet }, `collect:${c.tablet}:${Math.floor(day / 4)}`));
      // once in a game, a month more to a debtor it finds (§9)
      if (!/paid|forgiven|void/.test(c.status_word)) out.push(A("extend", { tablet: c.tablet, months: 1 }, "extend"));
      out.push(A("forfeit_pledge", { tablet: c.tablet }, "forfeit_pledge"));
      if ((this.done.get("extend") ?? 0) > 0) out.push(A("forgive", { tablet: c.tablet }, "forgive"));
      if (c.status_word === "defaulted" || c.status_word === "due") {
        for (const venue of ["elders", "judges"] as const) out.push(A("sue", { defendant: c.counterparty, claim: { kind: "silver", tablet: c.tablet }, venue }, "sue"));
      }
    }
    for (const c of mine("debtor")) {
      if (c.owed_grains && v.player.silver_grains > c.owed_grains + 200) out.push(A("repay", { tablet: c.tablet, amount: c.owed_grains, receipt: true }, `repay:${c.tablet}`));
    }
    for (const p of present) {
      out.push(A("set_work", { person: p, level: "light" }, "set_work"));
      out.push(A("release", { person: p }, "release"));
    }
    // tablets and literacy
    for (const t of tablets) {
      if (t.physical.where !== "carried" && t.physical.where !== "house") continue;
      out.push(A("read", { tablet: t.id }, `read:${t.id}`));
      for (const p of present) out.push(A("ask_reading", { tablet: t.id, person: p }, `ask_reading:${t.id}`));
      for (const p of present) out.push(A("tutor", { person: p, tablet: t.id }, "tutor", 2));
      if (t.physical.envelope.present && t.physical.envelope.intact) out.push(A("open_envelope", { tablet: t.id }, "open_envelope"));
    }
    out.push(A("study", {}, `study:${day}`, 1));
    const receipt = tablets.find((t) => t.kind_known === "receipt" && t.state_word === "held");
    if (receipt) out.push(A("break_tablet", { tablet: receipt.id }, "break_tablet"));
    const spare = tablets.filter((t) => t.state_word === "held" && t.physical.where === "carried");
    if (spare.length > 2 && place === this.home) out.push(A("hide_tablet", { tablet: spare[spare.length - 1].id }, "hide_tablet"));
    const hidden = tablets.find((t) => t.state_word === "hidden");
    if (hidden) out.push(A("retrieve_tablet", { tablet: hidden.id }, "retrieve_tablet"));
    if (present.length >= 2 && tablets[0]) out.push(A("request_certificate", { tablet_ref: tablets[0].id, witnesses: present.slice(0, 2) }, "request_certificate"));
    for (const p of present) out.push(A("commission_forgery", { person: p, template: "tablet.receipt", slots: {} }, "commission_forgery"));
    // commissions
    for (const j of v.jobs) {
      if (j.status === "offered" && this.variant === "reckless") out.push(A("decline_job", { job: j.id }, `decline:${j.id}`));
      if (j.status === "offered") {
        if ((this.done.get("accept_job") ?? 0) >= 6 && !this.done.has("decline_job")) out.push(A("decline_job", { job: j.id }, "decline_job"));
        out.push(A("accept_job", { job: j.id }, "accept_job", 99));
      }
      if (j.status === "closed") continue;
      for (const m of METHODS) {
        out.push(A("investigate", { job: j.id, method: m }, `inv:${j.id}:${m}`));
        for (const p of present) out.push(A("investigate", { job: j.id, method: m, person: p }, `inv:${j.id}:${m}`));
      }
      const contradicted = j.dossier.some((d) => /not|false|forged|void|paid|already/i.test(d.text));
      if (!contradicted) {
        out.push(A("demand", { job: j.id }, `demand:${j.id}`));
        for (const target of ["goods", "person", "field"] as const) out.push(A("seize", { job: j.id, target }, `seize:${j.id}`));
        for (const kind of ["enter", "hold", "field"]) out.push(A("request_order", { job: j.id, kind }, `order:${j.id}`));
      }
      if (verbs.includes("search") && this.done.has(`order:${j.id}`)) out.push(A("search", { place, for: j.id }, `search:${j.id}`));
      out.push(A("denounce", { job: j.id }, `denounce:${j.id}`));
      if (day - (j.deadline_day - 6) >= 0 || j.dossier.length >= 3) {
        out.push(A("return_job", { job: j.id, report: contradicted ? "void" : "recovered" }, `return:${j.id}`));
        out.push(A("return_job", { job: j.id, report: "failed" }, `return:${j.id}`));
      }
    }
    // rites: each kind at least once (where offered)
    for (const r of this.idx.set.remedies) {
      if (!r.places?.includes(place) && !(this.idx.places.get(place)?.terms?.remedies ?? []).includes(r.id)) continue;
      if (r.kind === "kispum") continue;
      out.push(A("rite", { remedy: r.id }, `rite:${r.kind}`, r.kind === "personal_offering" ? 3 : 1));
    }
    // talk to everyone here (greet once; work and news every few days)
    for (const p of present) {
      for (const t of TOPICS) out.push(A("talk", { person: p, topic: t }, `talk:${p}:${t}:${t === "greet" || t === "show_seal" || t === "show_pass" ? 0 : Math.floor(day / 6)}`));
      out.push(A("approach", { person: p }, "approach"));
      out.push(A("talk", { person: p, topic: "ask_about", subject: v.codex.unlocked[0] ?? "codex.calendar_simplified" }, "ask_about"));
    }
    // other services
    if (verbs.includes("work")) out.push(A("work", { watches: 1 }, `work:${Math.floor(day / 8)}`));
    if (verbs.includes("rent")) out.push(A("rent", { what: "storage", months: 1 }, "rent"));
    if (verbs.includes("hire")) {
      for (const s of v.here.services) out.push(A("hire", { kind: s.kind, days: 1 }, `hire:${s.kind}`));
    }
    // the hire's own id (not a guessed "hire_1": other hires may come first)
    const hired = v.player.carry.carriers.find((c) => c.hire)?.hire;
    if (hired) out.push(A("dismiss", { hire: hired }, "dismiss"));
    const cloak = v.player.inventory.find((l) => /cloak|shawl|tunic/.test(l.good) && l.where === "carried");
    if (cloak && !v.player.worn.cloak) out.push(A("wear", { good: cloak.good }, "wear"));
    if (v.player.inventory.some((l) => l.good === "item.amulet_lamma" && l.where === "carried")) out.push(A("wear", { good: "item.amulet_lamma" }, "wear_amulet"));
    for (const x of out) if (x) yield x;
  }
}
