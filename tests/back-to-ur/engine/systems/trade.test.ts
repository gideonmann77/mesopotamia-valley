// §8 trade: prices (worked example), drift, haggling, weights true and false, spoilage (in needs),
// price shocks, the market view, give; §17.4 buy, sell, check_weights, give.
import { describe, expect, it } from "vitest";
import { idx, start, at, act, rejectCode, types, lessons, view, expectLedgerBalanced } from "./harness.ts";
import { quote, refuseBp } from "../../../../src/back-to-ur/engine/systems/trade.ts";
import type { Ctx } from "../../../../src/back-to-ur/engine/context.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";

const ctx = (s: GameState): Ctx => ({ idx, state: s, events: [] });
const market = (day = 0, watch: "dawn" | "morning" = "morning") => at(start(), { place: "place.quay_market", day, watch });
const give = (s: GameState, good: string, qty: number) => {
  s.inventory.push({ lot: `lot_${200 + s.inventory.length}`, good, qty, where: "carried", acquired_day: 0 });
  if (good === "good.barley") {
    s.ledger.barley.player += qty;
    s.ledger.barley.world -= qty;
  }
};
/** A seed whose trade draws at action seq 0 give no NPC cheating (h = 0 is never refused). */
function calmSeed(): number {
  for (let seed = 0; seed < 500; seed++) {
    const s = market();
    s.seed = seed;
    if (act(s, "buy", { good: "good.tin", qty: 1, haggle: 0, weights: "theirs" }).state.market.trades.at(-1)!.short_grains === 0) return seed;
  }
  throw new Error("none");
}

describe("prices (§8.1): the worked example", () => {
  it("barley in month VIII, drift 1000: buying 300 sila at h=0 costs 125 grains; selling brings 112", () => {
    const c = ctx(market());
    expect(quote(c, "good.barley", "district.karum", "buy", 0, 300)).toBe(125);
    expect(quote(c, "good.barley", "district.karum", "sell", 0, 300)).toBe(112);
  });

  it("in month II the same gur costs 76 grains", () => {
    const c = ctx(market(6 * 4 + 1)); // II/2 Si 11
    expect(quote(c, "good.barley", "district.karum", "buy", 0, 300)).toBe(76);
  });

  it("haggle levels 1 and 2 shift the price 5% and 10% toward the player", () => {
    const c = ctx(market());
    // market 118.8: ask ×1.00 = 118.8 → 119; ×0.95 = 112.86 → 113
    expect(quote(c, "good.barley", "district.karum", "buy", 1, 300)).toBe(119);
    expect(quote(c, "good.barley", "district.karum", "buy", 2, 300)).toBe(113);
    expect(quote(c, "good.barley", "district.karum", "sell", 2, 300)).toBe(124);
  });

  it("merchants suspect ask +10%, shunned +25% (§12.1)", () => {
    const s = market();
    s.player.standing.merchants = -30;
    expect(quote(ctx(s), "good.barley", "district.karum", "buy", 0, 300)).toBe(138);
    s.player.standing.merchants = -60;
    expect(quote(ctx(s), "good.barley", "district.karum", "buy", 0, 300)).toBe(156);
  });

  it("the view quotes ask and bid for all three haggle levels per price_qty", () => {
    const v = view(market());
    const b = v.here.market.find((m) => m.good === "good.barley")!;
    expect(b).toEqual({ good: "good.barley", ask: [125, 119, 113], bid: [112, 118, 124], per_qty: 300, refused: false });
  });
});

