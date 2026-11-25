// The converter of the originals (docs/world/artifacts.md "How the notes are read", "Rights"):
// the structure readers on small made-up notes, and the whole build on the real notes.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as L from "../../../tools/content/artifacts-lib.ts";
import { buildArtifacts, readSpec, tabletSlug } from "../../../tools/content/artifacts-convert.ts";

const ROOT = resolve(import.meta.dirname, "../../..");

describe("artifacts-lib: reading the notes by structure", () => {
  it("writes CDLI dates as the world writes them", () => {
    expect(L.cdliDate("Samsu-iluna.12.08.03")).toBe("3/VIII/Si 12");
    expect(L.cdliDate("Rim-Sin2.02.12.15")).toBe("15/XII/Rīm-Sîn II 2");
    expect(L.cdliDate("Hammurapi.00.00.00")).toBe("the reign of Hammurabi");
    expect(L.cdliDate("nonsense")).toBeNull();
  });
  it("drops only the ATF header lines", () => {
    expect(L.atfLines(["&P000001 = X 1", "#atf: lang akk", "@obverse", "1. a-na"])).toEqual(["@obverse", "1. a-na"]);
  });
  it("reads a law paragraph's labelled lines, the label in or after the stars", () => {
    const text = ["#### LH §1", "", "*Transliteration* (CDLI P000001 composite): a-na / b-na", "", "*King (1910, public domain)*: If a test.", "", "*CORRECTION NOTE. A test note.*", "", "#### LE §2", "*Transliteration (CDLI P000002 composite)*: c-na", ""].join("\n");
    const ps = L.parseLawParagraphs(text);
    expect(ps.map((p) => `${p.law} ${p.n}`)).toEqual(["LH 1", "LE 2"]);
    expect(ps[0].translitLabel).toMatch(/CDLI P000001/);
    expect(ps[0].translit).toBe("a-na / b-na");
    expect(ps[0].renderings[0].label).toMatch(/^King/);
    expect(ps[0].correction?.text).toBe("A test note.");
  });
  it("stops on a paragraph line it cannot read, naming the paragraph", () => {
    expect(() => L.parseLawParagraphs("#### LH §9\n*Transliteration*: a\nstray words\n")).toThrow(/LH §9/);
  });
  it("classifies a rights record and refuses an incomplete one", () => {
    const met = L.imageRights(L.parseRights([
      "Holder: The Metropolitan Museum of Art", "Creator: The Met", "Licence: Open Access, CC0",
      "Required attribution line: suggested: \"A test, The Met (CC0)\"", "Object record: https://www.metmuseum.org/art/collection/search/1",
    ].join("\n"), "t"), "t");
    expect(met).toMatchObject({ cls: "met", credit: "A test, The Met (CC0)", source_url: "https://www.metmuseum.org/art/collection/search/1" });
    const penn = L.imageRights(L.parseRights("Holder: Penn Museum\nLicence: Penn Museum terms of use\n", "p"), "p");
    expect(penn.cls).toBe("penn");
    expect(L.COPYABLE).not.toContain("penn");
    expect(() => L.imageRights(L.parseRights("Holder: The Metropolitan Museum of Art\nLicence: Open Access, CC0\n", "x"), "x")).toThrow(/incomplete rights record/);
  });
});

describe("artifacts-convert: the spec's tables and ids", () => {
  it("makes ids from citations", () => {
    expect(tabletSlug("UET 5 411")).toBe("uet5_411");
    expect(tabletSlug("UET 6/2 401")).toBe("uet6_2_401");
    expect(tabletSlug("TS 58")).toBe("ts58");
    expect(() => tabletSlug("Something else")).toThrow(/cannot make an id/);
  });
  it("reads docs/world/artifacts.md and fails loudly when a table is missing", () => {
    const spec = readFileSync(join(ROOT, "docs/world/artifacts.md"), "utf8");
    const s = readSpec(spec);
    expect(s.leftOut).toEqual(new Set(["UET 5 81", "UET 5 9", "BIN 7 41"]));
    expect([...s.spoilers]).toEqual(["artifact.uet5_868"]);
    expect(s.groupRows.length).toBeGreaterThan(50);
    expect(() => readSpec(spec.replace("## Spoilers", "## Not spoilers"))).toThrow(/no section "## Spoilers"/);
  });
});

describe.skipIf(!existsSync(join(ROOT, "var/artifacts-staging")))("artifacts-convert: the real notes", () => {
  const b = buildArtifacts({
    tablets: readFileSync(join(ROOT, "research_notes/Original artifacts/tablets.md"), "utf8"),
    others: readFileSync(join(ROOT, "research_notes/Original artifacts/laws_objects_sites.md"), "utf8"),
    spec: readFileSync(join(ROOT, "docs/world/artifacts.md"), "utf8"),
    stagingDir: join(ROOT, "var/artifacts-staging"),
  });
  it("builds every kind, copies only allowed pictures and leaves Penn's as links", () => {
    expect(new Set(b.artifacts.map((a) => a.kind))).toEqual(new Set(["tablet", "letter", "law", "inscription", "object", "site", "sign"]));
    for (const j of b.jobs) expect(existsSync(j.src)).toBe(true);
    for (const a of b.artifacts) for (const im of a.images) expect(L.COPYABLE).toContain(im.rights);
    expect(b.linkOnly.every((l) => !L.COPYABLE.includes(l.cls as L.RightsClass))).toBe(true);
    expect(b.linkOnly.some((l) => l.cls === "penn")).toBe(true);
  });
  it("gives every rendering one of the three statuses and moves texts unchanged", () => {
    const notes = readFileSync(join(ROOT, "research_notes/Original artifacts/tablets.md"), "utf8") + readFileSync(join(ROOT, "research_notes/Original artifacts/laws_objects_sites.md"), "utf8");
    for (const a of b.artifacts) {
      if (a.texts.rendering) expect(["published", "working", "summary"]).toContain(a.texts.rendering.status);
      // every transliteration line is found in the notes as written
      for (const l of a.texts.translit?.lines ?? []) expect(notes.includes(l.replace(/^(Si|RS II) \S+: /, ""))).toBe(true);
    }
  });
});
