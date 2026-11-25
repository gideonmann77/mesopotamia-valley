// Exact integer money and measures (docs/engine/README.md §1, §6, §7.1, §12.1).
// Grains and sila are integers that must stay Number.isSafeInteger. Formulas multiply first
// and divide once, rounding explicitly.

export const GRAINS_PER_SHEKEL = 180;
export const SHEKELS_PER_MINA = 60;
export const GRAINS_PER_MINA = GRAINS_PER_SHEKEL * SHEKELS_PER_MINA;
export const SILA_PER_BAN = 10;
export const SILA_PER_GUR = 300;
/** Tablets weigh 100 milli-bulk each (§6). */
export const TABLET_BULK_MILLI = 100;

export const shekels = (n: number) => n * GRAINS_PER_SHEKEL;
export const minas = (n: number) => n * GRAINS_PER_MINA;

function checkInt(name: string, v: number): void {
  if (!Number.isSafeInteger(v)) throw new Error(`${name} must be a safe integer, got ${v}`);
}

/** floor(a × b / c) with every intermediate a safe integer. */
export function mulDivFloor(a: number, b: number, c: number): number {
  checkInt("a", a);
  checkInt("b", b);
  checkInt("c", c);
  if (c === 0) throw new Error("division by zero");
  const p = a * b;
  checkInt("a × b", p);
  return Math.floor(p / c);
}

/** ceil(a × b / c) with every intermediate a safe integer. */
export function mulDivCeil(a: number, b: number, c: number): number {
  checkInt("a", a);
  checkInt("b", b);
  checkInt("c", c);
  if (c === 0) throw new Error("division by zero");
  const p = a * b;
  checkInt("a × b", p);
  return Math.ceil(p / c);
}

/** floor(amount × percent / 100): 20% interest is floor(principal / 5) (§9.1). */
export const percentOf = (amount: number, percent: number) => mulDivFloor(amount, percent, 100);

/** Assert a non-negative integer amount of grains or sila. */
export function assertGrains(v: number): number {
  checkInt("amount", v);
  if (v < 0) throw new Error(`amount must not be negative, got ${v}`);
  return v;
}

/** Silver weighs 0.1 bulk per mina: ceil(grains × 100 / 10800) milli-bulk (§6). */
export const silverBulkMilli = (grains: number) => mulDivCeil(grains, 100, GRAINS_PER_MINA);

/** Load of a lot in milli-bulk: quantity × bulk_milli (bulk_milli is per base unit). */
export const lotBulkMilli = (qty: number, bulkMilli: number) => mulDivFloor(qty, bulkMilli, 1);

export type Band = "shunned" | "suspect" | "unknown" | "known" | "trusted";

/** §12.1: shunned ≤ −50; suspect −49..−20; unknown −19..19; known 20..49; trusted ≥ 50. */
export function standingBand(score: number): Band {
  if (score <= -50) return "shunned";
  if (score <= -20) return "suspect";
  if (score < 20) return "unknown";
  if (score < 50) return "known";
  return "trusted";
}

/** §7.1: a need's drawn level: 0 ≥ 60, 1 35–59, 2 15–34, 3 < 15. */
export function needLevel(value: number): 0 | 1 | 2 | 3 {
  if (value >= 60) return 0;
  if (value >= 35) return 1;
  if (value >= 15) return 2;
  return 3;
}

const FRACTIONS: [number, string][] = [[150, "⅚"], [120, "⅔"], [90, "½"], [60, "⅓"], [30, "⅙"]];
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Silver in words, as the player reads it everywhere: "20 shekels", "1⅓ shekels 6 grains", "1 mina 2 shekels". */
export function silverWords(grains: number): string {
  const g0 = Math.max(0, Math.floor(grains));
  if (g0 === 0) return "no silver";
  const m = Math.floor(g0 / GRAINS_PER_MINA);
  let rest = g0 - m * GRAINS_PER_MINA;
  const sh = Math.floor(rest / GRAINS_PER_SHEKEL);
  rest -= sh * GRAINS_PER_SHEKEL;
  let frac = "";
  for (const [g, f] of FRACTIONS) if (rest >= g) { frac = f; rest -= g; break; }
  const parts: string[] = [];
  if (m) parts.push(plural(m, "mina", "minas"));
  if (sh || frac) parts.push(`${sh ? sh : ""}${frac} ${sh > 1 || (sh === 1 && frac !== "") ? "shekels" : "shekel"}`);
  if (rest) parts.push(plural(rest, "grain", "grains"));
  return parts.join(" ");
}
