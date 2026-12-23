import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JobDef, Step } from '../src/jobs/types';
import { JobsSystem } from '../src/jobs/system';
import { beat, carry, chase, chose, choose, escape, escort, goTo, offer, press, scene, tail, take, until } from '../src/jobs/steps';
import { jobsGame, theCity, type JobsGame } from './jobs-fake';

const GIVER = 'person.lu_ninshubura', D = 1 / 60;
let w: JobsGame, sys: JobsSystem;
const o = () => ({ ...w.player.position });
const job = (over: Partial<JobDef> = {}): JobDef => ({ id: 'j', title: 'J', giver: GIVER, kind: 'errand', blurb: '', brief: ['One.', 'Two.'], pay: 50, cast: {}, first: 'a', steps: { a: goTo({ to: () => ({ x: 0, y: 0, z: 0 }), r: 2, next: { done: 'yes' }, objective: 'go' }) }, ...over });
const boot = (defs: JobDef[], opening: string | null = null) => { sys = new JobsSystem({ defs, opening }); sys.init(w.game); };
const run = (secs: number, each?: () => void) => { for (let i = 0; i < secs * 60; i++) { each?.(); w.move(D); sys.fixedUpdate(D); } };
/** One step alone, whose exits end the job: returns how it ended. */
const only = (s: Step, cast: JobDef['cast'] = {}) => { boot([job({ steps: { a: s }, cast })]); sys.start('j'); };
const ended = () => w.banners.at(-1)?.[1]?.split('  ·')[0] ?? null;
const at = (dx: number, dz = 0) => { const p = o(); return { x: p.x + dx, y: p.y, z: p.z + dz }; };
const OK = { done: 'ok' }, NO = { fail: 'no' };
beforeEach(() => { w = jobsGame(); });

