// §5.5 sleep and night, §5.3 seasons, §7 needs (body, clothing, house, donkey, illness), §8.5 spoilage,
// §17.4 sleep, rest, eat, drink, wear, remove, seek_healer, repair_house, store, take; festivals (§3.5, §12.2).
import { describe, expect, it } from "vitest";
import { idx, start, at, act, rejectCode, types, lessons, view, expectLedgerBalanced } from "./harness.ts";
import { beginCondition } from "../../../../src/back-to-ur/engine/systems/needs.ts";
import type { Ctx } from "../../../../src/back-to-ur/engine/context.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";

const give = (s: GameState, good: string, qty: number, where: "carried" | "house" = "carried", day = 0) => {
  const lot = `lot_${100 + s.inventory.length}`;
  s.inventory.push({ lot, good, qty, where, acquired_day: day });
  if (good === "good.barley") {
    s.ledger.barley.player += qty;
    s.ledger.barley.world -= qty;
  }
  return lot;
};

describe("needs decay at each watch (§7.1)", () => {
  it("a day watch costs satiety 4, thirst 6, fatigue 8", () => {
    const r = act(at(start(), { day: 0, watch: "dawn" }), "wait", { watches: 1 });
    expect(r.state.player.needs).toEqual({ satiety: 76, thirst: 74, fatigue: 92 });
  });

  it("a hot month costs thirst 8; the night costs 2, 2 and 12 if awake", () => {
    const hot = idx.set.months.findIndex((m) => m.weather.hot);
    expect(hot).toBeGreaterThanOrEqual(0);
    const r = act(at(start(), { day: hot * 4, watch: "morning" }), "wait", { watches: 1 });
    expect(r.state.player.needs.thirst).toBe(72);
    const n = act(at(start(), { day: 0, watch: "night" }), "wait", { watches: 1 });
    expect(n.state.player.needs).toEqual({ satiety: 78, thirst: 78, fatigue: 88 });
  });

  it("a need below 25 is low: need_low and the first_need_low lesson", () => {
    const s = at(start(), { day: 0, watch: "dawn" });
    s.player.needs.satiety = 27;
    const r = act(s, "wait", { watches: 1 });
    expect(types(r.events)).toContain("need_low");
    expect(lessons(r.events)).toContain("lesson.first_need_low");
  });

  it("at 0 the player faints: the watch ends and satiety and thirst are set to 10", () => {
    const s = at(start(), { day: 0, watch: "dawn" });
    s.player.needs.thirst = 5;
    const r = act(s, "wait", { watches: 1 });
    expect(types(r.events)).toContain("fainted");
    expect(r.state.t).toBe(12);
    expect(r.state.player.needs.thirst).toBeGreaterThan(0);
  });

  it("six consecutive watches with a need at 0 cause weakness for 2 days", () => {
    const s = at(start(), { day: 0, watch: "dawn" });
    s.player.zero_need_watches = 5;
    s.player.needs.satiety = 1;
    const r = act(s, "wait", { watches: 1 });
    expect(r.state.player.conditions).toMatchObject([{ kind: "weakness", days_left: 2 }]);
  });

  it("the view gives need levels 0-3", () => {
    const s = start();
    s.player.needs = { satiety: 60, thirst: 34, fatigue: 14 };
    expect(view(s).player.needs).toMatchObject({ food: 0, drink: 2, rest: 3 });
  });
});

describe("eat and drink (§7.1)", () => {
  it("eat consumes lots of a food and restores satiety per lot", () => {
    const s = at(start(), { day: 0, watch: "morning" });
    s.player.needs.satiety = 40;
    give(s, "item.bread", 3);
    const r = act(s, "eat", { good: "item.bread", lots: 2 });
    expect(r.state.player.needs.satiety).toBe(90);
    expect(r.state.inventory.find((l) => l.good === "item.bread")!.qty).toBe(1);
    expect(r.state.t).toBe(s.t + 1);
    expect(rejectCode(s, "eat", { good: "item.bread", lots: 4 })).toBe("not_enough_goods");
    give(s, "item.cloak", 1);
    expect(rejectCode(s, "eat", { good: "item.cloak", lots: 1 })).toBe("bad_params");
  });

  it("water at a well is free and gives 40; a drink gives its thirst", () => {
    const s = at(start(), { place: "place.well", day: 0, watch: "morning" });
    s.player.needs.thirst = 30;
    expect(act(s, "drink", { source: "water" }).state.player.needs.thirst).toBe(70);
    expect(rejectCode(at(start(), { place: "place.toll_station" }), "drink", { source: "water" })).toBe("not_here");
    give(s, "good.beer", 2);
    expect(act(s, "drink", { source: "good.beer" }).state.player.needs.thirst).toBe(60);
  });
});

