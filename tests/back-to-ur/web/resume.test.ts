// Resume (§10 Reload): what reopens when a saved game is opened.
import { describe, expect, it } from "vitest";
import { resumePanel } from "../../../src/back-to-ur/web/src/resume.ts";
import { realGame } from "./real.ts";

describe("resume (§10 Reload)", () => {
  it("opens nothing for a game in plain play", () => {
    expect(resumePanel(realGame(11).view())).toBeNull();
  });
  it("reopens the court when the player is ordered to swear", () => {
    const g = realGame(11, { cases: [{ against: "person.sin_remeni", claim: { kind: "silver", grains: 540 }, stage: "oath_ordered", swearer: "player", statement_true: true }] } as never);
    const v = g.view();
    expect(v.cases[0].options).toContain("swear");
    expect(resumePanel(v)).toEqual(["court", { case: v.cases[0].id }]);
  });
  it("reopens a fight, the flight and the record", () => {
    const v = realGame(11).view();
    expect(resumePanel({ ...v, combat: {} } as never)).toEqual(["combat", {}]);
    expect(resumePanel({ ...v, phase: "flight" } as never)).toEqual(["ending", { stage: "carry" }]);
    expect(resumePanel({ ...v, phase: "ended" } as never)).toEqual(["ending", {}]);
  });
});
