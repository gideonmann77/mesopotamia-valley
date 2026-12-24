import { describe, expect, it } from 'vitest';
import { Codex } from '../src/play/codex';
import { Whereabouts } from '../src/play/whereabouts';
import type { CodexEntry, CodexTrigger } from '../src/core/api';
import { fakeGame, run } from './play-fake';

const entry = (id: string, trigger?: CodexTrigger): CodexEntry => ({ id, title: id, text: id, mark: 'attested', topic: 't', trigger });
function boot(codex: CodexEntry[], content: object = {}) {
  const f = fakeGame();
  Object.assign(f.raw.content, { codex }, content);
  const c = new Codex();
  c.init(f.game);
  const found = () => f.log.filter((l) => l.type === 'discovered').map((l) => l.e.id);
  return { ...f, c, found };
}

describe('codex', () => {
  it('discovers once, and only what exists', () => {
    const { c, found, game } = boot([entry('codex.a'), entry('codex.b')]);
    expect(game.codex).toBe(c);
    c.discover('codex.a'); c.discover('codex.a'); c.discover('codex.nope');
    expect(found()).toEqual(['codex.a']);
    expect(c.has('codex.a')).toBe(true);
    expect(c.found.map((e) => e.id)).toEqual(['codex.a']);
    expect(c.total).toBe(2);
    expect(c.entry('codex.b')?.title).toBe('codex.b');
    expect(c.entry('codex.nope')).toBeNull();
  });
  it('finds a place and a district by entering, spacing out several at one door', () => {
    const { c, game, found } = boot([
      entry('codex.house', { kind: 'enter_place', ref: 'place.h' }), entry('codex.vault', { kind: 'enter_place', ref: 'place.h' }),
      entry('codex.wall', { kind: 'enter_district', ref: 'rampart' }),
    ]);
    run(c, 1);
    expect(found()).toEqual([]);
    game.events.emit('place-entered', { place: 'place.h' });
    expect(found()).toEqual(['codex.house']);
    run(c, 50);
    expect(found()).toEqual(['codex.house']);
    run(c, 15);
    expect(found()).toEqual(['codex.house', 'codex.vault']);
    game.events.emit('district-entered', { district: 'rampart', previous: null });
    run(c, 8);
    expect(c.has('codex.wall')).toBe(true);
  });
  it('meets a person when he is told something to his face, not by passing his door', () => {
    const { c, game, player, people, found } = boot([entry('codex.m', { kind: 'meet', ref: 'person.x' })]);
    people.push({ id: 5, person: 'person.x', role: 'priest', state: 'idle', position: { x: 0, y: 0, z: -9 } });
    game.events.emit('npc-spoke', { npc: 5, text: 'far' });
    expect([...c.met]).toEqual([]);
    people[0].position.z = -4; player.yaw = Math.PI;
    game.events.emit('npc-spoke', { npc: 5, text: 'behind him' });
    expect([...c.met]).toEqual(['person.x']);
    player.yaw = 0; player.velocity.z = -5;
    game.events.emit('npc-spoke', { npc: 5, text: 'running by' });
    expect(found()).toEqual([]);
    player.velocity.z = 0;
    game.events.emit('npc-spoke', { npc: 5, text: 'near' });
    expect(found()).toEqual(['codex.m']);
  });
  it('sees a thing only by looking at it for two seconds, near and in the clear', () => {
    const { c, city, player, raw, found } = boot([entry('codex.well', { kind: 'see', ref: 'anchor:well' })]);
    city.plan.anchors.push({ kind: 'well', x: 0, y: 0, z: -20 });
    run(c, 6);
    player.position.z = -12; player.yaw = Math.PI / 2;
    run(c, 30); // beside it, looking down the lane
    player.yaw = 0; run(c, 1.4); player.yaw = 1; run(c, 1); player.yaw = 0; run(c, 1.4);
    expect(found()).toEqual([]);
    player.yaw = 1; run(c, 1);
    raw.physics = { raycast: () => ({ distance: 2 }) };
    player.yaw = 0; run(c, 6); // through a wall
    expect(found()).toEqual([]);
    raw.physics = { raycast: () => null };
    run(c, 2.6);
    expect(found()).toEqual(['codex.well']);
  });
  it('sees people by name and by trade, and overhears at a place where he stops to listen', () => {
    const { c, city, game, player, people, found } = boot([
      entry('codex.p', { kind: 'see', ref: 'person.x' }), entry('codex.r', { kind: 'see', ref: 'role:porter' }), entry('codex.o', { kind: 'overhear', ref: 'place.t' }),
    ]);
    people.push({ id: 1, person: 'person.x', role: 'porter', state: 'talking', position: { x: 0, y: 0, z: -3 } });
    city.place = (id: string) => (id === 'place.t' ? { building: { x: 5, z: 0, hx: 3, hz: 3, rot: 0, baseY: 0 }, door: null, anchor: { x: 5, y: 0, z: 0 } } : null);
    run(c, 30);
    expect(found().sort()).toEqual(['codex.p', 'codex.r']);
    player.velocity.z = -4; game.events.emit('npc-spoke', { npc: 1, text: 'passing' });
    expect(c.has('codex.o')).toBe(false);
    player.velocity.z = 0; game.events.emit('npc-spoke', { npc: 1, text: 'news' });
    expect(c.has('codex.o')).toBe(true);
  });
  it('finds by doing: buying is silver out and goods in, selling the reverse', () => {
    const { c, game, found } = boot([
      entry('codex.pay', { kind: 'do', ref: 'pay' }), entry('codex.buy', { kind: 'do', ref: 'purchase' }), entry('codex.sell', { kind: 'do', ref: 'sale' }),
    ]);
    game.events.emit('silver-changed', { grains: 10, delta: -5, why: 'fine' });
    run(c, 10);
    expect(found()).toEqual(['codex.pay']);
    game.events.emit('silver-changed', { grains: 5, delta: -5, why: 'dates' });
    game.events.emit('item-changed', { item: 'good.dates', qty: 1, delta: 1 });
    run(c, 10);
    expect(c.has('codex.buy')).toBe(true);
    expect(c.has('codex.sell')).toBe(false);
    game.events.emit('item-changed', { item: 'good.dates', qty: 0, delta: -1 });
    game.events.emit('silver-changed', { grains: 15, delta: 10, why: 'dates' });
    run(c, 10);
    expect(c.has('codex.sell')).toBe(true);
  });
  it('lets what everybody knows come up in talk, once a noon and once an evening', () => {
    const { c, game, raw, people, found } = boot([1, 2, 3].map((n) => entry(`codex.k${n}`, { kind: 'start', ref: 'passing' })));
    people.push({ id: 1, role: 'porter', state: 'talking', position: { x: 0, y: 0, z: -2 } });
    let to: number | null = null; raw.system = (n: string) => (n === 'talk' ? { state: { with: to } } : null);
    const word = () => { game.events.emit('npc-spoke', { npc: 1, text: 'so they say' }); run(c, 70); };
    word(); game.events.emit('hour', { hour: 12, day: 1 }); word();
    expect(found()).toEqual([]);
    to = 1; word(); word();
    expect(found()).toEqual(['codex.k1']);
    game.events.emit('hour', { hour: 18, day: 1 }); word(); word();
    expect(found()).toEqual(['codex.k1', 'codex.k2']);
  });
  it('keeps notes on the game itself in the journal from the start, and never finds them', () => {
    const { c, game, found } = boot([{ ...entry('codex.evidence_marks', { kind: 'start', ref: 'dawn' }), topic: 'record' }, entry('codex.prices_averages', { kind: 'start', ref: 'purchase' }), entry('codex.a')]);
    expect(c.about.map((e) => e.id)).toEqual(['codex.evidence_marks', 'codex.prices_averages']);
    game.events.emit('hour', { hour: 6, day: 1 });
    game.events.emit('silver-changed', { grains: 5, delta: -5, why: 'dates' }); game.events.emit('item-changed', { item: 'good.dates', qty: 1, delta: 1 });
    c.discover('codex.evidence_marks'); run(c, 130);
    expect(found()).toEqual([]); expect(c.total).toBe(1); expect(c.entry('codex.evidence_marks')).not.toBeNull();
  });
  it('knows a roof that is not his own', () => {
    const { c, city, player } = boot([entry('codex.any', { kind: 'start', ref: 'roof' }), entry('codex.other', { kind: 'do', ref: 'roof_other' })]);
    city.plan.buildings.push({ id: 0, baseY: 0, height: 3.4, kind: 'house', access: 'private' }, { id: 1, baseY: 0, height: 3.4, kind: 'house', access: 'private' });
    city.buildingAt = () => 0;
    player.position.y = 3.4;
    run(c, 10);
    expect(c.has('codex.any')).toBe(true);
    expect(c.has('codex.other')).toBe(false);
    city.buildingAt = () => 1;
    run(c, 10);
    expect(c.has('codex.other')).toBe(true);
  });
  it('lets the people of the district tell of a place the city lacks', () => {
    const { c, city, raw, people, game, found } = boot([entry('codex.lost', { kind: 'enter_place', ref: 'place.gone' }), entry('codex.lost2', { kind: 'see', ref: 'place.gone' })],
      { place: () => ({ id: 'place.gone', district: 'karum' }) });
    city.plan.districts.push({ id: 'karum' }); city.districtAt = () => 'karum';
    people.push({ id: 1, role: 'porter', state: 'talking', position: { x: 0, y: 0, z: -2 } });
    raw.system = (n: string) => (n === 'talk' ? { state: { with: 1 } } : null);
    run(c, 1);
    game.events.emit('district-entered', { district: 'karum', previous: null }); run(c, 200);
    expect(found()).toEqual([]);
    game.events.emit('npc-spoke', { npc: 1, text: 'a' }); game.events.emit('npc-spoke', { npc: 1, text: 'b' });
    expect(found()).toEqual(['codex.lost']);
    run(c, 61); game.events.emit('npc-spoke', { npc: 1, text: 'c' });
    expect(found()).toEqual(['codex.lost', 'codex.lost2']);
  });
  it('saves found, met and waiting entries', () => {
    const list = [entry('codex.a', { kind: 'enter_place', ref: 'place.h' }), entry('codex.b', { kind: 'enter_place', ref: 'place.h' })];
    const a = boot(list);
    a.game.events.emit('place-entered', { place: 'place.h' });
    run(a.c, 1);
    const data = JSON.parse(JSON.stringify(a.saved.get('codex')!.save()));
    const b = boot(list);
    b.saved.get('codex')!.load(data);
    expect(b.c.has('codex.a')).toBe(true);
    expect(b.found()).toEqual([]);
    run(b.c, 65);
    expect(b.found()).toEqual(['codex.b']);
  });
});

