// What the interface offers, against real views and the real bundle (docs/client/README.md §5.5,
// §7.1; engine §3.2, §17.2, §17.4): per-place controls from the bundle's world verbs and the
// view's gate, per-target controls from interactables, the §17.2 quote rule, the §17.4
// enumerations, pledged people and forgery templates.
import { describe, expect, it } from "vitest";
import { CLAIM_KINDS, ORDER_KINDS, doorTried, errandAsk, whereNow, rentChoices, goalWords, forgeryTemplates, placeOffers, placeVerbActions, pledgedPeople, quoteFor, targetOffers, VERB_ACTIONS } from "../../../src/back-to-ur/web/src/ui/offers.ts";
import { BUNDLE, realGame } from "./real.ts";

const place = (id: string) => BUNDLE.places.find((p) => p.id === id)!;

describe("§7.1 per-place controls (engine §3.2 verb table)", () => {
  it("every world verb in the content maps to engine actions", () => {
    for (const p of BUNDLE.places) for (const v of (p as { actions?: string[] }).actions ?? []) expect(VERB_ACTIONS[v], `${p.id} verb ${v}`).toBeTruthy();
  });
  it("the school offers study; the quay market offers buy; neither offers sleep", () => {
    expect(placeVerbActions(place("place.school_house")).has("study")).toBe(true);
    expect(placeVerbActions(place("place.quay_market")).has("buy")).toBe(true);
    expect(placeVerbActions(place("place.quay_market")).has("sleep")).toBe(false);
  });
  it("offers an action only when the place allows it and the view offers it", () => {
    const g = realGame(11, { place: "place.quay_market" });
    const v = g.view();
    expect(placeOffers(place("place.quay_market"), v, "buy")).toBe(v.actions_available.includes("buy"));
    expect(placeOffers(place("place.quay_market"), v, "study")).toBe(false);
  });
  it("offers talk on a person only from that person's interactable actions", () => {
    const v = realGame(11).view();
    expect(targetOffers(v, "person.ipiq_marduk", "talk")).toBe(true);
    expect(targetOffers(v, "person.nobody", "talk")).toBe(false);
  });
});

describe("§17.2 quotes", () => {
  const e = { good: "item.bread", ask: [3, 2, 2] as [number, number, number], bid: [1, 1, 2] as [number, number, number], per_qty: 2, refused: false };
  it("is exact for per_qty", () => {
    expect(quoteFor(e, "buy", 0, 2)).toEqual({ grains: 3, exact: true });
  });
  it("is about ⌈qty × price[h] / per_qty⌉ for any other quantity, buying or selling", () => {
    expect(quoteFor(e, "buy", 0, 3)).toEqual({ grains: 5, exact: false });
    expect(quoteFor(e, "buy", 1, 1)).toEqual({ grains: 1, exact: false });
    expect(quoteFor(e, "sell", 2, 5)).toEqual({ grains: 5, exact: false });
  });
  it("matches the engine's sum for a real purchase of per_qty", () => {
    const g = realGame(11, { place: "place.quay_market" });
    const m = g.view().here.market.find((x) => x.good === "item.bread")!;
    const ev = g.act("buy", { good: "item.bread", qty: m.per_qty, haggle: 0, weights: "theirs" }).find((x) => x.type === "bought")!;
    expect(ev.data.grains).toBe(quoteFor(m, "buy", 0, m.per_qty).grains);
  });
});

describe("§17.4 enumerations", () => {
  it("claim kinds are exactly debt, silver, barley, goods, theft, injury, false_weights, kill", () => {
    expect(CLAIM_KINDS.map((k) => k.value)).toEqual(["debt", "silver", "barley", "goods", "theft", "injury", "false_weights", "kill"]);
  });
  it("order kinds are exactly enter, hold, field", () => {
    expect(ORDER_KINDS.map((k) => k.value)).toEqual(["enter", "hold", "field"]);
  });
});

describe("pledges and templates from the view and the bundle", () => {
  it("lists people pledged to the player, and no lots", () => {
    const v = { credit: [
      { tablet: "t1", role: "creditor", counterparty: "person.a", status_word: "open", pledge: { kind: "person", ref: "person.b" } },
      { tablet: "t2", role: "creditor", counterparty: "person.c", status_word: "open", pledge: { kind: "object", ref: "lot_3" } },
      { tablet: "t3", role: "debtor", counterparty: "person.d", status_word: "open", pledge: { kind: "slave", ref: "person.e" } },
      { tablet: "t4", role: "creditor", counterparty: "person.f", status_word: "open", pledge: null },
    ] } as never;
    expect(pledgedPeople(v)).toEqual(["person.b"]);
  });
  it("takes forgery templates from the bundle with their declared slots", () => {
    const t = forgeryTemplates((BUNDLE as unknown as { templates: never[] }).templates);
    expect(t.length).toBeGreaterThan(10);
    expect(t.find((x) => x.id === "tablet.silver_loan")!.slots).toMatchObject({ amount: "sum_silver", party_a: "person" });
  });
});

