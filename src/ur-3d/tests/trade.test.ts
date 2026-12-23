import { describe, expect, it } from 'vitest';
import { FENCE_RATE, placeFactor, priceOf, saleOffer, seasonFactor, StolenLedger, wants, willDeal } from '../src/play/trade-rules';

const oil = { id: 'good.sesame_oil', price: 288 };

describe('prices', () => {
  it('imports are cheap at the quay and dear in the precinct, within a quarter either way', () => {
    expect(placeFactor('good.sesame_oil', 'harbour')).toBe(0.75);
    expect(placeFactor('good.sesame_oil', 'precinct')).toBe(1.25);
    expect(placeFactor('good.tin', 'quay')).toBe(0.75);
    for (const k of ['harbour', 'quay', 'precinct', 'quarter', 'fields', 'marsh', 'river', 'grove', 'rampart'] as const)
      for (const g of ['good.tin', 'good.dates', 'good.textile', 'item.bread', 'whatever']) {
        expect(placeFactor(g, k)).toBeGreaterThanOrEqual(0.75); expect(placeFactor(g, k)).toBeLessThanOrEqual(1.25);
      }
  });
  it('seasons follow version 1', () => {
    expect(seasonFactor('good.dates', 6)).toBe(0.5);
    expect(seasonFactor('good.sesame_oil', 11)).toBe(1.2);
    expect(seasonFactor('good.tin', 3)).toBe(1);
  });
  it('content overrides the built-in rules', () => {
    expect(priceOf({ ...oil, season: Array(12).fill(2) }, { kind: 'quarter', id: 'q' }, 1, 'buy')).toBe(576);
    const q = { kind: 'quarter', id: 'q' } as const;
    expect(priceOf({ ...oil, where: ['q'] }, q, 1, 'buy')).toBe(230);
    expect(priceOf({ ...oil, wanted: ['q'] }, q, 1, 'buy')).toBe(346);
    expect(priceOf({ ...oil, where: ['q'], wanted: ['q'] }, q, 1, 'buy')).toBe(288);
  });
  it('carrying oil from the quay to the precinct pays; turning it round on the spot does not', () => {
    const buyQuay = priceOf(oil, { kind: 'harbour', id: 'h' }, 8, 'buy');
    expect(priceOf(oil, { kind: 'precinct', id: 'p' }, 8, 'sell')).toBeGreaterThan(buyQuay * 1.2);
    expect(priceOf(oil, { kind: 'harbour', id: 'h' }, 8, 'sell')).toBeLessThan(buyQuay);
  });
  it('is never less than a grain', () => expect(priceOf({ id: 'x', price: 0.1 }, null, 1, 'sell')).toBe(1));
});

describe('stolen goods', () => {
  it('counts what is stolen among what is carried', () => {
    const l = new StolenLedger(); l.add('good.tin', 2);
    expect(l.clean('good.tin', 5)).toBe(3); expect(l.stolen('good.tin', 5)).toBe(2);
    expect(l.stolen('good.tin', 1)).toBe(1);
    l.remove('good.tin', 1); expect(l.stolen('good.tin', 5)).toBe(1);
    const m = new StolenLedger(); m.fromJSON(JSON.parse(JSON.stringify(l.toJSON()))); expect(m.stolen('good.tin', 5)).toBe(1);
  });
  it('sell only to the fence, at two fifths; honest buyers take only the clean', () => {
    expect(FENCE_RATE).toBe(0.4);
    expect(saleOffer({ price: 100, clean: 0, stolen: 2, fence: false, wants: true, soldToday: 0 })).toBeNull();
    expect(saleOffer({ price: 100, clean: 0, stolen: 2, fence: true, wants: false, soldToday: 0 })).toEqual({ unit: 40, stolen: true, max: 2 });
    expect(saleOffer({ price: 100, clean: 1, stolen: 2, fence: false, wants: true, soldToday: 0 })).toEqual({ unit: 100, stolen: false, max: 1 });
  });
  it('a buyer pays less for each one more that day, never under half', () => {
    const at = (soldToday: number) => saleOffer({ price: 100, clean: 9, stolen: 0, fence: false, wants: true, soldToday })!.unit;
    expect(at(1)).toBe(96); expect(at(100)).toBe(50);
  });
});

describe('who deals', () => {
  it('nobody who hates him', () => { expect(willDeal(-41)).toBe(false); expect(willDeal(-40)).toBe(true); });
  it('by trade', () => {
    expect(wants('merchant', 'good.tin')).toBe(true); expect(wants('alewife', 'good.barley')).toBe(true);
    expect(wants('alewife', 'good.tin')).toBe(false); expect(wants('child', 'good.tin')).toBe(false);
    expect(wants('priest', 'good.sesame_oil')).toBe(true);
  });
});
