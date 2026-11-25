// Pure client core: visual randomness (§2.4), the palette (§2.2, C8) and the formatters (§5.2, §10).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fnv1a, mulberry32, variantRng } from "../../../src/back-to-ur/web/src/rng.ts";
import { TOKENS, tok, mix, alpha, isPaletteColour, assertPaletteColour, type TokenName } from "../../../src/back-to-ur/web/src/palette.ts";
import { formatSilver, formatBarley, formatDate, formatDateShort, watchWord, roman, kingName } from "../../../src/back-to-ur/web/src/text/format.ts";
import { WEB_SRC, WEB_DIR } from "./paths.ts";

describe("rng (§2.4)", () => {
  it("FNV-1a 32-bit matches reference vectors", () => {
    expect(fnv1a("")).toBe(0x811c9dc5);
    expect(fnv1a("a")).toBe(0xe40c292c);
    expect(fnv1a("foobar")).toBe(0xbf9cf968);
  });
  it("mulberry32 is deterministic, in [0,1) and seed-sensitive", () => {
    const a = mulberry32(42), b = mulberry32(42), c = mulberry32(43);
    const xs = Array.from({ length: 50 }, () => a());
    expect(xs).toEqual(Array.from({ length: 50 }, () => b()));
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(c()).not.toBe(xs[0]);
  });
  it("variantRng seeds from the string districtId:x:y:kind", () => {
    const r = variantRng("district.karum", 3, 4, "street");
    const s = mulberry32(fnv1a("district.karum:3:4:street"));
    expect(r()).toBe(s());
  });
});

const SPEC_TOKENS: Record<string, string> = {
  mudbrick: "#B9A07A", "mudbrick-shade": "#8F7656", "mudbrick-deep": "#6B5640", "mud-wet": "#6E5A45",
  "earth-trodden": "#A48B6A", dust: "#D8C49C", whitewash: "#EDE6D6", "whitewash-smoked": "#D3CBBB",
  "baked-brick": "#B0673F", "baked-brick-plum": "#8C4A3F", "baked-brick-pale": "#C9B47A", bitumen: "#1F1B19",
  "reed-dry": "#C8B273", "reed-green": "#7E8A4A", "palm-green": "#4F6B3A", "palm-trunk": "#7A5E3E",
  poplar: "#A68A5E", canal: "#4E7A7C", "canal-light": "#8FB2AE", "flood-silt": "#8C8A6A",
  "barley-green": "#8BA654", "barley-gold": "#D9B861", "wool-cream": "#EFE3C8", "wool-brown": "#9C8466",
  madder: "#9E3B2E", moon: "#2A3A66", ochre: "#C08A3E", terracotta: "#B97A4E", "clay-tablet": "#C7A27C",
  "clay-tablet-shadow": "#7A5A3E", "clay-tablet-light": "#E2C9A2", haematite: "#3A3436", copper: "#B87333",
  silver: "#C9CCD0", dawn: "#8E98A6", lamp: "#F2B55A", night: "#1E2433", ink: "#2B231C", "sky-haze": "#CBD2D3",
};

describe("palette (§2.2, C8)", () => {
  it("has exactly the spec's tokens with the spec's values", () => {
    expect(Object.keys(TOKENS).sort()).toEqual(Object.keys(SPEC_TOKENS).sort());
    for (const [k, v] of Object.entries(SPEC_TOKENS)) expect(TOKENS[k as TokenName].toUpperCase()).toBe(v);
  });
  it("builds colours only from tokens, mixes of tokens and alpha", () => {
    const m = mix(tok("mudbrick"), tok("bitumen"), 0.55);
    expect(isPaletteColour(m)).toBe(true);
    expect(isPaletteColour(alpha(m, 0.3))).toBe(true);
    expect(m.css()).toMatch(/^rgba\(\d+,\d+,\d+,1\)$/);
    expect(mix(tok("mudbrick"), tok("ink"), 0).css()).toBe(tok("mudbrick").css());
  });
  it("rejects colours not built from tokens", () => {
    expect(() => assertPaletteColour("#ff0000" as unknown)).toThrow();
    expect(() => assertPaletteColour({ r: 1, g: 2, b: 3, a: 1, css: () => "rgb(1,2,3)" })).toThrow();
    expect(() => tok("blue" as TokenName)).toThrow();
    expect(() => mix(tok("dust"), "#000" as never, 0.5)).toThrow();
  });
  it("styles/base.css mirrors every token as a custom property", () => {
    const css = readFileSync(join(WEB_DIR, "styles", "base.css"), "utf8");
    for (const [k, v] of Object.entries(SPEC_TOKENS)) {
      expect(css.toLowerCase()).toContain(`--${k}: ${v.toLowerCase()};`);
    }
  });
  it("no client source writes a colour literal outside palette.ts and the CSS token block", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) { walk(p); continue; }
        if (!/\.ts$/.test(f) || f === "palette.ts") continue;
        const text = readFileSync(p, "utf8");
        if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|\brgba?\(|\bhsla?\(/.test(text.replace(/\/\/.*$/gm, ""))) offenders.push(p);
      }
    };
    walk(WEB_SRC);
    expect(offenders).toEqual([]);
    for (const f of ["base.css", "panels.css"]) {
      const css = readFileSync(join(WEB_DIR, "styles", f), "utf8");
      const outside = css.replace(/:root\s*\{[^}]*\}/, "");
      expect(outside.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(\s*\d|\bhsla?\(/g) ?? [], f).toEqual([]);
    }
  });
});

