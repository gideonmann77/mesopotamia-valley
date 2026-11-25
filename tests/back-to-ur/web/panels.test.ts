// Pure logic behind the panels (docs/client/README.md §5.5–§5.13, §7.1, §7.2, §8, §9, §10):
// sign glosses by literacy and transliteration masking, the weight-set layout and the scale's
// state, quantity formatting, codex filtering, the plan layout, the control and presenter tables,
// and the fixed scenes that must not depend on hidden state.

import { describe, expect, it } from "vitest";
import { ACTION_TYPES } from "../../../src/back-to-ur/engine/types/actions.ts";
import { EVENT_TYPES } from "../../../src/back-to-ur/engine/types/events.ts";
import type { ViewTablet } from "../../../src/back-to-ur/engine/types/view.ts";
import { signGloss, firstReading, maskedTranslit, translationOf, readability, signLabel, UNREADABLE } from "../../../src/back-to-ur/web/src/text/signs.ts";
import { weightSet, scaleTilt, SETTLE_MS, measureSet } from "../../../src/back-to-ur/web/src/ui/weights.ts";
import { formatQty, formatLoad, formatSilver } from "../../../src/back-to-ur/web/src/text/format.ts";
import { codexEntries, CODEX_TOPICS, fold } from "../../../src/back-to-ur/web/src/ui/codex-filter.ts";
import { planBoxes, placeOnPlan, PLAN_W, PLAN_H } from "../../../src/back-to-ur/web/src/ui/map-layout.ts";
import { ACTION_CONTROLS, PANEL_OF_ACTION } from "../../../src/back-to-ur/web/src/ui/controls.ts";
import { presentation } from "../../../src/back-to-ur/web/src/events.ts";
import { sceneInput, sceneSpec, SCENE_MS, OATH_HOLD_MS, oathScene } from "../../../src/back-to-ur/web/src/ui/scenes.ts";
import { epiloguePages, flightEntries, flightRows } from "../../../src/back-to-ur/web/src/ui/ending-model.ts";

const known = [
  { id: "sign.ku3", translit: "kù", reading: "KÙ.BABBAR; *kaspum*", meaning: "silver", tier: 2, mark: "inferred" as const, source: "signs.md" },
  { id: "sign.ud", translit: "ud / u₄ / babbar / utu", reading: "U₄", meaning: "day; white", tier: 2, mark: "inferred" as const },
];

type Line = ViewTablet["lines"][number];

describe("§5.6 sign glosses by literacy", () => {
  it("glosses a known sign with its reading, meaning and badge", () => {
    const g = signGloss({ glyph: "𒆬", id: "sign.ku3", translit: "kù" }, known);
    expect(g).toMatchObject({ kind: "known", id: "sign.ku3", translit: "kù", meaning: "silver", mark: "inferred" });
  });
  it("never glosses a sign the view sends without an id", () => {
    expect(signGloss({ glyph: "𒆬" }, known)).toEqual({ kind: "unknown", glyph: "𒆬" });
  });
  it("does not gloss an id the player does not know (view and literacy disagree)", () => {
    expect(signGloss({ glyph: "𒀭", id: "sign.an", translit: "an" }, known).kind).toBe("unknown");
  });
  it("marks unlisted tokens and damaged signs", () => {
    expect(signGloss({ unlisted: 3 }, known)).toEqual({ kind: "unlisted", n: 3 });
    expect(signGloss({ glyph: "𒆬", damaged: true }, known)).toEqual({ kind: "damaged", glyph: "𒆬" });
  });
  it("names signs for screen readers as the spec words them", () => {
    expect(signLabel({ kind: "unknown", glyph: "x" })).toBe("a sign you cannot read");
    expect(signLabel({ kind: "unlisted", n: 2 })).toBe("signs this game does not draw");
    expect(signLabel(signGloss({ glyph: "𒆬", id: "sign.ku3", translit: "kù" }, known))).toBe("kù: silver");
  });
  it("takes the first reading of a transliteration list", () => {
    expect(firstReading("ud / u₄ / babbar / utu")).toBe("ud");
    expect(firstReading("20 (niš)")).toBe("20");
    expect(firstReading("kù")).toBe("kù");
  });
});

