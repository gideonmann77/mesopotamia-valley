// The guide (client §5.3 "Guide"): the client draws the engine's lead (engine §16 "The guide",
// tested on the recorded sessions in tests/back-to-ur/engine/guide.test.ts) and says why once,
// as the player's thought, when the lead changes.
import { describe, expect, it } from "vitest";
import { guideTargets, guideChange } from "../../../src/back-to-ur/web/src/ui/guide.ts";
import { realGame } from "./real.ts";

describe("guide targets (§5.3)", () => {
  it("before the toll is paid there is no guide", () => {
    const g = realGame(5);
    expect(guideTargets(g.view())).toEqual({ primary: null, others: [] });
  });
  it("after the toll the client draws the engine's lead and the others", () => {
    const g = realGame(5);
    g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    g.act("give", { person: "person.ipiq_marduk", silver_grains: 36 });
    const v = g.view();
    const t = guideTargets(v);
    expect(t.primary).toEqual(v.guide.primary);
    expect(t.others).toEqual(v.guide.others);
    expect(t.primary).not.toBeNull();
  });
  it("the why is said once when the lead changes, never again for the same lead", () => {
    const g = realGame(5);
    g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    g.act("give", { person: "person.ipiq_marduk", silver_grains: 36 });
    const v = g.view();
    const guide = { ...v.guide, why: "You have eaten; there is no need of it now." };
    const first = guideChange(null, guide);
    expect(first.say).toBe("You have eaten; there is no need of it now.");
    expect(guideChange(first.key, guide).say).toBeNull();
    const home = { primary: { job: null, title: "Your house", district: "district.old_quarter", place: "place.family_house", person: null }, others: [], why: "It is evening: be home before dark; your house is in the Old Quarter." };
    expect(guideChange(first.key, home).say).toBe(home.why);
  });
});

import { callsDue } from "../../../src/back-to-ur/web/src/ui/guide.ts";

describe("the buyer calls out (client §5.3, engine §16)", () => {
  const toll = () => {
    const g = realGame(5);
    g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    g.act("give", { person: "person.ipiq_marduk", silver_grains: 36 });
    return g.view();
  };
  it("within four tiles, once per watch; not farther, not twice", () => {
    const v = toll();
    const at = new Map([["person.sin_remeni", { x: 13, y: 10 }]]);
    const said = new Set<string>();
    expect(callsDue(v, { x: 30, y: 10 }, at, said)).toEqual([]);
    const due = callsDue(v, { x: 10, y: 10 }, at, said);
    expect(due).toEqual([{ person: "person.sin_remeni", text: "You there, off the boat — is that tin in your bundle? Show me; I buy for the House of the Quay." }]);
    expect(callsDue(v, { x: 10, y: 10 }, at, said)).toEqual([]);
  });
});

import { BumpCounter } from "../../../src/back-to-ur/web/src/ui/guide.ts";

describe("walking into an edge is never silent (analysis C18: thirteen silent bumps)", () => {
  it("the third bump in four seconds says there is no way through and where the guide leads; once a tile", () => {
    const b = new BumpCounter();
    const lead = { job: null, title: "Your house", district: "district.old_quarter", place: "place.family_house", person: null };
    expect(b.bump("3,4,1,0", 0, lead, "The Old Quarter")).toBeNull();
    expect(b.bump("3,4,1,0", 1, lead, "The Old Quarter")).toBeNull();
    expect(b.bump("3,4,1,0", 2, lead, "The Old Quarter")).toBe("No way through here. Your house: in The Old Quarter.");
    expect(b.bump("3,4,1,0", 3, lead, "The Old Quarter")).toBeNull();
    expect(new BumpCounter().bump("k", 0, null, "") ?? new BumpCounter().bump("k", 0, null, "")).toBeNull();
    const c = new BumpCounter();
    c.bump("k", 0, null, ""); c.bump("k", 1, null, "");
    expect(c.bump("k", 2, null, "")).toBe("No way through here.");
  });
});
