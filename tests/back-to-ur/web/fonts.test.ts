// Font coverage (docs/client/README.md §9, §11): every character in content strings is covered by
// the faces that draw text, and every resolved sign glyph by Noto Sans Cuneiform. Reads the
// vendored fonts' character maps with fontkit.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { CONTENT_DIR, WEB_DIR } from "./paths.ts";

type Face = { hasGlyphForCodePoint(cp: number): boolean };
// fontkit ships no type declarations; only `create` is used
const fontkit = createRequire(import.meta.url)("fontkit") as { create(buf: Buffer): unknown };
const FONT_DIR = join(WEB_DIR, "fonts");
const face = (file: string) => fontkit.create(readFileSync(join(FONT_DIR, file))) as unknown as Face;

/** Keys whose values are never shown to the player (ids, provenance, Unicode names). */
const HIDDEN = new Set(["id", "source", "unicode_names", "mark", "map", "schema", "$schema"]);
const hidden = (k: string) => HIDDEN.has(k) || k.endsWith("_id") || k.endsWith("_ids");

function strings(v: unknown, out: string[], key = "") {
  if (typeof v === "string") { if (!hidden(key)) out.push(v); return; }
  if (Array.isArray(v)) { for (const x of v) strings(x, out, key); return; }
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (!hidden(k)) strings(x, out, k);
}

function missing(f: Face, text: Iterable<string>): string[] {
  const miss = new Set<string>();
  for (const s of text) for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x20 || cp === 0x200d || cp === 0xfe0f) continue;
    if (!f.hasGlyphForCodePoint(cp)) miss.add(`U+${cp.toString(16).toUpperCase().padStart(4, "0")} ${ch}`);
  }
  return [...miss];
}

describe("font coverage (§9, §11)", () => {
  const text: string[] = [];
  for (const file of readdirSync(CONTENT_DIR).filter((f) => f.endsWith(".json"))) strings(JSON.parse(readFileSync(join(CONTENT_DIR, file), "utf8")), text);
  // the client's own fixed strings that carry diacritics or signs
  text.push("Mesopotamia Valley", "Ur. Month viii, year 10 of Samsu-iluna.", "Day 8 · month viii (APIN.DU₈.A) · year 10 of Samsu-iluna", "×");

  it("collects the content strings (sanity)", () => {
    expect(text.length).toBeGreaterThan(500);
    expect(text.join("")).toMatch(/[šṣṭāēīū]/);
  });

  for (const file of ["GentiumPlus-Regular.woff2", "GentiumPlus-Italic.woff2", "GentiumPlus-Bold.woff2", "GentiumBookPlus-Regular.woff2", "GentiumBookPlus-Bold.woff2"]) {
    it(`${file} covers every character in content`, () => {
      expect(missing(face(file), text)).toEqual([]);
    });
  }

  it("Noto Sans Cuneiform covers every resolved sign glyph", () => {
    const { content } = loadContent(CONTENT_DIR);
    const glyphs = Object.values(content.glyphs);
    expect(glyphs.length).toBe(content.signs.length);
    expect(missing(face("NotoSansCuneiform-Regular.woff2"), glyphs)).toEqual([]);
  });

  it("the check can fail: Gentium does not carry cuneiform", () => {
    expect(missing(face("GentiumPlus-Regular.woff2"), ["\u{12000}"])).toEqual(["U+12000 \u{12000}"]);
  });
});