describe("drift (§8.2)", () => {
  it("each dawn: drift += (1000 − drift) // 10 + (below(41) − 20), clamped 800–1250", () => {
    const s = at(start(), { day: 0, watch: "night" });
    s.market.drift = { "district.karum": { "good.tin": 1250, "good.barley": 700 } };
    const r = act(s, "wait", { watches: 1 });
    const k = r.state.market.drift["district.karum"];
    expect(k["good.tin"]).toBeGreaterThanOrEqual(1250 - 25 - 20);
    expect(k["good.tin"]).toBeLessThanOrEqual(1250 - 25 + 20);
    expect(k["good.barley"]).toBeGreaterThanOrEqual(800);
    expect(k["good.barley"]).toBeLessThanOrEqual(1250);
    // every good traded in each district has a drift
    expect(Object.keys(r.state.market.drift["district.old_quarter"]).sort()).toEqual(["good.beer", "item.bread"]);
  });

  it("buying q units raises drift by 100 × q // market_depth; selling lowers it", () => {
    const seed = calmSeed();
    let s = market();
    s.seed = seed;
    s = act(s, "buy", { good: "good.tin", qty: 1, haggle: 0, weights: "theirs" }).state;
    expect(s.market.drift["district.karum"]["good.tin"]).toBe(1010);
    s = act(s, "sell", { good: "good.tin", qty: 2, haggle: 0, weights: "theirs" }).state;
    expect(s.market.drift["district.karum"]["good.tin"]).toBe(990);
  });

  it("first_price_season_turn fires when barley's seasonal factor steps", () => {
    let s = at(start(), { day: 19, watch: "night" }); // XII/4 → I/1: 660 → 400
    s = act(s, "wait", { watches: 1 }).state;
    expect(s.lessons.fired).toContain("first_price_season_turn");
  });
});

describe("buy and sell (§8, §17.4)", () => {
  it("buy pays the ask, adds a carried lot, and fires first_purchase and first_silver_weighed", () => {
    const s = market();
    s.seed = calmSeed();
    const r = act(s, "buy", { good: "good.barley", qty: 10, haggle: 0, weights: "theirs" });
    expect(r.state.player.silver_grains).toBe(5760 - 5); // ceil(10 × 124.74 / 300)
    expect(r.state.inventory.filter((l) => l.good === "good.barley" && l.where === "carried").map((l) => l.qty)).toEqual([10]);
    expect(types(r.events)).toContain("bought");
    expect(lessons(r.events)).toEqual(expect.arrayContaining(["lesson.first_purchase", "lesson.first_silver_weighed"]));
    expect(r.state.t).toBe(s.t + 1);
    expectLedgerBalanced(r.state);
  });

  it("sell receives the bid and fires first_sale; the keeper pays from savings, the market the rest", () => {
    const s = market();
    s.seed = calmSeed();
    const r = act(s, "sell", { good: "good.tin", qty: 5, haggle: 0, weights: "theirs" });
    // tin: 720 × 1000/1000 × 0.95 × 5 = 3420
    expect(r.state.player.silver_grains).toBe(5760 + 3420);
    expect(r.state.people["person.sin_remeni"].savings_grains).toBe(0);
    expect(r.state.ledger.silver["world:market"]).toBe(-(3420 - 3000));
    expect(lessons(r.events)).toContain("lesson.first_sale");
    expectLedgerBalanced(r.state);
  });

  it("rejects: not traded here, wrong lot size, not enough silver or goods, overloaded", () => {
    const s = market();
    expect(rejectCode(s, "buy", { good: "good.beer", qty: 1, haggle: 0, weights: "theirs" })).toBe("not_here");
    expect(rejectCode(s, "sell", { good: "item.bread", qty: 1, haggle: 0, weights: "theirs" })).toBe("not_here");
    expect(rejectCode(s, "buy", { good: "good.barley", qty: 15, haggle: 0, weights: "theirs" })).toBe("bad_params");
    expect(rejectCode(s, "sell", { good: "good.tin", qty: 11, haggle: 0, weights: "theirs" })).toBe("not_enough_goods");
    expect(rejectCode(s, "buy", { good: "good.donkey", qty: 3, haggle: 0, weights: "theirs" })).toBe("not_enough_silver");
    s.lessons.fired.push("first_overloaded"); // once the lesson has fired the refusal is an ordinary rejection (§16)
    expect(rejectCode(s, "buy", { good: "good.barley", qty: 3000, haggle: 0, weights: "theirs" })).toBe("overloaded");
    expect(rejectCode(at(start(), { place: "place.toll_station" }), "buy", { good: "good.barley", qty: 10, haggle: 0, weights: "theirs" })).toBe("not_here");
  });

  it("own weights require owning a set", () => {
    const s = market();
    expect(rejectCode(s, "buy", { good: "good.barley", qty: 10, haggle: 0, weights: "own_true" })).toBe("not_enough_goods");
    expect(rejectCode(s, "buy", { good: "good.barley", qty: 10, haggle: 0, weights: "own_false" })).toBe("not_enough_goods");
  });

  it("buying a donkey gives an owned donkey; buying weights adds to weights_owned", () => {
    const s = market();
    s.seed = calmSeed();
    s.player.silver_grains = 9000;
    s.ledger.silver.player = 9000;
    s.ledger.silver.world = -9000;
    const r = act(s, "buy", { good: "good.donkey", qty: 1, haggle: 0, weights: "theirs" });
    expect(r.state.player.donkey).toEqual({ owned: true, unfed_days: 0, lame_days: 0 });
    expect(r.state.inventory.some((l) => l.good === "good.donkey")).toBe(false);
    const w = act(r.state, "buy", { good: "item.true_weights", qty: 1, haggle: 0, weights: "theirs" });
    expect(w.state.player.weights_owned).toEqual(["true_set"]);
    expectLedgerBalanced(w.state);
  });

  it("doing business with a rebel associate is a deed (garrison −2)", () => {
    const s = at(start(), { place: "place.rebel_stall", day: 0, watch: "morning" });
    s.seed = calmSeed();
    const r = act(s, "sell", { good: "good.tin", qty: 1, haggle: 0, weights: "theirs" });
    expect(Object.values(r.state.deeds).map((d) => d.kind)).toContain("rebel_business");
  });
});

