// §15 the ending: the end day (hidden), the flight phase at the dawn `ending` slot, the flight actions
// with carry limits, what becomes of debts and tablets, the neutral epilogue, the death epilogue (§15.5),
// the coda and the spoiler codex entries unlocked at the ending; the epilogue never reveals hidden truths.
import { describe, expect, it } from "vitest";
import { DOMAIN_IDS } from "../../../../src/back-to-ur/engine/types/content.ts";
import type { GameState, Heaven } from "../../../../src/back-to-ur/engine/types/state.ts";
import { drawHidden } from "../../../../src/back-to-ur/engine/newgame.ts";
import { playerDies } from "../../../../src/back-to-ur/engine/systems/needs.ts";
import { act, at, ctxOf, giveGoods, idx, ledgerSums, rejectCode, start, types, view } from "../../fixtures/systems-c/world.ts";

/** The night before the end day, at home; one wait crosses into the flight. */
function toFlight(seed = 2, heaven: Heaven = "silent", setup: (s: GameState) => void = () => {}): GameState {
  const s = at(start(seed, heaven), { place: "place.family_house", day: 70, watch: "night" });
  s.hidden.end_day = 71;
  setup(s);
  const r = act(s, "wait", { watches: 1 });
  return r.state;
}

describe("the end day and the flight phase (§15.1, §15.3)", () => {
  it("end_day = 68 + below(8) on stream ending, in months I–II of Si 12", () => {
    for (let seed = 0; seed < 40; seed++) {
      const d = start(seed).hidden.end_day;
      expect(d).toBeGreaterThanOrEqual(68);
      expect(d).toBeLessThan(76);
    }
  });

  it("at dawn of end_day the phase becomes flight; city_empties; flight_begins fires; other actions are wrong_phase", () => {
    const s = at(start(2, "silent"), { place: "place.family_house", day: 70, watch: "night" });
    s.hidden.end_day = 71;
    const r = act(s, "wait", { watches: 1 });
    expect(r.state.phase).toBe("flight");
    expect(types(r.events)).toContain("city_empties");
    expect(r.state.lessons.fired).toContain("flight_begins");
    expect(rejectCode(r.state, "wait", { watches: 1 })).toBe("wrong_phase");
    expect(view(r.state).flight).not.toBeNull();
  });

  it("not before: the day before the end day stays play", () => {
    const s = at(start(2, "silent"), { place: "place.family_house", day: 69, watch: "night" });
    s.hidden.end_day = 71;
    expect(act(s, "wait", { watches: 1 }).state.phase).toBe("play");
  });
});

describe("carrying (§15.3)", () => {
  it("capacity: the player 5; the donkey 15 if fed and not lame; each person who comes adds 5", () => {
    expect(view(toFlight()).flight!.capacity_milli).toBe(5000);
    expect(view(toFlight(2, "silent", (s) => (s.player.donkey = { owned: true, unfed_days: 0, lame_days: 0 }))).flight!.capacity_milli).toBe(20000);
    expect(view(toFlight(2, "silent", (s) => (s.player.donkey = { owned: true, unfed_days: 0, lame_days: 2 }))).flight!.capacity_milli).toBe(5000);
  });

  it("take silver, lots and tablets within capacity; overloaded beyond; leave puts back", () => {
    let s = toFlight(2, "silent", (x) => giveGoods(x, "good.dates", 3000, "house"));
    const dates = s.inventory.find((l) => l.good === "good.dates")!;
    const v0 = view(s).flight!;
    expect(v0.candidates.length).toBeGreaterThan(0);
    s = act(s, "flight_take", { item: { silver: true, qty: 1 } }).state;
    const tablet = Object.values(s.tablets).find((t) => t.holder === "player")!;
    s = act(s, "flight_take", { item: { tablet: tablet.id } }).state;
    expect(view(s).flight!.taken).toHaveLength(2);
    expect(view(s).flight!.load_milli).toBeGreaterThan(0);
    // dates are 1 bulk per lot unit or more: taking a large quantity overflows the 5 of the player alone
    s.lessons.fired.push("first_overloaded"); // once the lesson has fired the refusal is an ordinary rejection (§16)
    expect(rejectCode(s, "flight_take", { item: { lot: dates.lot } })).toBe("overloaded");
    s = act(s, "flight_leave", { item: { tablet: tablet.id } }).state;
    expect(view(s).flight!.taken).toHaveLength(1);
  });

  it("hide puts silver, goods or tablets in the vault; a hidden tablet's word is `hidden`", () => {
    let s = toFlight();
    const tablet = Object.values(s.tablets).find((t) => t.holder === "player")!;
    s = act(s, "flight_hide", { item: { tablet: tablet.id } }).state;
    expect(view(s).flight!.hidden).toHaveLength(1);
    expect(view(s).tablets.find((t) => t.id === tablet.id)?.state_word).toBe("hidden");
  });

  it("ask: a person who goes with the player if asked comes (+5 capacity); one with kin goes to his kin", () => {
    const goer = idx.set.people.find((p) => p.flight === "go_with_player_if_asked")!;
    const kin = idx.set.people.find((p) => p.flight === "kin")!;
    // §15.3 people held in pledge by the player (met principals are not offered, #51)
    let s = toFlight(2, "silent", (x) => {
      x.player.met.push(goer.id, kin.id);
      x.pledges["pledge.t1"] = { id: "pledge.t1", debt: "debt.t1", kind: "person", ref: goer.id, holder: "player" };
      x.pledges["pledge.t2"] = { id: "pledge.t2", debt: "debt.t2", kind: "person", ref: kin.id, holder: "player" };
    });
    const r = act(s, "flight_ask", { person: goer.id });
    expect(view(r.state).flight!.capacity_milli).toBe(10000);
    s = r.state;
    const k = act(s, "flight_ask", { person: kin.id });
    expect(view(k.state).flight!.capacity_milli).toBe(10000);
    expect(types(k.events)).toContain("said");
  });
});

