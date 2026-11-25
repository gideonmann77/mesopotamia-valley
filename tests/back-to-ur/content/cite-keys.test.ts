// Citation keys (docs/world/artifacts.md "Citation keys"; engine §3.22): the identifiers a source
// line names — tablet publications, museum numbers, CDLI numbers and law paragraphs — read out of
// the plain-words source lines the converters render, so that an original can be found behind any
// record mark.
import { describe, expect, it } from "vitest";
import { citeKeys, normKey } from "../../../src/back-to-ur/content/cite-keys.ts";

describe("citeKeys", () => {
  it.each([
    ["UET 5 868; Charpin 2017–18 p. 201; published studies of Ur's last years, summarised for the game", ["UET 5 868"]],
    ["YOS 12 354, 356; published studies of Ur's last years", ["YOS 12 354", "YOS 12 356"]],
    ["UET 5 324, 302: 5 shekels borrowed", ["UET 5 324", "UET 5 302"]],
    ["SVJAD 21:4; published studies", ["SVJAD 21"]],
    ["TS 58, near Larsa, 1752; Wells, Magdalene & Wunsch", ["TS 58"]],
    ["Recorded elsewhere; AbB 2 84; Weszeli pp. 97–98", ["AbB 2 84"]],
    ["NABU 1991/102; UET 5 586", ["UET 5 586"]],
    ["Daqqiya holds the last ten days (UET 5 868, the Cuneiform Digital Library Initiative P415727)", ["UET 5 868", "P415727"]],
    ["Farber 2021; the Laws of Eshnunna §11; the Cuneiform Digital Library Initiative P448412", ["LE 11", "P448412"]],
    ["Law only (the Laws of Hammurabi §§100–107, King; AṢ, Westbrook)", ["LH 100", "LH 101", "LH 102", "LH 103", "LH 104", "LH 105", "LH 106", "LH 107"]],
    ["LE §§22–24, LH §§114–116, King", ["LE 22", "LE 23", "LE 24", "LH 114", "LH 115", "LH 116"]],
    ["Weszeli; the Laws of Eshnunna §10; the Laws of Hammurabi §269", ["LE 10", "LH 269"]],
    ["LH §16, Roth", ["LH 16"]],
    ["AṢ §7 (Westbrook, law only, later)", ["AṢ 7"]],
    ["the Laws of Hammurabi §§236–238, King, law only) and the leaking grain boat of AbB 12 6", ["LH 236", "LH 237", "LH 238", "AbB 12 6"]],
    ["UET 6/2 401 found on the wall", ["UET 6/2 401"]],
    ["BM 131321 (reg. 1953,0411.156; U.7795g)", ["BM 131321"]],
    ["Published studies of Ur in 1740, summarised for the game", []],
  ])("reads %j", (src, want) => {
    expect(citeKeys(src)).toEqual(want);
  });

  it("normalises spacing, leading zeros and the museum prefixes CDLI writes", () => {
    expect(normKey("UET  5 0868")).toBe("UET 5 868");
    expect(normKey("BM 033214")).toBe("BM 33214");
    expect(normKey("YBC 05429")).toBe("YBC 5429");
    expect(normKey("IM 057604")).toBe("IM 57604");
  });

  it("reads a list of letters given as volume and number after a first full citation", () => {
    expect(citeKeys("AbB 12 4 = BM 97256 (P510529); AbB 12 5 = BM 97128; 12 6 = BM 97212")).toEqual(["AbB 12 4", "BM 97256", "P510529", "AbB 12 5", "BM 97128", "AbB 12 6", "BM 97212"]);
  });

  it("never reads a page, a year or a day as a tablet number", () => {
    expect(citeKeys("ARCHIBAB 4 pp. 427–439; UET 5 367")).toEqual(["UET 5 367"]);
    expect(citeKeys("UET 5 411 (15/XII/Rim-Sin II); the house-of-heralds account")).toEqual(["UET 5 411"]);
    expect(citeKeys("UET 5 420 (18/I/Si 5): Sîn-uballissu appoints Alum")).toEqual(["UET 5 420"]);
  });
});

describe("citeKeys and dates", () => {
  it("does not read a date written after a citation as another tablet", () => {
    expect(citeKeys("First witness as rā-gaba (YOS 12 282, 1/I/Si 8)")).toEqual(["YOS 12 282"]);
    expect(citeKeys("UET 5 242, 10/IV/Si 7; UET 5 485, Si 11")).toEqual(["UET 5 242", "UET 5 485"]);
  });
});

describe("cite-keys: a law named at the head of a source line", () => {
  it("reads 'The Laws of Hammurabi §265' as it reads 'the Laws …'", async () => {
    const { citeKeys } = await import("../../../src/back-to-ur/content/cite-keys.ts");
    expect(citeKeys("The Laws of Hammurabi §265; published studies")).toEqual(["LH 265"]);
  });
});
