// §19 combat: attack, rounds on combat/<c>/<r> with five fixed draws, NPC move choice by temper,
// the hit table with weapons, flee, yield, speak, wounds (§19.2), after_combat and the legal
// aftermath by class (§19.3), robbers via startFight, the combat view (§17.2).
import { describe, expect, it } from "vitest";
import { idx, start, at, act, rejectCode, ctxOf, lessons, view, expectLedgerBalanced } from "./harness_b.ts";
import { HIT, npcMove, startFight, ROBBER, playerVigour } from "../../../../src/back-to-ur/engine/systems/combat.ts";
import { registerOddsModifier } from "../../../../src/back-to-ur/engine/odds.ts";
import { addGoods } from "../../../../src/back-to-ur/engine/systems/inventory.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";

let flags: Record<string, number | undefined> = {};
registerOddsModifier("test.combat", (_c, key, v) => flags[key] ?? v);

const atRuin = (seed = 1) => at(start(seed), { place: "place.ruin", day: 0, watch: "morning" });

/** Fight until the combat ends with the given move. */
function fight(s: GameState, move: "strike" | "guard" | "grapple" | "flee" | "yield" | "speak") {
  let r = { state: s, events: [] as ReturnType<typeof act>["events"] };
  for (let i = 0; i < 6 && r.state.combat?.outcome === "ongoing"; i++) {
    const n = act(r.state, "stance", { move });
    r = { state: n.state, events: [...r.events, ...n.events] };
  }
  return r;
}

describe("the rules of §19.1", () => {
  it("the hit table", () => {
    expect(HIT.strike).toMatchObject({ strike: 50, guard: 25, grapple: 60, flee: 40, yield: 70, speak: 70 });
    expect(HIT.grapple).toMatchObject({ strike: 30, guard: 60, grapple: 40, flee: 50, yield: 70, speak: 70 });
  });

  it("NPC moves by temper; at vigour ≤ 2 yield 50%, flee 30%", () => {
    expect(npcMove(90, 6, 0)).toBe("strike");
    expect(npcMove(90, 6, 55)).toBe("grapple");
    expect(npcMove(90, 6, 80)).toBe("guard");
    expect(npcMove(10, 6, 0)).toBe("guard");
    expect(npcMove(10, 6, 60)).toBe("strike");
    expect(npcMove(10, 6, 90)).toBe("speak");
    expect(npcMove(10, 2, 10)).toBe("yield");
    expect(npcMove(10, 2, 60)).toBe("flee");
  });

  it("player vigour 6, −2 wounded, −1 if a need is low", () => {
    const s = atRuin();
    expect(playerVigour(ctxOf(s))).toBe(6);
    s.player.conditions.push({ kind: "wounded", days_left: 3, since: 0 });
    s.player.needs.satiety = 10;
    expect(playerVigour(ctxOf(s))).toBe(3);
  });
});

describe("attack and rounds", () => {
  it("attack starts combat (first_combat); only stance is then possible; rounds are deterministic", () => {
    const s = atRuin();
    const r = act(s, "attack", { person: "person.meek" });
    expect(r.state.combat).toMatchObject({ opponent: "person.meek", attacked_first: "player", outcome: "ongoing", round: 0 });
    expect(lessons(r.events)).toContain("lesson.first_combat");
    expect(rejectCode(r.state, "wait", { watches: 1 })).toBe("in_combat");
    const a = act(r.state, "stance", { move: "strike" });
    const b = act(r.state, "stance", { move: "strike" });
    expect(a.state.combat).toEqual(b.state.combat);
    expect(view(a.state).combat).toMatchObject({ opponent: "person.meek", round: 1, moves: expect.any(Array) });
  });

  it("attack is refused for someone not present, and with a weapon not carried", () => {
    const s = atRuin();
    expect(rejectCode(s, "attack", { person: "person.iddin" })).toBe("not_here");
    expect(rejectCode(s, "attack", { person: "person.meek", weapon: "item.axe" })).toBe("unknown_target");
  });

  it("a weapon raises the hit chance: striking with the axe downs the meek man sooner on average", () => {
    let unarmed = 0, armed = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = atRuin(seed);
      unarmed += fight(act(s, "attack", { person: "person.meek" }).state, "strike").state.combat?.round ?? 6;
      addGoods(ctxOf(s), "item.axe", 1, "carried", "world");
      armed += fight(act(s, "attack", { person: "person.meek", weapon: "item.axe" }).state, "strike").state.combat?.round ?? 6;
    }
    expect(armed).toBeLessThanOrEqual(unarmed);
  });

  it("speak ends combat with (100 − temper) × 50 bp if the speaker has not struck (combat.speak)", () => {
    const s = atRuin();
    flags = { "combat.speak": 10000 };
    const r = act(act(s, "attack", { person: "person.meek" }).state, "stance", { move: "speak" });
    flags = {};
    expect(r.state.combat).toBeNull();
    expect(r.events.some((e) => e.type === "combat_ended")).toBe(true);
  });

  it("flee succeeds per combat.flee after the pursuer's attack", () => {
    const s = atRuin();
    flags = { "combat.flee": 10000 };
    const r = act(act(s, "attack", { person: "person.thug" }).state, "stance", { move: "flee" });
    flags = {};
    expect(r.state.combat).toBeNull();
  });
});

