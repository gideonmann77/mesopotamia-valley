// Credit as a player meets it (issue #33; engine §9.2, §9.4, §9.5, §17.4 talk): who would borrow
// says so when asked about work, and a loan made in the lane of booths on the last afternoon of a
// month falls due at the next month's first dawn, then is collected, defaults, is extended and is
// forgiven — on the REAL content, through actions only (after a scripted start, engine §2.1).
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, setup, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import type { GameEvent } from "../../../src/back-to-ur/engine/types/events.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);

function game(su: Record<string, unknown>, seed = 11) {
  let state: GameState = setup.apply(idx, newGame(idx, seed).state, su);
  const act = (type: string, params: Record<string, unknown> = {}): GameEvent[] => {
    const r = apply(idx, state, { type, params } as never);
    state = r.state;
    return r.events;
  };
  return { get state() { return state; }, get view() { return viewOf(idx, state); }, act };
}

const said = (evs: GameEvent[]) => evs.filter((e) => e.type === "said").map((e) => e.text).join(" ");

describe("who would borrow says so (#33, engine §9.2)", () => {
  it("asked about work, the school's scribe, short of silver, asks for a loan before a scribe", () => {
    const g = game({ watch: "afternoon", start_day: 3, place: "place.lane_of_booths" });
    const evs = g.act("talk", { person: "person.awil_ilim", topic: "work" });
    expect(said(evs)).toMatch(/lend me/i);
    expect(said(evs)).toMatch(/shekel/);
  });
  it("a man with silver to spare does not", () => {
    const g = game({ watch: "morning", place: "place.lane_of_booths" });
    const evs = g.act("talk", { person: "person.ili_ippalsam", topic: "work" });
    expect(said(evs)).not.toMatch(/lend me/i);
  });
});

describe("the toll officer asks for the tablet of the king when greeted (#34, client §7 shot 4)", () => {
  it("before it is shown he asks for it; after, he only greets", () => {
    const g = game({});
    g.act("approach", { person: "person.ipiq_marduk" });
    expect(said(g.act("talk", { person: "person.ipiq_marduk", topic: "greet" }))).toMatch(/tablet of the king/i);
    expect(g.view.here.person!.says).toMatch(/tablet of the king/i);
    g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    expect(said(g.act("talk", { person: "person.ipiq_marduk", topic: "greet" }))).not.toMatch(/show me/i);
  });
});

