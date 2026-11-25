// Every open errand marks where its goal can be done (docs/engine/README.md §16 "The first day",
// §17.2 `jobs[].markers`; world jobs.md "Errands" `marks`): the place it names, the person it names
// where his schedule has him this watch, or its `marks`, those that can be done now first, each
// marker saying whether it can be done now.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { MOMENTS_PER_DAY, splitTime } from "../../../src/back-to-ur/engine/calendar.ts";

/** The same game moved on to the given watch of the same day (or the next). */
const atWatch = (s: GameState, w: string): GameState => {
  let t = s.t;
  while (splitTime(t).watch !== w) t += 1;
  return { ...s, t };
};
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);
const act = (s: GameState, type: string, params: Record<string, unknown>) => apply(idx, s, { type, params } as never).state;

/** A new game with the toll paid: the inspector's three errands are open. */
function tollPaid(): GameState {
  let s = newGame(idx, 5).state;
  s = act(s, "talk", { person: "person.ipiq_marduk", topic: "show_pass" });
  s = act(s, "give", { person: "person.ipiq_marduk", silver_grains: 36 });
  return s;
}
const errand = (s: GameState, job: string) => viewOf(idx, s).jobs.find((j) => idx.jobs.get(Object.values(s.jobs).find((x) => x.id === j.id)!.job)?.id === job)!;

describe("errand markers (§16, §17.2)", () => {
  it("at dawn, something to eat is marked at the quay booths, where bread is sold now; later at the cook-shop", () => {
    let s = tollPaid();
    const eat = errand(s, "job.errand_eat");
    expect(eat.markers[0]).toMatchObject({ place: "place.quay_market", now: true });
    expect(eat.markers.map((m) => m.place)).toEqual(expect.arrayContaining(["place.cook_shop", "place.tavern_reed_boat"]));
    // the morning: the booths sell no bread now, the cook-shop does
    s.t += MOMENTS_PER_DAY / 6;
    const later = errand(s, "job.errand_eat");
    expect(later.markers[0]).toMatchObject({ place: "place.cook_shop", now: true });
    expect(later.markers.find((m) => m.place === "place.quay_market")?.now).toBe(false);
  });
  it("S1/S2 (2026-11-24): in the afternoon the tin buyer is marked where he buys tin — the House of the Quay — never where he trades nothing the player carries", () => {
    const s = tollPaid();
    for (const watch of ["midday", "afternoon"]) {
      const t = atWatch(s, watch);
      const sell = errand(t, "job.errand_sell_tin");
      expect(sell.markers[0]).toMatchObject({ person: "person.sin_remeni", place: "place.merchants_assembly", now: true });
      expect(sell.markers.some((m) => m.place === "place.boat_landing")).toBe(true);
    }
  });
  it("a person marker for a sale is not 'now' where that place buys nothing the player carries", () => {
    const s = tollPaid();
    const t = atWatch(s, "evening"); // he is at home
    const sell = errand(t, "job.errand_sell_tin");
    const him = sell.markers.find((m) => m.person === "person.sin_remeni");
    const home = idx.places.get(him!.place!)!;
    const buys = (home.terms?.goods ?? []).some((g) => g.buys && g.good === "good.tin");
    expect(him!.now).toBe(buys && him!.now);
  });
  it("selling the tin is marked where Sîn-rēmēni is this watch, not where the giver is", () => {
    const s = tollPaid();
    const sell = errand(s, "job.errand_sell_tin");
    expect(sell.markers[0]).toMatchObject({ person: "person.sin_remeni", place: "place.boat_landing", now: true });
    expect(sell.markers.some((m) => m.person === "person.ipiq_marduk")).toBe(false);
  });
  it("going home is marked at the father's house", () => {
    const s = tollPaid();
    expect(errand(s, "job.errand_go_home").markers[0]).toMatchObject({ place: "place.family_house", now: true });
  });
  it("every errand of the content marks at least one place where it is done", () => {
    for (const job of idx.set.jobs.filter((j) => j.mode === "errand")) {
      const g = job.goal?.params as { place?: string; person?: string } | undefined;
      expect(!!(g?.place || g?.person || job.marks?.length), `${job.id} marks nothing`).toBe(true);
    }
  });
});
