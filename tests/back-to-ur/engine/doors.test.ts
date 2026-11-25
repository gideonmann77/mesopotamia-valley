// Closed doors answer without an action (docs/engine/README.md §17.2 `district.doors`): a closed place
// says so and when it opens and who keeps it; a private house is refused by a servant with what the
// player can do; the sealed house shows the palace seal; the player's own house is never shut.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";
import { absoluteTime } from "../../../src/back-to-ur/engine/calendar.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);

describe("district.doors (§17.2)", () => {
  it("at dawn on the quay the Reed Boat is shut until the afternoon, with its keeper; the sealed house shows the palace seal", () => {
    const { state } = newGame(idx, 5);
    const v = viewOf(idx, state);
    const boat = v.district.doors.find((d) => d.place === "place.tavern_reed_boat")!;
    expect(boat.label).toBe("The Reed Boat — shut until the afternoon");
    expect(boat.line).toMatch(/Bēltāni/);
    expect(boat.opens).toBe("afternoon");
    const sealed = v.district.doors.find((d) => d.place === "place.house_of_sin_mustal")!;
    expect(sealed.kind).toBe("sealed");
    expect(sealed.line).toMatch(/palace seal/);
    expect(sealed.line).toMatch(/neighbour/i);
    expect(v.district.doors.every((d) => !v.district.places_open.includes(d.place))).toBe(true);
  });
  it("a private house is answered by a servant who says what can be done; never the player's own house", () => {
    const { state } = newGame(idx, 5);
    const v = viewOf(idx, state);
    const house = v.district.doors.find((d) => d.kind === "private")!;
    expect(house.line).toMatch(/leave word/i);
    state.player.district = "district.old_quarter";
    const v2 = viewOf(idx, state);
    expect(v2.district.doors.some((d) => d.place === "place.family_house")).toBe(false);
  });
});

describe("here.empty (§17.2)", () => {
  it("inside a place where nobody is this watch, says who keeps it and when to come back", async () => {

    const { state } = newGame(idx, 5);
    // the Reed Boat: Bēltāni keeps it from afternoon to night (the quay booths are never empty now that
    // the townspeople work there, §24)
    state.player.place = "place.tavern_reed_boat";
    state.t = absoluteTime(0, "morning", 0);
    const v = viewOf(idx, state);
    expect(v.here.empty).toMatch(/^Nobody is here at this hour\. Bēltāni is here from afternoon to night; come back then\.$/);
    state.t = absoluteTime(0, "afternoon", 0);
    expect(viewOf(idx, state).here.empty).toBe(null);
  });
});

describe("leaving word at a private house (§5.4, §17.2, §17.4 leave_word)", () => {
  it("the servant says where the master is and when the house receives; word left, the master expects him and receives him at home", async () => {

    const { apply } = await import("../../../src/back-to-ur/engine/index.ts");
    let state = newGame(idx, 5).state;
    state.player.place = null;
    // day 8 of the month (on days 1 and 15 he drinks at the Reed Boat in the evening)
    state.t = absoluteTime(1, "dawn", 0);
    const house = "place.house_of_sin_remeni_rival";
    const door = viewOf(idx, state).district.doors.find((d) => d.place === house)!;
    expect(door.kind).toBe("private");
    expect(door.line).toMatch(/Sîn-rēmēni/);
    expect(door.line).toMatch(/At this hour he is at The Landing Steps/);
    expect(door.line).toMatch(/receives from morning to afternoon/);
    let r = apply(idx, state, { type: "leave_word", params: { place: house } } as never);
    state = r.state;
    expect(r.events.map((e) => e.text).join(" ")).toMatch(/expect/);
    const after = viewOf(idx, state).district.doors.find((d) => d.place === house)!;
    expect(after.kind).toBe("expects");
    expect(after.label).toMatch(/he expects you in the evening/);
    // a second word is refused
    expect(() => apply(idx, state, { type: "leave_word", params: { place: house } } as never)).toThrow();
    // in the evening he is at home and the house receives the player
    state.t = absoluteTime(1, "evening", 0);
    const v = viewOf(idx, state);
    expect(v.district.places_open).toContain(house);
    expect(v.district.people.find((p) => p.id === "person.sin_remeni")).toMatchObject({ place: house, at_door: false });
    state = apply(idx, state, { type: "enter", params: { place: house } } as never).state;
    r = apply(idx, state, { type: "talk", params: { person: "person.sin_remeni", topic: "greet" } } as never);
    expect(r.events.map((e) => e.text).join(" ")).toMatch(/left word/);
    // spoken with, the word is used up: after he goes the house no longer receives out of hours
    expect(r.state.player.word_left ?? []).toEqual([]);
  });
  it("is refused where there is no private house shut now", () => {
    const { state } = newGame(idx, 5);
    state.player.place = null;
    expect(() => apply(idx, state, { type: "leave_word", params: { place: "place.quay_market" } } as never)).toThrow();
  });
});

describe("a master inside his own shut house (§17.2 private doors)", () => {
  it("the servant says he is inside and when the house receives, not that he is to be found there", () => {
    const state = newGame(idx, 5).state;
    state.player.place = null;
    state.player.district = "district.old_quarter";
    state.t = absoluteTime(1, "dawn", 0);
    const d = viewOf(idx, state).district.doors.find((x) => x.place === "place.school_house")!;
    expect(d.line).toMatch(/Awīl-ilim is inside, but the house does not receive at this hour/);
    expect(d.line).not.toMatch(/find him there/);
    expect(d.line).toMatch(/The house receives in the morning and at midday\./);
  });
});

describe("here.empty names only the watches someone is really found there (§17.2)", () => {
  it("at night in the cook-shop it does not say its keeper is there at night", () => {
    const state = newGame(idx, 5).state;
    state.player.district = "district.old_quarter";
    state.player.place = "place.cook_shop";
    state.t = absoluteTime(0, "night", 0);
    const e = viewOf(idx, state).here.empty ?? "";
    expect(e).toMatch(/Ummī-ṭābat/);
    expect(e).not.toMatch(/night/);
  });
});

describe("an empty house says it stands empty (§17.2 here.empty)", () => {
  it("the Shut House, with nobody of its own, does not say nothing can be done", () => {
    const state = newGame(idx, 5).state;
    state.player.district = "district.fields";
    state.player.place = "place.shut_villa";
    state.t = absoluteTime(0, "afternoon", 0);
    expect(viewOf(idx, state).here.empty).toBe("Nobody lives here now; the house stands empty.");
  });
});
