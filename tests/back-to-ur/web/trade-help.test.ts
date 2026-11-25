// Trade panel helpers (client §5.5): the pan shows the quantity (a few copies, capped, and a ×N
// mark above), the beam's lean is said in words, what is carried is listed beside the load, and
// one-time notes (first contact) are remembered per game.
import { describe, expect, it } from "vitest";
import { carriedList, panLoad, tiltWords } from "../../../src/back-to-ur/web/src/ui/trade-help.ts";
import { FirstTimes } from "../../../src/back-to-ur/web/src/text/firsts.ts";
import { memoryStorage } from "../../../src/back-to-ur/web/src/text/terms.ts";

describe("panLoad", () => {
  it("draws one copy per piece up to a cap of three, with a ×N mark above when more than one", () => {
    expect(panLoad("count", 1, 1)).toEqual({ copies: 1, mark: null });
    expect(panLoad("count", 2, 1)).toEqual({ copies: 2, mark: "×2" });
    expect(panLoad("count", 12, 1)).toEqual({ copies: 3, mark: "×12" });
  });
  it("counts measured goods in lots and marks the measure", () => {
    expect(panLoad("sila", 10, 10)).toEqual({ copies: 1, mark: null });
    expect(panLoad("sila", 30, 10)).toEqual({ copies: 3, mark: "30 sila" });
    expect(panLoad("mina", 2, 1)).toEqual({ copies: 2, mark: "2 minas" });
  });
});

describe("tiltWords", () => {
  it("says why the beam leans while a price is quoted, and that it is level when struck", () => {
    expect(tiltWords("quote", 0, "buy")).toBe("The beam leans to the goods until you put in their price.");
    expect(tiltWords("quote", 1, "buy")).toBe("The beam leans further: you offer less than they ask.");
    expect(tiltWords("quote", 2, "sell")).toBe("The beam leans further: you ask more than they offer.");
    expect(tiltWords("struck", 0, "buy")).toBe("The beam is level: the silver balances the goods.");
    expect(tiltWords("refused", 2, "buy")).toBe("They would not take that price.");
    expect(tiltWords("idle", 0, "buy")).toBe("");
  });
});

describe("carriedList", () => {
  const info = (g: string) => ({ item_bread: { name: "Flat bread", unit: "count" }, item_barley: { name: "Barley", unit: "sila" } } as Record<string, { name: string; unit: string }>)[g.replace(".", "_")] ?? { name: g, unit: "count" };
  it("lists carried goods by name and quantity, leaving out what is at the house", () => {
    expect(carriedList([
      { good: "item.bread", qty: 3, where: "carried" },
      { good: "item.barley", qty: 330, where: "carried" },
      { good: "item.bread", qty: 2, where: "house" },
    ], info)).toBe("3 flat bread, 1 gur 30 sila of barley");
  });
  it("names four goods at most, then says how many more", () => {
    const inv = ["a", "b", "c", "d", "e", "f"].map((g) => ({ good: g, qty: 1, where: "carried" }));
    expect(carriedList(inv, (g) => ({ name: g.toUpperCase(), unit: "count" }))).toBe("1 a, 1 b, 1 c, 1 d and 2 more");
  });
  it("says nothing when nothing is carried", () => {
    expect(carriedList([], info)).toBe("nothing");
  });
});

describe("FirstTimes", () => {
  it("is true once per key and game, remembered across reloads", () => {
    const kv = memoryStorage();
    const a = new FirstTimes(kv, "g");
    expect(a.take("evidence_card")).toBe(true);
    expect(a.take("evidence_card")).toBe(false);
    expect(new FirstTimes(kv, "g").take("evidence_card")).toBe(false);
    expect(new FirstTimes(kv, "h").take("evidence_card")).toBe(true);
    expect(a.has("need_pips")).toBe(false);
  });
  it("without storage, remembers within the session only", () => {
    const a = new FirstTimes(null, "g");
    expect(a.take("x")).toBe(true);
    expect(a.take("x")).toBe(false);
  });
});

describe("a price favour in the trade panel (§5.5, engine §24.5.2)", () => {
  it("says before the purchase that a tenth comes off, only in his district; and keeps the favour line before the bought line", async () => {
    const { favourLine, resultWith } = await import("../../../src/back-to-ur/web/src/ui/trade-help.ts");
    const { realGame } = await import("./real.ts");
    const g = realGame(11, { place: "place.quay_market", watch: "dawn" });
    g.state.town = { hooks: {}, known: {}, told: {}, favours: [{ id: "favour:x", person: "person.beja", kind: "price", hook: "hook.beja_1", day: 0 }] };
    const st = g.store();
    expect(favourLine(st)).toBe("Bēja's word goes before you here: a tenth comes off your next purchase.");
    g.state.player.district = "district.precinct";
    expect(favourLine(g.store())).toBeNull();
    expect(resultWith("Bēja's word goes before you: a tenth comes off, 1 grain less.", "You buy flat bread for 2 grains of silver.")).toBe("Bēja's word goes before you: a tenth comes off, 1 grain less. You buy flat bread for 2 grains of silver.");
  });
});

describe("the pan with a price favour (#60, §5.5)", () => {
  it("weighs the price less a tenth while a favour will be used, as the engine takes it", async () => {
    const { withFavour } = await import("../../../src/back-to-ur/web/src/ui/trade-help.ts");
    expect(withFavour(32, true)).toBe(29);
    expect(withFavour(32, false)).toBe(32);
    expect(withFavour(9, true)).toBe(9);
  });
});
