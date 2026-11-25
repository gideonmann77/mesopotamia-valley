// The chance hook (docs/engine/README.md §4, §14.3). Every chance roll whose odds a domain of the
// hidden heavens may change goes through chance(): it consumes exactly one below(10000) draw and
// compares it with odds(ctx, key, base). The heavens system (a later stage) adjusts thresholds by
// registering a modifier; it never changes the number or order of draws (§4 rule, §14.5).
//
// Keys used by the stage-2b systems (base values in bp unless noted):
//   trade.false_weights_detected   1500 (+1000 if the counterparty is a merchant)   §8.4 (Šamaš ×1.5)
//   trade.notice_npc_cheat         1000                                              §8.4 (Šamaš 2000)
//   trade.npc_cheats               (100 − honesty) × 50                              §8.4
//   trade.haggle_refused           §8.3 refuse_bp                                    §8.3
//   house.leak_tablet_break        500                                               §7.3
//   illness.grievous_death         2000                                              §7.5
//   pledge.run_away                300                                               §9.3
//   healer.ashipu_cut_permille     0 (a value, not bp: share of remaining illness days cut by an āšipu; Enki 500)  §14.3
// Stage 2b part 2 (commissions, law, standing, combat):
//   court.tell_detected            3000 per tell                                     §11.3 (Šamaš 4500)
//   court.witness_lies             (100 − honesty) × 40, +3000 if bribed             §11.3
//   court.npc_false_oath           (100 − piety) × 100                               §11.4
//   court.composition              5000                                              §19.3
//   deeds.identify_player          2000 + 1000 per person who saw, cap 8000          §12.3 (Šamaš ×1.5, cap 9000)
//   standing.false_charge          1000                                              §12.1
//   jobs.scribe_fresh_clay         5000;  jobs.examine_fresh_clay 3000               §18.2
//   combat.flee                    6000 (−2000 at vigour ≤ 2)                        §19.1
//   combat.speak                   (100 − temper) × 50                               §19.1
// Later stages add their own keys (fortune rows, ...).

import type { Ctx } from "./context.ts";
import type { Rng } from "./rng.ts";

export type OddsModifier = (ctx: Ctx, key: string, value: number) => number;

const modifiers: { name: string; fn: OddsModifier }[] = [];

/** Register a threshold modifier (e.g. the heavens). Modifiers run in registration order. */
export function registerOddsModifier(name: string, fn: OddsModifier): void {
  if (modifiers.some((m) => m.name === name)) throw new Error(`odds modifier ${name} registered twice`);
  modifiers.push({ name, fn });
}

/** The threshold (or value) for `key` after every modifier; integers only. */
export function odds(ctx: Ctx, key: string, base: number): number {
  let v = base;
  for (const m of modifiers) v = m.fn(ctx, key, v);
  if (!Number.isSafeInteger(v)) throw new Error(`odds ${key}: modifier produced a non-integer ${v}`);
  return v;
}

/** One draw: true if below(10000) < odds(ctx, key, baseBp). Always consumes exactly one draw. */
export function chance(ctx: Ctx, rng: Rng, key: string, baseBp: number): boolean {
  const roll = rng.below(10000);
  return roll < odds(ctx, key, baseBp);
}
