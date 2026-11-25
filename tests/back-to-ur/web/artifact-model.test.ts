// The originals in the client (docs/client/README.md §5.14, §5.9 "The originals", §5.6 real example):
// the pure model behind ui/artifact.ts.
import { describe, expect, it } from "vitest";
import {
  atfLine, factsOf, groupOriginals, knownValues, normValue, realExampleLine, searchOriginals, statusLine, firstSentence,
} from "../../../src/back-to-ur/web/src/ui/artifact-model.ts";
import type { Artifact } from "../../../src/back-to-ur/engine/types/artifact.ts";
import type { AtfLine } from "../../../src/back-to-ur/web/src/ui/artifact-model.ts";
type Line = Extract<AtfLine, { kind: "line" }>;
const asLine = (l: AtfLine | null) => l as Line;

const art = (id: string, over: Partial<Artifact> = {}): Artifact => ({
  id: `artifact.${id}`, kind: "tablet", title: id, cites: [], phrases: [], about: "One. Two.", date: null, findspot: null, holder: null, museum_no: null,
  physical: null, images: [], texts: { translit: null, rendering: null, correction: null }, links: [], rights: "", unknown: [], corrected: null,
  part_of: null, examples: [], used_by: [], spoiler: false, ...over,
});

describe("§5.14 transliteration as Assyriologists write it", () => {
  it("normalises sign values to one index form", () => {
    expect(normValue("u₄")).toBe("u4");
    expect(normValue("kù")).toBe("ku3");
    expect(normValue("šum")).toBe("szum");
    expect(normValue("ṣi₂")).toBe("s,i2");
    expect(normValue("ḫa")).toBe("ha");
    expect(normValue("KÙ")).toBe("ku3");
  });
  it("reads the values of the signs the player knows", () => {
    expect([...knownValues([{ id: "sign.ud", translit: "ud / u₄ / babbar / utu" }, { id: "sign.ku3", translit: "kù" }]).entries()])
      .toEqual([["ud", "sign.ud"], ["u4", "sign.ud"], ["babbar", "sign.ud"], ["utu", "sign.ud"], ["ku3", "sign.ku3"]]);
  });
  it("splits a line into its number and its parts, pretty and matched", () => {
    const l = asLine(atfLine("3. a-na {d}utu _ku3-babbar_ szu-ti-a", new Map([["utu", "sign.ud"], ["ku3", "sign.ku3"]])));
    expect(l.kind).toBe("line");
    expect(l.n).toBe("3.");
    const parts = l.words!.flat();
    expect(l.words!.map((w) => w.map((p) => p.text + p.sep).join("")).join(" ")).toBe("a-na dutu ku₃-babbar šu-ti-a");
    expect(parts.find((p) => p.text === "d")).toMatchObject({ det: true });
    expect(parts.find((p) => p.text === "utu")).toMatchObject({ sign: "sign.ud" });
    expect(parts.find((p) => p.text === "ku₃")).toMatchObject({ sum: true, sign: "sign.ku3" });
    expect(parts.find((p) => p.text === "šu")).toMatchObject({ sum: false, sign: null });
  });
  it("makes headings of surfaces and notes of state lines, and keeps a label before a colon", () => {
    expect(atfLine("@obverse", new Map())).toEqual({ kind: "head", text: "obverse" });
    expect(atfLine("$ rest broken", new Map())).toEqual({ kind: "note", text: "rest broken" });
    expect(atfLine("#tr.en: something", new Map())).toBeNull();
    expect(asLine(atfLine("Si 10: mu sa-am-su-i-lu-na", new Map())).n).toBe("Si 10");
    expect(asLine(atfLine("szum-ma a-wi-lum", new Map())).n).toBeNull();
  });
});

describe("§5.14 the view's words", () => {
  it("says the rendering's status in one plain line", () => {
    expect(statusLine({ text: "x", status: "published", source: "L. W. King 1910, public domain" })).toBe("Published translation: L. W. King 1910, public domain.");
    expect(statusLine({ text: "x", status: "working", source: "s" })).toBe("Working translation made for the game; not a scholarly edition.");
    expect(statusLine({ text: "x", status: "summary", source: "s" })).toBe("Summary, not a translation.");
  });
  it("lists the facts that are known, and none that are not", () => {
    expect(factsOf(art("a", { date: "3/VIII/Si 12", holder: "British Museum", museum_no: "BM 1" }))).toEqual([["When", "3/VIII/Si 12"], ["Now", "British Museum, BM 1"]]);
  });
  it("takes the first sentence of a description", () => {
    expect(firstSentence("A tablet. It is old.")).toBe("A tablet.");
  });
});

describe("§5.9 The originals: grouped by kind, a collection's paragraphs under it", () => {
  const arts = [art("t1"), art("law1", { kind: "law" }), art("p1", { kind: "law", part_of: "artifact.law1" }), art("s1", { kind: "site" }), art("x", { spoiler: true })];
  it("groups in the kind order with headings, paragraphs as children", () => {
    const g = groupOriginals(arts);
    expect(g.map((x) => x.heading)).toEqual(["Tablets", "Laws", "Excavation records"]);
    expect(g[1].items[0].children.map((a) => a.id)).toEqual(["artifact.p1"]);
    expect(g[0].items.map((i) => i.a.id)).toEqual(["artifact.t1"]);
    expect(groupOriginals(arts, { spoilers: true })[0].items.map((i) => i.a.id)).toEqual(["artifact.t1", "artifact.x"]);
  });
  it("finds originals by title and description", () => {
    expect(searchOriginals([art("Nanni", { about: "A complaint about copper." })], "copper").map((a) => a.id)).toEqual(["artifact.Nanni"]);
    expect(searchOriginals([art("Nanni")], "zzz")).toEqual([]);
  });
});

describe("§5.6 a real tablet of the kind", () => {
  it("names the original by its first citation", () => {
    const arts = [art("uet5_411", { cites: ["UET 5 411"], examples: ["loan"] }), art("school", { title: "School tablets", examples: ["exercise"] })];
    expect(realExampleLine(arts, "loan")).toBe(" A real tablet of this kind: UET 5 411.");
    expect(realExampleLine(arts, "exercise")).toBe(" A real tablet of this kind: School tablets.");
    expect(realExampleLine(arts, "sale")).toBe("");
    expect(realExampleLine(arts, null)).toBe("");
  });
});
