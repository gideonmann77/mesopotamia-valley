// Property tests (fast-check): money is conserved across trade and credit (both ledgers sum to zero and
// mirror the state at every step, §8.6), and the engine is deterministic (same seed and actions →
// identical state and events, §4).
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { idx, start, at, act, view, expectLedgerBalanced } from "./harness.ts";
import { auditValue } from "../../../../src/back-to-ur/engine/leak.ts";
import { ActionRejected } from "../../../../src/back-to-ur/engine/index.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";
import type { GameEvent } from "../../../../src/back-to-ur/engine/types/events.ts";
import type { ActionParams, ActionType } from "../../../../src/back-to-ur/engine/types/actions.ts";

type Step = { [T in ActionType]: { type: T; params: ActionParams[T] } }[ActionType];

const debtTablet = (s: GameState, role: "creditor" | "debtor") =>
  Object.values(s.debts).find((d) => (role === "creditor" ? d.creditor : d.debtor) === "player")?.tablet ?? "tab_0";

/** A step generator; tablet references are resolved against the state at apply time. */
const stepArb: fc.Arbitrary<(s: GameState) => Step> = fc.oneof(
  fc.record({ good: fc.constantFrom("good.barley", "good.tin", "item.cloak", "item.bread"), qty: fc.integer({ min: 1, max: 40 }), haggle: fc.constantFrom(0, 1, 2), weights: fc.constantFrom("theirs", "own_false") })
    .map((p) => () => ({ type: "buy", params: { ...p, qty: p.good === "good.barley" ? p.qty * 10 : p.qty } }) as Step),
  fc.record({ good: fc.constantFrom("good.barley", "good.tin"), qty: fc.integer({ min: 1, max: 6 }), haggle: fc.constantFrom(0, 1, 2), weights: fc.constantFrom("theirs", "own_false") })
    .map((p) => () => ({ type: "sell", params: { ...p, qty: p.good === "good.barley" ? p.qty * 10 : p.qty } }) as Step),
  fc.record({ amount: fc.integer({ min: 1, max: 2000 }), kind: fc.constantFrom("silver", "barley"), loan_type: fc.constantFrom("hubullum", "qiptum", "simple") })
    .map((p) => () => ({ type: "lend", params: { person: "person.ubar", kind: p.kind, amount: p.kind === "barley" ? 10 * Math.ceil(p.amount / 40) : p.amount, loan_type: p.loan_type, due: { month: 9, year: 10 } } }) as Step),
  fc.integer({ min: 1, max: 3000 })
    .map((amount) => () => ({ type: "borrow", params: { person: "person.iddin", kind: "silver", amount, loan_type: "hubullum", due: { month: 9, year: 10 }, pledge: { lot: "lot_1" } } }) as Step),
  fc.constant((s: GameState) => ({ type: "collect", params: { tablet: debtTablet(s, "creditor") } }) as Step),
  fc.integer({ min: 1, max: 1500 }).map((amount) => (s: GameState) => ({ type: "repay", params: { tablet: debtTablet(s, "debtor"), amount, receipt: amount % 2 === 0 } }) as Step),
  fc.constant((s: GameState) => ({ type: "forgive", params: { tablet: debtTablet(s, "creditor") } }) as Step),
  fc.integer({ min: 1, max: 400 }).map((g) => () => ({ type: "give", params: { person: "person.awil_ilim", silver_grains: g } }) as Step),
  fc.constantFrom("place.quay_market", "place.scribe_house").map((place) => () => ({ type: "__go", params: place }) as unknown as Step),
  fc.integer({ min: 1, max: 6 }).map((w) => () => ({ type: "wait", params: { watches: w } }) as Step),
);

/** Apply steps, skipping rejected ones; `__go` teleports between the market and the scribe's (both in day hours). */
function run(seed: number, steps: ((s: GameState) => Step)[], check?: (s: GameState) => void): { state: GameState; events: GameEvent[] } {
  let s = at(start(seed), { place: "place.scribe_house", day: 0, watch: "morning" });
  s.player.weights_owned = ["false_set"];
  s.inventory.push({ lot: "lot_90", good: "item.false_weights", qty: 1, where: "carried", acquired_day: 0 });
  const events: GameEvent[] = [];
  for (const mk of steps) {
    const st = mk(s);
    if ((st.type as string) === "__go") {
      s = structuredClone(s);
      s.player.place = st.params as unknown as string;
      s.player.district = "district.karum";
      if (s.player.place === "place.scribe_house") s.player.district = "district.old_quarter";
      continue;
    }
    s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
    try {
      const r = act(s, st.type, st.params as never);
      s = r.state;
      events.push(...r.events);
    } catch (e) {
      if (!(e instanceof ActionRejected)) throw e;
    }
    check?.(s);
    if (s.phase === "ended") break;
  }
  return { state: s, events };
}

describe("money conservation (§8.6) across trade and credit", () => {
  it("both ledgers sum to zero and mirror the player, the house, people's savings and barley after every step", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(stepArb, { minLength: 1, maxLength: 25 }), (seed, steps) => {
        run(seed, steps, expectLedgerBalanced);
      }),
      { numRuns: 120 },
    );
  });

  it("a debt's paid never exceeds what is owed, and silver never goes negative", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(stepArb, { minLength: 1, maxLength: 25 }), (seed, steps) => {
        run(seed, steps, (s) => {
          expect(s.player.silver_grains).toBeGreaterThanOrEqual(0);
          for (const d of Object.values(s.debts)) expect(d.paid).toBeLessThanOrEqual(d.owed);
          for (const n of Object.values(s.people)) expect(n.savings_grains).toBeGreaterThanOrEqual(0);
        });
      }),
      { numRuns: 80 },
    );
  });
});

describe("determinism (§4)", () => {
  it("the same seed and actions give identical state and events", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(stepArb, { minLength: 1, maxLength: 20 }), (seed, steps) => {
        const a = run(seed, steps);
        const b = run(seed, steps);
        expect(JSON.stringify(b.state)).toBe(JSON.stringify(a.state));
        expect(JSON.stringify(b.events)).toBe(JSON.stringify(a.events));
      }),
      { numRuns: 60 },
    );
  });
});

describe("hidden-state leak check (§17.5) after trade, credit and tablets", () => {
  it("views and events after random runs carry no hidden key or spoiler", () => {
    const spoilerCodex = idx.set.codex.filter((c) => c.spoiler);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(stepArb, { minLength: 1, maxLength: 20 }), (seed, steps) => {
        const r = run(seed, steps);
        const opts = { spoilerCodex, endDay: r.state.hidden.end_day };
        expect(auditValue(view(r.state), opts)).toEqual([]);
        expect(auditValue(r.events, opts)).toEqual([]);
      }),
      { numRuns: 40 },
    );
  });
});
