/**
 * Sine, cosine and arctangent out of + - * / and sqrt alone. The language leaves the last bits of
 * Math.sin and its kin to each engine (Node 22 and Chromium 159 differ), and a last bit is enough to
 * make the generator lay a different city. In `plan/` use these, never Math.sin, cos, atan2, hypot, pow, exp or log.
 */
const PIO2_HI = 1.57079632673412561417, PIO2_LO = 6.07710050650619224932e-11;

const kSin = (x: number) => { const z = x * x; return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))))); };
const kCos = (x: number) => { const z = x * x; return 1 - z / 2 + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11))))); };

function quarter(x: number, q: number): number {
  const n = Math.round(x / (Math.PI / 2)), y = x - n * PIO2_HI - n * PIO2_LO;
  switch ((n + q) & 3) { case 0: return kSin(y); case 1: return kCos(y); case 2: return -kSin(y); default: return -kCos(y); }
}
export const sin = (x: number) => quarter(x, 0);
export const cos = (x: number) => quarter(x, 1);

/** Halve the angle twice, then the series: within 0.2 it needs eleven terms. */
export function atan(x: number): number {
  if (x < 0) return -atan(-x);
  if (x > 1) return Math.PI / 2 - atan(1 / x);
  const a = x / (1 + Math.sqrt(1 + x * x)), b = a / (1 + Math.sqrt(1 + a * a)), z = b * b;
  let s = 0;
  for (let k = 23; k >= 1; k -= 2) s = 1 / k - z * s;
  return 4 * b * s;
}
export function atan2(y: number, x: number): number {
  if (x === 0) return y > 0 ? Math.PI / 2 : y < 0 ? -Math.PI / 2 : 0;
  const a = atan(y / x);
  return x > 0 ? a : y >= 0 ? a + Math.PI : a - Math.PI;
}
