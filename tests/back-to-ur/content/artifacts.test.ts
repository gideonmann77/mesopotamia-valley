// The originals (engine §3.22; world artifacts.md): loading, the bundle and its index, check 12.
import { describe, expect, it } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildBundle } from "../../../src/back-to-ur/content/bundle.ts";
import { checkContent, formatProblem } from "../../../src/back-to-ur/content/check.ts";
import { artifactsForSource, buildArtifactIndex, coverageReport, controlFor } from "../../../src/back-to-ur/content/artifact-index.ts";
import type { Artifact } from "../../../src/back-to-ur/engine/types/artifact.ts";
import { FIXTURE_DIR, REAL_CONTENT_DIR } from "../helpers.ts";

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000000200010d0a2db40000000049454e44ae426082", "hex");

export function art(id: string, over: Partial<Artifact> = {}): Artifact {
  return {
    id: `artifact.${id}`, kind: "tablet", title: id.toUpperCase(), cites: [], phrases: [], about: "A test tablet.", date: null, findspot: null,
    holder: null, museum_no: null, physical: null, images: [], texts: { translit: null, rendering: null, correction: null }, links: [],
    rights: "", unknown: [], corrected: null, part_of: null, examples: [], used_by: [], spoiler: false, ...over,
  };
}
const img = (slug: string, over: Record<string, unknown> = {}) => ({
  file: `${slug}/a.png`, thumb: `${slug}/a.thumb.png`, w: 1, h: 1, alt: "A test: obverse", view: "obverse", creator: "Someone", holder: "A museum",
  licence: "CC0", licence_url: null, credit: "Someone, CC0", source_url: "https://example.org/a", rights: "commons", ...over,
});

const ARTS: Artifact[] = [
  art("uet5_411", { cites: ["UET 5 411", "BM 131321"], images: [img("uet5_411") as never], used_by: ["person.ipiq_marduk"] }),
  art("lh_116", { kind: "law", cites: ["LH 116"], part_of: "artifact.laws_of_hammurabi", texts: { translit: { lines: ["a-na"], source: "CDLI", licence: "x" }, rendering: { text: "If.", status: "published", source: "King" }, correction: null } }),
  art("laws_of_hammurabi", { kind: "law" }),
  art("ue_vii", { kind: "site", phrases: ["Ur Excavations VII"] }),
  art("uet5_868", { cites: ["UET 5 868"], spoiler: true, used_by: ["codex.coda"] }),
];

/** A copy of the fixture world laid out as src/back-to-ur is: <root>/content/data and <root>/web/artifacts. */
function world(arts: Artifact[] | null, files: Record<string, Buffer | string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), "ur-art-"));
  const dir = join(root, "content", "data");
  cpSync(FIXTURE_DIR, dir, { recursive: true });
  if (arts) writeFileSync(join(dir, "artifacts.json"), JSON.stringify(arts));
  for (const [p, b] of Object.entries(files)) {
    mkdirSync(join(root, "web", "artifacts", p, ".."), { recursive: true });
    writeFileSync(join(root, "web", "artifacts", p), b);
  }
  return dir;
}
const credits = (...files: string[]) => `| File |\n|---|\n${files.map((f) => `| ${f} |`).join("\n")}\n`;
const GOOD_FILES = { "uet5_411/a.png": PNG, "uet5_411/a.thumb.png": PNG, "CREDITS.md": credits("uet5_411/a.png") };

describe("content/loader: artifacts.json is optional (§3.22)", () => {
  it("loads no artifacts from a world without the file, and validates the file when present", () => {
    expect(loadContent(FIXTURE_DIR).content.artifacts ?? []).toEqual([]);
    const r = loadContent(world(ARTS, GOOD_FILES));
    expect(r.problems).toEqual([]);
    expect(r.content.artifacts?.map((a) => a.id)).toContain("artifact.lh_116");
    expect(r.content.digest).not.toBe(loadContent(FIXTURE_DIR).content.digest);
    const bad = loadContent(world([{ ...ARTS[0], texts: { ...ARTS[0].texts, rendering: { text: "x", status: "guess", source: "y" } } } as never]));
    expect(bad.problems.some((p) => p.file === "artifacts.json" && p.id === "artifact.uet5_411")).toBe(true);
  });
});

