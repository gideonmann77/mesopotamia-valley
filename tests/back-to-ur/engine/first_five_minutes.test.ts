// The first five minutes (docs/client/README.md §7, docs/engine/README.md §16) played through the engine
// on the REAL content: arrival at the toll station at dawn, the inspector and the tablet of the king,
// the first unreadable tablet, the toll weighed out, bread and beer from Bēltāni at the quay booths,
// the first sale to Sîn-rēmēni at the landing steps, and the walk through the breach into the city.
// Every lesson must fire in the order §16 gives, and all four lessons before the midday watch.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { splitTime } from "../../../src/back-to-ur/engine/calendar.ts";
import type { GameEvent } from "../../../src/back-to-ur/engine/types/events.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);

function play(seed: number) {
  let { state, events } = newGame(idx, seed);
  const all: GameEvent[] = [...events];
  const act = (type: string, params: Record<string, unknown>) => {
    const r = apply(idx, state, { type, params } as never);
    state = r.state;
    all.push(...r.events);
    return r.events;
  };
  return { get state(): GameState { return state; }, all, act };
}

const lessonIds = (evs: GameEvent[]) => evs.filter((e) => e.type === "lesson").map((e) => (e.data as { lesson: string }).lesson);

describe("the first five minutes on the real content (client §7, engine §16)", () => {
  for (const seed of [11, 1, 1740]) {
    it(`seed ${seed}: every step is accepted and the lessons fire in order`, () => {
      const g = play(seed);
      const s0 = g.state;
      expect(s0.player.place).toBe("place.toll_station");
      expect(splitTime(s0.t).watch).toBe("dawn");
      expect(s0.lessons.fired[0]).toBe("arrival");

      // 3. the inspector is at the toll station and his prompt is lit
      const v0 = viewOf(idx, s0);
      const inspector = v0.district.interactables.find((i) => i.target === "person.ipiq_marduk");
      expect(inspector, "Ipiq-Marduk is an interactable at the toll station at dawn").toBeTruthy();
      expect(inspector!.actions).toContain("talk");

      // 4. the tablet of the king, then the first tablet that cannot be read
      g.act("talk", { person: "person.ipiq_marduk", topic: "greet" });
      g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
      const pass = Object.values(g.state.tablets).find((t) => t.kind === "royal_pass" && t.holder === "player")!;
      g.act("read", { tablet: pass.id });
      expect(g.state.lessons.fired).toContain("first_unreadable_tablet");
      // the toll errand was offered on royal_pass_shown and accepted
      expect(Object.values(g.state.jobs).some((j) => j.job === "job.errand_weigh_silver")).toBe(true);

      // 5. the toll weighed out to him
      g.act("give", { person: "person.ipiq_marduk", silver_grains: 36 });
      expect(Object.values(g.state.jobs).find((j) => j.job === "job.errand_weigh_silver")!.outcome).toBe("recovered");

      // 6. bread and beer from Bēltāni at the quay booths beside the toll
      g.act("enter", { place: "place.quay_market" });
      expect(viewOf(idx, g.state).district.people.some((p) => p.id === "person.beltani" && p.place === "place.quay_market")).toBe(true);
      g.act("buy", { good: "item.bread", qty: 2, haggle: 0, weights: "theirs" });
      g.act("buy", { good: "item.beer_bowl", qty: 1, haggle: 0, weights: "theirs" });

      // 7. the first sale: tin to Sîn-rēmēni, meeting the boats at the landing steps
      g.act("enter", { place: "place.boat_landing" });
      const here = viewOf(idx, g.state);
      expect(here.district.people.some((p) => p.id === "person.sin_remeni" && p.place === "place.boat_landing")).toBe(true);
      const sold = g.act("sell", { good: "good.tin", qty: 1, haggle: 0, weights: "theirs" });
      expect(sold.find((e) => e.type === "sold")?.data).toMatchObject({ person: "person.sin_remeni" });
      expect(["dawn", "morning"]).toContain(splitTime(g.state.t).watch);

      // the five lessons (the arrival thought first), in the order of §16, all before midday
      expect(lessonIds(g.all)).toEqual(["lesson.arrival", "lesson.kings_tablet", "lesson.weigh_silver", "lesson.buy_bread_beer", "lesson.first_sale"]);
      const order = ["arrival", "royal_pass_shown", "first_unreadable_tablet", "first_silver_weighed", "first_purchase", "first_sale"];
      const fired = g.state.lessons.fired.filter((t) => order.includes(t));
      expect(fired).toEqual(order);
      for (const l of [...g.state.lessons.pending]) g.act("ack_lesson", { lesson: l.id });
      expect(g.state.lessons.pending).toEqual([]);

      // 8. the breach: through the slighted rampart into the old quarter
      g.act("leave", {});
      const arrived = g.act("travel", { district: "district.rampart" });
      expect(arrived.some((e) => e.type === "arrived")).toBe(true);
      g.act("travel", { district: "district.old_quarter" });
      expect(g.state.player.district).toBe("district.old_quarter");
      expect(g.state.player.visited_districts).toEqual(expect.arrayContaining(["district.karum", "district.rampart", "district.old_quarter"]));
    });
  }
});
