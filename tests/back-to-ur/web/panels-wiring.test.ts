// Panel wiring that is pure enough to test without a browser (docs/client/README.md §5.4, §5.7,
// §5.12, §7.1, §8): the dialogue's choice lists stay within nine and offer only what the view
// offers; deadlines are written as dates; the omen's subject depends on the content id alone.

import { describe, expect, it } from "vitest";
import type { ContentBundle, View } from "../../../src/back-to-ur/web/src/api.ts";
import { Store } from "../../../src/back-to-ur/web/src/store.ts";
import { BUNDLE, realGame } from "./real.ts";
import { talkChoices, knownSubjects, type TalkEnv } from "../../../src/back-to-ur/web/src/ui/talk.ts";
import type { Choice } from "../../../src/back-to-ur/web/src/ui/dialogue.ts";
import { dateOfDay } from "../../../src/back-to-ur/web/src/ui/content.ts";
import { omenSubject, sceneLines } from "../../../src/back-to-ur/web/src/panels/rite.ts";

const content = BUNDLE as ContentBundle;
/** A real view: seed 11 at the quay market at dawn, where Bēltāni keeps her booth. */
const fixtureView = (_c: ContentBundle): View => {
  const g = realGame(11, { place: "place.quay_market" });
  g.act("approach", { person: "person.beltani" });
  return g.view();
};

function env(v: View) {
  const store = new Store();
  store.setContent(content);
  store.setView("g", 1, v);
  const shown: Choice[][] = [];
  const opened: string[] = [];
  const e: TalkEnv = { store, send: async () => null, show: (c) => shown.push(c), open: (p) => opened.push(p), close: () => undefined };
  return { e, shown, opened };
}

