import { describe, expect, it, vi } from 'vitest';
import type { Building, WaterBody } from '../src/core/api';
import { createEventBus } from '../src/core/events';
import { rng } from '../src/core/rng';
import { alight, bustle, dusk, levels, night, rates, sellerCry, siteSound, type Scene } from '../src/audio/ambience';
import { ad, hump, loopify } from '../src/audio/dsp';
import { BAR, chaseBar, MODES, moodAt, phrase, pitchOf, tensionOf, TONIC } from '../src/audio/music';
import { airCutoff, attenuation, nearestWater, pickVoice, placeOf, RateLimit, SpeechDedupe } from '../src/audio/spatial';
import { AudioSystem, breakSound, syllables, wantsAudio } from '../src/audio/system';
import { RECIPES } from '../src/audio/recipes';

const house = (o: Partial<Building> = {}): Building => ({ id: 0, kind: 'house', district: 'd', x: 0, z: 0, hx: 6, hz: 5, rot: 0, baseY: 0, height: 3.5, storeys: 1, doors: [], seed: 1, access: 'private', court: { ox: 0, oz: 0, hx: 2, hz: 2 }, ...o });
const scene = (o: Partial<Scene> = {}): Scene => ({ ear: { x: 0, y: 1.6, z: 0 }, hour: 10, place: { space: 'lane', enclosure: 0.5, density: 0.7 }, kind: 'quarter', up: 0, crowd: 10, water: null, marsh: null, sites: [], fires: [], sellers: [], houses: [], schools: [], quays: [], animals: [], temple: { x: 0, y: 15, z: 0 }, tension: 0, ...o });

describe('envelopes', () => {
  it('rise and fall', () => {
    expect(ad(-1, 0.1, 1)).toBe(0); expect(ad(0.05, 0.1, 1)).toBeCloseTo(0.5); expect(ad(0.1, 0.1, 1)).toBeCloseTo(1); expect(ad(1.1, 0.1, 1)).toBeCloseTo(0.001, 3);
    expect(hump(0, 1, 0.1, 0.1)).toBe(0); expect(hump(0.5, 1, 0.1, 0.1)).toBe(1); expect(hump(1, 1, 0.1, 0.1)).toBe(0);
  });
  it('a loop starts where it ends', () => {
    const x = Float32Array.from({ length: 1000 }, (_, i) => i / 1000), o = loopify(x, 100, 1);
    expect(o.length).toBe(900); expect(o[0]).toBeCloseTo(x[900]!, 5);
  });
});

describe('distance', () => {
  it('falls steadily from full to nothing', () => {
    let last = 1.0001;
    expect(attenuation(1, 3, 40)).toBe(1);
    for (let d = 3; d <= 40; d += 0.5) { const g = attenuation(d, 3, 40); expect(g).toBeLessThanOrEqual(last); last = g; }
    expect(attenuation(40, 3, 40)).toBe(0); expect(attenuation(NaN, 3, 40)).toBe(0);
  });
  it('dulls with distance and behind walls', () => { expect(airCutoff(100, false)).toBeLessThan(airCutoff(5, false)); expect(airCutoff(5, true)).toBeLessThan(1500); });
});

describe('where the listener is', () => {
  it('tells court, room, roof, lane and field apart', () => {
    const h = house();
    expect(placeOf(0, 1.6, 0, [h]).space).toBe('court');
    expect(placeOf(5, 1.6, 4, [h]).space).toBe('room');
    expect(placeOf(5, 5.1, 4, [h]).space).toBe('roof');
    const lane = placeOf(7.2, 1.6, 0, [h, house({ x: 14.4 })]);
    expect(lane.space).toBe('lane');
    const field = placeOf(0, 1.6, 0, []);
    expect(field.space).toBe('open'); expect(field.enclosure).toBeLessThan(lane.enclosure);
  });
  it('finds the nearest water', () => {
    const w = (x: number, kind: WaterBody['kind']): WaterBody => ({ id: kind, kind, level: -1, depth: 2, outline: [{ x, z: -50 }, { x: x + 10, z: -50 }, { x: x + 10, z: 50 }, { x, z: 50 }] });
    expect(nearestWater(0, 0, [w(20, 'canal'), w(40, 'river')])).toMatchObject({ x: 20, d: 20, y: -1 });
    expect(nearestWater(0, 0, [w(20, 'canal'), w(40, 'river')], ['river'])!.d).toBe(40);
    expect(nearestWater(25, 0, [w(20, 'canal')])!.d).toBe(0);
    expect(nearestWater(0, 0, [])).toBeNull();
  });
});

