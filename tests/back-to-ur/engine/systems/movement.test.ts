// §5.4 schedules and opening hours, §5.3 weather effects on movement, §6 movement and carrying,
// §17.4 travel, enter, leave, approach, hire, dismiss, rent, work.
import { describe, expect, it } from "vitest";
import { idx, start, at, act, rejectCode, types, lessons, view, expectLedgerBalanced } from "./harness.ts";
import { placeEnterable, whereIs } from "../../../../src/back-to-ur/engine/schedule.ts";
import { capacityMilli, loadMilli } from "../../../../src/back-to-ur/engine/systems/movement.ts";
import type { Ctx } from "../../../../src/back-to-ur/engine/context.ts";

const ctx = (s: ReturnType<typeof start>): Ctx => ({ idx, state: s, events: [] });

describe("opening hours and festivals (§5.4, §3.5)", () => {
  it("a place is enterable only in its open watches; at night only night places and the player's house", () => {
    const s = start();
    expect(placeEnterable(idx, s, "place.quay_market", 0, "dawn")).toBe(true);
    expect(placeEnterable(idx, s, "place.quay_market", 0, "evening")).toBe(false);
    expect(placeEnterable(idx, s, "place.well", 0, "night")).toBe(true);
    expect(placeEnterable(idx, s, "place.family_house", 0, "night")).toBe(true);
    expect(placeEnterable(idx, s, "place.cook_shop", 0, "night")).toBe(false);
  });

  it("a festival closes places closed_on_festivals and the kinds its rite closes", () => {
    const s = start();
    // day 2 = VIII, playable day 3: rite.closing closes markets; the cook-shop closes on festivals
    expect(placeEnterable(idx, s, "place.quay_market", 2, "morning")).toBe(false);
    expect(placeEnterable(idx, s, "place.cook_shop", 2, "morning")).toBe(false);
    expect(placeEnterable(idx, s, "place.cook_shop", 1, "morning")).toBe(true);
    expect(placeEnterable(idx, s, "place.nanna_temple", 2, "morning")).toBe(true);
  });

  it("flood months close fields of the fields district on rain days (§5.3)", () => {
    const s = start();
    const d = 20; // I/1 Si 11: flood month in the fixture
    s.weather = { day: d, rain: true, kind: "rain" };
    expect(placeEnterable(idx, s, "place.barley_field", d, "morning")).toBe(false);
    s.weather = { day: d, rain: false, kind: "clear" };
    expect(placeEnterable(idx, s, "place.barley_field", d, "morning")).toBe(true);
  });

  it("a person scheduled at a closed place waits at its door unless it is their place or home", () => {
    const s = start();
    // Beltani is at the cook-shop from morning: on the festival day it is closed and she is inside (who lists her)
    expect(whereIs(idx, s, "person.beltani", 2, "morning")).toMatchObject({ place: "place.cook_shop", inside_closed: true });
    // Sin-remeni's home is the market; the market is closed at evening, he is "home" (inside)
    expect(whereIs(idx, s, "person.sin_remeni", 0, "evening").inside_closed).toBe(true);
  });

  it("the view's places_open follows the festival closures", () => {
    const s = at(start(), { place: null, district: "district.karum", day: 2, watch: "morning" });
    expect(view(s).district.places_open).not.toContain("place.quay_market");
  });
});

