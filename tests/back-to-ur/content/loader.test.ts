import { describe, expect, it } from "vitest";
import { resolveSignName, glyphFor, CUNEIFORM_MIN, CUNEIFORM_MAX } from "../../../src/back-to-ur/content/unicode.ts";
import { loadContent, contentDigest } from "../../../src/back-to-ur/content/loader.ts";
import { FIXTURE_DIR } from "../helpers.ts";

describe("content/unicode: official Unicode 16.0 names (§3.7)", () => {
  it("resolves sign names to code points in the cuneiform blocks", () => {
    expect(resolveSignName("CUNEIFORM SIGN KU3")).toBe(0x121ac);
    expect(resolveSignName("CUNEIFORM SIGN DUN3")).toBe(0x12085);
    expect(resolveSignName("CUNEIFORM SIGN UD TIMES U PLUS U PLUS U")).toBe(0x12317);
    expect(resolveSignName("CUNEIFORM NUMERIC SIGN ONE GESH2")).toBe(0x12415);
    expect(CUNEIFORM_MIN).toBe(0x12000);
    expect(CUNEIFORM_MAX).toBe(0x1254f);
  });

  it("returns null for names that do not exist", () => {
    expect(resolveSignName("CUNEIFORM SIGN KISHIB")).toBeNull();
  });

  it("builds a glyph string from several names, refusing names outside the block", () => {
    expect(glyphFor(["CUNEIFORM SIGN KU3"])).toEqual({ glyph: "\u{121AC}", errors: [] });
    const r = glyphFor(["LATIN CAPITAL LETTER A"]);
    expect(r.errors[0]).toMatch(/outside U\+12000–U\+1254F/);
    expect(glyphFor(["CUNEIFORM SIGN NOPE"]).errors[0]).toMatch(/does not resolve/);
  });
});

describe("content/loader", () => {
  it("loads every content file of the fixture world", () => {
    const { content, problems } = loadContent(FIXTURE_DIR);
    expect(problems).toEqual([]);
    expect(content.districts.map((d) => d.id)).toEqual(["district.karum", "district.old_quarter"]);
    expect(content.scenario.player.name).toBe("Nūr-Sîn");
    expect(content.months.length).toBe(20);
    expect(content.glyphs["sign.ku3"]).toBe("\u{121AC}");
    expect(content.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it("digests canonically: the same content gives the same digest", () => {
    const a = loadContent(FIXTURE_DIR).content;
    const b = loadContent(FIXTURE_DIR).content;
    expect(a.digest).toBe(b.digest);
    expect(contentDigest({ a: 1, b: [2] })).toBe(contentDigest({ b: [2], a: 1 }));
    expect(contentDigest({ a: 1 })).not.toBe(contentDigest({ a: 2 }));
  });

  it("reports unreadable files instead of throwing", () => {
    const { problems } = loadContent("/nonexistent/dir");
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0].message).toMatch(/missing|cannot read/);
  });
});
