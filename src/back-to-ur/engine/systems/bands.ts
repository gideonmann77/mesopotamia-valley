// System: standing band effects added in stage 2b part 3 (docs/engine/README.md §12.1).
// merchants trusted: "chief merchants offer partnership jobs" — read as: a merchant asked for work offers
// to put silver with the player in partnership (the player takes it with `borrow`, loan_type
// partnership, from that merchant). (temple shunned, priests refusing witness, is law.ts witnessAppears.)

import { emit } from "../context.ts";
import { atLeast } from "./standing.ts";
import { workHooks } from "./talk_hooks.ts";

export const PARTNERSHIP_SHARE = 25;

workHooks.push((ctx, person) => {
  const p = ctx.idx.people.get(person);
  const n = ctx.state.people[person];
  if (!p || !n || p.role !== "merchant" || !atLeast(ctx, "merchants", "trusted")) return false;
  const amount = Math.min(1800, Math.floor(n.savings_grains / 4 / 180) * 180);
  if (amount <= 0) return false;
  emit(ctx, "said", `${p.name}: "I would put ${amount / 180} shekels of silver with you in partnership, for a share of ${PARTNERSHIP_SHARE} in the hundred. Have it written if you will."`, {
    person, loan_type: "partnership", amount, share: PARTNERSHIP_SHARE,
  });
  return true;
});
