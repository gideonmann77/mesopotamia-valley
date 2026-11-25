// View fields the client needs (engine §17.2; issues #18 and #25), on the real content.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, setup, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { openCase } from "../../../src/back-to-ur/engine/systems/law.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);

describe("cases: counterparty, claim, evidence and fine (#25.2)", () => {
  it("a summons shows who brings it, what is claimed, and no evidence yet", () => {
    const state = structuredClone(newGame(idx, 11).state);
    const c = openCase({ idx, state, events: [] }, { claimant: "person.beltani", defendant: "player", kind: "debt", grains: 180, tablet: null, statement_true: false, venue: "elders" } as never);
    const row = viewOf(idx, state).cases.find((x) => x.id === c.id)!;
    expect(row.counterparty).toBe("person.beltani");
    expect(row.claim).toEqual({ kind: "debt", amount_grains: 180, tablet: null });
    expect(row.evidence).toEqual([]);
    expect(row.fine_due_grains).toBe(0);
  });
});

describe("goods sold only in some months or watches (§3.2 terms.goods months/watches, #7)", () => {
  it("the grove sells no dates in month VIII; the quay sells bread at dawn only", () => {
    let s = structuredClone(newGame(idx, 11).state);
    const go = (type: string, params: Record<string, unknown>) => { s = apply(idx, s, { type, params } as never).state; };
    // at the quay at dawn: bread is on offer
    go("enter", { place: "place.quay_market" });
    expect(viewOf(idx, s).here.market.some((m) => m.good === "item.bread")).toBe(true);
    // later in the day it is not, and buying it is refused
    go("wait", { watches: 2 });
    if (s.player.place !== "place.quay_market") go("enter", { place: "place.quay_market" });
    expect(viewOf(idx, s).here.market.some((m) => m.good === "item.bread")).toBe(false);
    expect(() => apply(idx, s, { type: "buy", params: { good: "item.bread", qty: 1, haggle: 0, weights: "theirs" } } as never)).toThrow(/not sold here/);
    expect(viewOf(idx, s).here.market.some((m) => m.good === "good.salt")).toBe(true);
    const grove = idx.places.get("place.temple_date_grove")!;
    expect(grove.terms!.goods!.find((g) => g.good === "good.dates")!.months).toEqual([6, 7]);
  });
});

describe("schedule overrides bound to dates (§3.3 from/until, #10.1)", () => {
  it("Abisum is away in VIII–IX of Si 10 only; Ibbi-Ilabrat sues from IV of Si 11 only; Šumi-kum lodges with Abisum before 10/X/Si 10", async () => {
    const { scheduledPlace } = await import("../../../src/back-to-ur/engine/schedule.ts");
    const { dayOfDate } = await import("../../../src/back-to-ur/engine/calendar.ts");
    const d = (year: number, month: number, day: number) => dayOfDate({ year, month, day });
    expect(scheduledPlace(idx, "person.abisum", d(10, 8, 1), "morning")).toBeNull();
    expect(scheduledPlace(idx, "person.abisum", d(10, 9, 4), "evening")).toBeNull();
    expect(scheduledPlace(idx, "person.abisum", d(10, 10, 1), "morning")).toBe("place.house_of_abisum");
    expect(scheduledPlace(idx, "person.abisum", d(11, 8, 1), "morning")).toBe("place.house_of_abisum");
    expect(scheduledPlace(idx, "person.ibbi_ilabrat", d(11, 4, 2), "morning")).toBe("place.ningublaga_temple");
    expect(scheduledPlace(idx, "person.ibbi_ilabrat", d(10, 8, 2), "morning")).toBe("place.masons_yard");
    expect(scheduledPlace(idx, "person.shumi_kum", d(10, 8, 1), "dawn")).toBe("place.house_of_abisum");
    expect(scheduledPlace(idx, "person.shumi_kum", d(10, 11, 1), "dawn")).toBe("place.house_of_ili_ippalsam");
  });
});

