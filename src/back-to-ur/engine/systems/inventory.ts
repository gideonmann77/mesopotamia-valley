// Goods lots of the player (docs/engine/README.md §6, §8.5, §8.6). Helpers only (no actions).
// Every change to a barley lot goes through the ledger (account "player").

import { MOMENTS_PER_DAY } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { nextId } from "../context.ts";
import type { GameState, Lot, LotWhere } from "../types/state.ts";
import { BARLEY, moveBarley, openAccount } from "./ledger.ts";

const today = (s: GameState) => Math.floor(s.t / MOMENTS_PER_DAY);

/** Lots of a good at the given locations that are free to use (not pledged), oldest first. */
export function freeLots(state: GameState, good: string, wheres: LotWhere[]): Lot[] {
  return state.inventory
    .filter((l) => l.good === good && wheres.includes(l.where) && !l.pledged_to && l.qty > 0)
    .sort((a, b) => a.acquired_day - b.acquired_day || Number(a.lot.slice(4)) - Number(b.lot.slice(4)));
}

export function countGoods(state: GameState, good: string, wheres: LotWhere[]): number {
  return freeLots(state, good, wheres).reduce((a, l) => a + l.qty, 0);
}

/** Add a new lot acquired today. For barley, `from` is the ledger account it comes from. */
export function addGoods(ctx: Ctx, good: string, qty: number, where: LotWhere, from: string, extra: Partial<Lot> = {}): Lot {
  if (!Number.isSafeInteger(qty) || qty <= 0) throw new Error(`addGoods: bad qty ${qty}`);
  if (good === BARLEY) {
    openAccount(ctx.state, "barley", "player");
    moveBarley(ctx, from, "player", qty);
  }
  const lot: Lot = { lot: nextId(ctx.state, "lot"), good, qty, where, acquired_day: today(ctx.state), ...extra };
  ctx.state.inventory.push(lot);
  return lot;
}

/** Take `qty` units out of one lot (destroyed, sold, eaten...). For barley, `to` is the ledger account. */
export function takeFromLot(ctx: Ctx, lot: Lot, qty: number, to: string): void {
  if (!Number.isSafeInteger(qty) || qty < 0 || qty > lot.qty) throw new Error(`takeFromLot: bad qty ${qty} of ${lot.lot}`);
  if (qty === 0) return;
  if (lot.good === BARLEY) {
    openAccount(ctx.state, "barley", "player");
    moveBarley(ctx, "player", to, qty);
  }
  lot.qty -= qty;
  if (lot.qty === 0) ctx.state.inventory = ctx.state.inventory.filter((l) => l !== lot);
}

/** Remove `qty` of a good from free lots at the given locations, oldest first. Throws if short (check first). */
export function removeGoods(ctx: Ctx, good: string, qty: number, wheres: LotWhere[], to: string): void {
  let left = qty;
  for (const lot of freeLots(ctx.state, good, wheres)) {
    if (left === 0) break;
    const n = Math.min(left, lot.qty);
    takeFromLot(ctx, lot, n, to);
    left -= n;
  }
  if (left > 0) throw new Error(`removeGoods: short of ${good} by ${left}`);
}

/** Move `qty` units of a lot to another location (split keeps the acquisition day). No ledger move. */
export function relocateLot(ctx: Ctx, lot: Lot, qty: number, where: LotWhere): Lot {
  if (!Number.isSafeInteger(qty) || qty <= 0 || qty > lot.qty) throw new Error(`relocateLot: bad qty ${qty}`);
  if (qty === lot.qty) {
    lot.where = where;
    return lot;
  }
  lot.qty -= qty;
  const part: Lot = { ...lot, lot: nextId(ctx.state, "lot"), qty, where };
  ctx.state.inventory.push(part);
  return part;
}

export const findLot = (state: GameState, id: string): Lot | undefined => state.inventory.find((l) => l.lot === id);
