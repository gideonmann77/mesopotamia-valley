// Core primitives shared by the stage-2b systems: the chance hook (§4, §14), the double-entry
// ledger (§8.6), standing and deeds (§12.1–12.3, the parts these systems need).
import { describe, expect, it } from "vitest";
import { idx, start, at, expectLedgerBalanced } from "./harness.ts";
import type { Ctx } from "../../../../src/back-to-ur/engine/context.ts";
import { stream } from "../../../../src/back-to-ur/engine/rng.ts";
import { chance, odds, registerOddsModifier } from "../../../../src/back-to-ur/engine/odds.ts";
import { moveSilver } from "../../../../src/back-to-ur/engine/systems/ledger.ts";
import { addGoods, countGoods, removeGoods } from "../../../../src/back-to-ur/engine/systems/inventory.ts";
import { changeStanding, recordDeed, learnDeed, presentPeople } from "../../../../src/back-to-ur/engine/systems/deeds.ts";

const ctxOf = (s = start()): Ctx => ({ idx, state: s, events: [] });

describe("odds: the one hook for chance rolls a domain may modify (§4, §14.3)", () => {
  it("draws exactly once and compares with the (possibly modified) threshold", () => {
    const ctx = ctxOf();
    const a = stream(5, "k"), b = stream(5, "k");
    const r = chance(ctx, a, "test.base", 5000);
    expect(r).toBe(b.below(10000) < 5000);
    expect(a.u32()).toBe(b.u32());
  });

  it("a registered modifier changes the threshold but never the number of draws", () => {
    registerOddsModifier("test.zero", (_c, key, v) => (key === "test.only_here" ? 0 : v));
    const ctx = ctxOf();
    expect(odds(ctx, "test.only_here", 9000)).toBe(0);
    expect(odds(ctx, "test.other", 9000)).toBe(9000);
    const a = stream(9, "k"), b = stream(9, "k");
    expect(chance(ctx, a, "test.only_here", 10000)).toBe(false);
    b.below(10000);
    expect(a.u32()).toBe(b.u32());
  });
});

describe("ledger (§8.6): every transfer debits one account and credits another", () => {
  it("silver moves keep the ledger at zero and mirror player and NPC holdings", () => {
    const ctx = ctxOf();
    const before = ctx.state.people["person.ubar"].savings_grains;
    moveSilver(ctx, "player", "person:person.ubar", 100);
    expect(ctx.state.player.silver_grains).toBe(5660);
    expect(ctx.state.people["person.ubar"].savings_grains).toBe(before + 100);
    moveSilver(ctx, "world:market", "player_house", 30);
    expect(ctx.state.player.house_silver_grains).toBe(30);
    expectLedgerBalanced(ctx.state);
  });

  it("barley lots go through the ledger too", () => {
    const ctx = ctxOf();
    expectLedgerBalanced(ctx.state);
    addGoods(ctx, "good.barley", 300, "carried", "world:market");
    expect(countGoods(ctx.state, "good.barley", ["carried"])).toBe(300);
    removeGoods(ctx, "good.barley", 120, ["carried"], "person:person.ubar");
    expect(countGoods(ctx.state, "good.barley", ["carried"])).toBe(180);
    expect(ctx.state.people["person.ubar"].barley_sila).toBe(300 + 120);
    expectLedgerBalanced(ctx.state);
  });

  it("refuses a negative or fractional amount", () => {
    const ctx = ctxOf();
    expect(() => moveSilver(ctx, "player", "world:market", -1)).toThrow();
    expect(() => moveSilver(ctx, "player", "world:market", 1.5)).toThrow();
  });
});

describe("standing and deeds (§12)", () => {
  it("changeStanding clamps to −100..100 and announces a band change once per band", () => {
    const ctx = ctxOf();
    changeStanding(ctx, "merchants", 15);
    expect(ctx.state.player.standing.merchants).toBe(25);
    const ev = ctx.events.filter((e) => e.type === "standing_band");
    expect(ev.length).toBe(1);
    expect(ev[0].data).toEqual({ faction: "merchants", band: "known" });
    expect(ctx.state.lessons.fired).toContain("first_standing_band");
    changeStanding(ctx, "merchants", 500);
    expect(ctx.state.player.standing.merchants).toBe(100);
    changeStanding(ctx, "ward", -500);
    expect(ctx.state.player.standing.ward).toBe(-100);
  });

  it("a deed's deltas apply to a faction once two members, or one leader, know it", () => {
    const ctx = ctxOf();
    const d = recordDeed(ctx, { kind: "test", deltas: { ward: -3, merchants: -8 }, witnesses: ["person.wit_a"] });
    expect(ctx.state.player.standing.ward).toBe(0);
    learnDeed(ctx, d.id, "person.wit_b");
    expect(ctx.state.player.standing.ward).toBe(-3);
    expect(ctx.state.deeds[d.id].public_in).toEqual(["ward"]);
    learnDeed(ctx, d.id, "person.iddin"); // a merchants leader
    expect(ctx.state.player.standing.merchants).toBe(2);
    learnDeed(ctx, d.id, "person.ubar");
    expect(ctx.state.player.standing.ward).toBe(-3); // once only
  });

  it("witnesses default to the people present at the player's place this watch", () => {
    const s = at(start(), { place: "place.scribe_house", day: 0, watch: "morning" });
    const ctx = ctxOf(s);
    const here = ["person.awil_ilim", "person.iddin", "person.ubar", "person.wit_a", "person.wit_b"];
    expect(presentPeople(ctx).sort()).toEqual(here);
    const d = recordDeed(ctx, { kind: "test", deltas: { ward: 1 } });
    expect(d.witnesses.sort()).toEqual(here);
    expect(ctx.state.player.standing.ward).toBe(1);
  });
});