describe("§7.1 dialogue choices", () => {
  it("offers only Go on your way to a person who has gone (§5.4, engine §17.4)", () => {
    const v = fixtureView(content);
    v.district.people = v.district.people.filter((p) => p.id !== "person.beltani");
    const { e } = env(v);
    expect(talkChoices(e, "person.beltani").map((x) => x.label)).toEqual(["Go on your way"]);
  });

  it("never shows more than nine choices, ending with Go on your way", () => {
    const { e } = env(fixtureView(content));
    const c = talkChoices(e, "person.beltani");
    expect(c.length).toBeLessThanOrEqual(9);
    expect(c[c.length - 1].label).toBe("Go on your way");
    expect(c.map((x) => x.label)).toEqual(expect.arrayContaining(["And you?", "Ask about work", "Ask about…", "Show…", "Trade", "Credit…", "More…"]));
  });

  it("offers Trade, Credit and More only when the view offers their actions", () => {
    const v = fixtureView(content);
    v.actions_available = ["talk"];
    v.credit = [];
    const { e } = env(v);
    const labels = talkChoices(e, "person.beltani").map((x) => x.label);
    expect(labels).not.toContain("Trade");
    expect(labels).not.toContain("Credit…");
    expect(labels).not.toContain("More…");
  });

  it("offers the tablet of the king first to a toll inspector, and under Show… to others (§7.1)", () => {
    const v = fixtureView(content);
    // he is present where the player stands (a person who has gone is offered only Go on your way)
    v.district.people = v.district.people.filter((p) => p.id !== "person.ipiq_marduk");
    v.district.people.push({ id: "person.ipiq_marduk", name: "Ipiq-Marduk", role: "toll_inspector", title: "toll inspector", place: v.player.place, at_door: false, spot: null, x: null, y: null, looks: null, met: false, situation: null, activity: "toll_inspector" });
    v.player.pass_shown = false; // not yet shown: once shown it is not offered again (B13)
    const { e } = env(v);
    const c = talkChoices(e, "person.ipiq_marduk");
    expect(c[0].label).toBe("Show him the tablet of the king — he asked for it");
    expect(c.length).toBeLessThanOrEqual(9);
    expect(talkChoices(e, "person.beltani")[0].label).toBe("And you?");
  });

  it("puts an open errand's ask first: give the toll to the inspector (§7.1, §7 shot 5)", async () => {
    const { realGame } = await import("./real.ts");
    const g = realGame(11);
    g.act("approach", { person: "person.ipiq_marduk" });
    g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    const store = g.store();
    const opened: [string, unknown][] = [];
    const e: TalkEnv = { store, send: async () => null, show: () => undefined, open: (p, x) => opened.push([p, x]), close: () => undefined };
    const c = talkChoices(e, "person.ipiq_marduk");
    // A5: said as he says it ("a fifth of a shekel — thirty-six grains")
    expect(c[0].label).toBe("Give what he asks: 36 grains, a fifth of a shekel");
    void c[0].run();
    expect(opened[0]).toEqual(["give", { person: "person.ipiq_marduk" }]);
  });

  it("says what Show…, Credit… and More… hold, in words beside them (§5.4)", () => {
    const fv = fixtureView(content);
    fv.player.pass_shown = false;
    const { e } = env(fv);
    const c = talkChoices(e, "person.beltani");
    const hint = (l: string) => c.find((x) => x.label === l)?.hint;
    expect(hint("Show…")).toBe("your seal or the tablet of the king");
    expect(hint("Credit…")).toMatch(/^(lend|borrow|collect|repay)(, (lend|borrow|collect|repay))*( or (lend|borrow|collect|repay))?$/);
    expect(hint("More…")).toMatch(/give/);
    expect(hint("Go on your way")).toBe("end the talk");
  });

  it("says what Go on your way does when the person has asked for something (§5.4)", async () => {
    const { realGame } = await import("./real.ts");
    const g = realGame(11);
    g.act("approach", { person: "person.ipiq_marduk" });
    g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    const e: TalkEnv = { store: g.store(), send: async () => null, show: () => undefined, open: () => undefined, close: () => undefined };
    const c = talkChoices(e, "person.ipiq_marduk");
    expect(c[c.length - 1].hint).toBe("leave without giving it; he will still ask");
  });

  it("asks before an attack", () => {
    const { e, shown } = env(fixtureView(content));
    const more = talkChoices(e, "person.beltani").find((x) => x.label === "More…")!;
    void more.run();
    const attack = shown[0].find((x) => x.label === "Attack…")!;
    void attack.run();
    expect(shown[1].map((x) => x.label)).toEqual(["Attack Bēltāni: yes", "No"]);
  });

  it("Ask about lists only what this person can speak of, in the engine's order (engine §17.4)", () => {
    const v = fixtureView(content);
    const { e, shown } = env(v);
    talkChoices(e, "person.beltani").find((x) => x.label === "Ask about…")!.run();
    // engine §17.4.1: the topics, in the engine's order and its words (no "About …" heading)
    const topics = v.here.person!.topics;
    expect(shown[0].slice(0, -1).map((x) => x.id)).toEqual(topics.slice(0, 7).map((x) => `about-${x.subject}`));
    expect(shown[0][0].label).toBe("Yourself");
    // visited places that are not hers are not offered
    expect(knownSubjects(e.store, "person.beltani").map((x) => x.id)).toEqual(topics.map((t) => t.subject));
  });
  it("pages the Ask about list at seven subjects plus Other things and Back", () => {
    const v = fixtureView(content);
    v.here.person!.topics = [{ subject: "person.beltani", label: "Yourself" }, ...Array.from({ length: 12 }, (_, i) => ({ subject: `place.p${i}`, label: `Place ${i}` }))];
    const { e, shown } = env(v);
    talkChoices(e, "person.beltani").find((x) => x.label === "Ask about…")!.run();
    expect(shown[0].length).toBe(9);
    expect(shown[0].slice(-2).map((x) => x.label)).toEqual(["Other things…", "Back"]);
  });
});

describe("§5.7 deadlines are dates, never days left", () => {
  const months = [
    { id: "m8", number: 8, yearname: "y10" }, { id: "m9", number: 9, yearname: "y10" }, { id: "m10", number: 10, yearname: "y10" },
  ];
  const years = [{ id: "y10", king: "samsu_iluna", year: 10 }];
  it("maps a game day to the written day of its month (four days a month: 1, 8, 15, 22)", () => {
    expect(dateOfDay(0, months, years)).toMatch(/^Day 1 · month viii/);
    expect(dateOfDay(6, months, years)).toMatch(/^Day 15 · month ix · year 10/);
    expect(dateOfDay(11, months, years)).toMatch(/^Day 22 · month x/);
  });
  it("falls back to the day number past the calendar", () => {
    expect(dateOfDay(40, months, years)).toBe("day 40");
  });
});

describe("§5.12 omen scenes depend on the content id only", () => {
  it("draws oil, a liver, birds or a flame by id", () => {
    expect(omenSubject("remedy.oil_omen")).toBe("oil");
    expect(omenSubject("remedy.extispicy")).toBe("liver");
    expect(omenSubject("omen.bird_flight")).toBe("birds");
    expect(omenSubject("omen.lamp")).toBe("flame");
    expect(omenSubject(null)).toBe("oil");
  });
});