describe("ids and labels the panels need (#25.3, #25.8)", () => {
  it("a hired carrier shows its hire id; a job shows its deadline as a written date", () => {
    let s = structuredClone(newGame(idx, 11).state);
    s.player.hires.push({ id: "hire_9", kind: "porter", service: null, days_left: 1, capacity_milli: 6000 } as never);
    s.jobs.job_9 = { ...(Object.values(s.jobs)[0] ?? {}), id: "job_9", job: "job.stolen_sheep", status: "accepted", deadline_day: 5, dossier: [], visited: [] } as never;
    const v = viewOf(idx, s);
    expect(v.player.carry.carriers.find((c) => c.kind === "porter")!.hire).toBe("hire_9");
    expect(v.jobs.find((j) => j.id === "job_9")!.deadline_label).toBe("8/IX/Si 10");
  });
  it("a debt with a pledge shows what is pledged", () => {
    const s = structuredClone(newGame(idx, 11).state);
    s.tablets.tab_1 && (s.debts.debt_9 = { id: "debt_9", tablet: "tab_1", creditor: "person.ili_ippalsam", debtor: "player", kind: "silver", principal: 180, loan_type: "hubullum", due: { month: 9, year: 10 }, owed: 180, paid: 0, status: "open", penalty_applied: false, extended_times: 0, pledge: { kind: "object", ref: "lot_1" } } as never);
    const row = viewOf(idx, s).credit.find((c) => c.tablet === "tab_1")!;
    expect(row.pledge).toEqual({ kind: "object", ref: "lot_1" });
  });
});

describe("ack_lesson is allowed in every situation (§17.4, #5)", () => {
  for (const situation of ["detained", "grievous", "combat"] as const) {
    it(`while ${situation}`, () => {
      let s = structuredClone(newGame(idx, 11).state);
      s = apply(idx, s, { type: "talk", params: { person: "person.ipiq_marduk", topic: "show_pass" } } as never).state;
      expect(s.lessons.pending.length).toBeGreaterThan(0);
      if (situation === "detained") s.player.detained = { venue: "judges", until_day: 5, case: "case_x" } as never;
      if (situation === "grievous") s.player.conditions.push({ kind: "grievous", until_day: 9 } as never);
      if (situation === "combat") s.combat = { id: "c", opponent: "person.ipiq_marduk", outcome: "ongoing", round: 1, player_vigour: 5, opponent_vigour: 5 } as never;
      const r = apply(idx, s, { type: "ack_lesson", params: { lesson: s.lessons.pending[0].id } } as never);
      expect(r.state.lessons.pending.length).toBe(s.lessons.pending.length - 1);
    });
  }
});

describe("a refusal that is the occasion of an unfired lesson is a refused attempt (§4, §16, #13.1)", () => {
  it("entering a house not open to the player fires first_search_attempt once; then it is an ordinary rejection", () => {
    let s = structuredClone(newGame(idx, 11).state);
    s = apply(idx, s, { type: "leave", params: {} } as never).state;
    const house = idx.places.get("place.house_of_sin_mustal")!; // sealed: never open to the player
    const r = apply(idx, s, { type: "enter", params: { place: house.id } } as never);
    expect(r.events.map((e) => e.type)).toEqual(expect.arrayContaining(idx.set.lessons.some((l) => l.trigger === "first_search_attempt") ? ["lesson"] : []));
    expect(r.state.lessons.fired).toContain("first_search_attempt");
    expect(r.state.t).toBe(s.t);
    expect(r.state.player.place).toBe(s.player.place);
    expect(() => apply(idx, r.state, { type: "enter", params: { place: house.id } } as never)).toThrow();
  });
});

