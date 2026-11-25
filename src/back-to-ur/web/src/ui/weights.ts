// The weight-set layout and the balance's state (docs/client/README.md §5.5, §11). Pure.
// A quote in grains is composed of haematite stones — 1 mina, 10, 5, 2, 1, ⅔, ½, ⅓, ¼ shekel —
// largest first, then a few small silver pieces for the grains left over. Minas and 10-shekel
// stones are duck weights, the rest ovoid stones (sphendonoids). The beam leans toward the goods
// while a price is being quoted and settles level over 600 ms when a deal is struck.

export interface Stone { grains: number; label: string; shape: "duck" | "ovoid" }

const SET: Stone[] = [
  { grains: 10800, label: "1 mina", shape: "duck" },
  { grains: 1800, label: "10 shekels", shape: "duck" },
  { grains: 900, label: "5 shekels", shape: "ovoid" },
  { grains: 360, label: "2 shekels", shape: "ovoid" },
  { grains: 180, label: "1 shekel", shape: "ovoid" },
  { grains: 120, label: "⅔ shekel", shape: "ovoid" },
  { grains: 90, label: "½ shekel", shape: "ovoid" },
  { grains: 60, label: "⅓ shekel", shape: "ovoid" },
  { grains: 45, label: "¼ shekel", shape: "ovoid" },
];
const PIECES = [10, 5, 2, 1];

export function weightSet(grains: number): { stones: Stone[]; pieces: number[] } {
  let rest = Math.max(0, Math.floor(grains));
  const stones: Stone[] = [];
  for (const s of SET) while (rest >= s.grains) {
    stones.push(s);
    rest -= s.grains;
  }
  const pieces: number[] = [];
  for (const p of PIECES) while (rest >= p) {
    pieces.push(p);
    rest -= p;
  }
  return { stones, pieces };
}

/** Barley by measuring vessel: gur (300 sila), bán (10 sila), sila. */
export function measureSet(sila: number): { gur: number; ban: number; sila: number } {
  let s = Math.max(0, Math.floor(sila));
  const gur = Math.floor(s / 300);
  s -= gur * 300;
  const ban = Math.floor(s / 10);
  return { gur, ban, sila: s - ban * 10 };
}

export type ScalePhase = "idle" | "quote" | "struck" | "refused";
export const SETTLE_MS = 600;
const MAX_TILT = 14;

/**
 * Beam angle in degrees (negative: the goods' pan, on the left, is down). While quoting, the
 * further the offer is from the asked price the more the beam leans; struck is level.
 */
export function scaleTilt(phase: ScalePhase, asked: number, offered: number): number {
  if (phase === "idle" || phase === "struck") return 0;
  const gap = asked > 0 ? Math.abs(asked - offered) / asked : 0;
  return -Math.min(MAX_TILT, 4 + 30 * gap);
}
