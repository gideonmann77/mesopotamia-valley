import { describe, expect, it } from 'vitest';
import { Wallet, formatSilver, START_ITEMS } from '../src/play/wallet';
import { v1 } from '../tools/convert-content';
import { fakeGame } from './play-fake';

const boot = () => { const f = fakeGame(); const w = new Wallet(); w.init(f.game); return { ...f, w }; };

describe('formatSilver', () => {
  it.each([
    [0, '0 grains'], [1, '1 grain'], [30, '30 grains'], [180, '1 shekel'], [181, '1 shekel 1 grain'],
    [390, '2 shekels 30 grains'], [5760, '32 shekels'], [10800, '1 mina'], [10980, '1 mina 1 shekel'],
    [21600 + 360 + 5, '2 minas 2 shekels 5 grains'], [-390, '−2 shekels 30 grains'], [12.4, '12 grains'],
  ])('%d → %s', (g, s) => expect(formatSilver(g)).toBe(s));
});

describe('wallet', () => {
  it('starts with what the protagonist carries, without announcing it', () => {
    const { w, log, game } = boot();
    expect(game.wallet).toBe(w);
    const start = v1('scenario').start;
    expect(w.grains).toBe(start.silver_grains);
    expect(w.grains).toBe(32 * 180);
    for (const g of start.goods) expect(w.items.get(g.good), g.good).toBe(g.qty);
    for (const g of start.garments) expect(w.has(g), g).toBe(true);
    expect(w.has('good.tin', 10)).toBe(true);
    for (const id of ['item.seal', 'tablet.kings_tablet', 'tablet.stage']) expect(w.has(id), id).toBe(true);
    expect(w.items.get('tablet.stage')).toBe(9);
    expect(log).toEqual([]);
    expect(START_ITEMS.length).toBe(w.items.size);
  });
  it('pays only what he has', () => {
    const { w, log } = boot();
    expect(w.pay(60, 'bread')).toBe(true);
    expect(w.grains).toBe(5700);
    expect(log).toEqual([{ type: 'silver-changed', e: { grains: 5700, delta: -60, why: 'bread' } }]);
    expect(w.pay(5701, 'an ox')).toBe(false);
    expect(w.pay(-5, 'trick')).toBe(false);
    expect(w.grains).toBe(5700);
    expect(log.length).toBe(1);
  });
  it('adds whole grains and never goes below nothing', () => {
    const { w, log } = boot();
    w.add(10.6, 'wages');
    expect(w.grains).toBe(5771);
    w.add(0, 'nothing');
    expect(log.length).toBe(1);
    w.add(-99999, 'fine');
    expect(w.grains).toBe(0);
    expect(log[1]!.e.delta).toBe(-5771);
  });
  it('gives and takes goods', () => {
    const { w, log } = boot();
    w.give('good.dates', 30);
    expect(w.has('good.dates', 30)).toBe(true);
    expect(w.take('good.dates', 31)).toBe(false);
    expect(w.take('good.dates', 30)).toBe(true);
    expect(w.items.has('good.dates')).toBe(false);
    expect(w.has('good.dates')).toBe(false);
    expect(w.take('good.dates', 1)).toBe(false);
    w.give('good.dates', -3);
    expect(w.items.has('good.dates')).toBe(false);
    expect(log.map((l) => l.e)).toEqual([{ item: 'good.dates', qty: 30, delta: 30 }, { item: 'good.dates', qty: 0, delta: -30 }]);
  });
  it('saves and loads', () => {
    const a = boot();
    a.w.pay(760, 'x'); a.w.give('good.wool', 2); a.w.take('good.tin', 10);
    const data = JSON.parse(JSON.stringify(a.saved.get('wallet')!.save()));
    const b = boot();
    b.saved.get('wallet')!.load(data);
    expect(b.w.grains).toBe(5000);
    expect(b.w.items.get('good.wool')).toBe(2);
    expect(b.w.has('good.tin')).toBe(false);
    b.saved.get('wallet')!.load(null);
    expect(b.w.grains).toBe(5000);
  });
});