describe('steps', () => {
  it('goTo ends when he is there, and too late when the time is out', () => {
    const p = at(30); only(goTo({ to: () => p, r: 3, next: OK, within: 5, late: NO }));
    run(1); expect(ended()).toBeNull();
    w.player.teleport(p); run(0.1); expect(ended()).toBe('ok');
    w = jobsGame(); only(goTo({ to: () => p, r: 3, next: OK, within: 5, late: NO })); run(5.2); expect(ended()).toBe('no');
  });
  it('press wants the silver', () => {
    const p = at(1); only(press({ on: () => p, prompt: 'Pay', cost: 100, next: OK }));
    w.raw.wallet.grains = 40; w.uses.get('job:press').onUse(); run(0.1); expect(ended()).toBeNull();
    w.raw.wallet.grains = 140; w.uses.get('job:press').onUse(); run(0.1); expect(ended()).toBe('ok'); expect(w.raw.wallet.grains).toBe(90);
  });
  it('take ends with the thing in hand or bag, or in pieces', () => {
    const p = at(2), s = () => take({ name: 'x', prop: () => ({ kind: 'jar', position: p }), carry: true, next: OK, broken: NO });
    only(s()); run(0.1); w.props.hold(w.things[0].id); run(0.1); expect(ended()).toBe('ok');
    w = jobsGame(); only(s()); run(0.1); w.props.smash(w.things[0].id); run(0.1); expect(ended()).toBe('no');
  });
  const jar = (within?: number) => carry({ name: 'x', to: () => dest, r: 3, next: OK, broken: NO, objective: 'carry', within: within ? () => within : undefined, late: { fail: 'late' }, enter: (c) => { const q = c.put('x', { kind: 'jar', position: c.me }); if (q) c.game.props.hold(q.id); } });
  let dest = { x: 0, y: 0, z: 0 };
  it('carry: arrives, breaks when dropped or struck, runs out of time', () => {
    dest = at(40);
    only(jar()); run(0.2); w.player.teleport(dest); run(0.1); expect(ended()).toBe('ok');
    w = jobsGame(); only(jar()); run(0.1); w.props.release(); w.player.teleport(dest); run(0.5); expect(ended()).toBeNull(); expect(w.line()).toMatch(/Take it up/);
    w.props.smash(w.things[0].id); run(0.1); expect(ended()).toBe('no');
    w = jobsGame(); only(jar()); run(0.1); w.player.health -= 20; run(0.1); expect(ended()).toBe('no');
    w = jobsGame(); only(jar(4)); run(4.2); expect(ended()).toBe('late');
  });
  it('carry: a donkey may take the load', () => {
    dest = at(40); only(jar()); run(0.1);
    const d = w.animals.spawn('donkey', at(1), { mine: true }), u = w.uses.get('job:load');
    expect(u.prompt()).toMatch(/donkey/); u.onUse(); run(0.1);
    expect(w.things).toHaveLength(0); expect(d.loads).toHaveLength(1);
    w.player.teleport(dest); run(0.1); expect(ended()).toBeNull();
    d.position = { ...dest }; run(0.1); expect(ended()).toBe('ok'); expect(d.loads).toHaveLength(0);
  });
  const man = { x: { name: 'X', at: () => at0 } }; let at0 = { x: 0, y: 0, z: 0 };
  it('chase: caught at arm\'s length or by a shove, away when he gets there', () => {
    at0 = at(5); const end = at(60), s = () => chase({ who: 'x', path: () => [at0, end], caught: OK, away: NO });
    only(s(), man); run(3); expect(ended()).toBeNull(); expect(w.people[0].position.x).toBeGreaterThan(at0.x + 10);
    w.uses.get('job:seize').onUse(); run(0.1); expect(ended()).toBe('ok');
    w = jobsGame(); only(s(), man); run(1); w.npcs.shove(w.people[0].id); run(0.1); expect(ended()).toBe('ok');
    w = jobsGame(); only(s(), man); run(25); expect(ended()).toBe('no');
  });
  it('chase: the boy of the opening waits for a slow player', () => {
    at0 = at(5); const end = at(60); only(chase({ who: 'x', path: () => [at0, end], caught: OK, away: NO, waits: 15 }), man);
    run(40); expect(ended()).toBeNull(); expect(w.people[0].position.x - w.player.position.x).toBeLessThan(18);
  });
  it('tail: ends at the end; seen when stood in front of; lost when too far', () => {
    at0 = at(5); const end = at(80), s = () => tail({ who: 'x', path: () => [at0, end], next: OK, seen: NO, lost: { fail: 'lost' } });
    const behind = (k: number) => () => { const n = w.people[0]; if (n) w.player.teleport({ x: n.position.x + k, y: n.position.y, z: n.position.z }); };
    only(s(), man); run(70, behind(-14)); expect(ended()).toBe('ok');
    w = jobsGame(); only(s(), man); run(6, behind(6)); expect(ended()).toBe('no');
    w = jobsGame(); only(s(), man); run(70); expect(ended()).toBe('lost');
  });
  it('tail: he looks behind him now and then, and says so on the objective line', () => {
    at0 = at(5); const end = at(80); only(tail({ who: 'x', path: () => [at0, end], every: 10, next: OK, seen: NO, lost: NO, objective: 'follow' }), man);
    const seen = new Set<string | null>(); run(12, () => { w.player.teleport({ x: w.people[0]?.position.x - 14, y: 0, z: at0.z }); seen.add(w.line()); });
    expect([...seen].some((t) => /looking round/.test(t ?? ''))).toBe(true); expect(ended()).toBeNull();
  });
  it('beat: all of them down, or he is', () => {
    at0 = at(3); const two = { x: man.x, y: man.x }, s = () => beat({ foes: ['x', 'y'], next: OK, lost: NO });
    only(s(), two); run(0.1); w.npcs.strike(w.people[0].id, 100); run(0.2); expect(ended()).toBeNull();
    w.npcs.strike(w.people[1].id, 100); run(0.1); expect(ended()).toBe('ok');
    w = jobsGame(); only(s(), two); run(0.1); w.events.emit('player-down', { cause: 'x' } as any); expect(ended()).toBe('no');
  });
  it('a blow at a man the job sets on him is not a crime; at another it is', () => {
    at0 = at(3); const cast = { x: { ...man.x, foe: true }, y: man.x };
    only(beat({ foes: ['x', 'y'], next: OK, lost: NO }), cast); run(0.2);
    const hit = (i: number) => { w.raw.heat.add(15); w.npcs.shove(w.people[i].id); run(0.1); return w.raw.heat.points; };
    expect(hit(0)).toBe(0); expect(hit(1)).toBe(15);
  });
  it('escort: they come out, and take him if nobody stops them', () => {
    const c = theCity(), a = c.place('place.great_gate')!.anchor, b = c.place('place.masons_yard')!.anchor; let taken: any;
    const ground = (p: any) => ({ x: p.x, y: c.heightAt(p.x, p.z), z: p.z });
    const cast = { x: { at: () => ground(a) }, f: { at: () => ground(a) } };
    const s = () => escort({ who: 'x', path: (r) => r.way(ground(a), ground(b)), next: OK, lost: NO, bands: [{ at: 0.5, foes: ['f'] }] });
    w.player.teleport(ground(a)); only(s(), cast); taken = w; run(0.2); expect(taken.people.length).toBe(1);
    run(90, () => w.game.jobs && sys.autoplay('next')); expect(ended()).toBe('ok');
    w = jobsGame(); w.player.teleport(ground(a)); only(s(), cast); run(30, () => sys.autoplay('taken')); expect(ended()).toBe('no');
  });
  it('escape, scene, until and choose', () => {
    const p = o(); only(escape({ from: () => p, far: 20, next: OK })); w.raw.heat.add(20); w.player.teleport(at(30)); run(0.2); expect(ended()).toBeNull(); w.raw.heat.clear(); run(0.1); expect(ended()).toBe('ok');
    w = jobsGame(); only(scene({ say: [['x', 'Long enough to take a little while.'], ['x', 'And again.']], next: OK }), man); run(1); expect(ended()).toBeNull(); run(8); expect(ended()).toBe('ok');
    w = jobsGame(); only(until({ from: 19, to: 4, at: () => p, prompt: 'wait', next: OK })); w.player.teleport(p); run(1); expect(ended()).toBeNull(); w.uses.get('job:wait').onUse(); run(0.1); expect(ended()).toBe('ok'); expect(w.raw.clock.hour).toBeGreaterThan(18.9);
    w = jobsGame(); only(choose({ enter: (c) => { offer(c, 'l', { on: 'x', prompt: 'l' }); offer(c, 'r', { on: 'x', prompt: 'r' }); }, also: [chose('l', 'l', 'x', OK), chose('r', 'r', 'x', NO)] }), man); w.uses.get('job:r').onUse(); run(0.1); expect(ended()).toBe('no');
  });
  it('no step hangs for ever', () => { only(goTo({ to: () => null, next: OK, timeout: 3 })); run(3.2); expect(ended()).toMatch(/Too long/); });
});

