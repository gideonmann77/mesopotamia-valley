// One calm screen (docs/client/README.md §5.0, §5.2, §5.4, §6, §7.2): the pure parts of the calm
// interface — the log ("What has happened"), the word line's reading time, the record mark, the
// market-day date and the sun-path, the conversation's topics and costs, and the here view's verbs.
import { describe, expect, it } from "vitest";
import type { View } from "../../../src/back-to-ur/web/src/api.ts";
import { Store } from "../../../src/back-to-ur/web/src/store.ts";
import { LogBook, readingMs, wordOfDay } from "../../../src/back-to-ur/web/src/ui/log.ts";
import { RECORD_MEANING, recordSvg } from "../../../src/back-to-ur/web/src/ui/record.ts";
import { marketDay, MARKET_DAY_TIP, ordinal, stripDate, sunPath } from "../../../src/back-to-ur/web/src/ui/frame.ts";
import { talkChoices, type TalkEnv } from "../../../src/back-to-ur/web/src/ui/talk.ts";
import { hereChoices } from "../../../src/back-to-ur/web/src/panels/place.ts";
import { PRESENTER_OF, presentation } from "../../../src/back-to-ur/web/src/events.ts";
import type { Choice } from "../../../src/back-to-ur/web/src/ui/dialogue.ts";
import { BUNDLE, realGame } from "./real.ts";

describe("the log: what has happened (§5.0 rule 1)", () => {
  it("keeps every line newest first, grouped by day and watch, an identical line of one watch once, and counts the unseen", () => {
    const log = new LogBook();
    expect(log.add("You eat the bread.", { key: "1/dawn", label: "The 1st, dawn" })).toBe(true);
    expect(log.add("You are hungry.", { key: "1/dawn", label: "The 1st, dawn" })).toBe(true);
    expect(log.add("You are hungry.", { key: "1/dawn", label: "The 1st, dawn" })).toBe(false);
    expect(log.add("You are hungry.", { key: "1/morning", label: "The 1st, morning" })).toBe(true);
    expect(log.unseen).toBe(3);
    expect(log.groups()).toEqual([
      { label: "The 1st, morning", lines: ["You are hungry."] },
      { label: "The 1st, dawn", lines: ["You are hungry.", "You eat the bread."] },
    ]);
    log.seen();
    expect(log.unseen).toBe(0);
    expect(log.size).toBe(3);
  });
  it("says the day in one sentence at dawn: the date (the calendar the first time), the festival, the day's news and the weather", () => {
    const ev = (type: string, text: string) => ({ type, text, data: {} }) as never;
    expect(wordOfDay(8, [ev("weather", "The sky is clouded."), ev("festival", "Full-moon offerings today."), ev("festival", "Another."), ev("scheduled", "The walls come down.")], true))
      .toBe("The 8th of the month: the market days come round on the 1st, the 8th, the 15th and the 22nd, and the days between pass quietly. Full-moon offerings today. The walls come down. The sky is clouded.");
    expect(wordOfDay(15, [], false)).toBe("The 15th of the month.");
  });
  it("reads a line for 4 s plus 50 ms a character, at most 12 s", () => {
    expect(readingMs("")).toBe(4000);
    expect(readingMs("x".repeat(40))).toBe(6000);
    expect(readingMs("x".repeat(400))).toBe(12000);
  });
});

describe("the record mark (§5.0 rule 4)", () => {
  it("is a clay tablet, solid, half or outline, with its meaning in a sentence and no evidence word in the drawing", () => {
    const [a, i, n] = (["attested", "inferred", "invented"] as const).map(recordSvg);
    expect(new Set([a, i, n]).size).toBe(3);
    expect(a).toMatch(/data-shape="solid"/);
    expect(i).toMatch(/data-shape="half"/);
    expect(n).toMatch(/data-shape="outline"/);
    for (const s of [a, i, n]) expect(s).not.toMatch(/attested|inferred|invented/);
    expect(RECORD_MEANING.attested).toBe("In the record: found in the tablets and excavations of Ur or of its age.");
    expect(RECORD_MEANING.inferred).toBe("Inferred: reasoned from evidence elsewhere or from another date.");
    expect(RECORD_MEANING.invented).toBe("Made for the game: invented to fill a gap.");
  });
});

