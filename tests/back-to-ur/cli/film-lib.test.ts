// Session film (docs/engine/README.md §21.7, §21.8): the pure parts of reconstruction and of the
// filmstrip — grouping a trace into moments, which moments are photographed, frame names, captions,
// comparing a replayed reply with the recorded one, and the filmstrip page.
import { describe, expect, it } from "vitest";
import {
  captionOf, compareReply, filmstripHtml, frameName, momentsOf, slug, type FrameMeta, type TraceRec,
} from "../../../src/back-to-ur/cli/film-lib.ts";

let tt = 1000;
const rec = (k: string, f: Record<string, unknown> = {}, dt = 10): TraceRec => {
  tt += dt;
  return { k, t: tt, at: 1_795_000_000_000 + tt, gt: { day: 0, watch: "dawn" }, ...f };
};

describe("momentsOf", () => {
  it("starts a moment at each input and attaches what follows it closely", () => {
    tt = 1000;
    const tr = [
      rec("start", { mode: "new", w: 1440, h: 685 }),
      rec("pos", { district: "district.karum", place: "place.toll_station", x: 9, y: 10 }),
      rec("notice", { text: "The sky is clouded." }, 5000),
      rec("key", { fn: "interact" }, 4000),
      rec("action", { type: "approach", params: { person: "p.a" } }),
      rec("reply", { type: "approach", ok: true, seq: 2, events: [] }, 60),
      rec("dialogue", { person: "p.a", text: "A careful man.", choices: [] }),
      rec("panel", { id: "dialogue", open: true }),
      rec("click", { id: "talk-greet", act: null, label: "Greet" }, 3000),
      rec("choice", { person: "p.a", id: "talk-greet", label: "Greet" }, 0),
    ];
    const ms = momentsOf(tr);
    expect(ms.map((m) => m.kind)).toEqual(["start", "show", "input", "input"]);
    expect(ms[2].input?.fn).toBe("interact");
    expect(ms[2].records.map((r) => r.k)).toEqual(["key", "action", "reply", "dialogue", "panel"]);
    expect(ms[2].actions).toEqual([{ type: "approach", params: { person: "p.a" } }]);
    expect(ms[3].input?.id).toBe("talk-greet");
    expect(ms[0].pos).toMatchObject({ x: 9, y: 10 });
  });

  it("makes a walk moment of each position the player walked to, and keeps positions an input caused", () => {
    tt = 0;
    const tr = [
      rec("start", { mode: "new", w: 800, h: 600 }),
      rec("key", { fn: "walk" }, 1000),
      rec("pos", { district: "d", place: null, x: 1, y: 1 }, 2),
      rec("pos", { district: "d", place: null, x: 2, y: 1 }, 500),
      rec("prompt", { label: "Enter X", target: "place.x", kind: "place" }, 5),
      rec("key", { fn: "interact" }, 1000),
      rec("action", { type: "enter", params: { place: "place.x" } }, 1),
      rec("reply", { type: "enter", ok: true, seq: 1, events: [{ type: "entered", text: "You enter X." }] }, 50),
      rec("pos", { district: "d", place: "place.x", x: 5, y: 5 }, 1),
    ];
    const ms = momentsOf(tr);
    expect(ms.map((m) => m.kind)).toEqual(["start", "walk", "walk", "input"]);
    expect(ms[1].walkTo).toMatchObject({ x: 1, y: 1 });
    // the prompt that appears when he arrives belongs to the step that brought it
    expect(ms[2].records.map((r) => r.k)).toEqual(["pos", "prompt"]);
    expect(ms[3].walkTo).toBeUndefined();
    expect(ms[3].pos).toMatchObject({ place: "place.x", x: 5, y: 5 });
  });

  it("photographs screen changes and every third step of a walk", () => {
    tt = 0;
    const tr = [rec("start", { mode: "new", w: 800, h: 600 })];
    for (let x = 1; x <= 7; x++) tr.push(rec("pos", { district: "d", place: null, x, y: 1 }, 500));
    tr.push(rec("blocked", { x: 7, y: 1, dx: 1, dy: 0 }, 2000));
    tr.push(rec("idle", { ms: 12000 }, 2000));
    const ms = momentsOf(tr);
    const walks = ms.filter((m) => m.kind === "walk");
    expect(walks.length).toBe(7);
    // first, every third, and the last before something else happens
    expect(walks.filter((m) => m.shoot).map((m) => m.walkTo!.x)).toEqual([1, 4, 7]);
    // a bump into a wall and an idle gap change nothing on screen
    expect(ms.filter((m) => m.kind === "show").every((m) => !m.shoot)).toBe(true);
  });

  it("names each moment by what happened", () => {
    tt = 0;
    const ms = momentsOf([
      rec("start", { mode: "new", w: 800, h: 600 }),
      rec("click", { id: null, act: null, label: null }, 1000),
      rec("panel", { id: "tablet", open: false, dwell_ms: 1000 }, 1),
      rec("click", { id: null, act: null, label: "×" }, 1000),
      rec("key", { fn: "choice:4" }, 1000),
      rec("choice", { person: "p", id: "about-codex.doors", label: "About Doors" }, 0),
      rec("notice", { text: "Morning: the sun is over the walls." }, 2000),
    ]);
    expect(ms.map((m) => m.what)).toEqual(["start", "close-tablet", "dismiss", "choose-about-doors", "notice-morning-the-sun-is-over"]);
  });
});

