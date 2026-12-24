import { describe, expect, it } from 'vitest';
import type { Lead } from '../src/core/api';
import { JOBS } from '../src/jobs';
import { JobsSystem } from '../src/jobs/system';
import { jobsGame } from './jobs-fake';

/** Free in the city, he always knows of one thing to do (the operator: "where was the action? how do I find it?"). */
function free(passer = false) {
  const w = jobsGame(), sys = new JobsSystem({ defs: JOBS, opening: null }), told: string[] = [];
  let way: Lead | null = null; const lists = new Map<string, () => Lead[]>();
  Object.assign(w.raw.ui, { waypoint: (l: Lead | null) => { way = l; }, leads: (id: string, f: () => Lead[]) => lists.set(id, f), subtitle: (_: string, t: string) => told.push(t) });
  Object.defineProperty(w.raw.ui, 'heading', { get: () => way });
  const say = w.raw.npcs.say; w.raw.npcs.say = (id: number, t: string, o: any) => { if (!o?.ambient) told.push(t); say(id, t, o); };
  sys.init(w.game); w.raw.clock.hour = 9; w.raw.clock.day = 2;
  if (passer) { const n = w.raw.npcs.spawn({ role: 'porter', name: 'A porter', position: { ...w.player.position } }); n.state = 'walking'; w.raw.npcs.near = () => [n]; }
  const run = (s: number) => { for (let i = 0; i < s * 60; i++) sys.fixedUpdate(1 / 60); };
  return { w, sys, told, run, lists, way: () => way };
}
describe('a lead for a free man', () => {
  it('is given within ten seconds: words to him and a waypoint to the nearest giver', () => {
    const f = free(); f.run(10); expect(f.way()?.kind).toBe('giver'); expect(f.told.length).toBeGreaterThan(0);
    const list = f.lists.get('jobs')!(); expect(list.length).toBeGreaterThanOrEqual(3); expect(list.map((l) => l.id)).toContain(f.way()!.id);
    const me = f.w.player.position, d = (l: Lead) => { const p = typeof l.at === 'function' ? l.at()! : l.at!; return Math.hypot(p.x - me.x, p.z - me.z); };
    for (const l of list) expect(d(f.way()!)).toBeLessThanOrEqual(d(l) + 0.01);
  });
  it('comes again after three minutes without work, from a passer-by, about another job; and never during one', () => {
    const f = free(true); f.run(10); const first = f.way()!.id, n = f.told.length; f.run(150); expect(f.told.length).toBe(n);
    f.run(50); expect(f.told.length).toBeGreaterThan(n); expect(f.way()!.id).not.toBe(first); expect(f.told.at(-1)).toMatch(/is looking for|wants/);
    f.sys.start('job.oil_jar'); expect(f.way()).toBeNull(); const m = f.told.length; f.run(1); void m; expect(f.way()).toBeNull();
  });
  it('waits while he is talking with somebody', () => {
    const f = free(true), talk: any = { state: { with: 7 } }; f.w.raw.system = (n: string) => (n === 'talk' ? talk : null);
    f.run(20); expect(f.way()).toBeNull(); expect(f.told).toEqual([]);
    talk.state.with = null; f.run(6); expect(f.way()?.kind).toBe('giver');
  });
  it('waits while the watch is after him', () => { const f = free(); f.w.raw.heat.level = 2; f.run(20); expect(f.way()).toBeNull(); });
});