describe("an errand says what to do (§5.7)", () => {
  const g = realGame(11);
  g.act("approach", { person: "person.ipiq_marduk" });
  g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
  const store = g.store();
  const job = g.view().jobs.find((j) => j.goal)!;
  it("puts the toll in words", () => {
    expect(goalWords(job.goal, store)).toBe("Give Ipiq-Marduk ⅙ shekel 6 grains of silver.");
    expect(goalWords(null, store)).toBeNull();
  });
  it("an errand with no good named says what and to whom from its marker; and where it can be done now (§5.7 Commissions)", () => {
    const g2 = realGame(5);
    g2.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    g2.act("give", { person: "person.ipiq_marduk", silver_grains: 36 });
    const st = g2.store();
    const sell = g2.view().jobs.find((j) => j.title === "Sell some of your tin")!;
    expect(goalWords(sell.goal, st, sell.markers[0]?.person)).toBe("Sell your goods to Sîn-rēmēni.");
    expect(whereNow(sell, st)).toBe("Now: Sîn-rēmēni, at The Landing Steps, in the Quay");
    const eat = g2.view().jobs.find((j) => j.title === "Something to eat")!;
    expect(goalWords(eat.goal, st)).toBe("Buy flat bread, or bring some you carry.");
    // #47: a goal of more than one says how many
    expect(goalWords({ action: "buy", params: { good: "item.bread", qty: 2 } } as never, st)).toBe("Buy 2 flat bread (one at a time or together).");
    expect(whereNow({ ...eat, markers: eat.markers.map((m) => ({ ...m, now: false })) }, st)).toMatch(/^Not now: The Quay Booths, in the Quay/);
  });
  it("tells the give form what the person is owed by an open errand", () => {
    expect(errandAsk(g.view(), "person.ipiq_marduk")).toEqual({ silver_grains: 36 });
    expect(errandAsk(g.view(), "person.beltani")).toBeNull();
  });
});

import { creditorVerbs } from "../../../src/back-to-ur/web/src/panels/credit.ts";

describe("the creditor's verbs on a tablet follow the view's debt (#33)", () => {
  const row = (status_word: string, pledge: { kind: string; ref: string } | null = null) => ({ tablet: "tab_9", role: "creditor" as const, counterparty: "person.x", status_word, pledge }) as never;
  it("an owed debt offers collect, extend and forgive (the engine says when it is not yet due)", () => {
    expect(creditorVerbs(row("open"))).toEqual(["collect", "extend", "forgive"]);
    expect(creditorVerbs(row("defaulted"))).toEqual(["collect", "extend", "forgive"]);
  });
  it("forfeiting is offered only when the view shows a pledge on the debt", () => {
    expect(creditorVerbs(row("defaulted", { kind: "slave", ref: "person.s" }))).toEqual(["collect", "extend", "forgive", "forfeit_pledge"]);
  });
  it("a paid or forgiven debt offers nothing", () => {
    expect(creditorVerbs(row("paid"))).toEqual([]);
    expect(creditorVerbs(row("forgiven"))).toEqual([]);
  });
});

import { afterChoices } from "../../../src/back-to-ur/web/src/panels/combat.ts";

describe("after a fight, the choices name the opponent rightly", () => {
  it("him for a man, her for a woman; killing asks to be pressed again", () => {
    expect(afterChoices("m").map((a) => a.text)).toEqual(["Let him go", "Bind him", "Take his purse", "Kill him"]);
    expect(afterChoices("f").map((a) => a.text)).toEqual(["Let her go", "Bind her", "Take her purse", "Kill her"]);
    expect(afterChoices("f")[3].confirm).toBe("Kill her: press again");
  });
});

import { claimWords } from "../../../src/back-to-ur/web/src/ui/offers.ts";

describe("a claim in words, from the player's side of it", () => {
  it("as claimant the wrong was done to you; as defendant, to the one who claims", () => {
    expect(claimWords("injury", "claimant", "m")).toBe("an injury done to you");
    expect(claimWords("injury", "defendant", "m")).toBe("an injury done to him");
    expect(claimWords("silver", "defendant", "f")).toBe("silver owed to her");
    expect(claimWords("wrongful_seizure", "defendant", "m")).toBe("wrongful seizure");
  });
});