describe("sleep and rest (§5.5)", () => {
  it("sleep is allowed from evening, or when fatigue < 25; it goes to the next dawn", () => {
    expect(rejectCode(at(start(), { place: "place.family_house", day: 0, watch: "morning" }), "sleep", {})).toBe("refused");
    const s = at(start(), { place: "place.family_house", day: 0, watch: "evening" });
    s.player.needs.fatigue = 30;
    const r = act(s, "sleep", {});
    expect(r.state.t).toBe(36);
    expect(r.state.player.needs.fatigue).toBe(100);
    expect(lessons(r.events)).toContain("lesson.first_night_home");
    const tired = at(start(), { place: null, district: "district.karum", day: 0, watch: "morning" });
    tired.player.needs.fatigue = 20;
    const t = act(tired, "sleep", {});
    expect(t.state.t).toBe(36);
    expect(t.state.player.needs.fatigue).toBe(70);
  });

  it("a lodging charges for the night and restores 100; a rented room restores 100", () => {
    const s = at(start(), { place: "place.cook_shop", day: 0, watch: "evening" });
    const r = act(s, "sleep", {});
    expect(r.state.player.needs.fatigue).toBe(100);
    expect(r.state.player.silver_grains).toBe(5760 - 2);
    const room = at(start(), { place: "place.storehouse", day: 0, watch: "evening" });
    room.player.rentals.push({ place: "place.storehouse", what: "room", until_day: 4 });
    expect(act(room, "sleep", {}).state.player.needs.fatigue).toBe(100);
    expectLedgerBalanced(r.state);
  });

  it("no sleeping in a collapsed house", () => {
    const s = at(start(), { place: "place.family_house", day: 0, watch: "evening" });
    s.player.house = { roof: 0, collapsed: true, leaking_today: false };
    expect(rejectCode(s, "sleep", {})).toBe("no_house");
  });

  it("rest restores 15 fatigue a watch", () => {
    const s = at(start(), { day: 0, watch: "dawn" });
    s.player.needs.fatigue = 40;
    const r = act(s, "rest", { watches: 2 });
    expect(r.state.player.needs.fatigue).toBe(70);
    expect(r.state.t).toBe(12);
  });
});

describe("clothing (§7.2)", () => {
  it("wear and remove move a garment between the inventory and its slot, keeping its wear", () => {
    const s = at(start(), { day: 0, watch: "morning" });
    give(s, "item.cloak", 1);
    let r = act(s, "wear", { good: "item.cloak" });
    expect(r.state.player.worn.cloak).toMatchObject({ good: "item.cloak", wear: 100, quality: 1, warmth: 2 });
    expect(r.state.inventory.some((l) => l.good === "item.cloak")).toBe(false);
    r.state.player.worn.cloak!.wear = 40;
    r = act(r.state, "remove", { slot: "cloak" });
    expect(r.state.player.worn.cloak).toBe(null);
    expect(r.state.inventory.find((l) => l.good === "item.cloak")).toMatchObject({ qty: 1, wear: 40 });
    r = act(r.state, "wear", { good: "item.cloak" });
    expect(r.state.player.worn.cloak).toMatchObject({ wear: 40, quality: 0 });
    expect(rejectCode(r.state, "wear", { good: "item.fine_robe" })).toBe("not_enough_goods");
    give(r.state, "item.bread", 1);
    expect(rejectCode(r.state, "wear", { good: "item.bread" })).toBe("bad_params");
  });

  it("an amulet is worn in the amulet slot", () => {
    const s = start();
    give(s, "item.amulet_lamma", 1);
    expect(act(s, "wear", { good: "item.amulet_lamma" }).state.player.worn.amulet).toBe("item.amulet_lamma");
  });

  it("wear −1 a day, −2 more on rain days; quality drops at 50 and 20; rags at 0", () => {
    const s = at(start(), { day: 0, watch: "night" });
    s.player.worn.garment = { good: "item.tunic", wear: 51, quality: 2, warmth: 1 };
    let r = act(s, "wait", { watches: 1 });
    expect(r.state.player.worn.garment).toMatchObject({ wear: 50, quality: 1 });
    r.state.player.worn.garment!.wear = 1;
    r = act(r.state, "wait", { watches: 5 });
    r = act(r.state, "wait", { watches: 1 });
    expect(r.state.player.worn.garment).toMatchObject({ wear: 0, quality: 0, warmth: 0 });
  });

  it("a cold month without warmth fires first_cold_without_cloak", () => {
    const cold = idx.set.months.findIndex((m) => m.weather.cold);
    expect(cold).toBeGreaterThan(0);
    const s = at(start(), { day: cold * 4 - 1, watch: "night" });
    s.player.worn.garment = null;
    expect(lessons(act(s, "wait", { watches: 1 }).events)).toContain("lesson.first_cold_without_cloak");
  });
});