describe("§5.6 transliteration and translation toggle", () => {
  const partial: Line = { side: "obverse", signs: [{ glyph: "𒐈" }, { glyph: "𒂅" }, { glyph: "𒆬", id: "sign.ku3", translit: "kù" }, { glyph: "𒌓", id: "sign.ud", translit: "ud / u₄" }, { unlisted: 2 }] };
  it("shows the view's transliteration whole when the line is readable", () => {
    expect(maskedTranslit({ ...partial, translit: "3 GÍN KÙ.BABBAR" }, known)).toBe("3 GÍN KÙ.BABBAR");
  });
  it("otherwise masks unknown signs and unlisted tokens as x and shows known readings", () => {
    expect(maskedTranslit(partial, known)).toBe("x x kù ud x-x");
  });
  it("shows signs lost to damage as [...], once per run", () => {
    const l: Line = { side: "obverse", signs: [{ glyph: "a", damaged: true }, { glyph: "b", damaged: true }, { glyph: "𒆬", id: "sign.ku3", translit: "kù" }] };
    expect(maskedTranslit(l, known)).toBe("[...] kù");
  });
  it("reveals a translation only where the view supplies it, else an ellipsis", () => {
    expect(translationOf({ ...partial, translation: "3 shekels of silver" })).toEqual({ text: "3 shekels of silver", from: null });
    expect(translationOf({ ...partial, heard: { from: "person.x", text: "three of silver" } })).toEqual({ text: "three of silver", from: "person.x" });
    expect(translationOf(partial)).toEqual({ text: "…", from: null });
  });
  it("says 'You cannot read this yet' and nothing else when nothing is readable", () => {
    const t = (lines: Line[]) => ({ lines, seals: [] }) as unknown as ViewTablet;
    expect(readability(t([{ side: "envelope", signs: [{ unlisted: 1 }, { glyph: "𒀴" }] }]), known)).toBe("none");
    expect(readability(t([partial]), known)).toBe("partial");
    expect(readability(t([{ ...partial, translit: "x", translation: "y" }]), known)).toBe("full");
    expect(UNREADABLE).toBe("You cannot read this yet");
  });
});

describe("§5.5 weight-set layout and the scale", () => {
  const total = (w: ReturnType<typeof weightSet>) => w.stones.reduce((a, s) => a + s.grains, 0) + w.pieces.reduce((a, p) => a + p, 0);
  it("composes a quote from mina, 10, 5, 2, 1, ⅔, ½, ⅓, ¼ shekel stones then silver pieces", () => {
    const w = weightSet(420); // 2⅓ shekels
    expect(w.stones.map((s) => s.label)).toEqual(["2 shekels", "⅓ shekel"]);
    expect(w.pieces).toEqual([]);
    expect(weightSet(10800 + 900).stones.map((s) => s.label)).toEqual(["1 mina", "5 shekels"]);
    expect(weightSet(0)).toEqual({ stones: [], pieces: [] });
  });
  it("always adds up to the quote exactly", () => {
    for (const g of [1, 2, 7, 44, 45, 46, 89, 179, 181, 359, 1234, 5760, 21600 + 7]) expect(total(weightSet(g)), String(g)).toBe(g);
  });
  it("uses a few silver pieces for the grains left over", () => {
    const w = weightSet(2);
    expect(w.stones).toEqual([]);
    expect(w.pieces.length).toBeGreaterThan(0);
    expect(weightSet(44).pieces.length).toBeLessThanOrEqual(8);
  });
  it("draws the big weights as ducks and the small as ovoid stones", () => {
    const w = weightSet(10800 + 1800 + 180);
    expect(w.stones.map((s) => s.shape)).toEqual(["duck", "duck", "ovoid"]);
  });
  it("measures barley by gur, bán and sila vessels", () => {
    expect(measureSet(330)).toEqual({ gur: 1, ban: 3, sila: 0 });
    expect(measureSet(7)).toEqual({ gur: 0, ban: 0, sila: 7 });
  });
  it("tilts the beam toward the goods while quoting and settles level when struck", () => {
    expect(scaleTilt("struck", 100, 90)).toBe(0);
    const a = scaleTilt("quote", 100, 100), b = scaleTilt("quote", 100, 80);
    expect(a).toBeLessThan(0);
    expect(Math.abs(b)).toBeGreaterThan(Math.abs(a));
    expect(Math.abs(scaleTilt("quote", 100, 1))).toBeLessThanOrEqual(14);
    expect(scaleTilt("idle", 0, 0)).toBe(0);
    expect(SETTLE_MS).toBe(600);
  });
});

