// The flight's carry list in plain words (client §5.13, validation step 29): goods with their measure.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildIndex, newGame, setup, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);

describe("what you could take, in words", () => {
  it("names each good with its measure, never a bare count before a name", () => {
    const v = viewOf(idx, setup.apply(idx, newGame(idx, 11).state, { start_day: 70, end_day: 70 }));
    const labels = (v.flight!.candidates as { label?: string }[]).map((c) => c.label ?? "");
    expect(labels.filter((l) => /^\d+ [A-Z]/.test(l))).toEqual([]);
    expect(labels).toContain("Barley, 60 sila");
    expect(labels).toContain("Sandals");
  });
});

import { apply } from "../../../src/back-to-ur/engine/index.ts";

describe("spoilage in words", () => {
  it("says what spoiled as a sentence, not \"5 of your Flat bread has spoiled\"", () => {
    let st = setup.apply(idx, newGame(idx, 11).state, { place: "place.family_house", watch: "evening", grant: { goods: [{ good: "item.beer_bowl", qty: 3 }] } });
    const r = apply(idx, st, { type: "sleep", params: {} } as never);
    st = r.state;
    const sp = r.events.find((e) => e.type === "spoiled")!;
    expect(sp.text).toMatch(/^Some of your [a-z]/);
  });
});

describe("the epilogue's record", () => {
  it("is plain past-tense sentences: lines and clauses with nothing to count are left out, plurals agree", () => {
    const v = viewOf(idx, apply(idx, setup.apply(idx, newGame(idx, 11).state, { start_day: 70, end_day: 70 }), { type: "flight_depart", params: {} } as never).state);
    const lines = v.epilogue!.lines;
    for (const l of lines) {
      expect(l, l).toMatch(/^You [a-z]+|^Every tablet/);
      expect(l, l).toMatch(/\.$/);
      expect(l, l).not.toMatch(/\b0 |\b1 times\b|\b1 time\b|\b1 people\b|by you|\bno rites\b/);
    }
    expect(lines.join(" ")).not.toMatch(/You borrowed|You lent|You fought|You took|You brought|You performed/);
    expect(lines[0]).toMatch(/^You were in the city \d+ days\.$/);
  });

  it("reads as sentences for trade, commissions and rites (seed 1740's record: no \"in all and sold\", no \"; 3 as not owed\", no rite called \"other\")", () => {
    const st = setup.apply(idx, newGame(idx, 11).state, { start_day: 70, end_day: 70 });
    st.record.bought_lots = 83; st.record.bought_grains = 4407; st.record.sold_lots = 5; st.record.sold_grains = 2089;
    // the record reads only a job's status, the player's report and the court's result
    const tmpl = [...idx.jobs.keys()][0];
    const job = (id: string, report: string) => ({ id, job: tmpl, giver: idx.jobs.get(tmpl)!.giver, status: "returned", report, court_result: null });
    st.jobs = { a: job("a", "void"), b: job("b", "void"), c: job("c", "recovered") } as unknown as typeof st.jobs;
    st.fortune.rites_done = { kispum: 7, other: 1, purification: 15 } as typeof st.fortune.rites_done;
    const lines = epilogueLines({ idx, state: st, events: [] }, "flight");
    const all = lines.join("\n");
    expect(all).toMatch(/^You bought goods 83 times for [^;,]+; you sold goods 5 times for [^;,]+\.$/m);
    expect(all).toMatch(/^You took 3 commissions; you reported 1 recovered and 2 as not owed\.$/m);
    expect(all).toMatch(/^You performed rites: kispum 7 times, purification 15 times and other rites once\.$/m);
  });

  it("names the first report with its verb when nothing was reported recovered", () => {
    const st = setup.apply(idx, newGame(idx, 11).state, { start_day: 70, end_day: 70 });
    const tmpl = [...idx.jobs.keys()][0];
    st.jobs = { a: { id: "a", job: tmpl, giver: idx.jobs.get(tmpl)!.giver, status: "returned", report: "void", court_result: null } } as unknown as typeof st.jobs;
    const lines = epilogueLines({ idx, state: st, events: [] }, "flight");
    expect(lines).toContain("You took 1 commission; you reported 1 as not owed.");
  });

  it("counts only the signs learned in the city, and silver in shekels", () => {
    const v = viewOf(idx, apply(idx, setup.apply(idx, newGame(idx, 11).state, { start_day: 70, end_day: 70 }), { type: "flight_depart", params: {} } as never).state);
    const lines = v.epilogue!.lines.join("\n");
    expect(lines).toMatch(/learned no signs|learned 0 signs/);
    expect(lines).not.toMatch(/grains of silver|grains in fines/);
  });
});

import { epilogueLines } from "../../../src/back-to-ur/engine/systems/ending.ts";
import { goodWords } from "../../../src/back-to-ur/engine/systems/common.ts";

describe("trade in words", () => {
  it("names the measure and the silver, not \"You sell 1 Tin for 684 grains\"", () => {
    const tin = idx.goods.get("good.tin")!, bread = idx.goods.get("item.bread")!;
    expect(goodWords(tin, 1)).toBe("1 mina of tin");
    expect(goodWords(tin, 3)).toBe("3 minas of tin");
    expect(goodWords(bread, 1)).toBe("flat bread");
    expect(goodWords(bread, 2)).toBe("2 flat breads");
    expect(goodWords(idx.goods.get("item.stew")!, 3)).toBe("3 bowls of mutton stew");
    expect(goodWords(idx.goods.get("item.grilled_fish")!, 2)).toBe("2 grilled fish");
    const st = setup.apply(idx, newGame(idx, 11).state, { place: "place.quay_market", watch: "dawn" });
    const r = apply(idx, st, { type: "buy", params: { good: "item.bread", qty: 2, haggle: 0, weights: "theirs" } } as never);
    const line = r.events.find((e) => e.type === "bought")!.text;
    expect(line).toMatch(/^You buy 2 flat breads for \d+ grains? of silver\.$/);
  });
});