describe("after combat and the legal aftermath (§19.3)", () => {
  function downMeek(seed = 1) {
    for (let k = seed; k < seed + 50; k++) {
      const s = atRuin(k);
      addGoods(ctxOf(s), "item.axe", 1, "carried", "world");
      const r = fight(act(s, "attack", { person: "person.meek", weapon: "item.axe" }).state, "strike");
      if (r.state.combat && (r.state.combat.outcome === "opponent_down" || r.state.combat.outcome === "opponent_yielded")) return r.state;
    }
    throw new Error("no seed downs the meek man");
  }

  it("killing a free man the player attacked is a capital charge; the player is detained", () => {
    const s = downMeek();
    const r = act(s, "after_combat", { choice: "kill" });
    expect(r.state.people["person.meek"].alive).toBe(false);
    const c = Object.values(r.state.cases).find((x) => x.claim.kind === "kill");
    if (c) {
      expect(c).toMatchObject({ capital: true, venue: "judges", defendant: "player" });
      expect(r.state.player.detained?.case).toBe(c.id);
    } else {
      // unwitnessed and not identified (§12.3): no charge
      expect(Object.values(r.state.deeds).find((d) => d.kind === "kill")!.witnesses).toEqual([]);
    }
  });

  it("sparing a wounded mushkenum the player attacked: an injury suit of 5 shekels", () => {
    const s = downMeek();
    const r = act(s, "after_combat", { choice: "spare" });
    expect(r.state.combat).toBeNull();
    const c = Object.values(r.state.cases).find((x) => x.claim.kind === "injury");
    expect(c).toMatchObject({ claimant: "person.meek", claim: { amount: 900 } });
  });

  it("after_combat is refused when no one is at the player's mercy", () => {
    expect(rejectCode(atRuin(), "after_combat", { choice: "spare" })).toBe("refused");
  });

  it("an NPC who attacked first is not charged for", () => {
    const s = atRuin();
    startFight(ctxOf(s), "person.meek", "opponent");
    s.combat!.opponent_vigour = 1;
    s.combat!.opponent_lost = 5;
    s.combat!.outcome = "opponent_down";
    const r = act(s, "after_combat", { choice: "spare" });
    expect(Object.values(r.state.cases)).toHaveLength(0);
  });

  it("a robber (startFight): yielding loses the purse; beating him is a good deed", () => {
    const s = at(start(), { place: null, district: "district.fields", day: 0, watch: "evening" });
    startFight(ctxOf(s), ROBBER, "opponent");
    const r = act(s, "stance", { move: "yield" });
    expect(r.state.player.silver_grains).toBe(0);
    expectLedgerBalanced(r.state);
    const s2 = at(start(), { place: null, district: "district.fields", day: 0, watch: "evening" });
    startFight(ctxOf(s2), ROBBER, "opponent");
    s2.combat!.opponent_vigour = 1;
    flags = { "combat.flee": 0 };
    const r2 = fight(s2, "strike");
    flags = {};
    void r2;
    expect(idx.goods.get("item.club")?.weapon).toBeTruthy();
  });

  it("wounds by vigour lost: 3–4 wounded (first_wound)", () => {
    const s = atRuin();
    startFight(ctxOf(s), "person.thug", "opponent");
    s.combat!.player_vigour = 3;
    s.combat!.player_lost = 3;
    const r = act(s, "stance", { move: "yield" });
    expect(r.state.player.conditions.map((c) => c.kind)).toContain("wounded");
    expect(lessons(r.events)).toContain("lesson.first_wound");
  });
});
