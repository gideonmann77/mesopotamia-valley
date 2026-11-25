// System: literacy (docs/engine/README.md §13; §17.4 study, tutor). Signs are learned by study at a
// school, from a tutor, or by exposure (ask_reading, in tablets.ts): 3 exposures make a sign known.
// A tier is reached at 80% of its signs. Perception itself is per sign (view.ts, §10.4).

import { MOMENTS_PER_WATCH } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { registerAction } from "../registry.ts";
import type { Tablet } from "../types/state.ts";
import { feeHere, needLow, placeHere, requirePresent } from "./common.ts";
import { personAcct } from "./ledger.ts";
import { paySilver } from "./movement.ts";
import { passTime } from "./time.ts";

/** Recompute tiers reached (80% of a tier's signs known); emits tier_reached for each new one. */
export function checkTiers(ctx: Ctx): void {
  const lit = ctx.state.literacy;
  const known = new Set(lit.known_signs);
  const tiers = new Map<number, { total: number; known: number }>();
  for (const sg of ctx.idx.signs.values()) {
    const e = tiers.get(sg.tier) ?? { total: 0, known: 0 };
    e.total++;
    if (known.has(sg.id)) e.known++;
    tiers.set(sg.tier, e);
  }
  for (const [tier, e] of [...tiers].sort((a, b) => a[0] - b[0])) {
    if (lit.tiers_reached.includes(tier) || e.known * 5 < e.total * 4) continue;
    lit.tiers_reached.push(tier);
    lit.tiers_reached.sort((a, b) => a - b);
    emit(ctx, "tier_reached", `You can now read most of the signs of tier ${tier}.`, { tier });
    fireTrigger(ctx, "first_tier_reached");
  }
}

/** The player learns a sign (no-op if known). */
export function learnSign(ctx: Ctx, id: string): void {
  const lit = ctx.state.literacy;
  const sg = ctx.idx.signs.get(id);
  if (!sg || lit.known_signs.includes(id)) return;
  lit.known_signs.push(id);
  emit(ctx, "sign_learned", `You learn the sign ${sg.translit}: ${sg.meaning}.`, { sign: id });
  fireTrigger(ctx, "first_sign_learned");
}

/** One exposure to a sign (§13.1): known at 3. */
export function exposeSign(ctx: Ctx, id: string): void {
  const lit = ctx.state.literacy;
  if (lit.known_signs.includes(id) || !ctx.idx.signs.has(id)) return;
  lit.exposure[id] = (lit.exposure[id] ?? 0) + 1;
  if (lit.exposure[id] >= 3) learnSign(ctx, id);
}

/** Distinct sign ids on the lines of a tablet the player can see (the inner text hidden by an intact envelope). */
export function visibleSignIds(t: Tablet): string[] {
  const sealed = t.envelope.present && t.envelope.intact;
  const out = new Set<string>();
  for (const l of t.lines) {
    if (sealed && l.side !== "envelope") continue;
    for (const x of l.signs) if (x.sign) out.add(x.sign);
  }
  return [...out];
}

/** How many signs a lesson teaches: halved (floor, min 1) when a need is low (§13.1). */
const taught = (ctx: Ctx, n: number) => (needLow(ctx.state) ? Math.max(1, Math.floor(n / 2)) : n);

registerAction("literacy", {
  type: "study",
  handler(ctx) {
    const p = placeHere(ctx);
    if (!p?.terms?.school) throw new ActionRejected("not_here", "there is no school here");
    const known = new Set(ctx.state.literacy.known_signs);
    const next = [...ctx.idx.signs.values()].filter((x) => !known.has(x.id)).sort((a, b) => a.tier - b.tier || a.order - b.order || a.id.localeCompare(b.id));
    if (!next.length) throw new ActionRejected("refused", "the school has nothing more to teach you");
    const fee = feeHere(ctx, "learn", "school", 30);
    const keeper = p.terms?.keeper;
    paySilver(ctx, fee, keeper && ctx.state.people[keeper] ? personAcct(keeper) : "world");
    for (const sg of next.slice(0, taught(ctx, 3))) learnSign(ctx, sg.id);
    checkTiers(ctx);
    passTime(ctx, 2 * MOMENTS_PER_WATCH, "You copy signs at the school.");
  },
  available: (ctx) => !!placeHere(ctx)?.terms?.school,
});

registerAction("literacy", {
  type: "tutor",
  handler(ctx, { person, tablet }) {
    const who = requirePresent(ctx, person);
    if (who.role !== "scribe" && who.role !== "tutor") throw new ActionRejected("refused", `${who.name} does not teach signs`);
    const t = ctx.state.tablets[tablet];
    if (!t || t.location !== "held" || t.holder !== "player") throw new ActionRejected("unknown_target", "you hold no such tablet");
    const known = new Set(ctx.state.literacy.known_signs);
    const signs = visibleSignIds(t).filter((x) => !known.has(x)).map((x) => ctx.idx.signs.get(x)!).filter(Boolean)
      .sort((a, b) => a.tier - b.tier || a.order - b.order || a.id.localeCompare(b.id)); // §3.7: tier by tier, then order
    if (!signs.length) throw new ActionRejected("refused", "you know every sign on it");
    paySilver(ctx, feeHere(ctx, "tutor", "tutor", 20), personAcct(person));
    for (const sg of signs.slice(0, taught(ctx, 2))) learnSign(ctx, sg.id);
    checkTiers(ctx);
    passTime(ctx, MOMENTS_PER_WATCH, `${who.name} teaches you signs from the tablet.`);
  },
});