describe("the house (§7.3)", () => {
  it("the roof loses 1 a day, 5 on rain days; below 30 in rain the house leaks", () => {
    const s = at(start(), { day: 0, watch: "night" });
    s.player.house.roof = 50;
    let r = act(s, "wait", { watches: 1 });
    expect(r.state.player.house.roof).toBe(49);
    // find a seed whose day-1 weather is rain
    let seed = 0;
    for (; seed < 200; seed++) {
      const g = at(start(seed), { day: 1, watch: "night" });
      g.player.house.roof = 29;
      const x = act(g, "wait", { watches: 1 });
      if (x.state.weather.rain) {
        r = x;
        break;
      }
    }
    expect(r.state.player.house.roof).toBe(24);
    expect(r.state.player.house.leaking_today).toBe(true);
    expect(types(r.events)).toContain("roof_leak");
    expect(lessons(r.events)).toContain("lesson.first_roof_leak");
  });

  it("at roof 0 the house collapses", () => {
    const s = at(start(), { day: 0, watch: "night" });
    s.player.house.roof = 1;
    const r = act(s, "wait", { watches: 1 });
    expect(r.state.player.house.collapsed).toBe(true);
    expect(types(r.events)).toContain("house_collapsed");
    expect(Object.values(r.state.deeds).map((d) => d.kind)).toContain("house_collapsed");
  });

  it("repair_house by self uses straw and clay worth about 30 grains and 2 watches: roof +50", () => {
    const s = at(start(), { place: "place.family_house", day: 0, watch: "dawn" });
    expect(rejectCode(s, "repair_house", { method: "self" })).toBe("not_enough_goods");
    give(s, "item.straw", 8);
    const r = act(s, "repair_house", { method: "self" });
    expect(r.state.player.house.roof).toBe(80);
    expect(r.state.inventory.find((l) => l.good === "item.straw")!.qty).toBe(2);
    expect(r.state.t).toBe(12);
    expect(rejectCode(at(start(), { place: "place.toll_station" }), "repair_house", { method: "self" })).toBe("not_here");
  });

  it("repair_house by hire needs a hired plasterer, materials and 1 watch", () => {
    let s = at(start(), { place: "place.quay_market", day: 0, watch: "dawn" });
    give(s, "item.straw", 6, "house");
    expect(rejectCode(at(structuredClone(s), { place: "place.family_house" }), "repair_house", { method: "hire" })).toBe("not_here");
    s = act(s, "hire", { kind: "plasterer", days: 1 }).state;
    s = at(s, { place: "place.family_house" });
    const r = act(s, "repair_house", { method: "hire" });
    expect(r.state.player.house.roof).toBe(80);
    expect(r.state.t).toBe(s.t + 6);
  });

  it("a collapsed house is rebuilt for 3 shekels and 4 watches", () => {
    const s = at(start(), { place: "place.family_house", day: 0, watch: "dawn" });
    s.player.house = { roof: 0, collapsed: true, leaking_today: false };
    const r = act(s, "repair_house", { method: "self" });
    expect(r.state.player.house.collapsed).toBe(false);
    expect(r.state.player.house.roof).toBe(50);
    expect(r.state.player.silver_grains).toBe(5760 - 540);
    expect(r.state.t).toBe(24);
  });

  it("store and take move lots and tablets between the player and the house", () => {
    const s = at(start(), { place: "place.family_house", day: 0, watch: "dawn" });
    let r = act(s, "store", { lot: "lot_1", qty: 4 });
    expect(r.state.inventory.filter((l) => l.good === "good.tin").map((l) => [l.where, l.qty]).sort()).toEqual([["carried", 6], ["house", 4]]);
    r = act(r.state, "store", { tablet: "tab_1" });
    expect(r.state.tablets.tab_1).toMatchObject({ location: "stored", kept_at: "house" });
    r = act(r.state, "take", { tablet: "tab_1" });
    expect(r.state.tablets.tab_1).toMatchObject({ location: "held", holder: "player" });
    r = act(r.state, "take", { lot: "lot_2", qty: 20 });
    expect(r.state.inventory.filter((l) => l.good === "good.barley" && l.where === "carried")[0].qty).toBe(20);
    expect(rejectCode(at(start(), { place: "place.toll_station" }), "store", { lot: "lot_1" })).toBe("not_here");
    const c = at(start(), { place: "place.family_house" });
    c.player.house.collapsed = true;
    expect(rejectCode(c, "store", { lot: "lot_1" })).toBe("no_house");
    expectLedgerBalanced(r.state);
  });
});

