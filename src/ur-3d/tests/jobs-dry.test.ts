import { describe, expect, it } from 'vitest';
import type { JobDef } from '../src/jobs/types';
import { JOBS } from '../src/jobs';
import { errands } from '../src/jobs/defs/errands';
import { JobsSystem } from '../src/jobs/system';
import { lengthOf, roofRun, way } from '../src/jobs/where';
import { jobsGame, theCity } from './jobs-fake';

const D = 1 / 60;
/** Play a job through a list of exits and see where it stops. */
function play(def: JobDef, exits: string[]) {
  const w = jobsGame(), sys = new JobsSystem({ defs: [def], opening: null });
  sys.init(w.game); w.raw.clock.hour = 10; sys.start(def.id);
  const trail: string[] = [], errors: unknown[] = [], was = console.error; console.error = (...a) => { errors.push(a); };
  for (const out of exits) {
    const step = sys.run!.step, had = w.log.length;
    let i = 0;
    // 'late' is waited for only so far as to know that it is there.
    if (out === 'late') sys.skip('late');
    else for (; i < 60 * 420 && sys.run?.step === step && w.log.length === had; i++) { sys.autoplay(out); w.move(D); sys.fixedUpdate(D); }
    const e = w.log.slice(had).find((l) => l.type !== 'crime');
    trail.push(e ? `${step}/${out}>${e.type === 'job-step' ? e.e.step : e.type}` : `${step}/${out}>STUCK`);
    if (!sys.run) break;
  }
  console.error = was;
  return { w, sys, trail, errors, step: sys.run?.step ?? null };
}

function walk(def: JobDef) {
  // Shortest list of exits to each step, then every exit from there.
  const ways: Record<string, string[]> = { [def.first]: [] }, queue = [def.first], bad: string[] = [];
  let ends = 0;
  while (queue.length) {
    const id = queue.shift()!;
    for (const [out, exit] of Object.entries(def.steps[id]!.outs)) {
      const r = play(def, [...ways[id]!, out]), last = r.trail.at(-1)!;
      const want = typeof exit === 'string' ? exit : 'done' in exit ? 'job-completed' : def.retry === 'now' ? '' : 'job-failed';
      if (!last.startsWith(`${id}/${out}>`) || (want && !last.endsWith(`>${want}`)) || r.errors.length) bad.push(`${r.trail.join(' ')} (wanted ${want}) ${r.errors.map(String).join()}`);
      if (typeof exit !== 'string') { ends++; if (r.step === null && (r.w.things.length || [...r.w.uses.keys()].some((k) => !k.startsWith('job:take')) || r.w.line() !== null)) bad.push(`${id}/${out} leaves something behind`); }
      if (typeof exit === 'string' && !(exit in ways)) { ways[exit] = [...ways[id]!, out]; queue.push(exit); }
    }
  }
  return { bad, ends, unreached: Object.keys(def.steps).filter((s) => !(s in ways)) };
}

describe('every job can be played to every end', () => {
  const w = jobsGame();
  for (const def of [...JOBS, ...errands(w.game, 1).slice(0, 1), ...errands(w.game, 1).slice(-1)]) it(`${def.id}`, () => {
    const r = walk(def);
    expect(r.bad).toEqual([]); expect(r.unreached).toEqual([]); expect(r.ends).toBeGreaterThan(0);
  }, 240000);
});

describe('the content of the jobs', () => {
  const g = jobsGame().game;
  it('names real people, places and codex entries', () => {
    for (const d of JOBS) {
      expect(g.content.person(d.giver), d.giver).toBeTruthy(); if (d.where) expect(g.city.place(d.where), d.where).toBeTruthy();
      for (const m of Object.values(d.cast)) if (m.person) expect(g.content.person(m.person), m.person).toBeTruthy();
      if (d.kind !== 'opening') { expect(d.brief.length).toBeGreaterThan(1); expect(d.when?.(g) ?? true, d.id).toBe(true); }
      if (d.source) expect(g.content.job?.(d.source), d.source).toBeTruthy();
    }
    const ids = new Set(g.content.codex.map((c) => c.id));
    for (const [f, text] of Object.entries(import.meta.glob('../src/jobs/defs/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)) {
      for (const m of text.matchAll(/'((?:place|spot)\.[a-z_.]+)'/g)) expect(g.city.place(m[1]!), `${f} ${m[1]}`).toBeTruthy();
      for (const m of text.matchAll(/'(codex\.[a-z_0-9]+)'/g)) expect(ids.has(m[1]!), `${f} ${m[1]}`).toBe(true);
    }
  });
  it('the first morning begins when the boy can be seen', () => {
    const w = jobsGame(), sys = new JobsSystem({ defs: [JOBS.find((d) => d.id === 'opening')!], opening: 'opening' });
    sys.init(w.game); w.raw.clock.hour = 5.6; w.raw.clock.day = 1;
    for (let i = 0; i < 6; i++) sys.fixedUpdate(1 / 60);
    expect(w.raw.clock.hour).toBeGreaterThanOrEqual(6.3); expect(w.raw.clock.hour).toBeLessThan(7); expect(w.raw.clock.day).toBe(1);
  });
  it('covers every kind in the table', () => { expect(new Set(JOBS.map((d) => d.kind))).toEqual(new Set(['opening', 'chase', 'tail', 'carry', 'retrieve', 'escort', 'run', 'race', 'brawl'])); });
  it('has small work every day', () => { for (let d = 1; d < 8; d++) expect(errands(g, d).length).toBeGreaterThan(2); expect(errands(g, 1).map((e) => e.id)).not.toEqual(errands(g, 2).map((e) => e.id)); });
});

describe('the boy\'s way over the roofs', () => {
  const c = theCity(), r = roofRun(c, c.plan.start)!;
  it('leaps a lane, stays on roofs and is long enough', () => {
    expect(r).toBeTruthy(); expect(r.leaps).toBeGreaterThan(0); expect(lengthOf(r.points)).toBeGreaterThan(30); expect(lengthOf(r.points)).toBeLessThan(90);
    for (const p of r.points) expect(c.buildingAt(p.x, p.z)).toBeGreaterThanOrEqual(0);
    expect(r.end?.court).toBeTruthy();
  });
  it('streets lead everywhere jobs go', () => { const a = c.place('place.donkey_yard')!.anchor, b = c.place('place.great_gate')!.anchor; expect(way(c, { ...a, y: 0 }, { ...b, y: 0 }).length).toBeGreaterThan(2); });
});
