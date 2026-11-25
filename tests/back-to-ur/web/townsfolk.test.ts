// Everyone is someone (client §2.8, §5.3): every person the view sends is named from the bundle
// (principals and townspeople), the prompt says who he is once met and only his role before, and
// before the toll is paid only the toll inspector's prompt is lit.
import { describe, expect, it } from "vitest";
import { BUNDLE, realGame } from "./real.ts";
import { Store } from "../../../src/back-to-ur/web/src/store.ts";
import { roleNoun, speakLabel, tollPending, who } from "../../../src/back-to-ur/web/src/townsfolk.ts";

const store = () => { const s = new Store(); s.setContent(BUNDLE); return s; };

describe("names from the bundle", () => {
  it("finds townspeople as well as principals", () => {
    const s = store();
    expect(s.nameOf("person.erra_qurrad")).toBe("Erra-qurrād");
    expect(s.nameOf("person.ipiq_marduk")).toBe("Ipiq-Marduk");
    expect(s.person("person.huzalatum")?.sex).toBe("f");
    const w = who(BUNDLE, "person.huzalatum")!;
    expect(w).toMatchObject({ principal: false, title: "the fisherman's daughter", district: "district.fields" });
    expect(w.meaning).toBeTruthy();
    expect(w.looks?.garment).toBe("robe");
    expect(who(BUNDLE, "person.ipiq_marduk")).toMatchObject({ principal: true, title: "toll officer and tax collector", looks: null }); // #58: his content title
  });
  it("resolves every person in the bundle to a name, never an id", () => {
    const s = store();
    for (const p of [...BUNDLE.people, ...(BUNDLE.townspeople ?? [])]) expect(s.nameOf(p.id), p.id).not.toMatch(/^person\./);
  });
});

describe("the role noun of someone not yet met (§5.3)", () => {
  it("puts the article right and falls back to the role where the title is not a noun", () => {
    expect(roleNoun("the fisherman's daughter", "fisherman")).toBe("the fisherman's daughter");
    expect(roleNoun("boat-owner", "boatman")).toBe("the boat-owner");
    expect(roleNoun("a schoolboy", "student")).toBe("the schoolboy");
    expect(roleNoun("Balmunamhe's steward", "labourer")).toBe("Balmunamhe's steward");
    expect(roleNoun("who sold his flood-field", "farmer")).toBe("the farmer");
    expect(roleNoun("perhaps Sîn-muštal's brother", "merchant")).toBe("the merchant");
    expect(roleNoun("of a Dilmun-trading family", "temple_official")).toBe("the temple official");
    expect(roleNoun("toll inspector", "toll_inspector")).toBe("the toll inspector");
  });
  it("reads as English for every person of the bundle", () => {
    for (const p of [...BUNDLE.people, ...(BUNDLE.townspeople ?? [])]) {
      const w = who(BUNDLE, p.id)!;
      const n = roleNoun(w.title, w.role);
      expect(n, p.id).not.toMatch(/person\.|_|^the (the|a|an|who|of|perhaps) /i);
      expect(n, p.id).toMatch(/^(the |[^ ]+'s )/);
    }
  });
});

describe("the prompt (§2.8, §5.3)", () => {
  it("names a person met and gives only the role of one not met", () => {
    expect(speakLabel({ name: "Ḫuzālatum", title: "the fisherman's daughter", role: "fisherman" }, true)).toBe("Speak with Ḫuzālatum, the fisherman's daughter");
    expect(speakLabel({ name: "Ipiq-Marduk", title: "toll inspector", role: "toll_inspector" }, true)).toBe("Speak with Ipiq-Marduk, toll inspector");
    expect(speakLabel({ name: "Ipiq-Marduk", title: "toll inspector", role: "toll_inspector" }, false)).toBe("Speak with the toll inspector");
    expect(speakLabel({ name: "Erra-qurrād", title: "soldier of the toll escort", role: "soldier" }, false)).toBe("Speak with the soldier of the toll escort");
  });
});

describe("before the toll is paid (§5.3, §7 step 3)", () => {
  it("lights only the inspector at the start, and everyone once the toll is paid", () => {
    const g = realGame(11);
    const s = g.store();
    expect(tollPending(g.view(), s.content!)).toBe(true);
    g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    expect(tollPending(g.view(), s.content!)).toBe(true);
    const toll = g.view().jobs.find((j) => j.goal?.action === "give")!;
    g.act("give", { person: "person.ipiq_marduk", ...(toll.goal!.params as object) });
    expect(tollPending(g.view(), s.content!)).toBe(false);
  });
});