describe("haggling (§8.3)", () => {
  it("refuse_bp = [0, 2000, 4500][h] + 30 × temper − 40 × max(0, merchants), clamped 0–9000, +1000 if a need is low", () => {
    const s = market();
    const c = ctx(s);
    // Sin-rēmēni: temper 30; merchants 10
    expect(refuseBp(c, "person.sin_remeni", 1)).toBe(2000 + 900 - 400);
    expect(refuseBp(c, "person.sin_remeni", 2)).toBe(4500 + 900 - 400);
    s.player.standing.merchants = 100;
    expect(refuseBp(c, "person.sin_remeni", 1)).toBe(0);
    s.player.needs.thirst = 10;
    expect(refuseBp(c, "person.sin_remeni", 1)).toBe(1000);
  });

  it("a refusal ends trade of that good with that counterparty until the next day", () => {
    let found: GameState | null = null;
    for (let seed = 0; seed < 300 && !found; seed++) {
      const s = market();
      s.seed = seed;
      const r = act(s, "buy", { good: "good.barley", qty: 10, haggle: 2, weights: "theirs" });
      if (types(r.events).includes("haggle_refused")) {
        found = r.state;
        expect(lessons(r.events)).toContain("lesson.first_haggle_refused");
        expect(r.state.player.silver_grains).toBe(5760);
      }
    }
    expect(found).not.toBe(null);
    expect(rejectCode(found!, "buy", { good: "good.barley", qty: 10, haggle: 0, weights: "theirs" })).toBe("refused");
    expect(view(found!).here.market.find((m) => m.good === "good.barley")!.refused).toBe(true);
    const next = act(at(found!, { day: 0, watch: "afternoon" }), "wait", { watches: 3 }).state;
    expect(next.market.refusals).toEqual([]);
  });
});

