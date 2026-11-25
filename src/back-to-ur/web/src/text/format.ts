// Formatters (docs/client/README.md §5.2, §10): silver in shekels with Old Babylonian fractions
// and grains (180 grains to the shekel, minas above 60 shekels), barley in gur and sila, the
// written date of the top strip, watches. Pure.

import type { King } from "../../../engine/types/content.ts";
import { silverWords } from "../../../engine/money.ts";

export const GRAINS_PER_SHEKEL = 180;
export const SHEKELS_PER_MINA = 60;
export const SILA_PER_GUR = 300;

const FRACTIONS: [number, string][] = [[150, "⅚"], [120, "⅔"], [90, "½"], [60, "⅓"], [30, "⅙"]];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Silver in shekels with Old Babylonian fractions and grains; one wording with the engine's event text. */
export function formatSilver(grains: number): string {
  return silverWords(grains);
}

export function formatBarley(sila: number): string {
  const s = Math.max(0, Math.floor(sila));
  const gur = Math.floor(s / SILA_PER_GUR);
  const rest = s - gur * SILA_PER_GUR;
  const parts: string[] = [];
  if (gur) parts.push(`${gur} gur`);
  if (rest || !gur) parts.push(`${rest} sila`);
  return parts.join(" ");
}

const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"];
export const roman = (m: number) => ROMAN[m - 1] ?? String(m);

const KINGS: Record<King, string> = {
  samsu_iluna: "Samsu-iluna",
  hammurabi: "Hammurabi",
  rim_sin_i: "Rīm-Sîn I",
  iluni: "Iluni",
  rim_sin_ii: "Rīm-Sîn II",
};
export const kingName = (k: string) => KINGS[k as King] ?? k;

export const watchWord = (w: string) => w;

export interface DateParts {
  date_day: number;
  month: number;
  month_id: string;
  year: number;
  king: string;
}

/** "Day 8 · month viii (APIN.DU₈.A) · year 10 of Samsu-iluna" (§5.2). */
export function formatDate(t: DateParts, months: readonly { id: string; name: string }[]): string {
  const m = months.find((x) => x.id === t.month_id);
  const month = `month ${roman(t.month)}${m?.name ? ` (${m.name})` : ""}`;
  return `Day ${t.date_day} · ${month} · year ${t.year} of ${kingName(t.king)}`;
}

/** The date for narrow screens (§5.2, §10 360 px), a market day like the wide one: "The 8th · month viii · year 10". */
export function formatDateShort(t: DateParts): string {
  const n = t.date_day, th = n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th";
  return `The ${n}${th} · month ${roman(t.month)} · year ${t.year}`;
}

/** A quantity in a good's unit (content `unit`): sila as gur and sila, minas, or a count. */
export function formatQty(unit: string, qty: number): string {
  const q = Math.max(0, Math.floor(qty));
  if (unit === "sila") return formatBarley(q);
  if (unit === "mina") return plural(q, "mina", "minas");
  if (unit === "count" || !unit) return String(q);
  return `${q} ${unit}`;
}

const HALVES = ["", "½"];

/** Load against capacity, both in milli-bulk (engine §6), as "2½ of 5" (rounded to halves). */
export function formatLoad(loadMilli: number, capMilli: number): string {
  const half = (m: number) => {
    const h = Math.round(Math.max(0, m) / 500);
    const whole = Math.floor(h / 2);
    return h % 2 ? `${whole || ""}${HALVES[1]}` : String(whole);
  };
  return `${half(loadMilli)} of ${half(capMilli)}`;
}

/** A role id as words: "toll_inspector" → "toll inspector". */
export const roleWords = (role: string) => role.replace(/_/g, " ");
