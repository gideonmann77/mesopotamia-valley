import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { initRapier } from '../src/physics/world';
import { PropsSystem } from '../src/props/system';
import type { Anchor } from '../src/core/api';
import { world } from './player-harness';

beforeAll(async () => { await initRapier(); });
function propsGame() {
  const g: any = world().game, mat = new THREE.MeshBasicMaterial();
  g.look.material = () => mat; g.look.shadows = () => {}; g.save = { register() {} };
  g.city.anchors = () => []; g.city.buildingAt = () => -1; g.city.waterAt = () => null; g.city.plan.buildings = []; g.npcs.near = () => []; g.npcs.get = () => null;
  return g;
}

const at = (id: string, x: number): Anchor => ({ id, kind: 'stall', what: 'pottery', x, y: 0, z: 0, rot: 0 }) as Anchor;
it('goods lie on a stall somebody keeps; one that nobody keeps is shut: only the table and the big jars', () => {
  const keeps: Record<string, number | null> = { a: 1, b: null };
  const g = propsGame(), props = new PropsSystem();
  g.npcs.keeperOf = (id: string) => keeps[id] ?? null;
  g.clock = { hour: 10, day: 1 }; g.player.teleport({ x: 60, y: 0, z: 0 }, Math.PI / 2);
  props.init(g); props.dressAnchors([at('a', 0), at('b', 12)]);
  const small = (x: number) => [...(props as any).recs.values()].filter((r: any) => Math.abs(r.p.x - x) < 5 && r.forSale && r.kind !== 'storage_jar').length;
  const tick = (n = 200) => { for (let i = 0; i < n; i++) { g.tick++; props.fixedUpdate(1 / 60); } };
  tick(); expect(small(0)).toBeGreaterThan(10); expect(small(12)).toBe(0);
  keeps.b = 2; g.player.teleport({ x: 20, y: 0, z: 0 }, 0); tick(); expect(small(12), 'not before his eyes').toBe(0);
  g.player.teleport({ x: 60, y: 0, z: 0 }, 0); tick(); expect(small(12)).toBeGreaterThan(10);
});

it('for half a minute he may pay the owner for what he broke, once', () => {
  const g = propsGame(), props = new PropsSystem(), uses = new Map<string, any>(), log: string[] = [], man = { id: 7, name: 'Tarībum', role: 'vendor', position: { x: 1, y: 0, z: 0 } };
  g.clock = { hour: 10, day: 1 }; g.player.teleport({ x: 0, y: 0, z: 0 }, 0);
  g.interact = { add: (i: any) => uses.set(i.id, i), remove: (id: string) => uses.delete(id), current: null };
  g.npcs.get = (id: number) => (id === 7 ? man : null); g.npcs.appease = (id: number) => log.push(`appeased ${id}`); g.npcs.say = () => {};
  g.wallet = { grains: 100, format: (n: number) => `${n} grains`, pay(n: number) { if (this.grains < n) return false; this.grains -= n; return true; } };
  g.events.on('damage-paid', (e: any) => log.push(`paid ${e.value}`)); g.events.on('crime', (e: any) => log.push(`${e.kind} ${e.value}`));
  props.init(g);
  const jar = () => props.spawn({ kind: 'jar', position: { x: 0.6, y: 0, z: 0 }, owner: 7, value: 12 } as any);
  const tick = (n: number) => { for (let i = 0; i < n; i++) { g.tick++; props.fixedUpdate(1 / 60); } };
  const smash = () => { const p = jar(); (props as any).blame.mark(p.position); props.smash(p.id); };
  smash(); smash(); tick(20);
  expect(uses.get('owe:7')?.prompt()).toBe('Pay for the damage — 24 grains');
  uses.get('owe:7').onUse(); tick(300);
  expect(log).toEqual(['damage 12', 'appeased 7', 'paid 24']); expect(g.wallet.grains).toBe(76); expect(uses.has('owe:7')).toBe(false);
  smash(); tick(60 * 31); expect(uses.has('owe:7')).toBe(false);
});