describe("who the flight may ask (§15.3, §24.7, #51)", () => {
  it("a principal only met is not offered", () => {
    const met = idx.set.people.find((p) => p.flight === "go_with_player_if_asked" && !idx.set.scenario.household.includes(p.id))!;
    const s = toFlight(2, "silent", (x) => x.player.met.push(met.id));
    expect(view(s).flight!.candidates.some((c) => (c.item as { person?: string }).person === met.id)).toBe(false);
  });
});

describe("departure, debts, tablets and the epilogue (§15.4)", () => {
  it("depart: every tablet uncollectable; phase ended; epilogue lines and the coda; spoiler codex unlocked", () => {
    let s = toFlight();
    s = act(s, "flight_take", { item: { silver: true, qty: 1 } }).state;
    const r = act(s, "flight_depart", {});
    expect(r.state.phase).toBe("ended");
    expect(types(r.events)).toEqual(expect.arrayContaining(["departed", "game_over"]));
    for (const t of Object.values(r.state.tablets)) expect(t.uncollectable || t.status === "settled" || t.status === "voided").toBe(true);
    const v = view(r.state);
    expect(v.epilogue?.cause).toBe("flight");
    expect(v.epilogue!.lines.length).toBeGreaterThan(3);
    expect(v.epilogue!.coda?.id).toBe("codex.coda");
    for (const e of idx.set.codex.filter((c) => c.spoiler)) expect(r.state.codex.unlocked, e.id).toContain(e.id);
    expect(ledgerSums(r.state)).toEqual([0, 0]);
  });

  it("the epilogue is the same in every heaven and legal climate for the same play, and names neither", () => {
    const lines = (h: Heaven, climateSeed?: number) => {
      let s = toFlight(3, h, (x) => {
        if (climateSeed !== undefined) x.hidden.climate = drawHidden(climateSeed).climate;
        x.fortune.rites_done = { offering: 2, kispum: 1 };
      });
      s = act(s, "flight_depart", {}).state;
      return s.epilogue!.lines;
    };
    const silent = lines("silent");
    for (const h of DOMAIN_IDS) expect(lines(h)).toEqual(silent);
    for (let c = 0; c < 8; c++) expect(lines("silent", c)).toEqual(silent);
    const all = silent.join("\n").toLowerCase();
    for (const word of [...DOMAIN_IDS, "silent", "heaven", "climate", "honoured", "ignored", "forged", "sound"]) expect(all).not.toContain(word.replace(/_/g, " "));
    expect(all).toContain("rites");
  });

  it("death: phase ended with an opening line for the cause, the record, the coda; no flight lines", () => {
    const s = at(start(2, "silent"), { place: "place.family_house", day: 20, watch: "morning" });
    const ctx = ctxOf(s);
    playerDies(ctx, "death_wound", "You die.");
    const r = act(at(start(2, "silent"), { place: null, district: "district.karum", day: 20, watch: "night" }), "wait", { watches: 1 });
    void r;
    // through an action: a grievous wound left untreated (§7.5) until it kills
    let dead: GameState | null = null;
    for (let seed = 0; seed < 60 && !dead; seed++) {
      const g = at(start(seed, "silent"), { place: "place.family_house", day: 5, watch: "night" });
      g.player.conditions = [{ kind: "grievous", days_left: 6, since: 1 }];
      const res = act(g, "wait", { watches: 1 });
      if (res.state.phase === "ended") dead = res.state;
    }
    expect(dead).not.toBeNull();
    const v = view(dead!);
    expect(v.epilogue?.cause).toBe("death_wound");
    expect(v.epilogue!.lines[0]).toMatch(/wound|died|death/i);
    expect(v.epilogue!.lines.join(" ")).not.toMatch(/carried north|hid in the vault|left the city/i);
    expect(v.epilogue!.coda?.id).toBe("codex.coda");
    for (const e of idx.set.codex.filter((c) => c.spoiler)) expect(dead!.codex.unlocked).toContain(e.id);
  });
});
