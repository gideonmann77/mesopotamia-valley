import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { fracture, latheArea, paint, smooth, vessel, type Profile } from '../src/props/geom';
import { BatchPool } from '../src/props/batch';
import { Blame, DamageReports, GRACE_SECONDS, takePrompt, TheftLedger } from '../src/props/rules';
import { WakeSet, type Sleeper } from '../src/props/wake';
import { Scatter } from '../src/props/scatter';
import { clusterType, dress, dressStall, stallType } from '../src/props/dress';
import { buildKinds } from '../src/props/models';
import { fixtureParts } from '../src/props/fixtures';
import { TABLE } from '../src/props/models';
import { Grid } from '../src/props/visuals';
import type { Anchor, DynamicBody, PhysicsApi } from '../src/core/api';

const JAR: Profile = [[0, 0], [0.05, 0.002], [0.12, 0.1], [0.12, 0.2], [0.05, 0.3], [0.07, 0.34]];

function check(g: THREE.BufferGeometry) {
  const names = Object.keys(g.attributes).sort();
  expect(names).toEqual(['color', 'normal', 'position', 'uv']);
  const n = g.getAttribute('position').count;
  for (const k of names) { const a = g.getAttribute(k); expect(a.count).toBe(n); for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i]!)) throw new Error(`${k} not finite at ${i}`); }
  const ix = g.index!; for (let i = 0; i < ix.count; i++) if (ix.getX(i) >= n) throw new Error('index out of range');
}

describe('props: geometry', () => {
  it('a vessel is valid, faces outward, and is as wide and tall as its profile', () => {
    const g = vessel(smooth(JAR, 12), 16, 0.008, 0.15, 0xffffff);
    check(g);
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeCloseTo(0.34, 3);
    expect(g.boundingBox!.max.x).toBeGreaterThan(0.115);
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    let out = 0, all = 0;
    for (let i = 0; i < 16 * 8; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); if (r < 0.06) continue; all++; if (p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i) > 0) out++; }
    expect(out).toBe(all);
  });
  it('the shards cover the whole outside of the pot, once', () => {
    const prof = smooth(JAR, 10);
    for (let seed = 0; seed < 8; seed++) {
      const s = fracture(prof, 0.01, seed, 12);
      expect(s.length).toBeGreaterThanOrEqual(6); expect(s.length).toBeLessThanOrEqual(9);
      s.forEach((x) => check(x.geo));
      expect(s.reduce((a, x) => a + x.outerArea, 0)).toBeCloseTo(latheArea(prof, 12), 3);
    }
  });
  it('every kind and fixture is valid, inside its triangle allowance, with a cheaper far shape', () => {
    const tris = (g: THREE.BufferGeometry) => g.index!.count / 3;
    for (const [kind, k] of Object.entries(buildKinds())) for (const m of k.models) {
      let hi = 0, lo = 0;
      for (const p of m.parts) { check(p.hi); check(p.lo); hi += tris(p.hi); lo += tris(p.lo); }
      expect(lo, kind).toBeLessThanOrEqual(hi); expect(lo, kind).toBeLessThan(460); expect(hi, kind).toBeLessThan(3200);
    }
    for (const [name, parts] of Object.entries(fixtureParts())) { let lo = 0; for (const p of parts) { check(p.hi); check(p.lo); lo += tris(p.lo); } expect(lo, name).toBeLessThan(700); }
  });
});

