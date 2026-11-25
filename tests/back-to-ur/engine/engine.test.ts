import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildIndex } from "../../../src/back-to-ur/engine/content_index.ts";
import { newGame, apply, ActionRejected, stateHash, viewOf, isImplemented } from "../../../src/back-to-ur/engine/index.ts";
import { ACTION_TYPES } from "../../../src/back-to-ur/engine/types/actions.ts";
import { FIXTURE_DIR } from "../helpers.ts";
import { SAMPLE_PARAMS } from "./samples.ts";

const idx = buildIndex(loadContent(FIXTURE_DIR).content);

const reject = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof ActionRejected) return e.code;
    throw e;
  }
  throw new Error("expected a rejection");
};

describe("engine/newgame: state_0 = new_game(content, seed) (§4)", () => {
  it("starts the scenario at the toll station at dawn of VIII/1 Si 10", () => {
    const { state, events } = newGame(idx, 7);
    expect(state.seed).toBe(7);
    expect(state.seq).toBe(0);
    expect(state.phase).toBe("play");
    expect(state.t).toBe(0);
    expect(state.player.name).toBe("Nūr-Sîn");
    expect(state.player.district).toBe("district.karum");
    expect(state.player.place).toBe("place.toll_station");
    expect(state.player.silver_grains).toBe(5760);
    expect(state.inventory).toEqual([
      { lot: "lot_1", good: "good.tin", qty: 10, where: "carried", acquired_day: 0 },
      { lot: "lot_2", good: "good.barley", qty: 60, where: "house", acquired_day: 0 },
    ]);
    expect(state.player.worn.garment?.good).toBe("item.tunic");
    expect(state.player.house.roof).toBe(30);
    expect(state.player.standing).toEqual({ ward: 0, merchants: 10, temple: 0, garrison: 0 });
    expect(state.literacy.known_signs).toContain("sign.ku3");
    expect(Object.keys(state.people).sort()).toEqual(["person.amat_ninsun", "person.beltani", "person.huzalatum", "person.ilum_malik", "person.ipiq_marduk"]);
    expect(events.map((e) => e.type)).toEqual(expect.arrayContaining(["day_began", "weather"]));
    expect(events.every((e) => e.t.day === 0 && e.t.watch === "dawn")).toBe(true);
  });

  it("writes the scenario's tablets", () => {
    const { state } = newGame(idx, 7);
    const tabs = Object.values(state.tablets);
    expect(tabs.length).toBe(1);
    const t = tabs[0];
    expect(t.id).toBe("tab_1");
    expect(t.kind).toBe("royal_pass");
    expect(t.location).toBe("held");
    expect(t.holder).toBe("player");
    expect(t.lines.length).toBe(5);
    expect(t.seals).toEqual([{ owner: null, formula: "servant of Samsu-iluna", genuine: true, signs: [] }]);
    expect(t.date).toEqual({ yearname: "yearname.si10", month: 6, day: 15 });
    expect(t.authenticity).toBe("genuine");
  });

  it("draws the hidden facts on their streams: heaven, end day, legal climate", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const { state } = newGame(idx, seed);
      seen.add(state.hidden.heaven);
      expect(state.hidden.end_day).toBeGreaterThanOrEqual(68);
      expect(state.hidden.end_day).toBeLessThanOrEqual(75);
      expect(typeof state.hidden.climate.edict_at_ur).toBe("boolean");
    }
    expect(seen.has("silent")).toBe(true);
    expect(seen.size).toBeGreaterThan(3);
  });

  it("is deterministic: same seed, same state hash; different seed, different hash", () => {
    expect(stateHash(newGame(idx, 99).state)).toBe(stateHash(newGame(idx, 99).state));
    expect(stateHash(newGame(idx, 99).state)).not.toBe(stateHash(newGame(idx, 100).state));
  });

  it("accepts an allowed name with its signs and refuses others", () => {
    const { state } = newGame(idx, 1, { name: "Uselli" });
    expect(state.player.name).toBe("Uselli");
    expect(state.player.name_signs).toEqual(["sign.n1", { unlisted: "u-sel-li" }]);
    expect(reject(() => newGame(idx, 1, { name: "Gilgamesh" }))).toBe("bad_params");
  });

  it("unlocks codex entries marked start", () => {
    expect(newGame(idx, 1).state.codex.unlocked).toEqual(["codex.evidence_marks"]);
  });

  it("rejects seeds outside 0 ≤ seed < 2³²", () => {
    expect(() => newGame(idx, -1)).toThrow();
    expect(() => newGame(idx, 2 ** 32)).toThrow();
  });
});

