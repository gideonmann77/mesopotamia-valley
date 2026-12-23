import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Looks } from '../src/core/api';
import type { AnimName } from '../src/npc/body/api';
import { ANIMS, isOnce } from '../src/npc/body/anims';
import { parsePeople } from '../src/npc/body/data';
import { dressedBody, hair, headgear, load, type Lod, type Tailor } from '../src/npc/body/garments';
import { assignLevels, levelFor, RULES, type Level } from '../src/npc/body/lod';
import { mainJoint, SLOT, validate, vertCount } from '../src/npc/body/mesh';
import { J, JOINTS, Poser, ROW, type PoseIn, type Variant } from '../src/npc/body/pose';
import { buildSpec, carryMode } from '../src/npc/body/spec';

const file = (readFileSync as unknown as (f: string) => Uint8Array)('public/models/people.bin');
const data = parsePeople(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const names: AnimName[] = ['idle', 'walk', 'run', 'sprint', 'talk', 'shout', 'point', 'work', 'carry_walk', 'carry_idle', 'sit', 'sleep', 'cower', 'stumble', 'down', 'getup', 'punch', 'strike', 'hit', 'climb', 'swim', 'ride', 'pole', 'pray', 'drink', 'wave', 'search', 'grab'];
const DRESS = ['kilt', 'wrap', 'robe', 'fringed_robe', 'shawl_dress', 'tunic', 'loincloth', 'soldier', 'priest'] as const;

describe('looks to build spec', () => {
  it('is the same every time and leaves nothing open', () => {
    const l: Looks = { sex: 'm', age: 'adult' };
    expect(buildSpec(l, 7)).toEqual(buildSpec(l, 7));
    expect(Object.values(buildSpec(l, 7)).every((v) => v !== undefined && !Number.isNaN(v))).toBe(true);
  });
  it('dresses by sex, age and calling', () => {
    for (let s = 0; s < 80; s++) {
      const w = buildSpec({ sex: 'f', age: 'adult' }, s), p = buildSpec({ sex: 'm', age: 'adult', dress: 'priest' }, s), c = buildSpec({ sex: 'm', age: 'child' }, s), o = buildSpec({ sex: 'm', age: 'old', dress: 'robe' }, s);
      expect(w.beard).toBe('none'); expect(w.dress).toBe('shawl_dress'); expect(w.hairStyle).not.toBe('shaven');
      expect(p.hairStyle).toBe('shaven'); expect(p.beard).toBe('none'); expect(p.sandals).toBe(false);
      expect(c.beard).toBe('none'); expect(c.height).toBeLessThan(1.5); expect(c.head[0]).toBeGreaterThan(o.head[0]);
      expect(o.beard).toBe('long'); expect(o.stoop).toBeGreaterThan(0);
      expect(buildSpec({ sex: 'm', age: 'adult', dress: 'soldier' }, s).headgear).toMatch(/helmet|cap/);
    }
  });
  it('keeps what the looks do say', () => {
    const s = buildSpec({ sex: 'm', age: 'adult', hair: 'abbuttu', beard: 'none', cloth: 0x123456, trim: 0x654321, height: 1.7, carries: 'net', headgear: 'cap' }, 3);
    expect(s).toMatchObject({ hairStyle: 'abbuttu', beard: 'none', cloth: 0x123456, trim: 0x654321, height: 1.7, carries: 'net', headgear: 'cap' });
  });
  it('knows where everything is carried', () => {
    for (const c of ['staff', 'spear', 'stick', 'basket', 'jar', 'tablet', 'sack', 'net', 'hoe'] as const) expect(carryMode(c, { hip: false })).not.toBe('none');
  });
});

describe('levels of detail', () => {
  const r = RULES.high;
  it('gets coarser with distance and stops', () => { expect([1, 20, 60, 150, 400].map((d) => levelFor(d, -1, r))).toEqual([0, 1, 2, 3, -1]); });
  it('does not flicker at an edge', () => {
    let l: Level = 1, changes = 0;
    for (let i = 0; i < 100; i++) { const n = levelFor(r.far[1] + Math.sin(i) * 0.6, l, r); if (n !== l) changes++; l = n; }
    expect(changes).toBeLessThanOrEqual(1);
    expect(levelFor(r.far[0] * 1.05, 0, r)).toBe(0); expect(levelFor(r.far[0] * 1.05, 1, r)).toBe(1);
  });
  it('keeps to the budget, nearest first', () => {
    const n = 300, d = Float32Array.from({ length: n }, (_, i) => i * 0.1), was = new Int8Array(n).fill(-1), out = new Int8Array(n);
    assignLevels(Array.from({ length: n }, (_, i) => i), n, d, was, r, out);
    expect(out.filter((l) => l === 0).length).toBe(r.max[0]);
    expect(out.filter((l) => l === 0 || l === 1).length).toBe(r.max[1]);
    expect(out.filter((l) => l >= 0).length).toBe(r.crowd);
    expect(out[0]).toBe(0); expect(out[n - 1]).toBe(-1);
  });
});

/** Rest position of a joint's own point, carried by a written pose. */
const carried = (out: Float32Array, R: Float32Array, j: number, r: number) => out[j * 12 + r * 4] * R[j * 3] + out[j * 12 + r * 4 + 1] * R[j * 3 + 1] + out[j * 12 + r * 4 + 2] * R[j * 3 + 2] + out[j * 12 + r * 4 + 3];

describe('animations', () => {
  it('maps every name to clips that exist', () => {
    expect(Object.keys(ANIMS).sort()).toEqual([...names].sort());
    for (const n of names) { const d = ANIMS[n]; for (const c of [d.clip, d.alt, d.upper]) if (c) expect(data.clips[c], `${n}: ${c}`).toBeDefined(); }
  });
  it('lets blows and stumbles pass, and leaves the fallen lying', () => {
    for (const n of ['punch', 'hit', 'getup', 'grab', 'stumble', 'strike'] as const) expect(isOnce(ANIMS[n])).toBe(true);
    expect(isOnce(ANIMS.down)).toBe(false); expect(ANIMS.down.hold).toBe(true);
  });
  const variant = (sex: 'm' | 'f' | 'c'): Variant => ({ key: sex, rig: data.rigs[sex], head: [1, 1, 1], stoop: 0, long: sex === 'f', narrow: 0.08 });
  const pin = (n: AnimName, t: number, more: Partial<PoseIn> = {}): PoseIn => ({ a: ANIMS[n], ta: t, b: null, tb: 0, wb: 0, altA: false, altB: false, carry: 'none', carryW: 1, lookYaw: 0, lookPitch: 0, swayX: 0, swayZ: 0, ...more });
  it('gives sound poses for every one of them, on every body, loaded or not', () => {
    const p = new Poser(data), out = new Float32Array(ROW), head = { x: 0, y: 0, z: 0 };
    for (const sex of ['m', 'f', 'c'] as const) for (const n of names) for (const t of [0, 0.4, 1.1]) for (const carry of ['none', 'upright', 'head', 'shoulder', 'tablet', 'back', 'slope', 'fist'] as const) {
      p.eval(out, 0, variant(sex), pin(n, t, { carry, b: ANIMS.walk, tb: 0.3, wb: 0.4 }), head);
      expect(out.every(Number.isFinite), `${sex} ${n} ${carry}`).toBe(true);
      expect(head.y).toBeGreaterThan(-0.2); expect(head.y).toBeLessThan(2.8);
    }
  });
  it('stands on its feet, facing +Z, with the hands down', () => {
    const p = new Poser(data), out = new Float32Array(ROW), R = data.rigs.m.rest;
    p.eval(out, 0, variant('m'), pin('idle', 0.5));
    const at = (j: number, r: number) => out[j * 12 + r * 4] * R[j * 3] + out[j * 12 + r * 4 + 1] * R[j * 3 + 1] + out[j * 12 + r * 4 + 2] * R[j * 3 + 2] + out[j * 12 + r * 4 + 3];
    expect(at(J.footL, 1)).toBeLessThan(0.16); expect(at(J.handR, 1)).toBeLessThan(1.1); expect(at(J.ballL, 2)).toBeGreaterThan(at(J.footL, 2));
  });
  it('seats people where api.ts says', () => {
    const p = new Poser(data), out = new Float32Array(ROW), R = data.rigs.m.rest;
    p.eval(out, 0, variant('m'), pin('sit', 0.5)); const sit = carried(out, R, J.pelvis, 1);
    p.eval(out, 0, variant('m'), pin('ride', 0.5)); const ride = carried(out, R, J.pelvis, 1);
    expect(sit).toBeGreaterThan(0.45); expect(sit).toBeLessThan(0.62);
    expect(ride).toBeGreaterThan(1.1); expect(ride).toBeLessThan(1.3);
  });
  it('raises a hand to a load on the head', () => {
    const p = new Poser(data), out = new Float32Array(ROW), R = data.rigs.f.rest, y = () => out[J.handR * 12 + 4] * R[J.handR * 3] + out[J.handR * 12 + 5] * R[J.handR * 3 + 1] + out[J.handR * 12 + 6] * R[J.handR * 3 + 2] + out[J.handR * 12 + 7];
    p.eval(out, 0, variant('f'), pin('walk', 0.2)); const low = y();
    p.eval(out, 0, variant('f'), pin('walk', 0.2, { carry: 'head' }));
    expect(y()).toBeGreaterThan(low + 0.5);
  });
});

describe('clothes', () => {
  const plain = { shawl: false, cloak: false, shield: false, sandals: false, jewels: 'none' as const };
  it('are sound meshes at every level, and get lighter', () => {
    for (const sex of ['m', 'f', 'c'] as const) for (const dress of DRESS) {
      const t: Tailor = { data, sex }; let last = 1e9;
      for (const l of [0, 1, 2, 3] as Lod[]) {
        const b = dressedBody(t, l, { ...plain, dress, shawl: dress === 'wrap', cloak: dress === 'soldier', shield: dress === 'soldier', sandals: true, jewels: sex === 'f' ? 'beads' : 'earring' });
        expect(validate(b, JOINTS), `${sex} ${dress} ${l}`).toEqual([]);
        expect(b.i.length / 3).toBeLessThan(last); last = b.i.length / 3;
      }
      expect(last).toBeLessThan(600);
    }
  });
  it('hide the skin beneath', () => {
    const t: Tailor = { data, sex: 'm' }, robe = dressedBody(t, 0, { ...plain, dress: 'robe' }), cloth = dressedBody(t, 0, { ...plain, dress: 'loincloth' });
    const skin = (b: typeof robe) => b.s.filter((s) => s === SLOT.skin).length;
    expect(skin(robe)).toBeLessThan(skin(cloth));
    for (let v = 0; v < vertCount(robe); v++) if (robe.s[v] === SLOT.skin && [J.thighL, J.thighR].includes(mainJoint(robe, v) as never)) throw new Error('a thigh shows through the robe');
  });
  it('hang the skirt on the skirt joints', () => {
    const b = dressedBody({ data, sex: 'f' }, 1, { ...plain, dress: 'shawl_dress' }), used = new Set(b.j.filter((_, i) => b.w[i] > 0.01));
    for (let k = 0; k < 8; k++) { expect(used.has(J.knee + k)).toBe(true); expect(used.has(J.hem + k)).toBe(true); }
  });
  it('come with sound hair, hats and loads', () => {
    for (const sex of ['m', 'f', 'c'] as const) for (const l of [0, 1, 2, 3] as Lod[]) {
      const t: Tailor = { data, sex };
      for (const h of ['shaven', 'short', 'long', 'bun', 'braid', 'abbuttu', 'covered'] as const) for (const hat of ['none', 'cap'] as const) expect(validate(hair(t, l, h, 'long', hat), JOINTS), `${sex} ${h} ${l}`).toEqual([]);
      for (const h of ['none', 'cap', 'headband', 'turban', 'helmet', 'veil'] as const) expect(validate(headgear(t, l, h), JOINTS), `${sex} ${h} ${l}`).toEqual([]);
    }
    for (const l of [0, 1, 2, 3] as Lod[]) for (const c of ['staff', 'spear', 'stick', 'basket', 'jar', 'tablet', 'sack', 'net', 'hoe', 'pole', 'stool'] as const) for (const s of [0, 1, 2]) { const b = load(l, c, s); expect(validate(b, JOINTS), c).toEqual([]); expect(b.i.length).toBeGreaterThan(0); }
  });
});
