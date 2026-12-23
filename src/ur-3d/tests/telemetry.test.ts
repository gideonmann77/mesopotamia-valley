import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Errors, Prompts, Rate, Stuck, trim } from '../src/telemetry/detect';
import { sessionId, wanted } from '../src/telemetry/index';
import { BATCH, KEEP_MINUTES, PREFIX, Recorder, URL_BASE } from '../src/telemetry/recorder';
import { EVENTS } from '../src/telemetry/system';

function rig(cap?: number) {
  const m = new Map<string, string>(), posts: { url: string; body: string }[] = [], beacons: string[] = [];
  const w = {
    t: 0, up: true, takes: true, full: false,
    now: () => w.t, epoch: () => 1_800_000_000_000 + w.t,
    post: async (url: string, body: string) => { posts.push({ url, body }); return w.up; },
    beacon: (_: string, body: string) => { if (w.takes) beacons.push(body); return w.takes; },
    store: { get: (k: string) => m.get(k) ?? null, set: (k: string, v: string) => { if (w.full) throw new Error('quota'); m.set(k, v); }, remove: (k: string) => { m.delete(k); }, keys: () => [...m.keys()] },
  };
  return { w, m, posts, beacons, rec: new Recorder('20261223-235959-abcdef', w, cap) };
}
const ns = (text: string) => text.trim().split('\n').map((l) => JSON.parse(l).n as number);

describe('the recorder', () => {
  it('sends each line once, to a relative address, numbered and timed', async () => {
    const { w, rec, posts } = rig();
    rec.add('start', { v: 1 }, true); w.t = 1234; rec.add('s', { fps: 60 });
    await rec.flush(); await rec.flush();
    expect(posts).toHaveLength(1);
    expect(posts[0]!.url).toBe('./_log?s=20261223-235959-abcdef'); expect(URL_BASE.startsWith('./')).toBe(true);
    expect(posts[0]!.body).toBe('{"n":0,"t":0,"k":"start","v":1}\n{"n":1,"t":1.23,"k":"s","fps":60}\n');
    rec.add('s'); await rec.flush();
    expect(ns(posts[1]!.body)).toEqual([2]);
  });
  it('keeps what could not be sent, and gives up after three failures', async () => {
    const { w, m, rec, posts } = rig(); w.up = false;
    rec.add('start', {}, true);
    for (let i = 0; i < 40; i++) { rec.add('s'); await rec.flush(); }
    expect(posts).toHaveLength(3); expect(ns(posts[2]!.body)).toEqual([0, 1, 2, 3]);
    expect(rec.local).toBe(true);
    expect([...new Set(ns([...m.values()].join('')))]).toEqual(Array.from({ length: 41 }, (_, i) => i)); // the start stands at the head of every piece
  });
  it('a server that has answered before is asked again, and gets everything', async () => {
    const { w, rec, posts } = rig();
    rec.add('s'); await rec.flush(); w.up = false;
    for (let i = 0; i < 5; i++) { rec.add('s'); await rec.flush(); }
    expect(rec.local).toBe(true); w.up = true; posts.length = 0;
    for (let i = 0; i < 12; i++) await rec.flush();
    expect(rec.local).toBe(false); expect(posts).toHaveLength(1); expect(ns(posts[0]!.body)).toEqual([1, 2, 3, 4, 5]);
  });
  it('the store holds the last twenty minutes, each readable by itself, and other keys are left alone', async () => {
    const { w, m, rec } = rig(); w.up = false; m.set('streets-of-ur:save:v1', 'mine');
    rec.add('start', {}, true);
    for (let i = 0; i < 40 * 12; i++) { w.t += 5000; rec.add('s'); await rec.flush(); }
    const keys = [...m.keys()].filter((k) => k.startsWith(PREFIX)).sort();
    expect(keys).toHaveLength(KEEP_MINUTES); expect(m.get('streets-of-ur:save:v1')).toBe('mine');
    for (const k of keys) expect(ns(m.get(k)!)[0]).toBe(0);
    expect(ns(m.get(keys.at(-1)!)!).at(-1)).toBe(480);
    w.full = true; w.t += 60_000; rec.add('s'); await rec.flush();
    expect([...m.keys()]).toEqual(['streets-of-ur:save:v1']);
  });
  it('sends by beacon on leaving, in pieces, and stores what the browser will not take', () => {
    const { w, m, rec, beacons } = rig();
    for (let i = 0; i < 3; i++) rec.add('s', { x: 'y'.repeat(BATCH / 2) });
    rec.leave(); rec.leave();
    expect(beacons.map(ns)).toEqual([[0], [1], [2]]);
    w.takes = false; rec.add('end'); rec.leave();
    expect(ns([...m.values()].join(''))).toEqual([3]);
  });
  it('lines added while a post is under way go with the next', async () => {
    const { rec, posts } = rig();
    rec.add('a'); const p = rec.flush(); rec.add('b'); await rec.flush(); await p; await rec.flush();
    expect(posts.map((x) => ns(x.body))).toEqual([[0], [1]]);
  });
  it('is bounded, and never forgets the start', () => {
    const { rec } = rig(5000); rec.add('start', { v: 1 }, true);
    for (let i = 0; i < 1000; i++) rec.add('s', { fps: 60 });
    const n = ns(rec.text());
    expect(rec.text().length).toBeLessThan(5200); expect(n[0]).toBe(0); expect(n.at(-1)).toBe(1000); expect(rec.count).toBe(1001);
  });
});