describe("spoilage (§8.5)", () => {
  it("after shelf_days a lot loses floor(qty × decay_bp / 10000) a day, at least 1", () => {
    const s = at(start(), { day: 2, watch: "night" });
    give(s, "item.bread", 3, "carried", 0); // shelf 2 days, 5000 bp
    const r = act(s, "wait", { watches: 1 }); // dawn of day 3: age 3 > 2
    expect(r.state.inventory.find((l) => l.good === "item.bread")!.qty).toBe(2);
    expect(types(r.events)).toContain("spoiled");
  });

  it("barley spoils into world:spoilage through the ledger", () => {
    const s = at(start(), { day: 41, watch: "night" });
    s.player.house.roof = 100;
    const r = act(s, "wait", { watches: 1 });
    expect(r.state.inventory.find((l) => l.lot === "lot_2")!.qty).toBe(59);
    expect(r.state.ledger.barley["world:spoilage"]).toBe(1);
    expectLedgerBalanced(r.state);
  });
});

describe("the donkey (§7.4)", () => {
  it("is fed 10 sila at dawn from carried barley, else stored; unfed days count", () => {
    const s = at(start(), { day: 0, watch: "night" });
    s.player.donkey = { owned: true, unfed_days: 0, lame_days: 0 };
    give(s, "good.barley", 10);
    let r = act(s, "wait", { watches: 1 });
    expect(r.state.inventory.filter((l) => l.good === "good.barley").map((l) => [l.where, l.qty])).toEqual([["house", 60]]);
    expect(r.state.player.donkey!.unfed_days).toBe(0);
    r = act(r.state, "wait", { watches: 5 });
    r = act(r.state, "wait", { watches: 1 });
    expect(r.state.inventory.filter((l) => l.good === "good.barley").map((l) => l.qty)).toEqual([50]);
    expectLedgerBalanced(r.state);
  });

  it("dies after 6 days unfed", () => {
    const s = at(start(), { day: 0, watch: "night" });
    s.inventory = s.inventory.filter((l) => l.good !== "good.barley");
    s.ledger.barley = { player: 0, world: 0 };
    s.player.donkey = { owned: true, unfed_days: 5, lame_days: 0 };
    const r = act(s, "wait", { watches: 1 });
    expect(r.state.player.donkey).toBe(null);
    expect(types(r.events)).toContain("donkey");
  });
});

