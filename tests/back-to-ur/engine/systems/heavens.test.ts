// §14 the hidden heavens: the per-game draw and its override, and each domain's modifiers on the odds
// keys (§14.3), with the exposures that switch them on and off; every unlisted key stays as it is.
import { describe, expect, it } from "vitest";
import { odds } from "../../../../src/back-to-ur/engine/odds.ts";
import { drawHidden } from "../../../../src/back-to-ur/engine/newgame.ts";
import { pendingOmen } from "../../../../src/back-to-ur/engine/systems/heavens.ts";
import { stream } from "../../../../src/back-to-ur/engine/rng.ts";
import { DOMAIN_IDS } from "../../../../src/back-to-ur/engine/types/content.ts";
import type { GameState, Heaven } from "../../../../src/back-to-ur/engine/types/state.ts";
import { at, ctxOf, start } from "../../fixtures/systems-c/world.ts";

const DAY = 20;
const game = (heaven: Heaven, mutate?: (s: GameState) => void) => {
  const s = at(start(3, heaven), { place: "place.family_house", day: DAY, watch: "morning" });
  mutate?.(s);
  return ctxOf(s);
};
const o = (heaven: Heaven, key: string, base: number, mutate?: (s: GameState) => void) => odds(game(heaven, mutate), key, base);

const ALL_KEYS: [string, number][] = [
  ["fortune.F1", 150], ["fortune.F2", 60], ["fortune.F3", 80], ["fortune.F4", 80], ["fortune.F5", 100], ["fortune.F6", 40],
  ["fortune.F7", 30], ["fortune.F8", 20], ["fortune.F9", 30], ["fortune.N1:person.beltani", 50],
  ["trade.false_weights_detected", 1500], ["trade.notice_npc_cheat", 1000], ["court.tell_detected", 3000],
  ["deeds.identify_player", 4000], ["dream.bad", 5000], ["divination.unfavourable", 5000], ["healer.ashipu_cut_permille", 0],
  ["trade.haggle_refused", 2000], ["combat.flee", 6000],
];

describe("the draw (§14.1)", () => {
  it("silent below 3500 on stream heaven, else below(6) into the six domains; an override replaces it", () => {
    for (let seed = 0; seed < 30; seed++) {
      const r = stream(seed, "heaven");
      const expected = r.below(10000) < 3500 ? "silent" : DOMAIN_IDS[r.below(6)];
      expect(drawHidden(seed).heaven).toBe(expected);
    }
    expect(start(5, "family_dead").hidden.heaven).toBe("family_dead");
  });
});

describe("silent heavens change nothing (§14.3)", () => {
  it("every key keeps its base value in a silent game, even with every exposure", () => {
    for (const [k, b] of ALL_KEYS) {
      expect(o("silent", k, b, (s) => {
        s.fortune.false_oath_days.push(DAY);
        s.fortune.purified_at.push(DAY);
      }), k).toBe(b);
    }
  });
});

describe("oath_nanna", () => {
  it("F1, F2, F4 ×2000 within 12 days of the player's objectively false oath; not after", () => {
    for (const [k, b] of [["fortune.F1", 150], ["fortune.F2", 60], ["fortune.F4", 80]] as const) {
      expect(o("oath_nanna", k, b, (s) => s.fortune.false_oath_days.push(DAY - 11))).toBe(b * 2);
      expect(o("oath_nanna", k, b, (s) => s.fortune.false_oath_days.push(DAY - 12))).toBe(b);
      expect(o("oath_nanna", k, b)).toBe(b);
    }
    expect(o("oath_nanna", "fortune.F3", 80, (s) => s.fortune.false_oath_days.push(DAY))).toBe(80);
  });
  it("an NPC's N1 ×2000 within 12 days of that NPC's false oath", () => {
    expect(o("oath_nanna", "fortune.N1:person.beltani", 50, (s) => s.people["person.beltani"].false_oath_days.push(DAY - 3))).toBe(100);
    expect(o("oath_nanna", "fortune.N1:person.ipiq_marduk", 50, (s) => s.people["person.beltani"].false_oath_days.push(DAY - 3))).toBe(50);
  });
});

describe("justice_shamash (always)", () => {
  it("false weights 1500 → 2250 (merchant 2500 → 3750); noticing 1000 → 2000; tells 3000 → 4500; identification ×1.5 cap 9000", () => {
    expect(o("justice_shamash", "trade.false_weights_detected", 1500)).toBe(2250);
    expect(o("justice_shamash", "trade.false_weights_detected", 2500)).toBe(3750);
    expect(o("justice_shamash", "trade.notice_npc_cheat", 1000)).toBe(2000);
    expect(o("justice_shamash", "court.tell_detected", 3000)).toBe(4500);
    expect(o("justice_shamash", "deeds.identify_player", 4000)).toBe(6000);
    expect(o("justice_shamash", "deeds.identify_player", 8000)).toBe(9000);
    expect(o("justice_shamash", "fortune.F1", 150)).toBe(150);
  });
});