describe('what is noticed', () => {
  it('stuck: pushing for 2 s without 0.3 m, told once until he gets away', () => {
    const s = new Stuck(), dt = 1 / 60, run = (n: number, v: number, push = true) => { let c = 0; for (let i = 0; i < n; i++) { p.x += v * dt; if (s.feed(dt, p, push)) c++; } return c; }, p = { x: 0, y: 0, z: 0 };
    expect(run(300, 1.5)).toBe(0); expect(run(600, 0)).toBe(1); expect(run(300, 1.5)).toBe(0); expect(run(200, 0)).toBe(1);
    expect(run(600, 0, false)).toBe(0); expect(run(100, 0)).toBe(0);
  });
  it('prompts: shown, used, gone with the press, held to the end and let go early', () => {
    const used: string[] = [], pr = new Prompts((t) => used.push(t)), dt = 1 / 60;
    const jar = { id: 'j', position: { x: 0, y: 0, z: 0 }, prompt: () => 'Take jar', onUse() {} }, door = { ...jar, id: 'd', prompt: () => 'Force door', hold: 0.5 };
    const show = (c: typeof jar | null, n: number, pr0 = 0) => { for (let i = 0; i < n; i++) pr.step(c, pr0, false, dt); };
    show(jar, 60); show(null, 1); show(jar, 10); show(null, 1);          // seen; a glance does not count
    show(jar, 30); pr.step(null, 0, true, dt); show(null, 5);            // taken: gone in the same step
    pr.step(door, 0.03, true, dt); show(door, 10, 0.4); show(door, 5, 0); // let go early
    pr.step(door, 0.03, true, dt); show(door, 1, 0.99); show(null, 1);    // held to the end
    pr.step(null, 0, true, dt);                                          // nothing there
    expect(pr.take()).toEqual({ 'Take jar': [2, 1.5, 1, 0], 'Force door': [1, 0.3, 1, 1] });
    expect(used).toEqual(['Take jar', 'Force door']); expect(pr.misses).toBe(1); expect(pr.take()).toBeUndefined();
  });
  it('errors: the 1st, 10th and 100th of a kind, and not more kinds than the cap', () => {
    const e = new Errors(2); let told = 0;
    for (let i = 0; i < 150; i++) if (e.count('x')) told++;
    expect(told).toBe(3); expect(e.count('y')).toBe(1); expect(e.count('z')).toBe(0);
  });
  it('a flood of one kind is cut, for ten seconds', () => {
    const r = new Rate(3, 10); expect([1, 2, 3, 4].map(() => r.allow('a', 1))).toEqual([true, true, true, false]);
    expect(r.allow('b', 1)).toBe(true); expect(r.allow('a', 12)).toBe(true);
  });
  it('payloads are made small', () => {
    expect(trim({ at: { x: 1.234, y: 2, z: 3 }, value: 1.23456, what: 'a'.repeat(500), f: () => 1, list: Array(50).fill(1) }))
      .toEqual({ at: [1.2, 2, 3], value: 1.23, what: 'a'.repeat(119) + '…', list: [1, 1, 1, 1, 1, 1] });
    const loop: Record<string, unknown> = {}; loop.me = loop; expect(JSON.stringify(trim(loop)).length).toBeLessThan(100);
  });
  it('knows every event of the bus (a new one in api.ts: say in src/telemetry/system.ts whether it is recorded)', () => {
    const api = readFileSync('src/core/api.ts', 'utf8'), body = api.slice(api.indexOf('export interface GameEvents {'), api.indexOf('export interface EventBus'));
    const names = [...body.matchAll(/^  '?([a-z][a-z-]*)'?\??: /gm)].map((m) => m[1]!);
    expect(names.length).toBeGreaterThan(40);
    expect(names.filter((n) => !(n in EVENTS))).toEqual([]);
  });
  it('is on in play, off for tools, and as the address says', () => {
    expect(['', '?log=0', '?tool=1', '?tool=1&log=1', '?tool=1&log=0'].map(wanted)).toEqual([true, false, false, true, false]);
    expect(sessionId(new Date('2026-12-23T23:59:58Z'), new Uint8Array([1, 171, 255]))).toBe('20261223-235958-01abff');
  });
});
