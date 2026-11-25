// Issue #20: lend, borrow, collect and repay (with a receipt) against the REAL tablet templates
// (src/back-to-ur/content/data/tablet_templates.json), for every loan type the content can write.
// The scene: the lane of booths, day 1 morning, where Ili-ippalsam, Eriba-Sîn, Iddin-Ningal and Pirhum
// are present (the last three are the scribe's household and supply the witnesses).
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, ActionRejected } from "../../../../src/back-to-ur/engine/index.ts";
import { absoluteTime } from "../../../../src/back-to-ur/engine/calendar.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";
import type { ActionParams, ActionType } from "../../../../src/back-to-ur/engine/types/actions.ts";
import type { LoanType } from "../../../../src/back-to-ur/engine/types/content.ts";
import { REAL_CONTENT_DIR } from "../../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);
const LANE = "place.lane_of_booths";

function scene(): GameState {
  const s = structuredClone(newGame(idx, 1).state);
  s.player.place = LANE;
  s.player.district = idx.places.get(LANE)!.district;
  s.t = absoluteTime(1, "morning", 0);
  s.weather = { day: 1, rain: false, kind: "clear" };
  s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
  // the player carries barley for barley loans (balanced against the world account)
  s.inventory.push({ lot: "lot_900", good: "good.barley", qty: 600, where: "carried", acquired_day: 1 });
  s.ledger.barley.player += 600;
  s.ledger.barley.world -= 600;
  return s;
}

const act = <T extends ActionType>(s: GameState, type: T, params: ActionParams[T]) => apply(idx, s, { type, params });
const debtOf = (s: GameState, tablet: string) => Object.values(s.debts).find((d) => d.tablet === tablet)!;

/** Make a person rich (silver and barley) so that they can pay or lend; balanced against the world. */
function enrich(s: GameState, person: string): void {
  const n = s.people[person];
  for (const [metal, field, amt] of [["silver", "savings_grains", 20000], ["barley", "barley_sila", 3000]] as const) {
    const acct = `person:${person}`;
    const book = s.ledger[metal];
    if (!(acct in book)) {
      book[acct] = n[field];
      book.world -= n[field];
    }
    book[acct] += amt;
    book.world -= amt;
    n[field] += amt;
  }
}

const CASES: { kind: "silver" | "barley"; loan_type: LoanType; amount: number }[] = [
  { kind: "silver", loan_type: "hubullum", amount: 180 },
  { kind: "silver", loan_type: "qiptum", amount: 180 },
  { kind: "silver", loan_type: "partnership", amount: 360 },
  { kind: "barley", loan_type: "qiptum", amount: 100 },
  { kind: "barley", loan_type: "hubullum", amount: 100 },
  { kind: "barley", loan_type: "simple", amount: 100 },
];

describe("credit on the real templates (issue #20)", () => {
  for (const c of CASES) {
    it(`lend ${c.kind} ${c.loan_type}, then collect: tablet and receipt render`, () => {
      let s = scene();
      const r = act(s, "lend", { person: "person.pirhum", kind: c.kind, amount: c.amount, loan_type: c.loan_type, due: { month: 8, year: 10 } });
      s = r.state;
      const tab = Object.values(s.tablets).find((t) => t.holder === "player" && (t.kind === "loan" || t.kind === "partnership"))!;
      expect(tab).toBeDefined();
      expect(tab.lines.length).toBeGreaterThan(0);
      // the loan has fallen due (as the month-start check would mark it); the debtor can pay
      debtOf(s, tab.id).status = "due";
      enrich(s, "person.pirhum");
      s.t = absoluteTime(1, "morning", 0);
      const c2 = act(s, "collect", { tablet: tab.id });
      expect(c2.events.map((e) => e.type)).toContain("payment");
      const receipt = Object.values(c2.state.tablets).find((t) => t.kind === "receipt");
      expect(receipt?.holder).toBe("person.pirhum");
      expect(receipt!.lines.length).toBeGreaterThan(0);
    });

    it(`borrow ${c.kind} ${c.loan_type}, then repay with a receipt`, () => {
      let s = scene();
      enrich(s, "person.ili_ippalsam");
      const pledgeLot = s.inventory.find((l) => l.good === "good.tin")!.lot;
      s = act(s, "borrow", {
        person: "person.ili_ippalsam", kind: c.kind, amount: c.amount, loan_type: c.loan_type, due: { month: 9, year: 10 }, pledge: { lot: pledgeLot },
      }).state;
      const tab = Object.values(s.tablets).find((t) => t.holder === "person.ili_ippalsam" && (t.kind === "loan" || t.kind === "partnership"))!;
      expect(tab).toBeDefined();
      const d = debtOf(s, tab.id);
      s.t = absoluteTime(1, "morning", 0); // back to the watch when the creditor is at the booths
      const r = act(s, "repay", { tablet: tab.id, amount: d.owed - d.paid, receipt: true });
      const receipt = Object.values(r.state.tablets).find((t) => t.kind === "receipt");
      expect(receipt?.holder).toBe("player");
      expect(r.state.debts[d.id].status).toBe("paid");
    });
  }

  it("a loan type no template can write is rejected cleanly (silver simple; barley partnership), never a crash", () => {
    for (const [kind, loan_type] of [["silver", "simple"], ["barley", "partnership"]] as const) {
      try {
        act(scene(), "lend", { person: "person.pirhum", kind, amount: 180, loan_type, due: { month: 8, year: 10 } });
        throw new Error("expected a rejection");
      } catch (e) {
        expect(e).toBeInstanceOf(ActionRejected);
        expect((e as ActionRejected).code).toBe("bad_params");
      }
    }
  });
});
