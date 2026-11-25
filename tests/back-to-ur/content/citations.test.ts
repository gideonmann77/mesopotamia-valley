// Source lines shown to the player (docs/world/README.md "Source lines shown to the player";
// engine §3.19): the converters render each evidence cell into plain words, with no file names
// and no internal report codes.
import { describe, expect, it } from "vitest";
import { playerSource } from "../../../tools/content/citations.ts";

describe("playerSource", () => {
  it.each([
    ["goods.md: invented estimate (from the barley price and the cost of baking)", "An estimate made for the game, from the barley price and the cost of baking"],
    ["goods.md: attested (Farber)", "Farber 2021, Old Babylonian prices across Babylonia"],
    ["goods.md: attested (Farber, R1740)", "Farber 2021, Old Babylonian prices across Babylonia; published studies of Ur in 1740, summarised for the game"],
    ["R1740 (Farber, n = 18)", "Farber 2021, Old Babylonian prices across Babylonia, n = 18"],
    ["places.md: R1740, R1738", "Published studies of Ur in 1740 and of Ur's last years, summarised for the game"],
    ["people.md", ""],
    ["goods.md machine data", ""],
    ["laws.md: attested — R1740 (Charpin 2018–19)", "Charpin 2018–19"],
    ["goods.md: law only (LH §277, King)", "Known only from the law collections: the Laws of Hammurabi §277, King"],
    ["goods.md: derived from the attested beer price", "Worked out from the attested beer price"],
    ["calendar.md festival table: attested, earlier", "Recorded earlier"],
    ["attested, earlier, in the Sumerian festival records as KASKAL ERIDU", "Recorded earlier, in the Sumerian festival records as KASKAL ERIDU"],
    ["heavens.md: attested (seal designs) — R1740", "Seal designs; published studies of Ur in 1740, summarised for the game"],
    ["goods.md: invented estimate; donkey prices are not in the reports", "An estimate made for the game; donkey prices are not found in the published record"],
    ["attested — R1740 (Einwag, Otto & Fassbinder 2023; Otto 2023; Van De Mieroop 1992; UE VII pp. 9–10)", "Einwag, Otto & Fassbinder 2023; Otto 2023; Van De Mieroop 1992, Society and Enterprise in Old Babylonian Ur; Woolley and Mallowan 1976, Ur Excavations VII: The Old Babylonian Period pp. 9–10"],
    ["heavens.md: inferred (temple herds supplied sacrificial animals — N:city_and_people)", "Temple herds supplied sacrificial animals; published studies of Ur's people, summarised for the game"],
  ])("renders %j", (raw, want) => {
    expect(playerSource(raw)).toBe(want);
  });

  it("never leaves a file name or a report code", () => {
    for (const raw of ["people.md: R1738, N:revolt_and_sack", "laws.md: attested text — RFix", "R1738 (ARCHIBAB 4 pp. 79–83)", "attested (in part) — R1740, R1738, N:city_and_people", "attested — RFug, RFix (Culbertson, OIS 7; Reid thesis; Molina 2010)"]) {
      const s = playerSource(raw);
      expect(s).not.toMatch(/\.md\b|\bR17\d\d\b|\bRFix\b|\bRFug\b|\bN:[a-z_]+|machine data/);
      expect(s.length).toBeGreaterThan(3);
    }
  });
});
