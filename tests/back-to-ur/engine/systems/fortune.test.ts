// §14.2 the fortune table (runs in every game): one draw per row per dawn on fortune/<d>/<row>,
// thresholds min(9500, base × mundane / 1000 × heaven / 1000), conditions, effects and texts; N1 per
// NPC; ambient colour events (§3.12); scheduled and documented events (§3.5, §3.12).
import { describe, expect, it } from "vitest";
import { stream } from "../../../../src/back-to-ur/engine/rng.ts";
import { ROWS, rowThreshold } from "../../../../src/back-to-ur/engine/systems/fortune.ts";
import { absoluteTime } from "../../../../src/back-to-ur/engine/calendar.ts";
import type { GameState, Heaven } from "../../../../src/back-to-ur/engine/types/state.ts";
import type { GameEvent } from "../../../../src/back-to-ur/engine/types/events.ts";
import { act, at, ctxOf, giveGoods, idx, ledgerSums, start, types } from "../../fixtures/systems-c/world.ts";

const raw = (seed: number, day: number, row: string) => stream(seed, `fortune/${day}/${row}`).below(10000);

/** A (seed, day) where the row's raw draw is below `bp` (and, if given, at or above `notBelow`). */
function find(row: string, bp: number, notBelow = 0, days: [number, number] = [2, 60]): { seed: number; day: number } {
  for (let seed = 1; seed < 400; seed++) {
    for (let day = days[0]; day < days[1]; day++) {
      const r = raw(seed, day, row);
      if (r < bp && r >= notBelow) return { seed, day };
    }
  }
  throw new Error(`no draw below ${bp} for ${row}`);
}

/** The game the night before `day`, at `place`, then one wait across the dawn. */
function crossDawn(seed: number, day: number, setup: (s: GameState) => void = () => {}, heaven: Heaven = "silent", place = "place.family_house"): { s: GameState; ev: GameEvent[] } {
  const s = at(start(seed, heaven), { place, day: day - 1, watch: "night" });
  setup(s);
  const r = act(s, "wait", { watches: 1 });
  return { s: r.state, ev: r.events };
}

const fortuneTexts = (row: string) => idx.set.events.filter((e) => e.kind === "fortune" && e.row === row).map((e) => e.text);

describe("the table (§14.2)", () => {
  it("lists the ten rows with their base rates", () => {
    expect(Object.fromEntries(ROWS.map((r) => [r.row, r.base]))).toEqual({ F1: 150, F2: 60, F3: 80, F4: 80, F5: 100, F6: 40, F7: 30, F8: 20, F9: 30, N1: 50 });
  });

  it("mundane factors: F1 ×2 in a cold month without a cloak, ×1.5 with a need low; F2 ×1.5 at a market; F6 ×1.5 on a rain day; capped at 9500", () => {
    const cold = idx.set.months.findIndex((m) => m.weather.cold);
    const s = at(start(1, "silent"), { place: "place.family_house", day: cold * 4, watch: "morning" });
    s.player.worn.cloak = null;
    s.player.worn.garment = null;
    expect(rowThreshold(ctxOf(s), "F1")).toBe(300);
    s.player.needs.satiety = 10;
    expect(rowThreshold(ctxOf(s), "F1")).toBe(450);
    const m = at(start(1, "silent"), { place: "place.quay_market", day: 1, watch: "morning" });
    expect(rowThreshold(ctxOf(m), "F2")).toBe(90);
    m.weather.rain = true;
    expect(rowThreshold(ctxOf(m), "F6")).toBe(60);
    expect(rowThreshold(ctxOf(at(start(1), { place: "place.family_house", day: 1 })), "F6")).toBe(40);
  });
});