describe("illness and injury (§7.5)", () => {
  it("beginCondition draws a fever of 3–6 days on illness/<d> and fires first_illness", () => {
    const s = start();
    const ctx: Ctx = { idx, state: s, events: [] };
    beginCondition(ctx, "fever");
    const c = s.player.conditions[0];
    expect(c.kind).toBe("fever");
    expect(c.days_left).toBeGreaterThanOrEqual(3);
    expect(c.days_left).toBeLessThanOrEqual(6);
    expect(s.lessons.fired).toContain("first_illness");
  });

  it("conditions count down at dawn and end with recovered; fever caps fatigue at 60", () => {
    const s = at(start(), { day: 0, watch: "night" });
    s.player.conditions = [{ kind: "fever", days_left: 1, since: 0 }];
    s.player.needs.fatigue = 100;
    const r = act(s, "wait", { watches: 1 });
    expect(r.state.player.conditions).toEqual([]);
    expect(types(r.events)).toContain("recovered");
    const f = at(start(), { day: 0, watch: "dawn" });
    f.player.conditions = [{ kind: "fever", days_left: 3, since: 0 }];
    expect(act(f, "wait", { watches: 1 }).state.player.needs.fatigue).toBe(60);
  });

  it("a grievous condition allows only rest, wait, sleep, talk, rite, seek_healer", () => {
    const s = at(start(), { place: "place.toll_station", day: 0, watch: "dawn" });
    s.player.conditions = [{ kind: "grievous", days_left: 9, since: 0 }];
    expect(rejectCode(s, "leave", {})).toBe("refused");
    expect(act(s, "rest", { watches: 1 }).state.t).toBe(6);
  });

  it("an asu cuts remaining days by 40% (floor) for the place's fee", () => {
    const s = at(start(), { place: "place.asu_house", day: 0, watch: "dawn" });
    s.player.conditions = [{ kind: "grievous", days_left: 9, since: 0 }];
    const r = act(s, "seek_healer", { place: "place.asu_house" });
    expect(r.state.player.conditions[0]).toMatchObject({ days_left: 6, treated: true });
    expect(r.state.player.silver_grains).toBe(5760 - 30);
    expect(r.state.t).toBe(6);
    expect(rejectCode(at(start(), { place: "place.toll_station" }), "seek_healer", { place: "place.toll_station" })).toBe("not_here");
    expectLedgerBalanced(r.state);
  });

  it("an āšipu purifies: records purified_at; days are not cut in the absence of a modifier", () => {
    const s = at(start(), { place: "place.nanna_temple", day: 1, watch: "morning" });
    s.player.conditions = [{ kind: "fever", days_left: 4, since: 0 }];
    s.hidden.heaven = "silent"; // the heavens system (stage 2b part 3) now registers the Enki modifier
    const r = act(s, "seek_healer", { place: "place.nanna_temple" });
    expect(r.state.fortune.purified_at).toEqual([1]);
    expect(r.state.player.conditions[0].days_left).toBe(4);
    s.hidden.heaven = "sickness_enki"; // under Enki an āšipu cuts the days by half (§14.3)
    expect(act(s, "seek_healer", { place: "place.nanna_temple" }).state.player.conditions[0].days_left).toBe(2);
  });

  it("an untreated grievous condition can kill from its fifth day (2000 bp a day)", () => {
    let died = 0;
    for (let seed = 0; seed < 60; seed++) {
      const s = at(start(seed), { day: 5, watch: "night" });
      s.player.conditions = [{ kind: "grievous", days_left: 6, since: 1 }];
      const r = act(s, "wait", { watches: 1 });
      if (r.state.phase === "ended") {
        died++;
        expect(types(r.events)).toContain("death");
        expect(r.state.player.alive).toBe(false);
      }
    }
    expect(died).toBeGreaterThan(3);
    expect(died).toBeLessThan(25);
  });
});

describe("festivals (§3.5, §12.2)", () => {
  it("a festival day is announced at dawn; attending at its place in a day watch counts once", () => {
    let s = at(start(), { day: 1, watch: "night" });
    let r = act(s, "wait", { watches: 1 });
    expect(r.events.find((e) => e.type === "festival")?.data).toEqual({ rite: "rite.closing" });
    s = at(r.state, { place: null, district: "district.old_quarter" });
    r = act(s, "enter", { place: "place.nanna_temple" });
    expect(lessons(r.events)).toContain("lesson.first_festival");
    expect(Object.values(r.state.deeds).filter((d) => d.kind === "festival").length).toBe(1);
    // the priest (a temple leader) is there: temple +2 applies at once
    expect(r.state.player.standing.temple).toBe(2);
    r = act(r.state, "wait", { watches: 1 });
    expect(Object.values(r.state.deeds).filter((d) => d.kind === "festival").length).toBe(1);
  });
});