describe("the strip's date and sun-path (§5.2)", () => {
  it("writes the day as a market day with four dots and says the calendar in its tip", () => {
    expect([1, 8, 15, 22].map(marketDay)).toEqual([0, 1, 2, 3]);
    expect(ordinal(1)).toBe("1st");
    expect(ordinal(22)).toBe("22nd");
    expect(ordinal(8)).toBe("8th");
    expect(MARKET_DAY_TIP(8)).toBe("The second market day of the month. Four days of each month are lived: the 1st, 8th, 15th and 22nd; the days between pass quietly.");
    const t = { yearname: "", king: "samsu_iluna", year: 10, month: 8, month_id: "month.viii", day: 1, date_day: 8 } as never;
    expect(stripDate(t, [{ id: "month.viii", name: "APIN.DU8.A" }])).toBe("The 8th · month viii (APIN.DU8.A) · year 10 of Samsu-iluna");
  });
  it("puts the sun at the watch plus the moments gone of it, and says it in words", () => {
    expect(sunPath("dawn", 6)).toMatchObject({ index: 0, frac: 0, words: "Dawn, just begun. Talking costs little; work, rest and travel take watches." });
    expect(sunPath("morning", 3)).toMatchObject({ index: 1, frac: 0.5, words: "Morning, about half gone. Talking costs little; work, rest and travel take watches." });
    expect(sunPath("night", 1).moon).toBe(true);
    expect(sunPath("night", 1).words).toMatch(/^Night, nearly over\./);
  });
});

function env(v: View) {
  const store = new Store();
  store.setContent(BUNDLE);
  store.setView("g", 1, v);
  const shown: Choice[][] = [];
  const e: TalkEnv = { store, send: async () => null, show: (c) => shown.push(c), open: () => undefined, close: () => undefined };
  return { e, shown, store };
}

describe("the conversation (§5.0 rules 2, 5, 6; §5.4)", () => {
  it("offers no Greet, lists the engine's topics in its words in place, and says '(a while)' once the free questions are spent", async () => {
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn" });
    g.act("approach", { person: "person.abum_waqar" });
    const { e, shown } = env(g.view());
    const main = talkChoices(e, "person.abum_waqar");
    expect(main.map((c) => c.label)).not.toContain("Greet");
    expect(main.find((c) => c.id === "talk-self")?.hint ?? "").not.toMatch(/a while/);
    await main.find((c) => c.id === "talk-ask_about")!.run();
    const topics = g.view().here.person!.topics;
    expect(shown.at(-1)!.map((c) => c.label)).toEqual([...topics.slice(0, 7).map((t) => t.label), ...(topics.length > 7 ? ["Other things…"] : []), "Back"]);
    for (let i = 0; i < 3; i++) g.act("talk", { person: "person.abum_waqar", topic: "news" });
    const spent = env(g.view());
    const again = talkChoices(spent.e, "person.abum_waqar");
    expect(again.find((c) => c.id === "talk-self")!.hint).toMatch(/a while/);
    expect(again.find((c) => c.id === "talk-show")!.hint).not.toMatch(/a while/);
  });
});

describe("the here view (§5.0 rule 3; engine §17.2 here.verbs)", () => {
  it("at home in the evening: Sleep until dawn first and primary, each verb with its cost, Repair greyed with what is missing", () => {
    const g = realGame(11, { start_day: 0, watch: "evening", place: "place.family_house" });
    const v = g.view();
    const ch = hereChoices(v);
    expect(ch[0]).toMatchObject({ verb: "sleep", primary: true, ok: true });
    expect(ch[0].label).toMatch(/until dawn/);
    expect(ch[0].cost).toBe("");
    const rest = ch.find((c) => c.verb === "rest")!;
    expect(rest.label).toMatch(/without sleeping/);
    expect(rest.cost).toBe("a watch");
    const repair = ch.find((c) => c.verb === "repair_house")!;
    expect(repair.ok).toBe(false);
    expect(repair.why).toMatch(/straw and clay/);
    expect(ch.some((c) => c.verb === "drink" && /water/i.test(c.label))).toBe(false);
  });
});