describe("quantities and loads", () => {
  it("writes quantities in the good's unit, barley in gur and sila", () => {
    expect(formatQty("sila", 10)).toBe("10 sila");
    expect(formatQty("sila", 330)).toBe("1 gur 30 sila");
    expect(formatQty("mina", 1)).toBe("1 mina");
    expect(formatQty("mina", 3)).toBe("3 minas");
    expect(formatQty("count", 4)).toBe("4");
  });
  it("describes a load against capacity in words and halves", () => {
    expect(formatLoad(2500, 5000)).toBe("2½ of 5");
    expect(formatLoad(5000, 5000)).toBe("5 of 5");
    expect(formatLoad(0, 15000)).toBe("0 of 15");
    expect(formatLoad(2514, 5000)).toBe("2½ of 5");
  });
  it("keeps silver formatting for quotes", () => {
    expect(formatSilver(420)).toBe("2⅓ shekels");
  });
});

describe("§5.9 codex filtering", () => {
  const all = [
    { id: "codex.a", topic: "money", title: "The shekel", body: "Silver was weighed.", mark: "attested" as const, unlock: "x", spoiler: false },
    { id: "codex.b", topic: "gods", title: "Sîn and Nanna", body: "The moon god.", mark: "inferred" as const, unlock: "x", spoiler: false },
    { id: "codex.c", topic: "money", title: "Barley as money", body: "Measured, not weighed.", mark: "invented" as const, unlock: "x", spoiler: false },
    { id: "codex.d", topic: "history", title: "The end", body: "Spoiler.", mark: "attested" as const, unlock: "x", spoiler: true },
  ];
  it("shows only unlocked entries, in content order, by topic", () => {
    expect(codexEntries(all, ["codex.c", "codex.a"], [], { topic: "money" }).map((e) => e.id)).toEqual(["codex.a", "codex.c"]);
    expect(codexEntries(all, ["codex.b"], [], { topic: "money" })).toEqual([]);
  });
  it("searches titles and bodies ignoring case and diacritics", () => {
    expect(codexEntries(all, ["codex.a", "codex.b", "codex.c"], [], { query: "sin" }).map((e) => e.id)).toEqual(["codex.b"]);
    expect(codexEntries(all, ["codex.a", "codex.b", "codex.c"], [], { query: "WEIGHED" }).map((e) => e.id)).toEqual(["codex.a", "codex.c"]);
    expect(fold("Ṣilli-Amurrum Sîn")).toBe("silli-amurrum sin");
  });
  it("never lists a spoiler entry from the bundle, and adds runtime extras", () => {
    expect(codexEntries(all, ["codex.d"], [], {})).toEqual([]);
    const extra = [{ id: "codex.x", title: "A precedent", body: "b", mark: "invented" as const }];
    expect(codexEntries(all, [], extra, {}).map((e) => e.id)).toEqual(["codex.x"]);
  });
  it("has the topics in the spec's order", () => {
    expect(CODEX_TOPICS).toEqual(["people", "places", "law", "money", "trade", "writing", "food", "houses", "gods", "calendar", "history", "record"]);
  });
});

