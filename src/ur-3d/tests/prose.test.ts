import { beforeAll, describe, expect, it } from 'vitest';
import { theCity } from './jobs-fake';
import { fakeGame, run } from './play-fake';
import calendar from '../src/content/data/calendar.json';
import people from '../src/content/data/people.json';
import type { CityApi } from '../src/core/api';
import { ALL, Book, KEPT } from '../src/prose/book';
import { ASIDES, OVERHEARD, STANDINGS } from '../src/prose/data/overheard';
import { TYPE_CODEX } from '../src/prose/data/readings';
import codex from '../src/content/data/codex.json';
import { DEEDS, EVENTS, HOURS, MOONS, SIGHTS, sights, unknown, WEATHERS, hourName } from '../src/prose/triggers';
import { GAP, readingTime, Stage, type Moment } from '../src/prose/queue';
import type { Piece, ProseKind } from '../src/prose/types';
import { Prose } from '../src/prose/system';
import { JOBS } from '../src/jobs';

const words = (s: string) => s.trim().split(/\s+/).length;
const LONGEST: Record<ProseKind, number> = { thought: 30, place: 60, reading: 40, overheard: 20, aside: 20, chapter: 60 };
const FEASTS = (calendar as any).months.flatMap((m: any) => m.festivals.map((f: any) => f.id)) as string[];
let city: CityApi;
beforeAll(() => { city = theCity(); });

