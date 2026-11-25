// Property tests (fast-check) extended to commissions, law, standing and combat: money is conserved
// (both ledgers sum to zero and mirror the state at every step, §8.6), the engine is deterministic
// (same seed and actions → identical state and events, §4), and views and events after random runs
// carry no hidden key (§17.5).
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { idx, start, at, act, view, expectLedgerBalanced } from "./harness_b.ts";
import { auditValue } from "../../../../src/back-to-ur/engine/leak.ts";
import { ActionRejected } from "../../../../src/back-to-ur/engine/index.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";
import type { GameEvent } from "../../../../src/back-to-ur/engine/types/events.ts";
import type { ActionParams, ActionType } from "../../../../src/back-to-ur/engine/types/actions.ts";

type Step = { [T in ActionType]: { type: T; params: ActionParams[T] } }[ActionType];
type Mk = (s: GameState) => Step | { type: "__go"; place: string };

const PLACES = ["place.scribe_house", "place.quay_market", "place.gate_of_nanna", "place.ningublaga", "place.dublamah", "place.barracks", "place.ruin"];
const GIVERS = ["person.iddin", "person.mer_a", "person.ubar", "person.awil_ilim", "person.general"];
const anyJob = (s: GameState, k: number) => Object.keys(s.jobs).sort()[k % Math.max(1, Object.keys(s.jobs).length)] ?? "job_0";
const anyCase = (s: GameState, k: number) => Object.keys(s.cases).sort()[k % Math.max(1, Object.keys(s.cases).length)] ?? "case_0";
const k8 = fc.integer({ min: 0, max: 7 });

const stepArb: fc.Arbitrary<Mk> = fc.oneof(
  fc.constantFrom(...PLACES).map((place) => () => ({ type: "__go" as const, place })),
  fc.constantFrom(...GIVERS).map((person) => () => ({ type: "talk", params: { person, topic: "work" } }) as Step),
  k8.map((k) => (s: GameState) => ({ type: "accept_job", params: { job: anyJob(s, k) } }) as Step),
  fc.tuple(k8, fc.constantFrom("read", "consult_scribe", "ask_witness", "visit_debtor", "check_seal", "examine", "check_date"), fc.constantFrom("person.wit_a", "person.wit_b", "person.ubar"))
    .map(([k, method, person]) => (s: GameState) => ({ type: "investigate", params: { job: anyJob(s, k), method, person } }) as Step),
  k8.map((k) => (s: GameState) => ({ type: "demand", params: { job: anyJob(s, k) } }) as Step),
  fc.tuple(k8, fc.constantFrom("goods", "person")).map(([k, target]) => (s: GameState) => ({ type: "seize", params: { job: anyJob(s, k), target } }) as Step),
  k8.map((k) => (s: GameState) => ({ type: "request_order", params: { job: anyJob(s, k), kind: "enter" } }) as Step),
  fc.tuple(k8, fc.constantFrom("recovered", "void", "false", "failed")).map(([k, report]) => (s: GameState) => ({ type: "return_job", params: { job: anyJob(s, k), report } }) as Step),
  k8.map((k) => (s: GameState) => ({ type: "denounce", params: { job: anyJob(s, k) } }) as Step),
  fc.constantFrom("person.ubar", "person.iddin").map((defendant) => () => ({ type: "sue", params: { defendant, claim: { kind: "debt", amount: 500 }, venue: "elders" } }) as Step),
  k8.map((k) => (s: GameState) => ({ type: "appear", params: { case: anyCase(s, k), evidence: [], witnesses: ["person.wit_a"] } }) as Step),
  k8.map((k) => (s: GameState) => ({ type: "swear", params: { case: anyCase(s, k) } }) as Step),
  fc.tuple(k8, fc.integer({ min: 0, max: 3000 })).map(([k, amount_grains]) => (s: GameState) => ({ type: "settle", params: { case: anyCase(s, k), amount_grains } }) as Step),
  fc.tuple(k8, fc.integer({ min: 1, max: 3000 })).map(([k, amount_grains]) => (s: GameState) => ({ type: "pay_fine", params: { case: anyCase(s, k), amount_grains } }) as Step),
  k8.map((k) => (s: GameState) => ({ type: "accept_offer", params: { case: anyCase(s, k) } }) as Step),
  fc.constantFrom("person.meek", "person.thug").map((person) => () => ({ type: "attack", params: { person } }) as Step),
  fc.constantFrom("strike", "guard", "grapple", "flee", "yield", "speak").map((move) => () => ({ type: "stance", params: { move } }) as Step),
  fc.constantFrom("spare", "kill", "bind", "take_purse").map((choice) => () => ({ type: "after_combat", params: { choice } }) as Step),
  fc.integer({ min: 1, max: 6 }).map((w) => () => ({ type: "wait", params: { watches: w } }) as Step),
);

