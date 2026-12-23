import type { Game, System, WalletApi } from '../core/api';

export const SHEKEL = 180;
export const MINA = 60 * SHEKEL;

/** 32 shekels: 30 in the sealed bag, 2 loose (docs/world/protagonist.md "What he carries"). */
export const START_GRAINS = 32 * SHEKEL;
/** The rest of what he carries, by v1 good id. The seal and the tablets are no trade goods, so have ids of their own. */
export const START_ITEMS: readonly [string, number][] = [
  ['good.tin', 10], ['good.carnelian', 1], ['good.textile', 1],
  ['item.copper_knife', 1], ['item.shawl', 1], ['item.tunic', 1], ['item.sandals', 1], ['item.sleeping_mat', 1],
  ['item.seal', 1], ['tablet.kings_tablet', 1], ['tablet.stage', 9], ['tablet.receipt', 3],
];

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "1 mina 2 shekels 30 grains": silver as it is weighed, leaving out what is nothing. */
export function formatSilver(grains: number): string {
  const g = Math.abs(Math.round(grains));
  const minas = Math.floor(g / MINA), shekels = Math.floor((g % MINA) / SHEKEL), rest = g % SHEKEL;
  const parts: string[] = [];
  if (minas) parts.push(count(minas, 'mina'));
  if (shekels) parts.push(count(shekels, 'shekel'));
  if (rest || !parts.length) parts.push(count(rest, 'grain'));
  return (Math.round(grains) < 0 ? '−' : '') + parts.join(' ');
}

/** His purse and his bag. Silver is whole grains and never less than none. */
export class Wallet implements System, WalletApi {
  readonly name = 'wallet';
  grains = START_GRAINS;
  readonly items = new Map<string, number>(START_ITEMS);
  private game!: Game;

  init(game: Game) {
    this.game = game;
    game.wallet = this;
    game.save.register('wallet',
      () => ({ grains: this.grains, items: [...this.items] }),
      (d) => {
        if (!d) return;
        this.grains = d.grains;
        this.items.clear();
        for (const [id, qty] of d.items) this.items.set(id, qty);
      });
  }

  format(grains: number) { return formatSilver(grains); }

  /** A negative sum takes at most what he has (a fine). */
  add(grains: number, why: string) {
    const delta = Math.max(Math.round(grains), -this.grains);
    if (!delta) return;
    this.grains += delta;
    this.game.events.emit('silver-changed', { grains: this.grains, delta, why });
  }

  pay(grains: number, why: string) {
    const due = Math.round(grains);
    if (!(due >= 0) || due > this.grains) return false;
    this.add(-due, why);
    return true;
  }

  give(item: string, qty: number) { if (qty > 0) this.change(item, qty); }

  take(item: string, qty: number) {
    if (!(qty > 0) || !this.has(item, qty)) return false;
    this.change(item, -qty);
    return true;
  }

  has(item: string, qty = 1) { return (this.items.get(item) ?? 0) >= qty; }

  private change(item: string, delta: number) {
    const qty = (this.items.get(item) ?? 0) + delta;
    if (qty > 0) this.items.set(item, qty); else this.items.delete(item);
    this.game.events.emit('item-changed', { item, qty, delta });
  }
}