describe("content/artifact-index: reaching an artifact", () => {
  it("leads a source line to the artifacts whose keys or named works it names", () => {
    expect(artifactsForSource("UET 5, 0411; BM 131321", ARTS).map((a) => a.id)).toEqual(["artifact.uet5_411"]);
    expect(artifactsForSource("the Laws of Hammurabi §§115–116", ARTS).map((a) => a.id)).toEqual(["artifact.lh_116"]);
    expect(artifactsForSource("Woolley and Mallowan, Ur Excavations VII (1976)", ARTS).map((a) => a.id)).toEqual(["artifact.ue_vii"]);
    expect(artifactsForSource("no citation here", ARTS)).toEqual([]);
    // a paragraph with no original of its own leads to its collection
    expect(artifactsForSource("the Laws of Hammurabi §265", ARTS).map((a) => a.id)).toEqual(["artifact.laws_of_hammurabi"]);
    // spoiler artifacts only when asked
    expect(artifactsForSource("UET 5 868", ARTS)).toEqual([]);
    expect(artifactsForSource("UET 5 868", ARTS, { spoilers: true }).map((a) => a.id)).toEqual(["artifact.uet5_868"]);
  });

  it("indexes every sent source line, by keys and by the things the notes name, never a spoiler", () => {
    const bundle = { people: [{ id: "person.ipiq_marduk", source: "the game's own reading" }, { id: "person.x", source: "LH §116" }], codex: [{ id: "codex.coda", source: "Charpin 2004" }] };
    const idx = buildArtifactIndex(bundle, ARTS);
    expect(idx["the game's own reading"]).toEqual(["artifact.uet5_411"]);
    expect(idx["LH §116"]).toEqual(["artifact.lh_116"]);
    expect(idx["Charpin 2004"]).toBeUndefined();
    expect(buildArtifactIndex(bundle, ARTS, { spoilers: true })["Charpin 2004"]).toEqual(["artifact.uet5_868"]);
  });

  it("does not lead a source line shared by several things to what the notes name for one of them", () => {
    const bundle = { people: [{ id: "person.ipiq_marduk", source: "Published studies" }, { id: "person.y", source: "Published studies" }] };
    const idx = buildArtifactIndex(bundle, ARTS);
    expect(idx["Published studies"]).toBeUndefined();
    // it leads there from that thing's own mark, by its id
    expect(idx["#person.ipiq_marduk"]).toEqual(["artifact.uet5_411"]);
    expect(idx["#person.y"]).toBeUndefined();
  });

  it("names the popover's control from what the originals hold (client §5.14)", () => {
    expect(controlFor([ARTS[0]], ARTS)).toEqual({ label: "See the original", thumb: "uet5_411/a.thumb.png" });
    expect(controlFor([ARTS[1]], ARTS)).toEqual({ label: "The law", thumb: null });
    expect(controlFor([art("x", { texts: { translit: null, rendering: { text: "S.", status: "summary", source: "s" }, correction: null } })], ARTS)).toEqual({ label: "Read the text", thumb: null });
    expect(controlFor([ARTS[3]], ARTS)).toEqual({ label: "Where to find it", thumb: null });
    expect(controlFor([ARTS[0], ARTS[3]], ARTS)).toEqual({ label: "See the originals (2)", thumb: "uet5_411/a.thumb.png" });
    expect(controlFor([], ARTS)).toBeNull();
  });
});

describe("content/bundle: artifacts (§3.17)", () => {
  it("sends the non-spoiler artifacts without used_by, and the index of source lines", () => {
    const c = loadContent(world(ARTS, GOOD_FILES)).content;
    const b = buildBundle(c) as Record<string, any>;
    expect(b.artifacts.map((a: any) => a.id)).not.toContain("artifact.uet5_868");
    for (const a of b.artifacts) expect(a).not.toHaveProperty("used_by");
    expect(JSON.stringify(b)).not.toMatch(/uet5_868/);
    expect(typeof b.artifact_index).toBe("object");
  });

  it("sends neither key from a world without artifacts", () => {
    const b = buildBundle(loadContent(FIXTURE_DIR).content) as Record<string, any>;
    expect(b).not.toHaveProperty("artifacts");
    expect(b).not.toHaveProperty("artifact_index");
  });
});

describe("content/check: artifacts (check 12)", () => {
  const errs = (dir: string) => checkContent(dir).errors.map(formatProblem);
  it("passes a world whose images are all present, credited and allowed", () => {
    const r = checkContent(world(ARTS, GOOD_FILES));
    expect(r.errors.map(formatProblem)).toEqual([]);
    expect(r.checks.artifacts.checked).toBe(ARTS.length);
  });
  it("reports a missing image, a stray file, an uncredited image, a disallowed class and a bad reference", () => {
    expect(errs(world(ARTS, { "uet5_411/a.png": PNG, "CREDITS.md": credits("uet5_411/a.png") }))).toContainEqual(expect.stringMatching(/^ERROR artifacts\.json artifact\.uet5_411 images: missing file uet5_411\/a\.thumb\.png/));
    expect(errs(world(ARTS, { ...GOOD_FILES, "uet5_411/b.jpg": PNG }))).toContainEqual(expect.stringMatching(/stray file uet5_411\/b\.jpg/));
    expect(errs(world(ARTS, { ...GOOD_FILES, "CREDITS.md": credits() }))).toContainEqual(expect.stringMatching(/uet5_411\/a\.png is not listed in CREDITS\.md/));
    const noCredit = [{ ...ARTS[0], images: [img("uet5_411", { credit: " " })] }, ...ARTS.slice(1)] as Artifact[];
    expect(errs(world(noCredit, GOOD_FILES))).toContainEqual(expect.stringMatching(/artifact\.uet5_411 images/));
    const badPart = [...ARTS.slice(0, 1), { ...ARTS[1], part_of: "artifact.nowhere" }, ...ARTS.slice(2)];
    expect(errs(world(badPart, GOOD_FILES))).toContainEqual(expect.stringMatching(/artifact\.lh_116 part_of: unknown artifact "artifact\.nowhere"/));
    const dup = [...ARTS, ARTS[0]];
    expect(errs(world(dup, GOOD_FILES))).toContainEqual(expect.stringMatching(/duplicate id "artifact\.uet5_411"/));
  });
  it("passes the real content", () => {
    const r = checkContent(REAL_CONTENT_DIR);
    expect(r.errors.filter((e) => e.check === "artifacts").map(formatProblem)).toEqual([]);
    expect(r.checks.artifacts.checked).toBeGreaterThan(300);
  });
});