describe('props: batches', () => {
  it('recycles slots and grows', () => {
    const pool = new BatchPool(() => new THREE.MeshBasicMaterial(), 4);
    const a = pool.shape('pottery', paint(new THREE.BoxGeometry(1, 1, 1))), b = pool.shape('pottery', paint(new THREE.SphereGeometry(1, 5, 4))), c = pool.shape('wood', paint(new THREE.BoxGeometry(1, 1, 1)));
    pool.build();
    expect(pool.meshes.length).toBe(2);
    const m = new THREE.Matrix4(), w = new THREE.Color(1, 1, 1);
    const s = [0, 1, 2, 3].map(() => pool.add(a, m, w));
    pool.remove(s[1]!);
    expect(pool.add(b, m, w).id).toBe(s[1]!.id);
    expect(pool.meshes[0]!.maxInstanceCount).toBe(4);
    pool.add(a, m, w);
    expect(pool.meshes[0]!.maxInstanceCount).toBe(8);
    expect(pool.used).toEqual([5, 0]);
    pool.swap(s[0]!, b);
    expect(pool.meshes[0]!.getGeometryIdAt(s[0]!.id)).toBe(b.geom);
    pool.add(c, m, w); expect(pool.used).toEqual([5, 1]);
  });
});

/** A physics world that only counts. */
function fakePhysics() {
  const bodies = new Set<object>();
  const api = {
    addDynamic(_s: unknown, p: any) { const b = { position: { ...p }, quaternion: { x: 0, y: 0, z: 0, w: 1 }, setTransform() {}, remove() { bodies.delete(b); } } as unknown as DynamicBody; bodies.add(b); return b; },
  } as unknown as PhysicsApi;
  return { api, bodies };
}
const thing = (id: number, x: number): Sleeper => ({ id, body: null, p: { x, y: 0, z: 0 }, rest: 0 });
const O = { x: 0, y: 0, z: 0 };

describe('props: waking and sleeping', () => {
  const make = (cap = 5, hard = 7) => { const f = fakePhysics(); return { ...f, w: new WakeSet<Sleeper>(() => f.api, { describe: () => ({ shape: { kind: 'ball', radius: 1 }, mass: 1, q: { x: 0, y: 0, z: 0, w: 1 } }) }, cap, hard) }; };
  it('wakes the nearest first, up to the cap, and none beyond reach', () => {
    const { w, bodies } = make(); const all = [7, 5, 1, 2, 3, 4, 4.5, 5.5].map((x, i) => thing(i, x));
    w.manage(O, all);
    expect(bodies.size).toBe(5);
    expect([...w.awake.values()].map((t) => t.p.x)).toEqual([1, 2, 3, 4, 4.5]);
  });
  it('sleeps what is at rest and far; keeps what moves; leaves no body behind', () => {
    const { w, bodies } = make(); const all = [1, 2].map((x, i) => thing(i, x)); w.manage(O, all);
    const c = { x: 20, y: 0, z: 0 };
    w.manage(c, []); expect(bodies.size).toBe(2);
    all[0]!.rest = 100; w.manage(c, []); expect(bodies.size).toBe(1); expect(all[0]!.body).toBeNull();
    w.manage({ x: 100, y: 0, z: 0 }, []); expect(bodies.size).toBe(0);
  });
  it('gives a far resting body up for a nearer thing, and a push may pass the soft cap but not the hard one', () => {
    const { w, bodies } = make(2, 3); const far = [5, 5.5].map((x, i) => thing(i, x)); w.manage(O, far);
    far.forEach((t) => (t.rest = 50));
    w.manage(O, [thing(9, 1)]); expect([...w.awake.keys()].sort()).toEqual([0, 9]);
    [...w.awake.values()].forEach((t) => (t.rest = 0));
    expect(w.wake(thing(10, 2), O, true)).toBe(true); expect(w.wake(thing(11, 2), O, true)).toBe(false); expect(bodies.size).toBe(3);
  });
});