describe("formatters (§5.2, §10)", () => {
  it("formats silver in shekels with OB fractions and grains, minas above 60 shekels", () => {
    expect(formatSilver(855)).toBe("4⅔ shekels 15 grains");
    expect(formatSilver(180)).toBe("1 shekel");
    expect(formatSilver(5760)).toBe("32 shekels");
    expect(formatSilver(90)).toBe("½ shekel");
    expect(formatSilver(30)).toBe("⅙ shekel");
    expect(formatSilver(150)).toBe("⅚ shekel");
    expect(formatSilver(60 + 180 * 2)).toBe("2⅓ shekels");
    expect(formatSilver(15)).toBe("15 grains");
    expect(formatSilver(1)).toBe("1 grain");
    expect(formatSilver(0)).toBe("no silver");
    expect(formatSilver(10800)).toBe("1 mina");
    expect(formatSilver(10800 + 180 + 20)).toBe("1 mina 1 shekel 20 grains");
    expect(formatSilver(2 * 10800 + 90)).toBe("2 minas ½ shekel");
  });
  it("formats barley in gur and sila", () => {
    expect(formatBarley(330)).toBe("1 gur 30 sila");
    expect(formatBarley(300)).toBe("1 gur");
    expect(formatBarley(45)).toBe("45 sila");
    expect(formatBarley(1)).toBe("1 sila");
  });
  it("formats the date strip from the view's written day, month and year name", () => {
    const months = [{ id: "month.si10_08", name: "APIN.DU₈.A" }];
    const time = { date_day: 8, month: 8, month_id: "month.si10_08", year: 10, king: "samsu_iluna" as const };
    expect(formatDate(time, months)).toBe("Day 8 · month viii (APIN.DU₈.A) · year 10 of Samsu-iluna");
    expect(formatDate({ ...time, month_id: "month.missing" }, months)).toBe("Day 8 · month viii · year 10 of Samsu-iluna");
    // narrow screens: the same date without the month name and king, so it fits 360 px unclipped
    expect(formatDateShort(time)).toBe("The 8th · month viii · year 10");
  });
  it("names kings, watches and roman months", () => {
    expect(kingName("rim_sin_ii")).toBe("Rīm-Sîn II");
    expect(watchWord("midday")).toBe("midday");
    expect(roman(12)).toBe("xii");
  });
});

import { vignetteSky, TITLE_SKY as TITLE_SKY_V } from "../../../src/back-to-ur/web/src/skyline.ts";

describe("§2.11 the district vignette follows the current watch and weather", () => {
  it("paints the watch's sky, with clouds only when the weather has them", () => {
    const tops = (["dawn", "morning", "midday", "afternoon", "evening", "night"] as const).map((w) => vignetteSky(w, "clear").top.css());
    expect(new Set(tops).size).toBe(6);
    expect(vignetteSky("dawn", "clear").top).toEqual(TITLE_SKY_V.top);
    expect(vignetteSky("midday", "clear").clouds).toBe(false);
    expect(vignetteSky("midday", "rain").clouds).toBe(true);
    expect(vignetteSky("night", "clear").firstLight).toBe(false);
    for (const w of ["dawn", "morning", "midday", "afternoon", "evening", "night"] as const) expect(isPaletteColour(vignetteSky(w, "clear").low)).toBe(true);
  });
});

import { placeVignette } from "../../../src/back-to-ur/web/src/ui/tableau.ts";

describe("the place card's vignette follows the current watch", () => {
  it("draws a dusk sky and a darker grade at evening, a night sky at night, the day sky by day", () => {
    const day = placeVignette("tavern", "morning"), eve = placeVignette("tavern", "evening"), night = placeVignette("tavern", "night");
    const dayBand = mix(tok("sky-haze"), tok("wool-cream"), 0.45).css();
    expect(day).toContain(dayBand);
    expect(eve).not.toContain(dayBand);
    expect(eve).toContain(mix(tok("moon"), tok("dawn"), 0.45).css());
    expect(eve).toContain("mix-blend-mode:multiply");
    expect(night).toContain(mix(tok("night"), tok("moon"), 0.45).css());
    expect(placeVignette("tavern")).toBe(day);
    for (const kind of ["temple", "chapel", "court", "field", "landing", "ruin"]) expect(placeVignette(kind, "night")).not.toContain(dayBand);
  });
});