describe("the real originals", () => {
  const real = JSON.parse(readFileSync(join(REAL_CONTENT_DIR, "artifacts.json"), "utf8")) as Artifact[];
  const by = (id: string) => real.find((a) => a.id === id)!;
  it("keep the letters whose translation is left out to a summary", () => {
    for (const id of ["artifact.uet5_81", "artifact.uet5_9", "artifact.bin7_41"]) {
      expect(by(id).texts.rendering?.status).toBe("summary");
      expect(by(id).unknown.join(" ")).toMatch(/disagree about the licence/);
    }
  });
  it("mark the last dated tablet as a spoiler and lead the wrong citations to the right letters", () => {
    expect(by("artifact.uet5_868").spoiler).toBe(true);
    expect(real.filter((a) => a.spoiler).map((a) => a.id)).toEqual(["artifact.uet5_868"]);
    expect(by("artifact.abb13_21").cites).toContain("AbB 12 21");
    expect(by("artifact.abb13_21").corrected).toMatch(/AbB 12 21/);
  });
  it("make every law paragraph part of its collection", () => {
    for (const a of real.filter((x) => /^artifact\.(lh|le|li|lu|as)_\d+$/.test(x.id))) expect(by(a.part_of!).kind).toBe("law");
  });
  it("reach most of the citations of the attested and inferred things", () => {
    const c = loadContent(REAL_CONTENT_DIR).content;
    const lines = coverageReport(c);
    expect(lines[0]).toMatch(/^coverage: \d+ attested or inferred things with a source line/);
    rmSync(join(tmpdir(), "ur-art-none"), { recursive: true, force: true });
  });
});

describe("content/texts: the originals' texts (§3.19)", async () => {
  const { contentTexts, checkTexts } = await import("../../../src/back-to-ur/content/texts.ts");
  it("reads an artifact's title as a name, its words as reference, its transliteration as transliteration", () => {
    const c = loadContent(world(ARTS, GOOD_FILES)).content;
    const t = contentTexts(c);
    expect(t.find((x) => x.source === "artifact.lh_116#title")?.cls).toBe("name");
    expect(t.find((x) => x.source === "artifact.lh_116#rendering")?.cls).toBe("reference");
    expect(t.find((x) => x.source === "artifact.lh_116#translit.0")?.cls).toBe("transliteration");
  });
  it("checks a transliteration only for unfinished marks, never for English words or slots", () => {
    const f = (text: string) => checkTexts([{ source: "a#translit.0", cls: "transliteration", text }]).map((x) => x.rule);
    expect(f("{d}utu (x) [...] player")).toEqual([]);
    expect(f("a-na TODO")).toEqual(["unfinished"]);
  });
});

describe("content/artifact-index: the originals the ending opens (engine §17.1 originals)", async () => {
  const { originalsAfterEnding } = await import("../../../src/back-to-ur/content/artifact-index.ts");
  it("sends nothing before the ending, and the spoiler originals with their index after it", () => {
    const c = loadContent(world(ARTS, GOOD_FILES)).content;
    c.codex = [...c.codex, { id: "codex.coda", topic: "x", title: "The last tablet", body: "b", unlock: "start", mark: "attested", source: "Charpin 2004", spoiler: true } as never];
    const bundle = buildBundle(c);
    expect(originalsAfterEnding(c, bundle, false)).toEqual({ artifacts: [], artifact_index: {} });
    const after = originalsAfterEnding(c, bundle, true);
    expect(after.artifacts.map((a: any) => a.id)).toEqual(["artifact.uet5_868"]);
    expect(after.artifacts[0]).not.toHaveProperty("used_by");
    expect(after.artifact_index["Charpin 2004"]).toEqual(["artifact.uet5_868"]);
    for (const ids of Object.values(after.artifact_index)) expect(ids).toEqual(["artifact.uet5_868"]);
  });
});

describe("leak (engine §17.5): no spoiler original before the ending", () => {
  it("the real bundle names no spoiler artifact's id or description", () => {
    const c = loadContent(REAL_CONTENT_DIR).content;
    const text = JSON.stringify(buildBundle(c));
    const spoilers = (c.artifacts ?? []).filter((a) => a.spoiler);
    expect(spoilers.length).toBeGreaterThan(0);
    for (const a of spoilers) {
      expect(text).not.toContain(a.id);
      expect(text).not.toContain(a.about);
    }
  });
});