describe("travel (§6, §5.3)", () => {
  it("walks to an adjacent district for the exit's moments; fatigue −4 extra; arrives in the street", () => {
    const s = at(start(), { place: "place.toll_station", day: 0, watch: "dawn" });
    const r = act(s, "travel", { district: "district.old_quarter" });
    expect(r.state.t).toBe(6);
    expect(r.state.player.district).toBe("district.old_quarter");
    expect(r.state.player.place).toBe(null);
    expect(r.state.player.visited_districts).toContain("district.old_quarter");
    expect(types(r.events)).toContain("arrived");
    // −8 for the dawn watch that ended plus −4 for the exit
    expect(r.state.player.needs.fatigue).toBe(100 - 8 - 4);
  });

  it("a way that crosses the night says so: the new lived day is never a silent jump of the date", () => {
    const s = at(start(), { place: null, day: 0, watch: "night" });
    s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
    const r = act(s, "travel", { district: "district.old_quarter" });
    const arrived = r.events.find((e) => e.type === "arrived")!;
    expect(arrived.text).toMatch(/^You walk through the night and reach .+ at dawn of the 8th — the days between pass quietly\.$/);
  });

  it("rain adds 2 moments to a walking exit", () => {
    const s = at(start(), { place: null, day: 0, watch: "dawn" });
    s.weather = { day: 0, rain: true, kind: "rain" };
    expect(act(s, "travel", { district: "district.old_quarter" }).state.t).toBe(8);
  });

  it("rejects a district without an exit (unknown_target) and a boat exit without a boat (not_here)", () => {
    const s = at(start(), { place: null, day: 0, watch: "dawn" });
    expect(rejectCode(s, "travel", { district: "district.fields" })).toBe("unknown_target");
    expect(rejectCode(s, "travel", { district: "district.canal" })).toBe("not_here");
  });

  it("a boat passage hired at the quay carries the player along a boat exit, once", () => {
    let s = at(start(), { place: "place.quay_market", day: 0, watch: "dawn" });
    s = act(s, "hire", { kind: "boat_passage", days: 1 }).state;
    expect(s.player.silver_grains).toBe(5760 - 30);
    s = act(s, "travel", { district: "district.canal", mode: "boat" }).state;
    expect(s.player.district).toBe("district.canal");
    expect(s.player.hires.filter((h) => h.kind === "boat_passage")).toEqual([]);
    expect(rejectCode(s, "travel", { district: "district.karum", mode: "boat" })).toBe("not_here");
    expectLedgerBalanced(s);
  });

  it("rejects travel when the load exceeds capacity (overloaded)", () => {
    const s = at(start(), { place: null, day: 0, watch: "dawn" });
    s.inventory.push({ lot: "lot_99", good: "item.straw", qty: 20, where: "carried", acquired_day: 0 }); // 10 bulk
    // the first time, the refusal is a refused attempt that fires first_overloaded (§16); nothing else changes
    const first = act(s, "travel", { district: "district.old_quarter" }).state;
    expect(first.lessons.fired).toContain("first_overloaded");
    expect([first.t, first.player.district]).toEqual([s.t, s.player.district]);
    expect(rejectCode(first, "travel", { district: "district.old_quarter" })).toBe("overloaded");
  });
});

describe("capacity in bulk (§6)", () => {
  it("player 5; porter 6; owned donkey 15 (halved after a day unfed, none after three or lame); boat 400 only by boat", () => {
    const s = start();
    expect(capacityMilli(ctx(s), "walk")).toBe(5000);
    s.player.hires.push({ id: "hire_1", kind: "porter", service: null, days_left: 1, capacity_milli: 6000 });
    expect(capacityMilli(ctx(s), "walk")).toBe(11000);
    s.player.donkey = { owned: true, unfed_days: 0, lame_days: 0 };
    expect(capacityMilli(ctx(s), "walk")).toBe(26000);
    s.player.donkey.unfed_days = 1;
    expect(capacityMilli(ctx(s), "walk")).toBe(18500);
    s.player.donkey.unfed_days = 3;
    expect(capacityMilli(ctx(s), "walk")).toBe(11000);
    s.player.donkey = { owned: true, unfed_days: 0, lame_days: 2 };
    expect(capacityMilli(ctx(s), "walk")).toBe(11000);
    s.player.hires.push({ id: "hire_2", kind: "boat", service: null, days_left: 1, capacity_milli: 400000 });
    expect(capacityMilli(ctx(s), "walk")).toBe(11000);
    expect(capacityMilli(ctx(s), "boat")).toBe(411000);
  });

  it("load: lots by bulk_milli, silver 0.1 bulk a mina (ceil), tablets 100 each", () => {
    const s = start();
    // tin 10 mina × 100 + silver 5760 grains → ceil(5760×100/10800) = 54 + one tablet 100
    expect(loadMilli(ctx(s))).toBe(1000 + 54 + 100);
    expect(view(s).player.carry.load_milli).toBe(1154);
  });

  it("first_overloaded fires when the load goes above the player's own capacity", () => {
    let s = at(start(), { place: "place.quay_market", day: 0, watch: "dawn" });
    s = act(s, "hire", { kind: "porter", days: 1 }).state;
    const r = act(s, "buy", { good: "item.straw", qty: 9, haggle: 0, weights: "theirs" });
    expect(lessons(r.events)).toContain("lesson.first_overloaded");
  });
});