describe('props: taking and paying', () => {
  const e = (propId: number, owner: number | null = 5, value = 12) => ({ propId, owner, value, what: 'a jar', home: O, forSale: true });
  it('is theft once, when the time is up', () => {
    const l = new TheftLedger(); l.take(e(1)); let n = 0;
    for (let i = 0; i < (GRACE_SECONDS + 3) * 60; i++) n += l.step(1 / 60, O).length;
    expect(n).toBe(1);
  });
  it('is theft at once on leaving the stall', () => { const l = new TheftLedger(); l.take(e(1)); expect(l.step(1 / 60, { x: 7, y: 0, z: 0 })).toHaveLength(0); expect(l.step(1 / 60, { x: 9, y: 0, z: 0 })).toHaveLength(1); });
  it('paying clears that seller only', () => {
    const l = new TheftLedger(); l.take(e(1)); l.take(e(2, 5, 3)); l.take(e(3, 6)); expect(l.due(5).total).toBe(15); expect(l.settle(5)).toEqual([1, 2]);
    expect(l.step(10, O).map((x) => x.propId)).toEqual([3]);
  });
  it('putting it back near its place clears it; elsewhere does not', () => { const l = new TheftLedger(); l.take(e(1)); expect(l.putBack(1, { x: 3, y: 0, z: 0 })).toBe(false); expect(l.putBack(1, { x: 1.5, y: 0, z: 0 })).toBe(true); expect(l.step(10, O)).toHaveLength(0); });
  it('blame spreads from the push and wears off', () => {
    const b = new Blame(2, 1); b.mark(O); expect(b.guilty({ x: 1.5, y: 0, z: 0 })).toBe(true); expect(b.guilty({ x: 2.5, y: 0, z: 0 })).toBe(false);
    b.mark({ x: 1.5, y: 0, z: 0 }); expect(b.guilty({ x: 3, y: 0, z: 0 })).toBe(true); b.step(1.1); expect(b.guilty(O)).toBe(false);
  });
  it('a toppled stall is two complaints, not thirty', () => {
    const d = new DamageReports(2); let n = 0; for (let i = 0; i < 30; i++) if (d.add({ owner: 1, value: 2, at: O, what: 'a jar' })) n++;
    expect(n).toBe(1); const later = d.step(2.1); expect(later).toHaveLength(1); expect(later[0]!.value).toBe(58); expect(d.step(5)).toHaveLength(0);
  });
  it('writes the prompt', () => { expect(takePrompt('jar', 'Ilī-iddinam', '12 grains')).toBe("Take jar (Ilī-iddinam's) — 12 grains"); expect(takePrompt('stone', null, null)).toBe('Take stone'); });
});

describe('props: the grid', () => {
  it('finds what is near, follows what moves, forgets what is removed', () => {
    const g = new Grid<{ p: { x: number; y: number; z: number }; cell: number }>(8), t = { p: { x: -3, y: 0, z: 900 }, cell: -1 }; g.add(t);
    expect([...g.around(-4, 899, 2)]).toEqual([t]); t.p.x = 50; g.move(t); expect([...g.around(-4, 899, 2)]).toEqual([]); expect([...g.around(50, 900, 1)]).toEqual([t]); g.remove(t); g.move(t); expect([...g.around(50, 900, 1)]).toEqual([]);
  });
});

describe('props: bits', () => {
  it('fall, come to rest on the floor, fade and are given back', () => {
    const gone: number[] = []; const s = new Scatter<number>(3, (p, drop) => (p.y - drop <= 0 ? 0 : null), (d) => gone.push(d));
    const v = () => new THREE.Vector3();
    s.add({ p: v().set(0, 1, 0), v: v().set(1, 2, 0), r: 0.02, life: 5 }, 1);
    for (let i = 0; i < 240; i++) s.step(1 / 60);
    expect(s.bits[0]!.still).toBe(true); expect(s.bits[0]!.p.y).toBeCloseTo(0.02, 5);
    for (let i = 0; i < 120; i++) s.step(1 / 60); expect(gone).toEqual([1]);
    for (let i = 0; i < 5; i++) s.add({ p: v(), v: v(), r: 0.02 }, 10 + i); expect(s.bits).toHaveLength(3); expect(gone).toEqual([1, 10, 11]);
  });
});

