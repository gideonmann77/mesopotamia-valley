import { describe, expect, it } from 'vitest';
import {
  HeatMeter, bandTop, bribePrice, canBribe, classify, isEvading, isHidden, levelOf, pointsFor, rosterFor, searchSeconds,
} from '../src/play/heat-rules';
import type { CrimeEvent } from '../src/core/api';

const at = { x: 0, y: 0, z: 0 };
const crime = (kind: CrimeEvent['kind'], extra: Partial<CrimeEvent> = {}): CrimeEvent => ({ kind, at, ...extra });
const run = (m: HeatMeter, seconds: number, seen = false, fast = false) => {
  for (let i = 0; i < Math.round(seconds * 10); i++) m.update(0.1, seen, fast);
};

describe('points and levels (play.md §5)', () => {
  it('bands', () => {
    const edges: [number, number][] = [[0, 0], [9, 0], [10, 1], [24, 1], [25, 2], [49, 2], [50, 3], [89, 3], [90, 4], [139, 4], [140, 5], [999, 5]];
    for (const [p, l] of edges) expect(levelOf(p), `${p}`).toBe(l);
    expect([1, 2, 3, 4, 5].map(bandTop)).toEqual([24, 49, 89, 139, Infinity]);
  });
  it('fractional points between bands stay in the lower band', () => expect(levelOf(9.9)).toBe(0));
  it('every row of the crime table', () => {
    expect(pointsFor(classify(crime('damage')))).toBe(6);
    expect(pointsFor(classify(crime('shove')))).toBe(4);
    expect(pointsFor(classify(crime('trespass')))).toBe(5);
    expect(pointsFor(classify(crime('theft')), 360)).toBe(20);
    expect(pointsFor(classify(crime('assault')))).toBe(15);
    expect(pointsFor(classify(crime('animal_theft')))).toBe(20);
    expect(pointsFor(classify(crime('boat_theft')))).toBe(20);
    expect(pointsFor(classify(crime('sacrilege')))).toBe(25);
    expect(pointsFor(classify(crime('trespass'), { sacred: true }))).toBe(25);
    expect(pointsFor(classify(crime('theft', { value: 10 }), { sacred: true }), 10)).toBe(40);
    expect(pointsFor(classify(crime('sacrilege', { value: 10 })), 10)).toBe(40);
    expect(pointsFor(classify(crime('evading')))).toBe(8);
    expect(pointsFor(classify(crime('assault'), { victimRole: 'watch' }))).toBe(30);
    expect(pointsFor(classify(crime('assault'), { victimRole: 'soldier' }))).toBe(30);
  });
});

describe('one incident', () => {
  it('only climbs while they still search for him; the clock alone brings it down', () => {
    const m = new HeatMeter(); m.add(15); expect(m.level).toBe(1);
    m.add(-15); expect(m.level).toBe(1); m.add(12); expect(m.level).toBe(1); m.add(5); m.add(-20); expect(m.level).toBe(1);
    run(m, 35 + 31); expect(m.level).toBe(0);
  });
});

describe('holding and cooling', () => {
  it('holds for as long as he is seen', () => {
    const m = new HeatMeter(); m.add(30);
    run(m, 600, true);
    expect(m.points).toBe(30); expect(m.cooling).toBe(0);
  });
  it('searches 25 s + 10 s a level, then drops one level each 30 s to the top of the lower band', () => {
    const m = new HeatMeter(); m.add(60);
    expect(searchSeconds(3)).toBe(55);
    run(m, 55 + 29.5); expect(m.level).toBe(3);
    run(m, 1); expect(m.level).toBe(2); expect(m.points).toBe(49);
    run(m, 30); expect(m.points).toBe(24);
    run(m, 30); expect(m.points).toBe(9); expect(m.level).toBe(0);
    run(m, 30); expect(m.points).toBe(0);
  });
  it('being seen again starts the search over', () => {
    const m = new HeatMeter(); m.add(30);
    run(m, 60); m.update(0.1, true, false); run(m, 74); expect(m.level).toBe(2);
    run(m, 2); expect(m.level).toBe(1);
  });
  it('falls three times as fast once the search is over when hidden or at home', () => {
    const m = new HeatMeter(); m.add(30);
    run(m, 45 + 9.5, false, true); expect(m.level).toBe(2);
    run(m, 1, false, true); expect(m.level).toBe(1);
  });
  it('cooling only rises, 0 to 1, until the level drops', () => {
    const m = new HeatMeter(); m.add(30);
    let last = 0;
    for (let i = 0; i < 740; i++) { m.update(0.1, false, false); expect(m.cooling).toBeGreaterThanOrEqual(last); last = m.cooling; }
    expect(last).toBeGreaterThan(0.95); expect(last).toBeLessThanOrEqual(1);
    run(m, 2); expect(m.cooling).toBeLessThan(0.2);
  });
  it('a fresh crime restarts the search', () => {
    const m = new HeatMeter(); m.add(30); run(m, 70); m.add(1); run(m, 20);
    expect(m.level).toBe(2);
  });
  it('keeps the record until the slate is clean', () => {
    const m = new HeatMeter(); m.witness(crime('theft', { value: 36, victim: 7 }), 11);
    expect(m.record).toHaveLength(1);
    run(m, 35 + 30); expect(m.record).toHaveLength(1);
    run(m, 31); expect(m.record).toHaveLength(0);
  });
  it('survives a save', () => {
    const m = new HeatMeter(); m.witness(crime('assault', { victim: 2 }), 15);
    const n = new HeatMeter(); n.fromJSON(JSON.parse(JSON.stringify(m.toJSON())));
    expect(n.points).toBe(15); expect(n.record).toEqual(m.record);
  });
});