describe('the writing itself', () => {
  it('is as much as was asked for', () => {
    expect(KEPT.thought.length).toBeGreaterThanOrEqual(350);
    expect(KEPT.place.length).toBeGreaterThanOrEqual(120);
    expect(KEPT.reading.length).toBeGreaterThanOrEqual(150);
    expect(OVERHEARD.length).toBeGreaterThanOrEqual(300);
    expect(ASIDES.length).toBeGreaterThanOrEqual(80);
    expect(KEPT.chapter.length).toBeGreaterThanOrEqual(40);
  });
  it('gives every piece an id of its own, a mark, a trigger and a fit length', () => {
    expect(new Set(ALL.map((p) => p.id)).size).toBe(ALL.length);
    for (const p of ALL) {
      expect(['attested', 'inferred', 'invented'], p.text).toContain(p.mark);
      if (p.mark !== 'invented') expect(p.source, p.text).toBeTruthy();
      expect(p.trigger, p.text).toBeTruthy();
      expect(words(p.text), p.text).toBeGreaterThan(0);
      expect(words(p.text), p.text).toBeLessThanOrEqual(LONGEST[p.kind]);
      if (p.kind === 'place' || p.kind === 'chapter') expect(p.title, p.text).toBeTruthy();
      expect(p.text, p.text).not.toMatch(/\s>\s|\s{2}|undefined|~/);
    }
    for (const o of OVERHEARD) if (o.reply) { expect(words(o.reply), o.reply).toBeLessThanOrEqual(20); expect(o.reply).not.toContain('>'); }
  });
  it('calls on nothing that is not in the city', () => {
    const more = { people: new Set((people as { id: string }[]).map((p) => p.id)), jobs: new Set(JOBS.map((j) => j.id)), feasts: new Set(FEASTS), standings: STANDINGS };
    expect(ALL.map((p) => unknown(p.trigger, city.plan, more)).filter(Boolean)).toEqual([]);
    const after = new Set(ALL.flatMap((p) => [p.after, p.before]).filter(Boolean));
    for (const j of after) expect(more.jobs.has(j!), j).toBe(true);
    for (const c of Object.values(TYPE_CODEX)) expect((codex as { id: string }[]).some((x) => x.id === c), c).toBe(true);
  });
  it('has something for every quarter, deed, hour, sight and feast', () => {
    const got = new Set(ALL.map((p) => p.trigger));
    for (const d of city.plan.districts) { expect(got.has(`district:${d.id}`), d.id).toBe(true); expect(got.has(`idle:${d.id}`), d.id).toBe(true); }
    const all = (kind: string, l: readonly string[]) => { for (const x of l) expect(got.has(`${kind}:${x}`), `${kind}:${x}`).toBe(true); };
    all('do', DEEDS); all('hour', HOURS); all('moon', MOONS); all('weather', WEATHERS); all('see', SIGHTS); all('event', EVENTS);
    all('feast', FEASTS);
    for (const b of city.plan.buildings) if (b.place) expect(got.has(`place:${b.place}`), b.place).toBe(true);
    const there = new Set(sights(city).map((s) => s.id));
    for (const s of SIGHTS) if (!/harbour|river|canal|marsh/.test(s)) expect(there.has(s), s).toBe(true);
  });
  it('does not speak of his mother as dead until he has been told', () => {
    for (const p of ALL) if (/(Her voice was|ears have not|my mother('s)? (death|grave))|slept over my father, my mother/i.test(p.text)) expect(p.after ?? p.trigger, p.text).toMatch(/opening/);
  });
});

const M = (o: Partial<Moment> = {}): Moment => ({ blocked: false, hushed: false, job: false, running: false, x: 0, z: 0, ...o });
const P = (kind: ProseKind, id: string = kind): Piece => ({ id, kind, mark: 'invented', trigger: 'x', text: 'A few words.' });
const o = (kind: ProseKind, id: string = kind, patience = 500) => ({ piece: P(kind, id), seconds: 5, patience });

describe('one thing at a time', () => {
  it('shows the weightier first and never two at once', () => {
    const s = new Stage(), seen: string[] = [];
    for (const k of ['overheard', 'thought', 'place', 'chapter'] as const) s.offer(o(k), 0);
    let prev: string | null = null, quiet = 0;
    for (let t = 0; t < 60; t += 0.25) {
      const id = s.tick(t, M())?.piece.id ?? null;
      if (id && id !== prev) { if (prev === null && seen.length) expect(quiet).toBeGreaterThanOrEqual(1.25); seen.push(id); }
      expect(id === null || prev === null || id === prev, 'a breath between two').toBe(true);
      quiet = id ? 0 : quiet + 0.25; prev = id;
    }
    expect(seen).toEqual(['chapter', 'place', 'thought', 'overheard']);
  });
  it('keeps forty-five seconds between two thoughts', () => {
    const s = new Stage(), starts: number[] = [];
    for (let t = 0; t < 200; t += 0.25) {
      s.offer(o('thought', `n${t}`), t);
      const c = s.tick(t, M()); if (c && c.since === t) starts.push(t);
    }
    expect(starts.length).toBeGreaterThan(2);
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(GAP.full.thought);
  });
  it('gives way at once to a chase, and says nothing while it lasts', () => {
    const s = new Stage(); s.offer(o('thought'), 0);
    expect(s.tick(0, M())).toBeTruthy();
    expect(s.tick(1, M({ blocked: true }))).toBeNull();
    s.offer(o('reading'), 1); s.offer(o('place'), 1);
    for (let t = 1; t < 30; t += 0.25) expect(s.tick(t, M({ blocked: true }))).toBeNull();
  });
  it('waits for whoever is speaking, and for the pauses of a job', () => {
    const s = new Stage(); s.offer(o('thought'), 0);
    expect(s.tick(0, M({ hushed: true }))).toBeNull();
    s.offer(o('chapter'), 0); s.offer(o('overheard'), 0);
    expect(s.tick(1, M({ job: true }))?.piece.kind).toBe('thought');
    for (let t = 7; t < 40; t += 0.25) expect(s.tick(t, M({ job: true }))).toBeNull();
    expect(s.tick(41, M())?.piece.kind).toBe('chapter');
  });
  it('puts what he chose to read before everything, and away when he walks on', () => {
    const s = new Stage(); s.offer(o('place'), 0); s.tick(0, M());
    s.offer(o('reading'), 1);
    expect(s.tick(1, M({ hushed: true, job: true }))?.piece.kind).toBe('reading');
    expect(s.tick(3, M({ x: 3 }))?.piece.kind).toBe('reading');
    expect(s.tick(3.5, M({ x: 6 }))).toBeNull();
  });
  it('forgets what has gone stale, and obeys the setting', () => {
    const s = new Stage(); s.offer(o('thought', 'a', 10), 0);
    expect(s.tick(11, M())).toBeNull();
    s.level = 'light'; s.offer(o('overheard'), 12); expect(s.tick(12, M())).toBeNull();
    s.level = 'off'; s.offer(o('reading'), 13); expect(s.tick(13, M())).toBeNull();
  });
  it('gives time enough to read', () => { for (const p of ALL) if (p.kind !== 'overheard') expect(readingTime(p.text) / words(p.text), p.text).toBeGreaterThan(0.33); });
});

describe('the book of what he has read and thought', () => {
  const book = (done: string[] = []) => { let n = 0; return new Book(() => ((n = (n * 7 + 3) % 97) / 97), (j) => done.includes(j)); };
  it('says nothing twice until a pool is spent', () => {
    const b = book(), said = new Set<string>(), size = KEPT.thought.filter((p) => p.trigger === 'idle:karum' && b.fits(p)).length;
    for (let i = 0; i < size; i++) { const p = b.pick('thought', 'idle:karum', true)!; expect(said.has(p.id)).toBe(false); said.add(p.id); b.spend(p); }
    expect(b.pick('thought', 'idle:karum')).toBeNull();
    expect(b.pick('thought', 'idle:karum', true)).toBeTruthy();
  });
  it('keeps back what he cannot know yet', () => {
    const p = KEPT.thought.find((x) => x.after === 'opening')!;
    expect(book().fits(p)).toBe(false); expect(book(['opening']).fits(p)).toBe(true);
  });
  it('comes back from a save as it was', () => {
    const b = book(); b.spend(KEPT.reading[3]!); b.spend(KEPT.thought[5]!); b.first('swim');
    const c = book(); c.load(JSON.parse(JSON.stringify(b.save())));
    expect(c.count('reading')).toBe(1); expect(c.first('swim')).toBe(false); expect([...c.found]).toEqual([...b.found]);
    c.load({ found: ['reading.nonsense'] }); expect(c.found.size).toBe(0);
  });
});

describe('in the city', () => {
  function world() {
    const f = fakeGame(), said: { id: number; text: string; opts: any }[] = [], g = f.raw;
    g.city = city; g.clock = { hour: 9, day: 1, month: 8, dayOfMonth: 1, moonAge: 0.5, isNight: () => false };
    Object.assign(g.player, { eye: { x: 0, y: 1.6, z: 0 }, forward: () => ({ x: 1, y: 0, z: 0 }), health: 100, sprinting: false, crouching: false });
    g.settings = {}; g.rand = () => 0.3; g.jobs = { all: [], active: null }; g.heat = { level: 0, record: [] }; g.wallet = { grains: 100 }; g.ui = { modal: false, overhead: () => {} };
    g.physics = { raycast: () => null }; g.content.calendar = calendar; g.tick = 0; g.animals = { all: [] };
    g.npcs.say = (id: number, text: string, opts: any) => { said.push({ id, text, opts }); }; g.npcs.pursuers = () => [];
    const put = (x: number, z: number) => { g.player.position = { x, y: city.heightAt(x, z), z }; g.player.eye = { x, y: city.heightAt(x, z) + 1.6, z }; };
    const n = city.nearestNode(430, 360); put(n.x, n.z);
    const p = new Prose(); p.init(g);
    return { g, p, said, put, events: f.game.events, people: f.people };
  }
  it('meets a new quarter with a card, and then a thought', () => {
    const w = world(); w.events.emit('district-entered', { district: 'karum', previous: null });
    run(w.p, 1); expect(w.p.state.showing).toMatchObject({ kind: 'place', trigger: 'district:karum' });
    run(w.p, 32); const kinds = [...w.p.book.found].map((x) => x.split('.')[0]);
    expect(kinds).toContain('thought');
  });
  it('keeps still while the watch is after him and speaks of it afterwards', () => {
    const w = world(); w.g.heat.level = 3; w.events.emit('heat-changed', { level: 3, previous: 0 });
    w.events.emit('district-entered', { district: 'karum', previous: null });
    for (let i = 0; i < 40; i++) { run(w.p, 0.5); expect(w.p.state.showing).toBeNull(); }
    w.g.heat.level = 0; w.events.emit('heat-changed', { level: 0, previous: 3 });
    const heard: string[] = []; for (let i = 0; i < 80; i++) { run(w.p, 1); if (w.p.state.showing) heard.push(w.p.state.showing.trigger); }
    expect(heard).toContain('heat:over3');
  });
  it('lets two people talk over their own heads, in front of him, a line and its answer', () => {
    const w = world(), at = w.g.player.position;
    for (const [i, dx] of [[1, 5], [2, 6.5]] as const) w.people.push({ id: i, role: 'townsperson', person: null, state: 'talking', active: true, regard: 0, looks: { sex: 'm' }, position: { x: at.x + dx, y: at.y, z: at.z } });
    run(w.p, 200);
    expect(w.said.length).toBeGreaterThan(1);
    for (const s of w.said) expect(s.opts.ambient).toBe(true);
    const line = OVERHEARD.find((l) => l.text === w.said[0]!.text)!;
    expect(w.said[1]!.text).toBe(line.reply); expect(w.said[1]!.id).not.toBe(w.said[0]!.id);
    expect(w.said.length).toBeLessThan(14);
  });
  it('says nothing from behind him, or where there are no labels to say it with', () => {
    for (const change of [(w: ReturnType<typeof world>) => { w.g.player.forward = () => ({ x: -1, y: 0, z: 0 }); }, (w: ReturnType<typeof world>) => { delete w.g.ui.overhead; }]) {
      const w = world(), at = w.g.player.position; change(w);
      for (const i of [1, 2]) w.people.push({ id: i, role: 'townsperson', state: 'talking', active: true, regard: 0, looks: { sex: 'm' }, position: { x: at.x + 4 + i, y: at.y, z: at.z } });
      run(w.p, 150); expect(w.said).toEqual([]);
    }
  });
  it('writes his page in the morning, one a day, and a feast before all', () => {
    const w = world(); w.g.clock.day = 5; w.g.clock.dayOfMonth = 5; w.events.emit('slept', { day: 5 }); run(w.p, 12);
    expect(w.p.state.showing?.kind).toBe('chapter');
    const f = world(); f.g.clock.dayOfMonth = 15; f.g.clock.day = 15; f.events.emit('slept', { day: 15 }); run(f.p, 12);
    expect(f.p.state.showing?.trigger).toBe('feast:rite.full_moon');
  });
  it('leaves him alone while he is talking to somebody', () => {
    const w = world(); w.g.system = () => ({ state: { with: 3 } }); w.events.emit('district-entered', { district: 'karum', previous: null });
    run(w.p, 10); expect(w.p.state.showing).toBeNull();
    w.g.system = () => ({ state: { with: null } }); run(w.p, 1); expect(w.p.state.showing).toBeTruthy();
  });
  it('rues the squares when he leaves the board without his stake, and not when he has won', () => {
    for (const won of [false, true]) {
      const w = world(), at = w.g.player.position, heard: string[] = [];
      w.events.emit('silver-changed', { grains: 90, delta: -10, why: 'staked on the squares' });
      run(w.p, 3); if (won) w.events.emit('silver-changed', { grains: 110, delta: 20, why: 'won on the squares' });
      w.put(at.x + 8, at.z); for (let i = 0; i < 200; i++) { run(w.p, 1); if (w.p.state.showing) heard.push(w.p.state.showing.trigger); }
      expect(heard.includes('do:squares_lost')).toBe(!won);
    }
  });
  it('is silent when it is turned off', () => {
    const w = world(); w.g.settings.prose = 'off'; w.events.emit('district-entered', { district: 'karum', previous: null }); run(w.p, 60);
    expect(w.p.state.showing).toBeNull(); expect(w.p.book.found.size).toBe(0);
  });
  it('knows every hour of the day by name or lets it pass', () => { for (let h = 0; h < 24; h++) { const n = hourName(h); if (n) expect(HOURS).toContain(n); } });
});
