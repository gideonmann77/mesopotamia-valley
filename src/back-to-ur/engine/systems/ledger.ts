// The double-entry ledger (docs/engine/README.md §8.6). Helpers only (no actions).
//
// Accounts: `player` (carried silver; for barley, every barley lot in the inventory), `player_house`
// (silver stored at the house), `person:<id>` (an NPC's savings in grains / barley in sila),
// `place:<id>`, `world`, `world:market`, `world:wages`, `world:spoilage`, `world:court`,
// `world:temple`, `world:fortune`. Every move debits one account and credits another by the same
// integer amount, so the sum over all accounts never changes (it is zero from new_game on).
//
// Mirrors: ledger.silver.player = player.silver_grains, ledger.silver.player_house =
// player.house_silver_grains, ledger.silver["person:x"] = people[x].savings_grains and
// ledger.barley["person:x"] = people[x].barley_sila. A person's account is opened lazily from
// their content household, balanced against `world`. The player's barley account is kept equal to
// the barley lots by systems/inventory.ts, which is the only caller of moveBarley with "player".

import type { Ctx } from "../context.ts";
import type { GameState } from "../types/state.ts";

export type Metal = "silver" | "barley";

function checkAmount(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error(`ledger: bad amount ${amount}`);
}

/** Open an account if needed (person accounts start from the NPC's holdings, balanced against world). */
export function openAccount(state: GameState, metal: Metal, acct: string): void {
  const book = state.ledger[metal];
  if (acct in book) return;
  let start = 0;
  if (acct.startsWith("person:")) {
    const npc = state.people[acct.slice(7)];
    if (!npc) throw new Error(`ledger: unknown person account ${acct}`);
    start = metal === "silver" ? npc.savings_grains : npc.barley_sila;
  } else if (acct === "player" && metal === "barley") {
    start = state.inventory.filter((l) => l.good === BARLEY).reduce((a, l) => a + l.qty, 0);
  }
  book[acct] = start;
  book.world = (book.world ?? 0) - start;
}

export const BARLEY = "good.barley";

function mirror(state: GameState, metal: Metal, acct: string): void {
  const v = state.ledger[metal][acct];
  if (metal === "silver") {
    if (acct === "player") state.player.silver_grains = v;
    else if (acct === "player_house") state.player.house_silver_grains = v;
    else if (acct.startsWith("person:")) state.people[acct.slice(7)].savings_grains = v;
  } else if (acct.startsWith("person:")) state.people[acct.slice(7)].barley_sila = v;
}

function move(state: GameState, metal: Metal, from: string, to: string, amount: number): void {
  checkAmount(amount);
  openAccount(state, metal, from);
  openAccount(state, metal, to);
  if (amount === 0 || from === to) return;
  state.ledger[metal][from] -= amount;
  state.ledger[metal][to] += amount;
  mirror(state, metal, from);
  mirror(state, metal, to);
}

/** Move silver between accounts (grains). */
export function moveSilver(ctx: Ctx, from: string, to: string, grains: number): void {
  move(ctx.state, "silver", from, to, grains);
}

/** Move barley between accounts (sila). With "player" as an endpoint, call through systems/inventory.ts. */
export function moveBarley(ctx: Ctx, from: string, to: string, sila: number): void {
  move(ctx.state, "barley", from, to, sila);
}

/** Balance of an account (opening it if needed). */
export function balance(state: GameState, metal: Metal, acct: string): number {
  openAccount(state, metal, acct);
  return state.ledger[metal][acct];
}

export const personAcct = (id: string) => `person:${id}`;
export const placeAcct = (id: string) => `place:${id}`;