describe("an errand says what it asks (issue: the toll amount was not in the view)", () => {
  it("the toll errand's goal is in the view: give Ipiq-Marduk 36 grains of silver", () => {
    let s = structuredClone(newGame(idx, 11).state);
    const go = (type: string, params: Record<string, unknown>) => { s = apply(idx, s, { type, params } as never).state; };
    go("approach", { person: "person.ipiq_marduk" });
    go("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    const j = viewOf(idx, s).jobs.find((x) => x.title === "Pay the toll")!;
    expect(j.goal).toEqual({ action: "give", params: { person: "person.ipiq_marduk", silver_grains: 36 } });
  });
  it("a commission that is not an errand has no goal", () => {
    const s = structuredClone(newGame(idx, 11).state);
    s.jobs.job_9 = { ...(Object.values(s.jobs)[0] ?? {}), id: "job_9", job: "job.stolen_sheep", status: "accepted", deadline_day: 5, dossier: [], visited: [] } as never;
    expect(viewOf(idx, s).jobs.find((x) => x.id === "job_9")!.goal).toBeNull();
  });
});

describe("a closed commission says so in words (no bare outcome codes)", () => {
  it("paying the toll closes the errand with its title, not 'recovered'", () => {
    let s = structuredClone(newGame(idx, 11).state);
    const go = (type: string, params: Record<string, unknown>) => { const r = apply(idx, s, { type, params } as never); s = r.state; return r.events; };
    go("approach", { person: "person.ipiq_marduk" });
    go("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    const ev = go("give", { person: "person.ipiq_marduk", silver_grains: 36 }).find((e) => e.type === "job_closed")!;
    expect(ev.text).toBe("Done: Pay the toll.");
  });
});

describe("swear is offered only where the oath can be sworn (§17.4 swear, actions_available)", () => {
  const oath = { cases: [{ against: "person.sin_remeni", claim: { kind: "silver", grains: 540 }, stage: "oath_ordered", swearer: "player", statement_true: true }] };
  it("is not available on the quay, where swearing is refused", () => {
    const s = setup.apply(idx, newGame(idx, 11).state, oath);
    expect(() => apply(idx, s, { type: "swear", params: { case: Object.keys(s.cases)[0] } } as never)).toThrow(/Dublamah/);
    expect(viewOf(idx, s).actions_available).not.toContain("swear");
    expect(viewOf(idx, s).cases[0].options).toContain("swear");
  });
  it("is available at the Dublamah in a morning when it sits, and is then accepted", () => {
    for (let day = 0; day < 30; day++) {
      const s = setup.apply(idx, newGame(idx, 11).state, { ...oath, place: "place.dublamah", watch: "morning", start_day: day });
      if (!viewOf(idx, s).actions_available.includes("swear")) continue;
      expect(apply(idx, s, { type: "swear", params: { case: Object.keys(s.cases)[0] } } as never).events.some((e) => e.type === "oath_sworn")).toBe(true);
      return;
    }
    throw new Error("swear was never available at the Dublamah in a morning");
  });
});

describe("here.person.says: the last words the person spoke to the player (§17.2, #34)", () => {
  it("holds his greeting, said on approach (§17.4.1), without his name", () => {
    let s = structuredClone(newGame(idx, 11).state);
    const go = (type: string, params: Record<string, unknown>) => { s = apply(idx, s, { type, params } as never).state; };
    go("approach", { person: "person.ipiq_marduk" });
    expect(viewOf(idx, s).here.person!.says).toMatch(/^Peace be upon you\./);
    go("talk", { person: "person.ipiq_marduk", topic: "greet" });
    expect(viewOf(idx, s).here.person!.says).toMatch(/^Peace be upon you\./);
    // narration naming him is not speech: the greeting stays
    go("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    expect(viewOf(idx, s).here.person!.says).not.toMatch(/You show/);
  });
  it("another person's words are not his", () => {
    let s = structuredClone(newGame(idx, 11).state);
    const go = (type: string, params: Record<string, unknown>) => { s = apply(idx, s, { type, params } as never).state; };
    go("talk", { person: "person.ipiq_marduk", topic: "greet" });
    go("enter", { place: "place.quay_market" });
    go("approach", { person: "person.beltani" });
    // her own greeting (said on approach), never the inspector's demand for the tablet
    const says = viewOf(idx, s).here.person!.says;
    expect(says).not.toBe("");
    expect(says).not.toMatch(/tablet of the king/);
  });
});