describe("enter, leave, approach (§6, §17.4)", () => {
  it("enter costs 1 moment, fires first_enter:<place> and records the visit", () => {
    const s = at(start(), { place: null, district: "district.karum", day: 0, watch: "dawn" });
    const r = act(s, "enter", { place: "place.quay_market" });
    expect(r.state.player.place).toBe("place.quay_market");
    expect(r.state.t).toBe(1);
    expect(types(r.events)).toContain("entered");
    expect(lessons(r.events)).toContain("lesson.enter_market");
    expect(r.state.player.visited_places).toContain("place.quay_market");
  });

  it("rejects a place in another district (not_here) or closed now (closed)", () => {
    const s = at(start(), { place: null, district: "district.karum", day: 0, watch: "evening" });
    expect(rejectCode(s, "enter", { place: "place.cook_shop" })).toBe("not_here");
    expect(rejectCode(s, "enter", { place: "place.quay_market" })).toBe("closed");
  });

  it("entering a temple below its dress costs temple standing 1, at most once a day (§7.2)", () => {
    let s = at(start(), { place: null, district: "district.old_quarter", day: 0, watch: "morning" });
    s.player.worn.garment = { good: "item.tunic", wear: 10, quality: 0, warmth: 0 };
    s = act(s, "enter", { place: "place.nanna_temple" }).state;
    expect(s.player.standing.temple).toBe(-1);
    s = act(s, "leave", {}).state;
    s = act(s, "enter", { place: "place.nanna_temple" }).state;
    expect(s.player.standing.temple).toBe(-1);
  });

  it("leave returns to the street at no cost; rejected in the street", () => {
    const s = at(start(), { place: "place.toll_station", day: 0, watch: "dawn" });
    const r = act(s, "leave", {});
    expect(r.state.player.place).toBe(null);
    expect(r.state.t).toBe(s.t);
    expect(rejectCode(r.state, "leave", {})).toBe("not_here");
  });

  it("approach sets with_person for someone present, at no cost", () => {
    const s = at(start(), { place: "place.toll_station", day: 0, watch: "dawn" });
    const r = act(s, "approach", { person: "person.ipiq_marduk" });
    expect(r.state.player.with_person).toBe("person.ipiq_marduk");
    expect(r.state.t).toBe(s.t);
    expect(rejectCode(s, "approach", { person: "person.ubar" })).toBe("not_here");
  });
});

