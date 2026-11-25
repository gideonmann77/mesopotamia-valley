// Player-visible text (engine §2 `texts`, §3.19): every string of the content and the engine that can
// reach the player is listed with its source id, and none reads as a designer's note.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { checkTexts, contentTexts, engineTexts, stringLiterals, type PlayerText } from "../../../src/back-to-ur/content/texts.ts";
import { buildIndex } from "../../../src/back-to-ur/engine/content_index.ts";
import { playGame } from "../../../src/back-to-ur/engine/simulate.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const content = loadContent(REAL_CONTENT_DIR).content;
const scene = (text: string, cls: PlayerText["cls"] = "scene"): PlayerText => ({ source: "event.x#text", cls, text });
const rules = (t: PlayerText) => checkTexts([t]).map((f) => f.rule);

describe("the designer-note check (§3.19)", () => {
  it.each([
    ["A beggar asks for bread; blesses or curses the player.", "speaks of the player"],
    ["The engine draws a row.", "speaks of the engine"],
    ["TODO: a better line", "unfinished"],
    ["Month unknown in Si 10: the walls are pulled down.", "research note"],
    ["Ask person.ipiq_marduk about it.", "raw id"],
    ["He pays you {amount}.", "unfilled slot"],
    ["Offerings to Nanna (household and temple)", "stage direction in brackets"],
    ["The sound variant of the claim.", "schema word"],
    ["The claim is void.", "hidden truth named"],
    ["Scales are true to about 5%.", "probability or mechanics"],
    ["As the reports say (R1740).", "citation outside a source line"],
    ["About Wages? Listen, then.", "stub answer"],
    ["Ask a scribe or a priest about that; I only know what everybody knows.", "stub answer"],
    ["Ilum-mālik tells you: fish is 30 grains.", "stub answer"],
  ])("catches %j (%s)", (text, rule) => {
    expect(rules(scene(text))).toContain(rule);
  });

  it("passes plain lines, declared slots and a codex source line", () => {
    expect(checkTexts([scene("A beggar asks you for bread.")])).toEqual([]);
    expect(checkTexts([{ source: "job.x#claim_text", cls: "scene", text: "{debtor} owes me {amount}.", slots: ["debtor", "amount"] }])).toEqual([]);
    expect(checkTexts([scene("Hafford, Einwag & Otto 2023, pp. 178–179", "source")])).toEqual([]);
    expect(checkTexts([scene("the sound of drums at the gate")])).toEqual([]);
  });

  it.each([
    ["goods.md: invented estimate", "file name"],
    ["see docs/world/goods.md", "file name"],
    ["reports/Ur 1740 law trade city life", "file name"],
    ["R1740 (Hafford 2023)", "internal code"],
    ["places.md: R1740, R1738", "internal code"],
    ["N:city_and_people", "internal code"],
    ["goods.md machine data", "file name"],
  ])("a source line may not name a file or an internal code: %j (%s)", (text, rule) => {
    expect(rules(scene(text, "source"))).toContain(rule);
  });

  it("checks an engine line on its words and finds ids in its placeholders", () => {
    expect(checkTexts([scene("You meet ‹p.name›.", "engine")])).toEqual([]);
    expect(rules(scene("you carry no lot ‹lot›", "engine"))).toContain("raw id");
  });
});