describe('a job', () => {
  const two = (over: Partial<JobDef> = {}) => job({ cast: { x: { name: 'X', at: () => at(4) } }, steps: {
    a: goTo({ to: () => null, next: 'b', objective: 'first', enter: (c) => { c.actor('x'); c.put('p', { kind: 'jar', position: c.me }); } }),
    b: goTo({ checkpoint: true, to: () => null, next: { done: 'yes' }, objective: 'second', enter: (c) => { c.vars.n = 7; } }),
  }, ...over });
  it('starts, steps and pays, telling the others', () => {
    boot([two(), job({ id: 'k' })]); expect(sys.start('j')).toBe(true); run(0.5);
    expect(sys.active?.objective).toBe('first'); expect(w.line()).toBe('first'); expect(sys.start('k')).toBe(false);
    sys.skip(); expect(sys.active?.objective).toBe('second'); sys.skip();
    expect(sys.active).toBeNull(); expect(w.raw.wallet.grains).toBe(5810); expect(sys.all[0]!.state).toBe('done');
    expect(w.log.map((l) => l.type).filter((t) => t !== 'job-offered')).toEqual(['job-started', 'job-step', 'job-step', 'job-completed']);
  });
  it('clears everything away when it is let go', () => {
    boot([two()]); sys.start('j'); run(0.5); expect(w.people).toHaveLength(1); expect(w.things).toHaveLength(1);
    sys.abandon(); expect(w.things).toHaveLength(0); expect([...w.uses.keys()]).toEqual([]); expect([...w.markers.keys()]).toEqual([]); expect(w.line()).toBeNull();
    w.player.teleport(at(80)); run(0.1); expect(w.people.filter((n) => n.name === 'X')).toHaveLength(0);
  });
  it('failed, it is offered again the next day', () => {
    boot([two()]); sys.start('j'); w.events.emit('player-arrested', {} as any); expect(sys.all[0]!.state).toBe('failed');
    run(6); expect(sys.all[0]!.state).toBe('failed'); w.raw.clock.day = 2; run(1); expect(sys.all[0]!.state).toBe('available');
  });
  it('the opening tries again at once from its checkpoint', () => {
    boot([two({ id: 'opening', retry: 'now' })], 'opening'); run(0.1); expect(sys.active?.id).toBe('opening'); sys.skip();
    w.events.emit('player-down', { cause: 'x' } as any); expect(sys.active?.objective).toBe('second');
  });
  it('a broken step ends the job and not the game', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    boot([job({ steps: { a: goTo({ to: () => { throw new Error('x'); }, next: OK }) } })]); sys.start('j'); run(0.1); expect(sys.active).toBeNull(); quiet.mockRestore();
  });
  it('is saved at its checkpoint', () => {
    boot([two()]); sys.start('j'); sys.skip(); run(0.1); const d = JSON.parse(JSON.stringify(w.saved.get('jobs')!.save()));
    w = jobsGame(); boot([two()], 'opening'); w.saved.get('jobs')!.load(d); w.events.emit('game-loaded', {} as any); run(0.1);
    expect(sys.active?.objective).toBe('second'); sys.skip(); const e = w.saved.get('jobs')!.save(); expect(e.done).toHaveProperty('j');
  });
  it('a save from before there were jobs does not wake him on the roof again', () => {
    boot([job({ id: 'opening', steps: { a: goTo({ to: () => null, next: OK }) } }), job({ needs: ['opening'] })], 'opening'); w.saved.get('jobs')!.load(null); w.events.emit('game-loaded', {} as any); run(3);
    expect(sys.active).toBeNull(); expect(sys.all[1]!.state).toBe('available');
  });
});

