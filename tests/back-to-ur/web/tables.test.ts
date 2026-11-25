// §7.1 / §7.2 / §10 / §11: every engine action type has a place in the interface, every event
// type a presenter; the quality governor steps by the documented rules; dialogue pages hold at
// most three lines; terms are glossed on first use.

import { describe, expect, it } from "vitest";
import { EVENT_TYPES } from "../../../src/back-to-ur/engine/types/events.ts";
import { ACTION_TYPES } from "../../../src/back-to-ur/engine/types/actions.ts";
import { PRESENTER_OF, presenterFor, EventQueue, MODAL_PRESENTERS } from "../../../src/back-to-ur/web/src/events.ts";
import { ACTION_SURFACE, surfaceFor } from "../../../src/back-to-ur/web/src/ui/affordances.ts";
import { QualityGovernor, QUALITY_STEPS } from "../../../src/back-to-ur/web/src/loop.ts";
import { pageText, MAX_LINES } from "../../../src/back-to-ur/web/src/ui/pager.ts";
import { parseTerms, Glossary, memoryStorage } from "../../../src/back-to-ur/web/src/text/terms.ts";

describe("§7.2 event presenters", () => {
  it("maps every engine event type to exactly one presenter", () => {
    for (const t of EVENT_TYPES) expect(PRESENTER_OF[t], t).toBeTruthy();
    expect(Object.keys(PRESENTER_OF).sort()).toEqual([...EVENT_TYPES].sort());
  });
  it("matches the table's groups", () => {
    expect(PRESENTER_OF.lesson).toBe("speech");
    expect(PRESENTER_OF.said).toBe("speech");
    expect(PRESENTER_OF.month_began).toBe("frame");
    expect(PRESENTER_OF.weather).toBe("notice");
    expect(PRESENTER_OF.arrived).toBe("vignette");
    expect(PRESENTER_OF.sign_learned).toBe("learned");
    expect(PRESENTER_OF.misfortune).toBe("notice");
    expect(PRESENTER_OF.combat_round).toBe("combat");
    expect(PRESENTER_OF.game_over).toBe("ending");
    // engine §24.5: a townsperson's request taken, done, refused or lapsed (client §7.2)
    for (const t of ["hook_taken", "hook_done", "hook_refused", "hook_lapsed"] as const) expect(PRESENTER_OF[t]).toBe("request");
    // engine §24.5.2: a favour used is seen where it happens (client §5.5, §5.10)
    expect(PRESENTER_OF.favour_used).toBe("favour");
  });
  it("ignores unknown event types", () => {
    expect(presenterFor("no_such_event")).toBe("ignore");
  });
  it("presents in order; a modal presenter holds the queue until dismissed", async () => {
    const seen: string[] = [];
    let release!: () => void;
    const q = new EventQueue((p, e) => {
      seen.push(`${p}:${e.type}`);
      if (MODAL_PRESENTERS.has(p)) return new Promise<void>((r) => (release = r));
      return undefined;
    });
    const ev = (type: string) => ({ type, t: { day: 0, watch: "dawn" }, text: "", data: {} }) as never;
    const done = q.push([ev("said"), ev("tablet_received"), ev("weather"), ev("bogus")]);
    await Promise.resolve();
    expect(seen).toEqual(["speech:said", "tablet:tablet_received"]);
    release();
    await done;
    expect(seen).toEqual(["speech:said", "tablet:tablet_received", "notice:weather"]);
  });
});

describe("§7.1 every action has a place", () => {
  it("maps every engine action type to a surface", () => {
    for (const t of ACTION_TYPES) expect(ACTION_SURFACE[t], t).toBeTruthy();
    expect(Object.keys(ACTION_SURFACE).sort()).toEqual([...ACTION_TYPES].sort());
  });
  it("places actions where the table says", () => {
    expect(surfaceFor("wait")).toBe("pause");
    expect(surfaceFor("buy")).toBe("trade");
    expect(surfaceFor("talk")).toBe("dialogue");
    expect(surfaceFor("travel")).toBe("movement");
    expect(surfaceFor("rite")).toBe("rite");
    expect(surfaceFor("ack_lesson")).toBe("lesson");
    expect(surfaceFor("flight_take")).toBe("ending");
    expect(surfaceFor("answer_hook")).toBe("dialogue");
  });
});