describe("rows fire on their draw when their condition holds, with content texts", () => {
  it("F1: fever or flux begins (not if already ill)", () => {
    const { seed, day } = find("F1", 150);
    const { s, ev } = crossDawn(seed, day);
    expect(s.player.conditions.map((c) => c.kind).some((k) => k === "fever" || k === "flux")).toBe(true);
    expect(ev.some((e) => e.type === "misfortune" && fortuneTexts("F1").includes(e.text))).toBe(true);
    const ill = crossDawn(seed, day, (x) => x.player.conditions.push({ kind: "bruised", days_left: 5, since: day - 1 })).ev;
    expect(types(ill)).not.toContain("misfortune");
  });

  it("F2: 10% of carried silver (min 18) to world:fortune when carrying ≥ 360; nothing below", () => {
    const { seed, day } = find("F2", 60);
    const { s, ev } = crossDawn(seed, day, (x) => {
      x.player.silver_grains = 1000;
      x.ledger.silver.world -= 1000 - x.ledger.silver.player;
      x.ledger.silver.player = 1000;
    });
    expect(s.player.silver_grains).toBe(900);
    expect(s.ledger.silver["world:fortune"]).toBe(100);
    expect(ev.find((e) => e.type === "misfortune")?.data).toEqual({}); // same data keys for every row (§14.5)
    expect(ledgerSums(s)).toEqual([0, 0]);
    const poor = crossDawn(seed, day, (x) => {
      x.ledger.silver.world += x.ledger.silver.player - 300;
      x.ledger.silver.player = 300;
      x.player.silver_grains = 300;
    });
    expect(poor.s.player.silver_grains).toBe(300);
  });

  it("F3: a windfall of 5% of silver held, between 18 and 360 grains", () => {
    const { seed, day } = find("F3", 80);
    const { s, ev } = crossDawn(seed, day);
    const before = start(seed).player.silver_grains;
    expect(s.player.silver_grains - before).toBe(Math.min(360, Math.max(18, Math.floor(before / 20))));
    expect(types(ev)).toContain("windfall");
    expect(ledgerSums(s)).toEqual([0, 0]);
  });

  it("F4: a house mishap (stored goods spoil 10%, or the roof −15)", () => {
    const { seed, day } = find("F4", 80);
    const { s, ev } = crossDawn(seed, day, (x) => giveGoods(x, "good.dates", 100, "house"));
    const before = 30 - day; // roof decays 1 a day from 30
    const dates = s.inventory.filter((l) => l.good === "good.dates").reduce((a, l) => a + l.qty, 0);
    expect(dates < 100 || s.player.house.roof <= before - 15).toBe(true);
    expect(types(ev)).toContain("misfortune");
  });

  it("F5: a disturbed night at home: that sleep restores 60, not 100", () => {
    const { seed, day } = find("F5", 100);
    const s = at(start(seed), { place: "place.family_house", day: day - 1, watch: "evening" });
    s.player.needs.fatigue = 30;
    const r = act(s, "sleep", {});
    expect(r.state.player.needs.fatigue).toBe(60);
    expect(r.events.some((e) => fortuneTexts("F5").includes(e.text))).toBe(true);
  });

  it("F6: bruised; F7: the donkey lame for three days (only with a donkey)", () => {
    const f6 = find("F6", 40);
    expect(crossDawn(f6.seed, f6.day).s.player.conditions.map((c) => c.kind)).toContain("bruised");
    const f7 = find("F7", 30);
    const withDonkey = crossDawn(f7.seed, f7.day, (x) => (x.player.donkey = { owned: true, unfed_days: 0, lame_days: 0 })).s;
    expect(withDonkey.player.donkey?.lame_days).toBe(3);
    expect(types(crossDawn(f7.seed, f7.day).ev)).not.toContain("misfortune");
  });

  it("F8: a stored tablet goes missing; it may turn up again later", () => {
    const { seed, day } = find("F8", 20);
    const { s, ev } = crossDawn(seed, day, (x) => {
      const t = Object.values(x.tablets)[0];
      t.location = "stored";
      t.kept_at = "house";
    });
    expect(Object.values(s.tablets).filter((t) => t.location === "lost")).toHaveLength(1);
    expect(types(ev)).toContain("tablet_lost");
  });

  it("F9: robbers attack in an outer district at evening or night, not elsewhere", () => {
    const { seed, day } = find("F9", 30);
    // the night before, in the street; wait across the dawn and through the day to the evening
    const s = at(start(seed, "silent"), { place: null, district: "district.karum", day: day - 1, watch: "night" });
    const r = act(s, "wait", { watches: 5 });
    expect(r.state.combat?.kind).toBe("robber");
    expect(r.events.some((e) => e.type === "combat_began")).toBe(true);
    const inner = at(start(seed, "silent"), { place: null, district: "district.old_quarter", day: day - 1, watch: "night" });
    expect(act(inner, "wait", { watches: 5 }).state.combat).toBeNull();
  });
});