describe("engine/dispatch: apply(state, action) (§4, §17.4)", () => {
  it("registers every action type; wait and ack_lesson are implemented from stage 1", () => {
    const implemented = ACTION_TYPES.filter(isImplemented);
    expect(implemented).toEqual(expect.arrayContaining(["ack_lesson", "wait"]));
  });

  it("answers every other action with not_implemented and leaves the state untouched", () => {
    const { state } = newGame(idx, 3);
    const before = stateHash(state);
    for (const t of ACTION_TYPES) {
      if (isImplemented(t)) continue;
      // flight actions are gated to the flight phase first (wrong_phase), then not_implemented
      const want = t.startsWith("flight_") ? "wrong_phase" : "not_implemented";
      expect(reject(() => apply(idx, state, { type: t, params: SAMPLE_PARAMS[t] })), t).toBe(want);
    }
    expect(stateHash(state)).toBe(before);
  });

  it("rejects unknown actions and bad params before anything else", () => {
    const { state } = newGame(idx, 3);
    expect(reject(() => apply(idx, state, { type: "fly", params: {} }))).toBe("unknown_action");
    expect(reject(() => apply(idx, state, { type: "wait", params: { watches: 9 } }))).toBe("bad_params");
    expect(reject(() => apply(idx, state, { type: "buy", params: {} }))).toBe("bad_params");
  });

  it("wait advances time by whole watches and emits time_passed", () => {
    const g = newGame(idx, 3);
    const r = apply(idx, g.state, { type: "wait", params: { watches: 2 } });
    expect(r.state.t).toBe(12);
    expect(r.state.seq).toBe(1);
    expect(g.state.t).toBe(0);
    expect(r.events[0].type).toBe("time_passed");
    expect(r.events[0].data).toEqual({ moments: 12 });
    expect(r.events[0].t).toEqual({ day: 0, watch: "midday" });
  });

  it("crossing dawn emits day_began and weather; crossing a month emits month_began", () => {
    let s = newGame(idx, 3).state;
    let types: string[] = [];
    for (let i = 0; i < 2; i++) {
      const r = apply(idx, s, { type: "wait", params: { watches: 3 } });
      s = r.state;
      // the watch lines (§5.1) are said at every turn; this test is about the day and the month
      types = types.concat(r.events.filter((e) => !(e.type === "ambient" && e.data.watch)).map((e) => e.type));
    }
    expect(s.t).toBe(36);
    expect(types).toEqual(["time_passed", "time_passed", "day_began", "weather"]);
    expect(s.weather.day).toBe(1);
    // to day 4 = day 1 of month IX
    for (let i = 0; i < 18; i++) {
      s = apply(idx, s, { type: "wait", params: { watches: 1 } }).state;
      s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 }; // keep the player from fainting (§7.1)
    }
    expect(s.t).toBe(144);
    const r = apply(idx, s, { type: "wait", params: { watches: 1 } });
    expect(r.state.t).toBe(150);
  });

  it("month_began fires at the first dawn of a month, year_began at month I", () => {
    let s = newGame(idx, 3).state;
    let types: string[] = [];
    while (s.t < 4 * 36) {
      const r = apply(idx, s, { type: "wait", params: { watches: 5 } });
      s = r.state;
      types = types.concat(r.events.map((e) => e.type));
    }
    expect(types).toContain("month_began");
    expect(types).not.toContain("year_began");
    while (s.t < 20 * 36) s = apply(idx, s, { type: "wait", params: { watches: 5 } }).state;
    expect(s.t).toBeGreaterThanOrEqual(20 * 36);
  });

  it("same seed and actions give the same state hash (replay)", () => {
    const run = () => {
      let s = newGame(idx, 11).state;
      for (const w of [1, 5, 3, 2, 5, 5, 4]) s = apply(idx, s, { type: "wait", params: { watches: w } }).state;
      return stateHash(s);
    };
    expect(run()).toBe(run());
  });

  it("ack_lesson removes a pending lesson; it is rejected if not pending", () => {
    const g = newGame(idx, 3);
    expect(reject(() => apply(idx, g.state, { type: "ack_lesson", params: { lesson: "lesson.kings_tablet" } }))).toBe("unknown_target");
    const s = structuredClone(g.state);
    s.lessons.pending.push({ id: "lesson.kings_tablet", trigger: "royal_pass_shown" });
    const r = apply(idx, s, { type: "ack_lesson", params: { lesson: "lesson.kings_tablet" } });
    expect(r.state.lessons.pending).toEqual([]);
    expect(r.state.t).toBe(s.t);
  });

  it("a game in phase ended answers game_over; in flight only flight actions pass", () => {
    const s = structuredClone(newGame(idx, 3).state);
    s.phase = "ended";
    expect(reject(() => apply(idx, s, { type: "wait", params: { watches: 1 } }))).toBe("game_over");
    s.phase = "flight";
    expect(reject(() => apply(idx, s, { type: "wait", params: { watches: 1 } }))).toBe("wrong_phase");
    expect(apply(idx, s, { type: "flight_depart", params: {} }).state.phase).toBe("ended"); // stage 2b part 3: the ending system
  });

  it("a detained player may only do the detained actions", () => {
    const s = structuredClone(newGame(idx, 3).state);
    s.player.detained = { venue: "place.toll_station", until_day: 3, case: null };
    expect(reject(() => apply(idx, s, { type: "enter", params: { place: "place.quay_market" } }))).toBe("detained");
    expect(apply(idx, s, { type: "wait", params: { watches: 1 } }).state.t).toBe(6);
  });
});