describe("§5.8 the plan tablet layout", () => {
  const ids = ["district.karum", "district.rampart", "district.old_quarter", "district.clergy_quarter", "district.precinct", "district.fields"];
  it("gives every district a box inside the tablet, none overlapping", () => {
    const boxes = planBoxes(ids);
    for (const id of ids) {
      const b = boxes.get(id)!;
      expect(b, id).toBeTruthy();
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(PLAN_W);
      expect(b.y + b.h).toBeLessThanOrEqual(PLAN_H);
    }
    const list = [...boxes.values()];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      expect(overlap, `${ids[i]} / ${ids[j]}`).toBe(false);
    }
  });
  it("places an unknown district in a spare slot rather than dropping it", () => {
    expect(planBoxes([...ids, "district.new"]).get("district.new")).toBeTruthy();
  });
  it("maps a grid tile into its district box", () => {
    const b = { x: 100, y: 50, w: 200, h: 140 };
    expect(placeOnPlan(b, 40, 28, { x: 0, y: 0 })).toEqual({ x: 100 + 200 / 80, y: 50 + 140 / 56 });
    const p = placeOnPlan(b, 40, 28, { x: 39, y: 27 });
    expect(p.x).toBeLessThan(300);
    expect(p.y).toBeLessThan(190);
  });
});

describe("§7.1 one control per engine action", () => {
  it("registers exactly one control for every action type", () => {
    expect(Object.keys(ACTION_CONTROLS).sort()).toEqual([...ACTION_TYPES].sort());
    for (const t of ACTION_TYPES) {
      expect(ACTION_CONTROLS[t].label, t).toBeTruthy();
      expect(PANEL_OF_ACTION(t), t).toBeTruthy();
    }
  });
  it("puts actions where §7.1 places them", () => {
    expect(PANEL_OF_ACTION("buy")).toBe("trade");
    expect(PANEL_OF_ACTION("read")).toBe("tablet");
    expect(PANEL_OF_ACTION("retrieve_tablet")).toBe("storage");
    expect(PANEL_OF_ACTION("extend")).toBe("credit");
    expect(PANEL_OF_ACTION("investigate")).toBe("commissions");
    expect(PANEL_OF_ACTION("swear")).toBe("court");
    expect(PANEL_OF_ACTION("stance")).toBe("combat");
    expect(PANEL_OF_ACTION("flight_depart")).toBe("ending");
    expect(PANEL_OF_ACTION("eat")).toBe("carry");
    expect(PANEL_OF_ACTION("hire")).toBe("place");
    expect(PANEL_OF_ACTION("answer_hook")).toBe("dialogue");
  });
});

