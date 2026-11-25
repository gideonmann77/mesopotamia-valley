// §9.3, §11.5, §11.6: a free distrainee who dies in the player's custody with no valid claim behind the
// seizure is a capital matter (LE §24): a capital case against the player opens (he is detained). With a
// valid claim there is no capital charge. Seized people are fed and lose health like pledged people.
import { describe, expect, it } from "vitest";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";
import { act, at, idx, start, types } from "../../fixtures/systems-c/world.ts";

const VICTIM = "person.ili_ippalsam";
const HELD = "person.shumi_kum"; // of Ili-ippalsam's household, a free man (awilum)

function held(lawful: boolean, setup: (s: GameState) => void = () => {}): GameState {
  const s = at(start(3, "silent"), { place: "place.family_house", day: 10, watch: "night" });
  s.law.seizures.push({ id: "seizure_1", kind: "person", victim: VICTIM, ref: HELD, day: 8, lawful, job: null, grains: 0, released: false });
  const n = s.people[HELD];
  n.pledged_to_player = true;
  n.work_level = "hard";
  n.health = 1;
  setup(s);
  return s;
}

describe("death in custody (§11.6)", () => {
  it("a seized free person loses health at dawn (hard work) and dies at 0", () => {
    const r = act(held(true), "wait", { watches: 1 });
    expect(r.state.people[HELD].alive).toBe(false);
    expect(types(r.events)).toContain("death");
  });

  it("no valid claim: a capital case against the player opens and he is detained", () => {
    const r = act(held(false), "wait", { watches: 1 });
    const c = Object.values(r.state.cases).find((x) => x.defendant === "player" && x.capital);
    expect(c).toBeDefined();
    expect(c!.claimant).toBe(VICTIM);
    expect(r.state.player.detained).not.toBeNull();
    expect(types(r.events)).toContain("summons");
  });

  it("a valid claim behind the seizure: no capital charge", () => {
    const r = act(held(true), "wait", { watches: 1 });
    expect(Object.values(r.state.cases).some((x) => x.capital)).toBe(false);
  });

  it("a slave (wardum) dying is never capital", () => {
    const slave = idx.set.people.find((p) => p.class === "wardum")!;
    const s = held(false, (x) => {
      x.law.seizures[0].ref = slave.id;
      x.people[HELD].pledged_to_player = false;
      x.people[slave.id].pledged_to_player = true;
      x.people[slave.id].work_level = "hard";
      x.people[slave.id].health = 1;
    });
    const r = act(s, "wait", { watches: 1 });
    expect(r.state.people[slave.id].alive).toBe(false);
    expect(Object.values(r.state.cases).some((x) => x.capital)).toBe(false);
  });
});
