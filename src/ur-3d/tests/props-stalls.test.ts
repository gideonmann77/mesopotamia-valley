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
it('goods lie on a stall by day; at night, and where nobody keeps it, it is shut: only the table and the big jars', () => {
  const keeps: Record<string, number | null> = { a: 1, b: null };
  const g = propsGame(), props = new PropsSystem();
  g.npcs.keeperOf = (id: string) => keeps[id] ?? null;
  g.clock = { hour: 10, day: 1 }; g.player.teleport({ x: 60, y: 0, z: 0 }, Math.PI / 2);
  props.init(g); props.dressAnchors([at('a', 0), at('b', 12)]);
  const small = (x: number) => [...(props as any).recs.values()].filter((r: any) => Math.abs(r.p.x - x) < 5 && r.forSale && r.kind !== 'storage_jar').length;
  const tick = (n = 200) => { for (let i = 0; i < n; i++) { g.tick++; props.fixedUpdate(1 / 60); } };
  tick(); expect(small(0)).toBeGreaterThan(10); expect(small(12)).toBe(0);
  g.player.teleport({ x: 20, y: 0, z: 0 }, Math.PI / 2); g.clock.hour = 21; tick(); expect(small(0), 'not before his eyes').toBeGreaterThan(10);
  g.player.teleport({ x: 60, y: 0, z: 0 }, Math.PI / 2); tick(); expect(small(0)).toBe(0);
  g.clock.hour = 8; tick(); expect(small(0)).toBeGreaterThan(10);
});
