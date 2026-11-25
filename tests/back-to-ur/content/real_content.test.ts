// The one test that reads the real content directory (src/back-to-ur/content/data): it must pass
// check-content, start a game, and keep hidden state out of the view and the bundle.
import { describe, expect, it } from "vitest";
import { checkContent, formatProblem } from "../../../src/back-to-ur/content/check.ts";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildBundle } from "../../../src/back-to-ur/content/bundle.ts";
import { buildIndex, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { auditValue } from "../../../src/back-to-ur/engine/leak.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

describe("the real content directory", () => {
  it("passes check-content with no errors", () => {
    const r = checkContent(REAL_CONTENT_DIR);
    expect(r.errors.map(formatProblem)).toEqual([]);
    expect(r.files).toBe(23);
    // everyone is someone: the three townspeople files, every entry (world townspeople.md)
    expect(r.counts.townspeople).toBe(167);
    expect(r.checks.townspeople.errors).toBe(0);
  });

  it("starts the scenario and its view and bundle pass the leak check", () => {
    const content = loadContent(REAL_CONTENT_DIR).content;
    const idx = buildIndex(content);
    const g = newGame(idx, 1);
    expect(g.state.player.place).toBe("place.toll_station");
    const spoilerCodex = content.codex.filter((c) => c.spoiler);
    const opts = { spoilerCodex, endDay: g.state.hidden.end_day };
    expect(auditValue(viewOf(idx, g.state), opts)).toEqual([]);
    expect(auditValue(g.events, opts)).toEqual([]);
    expect(auditValue(buildBundle(content), { spoilerCodex })).toEqual([]);
  });
});

describe("the real bundle carries what the client needs (#1, #2, #18.2, #22, #25.1)", () => {
  const b = buildBundle(loadContent(REAL_CONTENT_DIR).content) as any;
  it("months carry their weather in words", () => {
    expect(b.months.every((m: any) => typeof m.weather_text === "string" && m.weather_text.length > 2 && !/inferred|invented|R1740/.test(m.weather_text))).toBe(true);
  });
  it("the name choice carries each name's meaning", () => {
    expect(b.scenario.player.names_allowed_meanings["Šamaš-ēriš"]).toBe("Šamaš has requested");
    expect(Object.keys(b.scenario.player.names_allowed_meanings).sort()).toEqual([...b.scenario.player.names_allowed].sort());
  });
  it("places carry their door sign and their verbs", () => {
    const p = (id: string) => b.places.find((x: any) => x.id === id);
    expect(p("place.school_house").sign).toBe("tablet");
    expect(p("place.tavern_reed_boat").sign).toBe("beer_jar");
    expect(p("place.gate_well").sign).toBeNull();
    expect(p("place.gate_well").actions).toContain("drink");
  });

  it("documented month events reach the player without their evidence notes (engine §3.5: the source holds them)", () => {
    const content = loadContent(REAL_CONTENT_DIR).content;
    for (const m of content.months) for (const d of (m as { documented?: { text: string; source: string }[] }).documented ?? []) {
      expect(d.text, `${m.id}: ${d.text}`).not.toMatch(/\((attested|inferred|invented)\b|R17\d\d|ARCHIBAB/);
      expect(d.source.length).toBeGreaterThan(0);
    }
  });
});