describe("hire, dismiss, rent, work (§6, §17.4)", () => {
  it("hire pays up front and adds a carrier; the hire leaves when its days run out", () => {
    let s = at(start(), { place: "place.quay_market", day: 0, watch: "afternoon" });
    const r = act(s, "hire", { kind: "porter", days: 2 });
    expect(r.state.player.silver_grains).toBe(5760 - 12);
    expect(r.state.player.hires).toMatchObject([{ kind: "porter", days_left: 2, capacity_milli: 6000 }]);
    expect(r.state.t).toBe(s.t + 1);
    s = r.state;
    s = act(s, "wait", { watches: 3 }).state; // to dawn of day 1
    expect(s.player.hires[0].days_left).toBe(1);
    s = act(s, "wait", { watches: 5 }).state;
    s = act(s, "wait", { watches: 1 }).state; // dawn of day 2
    expect(s.player.hires).toEqual([]);
    expectLedgerBalanced(s);
  });

  it("a hired donkey is paid in barley (10 sila a day) from carried barley", () => {
    let s = at(start(), { place: "place.quay_market", day: 0, watch: "dawn" });
    expect(rejectCode(s, "hire", { kind: "donkey", days: 1 })).toBe("not_enough_goods");
    s.inventory.push({ lot: "lot_50", good: "good.barley", qty: 30, where: "carried", acquired_day: 0 });
    s.ledger.barley.player += 30;
    s.ledger.barley.world -= 30;
    const r = act(s, "hire", { kind: "donkey", days: 2 });
    expect(r.state.inventory.find((l) => l.lot === "lot_50")!.qty).toBe(10);
    expect(r.state.player.hires[0].capacity_milli).toBe(15000);
    expectLedgerBalanced(r.state);
  });

  it("hire is rejected where the service is not offered, or without the silver", () => {
    const s = at(start(), { place: "place.toll_station", day: 0, watch: "dawn" });
    expect(rejectCode(s, "hire", { kind: "porter", days: 1 })).toBe("not_here");
    const poor = at(start(), { place: "place.quay_market", day: 0, watch: "dawn" });
    poor.player.silver_grains = 5;
    poor.ledger.silver.player = 5;
    poor.ledger.silver.world = -5;
    expect(rejectCode(poor, "hire", { kind: "porter", days: 1 })).toBe("not_enough_silver");
  });

  it("dismiss sends a hire away without refund", () => {
    let s = at(start(), { place: "place.quay_market", day: 0, watch: "dawn" });
    s = act(s, "hire", { kind: "porter", days: 3 }).state;
    const id = s.player.hires[0].id;
    const r = act(s, "dismiss", { hire: id });
    expect(r.state.player.hires).toEqual([]);
    expect(r.state.player.silver_grains).toBe(5760 - 18);
    expect(rejectCode(r.state, "dismiss", { hire: id })).toBe("unknown_target");
  });

  it("rent storage pays the month fee per month; goods can then be stored there", () => {
    let s = at(start(), { place: "place.storehouse", day: 0, watch: "dawn" });
    const r = act(s, "rent", { what: "storage", months: 2 });
    expect(r.state.player.silver_grains).toBe(5760 - 40);
    expect(r.state.player.rentals).toEqual([{ place: "place.storehouse", what: "storage", until_day: 8 }]);
    s = act(r.state, "store", { lot: "lot_1", qty: 4 }).state;
    expect(s.inventory.find((l) => l.where === "place:place.storehouse")).toMatchObject({ good: "good.tin", qty: 4 });
    expect(rejectCode(at(start(), { place: "place.toll_station" }), "rent", { what: "storage", months: 1 })).toBe("not_here");
  });

  it("work earns 6 grains for four watches, pro rata, in day watches only; fatigue −10 a watch", () => {
    const s = at(start(), { place: "place.workshop", day: 0, watch: "dawn" });
    const r = act(s, "work", { watches: 2 });
    expect(r.state.player.silver_grains).toBe(5760 + 3);
    expect(r.state.player.needs.fatigue).toBe(80);
    expect(r.state.t).toBe(12);
    expect(rejectCode(at(start(), { place: "place.workshop", day: 0, watch: "night" }), "work", { watches: 2 })).toBe("closed");
    expect(rejectCode(at(start(), { place: "place.toll_station" }), "work", { watches: 2 })).toBe("not_here");
    expectLedgerBalanced(r.state);
  });
});