describe("§7.2 how each event is presented", () => {
  const ev = (type: string, data: Record<string, unknown> = {}) => ({ type, t: { day: 0, watch: "dawn" }, text: "t", data }) as never;
  it("has a presentation for every event type", () => {
    for (const t of EVENT_TYPES) expect(presentation(ev(t)).kind, t).not.toBe("ignore");
    expect(presentation(ev("bogus")).kind).toBe("ignore");
  });
  it("opens the tablet viewer modally for received and opened tablets, a card for the rest", () => {
    expect(presentation(ev("tablet_received", { tablet: "tab_3" }))).toMatchObject({ kind: "panel", panel: "tablet", modal: true, params: { tablet: "tab_3" } });
    expect(presentation(ev("envelope_opened", { tablet: "tab_3" }))).toMatchObject({ kind: "panel", panel: "tablet", modal: true });
    expect(presentation(ev("tablet_broken", { tablet: "tab_3" }))).toMatchObject({ kind: "card", card: "tablet" });
  });
  it("routes scenes, court, combat and the ending to their panels", () => {
    expect(presentation(ev("dream"))).toMatchObject({ kind: "panel", panel: "rite", modal: true, params: { scene: "dream" } });
    expect(presentation(ev("divination"))).toMatchObject({ panel: "rite", params: { scene: "omen" } });
    expect(presentation(ev("rite_done"))).toMatchObject({ panel: "rite", params: { scene: "offering" } });
    expect(presentation(ev("oath_ordered"))).toMatchObject({ kind: "panel", panel: "court" });
    expect(presentation(ev("combat_round"))).toMatchObject({ kind: "panel", panel: "combat" });
    expect(presentation(ev("death"))).toMatchObject({ kind: "panel", panel: "ending", params: { stage: "death" } });
    expect(presentation(ev("city_empties"))).toMatchObject({ kind: "panel", panel: "ending", params: { stage: "carry" } });
    expect(presentation(ev("departed"))).toMatchObject({ kind: "panel", panel: "ending", params: { stage: "epilogue" } });
  });
  it("shows a request's course as a quiet card in the person's voice, never a modal (§7.2)", () => {
    for (const t of ["hook_taken", "hook_done", "hook_refused", "hook_lapsed"]) {
      expect(presentation(ev(t, { hook: "hook.a_1", person: "person.a" }))).toEqual({ kind: "card", card: "request", modal: false, params: { person: "person.a", hook: "hook.a_1" } });
    }
  });
  it("shows a favour used as a result line where it served, never a modal (§7.2)", () => {
    expect(presentation(ev("favour_used", { favour: "favour:x", person: "person.a", kind: "price" }))).toEqual({ kind: "card", card: "favour", modal: false, params: { person: "person.a", kind: "price" } });
  });
  it("shows misfortune and windfall as the player's own thought, with no special effect and no card (§8, §5.0 rule 1)", () => {
    expect(presentation(ev("misfortune"))).toEqual({ kind: "thought" });
    expect(presentation(ev("windfall"))).toEqual({ kind: "thought" });
    expect(presentation(ev("recovered"))).toEqual({ kind: "thought" });
  });
  it("a person's words that show a tablet open it in the viewer after the speech (§7 shot 4)", () => {
    expect(presentation(ev("said", { person: "person.ipiq_marduk", tablet: "tab_1" }))).toEqual({ kind: "speech", person: "person.ipiq_marduk", lesson: null, tablet: "tab_1" });
    expect(presentation(ev("said", { person: "person.ipiq_marduk" }))).toEqual({ kind: "speech", person: "person.ipiq_marduk", lesson: null, tablet: null });
  });
  it("a servant's answer at a door (a said event naming a place and no person) is a line above the door (§7.2, §5.3)", () => {
    expect(presentation(ev("said", { place: "place.house_of_sin_remeni_rival" }))).toEqual({ kind: "door" });
  });
  it("sends trade results to the trade panel's result line and ledger events to a ledger card", () => {
    expect(presentation(ev("bought"))).toMatchObject({ kind: "card", card: "trade" });
    expect(presentation(ev("loan_written", { tablet: "tab_1" }))).toMatchObject({ kind: "card", card: "ledger", params: { tablet: "tab_1" } });
    expect(presentation(ev("job_offered", { job: "job/1" }))).toMatchObject({ kind: "card", card: "commission", params: { job: "job/1" } });
  });
});