describe("N1: an NPC's misfortune (per living NPC, in id order)", () => {
  it("draws on npc_fortune/<d>/<person>; the NPC falls ill or loses silver; the news is told later", () => {
    let found: { seed: number; day: number; p: string } | null = null;
    for (let seed = 1; seed < 50 && !found; seed++) {
      for (let day = 2; day < 20 && !found; day++) {
        for (const p of ["person.beltani", "person.ipiq_marduk", "person.eriba_sin"]) {
          if (stream(seed, `npc_fortune/${day}/${p}`).below(10000) < 50) found = { seed, day, p };
        }
      }
    }
    const { seed, day, p } = found!;
    const { s } = crossDawn(seed, day);
    const npc = s.people[p];
    expect(npc.ill !== null || npc.savings_grains < idx.people.get(p)!.household.savings_grains || s.fortune.npc_news?.some((n) => n.person === p)).toBe(true);
    expect(s.fortune.npc_news?.some((n) => n.person === p && n.day === day)).toBe(true);
  });
});

describe("ambient, scheduled and documented events", () => {
  it("ambient: one draw on ambient/<d> fires with 2500 bp among rows eligible by month and district", () => {
    let seen = 0;
    for (let day = 1; day < 30; day++) {
      const fires = stream(7, `ambient/${day}`).below(10000) < 2500;
      const { ev } = crossDawn(7, day, () => {}, "silent", "place.quay_market");
      expect(ev.some((e) => e.type === "ambient" && idx.set.events.some((x) => x.kind === "ambient" && x.text === e.text)), `day ${day}`).toBe(fires);
      if (fires) seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it("scheduled events speak on their day (event.bricks_cheap on 1/IX/Si 10 = day 4); documented non-spoiler lines too", () => {
    const { ev } = crossDawn(1, 4);
    expect(ev.some((e) => e.type === "scheduled" && e.text.startsWith("Brick from the wall"))).toBe(true);
    const doc = crossDawn(1, 2).ev; // 15/VIII → day 3 of VIII (day number 2)
    expect(doc.some((e) => e.type === "scheduled" && e.text.startsWith("At the scribes' booths"))).toBe(true);
  });

  it("a spoiler documented line is never surfaced (I/Si 12, day 68)", () => {
    const s = at(start(2), { place: "place.family_house", day: 67, watch: "night" });
    s.hidden.end_day = 75;
    const ev = act(s, "wait", { watches: 1 }).events;
    const spoilers = idx.set.months.flatMap((m) => m.documented.filter((d) => d.spoiler).map((d) => d.text));
    expect(ev.some((e) => spoilers.includes(e.text))).toBe(false);
  });

  it("the fortune table runs identically in every heaven when no exposure is set (same events)", () => {
    const run = (h: Heaven) => {
      const s = at(start(11, h), { place: null, district: "district.karum", day: 3, watch: "morning" });
      s.fortune.personal_offering_at.push(2);
      s.fortune.kispum_at.push(2);
      s.fortune.purified_at.push(2);
      let x = s;
      const out: string[] = [];
      for (let i = 0; i < 6; i++) {
        const r = act(x, "wait", { watches: 5 });
        x = r.state;
        x.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
        out.push(...r.events.map((e) => e.type));
      }
      return out;
    };
    expect(run("justice_shamash")).toEqual(run("silent"));
  });
  void absoluteTime;
});
