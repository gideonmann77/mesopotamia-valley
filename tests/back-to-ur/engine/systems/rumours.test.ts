// Rumours (§3.13, world events.md "Rumours"), ghost and monster reports, foreshadowing (§15.2), eve
// signs, news lines through talk (newsHooks), and the truth rule (a person a false rumour names denies it).
import { describe, expect, it } from "vitest";
import { stream } from "../../../../src/back-to-ur/engine/rng.ts";
import { foreshadowBp } from "../../../../src/back-to-ur/engine/systems/rumours.ts";
import { dayOfDate } from "../../../../src/back-to-ur/engine/calendar.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";
import type { GameEvent } from "../../../../src/back-to-ur/engine/types/events.ts";
import { newsHooks } from "../../../../src/back-to-ur/engine/systems/talk.ts";
import { act, at, idx, start, types } from "../../fixtures/systems-c/world.ts";

const rumour = (id: string) => idx.set.rumours.find((r) => r.id === id)!;
const dayOfFrom = (r: { from: { yearname: string; month: number; day: number } }) => {
  const yn = idx.yearNames.get(r.from.yearname)!;
  return dayOfDate({ year: yn.si_equivalent.year + (r.from.month < yn.si_equivalent.month_from ? 1 : 0), month: r.from.month, day: 1 });
};

describe("rumours arrive on their date and are heard where they are told", () => {
  it("an ordinary rumour is in the air from its month; overheard at a place of a heard_at kind (once)", () => {
    const r = rumour("rumour.uruk_empty"); // IX/Si 10 → day 4
    const d = dayOfFrom(r);
    const s = at(start(1, "silent"), { place: "place.tavern_reed_boat", day: d - 1, watch: "night" });
    // everything older already heard: the overheard rumour of the morning is this one (oldest unheard first)
    s.rumours_heard = idx.set.rumours.filter((x) => x.id !== r.id && dayOfFrom(x) <= d).map((x) => ({ id: x.id, text: x.text, where: "", day: 0 }));
    const res = act(s, "wait", { watches: 2 });
    const heard = res.events.filter((e) => e.type === "rumour").map((e) => e.text);
    expect(heard.some((t) => t.includes(r.text))).toBe(true);
    expect(res.state.rumours_heard.some((h) => h.text.includes(r.text))).toBe(true);
    expect(res.state.lessons.fired).toContain("first_rumour_heard");
    const again = act(res.state, "wait", { watches: 3 }).events.filter((e) => e.type === "rumour" && e.text.includes(r.text));
    expect(again).toHaveLength(0);
  });

  it("not heard before its date, nor at a place of another kind", () => {
    const r = rumour("rumour.kisurra"); // IX/Si 11, foreshadow
    const s = at(start(1, "silent"), { place: "place.tavern_reed_boat", day: 5, watch: "night" });
    const res = act(s, "wait", { watches: 2 });
    expect(res.events.some((e) => e.text.includes(r.text))).toBe(false);
    const quiet = at(start(1, "silent"), { place: "place.hendursag_chapel", day: 3, watch: "night" }); // chapel: no rumour is heard_at a chapel
    expect(types(act(quiet, "wait", { watches: 2 }).events)).not.toContain("rumour");
  });

  it("talk news: a present person tells an unheard rumour in the air", () => {
    const s = at(start(1, "silent"), { place: "place.lane_of_booths", day: 6, watch: "morning" });
    s.rumours_air = ["rumour.uruk_empty"];
    const res = act(s, "talk", { person: "person.eriba_sin", topic: "news" });
    expect(res.events.some((e) => e.type === "rumour" && e.text.includes(rumour("rumour.uruk_empty").text))).toBe(true);
  });

  it("truth rule: the person a false rumour names denies it when it is told to him; a true one he does not", () => {
    // the real content's only false rumours about a person name Sîn-muštal, who is away all game; the rule is
    // checked on a copy of the index in which one names Eriba-Sîn (present at the booths on day 6 morning)
    const base = idx.set.rumours.find((x) => x.id === "rumour.sin_mustal_chains")!;
    for (const truth of [false, true]) {
      const planted = { ...base, about: "person.eriba_sin", true: truth };
      const cidx = { ...idx, set: { ...idx.set, rumours: idx.set.rumours.map((x) => (x.id === base.id ? planted : x)) } };
      const s = at(start(1, "silent"), { place: "place.lane_of_booths", day: 6, watch: "morning" });
      s.rumours_air = [base.id];
      const ctx = { idx: cidx, state: s, events: [] as GameEvent[] };
      for (const h of newsHooks) h(ctx, "person.eriba_sin");
      expect(ctx.events.some((e) => e.type === "rumour" && e.text.includes(base.text))).toBe(true);
      expect(ctx.events.some((e) => e.type === "said" && /not so/i.test(e.text)), `true=${truth}`).toBe(!truth);
    }
  });

  it("N1 news: a person tells another's misfortune", () => {
    const s = at(start(1, "silent"), { place: "place.lane_of_booths", day: 6, watch: "morning" });
    s.fortune.npc_news = [{ person: "person.beltani", day: 5, text: "A sheep dies.", told: false }];
    const res = act(s, "talk", { person: "person.eriba_sin", topic: "news" });
    expect(res.events.some((e) => e.type === "rumour" && e.text.includes("A sheep dies."))).toBe(true);
    expect(res.state.fortune.npc_news![0].told).toBe(true);
  });
});

