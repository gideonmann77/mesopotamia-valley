// Money and measures on first contact (client §5.2, §5.5, §9): a sum carries a small conversion
// beside it, in full the first time a game shows that measure and in a compact form after; the
// words grain, shekel, mina, sila, bán and gur carry their gloss wherever they are written.
import { describe, expect, it } from "vitest";
import { measureNote, MeasureNotes, unitSegments } from "../../../src/back-to-ur/web/src/text/measures.ts";
import { memoryStorage } from "../../../src/back-to-ur/web/src/text/terms.ts";

describe("measureNote", () => {
  it("names the shekel beside a sum that holds grains", () => {
    expect(measureNote({ grains: 2 }, true)).toBe("of 180 to the shekel");
    expect(measureNote({ grains: 2 }, false)).toBe("180 = 1 shekel");
    expect(measureNote({ grains: 36 }, true)).toBe("of 180 to the shekel");
    expect(measureNote({ grains: 186 }, false)).toBe("180 = 1 shekel");
  });
  it("names the mina beside a sum of a mina or more, and says nothing beside whole shekels", () => {
    expect(measureNote({ grains: 10800 }, true)).toBe("of 60 to the mina");
    expect(measureNote({ grains: 10800 }, false)).toBe("60 = 1 mina");
    expect(measureNote({ grains: 5760 }, true)).toBeNull();
    expect(measureNote({ grains: 90 }, true)).toBeNull();
  });
  it("names the gur beside barley and goods in sila", () => {
    expect(measureNote({ sila: 10 }, true)).toBe("of 300 to the gur");
    expect(measureNote({ sila: 300 }, true)).toBe("300 sila");
    expect(measureNote({ sila: 330 }, false)).toBe("300 = 1 gur");
    expect(measureNote({ sila: 0 }, true)).toBeNull();
  });
});

describe("MeasureNotes: first sight per game", () => {
  it("gives the full note once per measure and game, the compact one after", () => {
    const kv = memoryStorage();
    const a = new MeasureNotes(kv, "g1");
    expect(a.note({ grains: 2 })).toBe("of 180 to the shekel");
    expect(a.note({ grains: 5 })).toBe("180 = 1 shekel");
    expect(a.note({ sila: 10 })).toBe("of 300 to the gur");
    // the same game read again (a reload) remembers; another game starts afresh
    expect(new MeasureNotes(kv, "g1").note({ grains: 7 })).toBe("180 = 1 shekel");
    expect(new MeasureNotes(kv, "g2").note({ grains: 7 })).toBe("of 180 to the shekel");
  });
  it("peeks without spending the first sight", () => {
    const a = new MeasureNotes(memoryStorage(), "g");
    expect(a.peek({ grains: 2 })).toBe("of 180 to the shekel");
    expect(a.peek({ grains: 2 })).toBe("of 180 to the shekel");
  });
  it("keeps the note a view first showed while that view is redrawn (a panel drawn again keeps its full note)", () => {
    const a = new MeasureNotes(memoryStorage(), "g");
    const held = new Map<string, boolean>();
    expect(a.note({ grains: 2 }, held)).toBe("of 180 to the shekel");
    expect(a.note({ grains: 3 }, held)).toBe("of 180 to the shekel");
    expect(a.note({ grains: 3 })).toBe("180 = 1 shekel");
    expect(a.note({ grains: 3 }, new Map())).toBe("180 = 1 shekel");
  });
  it("gives the full note every time when storage is unavailable", () => {
    const a = new MeasureNotes(null, "g");
    expect(a.note({ grains: 2 })).toBe("of 180 to the shekel");
    expect(a.note({ grains: 2 })).toBe("of 180 to the shekel");
  });
});

describe("unitSegments", () => {
  const glosses = { grain: "1/180 shekel, about 0.047 g", shekel: "180 grains, about 8.4 g of silver", mina: "60 shekels, about 504 g", sila: "about 1 litre", gur: "300 sila, about 300 litres" };
  it("marks each measure word, singular or plural, with its gloss", () => {
    expect(unitSegments("⅙ shekel 6 grains / 1 gur", glosses)).toEqual([
      { kind: "text", text: "⅙ " },
      { kind: "unit", text: "shekel", gloss: glosses.shekel },
      { kind: "text", text: " 6 " },
      { kind: "unit", text: "grains", gloss: glosses.grain },
      { kind: "text", text: " / 1 " },
      { kind: "unit", text: "gur", gloss: glosses.gur },
    ]);
    expect(unitSegments("2 minas", glosses)[1]).toEqual({ kind: "unit", text: "minas", gloss: glosses.mina });
    expect(unitSegments("ten sila of barley", glosses)[1]).toEqual({ kind: "unit", text: "sila", gloss: glosses.sila });
  });
  it("leaves other words alone, and words without a gloss", () => {
    expect(unitSegments("the granary and the shekelful", glosses)).toEqual([{ kind: "text", text: "the granary and the shekelful" }]);
    expect(unitSegments("2 grains", {})).toEqual([{ kind: "text", text: "2 grains" }]);
  });
});