describe('offers', () => {
  it('keeps the hours, what must come first, and how much he has done', () => {
    boot([job({ hours: [9, 12], kind: 'run' }), job({ id: 'k', giver: 'person.beltani', needs: ['j'] }), job({ id: 'l', giver: 'person.ada', after: 1 }), job({ id: 'n', giver: 'person.ili_turam', hours: [20, 3] })]);
    const s = () => { run(1); return sys.all.map((i) => i.state[0]).join(''); };
    expect(s()).toBe('hhhh'); w.raw.clock.hour = 10; expect(s()).toBe('ahhh'); sys.complete('j'); expect(s()).toBe('daah'); w.raw.clock.hour = 1; expect(s()).toBe('dhhh'.replace(/h$/, 'a'));
  });
  it('one giver has one thing to ask at a time', () => { boot([job(), job({ id: 'k' })]); run(1); expect(sys.all.map((i) => i.state)).toEqual(['available', 'hidden']); });
  it('he stands marked, calls once by name, says it, and E takes it', () => {
    boot([job()]); run(1); const n = w.people[0]; expect(n.person).toBe(GIVER); expect(w.markers.has('giver:j')).toBe(true); expect(w.said).toEqual([]);
    w.player.teleport({ x: n.position.x + 5, y: n.position.y, z: n.position.z }); run(12); expect(w.said).toEqual(['Nūr-Sîn!', 'One.', 'Two.']);
    w.uses.get('job:take:j').onUse(); expect(sys.active?.id).toBe('j'); expect(w.markers.has('giver:j')).toBe(false);
  });
  it('uses the real man if there is one, and gives him back his day', () => {
    const n = w.npcs.spawn({ person: GIVER, position: at(5) }); boot([job()]); run(1); expect(w.people).toHaveLength(1); expect(n.o.kind).toBe('stay');
    sys.start('j'); expect(n.o.kind).toBe('default'); run(1); expect(w.people).toHaveLength(1);
  });
  it('works in a city without people', () => { w.npcs.spawn = () => undefined; boot([job()]); run(1); expect(sys.start('j')).toBe(true); });
});
