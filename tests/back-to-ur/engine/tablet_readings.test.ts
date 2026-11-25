// Tablet lines in two readings (engine §3.8 "Two readings of a slot", issue #37): the transliteration
// line holds only Sumerian and Akkadian (names, logograms, syllables, numbers), the translation line
// only English, over every template with realistic slot values, the commissions' tablets, the
// scenario's tablets and the tablets of a played game.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildIndex } from "../../../src/back-to-ur/engine/content_index.ts";
import { renderTablet } from "../../../src/back-to-ur/engine/tablet_render.ts";
import { playGame } from "../../../src/back-to-ur/engine/simulate.ts";
import type { SlotValue, TabletTemplate } from "../../../src/back-to-ur/engine/types/content.ts";
import type { TabletLine } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";
import { tabletFindings } from "./tablet_findings.ts";

const content = loadContent(REAL_CONTENT_DIR).content;
const idx = buildIndex(content);
const player = { name: "Ea-nāṣir", name_signs: [{ unlisted: "e-a-na-ṣir" }] };
const DATE = { yearname: "yearname.si10", month: 11, day: 22 };

const findings = tabletFindings(content);

/** Realistic values for a template's slots: real people, a real sum, a month, a good and its own text examples. */
function realistic(t: TabletTemplate): Record<string, SlotValue> {
  const people = content.people.map((p) => p.id);
  let pi = 0;
  const out: Record<string, SlotValue> = {};
  for (const [slot, type] of Object.entries(t.slots)) {
    if (type === "person") out[slot] = people[pi++ % people.length];
    else if (type === "sum_silver") out[slot] = 20 * 180 + 60 + 5;
    else if (type === "sum_barley") out[slot] = 300 + 25;
    else if (type === "month") out[slot] = 7;
    else if (type === "good") out[slot] = "good.tin";
    else if (type === "place") out[slot] = "place.quay_market";
    else if (type === "date") out[slot] = "yearname.si10";
    else if (type === "text") {
      const ex = t.text_defaults?.[slot];
      if (ex) out[slot] = ex;
      else out[slot] = "Nanna-mansum"; // a father's name: a name reads the same in both lines
    }
  }
  return out;
}

describe("tablet lines in two readings (§3.8)", () => {
  it("every template, with realistic slot values", () => {
    const all: string[] = [];
    for (const t of content.tablet_templates) {
      const r = renderTablet(idx, t, realistic(t), DATE, player);
      expect(r.errors, t.id).toEqual([]);
      all.push(...findings(t.id, r.lines));
    }
    expect(all).toEqual([]);
  });

  it("renders silver once with its unit, barley in gur, ban and sila, and the date with the month in Roman numerals", () => {
    const loan = content.tablet_templates.find((t) => t.id === "tablet.silver_loan")!;
    const r = renderTablet(idx, loan, { ...realistic(loan), amount: 180 }, DATE, player);
    expect(r.lines[0].translit).toBe("1 GÍN KÙ.BABBAR");
    expect(r.lines[0].translation).toBe("1 shekel of silver");
    const date = r.lines.find((l) => l.fact === "date")!;
    expect(date.translit).toMatch(/^ITI 11 U₄ 22 MU /);
    expect(date.translation).toMatch(/^Month XI, day 22: /);
    expect(date.translit).not.toMatch(/Samsu-iluna the king/);
    const barley = content.tablet_templates.find((t) => t.id === "tablet.barley_loan")!;
    const b = renderTablet(idx, barley, { ...realistic(barley), amount: 325 }, DATE, player);
    expect(b.lines[0].translit).toBe("1 GUR 2 BÁN 5 SILA₃ ŠE");
    expect(b.lines[0].translation).toBe("1 gur 2 ban 5 sila of barley");
  });

  it("the commissions' and the scenario's tablets", () => {
    const all: string[] = [];
    for (const j of content.jobs) {
      if (!j.template || !j.tablet) continue;
      const t = idx.templates.get(j.template)!;
      for (const [variant, vals] of Object.entries(j.tablet)) {
        if (!vals) continue;
        const r = renderTablet(idx, t, { ...realistic(t), ...(j.tablet.all ?? {}), ...vals }, DATE, player);
        all.push(...findings(`${j.id} (${variant})`, r.lines));
      }
    }
    for (const [i, spec] of content.scenario.tablets.entries()) {
      const r = renderTablet(idx, idx.templates.get(spec.template)!, spec.slots, spec.date, player);
      expect(r.errors).toEqual([]);
      all.push(...findings(`scenario tablet ${i}`, r.lines));
    }
    expect(all).toEqual([]);
  });

  it("every tablet the first 250 actions of a played game write (the whole game: played_texts.slow.test.ts)", () => {
    const all = new Map<string, string>();
    playGame(idx, 3, {
      maxActions: 250,
      onStep(s) {
        for (const t of Object.values(s.tablets)) for (const f of findings(`played ${t.id} (${t.template})`, t.lines)) all.set(f, f);
      },
    });
    expect([...all.values()]).toEqual([]);
  });
});
