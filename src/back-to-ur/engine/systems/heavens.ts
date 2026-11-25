// System: the hidden heavens (docs/engine/README.md §14). The heaven is drawn at new_game on its own
// stream (newgame.ts drawHidden, §14.1); this file registers each domain's effect as an odds modifier
// (§14.3) on keys the other systems already route, and exposes the exposure tests the rites and
// amulets switch (§14.4). A domain changes thresholds only, never the number or order of draws (§4).
//
// Keys modified (every other key is returned unchanged):
//   fortune.F1, fortune.F2, fortune.F3, fortune.F4, fortune.F5, fortune.F8, fortune.N1:<person>  (§14.2 rows)
//   trade.false_weights_detected ×1.5, trade.notice_npc_cheat ×2, court.tell_detected ×1.5,
//   deeds.identify_player ×1.5 cap 9000 (justice_shamash)
//   dream.bad, divination.unfavourable: 6000 / 4500 by the pending omen (dreams_ningal)
//   healer.ashipu_cut_permille: 500 (sickness_enki)
// Nothing here reaches the view, the events or the bundle (§14.5).

import type { Ctx } from "../context.ts";
import { registerOddsModifier } from "../odds.ts";
import { stream } from "../rng.ts";
import type { DomainId } from "../types/content.ts";
import { today } from "./common.ts";

/** Windows of §14.3, in days ("within the last N days": 0 ≤ today − day < N). */
export const WINDOW = { false_oath: 12, purified: 16, offering_recent: 8, offering_neglect: 24, kispum: 4 } as const;
/** The omen rows and their base thresholds (§14.3 "pending omen"). */
export const OMEN_ROWS: readonly (readonly [string, number])[] = [["F1", 150], ["F2", 60], ["F4", 80], ["F8", 20]];

const within = (days: number[], now: number, n: number) => days.some((d) => now - d >= 0 && now - d < n);

/** The amulet worn counts as its domain's rite while worn (§14.4). */
function amulet(ctx: Ctx, domain: DomainId): boolean {
  const a = ctx.state.player.worn.amulet;
  return !!a && ctx.idx.goods.get(a)?.amulet?.domain === domain;
}

/** Exposures (§14.3). Kept in every game; only the modifier reads them. */
export const exposure = {
  falseOath: (ctx: Ctx) => within(ctx.state.fortune.false_oath_days, today(ctx.state), WINDOW.false_oath),
  npcFalseOath: (ctx: Ctx, person: string) => within(ctx.state.people[person]?.false_oath_days ?? [], today(ctx.state), WINDOW.false_oath),
  purified: (ctx: Ctx) => amulet(ctx, "sickness_enki") || within(ctx.state.fortune.purified_at, today(ctx.state), WINDOW.purified),
  offeringRecent: (ctx: Ctx) => amulet(ctx, "personal_god") || within(ctx.state.fortune.personal_offering_at, today(ctx.state), WINDOW.offering_recent),
  offeringNeglected: (ctx: Ctx) => !amulet(ctx, "personal_god") && !within(ctx.state.fortune.personal_offering_at, today(ctx.state), WINDOW.offering_neglect),
  kispumFed: (ctx: Ctx) => amulet(ctx, "family_dead") || within(ctx.state.fortune.kispum_at, today(ctx.state), WINDOW.kispum),
};

/** §14.3: an omen is pending on day d if F1, F2, F4 or F8 would fire on d+1..d+3 by raw draw against base. */
export function pendingOmen(seed: number, day: number, draw: (key: string) => number = (k) => stream(seed, k).below(10000)): boolean {
  for (let d = day + 1; d <= day + 3; d++) {
    for (const [row, base] of OMEN_ROWS) if (draw(`fortune/${d}/${row}`) < base) return true;
  }
  return false;
}

const times = (v: number, permille: number) => Math.floor((v * permille) / 1000);

/** The permille factor of a domain on a fortune row (§14.3), 1000 when it does not apply. */
export function fortuneFactor(ctx: Ctx, heaven: string, row: string): number {
  switch (heaven) {
    case "oath_nanna":
      if (row.startsWith("N1:")) return exposure.npcFalseOath(ctx, row.slice(3)) ? 2000 : 1000;
      return (row === "F1" || row === "F2" || row === "F4") && exposure.falseOath(ctx) ? 2000 : 1000;
    case "sickness_enki":
      return row === "F1" ? (exposure.purified(ctx) ? 500 : 1250) : 1000;
    case "personal_god":
      if (row !== "F2" && row !== "F3") return 1000;
      if (exposure.offeringRecent(ctx)) return row === "F3" ? 1600 : 600;
      if (exposure.offeringNeglected(ctx)) return row === "F3" ? 700 : 1400;
      return 1000;
    case "family_dead":
      return (row === "F4" || row === "F5" || row === "F8") && !exposure.kispumFed(ctx) ? 2000 : 1000;
    default:
      return 1000;
  }
}

registerOddsModifier("heavens", (ctx, key, value) => {
  const h = ctx.state.hidden.heaven;
  if (h === "silent") return value;
  if (key.startsWith("fortune.")) return times(value, fortuneFactor(ctx, h, key.slice(8)));
  switch (h) {
    case "justice_shamash":
      if (key === "trade.false_weights_detected" || key === "court.tell_detected") return times(value, 1500);
      if (key === "trade.notice_npc_cheat") return times(value, 2000);
      if (key === "deeds.identify_player") return Math.min(9000, times(value, 1500));
      return value;
    case "dreams_ningal":
      if (key === "dream.bad" || key === "divination.unfavourable") return pendingOmen(ctx.state.seed, today(ctx.state)) ? 6000 : 4500;
      return value;
    case "sickness_enki":
      return key === "healer.ashipu_cut_permille" ? 500 : value;
    default:
      return value;
  }
});