describe("foreshadowing (§15.2)", () => {
  it("chance by calendar: 0 before IX/Si 11; 1500 in IX–X; 3000 in XI–XII; 5000 in Si 12", () => {
    expect(foreshadowBp(dayOfDate({ year: 11, month: 8, day: 1 }))).toBe(0);
    expect(foreshadowBp(dayOfDate({ year: 11, month: 9, day: 1 }))).toBe(1500);
    expect(foreshadowBp(dayOfDate({ year: 11, month: 10, day: 4 }))).toBe(1500);
    expect(foreshadowBp(dayOfDate({ year: 11, month: 11, day: 1 }))).toBe(3000);
    expect(foreshadowBp(dayOfDate({ year: 11, month: 12, day: 4 }))).toBe(3000);
    expect(foreshadowBp(dayOfDate({ year: 12, month: 1, day: 1 }))).toBe(5000);
  });

  it("a foreshadow rumour enters the air when rumour/<d> falls below the chance; never by the end day", () => {
    const d = dayOfDate({ year: 12, month: 1, day: 2 }); // 69
    for (let seed = 1; seed < 20; seed++) {
      const fires = stream(seed, `rumour/${d}`).below(10000) < 5000;
      const s = at(start(seed, "silent"), { place: "place.family_house", day: d - 1, watch: "night" });
      s.hidden.end_day = 75;
      s.rumours_air = idx.set.rumours.filter((r) => !r.foreshadow).map((r) => r.id);
      const before = s.rumours_air.length;
      const res = act(s, "wait", { watches: 1 });
      expect((res.state.rumours_air ?? []).length - before, `seed ${seed}`).toBe(fires ? 1 : 0);
      // the same seed with another end day draws the same
      const t = structuredClone(s);
      t.hidden.end_day = 72;
      expect(act(t, "wait", { watches: 1 }).state.rumours_air).toEqual(res.state.rumours_air);
    }
  });
});

describe("eve signs (§15.2)", () => {
  it("fire on end_day − 1, and on other days from 68 with 3000 bp on eve/<d>; never before 68", () => {
    const run = (seed: number, day: number, end: number) => {
      const s: GameState = at(start(seed, "silent"), { place: "place.family_house", day: day - 1, watch: "night" });
      s.hidden.end_day = end;
      return act(s, "wait", { watches: 1 }).state.counters.eve_signs ?? 0;
    };
    expect(run(1, 71, 72)).toBe(1);
    let fired = 0, quiet = 0;
    for (let seed = 1; seed < 30; seed++) {
      const expected = stream(seed, "eve/69").below(10000) < 3000 ? 1 : 0;
      expect(run(seed, 69, 75)).toBe(expected);
      expected ? fired++ : quiet++;
    }
    expect(fired).toBeGreaterThan(0);
    expect(quiet).toBeGreaterThan(0);
    expect(run(1, 66, 67)).toBe(0); // end_day 67 is impossible in play, and day 66 < 68: nothing
  });
});
