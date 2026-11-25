// The game calendar (docs/engine/README.md §5.1). Pure arithmetic on day numbers.

export const WATCHES = ["dawn", "morning", "midday", "afternoon", "evening", "night"] as const;
export type Watch = (typeof WATCHES)[number];
export const MOMENTS_PER_WATCH = 6;
export const MOMENTS_PER_DAY = MOMENTS_PER_WATCH * WATCHES.length;
export const DAYS_PER_MONTH = 4;
/** Day watches: dawn to afternoon (festival attendance, work). */
export const DAY_WATCHES: readonly Watch[] = ["dawn", "morning", "midday", "afternoon"];

export interface CalendarDate {
  /** Samsu-iluna regnal year. */
  year: number;
  /** Month number 1-12. */
  month: number;
  /** Playable day 1-4. */
  day: number;
}

/** §5.1: with k = 7 + d // 4: month = k % 12 + 1, year = 10 + k // 12, day = d % 4 + 1. */
export function dateOfDay(d: number): CalendarDate {
  const k = 7 + Math.floor(d / DAYS_PER_MONTH);
  return { year: 10 + Math.floor(k / 12), month: (k % 12) + 1, day: (d % DAYS_PER_MONTH) + 1 };
}

export function dayOfDate(date: CalendarDate): number {
  const k = (date.year - 10) * 12 + (date.month - 1);
  return (k - 7) * DAYS_PER_MONTH + (date.day - 1);
}

/** Index of the month of day d, counted from month VIII of Si 10 (0) to month III of Si 12 (19). */
export const monthIndex = (d: number) => Math.floor(d / DAYS_PER_MONTH);

/** Content id of a month: month.si10_08. */
export const monthId = (year: number, month: number) => `month.si${year}_${String(month).padStart(2, "0")}`;

export const monthIdOfDay = (d: number) => {
  const { year, month } = dateOfDay(d);
  return monthId(year, month);
};

/** Playable day 1-4 → the written day on tablets and in the view: 1, 8, 15, 22. */
export function writtenDay(day: number): number {
  return [1, 8, 15, 22][day - 1];
}

/** A game day as a written date, "8/IX/Si 10" (§17.2 labels). */
export function dateLabel(day: number): string {
  const d = dateOfDay(day);
  return `${writtenDay(d.day)}/${romanMonth(d.month)}/Si ${d.year}`;
}

/** Written day of the month (content, tablets) → playable day 1-4 (§3 "Days written in content"). */
export function playableDay(w: number): number {
  if (w <= 1) return 1;
  if (w <= 8) return 2;
  if (w <= 15) return 3;
  return 4;
}

export function watchIndex(w: Watch): number {
  return WATCHES.indexOf(w);
}

/** Absolute time t = d·36 + watch·6 + moment. */
export function absoluteTime(day: number, watch: Watch, moment: number): number {
  return day * MOMENTS_PER_DAY + watchIndex(watch) * MOMENTS_PER_WATCH + moment;
}

export function splitTime(t: number): { day: number; watch: Watch; moment: number } {
  const day = Math.floor(t / MOMENTS_PER_DAY);
  const rem = t - day * MOMENTS_PER_DAY;
  return { day, watch: WATCHES[Math.floor(rem / MOMENTS_PER_WATCH)], moment: rem % MOMENTS_PER_WATCH };
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
export const romanMonth = (m: number) => ROMAN[m - 1];

/** "1/VIII/Si 10": the written date of a day, as the world writes dates. */
export function dayLabel(d: number): string {
  const { year, month, day } = dateOfDay(d);
  return `${writtenDay(day)}/${romanMonth(month)}/Si ${year}`;
}

/** Samsu-iluna-equivalent (year, month) ordering, for comparing tablet dates with the edict (§9.6). */
export function siEquivalentBefore(a: { year: number; month: number }, b: { year: number; month: number }): boolean {
  return a.year < b.year || (a.year === b.year && a.month < b.month);
}

/** The edict date used for comparisons: III/1, Si 8 (§9.6). */
export const EDICT_DATE = { year: 8, month: 3 } as const;