describe('limits', () => {
  it('lets a name through once per gap', () => {
    const r = new RateLimit(); let n = 0;
    for (let i = 0; i < 1000; i++) if (r.allow('a', i / 1000, 0.1)) n++;
    expect(n).toBe(10); expect(r.allow('b', 0.999, 0.1)).toBe(true);
  });
  it('voices one line once, and two people at once', () => {
    const d = new SpeechDedupe();
    expect(d.claim(1, 0, 0)).toBe(true); expect(d.claim(1.01, 0.3, 0, 7)).toBe(false);
    expect(d.claim(1, 9, 0, 8)).toBe(true); expect(d.claim(1.1, 9, 0, 8)).toBe(false); expect(d.claim(1.1, 9.5, 0, 9)).toBe(true);
    expect(d.claim(2, 0, 0, 7)).toBe(true);
  });
  it('takes a free voice, then the least important one, or none', () => {
    const s = (busy: boolean, prio: number, gainNow: number) => ({ busy, prio, gainNow });
    expect(pickVoice([s(true, 5, 1), s(false, 0, 0)], 1, 1)).toBe(1);
    expect(pickVoice([s(true, 5, 1), s(true, 2, 0.1), s(true, 2, 0.9)], 5, 1)).toBe(1);
    expect(pickVoice([s(true, 9, 1)], 1, 1)).toBe(-1);
  });
});

describe('the day', () => {
  it('is busy in the morning, slack at noon, quiet at night', () => {
    expect(bustle(9)).toBeGreaterThan(0.9); expect(bustle(13)).toBeLessThan(0.75); expect(bustle(1)).toBeLessThan(0.05);
    expect(night(0)).toBe(1); expect(night(12)).toBe(0); expect(dusk(18.7)).toBe(1);
    for (let h = 0; h < 24; h += 0.1) { expect(bustle(h)).toBeGreaterThanOrEqual(0); expect(bustle(h)).toBeLessThanOrEqual(1); }
  });
  it('puts crickets in the fields at night and people in the streets by day', () => {
    expect(levels(scene({ kind: 'fields', hour: 23 })).crickets).toBe(1); expect(levels(scene({ hour: 12 })).crickets).toBe(0);
    expect(levels(scene()).city).toBeGreaterThan(levels(scene({ hour: 2 })).city * 5);
  });
  it('sounds only what has a source', () => {
    const at = (s: Scene, n: string) => rates(s).find((r) => r[0] === n)![1];
    expect(at(scene(), 'frog')).toBe(0); expect(at(scene({ hour: 23, marsh: { at: { x: 0, y: 0, z: 0 }, d: 5 } }), 'frog')).toBeGreaterThan(0.5);
    expect(at(scene(), 'school_chant')).toBe(0);
    for (const [n] of rates(scene())) expect(RECIPES[n], n).toBeTruthy();
    for (const w of ['copper smith', 'demolition gang', 'boat caulker', 'loom', 'quern']) expect(RECIPES[siteSound(w)!], w).toBeTruthy();
    // Words the city plan really uses.
    expect(siteSound('demolition')).toBe('pick'); expect(siteSound('plough')).toBe('ox'); expect(siteSound('court')).toBeNull(); expect(siteSound('doorkeeper')).toBeNull();
    expect(sellerCry('onions')).toBeNull(); expect(sellerCry('dates')).toBe('cry_dates');
    expect(siteSound('scribe')).toBeNull(); expect(sellerCry('fish')).toBe('cry_fish'); expect(sellerCry(undefined)).toBeNull();
  });
});

describe('fires', () => {
  it('house ovens burn at meal times and only some of them, bakeries before dawn, kilns always', () => {
    const lit = (h: number) => Array.from({ length: 200 }, (_, i) => alight('court', 'oven' + i, h)).filter(Boolean).length;
    expect(lit(12)).toBe(0); expect(lit(2)).toBe(0); expect(lit(7)).toBeGreaterThan(50); expect(lit(7)).toBeLessThan(130);
    expect(alight('bakery', 'b', 4)).toBe(true); expect(alight('bakery', 'b', 20)).toBe(false); expect(alight('brick_kiln', 'k', 2)).toBe(true); expect(alight('camp', 'c', 22)).toBe(true);
  });
});

