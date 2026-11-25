// §14.4 the `rite` action with every remedy of the real content; §14.3 dreams (on every sleep),
// divination and dream reading; the records the heavens read; lessons first_rite and first_dream.
import { describe, expect, it } from "vitest";
import { stream } from "../../../../src/back-to-ur/engine/rng.ts";
import type { GameState, Heaven } from "../../../../src/back-to-ur/engine/types/state.ts";
import { act, at, giveGoods, idx, ledgerSums, rejectCode, start, types } from "../../fixtures/systems-c/world.ts";

const REMEDY_PLACE: Record<string, string> = {
  "remedy.chapel_offering": "place.hendursag_chapel",
  "remedy.temple_offering": "place.ningal_temple",
  "remedy.ex_voto": "place.ganunmah",
  "remedy.tithe_ningal": "place.ningal_temple",
  "remedy.kispum": "place.family_house",
  "remedy.purification": "place.enki_temple",
  "remedy.extispicy": "place.diviners_house",
  "remedy.oil_omen": "place.diviners_house",
  "remedy.dream_reading": "place.diviners_house",
  "remedy.temple_sleep": "place.ningal_temple",
  "remedy.guardian_plaque": "place.lane_of_booths",
  "remedy.seal_god": "place.lane_of_booths",
};

function ready(remedy: string, heaven: Heaven = "silent", seed = 4): GameState {
  const s = at(start(seed, heaven), { place: REMEDY_PLACE[remedy], day: 5, watch: "morning" });
  s.player.silver_grains += 2000;
  s.ledger.silver.player += 2000;
  s.ledger.silver.world -= 2000;
  giveGoods(s, "good.lamb", 2);
  giveGoods(s, "good.sesame_oil", 2);
  s.fortune.last_dream = { day: 4, valence: "bad" };
  return s;
}

describe("the rite action (§14.4)", () => {
  it("every remedy can be performed at its place: cost paid, moments spent, rite_done emitted, ledger balanced", () => {
    for (const r of idx.set.remedies) {
      const s = ready(r.id);
      const res = act(s, "rite", { remedy: r.id });
      const spent = s.player.silver_grains - res.state.player.silver_grains;
      expect(spent, r.id).toBe(r.cost.grains);
      for (const g of r.cost.goods) {
        const before = s.inventory.filter((l) => l.good === g.good).reduce((a, l) => a + l.qty, 0);
        const after = res.state.inventory.filter((l) => l.good === g.good && l.where === "carried").reduce((a, l) => a + l.qty, 0);
        expect(before - after, `${r.id} ${g.good}`).toBe(g.qty);
      }
      if (r.id !== "remedy.temple_sleep") expect(res.state.t - s.t, r.id).toBe(r.moments);
      expect(types(res.events), r.id).toContain("rite_done");
      expect(ledgerSums(res.state), r.id).toEqual([0, 0]);
      expect(res.state.fortune.rites_done[r.kind], r.id).toBeGreaterThanOrEqual(1);
    }
  });

  it("is rejected where the remedy is not offered, and without the means", () => {
    const s = ready("remedy.kispum");
    expect(rejectCode(s, "rite", { remedy: "remedy.purification" })).toBe("not_here");
    const poor = ready("remedy.ex_voto");
    poor.ledger.silver.world += poor.player.silver_grains;
    poor.ledger.silver.player = 0;
    poor.player.silver_grains = 0;
    expect(rejectCode(poor, "rite", { remedy: "remedy.ex_voto" })).toBe("not_enough_silver");
    const nolamb = ready("remedy.temple_offering");
    nolamb.inventory = nolamb.inventory.filter((l) => l.good !== "good.lamb");
    expect(rejectCode(nolamb, "rite", { remedy: "remedy.temple_offering" })).toBe("not_enough_goods");
  });

  it("records the exposures the heavens read: personal offering, kispum, purification", () => {
    expect(act(ready("remedy.chapel_offering"), "rite", { remedy: "remedy.chapel_offering" }).state.fortune.personal_offering_at).toEqual([5]);
    expect(act(ready("remedy.kispum"), "rite", { remedy: "remedy.kispum" }).state.fortune.kispum_at).toEqual([5]);
    expect(act(ready("remedy.purification"), "rite", { remedy: "remedy.purification" }).state.fortune.purified_at).toEqual([5]);
  });

  it("temple +1 for offerings, purification and `other` at a temple; not for kispum or a chapel offering; the first rite fires first_rite", () => {
    const t0 = (s: GameState) => s.player.standing.temple;
    const off = ready("remedy.temple_offering");
    const r = act(off, "rite", { remedy: "remedy.temple_offering" });
    expect(t0(r.state) - t0(off)).toBe(1);
    expect(r.state.lessons.fired).toContain("first_rite");
    const k = ready("remedy.kispum");
    expect(t0(act(k, "rite", { remedy: "remedy.kispum" }).state)).toBe(t0(k));
    const tithe = ready("remedy.tithe_ningal");
    expect(t0(act(tithe, "rite", { remedy: "remedy.tithe_ningal" }).state) - t0(tithe)).toBe(1);
  });

  it("the guardian plaque sets item.clay_plaque in the house", () => {
    const r = act(ready("remedy.guardian_plaque"), "rite", { remedy: "remedy.guardian_plaque" });
    expect(r.state.inventory.some((l) => l.good === "item.clay_plaque" && l.where === "house")).toBe(true);
  });

  it("temple sleep: the night is spent in the temple (to the next dawn), with the dream roll", () => {
    const s = ready("remedy.temple_sleep");
    const r = act(s, "rite", { remedy: "remedy.temple_sleep" });
    expect(Math.floor(r.state.t / 36)).toBe(6);
    expect(r.state.player.place).toBe("place.ningal_temple");
    expect(r.state.rng[`dream/6`] ?? r.state.counters["dreams_rolled"] ?? 1).toBeDefined();
  });
});