describe("presenters (§7.2): no cards", () => {
  it("a notice-kind event goes to the player's thought and the log, never a card", () => {
    expect(PRESENTER_OF.ate).toBe("notice");
    const p = presentation({ type: "need_low", text: "You are hungry.", data: {} } as never);
    expect(p).toEqual({ kind: "thought" });
    const d = presentation({ type: "said", text: "The servant says…", data: { place: "place.x" } } as never);
    expect(d).toEqual({ kind: "door" });
    expect(presentation({ type: "weather", text: "Rain.", data: {} } as never)).toEqual({ kind: "log" });
    // "You meet X." comes as he greets, with him on screen: a record for the log, not a thought
    expect(presentation({ type: "met", text: "You meet Bēltāni.", data: { person: "person.beltani" } } as never)).toEqual({ kind: "log" });
  });
});

describe("prompt words (§5.3, §5.0 rule 7)", async () => {
  const { promptLabel } = await import("../../../src/back-to-ur/web/src/townsfolk.ts");
  it("names a principal with his short role, the household by name alone, a townsperson by his title", () => {
    const g = realGame(11);
    const v = g.view();
    expect(promptLabel(BUNDLE, v, "person.ipiq_marduk", "Speak with", false)).toBe("Speak with the toll inspector");
    expect(promptLabel(BUNDLE, v, "person.ipiq_marduk", "Speak with", true)).toBe("Speak with Ipiq-Marduk, the toll inspector");
    expect(promptLabel(BUNDLE, v, "person.amat_ninsun", "Speak with", true)).toBe("Speak with Amat-Ninsun");
    expect(promptLabel(BUNDLE, v, "person.ilum_malik", "Speak with", true)).toMatch(/^Speak with Ilum-mālik, /);
  });
  it("one role word per person everywhere (analysis B15): a principal with a short title goes by it", () => {
    const v = realGame(11).view();
    expect(promptLabel(BUNDLE, v, "person.ummi_tabat", "Talk with", false)).toBe("Talk with the cook-shop keeper");
    expect(promptLabel(BUNDLE, v, "person.sin_mudammiq", "Talk with", true)).toBe("Talk with Sîn-mudammiq, the courier and agent");
  });
});

describe("talking never moves the player (§5.0 rule 2, §5.3 reach)", async () => {
  const { reachToTalk } = await import("../../../src/back-to-ur/web/src/ui/talk.ts");
  const { presentPeople } = await import("../../../src/back-to-ur/web/src/panels/tablet.ts");
  const at = (v: View, id: string, place: string | null, at_door = false, spot: string | null = null) => {
    const w = v.district.people.find((p) => p.id === id)!;
    Object.assign(w, { place, at_door, spot });
  };
  it("someone at the door of the place he is in is not listed under Talk with, and is not reached through the door", () => {
    const g = realGame(11, { place: "place.fish_landing", watch: "morning" });
    const v = structuredClone(g.view());
    const id = v.district.people.find((p) => p.place !== "place.fish_landing")!.id;
    at(v, id, "place.fish_landing", true);
    expect(presentPeople(v)).not.toContain(id);
  });
  it("steps only into or out of an open place; a door between them is a thought, and nothing is sent", () => {
    const g = realGame(11, { place: "place.fish_landing", watch: "morning" });
    const v = structuredClone(g.view());
    const id = v.district.people.find((p) => p.place !== "place.fish_landing")!.id;
    const name = (x: string) => x;
    at(v, id, null, false, "spot.x");
    expect(reachToTalk(v, id, () => true, name, "m")).toEqual({ ok: true, steps: [{ type: "leave", params: {} }] });
    const shut = reachToTalk(v, id, () => false, name, "f");
    expect(shut.ok).toBe(false);
    expect((shut as { line: string }).line).toMatch(/go out to her/);
    at(v, id, "place.quay_market");
    expect(reachToTalk(v, id, (p) => p !== "place.quay_market", name, "m")).toMatchObject({ ok: false });
    expect(reachToTalk(v, id, () => true, name, "m")).toEqual({ ok: true, steps: [{ type: "leave", params: {} }, { type: "enter", params: { place: "place.quay_market" } }] });
  });
});