describe('music', () => {
  it('uses pure fifths and octaves', () => {
    expect(pitchOf('embubum', 7)).toBeCloseTo(TONIC * 2); expect(pitchOf('kitmum', 4)).toBeCloseTo(TONIC * 1.5);
    for (const m of Object.values(MODES)) expect([...m].sort((a, b) => a - b)).toEqual([...m]);
  });
  it('writes short phrases in order, ending on the tonic', () => {
    for (let i = 0; i < 40; i++) {
      const p = phrase(rng(i), (['dawn', 'dusk', 'precinct', 'night'] as const)[i % 4]!), strings = p.filter((n) => n.inst === 'lyre');
      expect(p.every((n, j) => !j || n.t >= p[j - 1]!.t)).toBe(true);
      expect(p.at(-1)!.t).toBeLessThan(40); expect(strings.length).toBeGreaterThan(10);
      expect(Math.log2(strings.at(-1)!.f / TONIC) % 1).toBeCloseTo(0);
    }
  });
  it('drives harder as tension rises and is silent without it', () => {
    const n = (t: number) => chaseBar(rng(1), t, 0).length;
    expect(n(0)).toBe(0); expect(n(0.2)).toBeGreaterThan(0); expect(n(0.6)).toBeGreaterThan(n(0.2)); expect(n(1)).toBeGreaterThan(n(0.6));
    expect(chaseBar(rng(1), 1, 1).every((x) => x.t < BAR)).toBe(true);
    expect([0, 1, 2, 3, 4, 5].map(tensionOf)).toEqual([...new Set([0, 1, 2, 3, 4, 5].map(tensionOf))].sort((a, b) => a - b));
    expect(tensionOf(NaN)).toBe(0); expect(moodAt(12, false)).toBeNull();
  });
});

describe('the system with no sound device', () => {
  it('is wanted by players, not by tools', () => {
    expect(wantsAudio('', false)).toBe(true); expect(wantsAudio('?tool=1', false)).toBe(false); expect(wantsAudio('', true)).toBe(false);
    expect(wantsAudio('?tool=1&audio=1', true)).toBe(true); expect(wantsAudio('?audio=0', false)).toBe(false);
  });
  it('takes every call and event without a word', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const events = createEventBus(), game: any = { events, settings: { volume: 0.5 }, npcs: { get: () => null }, animals: { all: [] }, player: { position: { x: 0, y: 0, z: 0 } }, city: {} };
    const a = new AudioSystem(); a.init(game);
    expect(game.audio).toBe(a);
    for (let i = 0; i < 5000; i++) a.play('punch', { at: { x: 0, y: 0, z: 0 } });
    a.play('nonsense'); a.play('constructor'); a.voice({ x: 0, y: 0, z: 0 }, { sex: 'f', age: 'old' }, true); a.setMaster(NaN); a.setTension(2);
    const at = { x: 0, y: 0, z: 0 };
    events.emit('footstep', { at, surface: 'dust', loud: 1 }); events.emit('npc-struck', { npc: 1, by: 'player', damage: 5 }); events.emit('npc-spoke', { npc: 1, text: 'Hey!' });
    events.emit('heat-changed', { level: 3, previous: 2 }); events.emit('noise', { at, radius: 5, kind: 'constructor' }); events.emit('silver-changed', { grains: 1, delta: -3, why: '' });
    events.emit('crime-witnessed', { kind: 'theft', at, witness: 2 });
    a.update(0.016); a.dispose();
    expect(err).not.toHaveBeenCalled(); err.mockRestore();
  });
  it('has a sound for whatever breaks, and longer babble for longer lines', () => {
    for (const k of ['jar', 'storage_jar', 'basket', 'table', 'unheard of']) expect(RECIPES[breakSound(k)], k).toBeTruthy();
    expect(syllables('Hey!')).toBeLessThan(syllables('My partner is blaming me for everything, everything.'));
  });
});
