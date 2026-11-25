// Light by watch (§2.6), season tags and weather (§2.7). Pure tables.
import { describe, expect, it } from "vitest";
import { gradeFor, shadowOffset, mistOn, seasonOf } from "../../../src/back-to-ur/web/src/light.ts";
import { tok, mix } from "../../../src/back-to-ur/web/src/palette.ts";

describe("grades (§2.6)", () => {
  it("matches the watch table", () => {
    expect(gradeFor("dawn", "clear")).toMatchObject({ colour: tok("dawn"), blend: "multiply", strength: 0.35 });
    expect(gradeFor("morning", "clear")).toMatchObject({ colour: tok("wool-cream"), blend: "soft-light", strength: 0.1 });
    expect(gradeFor("midday", "clear")).toMatchObject({ colour: tok("wool-cream"), blend: "screen", strength: 0.12, desaturate: 0.15 });
    expect(gradeFor("afternoon", "clear")).toMatchObject({ colour: tok("ochre"), blend: "soft-light", strength: 0.15 });
    expect(gradeFor("evening", "clear")).toMatchObject({ colour: mix(tok("madder"), tok("night"), 0.5), blend: "multiply", strength: 0.3 });
  });
  it("night is three passes so it reads as blue moonlight: moon color 90 %, moon multiply 45 %, then a night vignette 30 % to 70 %", () => {
    const n = gradeFor("night", "clear");
    expect(n.passes).toEqual([
      { colour: tok("moon"), blend: "color", strength: 0.9 },
      { colour: tok("moon"), blend: "multiply", strength: 0.45 },
    ]);
    expect(n.vignette).toEqual({ colour: tok("night"), blend: "multiply", inner: 0.3, outer: 0.7 });
    // every other watch is one pass, the table row itself, and no vignette
    expect(gradeFor("evening", "clear").passes).toEqual([{ colour: mix(tok("madder"), tok("night"), 0.5), blend: "multiply", strength: 0.3 }]);
    expect(gradeFor("evening", "clear").vignette).toBeNull();
  });
  it("moon is a palette token (#2A3A66)", () => {
    expect(tok("moon").css().toLowerCase()).toMatch(/2a3a66|42, ?58, ?102/);
  });
  it("heavy rain darkens the grade by 10 %", () => {
    expect(gradeFor("morning", "heavy_rain").darken).toBeCloseTo(0.1);
    expect(gradeFor("morning", "rain").darken).toBe(0);
  });
  it("shadow offsets by watch at zoom 1", () => {
    expect(shadowOffset("dawn")).toEqual({ dx: -12, dy: 0 });
    expect(shadowOffset("morning")).toEqual({ dx: -8, dy: 0 });
    expect(shadowOffset("midday")).toEqual({ dx: 0, dy: 2 });
    expect(shadowOffset("afternoon")).toEqual({ dx: 8, dy: 0 });
    expect(shadowOffset("evening")).toEqual({ dx: 14, dy: 0 });
    expect(shadowOffset("night")).toBeNull();
  });
});

describe("mist and seasons (§2.7)", () => {
  it("mist: dawn only, months tagged rains or flood, weather clear or cloud", () => {
    expect(mistOn("dawn", ["rains", "mud"], "clear")).toBe(true);
    expect(mistOn("dawn", ["flood"], "cloud")).toBe(true);
    expect(mistOn("morning", ["rains"], "clear")).toBe(false);
    expect(mistOn("dawn", ["dust"], "clear")).toBe(false);
    expect(mistOn("dawn", ["rains"], "rain")).toBe(false);
  });
  it("reads each month's tags into what is drawn", () => {
    const s8 = seasonOf({ month: 8, year: 10, tags: ["sowing", "first-rains"], weather: { kind: "clear", rain: false } });
    expect(s8.field).toBe("ploughed");
    expect(s8.reeds).toBe("cut");
    expect(s8.demolition).toBe(true);
    expect(s8.puddles).toBe(true);
    expect(s8.mud).toBe(false);
    const s10 = seasonOf({ month: 10, year: 10, tags: ["rains", "mud", "cold"], weather: { kind: "rain", rain: true } });
    expect([s10.field, s10.mud, s10.cloaks, s10.water]).toEqual(["green_low", true, true, "normal"]);
    expect(seasonOf({ month: 12, year: 10, tags: ["rains", "green"], weather: { kind: "clear", rain: false } }).field).toBe("green_tall");
    const s1 = seasonOf({ month: 1, year: 11, tags: ["flood", "gold"], weather: { kind: "clear", rain: false } });
    expect([s1.field, s1.flood, s1.water, s1.monthsSince]).toEqual(["gold", true, "brimming", 5]);
    // the field stage follows the tag, not the month number (calendar.md: i flood, gold; ii flood, harvest)
    const s2 = seasonOf({ month: 2, year: 11, tags: ["flood", "harvest"], weather: { kind: "clear", rain: false } });
    expect(s2.field).toBe("harvest");
    expect(seasonOf({ month: 2, year: 11, tags: ["gold"], weather: { kind: "clear", rain: false } }).field).toBe("gold");
    expect(seasonOf({ month: 3, year: 11, tags: ["stubble", "heat"], weather: { kind: "clear", rain: false } }).field).toBe("stubble");
    const s5 = seasonOf({ month: 5, year: 11, tags: ["dust", "glare"], weather: { kind: "dust", rain: false } });
    expect([s5.field, s5.water, s5.dusty, s5.dates, s5.reeds]).toEqual(["fallow", "low", true, "green", "dry"]);
    expect(seasonOf({ month: 7, year: 11, tags: ["date-harvest"], weather: { kind: "clear", rain: false } }).dates).toBe("ripe");
    expect(seasonOf({ month: 12, year: 10, tags: ["rains", "green"], weather: { kind: "clear", rain: false } }).demolition).toBe(false);
  });
});