describe("§10 errors are plain and honest", async () => {
  const { errorLine } = await import("../../../src/back-to-ur/web/src/ui/errors.ts");
  const { ApiError } = await import("../../../src/back-to-ur/web/src/api.ts");
  it("says plainly that an action is not in this build, without Retry and not in the world's voice", () => {
    const r = errorLine(new ApiError(501, "not_implemented", "x"), "swear");
    expect(r.retry).toBe(false);
    expect(r.line).toMatch(/not in this build of the game yet/);
    expect(r.line).not.toMatch(/scribe/i);
  });
  it("says why the engine refused, plainly, in its own words with no prefix, and offers no Retry for a refusal (§10, §5.0 rule 7)", () => {
    expect(errorLine(new ApiError(409, "not_here", "Sîn-rēmēni is not here"), "attack")).toEqual({ line: "Sîn-rēmēni is not here.", retry: false });
    expect(errorLine(new ApiError(409, "not_enough_silver", "you have only 4 grains."), "buy").line).toBe("You have only 4 grains.");
  });
  it("offers Retry for a server error and a stale view", () => {
    expect(errorLine(new ApiError(500, "error", "boom"), "talk")).toEqual({ line: "The scribe could not record that (error 500). Try again.", retry: true });
    expect(errorLine(new ApiError(409, "stale", "x"), "talk").retry).toBe(true);
  });
});

describe("the oath is offered only where and when it can be sworn (§5.10)", async () => {
  const { oathHint } = await import("../../../src/back-to-ur/web/src/panels/court.ts");
  const setup = { cases: [{ against: "person.sin_remeni", claim: { kind: "silver", grains: 540 }, stage: "oath_ordered", swearer: "player", statement_true: true }] } as never;
  it("away from the court, Swear waits and says when and where", () => {
    const v = realGame(11, setup).view();
    expect(oathHint(v, "Day 15, morning")).toBe("You swear when the court sits (Day 15, morning), at the Dublamah or the court that hears the case. Go there then.");
  });
  it("at the court in session, nothing holds the oath back", () => {
    const v = realGame(11, setup).view();
    expect(oathHint({ ...v, actions_available: [...v.actions_available, "swear"] } as never, "x")).toBeNull();
  });
});

describe("investigating starts with what the commission rests on (§5.7)", async () => {
  const { defaultMethod } = await import("../../../src/back-to-ur/web/src/panels/commissions.ts");
  it("reads the tablet first when there is one, else visits the debtor", () => {
    expect(defaultMethod({ tablet: "tab_1" })).toBe("read");
    expect(defaultMethod({ tablet: null })).toBe("visit_debtor");
  });
});

describe("the credit form offers only loans that can be written (§7.1, engine §9.2)", async () => {
  const { loanTypesFor } = await import("../../../src/back-to-ur/web/src/panels/credit.ts");
  const templates = (BUNDLE as unknown as { templates: { id: string; kind: string; loan_type: string | null; slots: Record<string, string> }[] }).templates;
  it("silver: hubullum first (the default), then the others with a silver template", () => {
    expect(loanTypesFor(templates, "silver")).toEqual(["hubullum", "qiptum", "partnership"]);
  });
  it("barley: qiptum first (the default), and a plain loan", () => {
    expect(loanTypesFor(templates, "barley")).toEqual(["qiptum", "hubullum", "simple"]);
  });
});

describe("a loan waits for its two witnesses (engine §9.2: two people present who are not parties)", async () => {
  const { witnessHint } = await import("../../../src/back-to-ur/web/src/panels/credit.ts");
  it("says how many more are needed, and where none are here, to find people first", () => {
    expect(witnessHint(0, 0)).toBe("A loan needs two witnesses who are here and not parties to it. No one else is here: go where people are.");
    expect(witnessHint(3, 1)).toBe("Choose one more witness.");
    expect(witnessHint(3, 0)).toBe("Choose two witnesses.");
    expect(witnessHint(3, 2)).toBeNull();
  });
});

describe("§5.4 a reply of several lines", () => {
  it("keeps every line of one reply, paged, and starts afresh after the next choice", async () => {
    const { speechAfter } = await import("../../../src/back-to-ur/web/src/ui/dialogue.ts");
    const rumour = 'Ipiq-Marduk says: "A new king\'s decree will break all debts."';
    const reading = 'Ipiq-Marduk: "Borrow now, and you will never have to pay."';
    // the first line after a choice replaces what was said before
    expect(speechAfter("Ipiq-Marduk: \"Well met.\"", rumour, true)).toBe(rumour);
    // a later line of the same reply follows it, never replaces it
    expect(speechAfter(rumour, reading, false)).toBe(`${rumour}\n${reading}`);
  });
});

describe("a rite's result is said once (analysis C16)", () => {
  it("the scene's lines drop a repeat of the same words", () => {
    expect(sceneLines("You pour water.", "The god accepts it.", ["The god accepts it.", "You pour water.", "Your house is easier."])).toEqual(["You pour water.", "The god accepts it.", "Your house is easier."]);
  });
});