describe("captionOf", () => {
  it("says what the player did and what the screen answered, with names for ids", () => {
    tt = 0;
    const [, m] = momentsOf([
      rec("start", { mode: "new", w: 800, h: 600 }),
      rec("click", { id: "talk-greet", act: null, label: "Greet" }, 1000),
      rec("choice", { person: "person.a", id: "talk-greet", label: "Greet" }, 0),
      rec("action", { type: "talk", params: { person: "person.a", topic: "greet" } }, 1),
      rec("reply", { type: "talk", ok: true, seq: 3, events: [{ type: "met", text: "You meet Abum." }, { type: "said", text: "Abum: \"Halt.\"" }] }, 50),
      rec("notice", { text: "You meet Abum." }, 1),
      rec("panel", { id: "tablet", open: true }, 1),
    ]);
    const c = captionOf(m, (id) => (id === "person.a" ? "Abum" : id));
    expect(c).toBe('clicked "Greet" → talk Abum greet → met: You meet Abum. | said: Abum: "Halt." · notice "You meet Abum." · opened tablet');
  });
});

describe("frame names and slugs", () => {
  it("is NNNN-mmss-what.png", () => {
    expect(frameName(7, 125_400, "Choose: About Doors")).toBe("0007-0205-choose-about-doors.png");
    expect(slug("Speak with Ipiq-Marduk, toll officer")).toBe("speak-with-ipiq-marduk-toll");
    expect(slug("Nīši-īnīšu")).toBe("nisi-inisu");
  });
});

describe("compareReply", () => {
  it("is empty when the replayed reply has the recorded events, and names each difference", () => {
    const recorded = { type: "talk", ok: true, events: [{ type: "said", text: "A" }, { type: "ambient", text: "B" }] };
    expect(compareReply(recorded, { ok: true, events: [{ type: "said", text: "A" }, { type: "ambient", text: "B" }] })).toEqual([]);
    const d = compareReply(recorded, { ok: true, events: [{ type: "said", text: "A2" }] });
    expect(d.join(" ")).toMatch(/event 1: said "A" recorded, said "A2" replayed/);
    expect(d.join(" ")).toMatch(/event 2: ambient "B" recorded, nothing replayed/);
    expect(compareReply({ type: "drink", ok: false, code: "not_here" }, { ok: false, code: "not_here", events: [] })).toEqual([]);
    expect(compareReply({ type: "drink", ok: false, code: "not_here" }, { ok: true, events: [] })[0]).toMatch(/refused .* recorded, accepted replayed/);
  });
});

describe("filmstripHtml", () => {
  it("lists every frame in order with its time, game time, place and caption, and steps with the arrow keys", () => {
    const frames: FrameMeta[] = [0, 1].map((i) => ({
      index: i, file: frameName(i, i * 1000, "x"), t_ms: i * 1000, clock: `0:0${i}`, at: "2026-11-24T03:49:36Z", game_time: "dawn 1/VIII",
      district: "The Quay", place: "The King's Toll", tile: [9, 10], follows: { k: "start", t_ms: 0 }, caption: `caption <${i}>`, texts: { prompt: null, notices: [], panels: [], dialogue: null, choices: [], bubbles: [], lessons: [], strip: "", guide: null },
      reconstructed: true, window: { w: 1440, h: 685 }, scroll: { x: 0, y: 0 }, focus: "body", player_screen: null, divergences: [],
    }));
    const html = filmstripHtml({ title: "Session 3aad", subtitle: "reconstructed", frames });
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("0000-0000-x.png");
    expect(html).toContain("0001-0001-x.png");
    expect(html).toContain("caption &lt;1&gt;");
    expect(html).toContain("ArrowRight");
    expect(html).toContain("The King&#39;s Toll");
  });
});
