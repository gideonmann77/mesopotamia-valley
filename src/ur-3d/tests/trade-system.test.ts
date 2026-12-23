import { beforeEach, describe, expect, it } from 'vitest';
import type { Interactable, Npc, NpcRole } from '../src/core/api';
import { createEventBus } from '../src/core/events';
import { Wallet } from '../src/play/wallet';
import { TradeSystem } from '../src/play/trade';

const GOODS = [
  { id: 'good.tin', name: 'Tin', unit: 'mina', price: 720, prop: 'ingot', mark: 'attested' },
  { id: 'good.sesame_oil', name: 'Sesame oil', unit: 'sila', price: 28.8, lot: 10, lotName: 'jar of sesame oil', prop: 'jar', mark: 'attested' },
];

function world() {
  const items = new Map<string, Interactable>(), people: Npc[] = [];
  const at = { x: 0, y: 0, z: 0 };
  const props: any = { held: null, all: new Map(), get: (id: number) => props.all.get(id) ?? null, remove: (id: number) => { props.all.delete(id); if (props.held?.id === id) props.held = null; } };
  const g: any = {
    events: createEventBus(), tick: 0, props, clock: { month: 8 }, player: { position: at },
    save: { register() {} }, audio: { play() {} }, ui: { addMarker() {}, removeMarker() {} },
    interact: { add: (i: Interactable) => items.set(i.id, i), remove() {} },
    content: { good: (id: string) => GOODS.find((x) => x.id === id) ?? null },
    npcs: { all: people, get: (id: number) => people.find((n) => n.id === id) ?? null, near: (_p: any, _r: number, f: any) => people.filter(f), say() {}, order() {},
      spawn: (d: any) => { const n = person(d.role); return n; } },
    city: { districtAt: () => 'q', plan: { districts: [{ id: 'q', kind: 'quarter' }] }, heightAt: () => 0, nearestNode: () => ({ x: 0, y: 0, z: 0 }), anchors: () => [{ x: 0, y: 0, z: 0 }] },
  };
  const person = (role: NpcRole) => { const n: any = { id: people.length + 1, person: null, name: role, role, position: at, state: 'idle', district: 'q', regard: 0 }; people.push(n); return n as Npc; };
  const wallet = new Wallet(); wallet.init(g); wallet.items.clear();
  const trade = new TradeSystem(); trade.init(g);
  const settle = () => { for (let i = 0; i < 240; i++) { g.tick++; trade.fixedUpdate(); } };
  /** Take a prop that is another man's and keep it past the grace. */
  const steal = (id: number, good: string, value: number, inHand: boolean) => {
    const p: any = { id, good, value, owner: 99, kind: 'jar' };
    props.all.set(id, p); g.tick += 1000;
    g.events.emit('prop-taken', { propId: id, kind: 'jar', at, owner: 99, value });
    if (inHand) props.held = p; else { props.all.delete(id); wallet.give(good, GOODS.find((x) => x.id === good)!.lot ?? 1); }
    p.owner = null; g.tick += 360; // the props module lets go of the owner once it has called it theft
    g.events.emit('crime', { kind: 'theft', at, value, victim: 99 });
  };
  return { g, items, person, wallet, trade, settle, steal, prompt: () => items.get('trade:sell')!.prompt() };
}

describe('stolen goods in the hands and in the bag', () => {
  let w: ReturnType<typeof world>;
  beforeEach(() => { w = world(); });

  it('an honest merchant buys his own mina and not the stolen one', () => {
    const m = w.person('merchant');
    w.wallet.give('good.tin', 1); w.steal(5, 'good.tin', 720, false);
    expect(w.trade.stolenQty('good.tin')).toBe(1);
    expect(w.trade.sell(m.id, 'good.tin', 2)).toBe(false);
    expect(w.trade.sell(m.id, 'good.tin', 1)).toBe(true);
    expect(w.trade.sell(m.id, 'good.tin', 1)).toBe(false);
  });
  it('the fence takes it at two fifths of the selling price', () => {
    w.person('merchant'); w.settle();
    const fence = w.g.npcs.all.find((n: Npc) => n.role === 'boatman');
    w.steal(5, 'good.tin', 720, false);
    const before = w.wallet.grains;
    expect(w.trade.buyersFor('good.tin', true).map((b) => b.npc)).toEqual([fence.id]);
    expect(w.trade.sell(fence.id, 'good.tin', 1)).toBe(true);
    expect(w.wallet.grains - before).toBe(Math.round(612 * 0.4));
    expect(w.trade.stolenQty('good.tin')).toBe(0);
  });
  it('a jar in the hands is not for sale until paid for; stolen, no honest man is offered it', () => {
    const m = w.person('merchant');
    const jar: any = { id: 7, good: 'good.sesame_oil', value: 288, owner: 99, kind: 'jar' };
    w.g.props.all.set(7, jar); w.g.props.held = jar; w.settle();
    expect(w.prompt()).toBeNull();
    jar.owner = null; m.regard = 0; w.settle();
    expect(w.prompt()).toBe('Sell jar of sesame oil — 1 shekel 65 grains');
    m.regard = -60; w.settle();
    expect(w.prompt()).toBe('Will not deal with you');
  });
  it('a stolen jar in the hands is priced by the fence only, and nothing is while the grace to pay runs', () => {
    w.person('merchant');
    w.steal(7, 'good.sesame_oil', 288, true); w.settle(); w.settle();
    expect(w.prompt()).toContain('98 grains');
    w.g.props.held = null; w.g.props.all.clear(); w.wallet.give('good.tin', 1); w.settle();
    expect(w.prompt()).toContain('Sell tin');
    w.g.events.emit('prop-taken', { propId: 8, kind: 'jar', at: { x: 0, y: 0, z: 0 }, value: 6 }); w.settle();
    expect(w.prompt()).toBeNull();
    w.settle(); w.settle();
    expect(w.prompt()).toContain('Sell tin');
  });
  it('E sells what is held, whole', () => {
    w.person('merchant');
    const jar: any = { id: 7, good: 'good.sesame_oil', value: 288, owner: null, kind: 'jar' };
    w.g.props.all.set(7, jar); w.g.props.held = jar; w.settle();
    const before = w.wallet.grains; w.items.get('trade:sell')!.onUse();
    expect(w.wallet.grains - before).toBe(245); expect(w.g.props.held).toBeNull();
  });
  it('before the judges the stolen things go back, his own stay', () => {
    w.wallet.give('good.tin', 3); w.steal(5, 'good.tin', 720, false); w.steal(6, 'good.sesame_oil', 288, true);
    w.trade.surrenderStolen();
    expect(w.wallet.items.get('good.tin')).toBe(3); expect(w.g.props.held).toBeNull();
    expect(w.trade.stolenQty('good.tin')).toBe(0);
  });
});
