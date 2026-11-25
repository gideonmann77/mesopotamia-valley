import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildBundle } from "../../../src/back-to-ur/content/bundle.ts";
import { auditText } from "../../../src/back-to-ur/engine/leak.ts";
import { FIXTURE_DIR } from "../helpers.ts";

const content = loadContent(FIXTURE_DIR).content;
const bundle = buildBundle(content) as Record<string, any>;

describe("content/bundle: GET /api/content projection (§3.17)", () => {
  it("sends the public kinds and never jobs, events, rumours or reports; templates only as id, kind, loan type and slots", () => {
    expect(Object.keys(bundle).sort()).toEqual(
      ["codex", "districts", "glossary", "goods", "laws", "legend", "lessons", "months", "people", "places", "powers", "remedies", "rites", "scenario", "services", "signs", "spots", "templates", "townspeople", "year_names"].sort(),
    );
    expect(bundle.templates.length).toBeGreaterThan(0);
    for (const t of bundle.templates) expect(Object.keys(t).sort()).toEqual(["id", "kind", "loan_type", "slots"]);
  });

  it("strips hidden person fields and copies only the listed ones", () => {
    const p = bundle.people.find((x: any) => x.id === "person.ipiq_marduk");
    expect(Object.keys(p).sort()).toEqual(["class", "faction", "home", "id", "mark", "name", "public", "role", "seal", "sex"].sort());
    expect(p.seal).toEqual({ formula: "servant of Samsu-iluna" });
  });

  it("sends signs as id, glyph, tier and order only", () => {
    expect(bundle.signs[0]).toEqual({ id: "sign.n1", glyph: content.glyphs["sign.n1"], tier: 1, order: 1 });
  });

  it("drops month documented entries, remedy domains, amulet domains, market depth and law consequences", () => {
    for (const m of bundle.months) expect(m).not.toHaveProperty("documented");
    for (const r of bundle.remedies) expect(r).not.toHaveProperty("domain");
    for (const g of bundle.goods) expect(g).not.toHaveProperty("market_depth");
    expect(bundle.goods.find((g: any) => g.id === "item.amulet_lamma").amulet).toEqual({});
    for (const l of bundle.laws) expect(l).not.toHaveProperty("consequence");
  });

  it("sends codex entries without spoilers and the scenario's names only", () => {
    expect(bundle.codex.map((c: any) => c.id)).not.toContain("codex.coda");
    expect(bundle.scenario).toEqual({ player: { name: "Nūr-Sîn", names_allowed: ["Uselli"], names_allowed_meanings: {} }, household_people: ["person.amat_ninsun"] });
  });

  it("sends places with their public fields and services", () => {
    const p = bundle.places.find((x: any) => x.id === "place.toll_station");
    expect(Object.keys(p).sort()).toEqual(["actions", "district", "dress", "id", "kind", "mark", "name", "open", "services", "sign", "source"].sort());
    expect(p.sign).toBe("balance");
    expect(p.services).toEqual({ fees: { read: 0 }, kinds: [] });
  });

  it("year names lose si_equivalent and signs; no entity keeps a note", () => {
    expect(Object.keys(bundle.year_names[0]).sort()).toEqual(["id", "king", "mark", "source", "text", "year"]);
    expect(JSON.stringify(bundle)).not.toMatch(/"note"/);
  });

  it("passes the hidden-state leak check (§17.5)", () => {
    expect(auditText(JSON.stringify(bundle), { spoilerCodex: content.codex.filter((c) => c.spoiler), sentinels: ["SENTINEL"] })).toEqual([]);
  });

  it("sends the glossary as term → gloss (client §9)", () => {
    expect(bundle.glossary).toEqual({ "kārum": "the merchants' harbour" });
  });
  it("sends each template's loan type, so the credit form offers only loans that can be written (client §7.1)", () => {
    for (const t of bundle.templates) expect(Object.keys(t).sort()).toEqual(["id", "kind", "loan_type", "slots"]);
    expect(bundle.templates.filter((t: { kind: string }) => t.kind !== "loan").every((t: { loan_type: unknown }) => t.loan_type === null)).toBe(true);
  });
});