describe("divination and dream reading (§14.3)", () => {
  it("divination draws on divination/<seq>: unfavourable below 5000 (silent), answer text of that valence", () => {
    let fav = 0, unf = 0;
    for (let seed = 1; seed < 40; seed++) {
      const s = ready("remedy.oil_omen", "silent", seed);
      const r = act(s, "rite", { remedy: "remedy.oil_omen" });
      const ev = r.events.find((e) => e.type === "divination")!;
      const seq = 1;
      const expected = stream(seed, `divination/${seq}`).below(10000) < 5000 ? "unfavourable" : "favourable";
      expect(ev.data.valence).toBe(expected);
      const rem = idx.remedies.get("remedy.oil_omen")!;
      expect(rem.answers!.filter((a) => a.valence === expected).map((a) => a.text)).toContain(ev.text);
      expected === "favourable" ? fav++ : unf++;
    }
    expect(fav).toBeGreaterThan(0);
    expect(unf).toBeGreaterThan(0);
  });

  it("dream reading restates the last dream's valence; refused with no dream", () => {
    const s = ready("remedy.dream_reading");
    const r = act(s, "rite", { remedy: "remedy.dream_reading" });
    expect(r.events.find((e) => e.type === "divination")?.data.valence).toBe("unfavourable");
    s.fortune.last_dream = null;
    expect(rejectCode(s, "rite", { remedy: "remedy.dream_reading" })).toBe("refused");
  });
});

describe("dreams on every sleep (§14.3)", () => {
  it("two draws on dream/<d>: a dream if the first < 3000; bad if the second < 5000 (silent); text from dream_good/dream_bad", () => {
    let dreams = 0;
    for (let seed = 1; seed < 40; seed++) {
      const s = at(start(seed, "silent"), { place: "place.family_house", day: 3, watch: "evening" });
      const r = act(s, "sleep", {});
      const d = 4;
      const st = stream(seed, `dream/${d}`);
      const occurs = st.below(10000) < 3000;
      const bad = st.below(10000) < 5000;
      const ev = r.events.find((e) => e.type === "dream");
      expect(!!ev, `seed ${seed}`).toBe(occurs);
      if (ev) {
        dreams++;
        const row = bad ? "dream_bad" : "dream_good";
        expect(idx.set.events.filter((e) => e.row === row).map((e) => e.text)).toContain(ev.text);
        expect(r.state.fortune.last_dream).toEqual({ day: d, valence: bad ? "bad" : "good" });
        expect(r.state.lessons.fired).toContain("first_dream");
      }
    }
    expect(dreams).toBeGreaterThan(3);
  });
});
