// System: calendar and weather (docs/engine/README.md §5.1–5.3).
// Dawn slot 1: day_began, and month_began / year_began on rollover. Dawn slot 2: the day's weather.

import { dateOfDay, dayLabel, monthIdOfDay, MOMENTS_PER_DAY, romanMonth } from "../calendar.ts";
import { emit, rngFor, type Ctx } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { registerAfterAction, registerDawnHook } from "../registry.ts";
import type { GameState } from "../types/state.ts";
import type { Month } from "../types/content.ts";

export const currentDay = (s: GameState) => Math.floor(s.t / MOMENTS_PER_DAY);

/** The content month of a day (undefined past the twenty defined months). */
export function monthOf(ctx: Ctx, day: number): Month | undefined {
  return ctx.idx.months.get(monthIdOfDay(day));
}

const NO_WEATHER = { rain_bp: 0, cold: false, hot: false, flood: false, dust: false };

/** Draw the weather of a day (§5.3): rain on weather/<d>; kind on weather/<d>/kind (always drawn). */
export function drawWeather(ctx: Ctx, day: number): GameState["weather"] {
  const w = monthOf(ctx, day)?.weather ?? NO_WEATHER;
  const rain = rngFor(ctx, `weather/${day}`).chance(w.rain_bp);
  const w2 = rngFor(ctx, `weather/${day}/kind`).below(10000);
  let kind: GameState["weather"]["kind"];
  if (rain) kind = w2 < 2500 ? "heavy_rain" : "rain";
  else if (w.dust && w2 < 2000) kind = "dust";
  else if (w2 < (w.cold ? 2500 : 1500)) kind = "wind";
  else if (w2 < (w.rain_bp >= 1000 ? 6000 : 4000)) kind = "cloud";
  else kind = "clear";
  return { day, rain, kind };
}

const WEATHER_TEXT: Record<GameState["weather"]["kind"], string> = {
  heavy_rain: "Heavy rain falls.",
  rain: "Rain falls.",
  dust: "Dust hangs in the air.",
  wind: "A wind blows.",
  cloud: "The sky is clouded.",
  clear: "The sky is clear.",
};

registerDawnHook("rollover", {
  name: "calendar.rollover",
  run(ctx) {
    const day = currentDay(ctx.state);
    const date = dateOfDay(day);
    if (day > 0 && date.day === 1) {
      if (date.month === 1) emit(ctx, "year_began", `The year changes: year ${date.year} of Samsu-iluna.`, { year: date.year });
      const m = monthOf(ctx, day);
      emit(ctx, "month_began", `Month ${romanMonth(date.month)}${m ? `, ${m.name}` : ""}, begins.`, { month: date.month, year: date.year });
    }
    emit(ctx, "day_began", `Dawn, ${dayLabel(day)}.`, { year: date.year, month: date.month, day: date.day });
  },
});

registerDawnHook("weather", {
  name: "calendar.weather",
  run(ctx) {
    const day = currentDay(ctx.state);
    ctx.state.weather = drawWeather(ctx, day);
    const w = ctx.state.weather;
    emit(ctx, "weather", WEATHER_TEXT[w.kind], { rain: w.rain, kind: w.kind });
    if (w.rain && ctx.state.player.place === ctx.state.player.home) fireTrigger(ctx, "first_rain");
  },
});

// §16 first_rain: the first rain day the player spends in his house (in it at a rain dawn, above,
// or entering it on a rain day).
registerAfterAction({
  name: "calendar.first_rain",
  run(ctx) {
    const s = ctx.state;
    if (s.weather.rain && s.weather.day === currentDay(s) && s.player.place === s.player.home) fireTrigger(ctx, "first_rain");
  },
});
