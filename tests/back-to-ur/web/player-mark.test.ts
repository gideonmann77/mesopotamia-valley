// The player is found at a glance (client §3): a shawl band in a colour no other figure wears, and
// a "You" label that shows for a few seconds on first appearance and after each district change.
import { describe, expect, it } from "vitest";
import { figureSpec, PLAYER_TRIM } from "../../../src/back-to-ur/web/src/figures/spec.ts";
import { youOpacity, YOU_SECONDS } from "../../../src/back-to-ur/web/src/ui/overlay.ts";

describe("the player's figure", () => {
  it("wears a band colour reserved for him", () => {
    const roles = ["merchant", "priest", "widow", "scribe", "toll_inspector", "porter", "boatman", "judge", "diviner"];
    for (let i = 0; i < 400; i++) {
      const s = figureSpec({ id: `person.n${i}`, role: roles[i % roles.length], sex: i % 2 ? "f" : "m", class: i % 3 ? "awilum" : "mushkenum" });
      expect(s.trim).not.toBe(PLAYER_TRIM);
      expect(s.cloth).not.toBe(PLAYER_TRIM);
    }
  });
  it("is labelled 'You' for four seconds, fading over the last one", () => {
    expect(YOU_SECONDS).toBe(4);
    expect(youOpacity(0)).toBe(1);
    expect(youOpacity(2.9)).toBe(1);
    expect(youOpacity(3.5)).toBeCloseTo(0.5);
    expect(youOpacity(4)).toBe(0);
    expect(youOpacity(-1)).toBe(1);
  });
});
