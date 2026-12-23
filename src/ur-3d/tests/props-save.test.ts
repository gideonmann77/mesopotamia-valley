import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { PropDef } from '../src/core/api';
import { initRapier } from '../src/physics/world';
import { PropsSystem } from '../src/props/system';
import { world } from './player-harness';

/** What is left of the player's things after saving and loading. */
beforeAll(async () => { await initRapier(); });

function shop() {
  const w = world(), g: any = w.game, parts = new Map<string, any>();
  const mat = new THREE.MeshBasicMaterial();
  g.look.material = () => mat; g.look.shadows = () => {};
  g.city.anchors = () => []; g.city.buildingAt = () => -1; g.city.plan.buildings = [];
  g.npcs.get = (id: number) => (id === 7 ? { id: 7, name: 'Tarībum', position: { x: 0, y: 0, z: 0 } } : null);
  g.save = { register: (k: string, save: any, load: any) => parts.set(k, { save, load }) };
  const props = new PropsSystem(); props.init(g);
  const at = w.player.position, def = (o: Partial<PropDef> = {}): PropDef => ({ kind: 'jar', position: { x: at.x + 1, y: at.y, z: at.z }, ...o });
  return { w, props, def, save: () => JSON.parse(JSON.stringify(parts.get('props').save())), load: (d: any) => parts.get('props').load(d), count: () => props.stats().props };
}

describe('things kept in the save', () => {
  it('a thing set down stays where it was, with its name, owner and worth', () => {
    const a = shop();
    a.props.spawn(a.def({ name: 'jar of oil', holds: 'oil', value: 90, owner: 7, rotY: 1 }));
    const b = shop(); b.load(a.save());
    const [r] = b.props.near(a.def().position, 1);
    expect(r).toMatchObject({ kind: 'jar', name: 'jar of oil', value: 90, owner: 7, held: false });
    expect(r!.position.y).toBeCloseTo(a.props.near(a.def().position, 1)[0]!.position.y, 2);
    expect(b.count()).toBe(1);
  });
  it('what he holds he still holds', () => {
    const a = shop(); a.props.hold(a.props.spawn(a.def({ kind: 'stick', variant: 'club' })).id);
    const b = shop(); b.load(a.save());
    expect(b.props.held?.kind).toBe('stick');
    expect(b.count()).toBe(1);
  });
  it('broken things are gone, and loading takes away what came since', () => {
    const a = shop(); const s = a.props.spawn(a.def()); a.props.spawn(a.def({ kind: 'basket' })); a.props.smash(s.id);
    const saved = a.save(); a.props.spawn(a.def({ kind: 'crate' })); a.load(saved);
    expect(a.props.near(a.def().position, 3).map((p) => p.kind)).toEqual(['basket']);
  });
  it('a job that lays out its jar again after loading gets the jar that is there', () => {
    const jar = { name: 'the pledged jar', good: undefined };
    const a = shop(); a.props.hold(a.props.spawn(a.def(jar)).id);
    const b = shop(); b.load(a.save());
    const p = b.props.spawn(b.def(jar));
    expect(p.held).toBe(true);
    expect(b.count()).toBe(1);
    expect(b.props.spawn(b.def(jar)).id).not.toBe(p.id);
  });
  it('an owner who is no longer the same man owns nothing here, but it is still not the player\'s', () => {
    const a = shop(); a.props.spawn(a.def({ owner: 7 })); const d = a.save();
    const b = shop(); (b.w.game as any).npcs.get = () => ({ id: 7, name: 'Another' }); b.load(d);
    expect(b.props.near(b.def().position, 1)[0]).toMatchObject({ owner: null, claimed: true });
  });
});
