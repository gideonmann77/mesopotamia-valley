import { describe, expect, it } from 'vitest';
import { captions, TalkSystem } from '../src/talk/system';
import { fakeGame, run } from './play-fake';
import type { Choice } from '../src/talk/types';

/** A street with a potter in front of him, and a merchant with work round the corner. */
function street(o: { file?: unknown } = {}) {
  const f = fakeGame(), g = f.raw, said: { id: number; text: string }[] = [], orders = new Map<number, any>(), items = new Map<string, any>(), ways: any[] = [], heat: number[] = [], started: string[] = [], noises: any[] = [];
  const person = (id: number, x: number, z: number, more: any = {}) => { const n = { id, person: null, name: `Ilī-${id}`, role: 'townsperson', looks: { sex: 'm', age: 'adult' }, position: { x, y: 0, z }, yaw: 0, state: 'idle', district: 'old_quarter', regard: 0, met: false, ...more }; f.people.push(n); return n; };
  Object.assign(g.player, { eye: { x: 0, y: 1.6, z: 0 }, sprinting: false, forward: () => ({ x: 0, y: -0.1, z: -1 }) });
  Object.assign(g.npcs, {
    say: (id: number, text: string) => { said.push({ id, text }); }, order: (id: number, q: any) => orders.set(id, q), orderOf: (id: number) => orders.get(id) ?? { kind: 'default' }, label: () => 'A man',
    residentsOf: () => f.people.filter((n: any) => n.homeHere),
  });
  Object.assign(g, {
    paused: false, rand: () => 0, interact: { current: null, add: (i: any) => items.set(i.id, i), remove: (id: string) => items.delete(id) }, physics: { raycast: () => null },
    ui: { modal: false, waypoint: (l: any) => ways.push(l) }, heat: { level: 0, record: [], struggle: null, add: (p: number) => heat.push(p) }, props: { held: null }, animals: { all: [] },
    jobs: { all: [] as any[], active: null, start(id: string) { started.push(id); f.game.events.emit('job-started', { job: id }); return true; } },
    codex: { entry: (id: string) => ({ id }), discover: (id: string) => ways.push({ codex: id }) },
  });
  Object.assign(g.clock, { month: 8, dayOfMonth: 1 });
  g.city.place = (id: string) => ({ anchor: { x: 0, y: 0, z: 100 }, id });
  f.game.events.on('noise', (e) => noises.push(e));
  let shown: readonly Choice[] = [], hint: string | null = null;
  const keys = new EventTarget(), t = new TalkSystem({ view: () => ({ show: (c) => { shown = c; }, setHint: (h) => { hint = h; } }), file: o.file ? async () => o.file : undefined, keys });
  const potter = person(1, 0, -2, { person: 'person.ilum_nasir', name: 'Ilum-nāṣir', data: { title: 'the potter' } });
  t.init(f.game); run(t, 0.2);
  const press = (code: string) => { keys.dispatchEvent(Object.assign(new Event('keydown'), { code })); run(t, 0.05); };
  return { f, g, t, potter, person, said, orders, ways, heat, started, noises, press, item: () => items.get('npc:talk'), use: () => { items.get('npc:talk').onUse(); run(t, 0.05); }, shown: () => shown.map((c) => c.id), hint: () => hint, run: (s: number) => run(t, s), last: () => said.at(-1)!.text };
}

