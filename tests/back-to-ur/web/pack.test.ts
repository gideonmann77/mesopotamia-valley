// The Pack view (client §5.2 "The Pack view"): what the player has, from the view and the bundle.
import { describe, expect, it } from "vitest";
import { packModel } from "../../../src/back-to-ur/web/src/panels/carry.ts";
import { CONTROLS } from "../../../src/back-to-ur/web/src/ui/lists.ts";
import { realGame } from "./real.ts";

const afterToll = () => {
  const g = realGame(11);
  g.act("approach", { person: "person.ipiq_marduk" });
  g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
  g.act("give", { person: "person.ipiq_marduk", silver_grains: 36 });
  return g;
};

describe("the Pack view (client §5.2)", () => {
  it("says the silver with its gloss and lists the tin carried, with unit, load, a plain line and where it is bought", () => {
    const m = packModel(afterToll().store());
    expect(m.silver).toMatch(/shekels/);
    expect(m.silverGloss).toBe("180 grains make a shekel");
    const tin = m.carried.find((r) => r.good === "good.tin")!;
    expect(tin.qty).toMatch(/minas?$/);
    expect(tin.load).toMatch(/load/);
    expect(tin.about).toBe("A trade good, bought and sold by the mina.");
    // the open errand's usual line names the buyer, his place and hours (engine §16 `usually`)
    expect(tin.sold).toMatch(/^Sîn-rēmēni buys tin at the Landing Steps/);
    expect(tin.mark).toBeTruthy();
    // the line is said only under the good it names (the errand asks "some of your tin", not the cloth)
    expect(m.carried.find((r) => r.good === "good.textile")?.sold ?? null).toBeNull();
  });

  it("offers only the actions the engine offers: Eat on bread carried, nothing on tin", () => {
    const g = afterToll();
    g.act("leave");
    const m0 = packModel(g.store());
    expect(m0.carried.find((r) => r.good === "good.tin")!.acts).toEqual([]);
    expect(m0.carried.some((r) => r.acts.includes("eat"))).toBe(m0.carried.some((r) => r.good === "item.bread"));
  });

  it("says the load against capacity and where a porter and a donkey are hired", () => {
    const m = packModel(afterToll().store());
    expect(m.load).toMatch(/^Carrying .* of .* loads?/);
    expect(m.carryMore).toBe("A porter is hired at the Landing Steps, a donkey at the Donkey Yard.");
  });

  it("counts the tablets carried, and keeps what is at the house apart, read-only", () => {
    const m = packModel(afterToll().store());
    expect(m.tablets).toBeGreaterThanOrEqual(1);
    expect(m.home.every((r) => r.where === "house")).toBe(true);
    expect(m.homeNote).toBe("Go home to store or take.");
  });

  it("is in the key help as I", () => {
    expect(CONTROLS.some(([k, w]) => /\bI\b/.test(k) && /Pack/.test(w))).toBe(true);
  });
});