describe('making good', () => {
  const rec = (victim: number) => ({ ...crime('damage', { victim, value: 12 }), offence: 'damage' as const });
  it('strikes out what was paid for, unless men have already been sent', () => {
    const m = new HeatMeter(), of = (v: number) => m.withdraw((r) => r.kind === 'damage' && r.victim === v, () => 6);
    m.witness(rec(1), 6); m.witness(rec(2), 6); expect(m.level).toBe(1);
    expect(of(3)).toBe(false); expect(of(1)).toBe(true); expect([m.level, m.points, m.record.length]).toEqual([0, 6, 1]);
    expect(of(2)).toBe(true); expect([m.points, m.record.length]).toEqual([0, 0]);
    m.witness(rec(1), 6); m.add(30); expect(of(1)).toBe(false);
  });
});

describe('bribes', () => {
  it('20 grains by the square of the level, levels 1 to 3 only', () => {
    expect([1, 2, 3].map(bribePrice)).toEqual([20, 80, 180]);
    const ok = { level: 2, role: 'watch' as const, distance: 2, seizing: false, grains: 80 };
    expect(canBribe(ok)).toBe(true);
    expect(canBribe({ ...ok, level: 0 })).toBe(false);
    expect(canBribe({ ...ok, level: 4, grains: 9999 })).toBe(false);
    expect(canBribe({ ...ok, role: 'soldier' })).toBe(false);
    expect(canBribe({ ...ok, distance: 6 })).toBe(false);
    expect(canBribe({ ...ok, seizing: true })).toBe(false);
    expect(canBribe({ ...ok, grains: 79 })).toBe(false);
  });
});

describe('who comes', () => {
  it('watch at 2 and 3, soldiers at 4 and 5', () => {
    expect(rosterFor(0).count).toBe(0); expect(rosterFor(1).count).toBe(0);
    expect(rosterFor(2)).toMatchObject({ role: 'watch', ahead: 0 });
    expect(rosterFor(2).count).toBeGreaterThanOrEqual(2); expect(rosterFor(2).count).toBeLessThanOrEqual(3);
    expect(rosterFor(3).role).toBe('watch'); expect(rosterFor(3).count).toBeGreaterThanOrEqual(4); expect(rosterFor(3).ahead).toBeGreaterThan(0);
    expect(rosterFor(4).role).toBe('soldier'); expect(rosterFor(4).count).toBeGreaterThanOrEqual(6); expect(rosterFor(4).count).toBeLessThanOrEqual(8);
  });
});

describe('running from the watch', () => {
  const me = { x: 10, z: 0 }, him = { x: 0, z: 0 };
  it('is moving fast and away', () => {
    expect(isEvading(me, { x: 7, z: 0 }, him)).toBe(true);
    expect(isEvading(me, { x: 3, z: 0 }, him)).toBe(false);
    expect(isEvading(me, { x: -7, z: 0 }, him)).toBe(false);
  });
});

it('hidden means cover, not only crouching', () => {
  expect(isHidden(1, false, 1)).toBe(false); expect(isHidden(0.5, true, 1)).toBe(false);
  expect(isHidden(0.5, false, 1)).toBe(true); expect(isHidden(0.25, true, 1)).toBe(true);
  expect(isHidden(0.4, false, 0)).toBe(false); expect(isHidden(0.2, false, 0)).toBe(true);
});