describe("townspeople's lines (§3.19: never-appear words, foreseeing the abandonment)", () => {
  const town = (text: string): PlayerText => ({ source: "person.ilum_malik#beats.0.says.news", cls: "scene", text, town: true });
  it.each([
    ["He paid in coin.", "never appears"],
    ["A cat sleeps on the steps.", "never appears"],
    ["Write it in ink on a scroll.", "never appears"],
    ["When the city is abandoned we will all go.", "foresees the abandonment"],
    ["These are the last days of Ur.", "foresees the abandonment"],
    ["He is leaving for good.", "foresees the abandonment"],
  ])("catches %j (%s)", (text, rule) => {
    expect(rules(town(text))).toContain(rule);
  });
  it("lists every townsperson's visible lines and not his secret, end or evidence", () => {
    const list = contentTexts(content).filter((x) => x.source.startsWith("person.ilum_malik#"));
    const fields = list.map((x) => x.source.split("#")[1]);
    expect(fields).toEqual(expect.arrayContaining(["name", "title", "meaning", "public.appearance", "public.bio", "beats.0.says.greet", "beats.0.says.news", "beats.0.says.self", "beats.0.situation", "knows.fact_1"]));
    expect(fields.some((f) => /secret|at_end|note|voice|hook\.text/.test(f))).toBe(false);
    // §3.19: a request's label and goal are scene texts and checked like any line
    const hooked = contentTexts(content).filter((x) => /#beats\.\d+\.hook\.(label|goal)$/.test(x.source));
    expect(hooked.length).toBeGreaterThan(0);
    expect(hooked.every((x) => x.cls === "scene" && x.town)).toBe(true);
    expect(list.every((x) => x.town)).toBe(true);
    expect(contentTexts(content).some((x) => x.source.startsWith("spot.") && x.source.endsWith("#what"))).toBe(true);
  });
});

describe("listing the texts", () => {
  it("lists every content text with its source id", () => {
    const ts = contentTexts(content);
    const src = new Set(ts.map((t) => t.source));
    expect(ts.length).toBeGreaterThan(1500);
    for (const s of ["item.bread#source", "place.hendursag_chapel#source", "person.abisum#source", "sign.n1#source", "yearname.si10#source", "remedy.chapel_offering#source", "law.edict_si8#citation", "district.karum#source", "event.beggar#text", "job.errand_weigh_silver#claim_text", "lesson.kings_tablet#text", "codex.weighing_silver#body", "remedy.chapel_offering#words", "month.si10_08#documented.0", "place.toll_station#name"]) expect(src).toContain(s);
  });

  it("lists the engine's prose with file and line, not comments or code keys", () => {
    const ts = engineTexts();
    expect(ts.find((t) => t.text === "Peace be upon you.")?.source).toMatch(/^engine\/systems\/talk\.ts:\d+$/);
    expect(ts.some((t) => t.text === "said")).toBe(false);
    expect(ts.find((t) => t.text === "no lot ‹lot› stored here")?.cls).toBe("api");
    expect(ts.find((t) => t.source.startsWith("engine/setup.ts:"))?.cls).toBe("api");
    expect(checkTexts([{ source: "engine/params.ts:1", cls: "api", text: "needs lot or tablet (one of them)" }])).toEqual([]);
    expect(rules({ source: "engine/params.ts:1", cls: "api", text: "TODO the player" })).toEqual(["speaks of the player", "unfinished"]);
    expect(stringLiterals("// 'not this'\nconst a = `You meet ${p.name}.`; const r = /a'b/;").map((l) => l.text)).toEqual(["You meet ‹p.name›."]);
  });
});

describe("the shipped texts (§3.19)", () => {
  it("no content or engine text reads as a designer's note", () => {
    const findings = checkTexts([...contentTexts(content), ...engineTexts()]);
    expect(findings.map((f) => `${f.rule}: ${f.source}: ${f.match}`)).toEqual([]);
  });

  it("no event the first 250 actions of a played game show reads as a designer's note (the whole game: played_texts.slow.test.ts)", () => {
    const idx = buildIndex(content);
    const seen: PlayerText[] = [];
    playGame(idx, 1, {
      maxActions: 250,
      onStep(_s, v, events) {
        for (const e of events) seen.push({ source: `played:${e.type}`, cls: "scene", text: e.text });
        for (const j of v.jobs) {
          seen.push({ source: `played:job ${j.id}`, cls: "scene", text: `${j.title}. ${j.claim_text} ${j.reward}` });
          for (const d of j.dossier) seen.push({ source: `played:dossier ${j.id}`, cls: "scene", text: d.text });
        }
        if (v.here.person?.says) seen.push({ source: "played:says", cls: "scene", text: v.here.person.says });
        for (const t of v.tablets) for (const l of t.lines) if (l.translation) seen.push({ source: `played:tablet ${t.id}`, cls: "tablet", text: l.translation });
      },
    });
    expect(seen.length).toBeGreaterThan(500);
    const findings = checkTexts(seen.filter((t, i, a) => a.findIndex((u) => u.text === t.text) === i));
    expect(findings.map((f) => `${f.rule}: ${f.text}`)).toEqual([]);
  });
});

describe("knows, spoken (§17.4.1; world townspeople.md)", () => {
  it("every townsperson's knows item is listed as he says it, and none is empty or still begins with 'That'", () => {
    const spoken = contentTexts(content).filter((t) => /#knows\.fact_\d+\.spoken$/.test(t.source));
    expect(spoken.length).toBe((content.townspeople ?? []).reduce((a, p) => a + p.knows.length, 0));
    expect(checkTexts(spoken)).toEqual([]);
    expect(rules({ source: "person.x#knows.fact_1.spoken", cls: "scene", text: "That the jar is cracked.", town: true })).toContain("knows not spoken");
    expect(rules({ source: "person.x#knows.fact_1.spoken", cls: "scene", text: ".", town: true })).toContain("empty item");
  });
  it("every askable codex entry's ask words and heard line are listed", () => {
    const heard = contentTexts(content).filter((t) => /#ask\.heard$/.test(t.source));
    expect(heard.length).toBe(content.codex.filter((e) => e.ask).length);
    expect(heard.length).toBeGreaterThan(40);
  });
});