describe('props: dressing the city', () => {
  const a = (kind: Anchor['kind'], what: string, id = 'x1'): Anchor => ({ id, kind, what, x: 100, y: 3, z: -40, rot: 0.7, district: 'old_quarter' });
  it('knows the goods and yards by name', () => {
    expect(['pottery', 'fish', 'bread', 'dates and onions', 'wool and cloth', 'reed mats', 'copper', 'oil'].map(stallType)).toEqual(['pottery', 'fish', 'bread', 'dates', 'cloth', 'mats', 'copper', 'oil']);
    expect(['potter', 'bricks', 'reeds', 'rubbish', 'jars', 'nets', 'wool', 'sacks', 'baskets'].map(clusterType)).toEqual(['potter', 'bricks', 'reeds', 'rubbish', 'jars', 'nets', 'wool', 'sacks', 'baskets']);
  });
  it('is the same every time for the same anchor, different for another', () => {
    expect(dress(a('stall', 'pottery'))).toEqual(dress(a('stall', 'pottery')));
    expect(dress(a('stall', 'pottery'))!.items).not.toEqual(dress(a('stall', 'pottery', 'x2'))!.items);
    expect(dress(a('well', 'x'))).toBeNull();
  });
  it('leaves out what would stand in a wall', () => {
    const wall = dress(a('prop_cluster', 'jars'), () => 3, () => false)!; expect(wall.items).toHaveLength(0); expect(wall.solids).toHaveLength(0);
    const half = dress(a('stall', 'pottery'), () => 3, (x) => x > 100)!; expect(half.items.length).toBeGreaterThan(5); for (const i of half.items) expect(i.at.x).toBeGreaterThan(100);
  });
  it('leaves looms and beds to the city', () => { expect(dress(a('prop_cluster', 'loom'))).toBeNull(); });
  it('faces the way the anchor faces (Door.facing: 0 is +x)', () => {
    const d = dressStall({ ...a('stall', 'pottery'), rot: 0 }); const mat = d.fixtures.find((f) => f.shape === 'floor_mat')!; expect(mat.at.x).toBeGreaterThan(100.5); expect(mat.at.z).toBeCloseTo(-40, 5);
  });
  it('sets goods on the table or the ground, never overlapping, and near the anchor', () => {
    const kinds = buildKinds();
    for (const w of ['pottery', 'fish', 'bread', 'dates', 'cloth', 'oil', 'beer', 'copper', 'grain', 'mats', 'beads', 'sandals', 'zzz']) {
      const d = dressStall({ ...a('stall', w), rot: -Math.PI / 2 });
      expect(d.items.filter((i) => i.forSale).length, w).toBeGreaterThanOrEqual(8);
      const top = d.items.filter((i) => i.at.y > 3 + TABLE.h - 0.01 && i.at.y < 3 + TABLE.h + 0.02);
      for (const i of top) { expect(Math.abs(i.at.x - 100), `${w} ${i.kind}`).toBeLessThan(TABLE.w / 2); expect(Math.abs(i.at.z + 40), `${w} ${i.kind}`).toBeLessThan(TABLE.d / 2); }
      const model = (i: (typeof top)[0]) => { const ms = kinds[i.kind].models; return typeof i.variant === 'number' ? ms[i.variant]! : ms.find((m) => m.tag === i.variant) ?? ms[0]!; };
      const round = d.items.filter((i) => model(i).shape.kind === 'cylinder');
      for (let i = 0; i < round.length; i++) for (let j = 0; j < i; j++) {
        const p = round[i]!, q = round[j]!; if (Math.abs(p.at.y - q.at.y) > 0.02) continue;
        expect(Math.hypot(p.at.x - q.at.x, p.at.z - q.at.z), `${w}: ${p.kind} and ${q.kind}`).toBeGreaterThan((model(p).shape as any).radius + (model(q).shape as any).radius - 0.03);
      }
      for (const i of d.items) expect(Math.hypot(i.at.x - 100, i.at.z + 40)).toBeLessThan(3);
    }
  });
});
