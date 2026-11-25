// What the player knows of people (client §5.4 info card, §5.9 People, §5.7 requests): read from the
// view (engine §24.6 people_met, requests, favours), nothing kept in browser storage (#55).
import { describe, expect, it } from "vitest";
import { journalOf, metByDistrict, requestsOpen, spokenWords } from "../../../src/back-to-ur/web/src/journal.ts";
import { Store } from "../../../src/back-to-ur/web/src/store.ts";
import { BUNDLE, realGame } from "./real.ts";

const store = () => { const s = new Store(); s.setContent(BUNDLE); return s; };

describe("words", () => {
  it("takes the words out of the engine's quoted line", () => {
    expect(spokenWords('Bēja: "Will you find Erra-bāni for me?"')).toBe("Will you find Erra-bāni for me?");
    expect(spokenWords("You stand witness for Abum-waqar.")).toBe("You stand witness for Abum-waqar.");
  });
});

describe("a real conversation, from the view alone", () => {
  it("has the person met, where, his words and a request through to its end", () => {
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn", standing: { ward: 25, merchants: 25, temple: 25, garrison: 25 } });
    expect(journalOf(g.view()).people["person.abum_waqar"]).toBeUndefined();
    g.act("approach", { person: "person.abum_waqar" });
    g.act("talk", { person: "person.abum_waqar", topic: "work" });
    const j = journalOf(g.view());
    const p = j.people["person.abum_waqar"];
    expect(p.met).toBe(true);
    expect(p.seen).toMatchObject({ district: "district.karum", place: "place.boat_landing", watch: "dawn", day: 0 });
    expect(p.words).toMatch(/witness/);
    expect(j.requests["hook.abum_waqar_1"]).toMatchObject({ person: "person.abum_waqar", kind: "witness", status: "asked", until: "22/IX/Si 10" });
    expect(requestsOpen(j).map((r) => r.hook)).toEqual(["hook.abum_waqar_1"]);
    g.act("answer_hook", { hook: "hook.abum_waqar_1", choice: "take" });
    expect(journalOf(g.view()).requests["hook.abum_waqar_1"].status).toBe("done");
    expect(requestsOpen(journalOf(g.view()))).toEqual([]);
  });
  it("a fresh client on another device knows the same (nothing in browser storage)", () => {
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn" });
    g.act("talk", { person: "person.beja", topic: "greet" });
    const a = store(); a.setView("g1", 1, g.view());
    const b = store(); b.setView("g1", 1, g.view());
    expect(b.journal).toEqual(a.journal);
    expect(b.journal.people["person.beja"].met).toBe(true);
  });
  it("lists those met by district of last sighting, by name", () => {
    const g = realGame(11, { place: "place.toll_station", watch: "dawn" });
    for (const id of ["person.ipiq_marduk", "person.erra_qurrad"]) g.act("talk", { person: id, topic: "greet" });
    const s = store();
    const groups = metByDistrict(journalOf(g.view()), (id) => s.nameOf(id));
    expect(groups.map(([d]) => d)).toEqual(["district.karum"]);
    expect(groups[0][1].map((p) => p.id)).toEqual(["person.erra_qurrad", "person.ipiq_marduk"]);
  });
});

describe("the day a person was seen", () => {
  it("is the absolute game day, not the day of the month the view shows", () => {
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn", start_day: 9 });
    g.act("talk", { person: "person.beja", topic: "greet" });
    expect(g.view().time.day).toBe(2);
    expect(journalOf(g.view()).people["person.beja"].seen?.day).toBe(9);
  });
});