describe("a loan from lending to the due date, collecting, default, extension and forgiveness (#33)", () => {
  it("plays through on the real content", () => {
    // afternoons in the lane of booths: Awīl-ilim and Lamassāni are there, short of silver
    const g = game({ watch: "afternoon", start_day: 2, place: "place.lane_of_booths", grant: { goods: [{ good: "item.bread", qty: 8 }, { good: "item.beer_bowl", qty: 8 }] } });
    const lane = () => g.view.district.people.filter((p) => p.place === "place.lane_of_booths" && !p.at_door).map((p) => p.id);
    const month = g.view.time.month;
    const lend = (person: string) => {
      const wit = lane().filter((p) => p !== person).slice(0, 2);
      return g.act("lend", { person, kind: "silver", amount: 180, loan_type: "hubullum", due: { month, year: g.view.time.year }, witnesses: wit });
    };
    /** wait watch by watch until `watch` (after the next dawn when `nextDay`) */
    const until = (watch: string, nextDay = false) => {
      let dawn = !nextDay;
      for (let i = 0; i < 12 && !(dawn && g.view.time.watch === watch); i++) {
        if (g.act("wait", { watches: 1 }).some((e) => e.type === "day_began")) dawn = true;
        const has = (good: string) => g.view.player.inventory.some((l) => l.good === good && l.where === "carried");
        if (g.view.player.needs.food >= 2 && has("item.bread")) g.act("eat", { good: "item.bread", lots: 1 });
        if (g.view.player.needs.drink >= 2 && has("item.beer_bowl")) g.act("drink", { source: "item.beer_bowl" });
      }
    };
    expect(lane()).toEqual(expect.arrayContaining(["person.awil_ilim", "person.lamassani"]));
    const a = lend("person.awil_ilim");
    expect(a.map((e) => e.type)).toEqual(expect.arrayContaining(["tablet_received", "loan_written"]));
    // the next afternoon, the last of the month
    until("afternoon", true);
    expect(lane()).toContain("person.lamassani");
    // not yet due: collecting is refused
    expect(() => g.act("collect", { tablet: g.view.credit[0].tablet })).toThrow(/not yet due/);
    expect(lend("person.lamassani").map((e) => e.type)).toContain("loan_written");
    expect(g.view.credit.map((c) => [c.counterparty, c.status_word, c.owed_grains])).toEqual([
      ["person.awil_ilim", "open", 216],
      ["person.lamassani", "open", 216],
    ]);
    const tabA = g.view.credit[0].tablet, tabL = g.view.credit[1].tablet;
    // home to sleep; the month turns, and at its first dawn both loans are due
    g.act("enter", { place: "place.family_house" });
    g.act("sleep", {});
    g.act("leave", {});
    expect(g.view.time.month).not.toBe(month);
    expect(g.view.credit.map((c) => c.status_word)).toEqual(["due", "due"]);
    // collect from each in the lane, where they come again in the afternoon (§17.4: the debtor present)
    until("afternoon");
    g.act("enter", { place: "place.lane_of_booths" });
    expect(lane()).toEqual(expect.arrayContaining(["person.awil_ilim", "person.lamassani"]));
    const paid = g.act("collect", { tablet: tabA });
    expect(paid.map((e) => e.type)).toContain("payment");
    const def = g.act("collect", { tablet: tabL });
    expect(def.map((e) => e.type)).toContain("default");
    // she is a woman: the words say so (#33 play-through)
    expect(def.find((e) => e.type === "default")!.text).toMatch(/She pleads hardship/);
    expect(g.view.credit[1].status_word).toBe("defaulted");
    // a defaulted debt: extend it (she is present), then forgive it (the tablet is broken)
    expect(g.act("extend", { tablet: tabL, months: 1 }).map((e) => e.type)).toContain("extended");
    expect(g.view.credit[1].status_word).toBe("extended");
    expect(g.act("forgive", { tablet: tabL }).map((e) => e.type)).toEqual(expect.arrayContaining(["forgiven", "tablet_broken"]));
    expect(g.view.tablets.find((t) => t.id === tabL)!.state_word).toBe("broken");
    return void [tabA, tabL];
  });
});

describe("setup grant.loans: a loan already written (engine §2.1), for the pledge's forfeiture", () => {
  it("a defaulted loan to Sîn-rēmēni with his slave pledged can be forfeited; the slave is then the player's", () => {
    const g = game({ place: "place.boat_landing", grant: { loans: [{ debtor: "person.sin_remeni", kind: "silver", amount: 540, loan_type: "hubullum", status: "defaulted", pledge: { person: "person.ahassunu" } }] } });
    const c = g.view.credit[0];
    expect(c).toMatchObject({ role: "creditor", counterparty: "person.sin_remeni", status_word: "defaulted", pledge: { kind: "slave", ref: "person.ahassunu" } });
    expect(g.view.tablets.some((t) => t.id === c.tablet)).toBe(true);
    expect(g.act("forfeit_pledge", { tablet: c.tablet }).map((e) => e.type)).toContain("pledge_forfeited");
    expect(g.state.people["person.ahassunu"].owned_by_player).toBe(true);
  });
  it("rejects an unknown debtor or status", () => {
    expect(() => game({ grant: { loans: [{ debtor: "person.nobody", kind: "silver", amount: 180 }] } })).toThrow(/unknown person/);
    expect(() => game({ grant: { loans: [{ debtor: "person.sin_remeni", kind: "silver", amount: 180, status: "lost" }] } })).toThrow(/status/);
  });
});
