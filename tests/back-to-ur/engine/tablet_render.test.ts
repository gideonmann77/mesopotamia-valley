import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildIndex } from "../../../src/back-to-ur/engine/content_index.ts";
import { renderNumber, renderSilver, renderBarley, renderTablet, syllables } from "../../../src/back-to-ur/engine/tablet_render.ts";
import { FIXTURE_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(FIXTURE_DIR).content);
const ids = (signs: { sign?: string; unlisted?: string }[]) => signs.map((s) => s.sign ?? `[${s.unlisted}]`);

describe("engine/tablet_render: template slots (§3.8)", () => {
  it("writes numbers as tens then units, sexagesimal above 59", () => {
    expect(ids(renderNumber(idx, 32).signs)).toEqual(["sign.n30", "sign.n2"]);
    expect(ids(renderNumber(idx, 7).signs)).toEqual(["sign.n7"]);
    expect(ids(renderNumber(idx, 60).signs)).toEqual(["sign.n60"]);
    expect(ids(renderNumber(idx, 75).signs)).toEqual(["sign.n60", "sign.n10", "sign.n5"]);
    expect(renderNumber(idx, 32).approximate).toBe(false);
  });

  it("writes silver as minas, shekels with fractions, then grains", () => {
    // 5 shekels
    expect(ids(renderSilver(idx, 900).signs)).toEqual(["sign.n5", "sign.gin2"]);
    // 1 mina 2 shekels
    expect(ids(renderSilver(idx, 10800 + 360).signs)).toEqual(["sign.n1", "sign.ma", "sign.na", "sign.n2", "sign.gin2"]);
    // 2/3 shekel and 5 grains
    expect(ids(renderSilver(idx, 125).signs)).toEqual(["sign.two_thirds", "sign.gin2", "sign.n5", "sign.she"]);
    expect(renderSilver(idx, 900).translit).toBe("5 GÍN");
    expect(renderSilver(idx, 900).gloss).toBe("5 shekels");
  });

  it("writes barley in sila when no gur or ban sign exists, marking it approximate only if unwritable", () => {
    const r = renderBarley(idx, 7);
    expect(ids(r.signs)).toEqual(["sign.n7", "sign.sila3"]);
    expect(r.approximate).toBe(false);
    // the fixture has no gur or ban sign, so 300 sila is written in sila: 5 × 60
    expect(renderBarley(idx, 300).approximate).toBe(false);
  });

  it("counts syllables of unlisted tokens", () => {
    expect(syllables("sa-am-su-i-lu-na")).toBe(6);
    expect(syllables("KIŠIB")).toBe(1);
    expect(syllables("ma-am-ma-an la")).toBe(5);
  });

  it("renders the scenario's tablet of the king", () => {
    const spec = idx.set.scenario.tablets[0];
    const tpl = idx.templates.get(spec.template)!;
    const r = renderTablet(idx, tpl, spec.slots, spec.date, { name: "Nūr-Sîn", name_signs: idx.set.scenario.player.name_signs });
    expect(r.errors).toEqual([]);
    expect(r.lines.length).toBe(5);
    expect(ids(r.lines[0].signs)).toEqual(["sign.n1", "sign.an", "sign.en", "sign.zu", "[nūr]", "sign.tur", "[Nanna-mansum]", "sign.dam", "sign.gar3"]);
    expect(r.lines[0].translation).toBe("Nūr-Sîn, son of Nanna-mansum, merchant,");
    expect(r.lines[1].translation).toBe("(with) tin,");
    // date: ITI 6 U4 15 MU <year name signs>
    expect(ids(r.lines[3].signs)).toEqual(["sign.iti", "sign.n6", "sign.ud", "sign.n10", "sign.n5", "sign.mu", "sign.lugal", "[mu-us]"]);
    expect(r.lines[3].translit).toBe("ITI 6 U₄ 15 MU LUGAL mu-us");
    expect(r.lines[4].fact).toBe("seal");
  });

  it("reports slots without values and unknown references", () => {
    const tpl = idx.templates.get("tablet.kings_tablet")!;
    const r = renderTablet(idx, tpl, { holder: "person.nobody", father: "X", official: "Y" }, { yearname: "yearname.si10", month: 8, day: 1 }, null);
    expect(r.errors).toContain("slot cargo has no value");
    expect(r.errors).toContain('slot holder: unknown person "person.nobody"');
  });
});