describe('what is no lesson but his all the same', () => {
  const cup = { id: 'find.3', title: 'A cup', text: 'One. Two.', mark: 'attested' as const, topic: 'finds', where: 'Old quarter, in a loft', day: 2 };
  it('is kept apart from what is learned, once, without a notice', () => {
    const { c, found } = boot([entry('codex.a')]);
    c.addEntry(cup); c.addEntry({ ...cup, where: 'elsewhere' });
    expect(c.kept).toEqual([cup]);
    expect(c.has('find.3')).toBe(true); expect(c.entry('find.3')?.title).toBe('A cup');
    expect(c.found).toEqual([]); expect(c.total).toBe(1); expect(found()).toEqual([]);
  });
  it('cannot take the place of a lesson', () => {
    const { c } = boot([entry('codex.a')]);
    c.addEntry({ ...cup, id: 'codex.a' });
    expect(c.has('codex.a')).toBe(false); expect(c.kept).toEqual([]);
  });
  it('comes back from a save with where it was found, whoever loads first', () => {
    const a = boot([entry('codex.a')]); a.c.addEntry(cup);
    const data = JSON.parse(JSON.stringify(a.saved.get('codex')!.save()));
    const b = boot([entry('codex.a')]);
    b.saved.get('codex')!.load(data); b.c.addEntry({ ...cup, where: undefined });
    expect(b.c.kept).toEqual([cup]);
    b.saved.get('codex')!.load({ found: [], met: [] }); // an older save, or another game
    expect(b.c.kept).toEqual([]);
  });
});