function run(seed: number, steps: Mk[], check?: (s: GameState) => void): { state: GameState; events: GameEvent[] } {
  let s = at(start(seed), { place: "place.scribe_house", day: 0, watch: "morning" });
  const events: GameEvent[] = [];
  for (const mk of steps) {
    const st = mk(s);
    if (st.type === "__go") {
      if (s.combat || s.player.detained) continue;
      s = structuredClone(s);
      s.player.place = (st as { place: string }).place;
      s.player.district = idx.places.get(s.player.place)!.district;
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

describe("commissions, law and combat: money conservation (§8.6)", () => {
  it("both ledgers balance and mirror the state after every step; nothing goes negative", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(stepArb, { minLength: 1, maxLength: 70 }), (seed, steps) => {
        run(seed, steps, (s) => {
          expectLedgerBalanced(s);
          expect(s.player.silver_grains).toBeGreaterThanOrEqual(0);
          for (const n of Object.values(s.people)) expect(n.savings_grains).toBeGreaterThanOrEqual(0);
          for (const c of Object.values(s.cases)) expect(c.fine_paid).toBeLessThanOrEqual(c.fine_grains);
        });
      }),
      { numRuns: 60 },
    );
  });
});

describe("commissions, law and combat: determinism (§4)", () => {
  it("the same seed and actions give identical state and events", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(stepArb, { minLength: 1, maxLength: 25 }), (seed, steps) => {
        const a = run(seed, steps);
        const b = run(seed, steps);
        expect(a.state).toEqual(b.state);
        expect(a.events).toEqual(b.events);
      }),
      { numRuns: 30 },
    );
  });
});

describe("commissions, law and combat: hidden-state leak check (§17.5)", () => {
  it("views and events after random runs carry no hidden key or spoiler", () => {
    const spoilerCodex = idx.set.codex.filter((c) => c.spoiler);
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(stepArb, { minLength: 1, maxLength: 25 }), (seed, steps) => {
        const r = run(seed, steps);
        const opts = { spoilerCodex, endDay: r.state.hidden.end_day };
        expect(auditValue(view(r.state), opts)).toEqual([]);
        expect(auditValue(r.events, opts)).toEqual([]);
      }),
      { numRuns: 40 },
    );
  });
});

describe("the random runs reach the new systems (guards the properties above against vacuity)", () => {
  it("some runs accept jobs, open cases, seize and fight", () => {
    const samples = fc.sample(fc.tuple(fc.integer({ min: 0, max: 2 ** 31 }), fc.array(stepArb, { minLength: 60, maxLength: 80 })), { numRuns: 80, seed: 42 });
    let jobs = 0, cases = 0, seizures = 0, combats = 0, clues = 0;
    for (const [seed, steps] of samples) {
      const r = run(seed, steps);
      if (Object.values(r.state.jobs).some((j) => j.status !== "offered")) jobs++;
      if (Object.keys(r.state.cases).length) cases++;
      if (r.state.law.seizures.length) seizures++;
      if (r.events.some((e) => e.type === "combat_began")) combats++;
      if (r.events.some((e) => e.type === "clue")) clues++;
    }
    expect({ jobs: jobs > 0, cases: cases > 0, seizures: seizures > 0, combats: combats > 0, clues: clues > 0 }).toEqual({ jobs: true, cases: true, seizures: true, combats: true, clues: true });
  });
});