describe("dreams_ningal", () => {
  it("a pending omen reads F1, F2, F4, F8 on the next three days by raw draw against base, consuming nothing", () => {
    const seed = 3;
    const fires = (d: number) =>
      ([["F1", 150], ["F2", 60], ["F4", 80], ["F8", 20]] as const).some(([row, b]) => stream(seed, `fortune/${d}/${row}`).below(10000) < b);
    let seen = { yes: 0, no: 0 };
    for (let d = 0; d < 60; d++) {
      const expected = fires(d + 1) || fires(d + 2) || fires(d + 3);
      expect(pendingOmen(seed, d), `day ${d}`).toBe(expected);
      seen = expected ? { ...seen, yes: seen.yes + 1 } : { ...seen, no: seen.no + 1 };
    }
    expect(seen.yes).toBeGreaterThan(0);
    expect(seen.no).toBeGreaterThan(0);
  });
  it("the bad-dream and unfavourable thresholds become 6000 with an omen pending, else 4500; 5000 in every other heaven", () => {
    let withOmen = -1, without = -1;
    for (let d = 0; d < 60 && (withOmen < 0 || without < 0); d++) (pendingOmen(3, d) ? (withOmen = withOmen < 0 ? d : withOmen) : (without = without < 0 ? d : without));
    const onDay = (d: number) => (s: GameState) => at(s, { day: d, watch: "dawn" });
    for (const k of ["dream.bad", "divination.unfavourable"]) {
      expect(o("dreams_ningal", k, 5000, onDay(withOmen))).toBe(6000);
      expect(o("dreams_ningal", k, 5000, onDay(without))).toBe(4500);
      for (const h of DOMAIN_IDS.filter((x) => x !== "dreams_ningal")) expect(o(h, k, 5000, onDay(withOmen))).toBe(5000);
    }
  });
});

describe("sickness_enki", () => {
  it("F1 ×500 within 16 days of purification (or with Enki's amulet worn), else ×1250; an āšipu cuts 50%", () => {
    expect(o("sickness_enki", "fortune.F1", 150, (s) => s.fortune.purified_at.push(DAY - 15))).toBe(75);
    expect(o("sickness_enki", "fortune.F1", 150, (s) => s.fortune.purified_at.push(DAY - 16))).toBe(187);
    expect(o("sickness_enki", "fortune.F1", 150, (s) => (s.player.worn.amulet = "item.amulet_enki"))).toBe(75);
    expect(o("sickness_enki", "fortune.F1", 150, (s) => (s.player.worn.amulet = "item.amulet_dead"))).toBe(187);
    expect(o("sickness_enki", "healer.ashipu_cut_permille", 0)).toBe(500);
    expect(o("silent", "healer.ashipu_cut_permille", 0)).toBe(0);
  });
});

describe("personal_god", () => {
  it("offering within 8 days: F3 ×1600, F2 ×600; none within 24: F3 ×700, F2 ×1400; in between: unchanged; the lamma amulet counts", () => {
    const off = (n: number) => (s: GameState) => s.fortune.personal_offering_at.push(DAY - n);
    expect(o("personal_god", "fortune.F3", 80, off(7))).toBe(128);
    expect(o("personal_god", "fortune.F2", 60, off(7))).toBe(36);
    expect(o("personal_god", "fortune.F3", 80, off(10))).toBe(80);
    expect(o("personal_god", "fortune.F2", 60, off(23))).toBe(60);
    expect(o("personal_god", "fortune.F3", 80, off(24))).toBe(56);
    expect(o("personal_god", "fortune.F2", 60)).toBe(84);
    expect(o("personal_god", "fortune.F3", 80, (s) => (s.player.worn.amulet = "item.amulet_lamma"))).toBe(128);
  });
});

describe("family_dead", () => {
  it("no kispum within the last 4 days: F4, F5, F8 ×2000; fed (or the amulet of the dead): unchanged", () => {
    for (const [k, b] of [["fortune.F4", 80], ["fortune.F5", 100], ["fortune.F8", 20]] as const) {
      expect(o("family_dead", k, b)).toBe(b * 2);
      expect(o("family_dead", k, b, (s) => s.fortune.kispum_at.push(DAY - 3))).toBe(b);
      expect(o("family_dead", k, b, (s) => s.fortune.kispum_at.push(DAY - 4))).toBe(b * 2);
      expect(o("family_dead", k, b, (s) => (s.player.worn.amulet = "item.amulet_dead"))).toBe(b);
    }
    expect(o("family_dead", "fortune.F1", 150)).toBe(150);
  });
});

describe("rows no domain touches (§14.2 control rows)", () => {
  it("F6, F7, F9 and unrelated keys are unchanged in every heaven, whatever the exposure", () => {
    for (const h of DOMAIN_IDS) {
      for (const [k, b] of [["fortune.F6", 40], ["fortune.F7", 30], ["fortune.F9", 30], ["trade.haggle_refused", 2000], ["combat.flee", 6000]] as const) {
        expect(o(h, k, b, (s) => s.fortune.false_oath_days.push(DAY)), `${h} ${k}`).toBe(b);
      }
    }
  });
});
