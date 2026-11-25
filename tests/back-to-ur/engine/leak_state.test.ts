// §17.5: the view and events never carry hidden state, even as state grows. Sentinels are planted in
// content (secrets, aims, clue and variant texts, spoiler codex) and in every hidden state field;
// a walk over the state plants a sentinel in every string leaf so later fields are covered too.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildBundle } from "../../../src/back-to-ur/content/bundle.ts";
import { buildIndex } from "../../../src/back-to-ur/engine/content_index.ts";
import { newGame, apply, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { auditValue } from "../../../src/back-to-ur/engine/leak.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { FIXTURE_DIR } from "../helpers.ts";

const content = loadContent(FIXTURE_DIR).content;
const idx = buildIndex(content);
const spoilerCodex = content.codex.filter((c) => c.spoiler);
const SENT = "SENTINEL";

/** Plant a sentinel in every string leaf under the hidden parts of the state. */
function plantHidden(s: GameState): GameState {
  const out = structuredClone(s);
  out.hidden.setup = { note: `${SENT}_SETUP` };
  // stage 2b part 3: rumours in the air, fortune bookkeeping, the flight's asked list
  out.rumours_air = [`${SENT}_RUMOUR`];
  out.fortune.fired = [{ row: `${SENT}_ROW`, day: 1 }];
  out.fortune.lost_tablets = [`${SENT}_LOST`];
  out.fortune.npc_news = [{ person: `${SENT}_NEWSPERSON`, day: 1, text: `${SENT}_NEWS`, told: false }];
  out.fortune.last_dream = { day: 1, valence: "bad" };
  out.tablets.tab_1.tells = [];
  out.tablets.tab_1.slots = { ...out.tablets.tab_1.slots, secret: `${SENT}_SLOT` };
  for (const p of Object.values(out.people)) p.bribed = [`${SENT}_BRIBE`];
  out.jobs.job_x = {
    id: "job_x", job: "job.stolen_sheep", status: "offered", outcome: null, offered_day: 0, deadline_day: 9,
    truth: "false", void_reason: null, false_kind: "invented", target: `${SENT}_TARGET`, amount: 5, tablet: null,
    dossier: [], visited: [], recovered_grains: 0,
  };
  // stage 2b: trade, credit and tablet internals
  out.tablets.tab_1.authenticity = "forged";
  out.tablets.tab_1.tells = ["seal_mismatch", "dead_witness"];
  out.tablets.tab_1.ready_day = 0;
  out.tablets.tab_1.clauses = [`against:${SENT}_CLAUSE`];
  for (const seal of out.tablets.tab_1.seals) seal.genuine = false;
  out.market.trades.push({ seq: 0, day: 0, person: `${SENT}_TRADER`, good: "good.barley", side: "buy", short_grains: 7, checked: false, player_cheat_grains: 3, detected: false });
  out.debts.debt_x = {
    id: "debt_x", tablet: null, creditor: `${SENT}_CREDITOR`, debtor: `${SENT}_DEBTOR`, kind: "silver", principal: 1, loan_type: "hubullum",
    due: { month: 9, year: 10 }, owed: 1, paid: 0, status: "open", penalty_applied: false, extended_times: 0, pledge: null,
  };
  out.pledges.pledge_x = { id: "pledge_x", debt: "debt_x", kind: "person", ref: `${SENT}_PLEDGE`, holder: `${SENT}_HOLDER` };
  out.deeds.d1 = { id: "d1", kind: `${SENT}_DEED`, actor: "player", victim: null, place: null, district: "district.karum", t: 0, witnesses: [], known_by: [], public_in: [], deltas: {} };
  // stage 2b part 2: commissions, law, standing, combat internals
  Object.assign(out.jobs.job_x, {
    giver: "person.beltani", against: `${SENT}_AGAINST`, subject: `${SENT}_SUBJECT`, recovered_goods: [{ good: `${SENT}_GOOD`, qty: 1 }],
    achieved: true, fact_tablets: [`${SENT}_FACT`], report: null, court_result: null, draws: [7, 7],
  });
  out.jobs.job_y = { ...structuredClone(out.jobs.job_x), id: "job_y", status: "investigating", against: "person.ipiq_marduk", subject: null, dossier: [{ method: "ask_witness", text: "seen", source: "person.amat_ninsun" }] };
  out.cases.case_x = {
    id: "case_x", venue: "judges", claimant: "player", defendant: "person.ipiq_marduk", claim: { kind: "debt", amount: 10, tablet: `${SENT}_CLAIMTABLET` }, stage: "filed",
    session_day: 1, oath_to: null, statement_true: false, offer_grains: null, verdict: null, fine_grains: 0, fine_paid: 0, job: "job_y",
    filed_day: 0, statement: `${SENT}_STATEMENT`, capital: false, excused: [`${SENT}_EXCUSED`], deed: `${SENT}_CASEDEED`, fine_from: `${SENT}_FROM`,
    fine_to: `${SENT}_TO`, restitution_grains: 3, outcome_tablet: `${SENT}_OUTCOME`, evidence: [`${SENT}_EVIDENCE`], witnesses: [`${SENT}_WITNESS`], offer_from: `${SENT}_OFFERER`,
  };
  out.law.orders.push({ id: "order_x", kind: "enter", target: `${SENT}_ORDER`, job: null, tablet: null, granted_day: 0, until_day: 9 });
  out.law.seizures.push({ id: "seizure_x", kind: "goods", victim: `${SENT}_VICTIM`, ref: `${SENT}_REF`, day: 0, lawful: false, job: null, grains: 3, released: false });
  out.law.paid_at_door.push(`${SENT}_DOOR`);
  out.deeds.d1.charge = { kind: `${SENT}_CHARGE`, grains: 1, capital: false, claimant: `${SENT}_CLAIMANT` };
  out.deeds.d1.case = `${SENT}_DEEDCASE`;
  for (const p of Object.values(out.people)) p.mentioned_deeds = [`${SENT}_MENTIONED`];
  out.combat = {
    id: "combat_x", opponent: "person.ipiq_marduk", round: 1, player_vigour: 5, opponent_vigour: 4, player_lost: 1, opponent_lost: 2, player_struck: true,
    opponent_struck: false, attacked_first: "player", outcome: "ongoing", kind: "person", player_weapon: `${SENT}_PWEAPON`, opponent_weapon: `${SENT}_OWEAPON`,
    opponent_yielded: false, night_house: false, last_moves: [`${SENT}_MOVE`], settled: false,
  };
  return out;
}

describe("engine: hidden-state leak check over view and events (§17.5)", () => {
  it("the new-game view and opening events are clean, for many seeds", () => {
    for (let seed = 0; seed < 40; seed++) {
      const g = newGame(idx, seed);
      const opts = { spoilerCodex, endDay: g.state.hidden.end_day, sentinels: [SENT] };
      expect(auditValue(viewOf(idx, plantHidden(g.state)), opts), `seed ${seed}`).toEqual([]);
      expect(auditValue(g.events, opts)).toEqual([]);
    }
  });

  it("views and events stay clean across a run of waits", () => {
    let s = newGame(idx, 4).state;
    const opts = { spoilerCodex, endDay: s.hidden.end_day, sentinels: [SENT] };
    for (let i = 0; i < 30; i++) {
      // stage 2b part 3: the flight may begin within the run; then depart and audit the ended view too
      const r = apply(idx, s, s.phase === "flight" ? { type: "flight_depart", params: {} } : { type: "wait", params: { watches: 5 } });
      s = r.state;
      const o = { ...opts, ending: s.phase === "ended" };
      expect(auditValue(r.events, o)).toEqual([]);
      const v = viewOf(idx, plantHidden(s));
      // at the ending the coda is shown by design; the fixture's coda body is itself a sentinel string
      if (v.epilogue?.coda) {
        expect(v.epilogue.coda.body).toBe(idx.codex.get("codex.coda")!.body);
        v.epilogue.coda = null;
      }
      expect(auditValue(v, o)).toEqual([]);
      if (s.phase === "ended") break;
    }
  });

  it("the content bundle is clean", () => {
    expect(auditValue(buildBundle(content), { spoilerCodex, sentinels: [SENT] })).toEqual([]);
  });

  it("the audit does catch a leak (the check is live)", () => {
    const v = viewOf(idx, newGame(idx, 1).state) as unknown as Record<string, unknown>;
    expect(auditValue({ ...v, debug: { heaven: "silent" } })).not.toEqual([]);
  });
});
