import { describe, expect, it } from 'vitest';
import {
  FogGrid, SubtitleQueue, orderLeads, pickSpoken, knownRegions, labelPoints, bearingTo, dateLine, groupCrimes, headingOf, markerAlpha, moonName, ordinal,
  phaseOf, placeMarker, quantity, relBearing, readingSeconds, silverToast, wrapPi,
} from '../src/ui/logic';

const DEG = Math.PI / 180;

describe('compass bearings', () => {
  it('yaw 0 is north and yaw grows counter-clockwise (toward west)', () => {
    expect(headingOf(0)).toBeCloseTo(0);
    expect(headingOf(Math.PI / 2)).toBeCloseTo(270 * DEG);   // looking along -X, west
    expect(headingOf(-Math.PI / 2)).toBeCloseTo(90 * DEG);
    expect(headingOf(Math.PI * 5)).toBeCloseTo(Math.PI);
  });
  it('bearings to points: -Z north, +X east, +Z south', () => {
    expect(bearingTo({ x: 0, z: 0 }, { x: 0, z: -5 })).toBeCloseTo(0);
    expect(bearingTo({ x: 0, z: 0 }, { x: 5, z: 0 })).toBeCloseTo(90 * DEG);
    expect(bearingTo({ x: 0, z: 0 }, { x: 0, z: 5 })).toBeCloseTo(180 * DEG);
    expect(bearingTo({ x: 0, z: 0 }, { x: -5, z: 0 })).toBeCloseTo(270 * DEG);
  });
  it('a point along the forward vector is dead ahead at every yaw, and one to the right is positive', () => {
    for (let yaw = -7; yaw < 7; yaw += 0.37) {
      const f = { x: -Math.sin(yaw), z: -Math.cos(yaw) }, r = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      expect(relBearing(yaw, { x: 3, z: 4 }, { x: 3 + f.x * 9, z: 4 + f.z * 9 })).toBeCloseTo(0);
      expect(relBearing(yaw, { x: 3, z: 4 }, { x: 3 + r.x * 9, z: 4 + r.z * 9 })).toBeCloseTo(Math.PI / 2);
    }
  });
  it('wraps to (-pi, pi]', () => {
    expect(wrapPi(3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(wrapPi(-1.5 * Math.PI)).toBeCloseTo(0.5 * Math.PI);
  });
});

describe('street talk over the speakers\' heads', () => {
  const at = (id: number, dist: number, o: object = {}) => ({ id, dist, onScreen: true, hidden: false, ...o });
  it('shows the two nearest who can be seen, and no more', () => {
    expect(pickSpoken([at(1, 9), at(2, 3), at(3, 6)]).map((q) => q.id)).toEqual([2, 3]);
    expect(pickSpoken([at(1, 2, { hidden: true }), at(2, 3, { onScreen: false }), at(3, 13)]).map((q) => q.id)).toEqual([3]);
  });
  it('fades with distance and is gone at fourteen metres', () => {
    const a = (d: number) => pickSpoken([at(1, d)])[0]?.alpha ?? 0;
    expect(a(3)).toBe(1); expect(a(11)).toBeLessThan(a(7)); expect(a(13.5)).toBeGreaterThan(0); expect(a(14)).toBe(0); expect(a(30)).toBe(0);
  });
});

describe('things to do', () => {
  const me = { x: 0, z: 0 }, L = (id: string, kind: any, x?: number) => ({ id, kind, title: id, ...(x === undefined ? {} : { at: { x, y: 0, z: 0 } }) });
  it('puts what is happening and work first, nearest first, then the day, then the rest, one of each place', () => {
    const got = orderLeads([L('far job', 'giver', 200), L('inn b', 'tavern', 90), L('left', 'count'), L('market', 'today'), L('near job', 'giver', 20), L('inn a', 'tavern', 30), L('fight', 'happening', 60), L('board', 'game', 5)], me);
    expect(got.map((q) => q.lead.id)).toEqual(['fight', 'near job', 'far job', 'market', 'board', 'inn a', 'left']);
    expect(got[1]!.dist).toBe(20); expect(got[3]!.dist).toBeNull();
  });
  it('names the five nearest jobs, so that the rest can be seen; and always the one he is going to', () => {
    const all = [...Array.from({ length: 9 }, (_, i) => L(`j${i}`, 'giver', 10 + i)), L('market', 'today')];
    expect(orderLeads(all, me).map((q) => q.lead.id)).toEqual(['j0', 'j1', 'j2', 'j3', 'j4', 'market']);
    expect(orderLeads(all, me, 'j8').map((q) => q.lead.id)).toContain('j8');
  });
  it('leaves out what has gone', () => { expect(orderLeads([{ id: 'x', kind: 'happening', title: 'x', at: () => null }], me)).toEqual([]); });
});

describe('world markers on the screen', () => {
  // clip-space inputs: x, y, w as from viewProjection * position
  const W = 1280, H = 720, M = 40;
  it('a point in front projects to its pixel', () => {
    const p = placeMarker(0, 0, 10, W, H, M);
    expect(p).toMatchObject({ x: 640, y: 360, off: false });
    const q = placeMarker(5, 5, 10, W, H, M);
    expect(q.x).toBeCloseTo(960); expect(q.y).toBeCloseTo(180);
  });
  it('a point beyond the right edge is clamped there with the arrow pointing right', () => {
    const p = placeMarker(30, 0, 10, W, H, M);
    expect(p.off).toBe(true);
    expect(p.x).toBeCloseTo(W - M); expect(p.y).toBeCloseTo(360); expect(p.angle).toBeCloseTo(0);
  });
  it('a point behind and to the left goes to the left edge, not mirrored to the right', () => {
    const p = placeMarker(-8, 0, -10, W, H, M);
    expect(p.off).toBe(true); expect(p.x).toBeCloseTo(M);
  });
  it('stays inside the margins from any direction', () => {
    for (let a = 0; a < 6.3; a += 0.1) for (const w of [-5, 5]) {
      const p = placeMarker(Math.cos(a) * 60, Math.sin(a) * 60, w, W, H, M);
      expect(p.x).toBeGreaterThanOrEqual(M - 1e-6); expect(p.x).toBeLessThanOrEqual(W - M + 1e-6);
      expect(p.y).toBeGreaterThanOrEqual(M - 1e-6); expect(p.y).toBeLessThanOrEqual(H - M + 1e-6);
    }
  });
  it('hides close up, fades with distance; the objective never fades out', () => {
    expect(markerAlpha('giver', 1)).toBe(0);
    expect(markerAlpha('giver', 20)).toBe(1);
    expect(markerAlpha('giver', 500)).toBe(0);
    expect(markerAlpha('objective', 1500)).toBeGreaterThan(0.6);
  });
});

describe('subtitles', () => {
  it('shows at most three lines and drops the oldest', () => {
    const q = new SubtitleQueue();
    for (const t of ['one', 'two', 'three', 'four']) q.push('A', t, 5, 0);
    expect(q.at(0).map((l) => l.text)).toEqual(['two', 'three', 'four']);
  });
  it('hands out a new array for a new line, so that a fourth is drawn at once', () => {
    const q = new SubtitleQueue();
    for (const t of ['one', 'two', 'three']) q.push('A', t, 5, 0);
    const seen = q.at(0); expect(q.at(1)).toBe(seen);
    q.push('A', 'four', 5, 1); expect(q.at(1)).not.toBe(seen); expect(seen.map((l) => l.text)).toEqual(['one', 'two', 'three']);
  });
  it('expires lines on their own time; repeating a line refreshes it', () => {
    const q = new SubtitleQueue();
    q.push('A', 'short', 2, 0); q.push('B', 'long', 6, 0);
    expect(q.at(3).map((l) => l.text)).toEqual(['long']);
    q.push('B', 'long', 6, 3);
    expect(q.at(8.9)).toHaveLength(1);
    expect(q.at(9.1)).toHaveLength(0);
  });
  it('gives longer lines longer, within bounds', () => {
    expect(readingSeconds('Hey!')).toBeGreaterThanOrEqual(1.8);
    expect(readingSeconds('x'.repeat(100))).toBeGreaterThan(readingSeconds('x'.repeat(40)));
    expect(readingSeconds('x'.repeat(2000))).toBeLessThanOrEqual(9);
  });
});

describe('fog of war', () => {
  it('reveals a disc around the player and nothing else', () => {
    const f = new FogGrid(1500);
    expect(f.seen(0, 0)).toBe(false);
    expect(f.reveal(100, -200, 60)).toBe(true);
    expect(f.seen(100, -200)).toBe(true); expect(f.seen(150, -200)).toBe(true); expect(f.seen(200, -200)).toBe(false);
    expect(f.reveal(100, -200, 60)).toBe(false); // nothing new
  });
  it('is safe at and beyond the edge of the world', () => {
    const f = new FogGrid(1500);
    f.reveal(1499, 1499, 60); f.reveal(9999, 0, 60);
    expect(f.seen(1499, 1499)).toBe(true); expect(f.seen(9999, 0)).toBe(false); expect(f.seen(-1499, 1499)).toBe(false);
  });
  it('survives a save', () => {
    const f = new FogGrid(1500); f.reveal(10, 20, 60); f.reveal(-700, 900, 60);
    const g = new FogGrid(1500);
    expect(g.load(JSON.parse(JSON.stringify(f.save())))).toBe(true);
    expect([...g.bits]).toEqual([...f.bits]);
    expect(new FogGrid(400).load(f.save())).toBe(false); // another world size: ignored
  });
});

describe('district names on the map', () => {
  const box = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
  it('stand in the district’s own ground, not in one that lies inside it', () => {
    const at = labelPoints([{ id: 'fields', outline: box(-1000, -1000, 1000, 1000) }, { id: 'city', outline: box(-300, -300, 300, 300) }], 1000);
    const f = at.get('fields')!, c = at.get('city')!;
    expect(Math.max(Math.abs(f.x), Math.abs(f.z))).toBeGreaterThan(400);
    expect(Math.hypot(c.x, c.z)).toBeLessThan(60);
  });
});

describe('which districts have a name on the map', () => {
  const at = new Map([['old', { x: 0, z: 0 }], ['far', { x: 400, z: 0 }], ['farther', { x: 900, z: 0 }]]);
  it('those he has been in, and those seen from a high place; no others', () => {
    const f = new FogGrid(1500), been = new Set(['old']);
    expect([...knownRegions(at, f, been)]).toEqual(['old']);
    f.reveal(300, 0, 280);
    expect([...knownRegions(at, f, been)]).toEqual(['old', 'far']);
    const again = new FogGrid(1500); again.load(JSON.parse(JSON.stringify(f.save())));
    expect([...knownRegions(at, again, been)]).toEqual(['old', 'far']);
  });
});

describe('words', () => {
  it('dates', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 30].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '30th']);
    expect(dateLine(8, 3)).toBe('3rd of Araḫsamnu');
    expect(dateLine(1, 1)).toBe('1st of Nisannu');
  });
  it('phases of day and moon', () => {
    expect([0, 5.6, 9, 12.5, 15, 18.7, 21].map(phaseOf)).toEqual(['night', 'dawn', null, 'noon', null, 'dusk', 'night']);
    expect(moonName(1.2)).toBe('new crescent'); expect(moonName(5)).toBe('waxing moon'); expect(moonName(14.8)).toBe('full moon');
    expect(moonName(20)).toBe('waning moon'); expect(moonName(29)).toBe('dark of the moon');
  });
  it('silver goes through the wallet’s own formatting, signed', () => {
    const fmt = (g: number) => `${g} grains`;
    expect(silverToast(12, 'sold dates', fmt)).toBe('+ 12 grains · sold dates');
    expect(silverToast(-40, '', fmt)).toBe('− 40 grains');
  });
  it('quantities in the good’s own unit', () => {
    expect([quantity(3, 'count'), quantity(1, 'mina'), quantity(2, 'mina'), quantity(60, 'sila'), quantity(2.5)]).toEqual(['3', '1 mina', '2 minas', '60 sila', '2.5']);
  });
  it('groups crimes for the judgment', () => {
    const at = { x: 0, y: 0, z: 0 };
    expect(groupCrimes([
      { kind: 'theft', at, what: 'a jar of sesame oil', value: 36 }, { kind: 'shove', at }, { kind: 'shove', at },
      { kind: 'theft', at, what: 'a jar of sesame oil', value: 36 },
    ])).toEqual([
      { text: 'Theft: a jar of sesame oil', count: 2, value: 72 }, { text: 'Shoving a man down', count: 2, value: 0 },
    ]);
  });
});