import { pickTarget } from "../../../src/back-to-ur/web/src/ui/affordances.ts";

describe("a click picks a person before anything else on the same tile (§5.3)", () => {
  it("a person standing on a place's letter tile is the one clicked", () => {
    const here = { kind: "here", tiles: [{ x: 5, y: 5 }] }, person = { kind: "person", tiles: [{ x: 5, y: 5 }] };
    expect(pickTarget([here, person], 5, 5)).toBe(person);
    expect(pickTarget([here, person], 5, 4)).toBe(person);
    expect(pickTarget([here], 5, 5)).toBe(here);
    expect(pickTarget([here, person], 9, 9)).toBeUndefined();
  });
});

import { cardSections } from "../../../src/back-to-ur/web/src/panels/commissions.ts";

describe("a commission card shows only what can be done with it (§5.7)", () => {
  it("an errand (it has a goal) is done by doing it: no investigation, no pressing, no report", () => {
    expect(cardSections({ status: "accepted", goal: { action: "give", params: {} } })).toEqual(["errand"]);
    expect(cardSections({ status: "accepted", goal: null })).toEqual(["found", "investigate", "press", "report"]);
    expect(cardSections({ status: "offered", goal: null })).toEqual(["found", "accept"]);
    expect(cardSections({ status: "offered", goal: { action: "give", params: {} } })).toEqual(["accept"]);
  });
});

import { keepInside, promptPlace } from "../../../src/back-to-ur/web/src/ui/overlay.ts";

describe("the prompt never covers the player (§5.3)", () => {
  it("sits above the target, or above the player's head when he is higher, with its pointer at the target", () => {
    // the target's top at y 300, the player's head at 320: above the target
    expect(promptPlace({ x: 500, y: 300 }, { x: 532, y: 320 }, 160, 1280)).toEqual({ x: 500, y: 294, pointer: 80 });
    // the player one row above the target: the prompt goes above his head, pointing at the target
    expect(promptPlace({ x: 500, y: 300 }, { x: 500, y: 268 }, 160, 1280)).toEqual({ x: 500, y: 262, pointer: 80 });
    // moved inside the window, the pointer still points at the target
    expect(promptPlace({ x: 20, y: 300 }, { x: 52, y: 320 }, 160, 1280)).toEqual({ x: 88, y: 294, pointer: 12 });
  });
});

describe("the prompt stays on screen (§5.3)", () => {
  it("a centred label near an edge is moved inside the window by 8 px", () => {
    expect(keepInside(1260, 200, 1280)).toBe(1272 - 100);
    expect(keepInside(20, 200, 1280)).toBe(108);
    expect(keepInside(640, 200, 1280)).toBe(640);
  });
});

describe("§5.1 a place card offers to rent only what is let here", () => {
  it("offers a room or a store where the place lets them, and nothing in your own house", () => {
    expect(rentChoices([{ kind: "storage" }, { kind: "porter" }])).toEqual([{ value: "storage", text: "a store" }]);
    expect(rentChoices([{ kind: "room" }, { kind: "storage" }]).map((c) => c.value)).toEqual(["room", "storage"]);
    expect(rentChoices([])).toEqual([]);
  });
});

describe("a shut door is tried with enter only for a private house an open commission marks (§5.3)", () => {
  it("an errand's marker on a private house (the House of Tablets) is not tried; a commission's is", () => {
    const g = realGame(5);
    const v = g.view();
    const door = { place: "place.school_house", kind: "private" as const, label: "", line: "", opens: null };
    const job = (goal: boolean, status = "accepted") => ({ id: "job_9", title: "t", giver: "person.eriba_sin", claim_text: "", reward: "", status, deadline_day: 0, deadline_label: "", tablet: null, dossier: [],
      markers: [{ district: "district.old_quarter", place: "place.school_house", person: null, now: false }], goal: goal ? { action: "talk", params: {} } : null, usually: null, next: null, call: null, concerns: null });
    expect(doorTried({ ...v, jobs: [job(true)] }, door)).toBe(false);
    expect(doorTried({ ...v, jobs: [job(false)] }, door)).toBe(true);
    expect(doorTried({ ...v, jobs: [job(false, "closed_done")] }, door)).toBe(false);
    expect(doorTried({ ...v, jobs: [job(false)] }, { ...door, kind: "closed" })).toBe(false);
    expect(doorTried({ ...v, jobs: [job(false)] }, { ...door, kind: "sealed" })).toBe(false);
  });
});
