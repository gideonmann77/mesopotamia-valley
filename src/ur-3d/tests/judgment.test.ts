import { describe, expect, it } from 'vitest';
import type { PenaltyData } from '../src/core/api';
import { judge, summarise, type Charge, type Purse } from '../src/play/judgment-rules';

const SH = 180;
const rich: Purse = { grains: 100 * SH, goods: [] };
const c = (x: Partial<Charge> & Pick<Charge, 'offence'>): Charge => ({ value: 0, victimClass: 'muskenum', superior: false, ...x });

describe('the law\'s price for each thing', () => {
  const due = (x: Partial<Charge> & Pick<Charge, 'offence'>) => judge([c(x)], rich).lines[0]!.due;
  it('theft: threefold', () => expect(due({ offence: 'theft', value: 100 })).toBe(300));
  it('damage: made good', () => expect(due({ offence: 'damage', value: 12 })).toBe(12));
  it('a shove: no law', () => expect(due({ offence: 'shove' })).toBe(0));
  it('a blow by the class of the victim: 10, 5, 2 shekels', () => {
    expect(due({ offence: 'strike', victimClass: 'awilum' })).toBe(10 * SH);
    expect(due({ offence: 'strike', victimClass: 'muskenum' })).toBe(5 * SH);
    expect(due({ offence: 'strike', victimClass: 'wardum' })).toBe(2 * SH);
    expect(due({ offence: 'strike_watch', victimClass: 'muskenum' })).toBe(5 * SH);
  });
  it('a blow to a superior: sixty lashes, once, besides the silver', () => {
    const j = judge([c({ offence: 'strike', victimClass: 'awilum', superior: true }), c({ offence: 'strike', victimClass: 'awilum', superior: true })], rich);
    expect(j.lashes).toBe(60); expect(j.total).toBe(20 * SH);
  });
  it('animals and boats: threefold for temple or palace, their worth for a commoner', () => {
    expect(due({ offence: 'animal_theft', value: 2700, institution: true })).toBe(8100);
    expect(due({ offence: 'animal_theft', value: 2700 })).toBe(2700);
    expect(due({ offence: 'boat_theft', value: 500 })).toBe(500);
  });
  it('trespass 2 shekels, sacrilege 10, running 1', () => {
    expect(due({ offence: 'trespass' })).toBe(2 * SH);
    expect(due({ offence: 'sacrilege' })).toBe(10 * SH);
    expect(due({ offence: 'evading' })).toBe(SH);
  });
  it('stealing from a temple: every grain he has and a month of labour, goods left alone', () => {
    const j = judge([c({ offence: 'temple_theft', value: 5 })], { grains: 777, goods: [{ id: 'good.tin', qty: 2, price: 720 }] });
    expect(j.fromPurse).toBe(777); expect(j.labourDays).toBe(30); expect(j.confiscated).toEqual([]);
  });
  it('every line cites something', () => {
    for (const o of ['theft', 'temple_theft', 'damage', 'strike', 'strike_watch', 'animal_theft', 'boat_theft', 'trespass', 'sacrilege', 'evading', 'smuggling'] as const)
      expect(judge([c({ offence: o, value: 10 })], rich).lines[0]!.law.length).toBeGreaterThan(0);
  });
  it('separates restitution to the wronged from fines', () => {
    const j = judge([c({ offence: 'theft', value: 10 }), c({ offence: 'trespass' })], rich);
    expect(j.restitution).toBe(30); expect(j.finesGrains).toBe(360); expect(j.total).toBe(390);
  });
});

describe('purse, then goods, then labour', () => {
  const theft = (value: number) => [c({ offence: 'theft', value })];
  it('the purse alone', () => {
    const j = judge(theft(100), { grains: 500, goods: [{ id: 'good.tin', qty: 1, price: 720 }] });
    expect(j).toMatchObject({ fromPurse: 300, confiscated: [], labourDays: 0, change: 0 });
  });
  it('then goods, the dearest first, with the difference weighed back', () => {
    const j = judge(theft(300), { grains: 100, goods: [{ id: 'cheap', qty: 50, price: 2 }, { id: 'good.tin', qty: 3, price: 720 }] });
    expect(j.fromPurse).toBe(100);
    expect(j.confiscated).toEqual([{ id: 'good.tin', qty: 2, value: 1440 }]);
    expect(j.change).toBe(1440 - 800); expect(j.labourDays).toBe(0);
  });
  it('the remainder at 6 grains a day', () => {
    const j = judge(theft(20), { grains: 10, goods: [{ id: 'a', qty: 1, price: 25 }] });
    expect(j.unpaid).toBe(25); expect(j.labourDays).toBe(5);
  });
  it('never more than 30 days', () => {
    expect(judge(theft(99999), { grains: 0, goods: [] }).labourDays).toBe(30);
    expect(judge([c({ offence: 'temple_theft' }), ...theft(99999)], { grains: 0, goods: [] }).labourDays).toBe(30);
  });
  it('ignores worthless goods and does not touch what it was given', () => {
    const purse = { grains: 0, goods: [{ id: 'letter', qty: 9, price: 0 }] };
    const copy = structuredClone(purse);
    expect(judge(theft(1), purse).confiscated).toEqual([]); expect(purse).toEqual(copy);
  });
  it('nothing charged, nothing due', () => expect(judge([], rich)).toMatchObject({ total: 0, labourDays: 0, lashes: 0 }));
});

it('summarises like charges together', () => {
  const j = judge([c({ offence: 'theft', value: 10 }), c({ offence: 'theft', value: 20 }), c({ offence: 'evading' })], rich);
  const s = summarise(j.lines);
  expect(s).toHaveLength(2); expect(s[0]).toMatchObject({ count: 2, due: 90 });
});

describe('the content\'s tariff', () => {
  const base = { title: '', law: 'x', mark: 'attested', gameMark: 'invented' } as const;
  const tariff: PenaltyData[] = [
    { ...base, id: 'a', crimes: ['theft'], basis: 'value', multiple: 5, ref: 'LH 8' },
    { ...base, id: 'b', crimes: ['theft'], basis: 'all_silver', owner: 'temple', labourDays: 30 },
    { ...base, id: 'c', crimes: ['assault'], basis: 'fixed', grains: 42, victim: 'wardum' },
    { ...base, id: 'd', crimes: ['assault'], basis: 'fixed', grains: 0, victim: 'superior', lashes: 60 },
  ];
  const one = (x: Partial<Charge> & Pick<Charge, 'offence'>) => judge([c(x)], rich, tariff);
  it('sets the amounts where it has a line, by victim and owner', () => {
    expect(one({ offence: 'theft', value: 10 }).lines[0]).toMatchObject({ due: 50, law: 'LH 8: x' });
    expect(one({ offence: 'temple_theft', value: 10 })).toMatchObject({ total: 0, fromPurse: rich.grains, labourDays: 30 });
    expect(one({ offence: 'strike', victimClass: 'wardum' }).total).toBe(42);
    expect(one({ offence: 'strike', superior: true }).lashes).toBe(60);
  });
  it('falls back to its own where it has none', () => {
    expect(one({ offence: 'strike', victimClass: 'awilum' }).total).toBe(1800);
    expect(one({ offence: 'evading' }).total).toBe(180);
  });
});
