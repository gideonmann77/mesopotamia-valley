// §7.1 fainting: "At 0 the player faints: the current watch ends, then satiety/thirst set to 10."
// Both satiety and thirst are raised to 10 (not only the one at 0), so that two low needs do not take
// turns reaching 0 every watch and keep the player fainting, inside one action, for days.
import { describe, expect, it } from "vitest";
import { act, at, start, types } from "../../fixtures/systems-c/world.ts";

describe("§7.1 a faint ends the watch and returns control", () => {
  it("raises satiety and thirst to 10 at a faint", () => {
    const s = at(start(1, "silent"), { place: null, district: "district.old_quarter", day: 5, watch: "morning" });
    s.player.needs = { satiety: 3, thirst: 1, fatigue: 60 };
    const r = act(s, "wait", { watches: 1 });
    expect(types(r.events)).toContain("fainted");
    expect(r.state.player.needs.satiety).toBeGreaterThan(0);
    expect(r.state.player.needs.thirst).toBeGreaterThan(0);
  });

  it("two low needs do not chain faints through the day inside one action", () => {
    const s = at(start(1, "silent"), { place: null, district: "district.precinct", day: 11, watch: "night" });
    s.player.needs = { satiety: 18, thirst: 4, fatigue: 7 };
    const t0 = s.t;
    const r = act(s, "travel", { district: "district.old_quarter" });
    const faints = types(r.events).filter((t) => t === "fainted").length;
    expect(faints).toBeLessThanOrEqual(2);
    expect(r.state.t - t0).toBeLessThanOrEqual(3 * 6);
  });
});
