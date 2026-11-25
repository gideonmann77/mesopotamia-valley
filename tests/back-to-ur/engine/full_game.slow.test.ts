// Full games on the real content (§20, §22): the bot plays several seeds to their ending — at least one
// completed flight and at least one death (the test-only reckless variant). At every step money is
// conserved (both ledgers sum to zero and mirror the state, §8.6) and the view and events pass the leak
// audit (§17.5); each game replays from its seed and action log to the same hash (§4); the standard
// games exercise every §20 system. Prints an action-coverage table and lists the action types no game
// reached.
import { describe, expect, it } from "vitest";
import { replay } from "../../../src/back-to-ur/server/saves.ts";
import { auditValue } from "../../../src/back-to-ur/engine/leak.ts";
import { playGame, SYSTEMS, type GameResult } from "../../../src/back-to-ur/engine/simulate.ts";
import { stateHash } from "../../../src/back-to-ur/engine/index.ts";
import { ACTION_TYPES, type ActionType } from "../../../src/back-to-ur/engine/types/actions.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { idx } from "../fixtures/systems-c/world.ts";

const spoilerCodex = idx.set.codex.filter((c) => c.spoiler);
const STANDARD = [1, 2, 3, 1740];
const RECKLESS = [1, 2];

function conserved(s: GameState): string[] {
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  const out: string[] = [];
  if (sum(s.ledger.silver) !== 0) out.push(`silver ledger sums to ${sum(s.ledger.silver)}`);
  if (sum(s.ledger.barley) !== 0) out.push(`barley ledger sums to ${sum(s.ledger.barley)}`);
  if ((s.ledger.silver.player ?? 0) !== s.player.silver_grains) out.push(`ledger player ${s.ledger.silver.player} != ${s.player.silver_grains}`);
  for (const [k, v] of Object.entries(s.ledger.silver)) if (k.startsWith("person:") && v !== s.people[k.slice(7)].savings_grains) out.push(`${k} ${v}`);
  if (s.player.silver_grains < 0) out.push("negative silver");
  return out;
}

function play(seed: number, variant: "standard" | "reckless"): { r: GameResult; problems: string[] } {
  const problems: string[] = [];
  let step = 0;
  const r = playGame(idx, seed, {
    variant,
    onStep(state, v, events) {
      step++;
      for (const p of conserved(state)) problems.push(`step ${step}: ${p}`);
      const opts = { spoilerCodex, endDay: state.hidden.end_day, ending: state.phase === "ended" };
      for (const p of auditValue(v, opts)) problems.push(`step ${step}: view: ${p}`);
      for (const p of auditValue(events, opts)) problems.push(`step ${step}: events: ${p}`);
    },
  });
  return { r, problems };
}

describe("full games on the real content (§20)", () => {
  it("the bot reaches the ending; money conserved, leak audit clean, replay exact; coverage", () => {
    const games: { label: string; r: GameResult }[] = [];
    for (const [variant, seeds] of [["standard", STANDARD], ["reckless", RECKLESS]] as const) {
      for (const seed of seeds) {
        const { r, problems } = play(seed, variant);
        const label = `${variant} ${seed}`;
        expect(problems.slice(0, 5), label).toEqual([]);
        expect(r.state.phase, label).toBe("ended");
        expect(stateHash(replay(idx, seed, r.actions)), `${label} replay`).toBe(r.hash);
        if (variant === "standard") {
          expect(SYSTEMS.filter((x) => !r.coverage[x]), `${label} coverage`).toEqual([]);
          expect(r.days, label).toBeGreaterThanOrEqual(68);
        }
        games.push({ label, r });
      }
    }
    expect(games.some((g) => g.r.cause === "flight" && g.r.actions.some((a) => a.type === "flight_depart"))).toBe(true);
    expect(games.some((g) => g.r.cause.startsWith("death"))).toBe(true);

    // the action-coverage table
    const total = (t: ActionType) => games.reduce((a, g) => a + (g.r.counts[t] ?? 0), 0);
    const rows = ACTION_TYPES.map((t) => `${t.padEnd(20)} ${String(total(t)).padStart(6)}  ${games.map((g) => String(g.r.counts[t] ?? 0).padStart(5)).join("")}`);
    const unreached = ACTION_TYPES.filter((t) => total(t) === 0);
    console.log([
      `games: ${games.map((g) => `${g.label}: ${g.r.days} days, ${g.r.actions.length} actions, ${g.r.cause}`).join("; ")}`,
      `${"action".padEnd(20)} ${"total".padStart(6)}  ${games.map((g) => g.label.replace("standard", "s").replace("reckless", "r").padStart(5)).join("")}`,
      ...rows,
      `not reached by any game: ${unreached.join(", ") || "none"}`,
    ].join("\n"));
    // every action type is reached by some game, except those listed (with the reason) in UNREACHED
    expect(unreached.filter((t) => !(t in UNREACHED))).toEqual([]);
  });
});

/** Action types the bot does not reach, and why (reported in the summary; see the stage's issue). */
const UNREACHED: Partial<Record<ActionType, string>> = {
  forfeit_pledge: "the bot lends without taking pledges, so it never holds a pledge on a defaulted loan",
  set_work: "needs a person held by the player (a pledged or seized dependant); the bot never takes one",
  release: "as set_work",
  request_certificate: "needs the elders sitting, a tablet reference and two witnesses present at once; not met in these games",
  commission_forgery: "refused by every scribe the bot met (the bot is not known as a forger's customer)",
  decline_job: "§20: the standard bot takes every offered commission; the reckless games end before a job is offered",
  demand: "§20: the bot acts on a debt job only if no clue contradicts it; in these games no debt job reached that point",
  seize: "as demand",
  request_order: "as demand (an order follows a demand refused)",
  search: "needs an order first (an unordered search is wrongful entry)",
  denounce: "as demand",
  sue: "the bot sues after a default, before a court whose next session is open; no loan defaulted in time in these seeds (others sue)",
  accept_offer: "needs an NPC's settlement offer in an oath-ordered case; none arose in these games",
  settle: "§20: the bot settles only an oath its dossier does not support; in these four seeds each ordered oath was supported, so it went to the Dublamah and swore",
};
