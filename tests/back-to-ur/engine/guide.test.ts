// The guide (docs/engine/README.md §16 "The guide"): computed by the engine, so every client and
// every test read the same lead. Checked against the operator's two recorded sessions of
// 2026-11-24 at every step, and at the frames the review cites.
import { describe, expect, it } from "vitest";
import { splitTime } from "../../../src/back-to-ur/engine/calendar.ts";
import { viewOf } from "../../../src/back-to-ur/engine/index.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { act, idx, replay, S1, S2 } from "./recorded.ts";

const guideOf = (s: GameState) => viewOf(idx, s).guide;
const HOME = "place.family_house";

describe("the guide on both recorded sessions, at every step", () => {
  for (const id of [S1, S2]) {
    it(`${id}: the lead is nothing, the house, or an errand that can be done now; at evening and night abroad, the house`, () => {
      const r = replay(id);
      for (const step of r.steps) {
        const s = step.after;
        const v = viewOf(idx, s);
        const g = v.guide;
        const { watch } = splitTime(s.t);
        const tollPaid = s.lessons.fired.includes("first_silver_weighed");
        if (!tollPaid) { expect(g?.primary ?? null, `step ${step.i}`).toBeNull(); continue; }
        const homeNamed = s.player.visited_places.includes(HOME) || v.jobs.some((j) => j.goal?.params.place === HOME);
        if ((watch === "evening" || watch === "night") && homeNamed && s.player.place !== HOME) {
          expect(g?.primary, `step ${step.i} ${watch}`).toMatchObject({ job: null, place: HOME });
          continue;
        }
        const p = g?.primary;
        if (!p || p.job === null) continue;
        const job = v.jobs.find((j) => j.id === p.job)!;
        expect(job.markers[0].now, `step ${step.i}: ${job.title} led while it cannot be done now`).toBe(true);
      }
    });
  }

  it("S1 at the toll, paid, not hungry: the lead is the tin where it can be sold now, and why the bread is not", () => {
    const r = replay(S1, 5);
    const g = guideOf(r.state)!;
    expect(g.primary).toMatchObject({ title: "Sell some of your tin", place: "place.boat_landing" });
    expect(g.why).toBe("You have eaten; there is no need of it now.");
  });

  it("S1 at the toll, paid, hungry: the lead is something to eat at the quay booths (dawn, same district)", () => {
    const r = replay(S1, 5);
    const s = structuredClone(r.state);
    s.player.needs.satiety = 40;
    expect(guideOf(s)?.primary).toMatchObject({ title: "Something to eat", place: "place.quay_market" });
  });

  it("S1 with bread bought: the eat errand is done, and the lead is the tin, where it can be sold now", () => {
    const r = replay(S1, 17);
    const p = guideOf(r.state)!.primary!;
    expect(p.title).toBe("Sell some of your tin");
    expect(["place.boat_landing", "place.merchants_assembly"]).toContain(p.place);
  });

  it("S1 in the Old Quarter at midday: the lead is his father's house, in the district he is in", () => {
    const r = replay(S1, 25); // he has crossed the rampart into the Old Quarter, not yet home
    expect(r.state.player.district).toBe("district.old_quarter");
    expect(guideOf(r.state)?.primary).toMatchObject({ title: "Your father's house", place: HOME });
  });

  it("an errand that cannot be done now says when it next can; the lead's change says why", () => {
    const r = replay(S1, 5);
    let s = r.state;
    while (splitTime(s.t).watch !== "night") s = { ...s, t: s.t + 1 };
    const v = viewOf(idx, s);
    const sell = v.jobs.find((j) => j.title === "Sell some of your tin")!;
    expect(sell.usually).toBe("Sîn-rēmēni buys tin at the Landing Steps at dawn and in the morning, and at the House of the Quay at midday and in the afternoon.");
    expect(sell.next).toMatch(/^Sîn-rēmēni buys tin at the Landing Steps at dawn/);
    expect(v.guide?.primary).toMatchObject({ job: null, place: HOME });
    expect(v.guide?.why).toMatch(/night/i);
  });

  it("a satisfied need is not led to: fed, the eat errand gives way to the next", () => {
    const r = replay(S1, 5);
    const s = structuredClone(r.state);
    s.player.needs.satiety = 100;
    const g = guideOf(s)!;
    expect(g.primary?.title).not.toBe("Something to eat");
    expect(g.why).toBe("You have eaten; there is no need of it now.");
  });
});

describe("the buyer's call and the usual places (engine §16)", () => {
  it("the tin errand carries Sîn-rēmēni's call while he can buy now, and none when he cannot", () => {
    const r = replay(S1, 5);
    const sell = viewOf(idx, r.state).jobs.find((j) => j.title === "Sell some of your tin")!;
    expect(sell.call).toEqual({ person: "person.sin_remeni", text: "You there, off the boat — is that tin in your bundle? Show me; I buy for the House of the Quay." });
    let s = r.state;
    while (splitTime(s.t).watch !== "evening") s = { ...s, t: s.t + 1 };
    expect(viewOf(idx, s).jobs.find((j) => j.title === "Sell some of your tin")!.call).toBeNull();
  });

  it("the eat errand's usual places name the giver's places with their hours", () => {
    const r = replay(S1, 5);
    const eat = viewOf(idx, r.state).jobs.find((j) => j.title === "Something to eat")!;
    expect(eat.usually).toMatch(/^Flat bread is sold at the Quay Booths at dawn, at the Cook-Shop/);
    expect(eat.usually).toMatch(/Reed Boat/);
  });

  it("the evening line abroad tells the way home", () => {
    const r = replay(S1, 5);
    let s = r.state;
    while (splitTime(s.t).watch !== "afternoon") s = { ...s, t: s.t + 1 };
    // wait across the turn into the evening, in the Quay
    let evs: { type: string; text: string }[] = [];
    for (let i = 0; i < 12 && splitTime(s.t).watch !== "evening"; i++) { const res = act(s, "wait", { watches: 1 }); s = res.state; evs = evs.concat(res.events); }
    const line = evs.find((e) => e.type === "ambient" && e.text.startsWith("Evening"))!;
    expect(line.text).toMatch(/Your house is in the Old Quarter, west of here\.$/);
  });

  it("at night abroad, someone in the street says to go home, with the way", () => {
    const r = replay(S1, 5);
    let s = r.state;
    s = act(s, "leave").state;
    let evs: { type: string; text: string; data?: unknown }[] = [];
    for (let i = 0; i < 40 && splitTime(s.t).watch !== "night"; i++) { const res = act(s, "wait", { watches: 1 }); s = res.state; evs = evs.concat(res.events); }
    const word = evs.find((e) => e.type === "said" && /go home/.test(e.text));
    expect(word?.text).toMatch(/: "Off the street, stranger\. The watch takes men who walk at night; go home and bar your door\." Your house is in the Old Quarter, west of here\.$/);
  });
});
