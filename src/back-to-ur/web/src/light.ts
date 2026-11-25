// Light by watch (docs/client/README.md §2.6) and the drawing of season tags and weather (§2.7).
// The client draws what the view says; it never decides weather. Pure.

import { mix, tok, type Colour } from "./palette.ts";

export type WatchId = "dawn" | "morning" | "midday" | "afternoon" | "evening" | "night";
export type Blend = "multiply" | "soft-light" | "screen" | "color";

export interface GradePass { colour: Colour; blend: Blend; strength: number }

export interface Grade {
  /** the first (or only) pass, as the table row names it */
  colour: Colour;
  blend: Blend;
  strength: number;
  /** every full-screen fill in order; lamp glows are drawn after all of them */
  passes: GradePass[];
  /** desaturation strength (midday −15 %) */
  desaturate: number;
  /** extra darkening (heavy rain 10 %) */
  darken: number;
  /** night only: a radial vignette, `inner` strength at the centre rising to `outer` at the frame edges */
  vignette: { colour: Colour; blend: Blend; inner: number; outer: number } | null;
}

export function gradeFor(watch: string, weatherKind: string): Grade {
  const darken = weatherKind === "heavy_rain" ? 0.1 : 0;
  const g = (colour: Colour, blend: Blend, strength: number, desaturate = 0, more: GradePass[] = []): Grade =>
    ({ colour, blend, strength, passes: [{ colour, blend, strength }, ...more], desaturate, darken, vignette: null });
  switch (watch) {
    case "dawn": return g(tok("dawn"), "multiply", 0.35);
    case "morning": return g(tok("wool-cream"), "soft-light", 0.1);
    case "midday": return g(tok("wool-cream"), "screen", 0.12, 0.15);
    case "afternoon": return g(tok("ochre"), "soft-light", 0.15);
    case "evening": return g(mix(tok("madder"), tok("night"), 0.5), "multiply", 0.3);
    // night: moon (color) shifts the hue to blue and drains warmth, night (multiply) darkens, a
    // night vignette falls off toward the edges; lamps are drawn after all three
    default: return { ...g(tok("moon"), "color", 0.9, 0, [{ colour: tok("moon"), blend: "multiply", strength: 0.45 }]), vignette: { colour: tok("night"), blend: "multiply", inner: 0.3, outer: 0.7 } };
  }
}

/** Wall shadow offset at zoom 1, or null at night. */
export function shadowOffset(watch: string): { dx: number; dy: number } | null {
  switch (watch) {
    case "dawn": return { dx: -12, dy: 0 };
    case "morning": return { dx: -8, dy: 0 };
    case "midday": return { dx: 0, dy: 2 };
    case "afternoon": return { dx: 8, dy: 0 };
    case "evening": return { dx: 14, dy: 0 };
    default: return null;
  }
}

/** Mist is derived by the client: dawn only, in months tagged rains or flood, when clear or cloud. */
export function mistOn(watch: string, tags: readonly string[], kind: string): boolean {
  return watch === "dawn" && (tags.includes("rains") || tags.includes("flood")) && (kind === "clear" || kind === "cloud");
}

export const lampsLit = (watch: string) => watch === "evening" || watch === "night";
export const isDaylight = (watch: string) => watch !== "night";

export type FieldStage = "ploughed" | "sprouts" | "green_low" | "green_tall" | "gold" | "harvest" | "stubble" | "fallow";

export interface SeasonState {
  month: number;
  tags: ReadonlySet<string>;
  /** months since month viii of Samsu-iluna 10 (the game's start) */
  monthsSince: number;
  field: FieldStage;
  /** lanes are mud (rains, mud tags, or rain falling now) */
  mud: boolean;
  /** puddles lie in the lanes */
  puddles: boolean;
  /** summer: pale ground, dust drifts */
  dusty: boolean;
  water: "low" | "normal" | "brimming";
  flood: boolean;
  reeds: "green" | "dry" | "cut";
  dates: "none" | "green" | "ripe";
  /** demolition gangs on the wall (months viii-x of Si 10; invented, world calendar.md) */
  demolition: boolean;
  /** 0 = fresh pale scars, 1 = weathered to mudbrick-shade */
  scarAge: number;
  /** rain gullies on the rampart */
  gullies: boolean;
  /** grain or dates drying on roofs */
  drying: boolean;
  /** green tufts on open ground */
  greenTufts: boolean;
  /** people wear cloaks */
  cloaks: boolean;
  /** the cache key part that changes the ground drawing */
  key: string;
}

export interface SeasonInput {
  month: number;
  year: number;
  tags: readonly string[];
  weather: { kind: string; rain: boolean };
}

export function seasonOf(t: SeasonInput): SeasonState {
  const tags = new Set(t.tags);
  const m = t.month;
  const monthsSince = Math.max(0, (t.year - 10) * 12 + (m - 8));
  let field: FieldStage = "fallow";
  if (tags.has("sowing")) field = "ploughed";
  else if (tags.has("harvest")) field = "harvest";
  else if (tags.has("gold")) field = "gold";
  else if (tags.has("stubble")) field = "stubble";
  else if (tags.has("green")) field = "green_tall";
  else if (tags.has("rains") || tags.has("mud")) field = m === 9 ? "sprouts" : "green_low";
  else if (tags.has("dust") || tags.has("glare") || tags.has("date-harvest") || tags.has("heat")) field = "fallow";
  const rainingNow = t.weather.rain || t.weather.kind === "rain" || t.weather.kind === "heavy_rain";
  const mud = tags.has("mud") || tags.has("rains") || rainingNow;
  const dusty = tags.has("dust") || tags.has("glare") || tags.has("heat");
  const water = tags.has("flood") || m === 1 || m === 2 ? "brimming" : dusty || tags.has("date-harvest") ? "low" : "normal";
  const reeds = tags.has("sowing") ? "cut" : dusty || tags.has("date-harvest") || tags.has("stubble") ? "dry" : "green";
  const dates = m === 5 ? "green" : m === 6 || m === 7 ? "ripe" : "none";
  const demolition = monthsSince <= 2 && t.year === 10;
  const scarAge = Math.min(1, Math.floor(monthsSince / 2) / 6);
  const gullies = monthsSince >= 1 || tags.has("rains");
  const drying = dusty || tags.has("date-harvest");
  const greenTufts = m >= 11 || m <= 2;
  const cloaks = tags.has("cold");
  const puddles = mud || tags.has("first-rains");
  const st: Omit<SeasonState, "key"> = {
    month: m, tags, monthsSince, field, mud, puddles, dusty, water, flood: tags.has("flood"), reeds, dates,
    demolition, scarAge, gullies, drying, greenTufts, cloaks,
  };
  const key = [m, monthsSince, field, mud, puddles, dusty, water, st.flood, reeds, dates, demolition, scarAge, gullies, drying].join("|");
  return { ...st, key };
}
