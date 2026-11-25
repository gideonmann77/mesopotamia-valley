// The first day, for real (plans/first-day-for-real): the client's pure pieces, on real games.
import { describe, expect, it } from "vitest";
import { errandTrade } from "../../../src/back-to-ur/web/src/ui/offers.ts";
import { refusedResult } from "../../../src/back-to-ur/web/src/ui/trade-help.ts";
import { realGame } from "./real.ts";

const toll = () => {
  const g = realGame(11);
  g.act("approach", { person: "person.ipiq_marduk" });
  g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
  g.act("give", { person: "person.ipiq_marduk", silver_grains: 36 });
  g.act("leave");
  return g;
};

describe("§5.5 the trade view opens on what an open errand asks", () => {
  it("at the quay booths at dawn after the toll: Buy, flat bread (the eat errand)", () => {
    const g = toll();
    g.act("enter", { place: "place.quay_market" });
    expect(errandTrade(g.view())).toEqual({ mode: "buy", good: "item.bread" });
  });
  it("at the landing steps: Sell, tin (the tin errand)", () => {
    const g = toll();
    g.act("enter", { place: "place.boat_landing" });
    expect(errandTrade(g.view())).toEqual({ mode: "sell", good: "good.tin" });
  });
});

describe("§5.5 every Buy and Sell ends in a result line", () => {
  it("a refusal is the result line, in the world's words", () => {
    expect(refusedResult("buy", "you cannot carry that much")).toBe("Not bought: you cannot carry that much.");
    expect(refusedResult("sell", "Tin is not bought here.")).toBe("Not sold: tin is not bought here.");
  });
});

import { goalWords } from "../../../src/back-to-ur/web/src/ui/offers.ts";

describe("§5.7 every first-day errand card names one place and the person the giver named", () => {
  it("after the toll: no card says to buy from the inspector; the tin card names Sîn-rēmēni; each has its usual places", () => {
    const g = toll();
    const st = g.store();
    for (const j of g.view().jobs.filter((x) => x.goal && !x.status.startsWith("closed"))) {
      // the marker may fall back on anyone; only a sale is done with the person it marks
      const words = goalWords(j.goal, st, { ...j.markers[0], person: "person.ipiq_marduk" }.person)!;
      if (j.goal!.action !== "sell") expect(words, j.title).not.toMatch(/Ipiq-Marduk/);
      expect(j.usually, j.title).toBeTruthy();
    }
    const sell = g.view().jobs.find((j) => j.title === "Sell some of your tin")!;
    expect(goalWords(sell.goal, st, sell.markers.find((m) => m.person)?.person)).toBe("Sell your goods to Sîn-rēmēni.");
  });
});

import { Store } from "../../../src/back-to-ur/web/src/store.ts";
import { talkChoices, type TalkEnv } from "../../../src/back-to-ur/web/src/ui/talk.ts";
import { BUNDLE } from "./real.ts";
import type { View } from "../../../src/back-to-ur/web/src/api.ts";

function talkEnv(v: View): TalkEnv {
  const store = new Store();
  store.setContent(BUNDLE);
  store.setView("g", 1, v);
  return { store, send: async () => null, show: () => undefined, open: () => undefined, close: () => undefined };
}

describe("§5.4 the matter comes first in the conversation", () => {
  it("at the toll, the first choice is 'Show him the tablet of the king — he asked for it'; once shown, it is not offered again", () => {
    const g = realGame(11);
    g.act("approach", { person: "person.ipiq_marduk" });
    const first = talkChoices(talkEnv(g.view()), "person.ipiq_marduk");
    expect(first[0].label).toBe("Show him the tablet of the king — he asked for it");
    g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    const after = talkChoices(talkEnv(g.view()), "person.ipiq_marduk");
    expect(after.map((c) => c.label).join("|")).not.toMatch(/tablet of the king/);
  });
  it("with Sîn-rēmēni where he buys tin, the first choice is 'Sell your tin'", () => {
    const g = toll();
    g.act("enter", { place: "place.boat_landing" });
    g.act("approach", { person: "person.sin_remeni" });
    const c = talkChoices(talkEnv(g.view()), "person.sin_remeni");
    expect(c[0]).toMatchObject({ label: "Sell your tin", id: "talk-sell_errand" });
  });
});

import { requestCard } from "../../../src/back-to-ur/web/src/ui/requests.ts";

describe("B14: every request's cost is a number, or costs no silver", () => {
  it("an escort without a fee costs the walk; a hire states its silver", () => {
    const nameOf = (id: string) => id;
    const esc = requestCard({ id: "h", kind: "escort", grains: null, good: null, target: null, label: "", goal: "", place: "place.gate_of_nanna", qty: null, favour: null, reward_grains: null, reward_goods: null } as never, "person.x", nameOf, "m");
    expect(esc.cost).not.toMatch(/the fee/);
    const hire = requestCard({ id: "h", kind: "hire", grains: 12, good: null, target: null, label: "", goal: "", place: null, qty: null, favour: null, reward_grains: null, reward_goods: null } as never, "person.x", nameOf, "m");
    expect(hire.cost).toMatch(/12 grains/);
  });
});