describe("§8 scenes are the same in every game", () => {
  const base = { type: "rite_done", t: { day: 3, watch: "morning" }, text: "You leave flour and oil.", data: { remedy: "remedy.chapel_offering" } };
  it("reads only content ids and the event text", () => {
    const a = sceneInput("offering", base as never);
    const b = sceneInput("offering", { ...base, data: { ...base.data, heaven: "oath_nanna", effect: 3, favourable: true, domain: "x" } } as never);
    expect(a).toEqual(b);
    expect(a).toEqual({ scene: "offering", id: "remedy.chapel_offering", text: "You leave flour and oil." });
  });
  it("an omen reads the divination's remedy id (engine §17.3) and never its valence", () => {
    const d = { type: "divination", t: { day: 3, watch: "morning" }, text: "The oil spreads in two rings.", data: { remedy: "remedy.oil_omen", valence: "good" } };
    const good = sceneInput("omen", d as never), bad = sceneInput("omen", { ...d, data: { ...d.data, valence: "bad" } } as never);
    expect(good).toEqual({ scene: "omen", id: "remedy.oil_omen", text: "The oil spreads in two rings." });
    expect(sceneSpec(good).durationMs).toBe(sceneSpec(bad).durationMs);
    expect(good.id).toBe(bad.id);
  });
  it("a dream carries nothing but its text (engine §17.3)", () => {
    expect(sceneInput("dream", { text: "A man at a gate.", data: {} } as never)).toEqual({ scene: "dream", id: null, text: "A man at a gate." });
  });
  it("ignores the day and watch an event happened at", () => {
    expect(sceneInput("offering", { ...base, t: { day: 9, watch: "night" } } as never)).toEqual(sceneInput("offering", base as never));
  });
  it("has fixed durations: offering 4.0 s, dream 5.0 s, omen 3.0 s, oath 3.0 s", () => {
    expect(SCENE_MS).toEqual({ offering: 4000, dream: 5000, omen: 3000 });
    expect(OATH_HOLD_MS).toBe(3000);
    expect(sceneSpec({ scene: "dream", id: null, text: "x" }).durationMs).toBe(5000);
  });
  it("draws the oath scene the same whatever is sworn", () => {
    const c = (statement: string) => ({ id: "case/1", venue: "oath", role: "defendant", stage: "oath_ordered", session: null, statement, options: ["swear"] }) as never;
    expect(oathScene(c("I owe him nothing."))).toEqual(oathScene(c("I paid him in full at the quay.")));
  });
});

describe("§5.13 the ending", () => {
  it("pages the epilogue without losing a line and never more than three lines a box", () => {
    const lines = Array.from({ length: 9 }, (_, i) => `Line ${i + 1}: lent silver ${i} times; ${i} debts were collected.`);
    const pages = epiloguePages(lines, 60);
    expect(pages.flat()).toEqual(lines);
    for (const p of pages) expect(p.length).toBeLessThanOrEqual(3);
  });
  it("reads flight candidates of any of the item shapes the engine names", () => {
    const e = flightEntries([{ item: { silver: true, qty: 540 } }, { item: { lot: "lot_2", qty: 1 } }, { tablet: "tab_1" }, { person: "person.x" }, 7, null]);
    expect(e.map((x) => x.kind)).toEqual(["silver", "lot", "tablet", "person"]);
    expect(e[2].item).toEqual({ tablet: "tab_1" });
  });
  it("keeps why a helped townsperson is offered and his answer once asked (§5.13, engine §24.7)", () => {
    const [p] = flightEntries([{ item: { person: "person.x" }, why: "he owes you a favour", answer: "I cannot leave; my place is here.", coming: false }]);
    expect(p).toMatchObject({ why: "he owes you a favour", answer: "I cannot leave; my place is here.", coming: false });
  });
});

describe("the flight's rows (§5.13)", () => {
  it("keeps a townsperson who said he will come (the engine moves him to taken), with his answer", () => {
    const rows = flightRows({
      candidates: [{ item: { person: "person.amat_ninsun" }, label: "Amat-Ninsun", bulk_milli: 0 }],
      taken: [{ item: { person: "person.erra_bani" }, label: "Erra-bāni", bulk_milli: 0, why: "he owes you a favour", answer: "I will come with you.", coming: true }, { item: { silver: true, qty: 100 }, label: "silver", bulk_milli: 0 }],
    });
    expect(rows.map((r) => r.label)).toEqual(["Amat-Ninsun", "Erra-bāni"]);
    expect(rows[1]).toMatchObject({ answer: "I will come with you.", coming: true, why: "he owes you a favour" });
  });
});