describe("weights (§8.4)", () => {
  it("false weights shift the silver 10%; detection undoes the trade, makes a deed and a claim", () => {
    let detected = 0, gained = 0;
    for (let seed = 0; seed < 200; seed++) {
      const s = market();
      s.seed = seed;
      give(s, "item.false_weights", 1);
      s.player.weights_owned = ["false_set"];
      const r = act(s, "sell", { good: "good.tin", qty: 1, haggle: 0, weights: "own_false" });
      const tr = r.state.market.trades.at(-1)!;
      if (types(r.events).includes("haggle_refused")) continue;
      if (tr.detected) {
        detected++;
        expect(r.state.player.silver_grains).toBe(5760);
        expect(types(r.events)).toContain("false_weights_detected");
        expect(Object.values(r.state.deeds).map((d) => d.kind)).toContain("false_weights");
        expect(tr.player_cheat_grains).toBe(68);
      } else {
        gained++;
        // bid 684, +10% = 752
        expect(r.state.player.silver_grains).toBe(5760 + 684 + 68);
      }
      expectLedgerBalanced(r.state);
    }
    // a merchant counterparty: 2500 bp
    expect(detected).toBeGreaterThan(25);
    expect(gained).toBeGreaterThan(100);
  });

  it("with their weights an NPC may short the player; check_weights reveals short trades of the last 4 days", () => {
    let shorted: GameState | null = null;
    for (let seed = 0; seed < 300 && !shorted; seed++) {
      const s = market();
      s.seed = seed;
      const r = act(s, "buy", { good: "good.tin", qty: 1, haggle: 0, weights: "theirs" });
      const tr = r.state.market.trades.at(-1);
      if (tr && tr.short_grains > 0) {
        shorted = r.state;
        expect(r.state.player.silver_grains).toBe(5760 - 756 - tr.short_grains);
        expect(tr.short_grains).toBeGreaterThanOrEqual(37); // 5–10% of 756
        expect(tr.short_grains).toBeLessThanOrEqual(75);
      }
    }
    expect(shorted).not.toBe(null);
    const r = act(shorted!, "check_weights", {});
    expect(r.state.market.trades.at(-1)!.checked).toBe(true);
    expect(types(r.events)).toContain("weights_checked");
    expect(lessons(r.events)).toContain("lesson.first_cheated_noticed");
    expect(r.state.t).toBe(shorted!.t + 6);
    expect(rejectCode(at(start(), { place: "place.cook_shop", day: 0, watch: "morning" }), "check_weights", {})).toBe("not_here");
  });
});

describe("price shocks (§8.2, §3.12)", () => {
  it("a scheduled price_shock multiplies drift by its permille for its days", () => {
    let s = at(start(), { day: 0, watch: "night" }); // the shock is dated VIII/8 = day 1
    s = act(s, "wait", { watches: 1 }).state;
    expect(s.market.shocks).toEqual([{ good: "good.tin", permille: 1500, until_day: 3 }]);
    const d = s.market.drift["district.karum"]["good.tin"];
    const c = ctx(s);
    expect(quote(c, "good.tin", "district.karum", "buy", 0, 1)).toBe(Math.ceil((720 * d * 1500 * 1050) / 1e9));
    // §7.1 waiting stops when a need runs low, so wait on until the shock's last day has passed
    for (let i = 0; i < 40 && Math.floor(s.t / 36) <= 3; i++) s = act(s, "wait", { watches: 5 }).state;
    expect(s.market.shocks).toEqual([]);
  });
});

describe("give (§17.4)", () => {
  it("gives silver to a person present; a gift of a shekel or more is a bribe deed", () => {
    const s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    const r = act(s, "give", { person: "person.awil_ilim", silver_grains: 180 });
    expect(r.state.player.silver_grains).toBe(5760 - 180);
    expect(r.state.people["person.awil_ilim"].bribed.length).toBe(1);
    expect(Object.values(r.state.deeds).map((d) => d.kind)).toContain("bribe");
    expect(rejectCode(s, "give", { person: "person.forger", silver_grains: 10 })).toBe("not_here");
    expectLedgerBalanced(r.state);
  });

  it("gives a lot", () => {
    const s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    const r = act(s, "give", { person: "person.awil_ilim", lot: "lot_1" });
    expect(r.state.inventory.some((l) => l.lot === "lot_1")).toBe(false);
    expect(rejectCode(s, "give", { person: "person.awil_ilim", lot: "lot_2" })).toBe("unknown_target");
  });
});
