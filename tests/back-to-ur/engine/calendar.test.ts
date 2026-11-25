import { describe, expect, it } from "vitest";
import {
  WATCHES,
  MOMENTS_PER_WATCH,
  MOMENTS_PER_DAY,
  dateOfDay,
  dayOfDate,
  monthId,
  monthIndex,
  writtenDay,
  playableDay,
  absoluteTime,
  splitTime,
  dayLabel,
  romanMonth,
  siEquivalentBefore,
} from "../../../src/back-to-ur/engine/calendar.ts";

describe("engine/calendar (§5.1)", () => {
  it("has six watches of six moments; 36 moments a day", () => {
    expect(WATCHES).toEqual(["dawn", "morning", "midday", "afternoon", "evening", "night"]);
    expect(MOMENTS_PER_WATCH).toBe(6);
    expect(MOMENTS_PER_DAY).toBe(36);
  });

  it("day 0 = VIII/1/Si 10; day 20 = I/1/Si 11; day 68 = I/1/Si 12", () => {
    expect(dateOfDay(0)).toEqual({ year: 10, month: 8, day: 1 });
    expect(dateOfDay(3)).toEqual({ year: 10, month: 8, day: 4 });
    expect(dateOfDay(4)).toEqual({ year: 10, month: 9, day: 1 });
    expect(dateOfDay(19)).toEqual({ year: 10, month: 12, day: 4 });
    expect(dateOfDay(20)).toEqual({ year: 11, month: 1, day: 1 });
    expect(dateOfDay(68)).toEqual({ year: 12, month: 1, day: 1 });
    expect(dateOfDay(79)).toEqual({ year: 12, month: 3, day: 4 });
  });

  it("inverts the day number", () => {
    for (let d = 0; d < 80; d++) expect(dayOfDate(dateOfDay(d))).toBe(d);
  });

  it("names months as month.si<YY>_<MM>, indexed from VIII Si 10", () => {
    expect(monthId(10, 8)).toBe("month.si10_08");
    expect(monthId(12, 3)).toBe("month.si12_03");
    expect(monthIndex(0)).toBe(0);
    expect(monthIndex(4)).toBe(1);
    expect(monthIndex(79)).toBe(19);
  });

  it("maps playable days to written days 1, 8, 15, 22 and back (§3, §5.1)", () => {
    expect([1, 2, 3, 4].map(writtenDay)).toEqual([1, 8, 15, 22]);
    expect(playableDay(1)).toBe(1);
    expect(playableDay(2)).toBe(2);
    expect(playableDay(8)).toBe(2);
    expect(playableDay(9)).toBe(3);
    expect(playableDay(15)).toBe(3);
    expect(playableDay(16)).toBe(4);
    expect(playableDay(30)).toBe(4);
  });

  it("computes absolute time t = d·36 + watch·6 + moment", () => {
    expect(absoluteTime(0, "dawn", 0)).toBe(0);
    expect(absoluteTime(1, "morning", 2)).toBe(36 + 6 + 2);
    expect(splitTime(36 + 6 + 2)).toEqual({ day: 1, watch: "morning", moment: 2 });
    expect(splitTime(35)).toEqual({ day: 0, watch: "night", moment: 5 });
  });

  it("labels days as written dates", () => {
    expect(romanMonth(8)).toBe("VIII");
    expect(dayLabel(0)).toBe("1/VIII/Si 10");
    expect(dayLabel(2)).toBe("15/VIII/Si 10");
    expect(dayLabel(68)).toBe("1/I/Si 12");
  });

  it("compares Samsu-iluna-equivalent dates with the edict date III/Si 8 (§9.6)", () => {
    expect(siEquivalentBefore({ year: 7, month: 11 }, { year: 8, month: 3 })).toBe(true);
    expect(siEquivalentBefore({ year: 8, month: 2 }, { year: 8, month: 3 })).toBe(true);
    expect(siEquivalentBefore({ year: 8, month: 3 }, { year: 8, month: 3 })).toBe(false);
    expect(siEquivalentBefore({ year: 9, month: 1 }, { year: 8, month: 3 })).toBe(false);
  });
});