describe('whereabouts', () => {
  const boot2 = () => { const f = fakeGame(); const w = new Whereabouts(); w.init(f.game); return { ...f, w }; };
  it('announces a district once it is really entered', () => {
    const { w, city, log } = boot2();
    run(w, 2);
    expect(log).toEqual([{ type: 'district-entered', e: { district: 'old_quarter', previous: null } }]);
    let d: string | null = 'precinct';
    city.districtAt = () => d;
    run(w, 0.25);          // a step over the line and back
    d = 'old_quarter';
    run(w, 2);
    expect(log.length).toBe(1);
    d = 'precinct';
    run(w, 2);
    d = null;
    run(w, 2);
    expect(log.slice(1)).toEqual([{ type: 'district-entered', e: { district: 'precinct', previous: 'old_quarter' } }]);
  });
  it('announces named buildings, not their roofs, and open places by their landmark', () => {
    const { w, city, player, log } = boot2();
    city.plan.buildings.push({ id: 0, place: 'place.shop', kind: 'shop', baseY: 0, height: 3.4 });
    city.plan.landmarks.push({ id: 'sq', place: 'place.little_square', x: 100, z: 0 }, { id: 's', place: 'place.shop', x: 0, z: 0 });
    city.buildingAt = (x: number) => (Math.abs(x) < 5 ? 0 : -1);
    player.position.y = 3.4;
    run(w, 2);
    const placed = () => log.filter((l) => l.type.startsWith('place')).map((l) => `${l.type} ${l.e.place}`);
    expect(placed()).toEqual([]);
    player.position.y = 0;
    run(w, 1);
    expect(placed()).toEqual(['place-entered place.shop']);
    player.position.x = 95;
    run(w, 1);
    player.position.x = 50;
    run(w, 1);
    expect(placed()).toEqual(['place-entered place.shop', 'place-left place.shop', 'place-entered place.little_square', 'place-left place.little_square']);
  });
});
