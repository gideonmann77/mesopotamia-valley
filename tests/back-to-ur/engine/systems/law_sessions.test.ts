// §11.2 (#28): a court does not sit on a day its place is closed (a festival that closes it); the
// session moves to the next day the court sits and its place is open, so no case is decided by
// default on a day the player could not enter the court.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../../src/back-to-ur/content/loader.ts";
import { buildIndex, newGame } from "../../../../src/back-to-ur/engine/index.ts";
import { placeEnterable } from "../../../../src/back-to-ur/engine/schedule.ts";
import { nextSessionDay, venuePlace } from "../../../../src/back-to-ur/engine/systems/law.ts";
import type { Watch } from "../../../../src/back-to-ur/engine/calendar.ts";
import { REAL_CONTENT_DIR } from "../../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);

describe("court sessions skip days the court's place is closed (§11.2)", () => {
  const state = newGame(idx, 11).state;
  const ctx = { idx, state, events: [] };
  for (const venue of ["elders", "judges"] as const) {
    it(`${venue}: every session day from every starting day is a day the court can be entered`, () => {
      const place = venuePlace(ctx, venue)!;
      const first = place.terms!.court!.watches[0] as Watch;
      const bad: number[] = [];
      for (let from = 0; from < 76; from++) {
        const d = nextSessionDay(ctx, venue, from);
        expect(d).toBeGreaterThanOrEqual(from);
        if (!placeEnterable(idx, state, place.id, d, first)) bad.push(from);
      }
      expect(bad).toEqual([]);
    });
  }
});

describe("the view gives a case's session as a game day (§17.1 cases.session_day)", () => {
  it("a summons set across a run of closed days shows its absolute day and watch", async () => {
    const { openCase } = await import("../../../../src/back-to-ur/engine/systems/law.ts");
    const { viewOf } = await import("../../../../src/back-to-ur/engine/index.ts");
    const state = structuredClone(newGame(idx, 11).state);
    const ctx = { idx, state, events: [] };
    // month I (game days 20–23) is all public festivals: the elders cannot sit until month II
    const c = openCase(ctx, { claimant: "person.beltani", defendant: "player", kind: "debt", grains: 180, tablet: null, statement_true: false, venue: "elders", session_from: 19 } as never);
    expect(c.session_day).toBeGreaterThan(23);
    const row = viewOf(idx, state).cases.find((x) => x.id === c.id)!;
    expect(row.session_day).toBe(c.session_day);
    expect(row.session_watch).toBe("morning");
  });
});