describe("a lesson is never put in a stranger's mouth (§7 lessons and speakers)", async () => {
  const { speakerAmong } = await import("../../../src/back-to-ur/web/src/ui/log.ts");
  it("its speaker when near, by id or role; otherwise nobody (a thought above the player)", () => {
    const near = [{ id: "person.a", role: "fisherman", d: 1 }, { id: "person.b", role: "toll_inspector", d: 5 }];
    expect(speakerAmong("toll_inspector", near)).toBe("person.b");
    expect(speakerAmong("person.a", near)).toBe("person.a");
    expect(speakerAmong("person.z", near)).toBe(null);
    expect(speakerAmong(null, near)).toBe(null);
    expect(speakerAmong("self", near)).toBe(null);
  });
});

describe("a lesson line is not talked over (§7 lessons and speakers)", async () => {
  const { lessonHolds } = await import("../../../src/back-to-ur/web/src/ui/log.ts");
  it("while a lesson is read above someone, his next plain line goes to the log only", () => {
    expect(lessonHolds({ lesson: "lesson.homecoming", until: 5000 }, 1000)).toBe(true);
    expect(lessonHolds({ lesson: "lesson.homecoming", until: null }, 1000)).toBe(true);
    expect(lessonHolds({ lesson: "lesson.homecoming", until: 900 }, 1000)).toBe(false);
    expect(lessonHolds({ until: 5000 }, 1000)).toBe(false);
    expect(lessonHolds(null, 1000)).toBe(false);
  });
});

describe("sleep only when it can be done (§5.0 rule 3)", () => {
  it("in the afternoon at home the here view has no Sleep at all, greyed or not", () => {
    const g = realGame(11, { start_day: 0, watch: "afternoon", place: "place.family_house" });
    expect(hereChoices(g.view()).some((c) => c.verb === "sleep")).toBe(false);
  });
});

describe("the camera frames the player above the band (§5.0 rule 3, the view fits)", async () => {
  const { cameraTarget } = await import("../../../src/back-to-ur/web/src/map/camera.ts");
  it("puts him at 40 % of the window's height, always (nothing re-frames when a view opens)", () => {
    expect(cameraTarget({ x: 1000, y: 1000 }, { w: 800, h: 500 })).toEqual({ x: 600, y: 800 });
  });
});

describe("the portrait caption is short, never clipped (§5.4, §13 q2)", async () => {
  const { captionOf } = await import("../../../src/back-to-ur/web/src/ui/dialogue.ts");
  it("is the first phrase of his appearance, at most 32 characters, cut at a word", () => {
    expect(captionOf("Thick-necked and bald, a fringed tunic over one shoulder; hands like rope.")).toBe("Thick-necked and bald");
    // B15: a caption is a whole phrase or absent ("A careful man of about" was shown cut)
    expect(captionOf("A careful man of about forty-five in a fringed robe; a seal on a cord.")).toBe("");
    for (const p of BUNDLE.people ?? []) {
      const a = (p as { public?: { appearance?: string } }).public?.appearance;
      if (a) expect(captionOf(a).length, a).toBeLessThanOrEqual(32);
    }
  });
});

describe("a record popover sits beside what it describes (analysis C18, client §5.4)", async () => {
  const { placeRecord } = await import("../../../src/back-to-ur/web/src/ui/record.ts");
  it("to the right of the mark, top aligned, never over the name to its left or the line below", () => {
    const mark = { left: 300, right: 316, top: 350, bottom: 366 };
    const p = placeRecord(mark, 320, 140, 1212, 655);
    expect(p.left).toBe(322);
    expect(p.top).toBe(350);
  });
  it("to the left when there is no room on the right; below only when neither side fits", () => {
    expect(placeRecord({ left: 1000, right: 1016, top: 100, bottom: 116 }, 320, 140, 1212, 655).left).toBe(1000 - 6 - 320);
    const narrow = placeRecord({ left: 150, right: 166, top: 100, bottom: 116 }, 344, 140, 360, 740);
    expect(narrow.top).toBe(122);
  });
  it("kept inside the window at the bottom", () => {
    const p = placeRecord({ left: 300, right: 316, top: 600, bottom: 616 }, 320, 140, 1212, 655);
    expect(p.top + 140).toBeLessThanOrEqual(655 - 8);
  });
});
