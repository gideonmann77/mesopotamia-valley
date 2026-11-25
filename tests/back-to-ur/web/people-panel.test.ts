// The info card and the People view (client §5.4, §5.9) and the requests in Commissions (§5.7):
// pure models from the bundle, the view and the journal.
import { describe, expect, it } from "vitest";
import { Store } from "../../../src/back-to-ur/web/src/store.ts";
import { favourRows, infoCard, peopleList, requestLine, requestRows } from "../../../src/back-to-ur/web/src/panels/people.ts";
import type { View } from "../../../src/back-to-ur/web/src/api.ts";
import { BUNDLE, realGame } from "./real.ts";

function storeWith(v?: View) {
  const s = new Store();
  s.setContent(BUNDLE);
  if (v) s.setView("g", 1, v);
  return s;
}

describe("info card (§5.4)", () => {
  it("shows an attested person's name with its meaning, title, home, badge and source", () => {
    const c = infoCard(storeWith(), "person.ilum_malik");
    expect(c.name).toBe("Ilum-mālik");
    expect(c.meaning).toBe("the god is counsellor");
    expect(c.title).toBe("fisherman of Nanna");
    expect(c.mark).toBe("attested");
    expect(c.home).toBeTruthy();
    expect(c.home).not.toMatch(/place\./);
    expect(["attested", "inferred", "invented"]).toContain(c.mark);
    expect(c.source).toBeTruthy();
  });
  it("shows the situation and ties only once the player has heard them, and never an id", () => {
    const s0 = storeWith();
    expect(infoCard(s0, "person.beja").situation).toBeNull();
    expect(infoCard(s0, "person.beja").ties).toEqual([]);
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn" });
    g.act("approach", { person: "person.beja" });
    g.act("talk", { person: "person.beja", topic: "work" });
    const v = g.view();
    v.people_met.find((m) => m.id === "person.beja")!.spoke_of.push("person.erra_bani");
    const c = infoCard(storeWith(v), "person.beja");
    expect(c.words).toMatch(/Erra-bāni/);
    expect(c.ties).toEqual([{ id: "person.erra_bani", name: "Erra-bāni" }]);
    expect(JSON.stringify(c)).not.toMatch(/"(person|place|district)\.[a-z_]+"(?!,"name")/);
  });
  it("knows a person met mid-conversation, so the card never says 'you have not spoken with them' (analysis C19)", () => {
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn" });
    g.act("approach", { person: "person.beja" });
    g.act("talk", { person: "person.beja", topic: "greet" });
    const c = infoCard(storeWith(g.view()), "person.beja");
    expect(c.met).toBe(true);
    expect(infoCard(storeWith(), "person.beja").met).toBe(false);
  });
  it("names a home that is a spot by its description, never its id", () => {
    expect(infoCard(storeWith(), "person.damiq_ea").home).toBe("The head of the bridge");
  });
  it("gives a principal his title from the content (#58)", () => {
    expect(infoCard(storeWith(), "person.ipiq_marduk").title).toBe("toll officer and tax collector");
  });
});

describe("People view (§5.9)", () => {
  it("lists those met by district with where last seen and latest words, and the dead as dead", () => {
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn" });
    g.act("approach", { person: "person.beja" });
    g.act("talk", { person: "person.beja", topic: "greet" });
    const v = g.view();
    v.people_met.push({ id: "person.abum_waqar", name: "Abum-waqar", title: "boatman", first_day: 0, last: { district: "district.karum", place: null, day: 0, watch: "dawn" }, said: null, situation: null, fate: "dead", spoke_of: [] });
    const list = peopleList(storeWith(v));
    expect(list.map((x) => x.district)).toEqual(["The Quay"]);
    const rows = list[0].people;
    expect(rows.map((r) => r.name)).toEqual(["Abum-waqar", "Bēja"]);
    expect(rows[1].where).toMatch(/Landing Steps/i);
    expect(rows[1].where).toMatch(/day 1|1\/VIII|dawn/i);
    expect(rows[0].fate).toMatch(/dead/i);
    expect(JSON.stringify(rows.map(({ id: _id, ...r }) => r))).not.toMatch(/"(person|place|district|spot)\./);
  });
});

describe("a request's goal line (§5.7)", () => {
  const name = (id: string) => ({ "person.beja": "Bēja", "person.erra_bani": "Erra-bāni" })[id] ?? id;
  it("says what to do next for each kind it knows, and something plain for others", () => {
    const base = { hook: "h", person: "person.beja", words: "", status: "taken" as const, reason: null, day: 0, target: "person.erra_bani" };
    expect(requestLine({ ...base, kind: "find" }, name)).toBe("Now: find Erra-bāni and speak with them, then go back to Bēja.");
    expect(requestLine({ ...base, kind: "errand" }, name)).toBe("Now: carry Bēja's word to Erra-bāni.");
    expect(requestLine({ ...base, kind: "quarrel" }, name)).toMatch(/^Now: speak for Bēja/);
    expect(requestLine({ ...base, kind: "rite" }, name)).toMatch(/^Now: be at the rite/);
    expect(requestLine({ ...base, kind: "escort", target: null }, name)).toBe("Now: what you promised Bēja.");
    expect(requestLine({ ...base, kind: "find", status: "asked" }, name)).toBe("Asked of you; not yet answered. Speak with Bēja to answer.");
    expect(requestLine({ ...base, kind: "find", status: "done" }, name)).toBe("Done.");
    expect(requestLine({ ...base, kind: "find", status: "failed", reason: "failed" }, name)).toBe("It came to nothing.");
    expect(requestLine({ ...base, kind: "find", status: "lapsed", reason: "dropped" }, name)).toBe("You let it go.");
  });
});

describe("Commissions: asked of you, owed to you (§5.7)", () => {
  const taken = () => {
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn" });
    g.act("talk", { person: "person.beja", topic: "work" });
    g.act("answer_hook", { hook: "hook.beja_1", choice: "take" });
    return g;
  };
  it("a taken request: state, his words, the deadline as a date, what is offered, a drop button", () => {
    const rows = requestRows(storeWith(taken().view()));
    const r = rows.find((x) => x.hook === "hook.beja_1")!;
    expect(r.state).toBe("your word given");
    expect(r.words).toMatch(/Erra-bāni/);
    expect(r.deadline).toMatch(/^By \d+\/[IVX]+\/Si 1\d$/);
    expect(r.reward).toMatch(/grains|thanks|will/);
    expect(r.canDrop).toBe(true);
    expect(r.confirm).toBe("Let it go? Bēja will know you did not do it.");
  });
  it("states for the closed: came to nothing, let go", () => {
    const g = taken();
    g.act("answer_hook", { hook: "hook.beja_1", choice: "drop" });
    const r = requestRows(storeWith(g.view())).find((x) => x.hook === "hook.beja_1")!;
    expect(r.state).toBe("let go");
    expect(r.canDrop).toBe(false);
  });
  it("owed to you: who, what and how", () => {
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn" });
    g.state.town = { hooks: {}, known: {}, told: {}, favours: [{ id: "favour:x", person: "person.beja", kind: "price", hook: "hook.beja_1", day: 0 }] };
    const f = favourRows(storeWith(g.view()));
    expect(f).toEqual([{ id: "favour:x", person: "person.beja", name: "Bēja", label: expect.stringMatching(/better price/), how: "Used by itself at your next purchase in the Quay." }]);
  });
});