describe('talking to somebody', () => {
  it('offers whom he looks at, by trade until the name is known', () => {
    const s = street();
    expect(s.item().prompt()).toBe('Talk to a potter');
    s.potter.met = true; expect(s.item().prompt()).toBe('Talk to Ilum-nāṣir');
    s.g.player.forward = () => ({ x: 1, y: 0, z: 0 }); s.run(0.2); expect(s.item().prompt()).toBeNull();
  });
  it('he stops, turns and speaks; a number is an answer; walking off ends it and gives him back his day', () => {
    const s = street(); s.use();
    expect(s.orders.get(1)).toMatchObject({ kind: 'stay', anim: 'talk' });
    expect(s.last()).toContain('A jar?'); expect(s.shown()).toEqual(['who', 'news', 'work', 'where']);
    s.press('Digit1'); expect(s.last()).toContain('Ilum-nāṣir. My daughter'); expect(s.potter.met).toBe(true);
    s.g.player.position.z = 2.2; s.run(0.1);
    expect(s.shown()).toEqual([]); expect(s.orders.get(1)).toEqual({ kind: 'default' }); expect(s.t.state.with).toBeNull();
  });
  it('is not offered to those who chase, fight or flee, nor to an actor while his job runs', () => {
    const s = street();
    for (const state of ['chasing', 'fighting', 'fleeing', 'down']) { s.potter.state = state; s.run(0.2); expect(s.item().prompt()).toBeNull(); }
    s.potter.state = 'idle'; s.potter.scripted = true; s.g.jobs.active = { id: 'x' }; s.run(0.2); expect(s.item().prompt()).toBeNull();
    s.g.jobs.active = null; s.run(0.2); s.use(); expect(s.t.state.with).toBeNull(); expect(s.said).toHaveLength(1); expect(s.orders.size).toBe(0);
  });
  it('sends him to the nearest work, and sets the compass', () => {
    const s = street(); s.person(2, 0, 80, { person: 'person.iddin_amurrum', name: 'Iddin-Amurrum' }); s.person(3, 0, 300, { person: 'person.far', name: 'Far' });
    s.g.jobs.all = [{ id: 'far', giver: 'person.far', state: 'available', title: 'F' }, { id: 'oil', giver: 'person.iddin_amurrum', state: 'available', title: 'Oil' }];
    s.use(); s.press('Digit3'); s.run(8);
    expect(s.said.map((l) => l.text).join(' ')).toMatch(/Iddin-Amurrum is asking for a man\. A hundred paces, to the south/);
    expect(s.ways.at(-1)).toMatchObject({ id: 'job:oil', title: 'Iddin-Amurrum' });
  });
  it('a man with work hands it over to the jobs', () => {
    const s = street(); s.g.jobs.all = [{ id: 'clay', giver: 'person.ilum_nasir', state: 'available', title: 'Clay', blurb: 'Fetch clay.' }];
    s.use(); expect(s.shown()[0]).toBe('job'); s.press('Digit1'); expect(s.last()).toBe('Fetch clay.');
    s.press('Digit1'); expect(s.started).toEqual(['clay']); expect(s.shown()).toEqual([]);
  });
  it('points the way', () => {
    const s = street(); s.use(); s.press('Digit4'); expect(s.said).toHaveLength(1); expect(s.shown()).toEqual(['where:home', 'where:market', 'where:quay', 'more']);
    s.press('Digit2'); expect(s.last()).toMatch(/booths.*south/i); expect(s.orders.get(1).anim).toBe('point'); expect(s.ways.at(-1).id).toBe('talk:market');
  });
  it('breaks off at once when he is laid hold of, does wrong, or a job begins', () => {
    for (const go of [(s: any) => s.f.game.events.emit('player-grabbed', { by: 9 }), (s: any) => s.f.game.events.emit('crime', { kind: 'theft', at: { x: 0, y: 0, z: 0 } }), (s: any) => s.f.game.events.emit('job-started', { job: 'x' }), (s: any) => { s.g.heat.level = 2; }]) {
      const s = street(); s.use(); const n = s.said.length; go(s); s.run(0.05);
      expect(s.t.state.with).toBeNull(); expect(s.shown()).toEqual([]); expect(s.said.length).toBe(n); expect(s.orders.get(1)).toEqual({ kind: 'default' });
    }
  });
  it('leaves alone a man whom something else has sent off', () => {
    const s = street(); s.use(); s.orders.set(1, { kind: 'flee', from: 'player' }); s.run(0.05);
    expect(s.t.state.with).toBeNull(); expect(s.orders.get(1).kind).toBe('flee');
  });
  it('knows him again the same day, likes him a little better for it once, and keeps that in the save', () => {
    const s = street(); s.use(); expect(s.potter.regard).toBe(2); s.press('KeyT'); expect(s.t.state.with).toBeNull();
    s.use(); expect(s.last()).toMatch(/again/i); expect(s.potter.regard).toBe(2);
    const kept = JSON.parse(JSON.stringify(s.f.saved.get('talk')!.save()));
    const b = street(); b.f.saved.get('talk')!.load(kept); b.use(); expect(b.last()).toMatch(/again/i);
    const c = street(); c.g.clock.day = 2; c.f.saved.get('talk')!.load(kept); c.use(); expect(c.last()).toContain('A jar?');
    street().f.saved.get('talk')!.load(null);
  });
  it('goodwill has an end each day', () => {
    const s = street();
    for (let i = 0; i < 9; i++) { s.f.people.length = 0; const n: any = s.person(10 + i, 0, -2); s.run(0.2); s.use(); s.press('KeyT'); expect(n.regard).toBe(i < 5 ? 2 : 0); }
  });
  it('a robbed man says so', () => {
    const s = street(); s.f.game.events.emit('crime', { kind: 'theft', at: { x: 0, y: 0, z: 0 }, victim: 1 }); s.run(0.1); s.use();
    expect(s.shown()).toEqual(['who', 'sorry', 'where']); expect(s.potter.regard).toBe(0);
  });
  it('a hunted man gets no talk, and an enemy cries out', () => {
    const s = street(); s.g.heat.level = 2; s.use(); expect(s.t.state.with).toBeNull(); expect(s.said).toHaveLength(1); expect(s.noises).toHaveLength(0);
    s.potter.regard = -40; s.use(); expect(s.noises).toHaveLength(1);
  });
  it('asking the watch the way after a cry may go wrong', () => {
    const s = street(); s.potter.role = 'watch'; s.g.heat.level = 1; s.use(); s.press('Digit3'); s.press('Digit1');
    expect(s.heat).toEqual([15]); expect(s.t.state.with).toBeNull();
  });
  it('tells of what goes on in the street, and where', () => {
    const s = street(); s.f.game.events.emit('happening', { id: 'wrestlers', phase: 'began', at: { x: 60, y: 0, z: -2 } });
    s.use(); s.press('Digit2'); expect(s.last()).toMatch(/wrestling.*east/); expect(s.ways.at(-1)).toMatchObject({ kind: 'happening' });
  });
  it('T speaks to him when E is wanted for something else', () => {
    const s = street(); s.g.interact.current = { id: 'trade:sell' }; s.run(0.2); expect(s.hint()).toBe('Talk to a potter');
    s.press('KeyT'); expect(s.t.state.with).toBe(1); s.run(0.2); expect(s.hint()).toBeNull();
  });
  it('uses the writer’s lines once they are there, and does without a broken file', async () => {
    const s = street({ file: { byPerson: { 'person.ilum_nasir': { topics: [{ id: 'clay', ask: 'Good clay?', say: ['One.', 'Two.'], mark: 'invented' }] } } } });
    await Promise.resolve(); await Promise.resolve(); expect(s.t.state.writer).toBe(true);
    s.use(); s.press('Digit1'); s.press('Digit1'); s.press('Digit1');
    expect(s.t.state.with).toBe(1);
  });
  it('long answers come in captions', () => {
    expect(captions('One. // Two.')).toEqual(['One.', 'Two.']);
    expect(captions('A long one goes here. '.repeat(12)).every((c) => c.length <= 150)).toBe(true);
  });
});