describe("§10 quality steps", () => {
  it("lists the six steps in the documented order", () => {
    expect(QUALITY_STEPS).toEqual(["weather_half", "birds_off", "water_static", "smoke_one", "glows_flat", "resolution_1x"]);
  });
  it("drops one step when the 60-frame average exceeds 20 ms", () => {
    const g = new QualityGovernor();
    for (let i = 0; i < 59; i++) g.frame(25, i * 25);
    expect(g.level).toBe(0);
    g.frame(25, 60 * 25);
    expect(g.level).toBe(1);
    // the window restarts: another full window is needed for the next drop
    g.frame(25, 61 * 25);
    expect(g.level).toBe(1);
  });
  it("returns one step at a time after 10 s under 12 ms", () => {
    const g = new QualityGovernor();
    g.level = 3;
    let t = 0;
    for (let i = 0; i < 700; i++) g.frame(8, (t += 16));
    expect(g.level).toBeLessThan(3);
    expect(g.level).toBeGreaterThanOrEqual(2);
  });
  it("never drops below the last step and can be frozen", () => {
    const g = new QualityGovernor();
    g.frozen = true;
    for (let i = 0; i < 200; i++) g.frame(40, i * 40);
    expect(g.level).toBe(0);
    g.frozen = false;
    for (let i = 0; i < 6000; i++) g.frame(40, i * 40);
    expect(g.level).toBe(QUALITY_STEPS.length);
  });
});

describe("§5.4 dialogue paging", () => {
  it("keeps short speech on one page", () => {
    expect(pageText("Greetings, stranger.", 60)).toEqual(["Greetings, stranger."]);
  });
  it("never puts more than three lines on a page and keeps every word", () => {
    const text = "The rains are coming. The roof needs mats and mud, or we sleep in water and the barley rots. ".repeat(4).trim();
    const pages = pageText(text, 60);
    expect(pages.length).toBeGreaterThan(1);
    for (const p of pages) expect(p.split("\n").length).toBeLessThanOrEqual(MAX_LINES);
    expect(pages.join(" ").replace(/\n/g, " ").split(/\s+/)).toEqual(text.split(/\s+/));
  });
  it("prefers to break pages at sentence ends", () => {
    const pages = pageText("One two three four five six seven eight. Nine ten eleven twelve thirteen fourteen.", 20);
    expect(pages[0].endsWith(".")).toBe(true);
  });
});

describe("§9 term glosses", () => {
  it("parses *term* markup into italic segments", () => {
    expect(parseTerms("the *kārum* by the river")).toEqual([
      { kind: "text", text: "the " },
      { kind: "term", text: "kārum" },
      { kind: "text", text: " by the river" },
    ]);
  });
  it("glosses on first use per game, then only marks the term", () => {
    const g = new Glossary({ "kārum": "the merchants' harbour" }, memoryStorage(), "g1");
    expect(g.render("to the *kārum*")).toEqual([{ kind: "text", text: "to the " }, { kind: "term", text: "kārum", gloss: "the merchants' harbour", first: true }]);
    expect(g.render("the *kārum* again")[1]).toEqual({ kind: "term", text: "kārum", gloss: "the merchants' harbour", first: false });
    const other = new Glossary({ "kārum": "the merchants' harbour" }, memoryStorage(), "g2");
    expect(other.render("*kārum*")[0]).toMatchObject({ first: true });
  });
  it("takes its glosses from the content bundle's glossary (§9)", async () => {
    const { glossesOf } = await import("../../../src/back-to-ur/web/src/ui/terms-dom.ts");
    const { realGame } = await import("./real.ts");
    const gl = glossesOf(realGame().store());
    expect(gl["bābtum"]).toBe("ward");
    expect(gl["šiqlum"]).toBe("shekel");
    expect(Object.keys(gl).length).toBeGreaterThan(100);
  });
  it("glosses every use when storage is unavailable", () => {
    const g = new Glossary({ "kārum": "x" }, null, "g1");
    expect(g.render("*kārum*")[0]).toMatchObject({ first: true });
    expect(g.render("*kārum*")[0]).toMatchObject({ first: true });
  });
});