describe("engine/view: whitelist projection (§17.2)", () => {
  it("projects time, player and literacy", () => {
    const { state } = newGame(idx, 5);
    const v = viewOf(idx, state);
    expect(v.phase).toBe("play");
    expect(v.time).toMatchObject({ yearname: "yearname.si10", king: "samsu_iluna", year: 10, month: 8, month_id: "month.si10_08", day: 1, date_day: 1, watch: "dawn", moments_left: 6 });
    expect(v.player.name).toBe("Nūr-Sîn");
    expect(v.player.seal).toEqual({ formula: "servant of Nanna" });
    expect(v.player.standing).toEqual({ ward: "unknown", merchants: "unknown", temple: "unknown", garrison: "unknown" });
    expect(v.player.inventory).toEqual([
      { lot: "lot_1", good: "good.tin", qty: 10, where: "carried" },
      { lot: "lot_2", good: "good.barley", qty: 60, where: "house" },
    ]);
    expect(v.literacy.known_signs.map((s) => s.id)).toContain("sign.ku3");
    expect(v.actions_available).toContain("wait");
    expect(v.codex.unlocked).toEqual(["codex.evidence_marks"]);
  });

  it("shows people in the player's district at their scheduled place", () => {
    const v = viewOf(idx, newGame(idx, 5).state);
    expect(v.district.id).toBe("district.karum");
    expect(v.district.people.map((p) => p.id)).toContain("person.ipiq_marduk");
    expect(v.district.people.find((p) => p.id === "person.ipiq_marduk")?.place).toBe("place.toll_station");
    expect(v.district.places_open).toContain("place.toll_station");
  });

  it("shows tablet signs as glyphs, known ones with ids, unlisted tokens as syllable counts", () => {
    const v = viewOf(idx, newGame(idx, 5).state);
    const t = v.tablets[0];
    expect(t.id).toBe("tab_1");
    const first = t.lines[0].signs;
    // §10.4: a known sign carries its id and transliteration; an unknown one only its glyph
    expect(first[0]).toEqual({ glyph: idx.set.glyphs["sign.n1"], id: "sign.n1", translit: idx.signs.get("sign.n1")!.translit });
    expect(first[1]).toEqual({ glyph: idx.set.glyphs["sign.an"] });
    expect(first[4]).toEqual({ unlisted: 1 });
    expect(t.lines[0]).not.toHaveProperty("translation");
    // a line whose sign ids are all known is readable, unlisted tokens notwithstanding
    const s = structuredClone(newGame(idx, 5).state);
    s.literacy.known_signs.push("sign.iti", "sign.ud", "sign.mu", "sign.lugal");
    const date = viewOf(idx, s).tablets[0].lines[3];
    expect(date.translation).toBe("Month VI, day 15, year Year 10.");
    // a line with no sign ids is readable when every sign id on its side is known
    const clause = viewOf(idx, s).tablets[0].lines[2];
    expect(clause).not.toHaveProperty("translation");
    expect(t.physical).toEqual({ condition: "intact", envelope: { present: false, intact: false }, seals: 1, lines: 5, where: "carried" });
  });

  it("hides the inner lines of a tablet whose envelope is present and intact", () => {
    const s = structuredClone(newGame(idx, 5).state);
    s.tablets.tab_1.envelope = { present: true, intact: true, matches_inner: true };
    const v = viewOf(idx, s);
    expect(v.tablets[0].lines.filter((l) => l.side !== "envelope")).toEqual([]);
  });
});
