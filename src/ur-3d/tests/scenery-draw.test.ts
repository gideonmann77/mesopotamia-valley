import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { createCityApi, type City } from '../src/city/queries';
import { generatePlan } from '../src/city/plan';
import type { Game } from '../src/core/api';
import { Flock, Sow } from '../src/scenery/flock';
import { models } from '../src/scenery/furniture';
import { baking, Lights, lit } from '../src/scenery/lights';
import { arrange, type Arrangement } from '../src/scenery/place';
import { flocks } from '../src/scenery/sowing';
import { Stage } from '../src/scenery/stage';

let city: City, a: Arrangement, herd: Flock[], stage: Stage;
const mats = new Map<string, THREE.Material>();
const game = { look: { material: (n: string) => { let m = mats.get(n); if (!m) mats.set(n, (m = new THREE.MeshBasicMaterial())); return m; }, shadows: () => {} } } as unknown as Game;
beforeAll(() => { city = createCityApi(generatePlan(1740)); a = arrange(city); const g = (x: number, z: number) => city.heightAt(x, z); herd = flocks(a, g).map((d) => new Flock(game, d, g)); stage = new Stage(game, models(), a.puts); }, 60000);

/** Calls and triangles of all this module draws from a point, as the system asks for them. */
function cost(x: number, up: number, z: number, yaw: number, pitch = 0, scale = 1) {
  const y = city.heightAt(x, z) + up, cam = new THREE.PerspectiveCamera(89, (16 / 9) * 1.12, 0.1, 4000); cam.position.set(x, y, z); cam.rotation.set(pitch, yaw, 0, 'YXZ'); cam.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), v = { x, y, z, frustum, quality: scale, budget: 1e9, stamp: 1 };
  let calls = 0, tris = 0; const by: string[] = [];
  for (const f of herd) { f.refresh(v, scale); for (const m of f.group.children as THREE.InstancedMesh[]) if (m.visible) { calls++; const t = (m.count * m.geometry.index!.count) / 3; tris += t; by.push(`${m.name} ${m.count}x${m.geometry.index!.count / 3}`); } }
  stage.refresh(x, z, scale); calls += stage.batches; let built = 0;
  for (const b of stage.group.children as THREE.BatchedMesh[]) for (let i = 0; i < b.instanceCount; i++) if (b.getVisibleAt(i)) built += b.getGeometryRangeAt(b.getGeometryIdAt(i))!.indexCount / 3;
  return { calls, tris: Math.round(tris), built: Math.round(built), by };
}
const VIEWS: [string, number, number, number, number][] = [['home roof', 430, 5.5, 339, 0.7], ['home roof west', 430, 5.5, 339, 2], ['grove', 676, 1.6, 352, 1], ['marsh', -620, 1.7, 800, 2.1], ['marsh west', -700, 1.7, 850, -0.5], ['fields', 800, 3, 322, -0.9], ['wall to fields', 560, 9, 150, -1.6], ['kiln field', 700, 4, -440, 0], ['harbour', 402, 1.7, -8, 3.1], ['river', -330, 1.7, 300, 0], ['over the river', -300, 1.7, 300, 1.22], ['terrace', 90, 28, 0, 2.2], ['reed pool', 880, 1.7, 700, 1]];

describe('what the scenery costs to draw', () => {
  it('keeps within 60 calls and 400k triangles', () => {
    const over: string[] = [], all: string[] = [];
    for (const [n, x, up, z, yaw] of VIEWS) { const c = cost(x, up, z, yaw), top = c.by.map((s) => ({ s, t: s.match(/(\d+)x(\d+)$/)! })).sort((p, q) => +q.t[1]! * +q.t[2]! - +p.t[1]! * +p.t[2]!).slice(0, 5).map((q) => q.s).join(', '); const line = `${n}: ${c.calls} calls, plants ${c.tris}, built (all round) ${c.built}: ${top}`; all.push(line); if (c.calls > 60 || c.tris + c.built * 0.4 > 400_000) over.push(line); }
    if (import.meta.env.VITE_SHOW) console.info(all.join('\n')); expect(over.join('\n')).toBe('');
  });
  it('costs far less on low', () => { for (const [n, x, up, z, yaw] of VIEWS) { const c = cost(x, up, z, yaw, 0, 0.55); expect(c.tris + c.built * 0.4, n).toBeLessThan(260_000); } });
  it('sows the same plants each time, and no crops or grass on ways and floors', () => {
    const defs = flocks(a, (x, z) => city.heightAt(x, z)), at = (name: string, x0: number, z0: number) => { const s = new Sow(), d = defs.find((q) => q.name === name)!; d.levels[0]!.sow(x0, z0, d.cell, s); return s; };
    for (const n of ['stubble', 'grass', 'reeds']) expect(at(n, 912, 304).m).toEqual(at(n, 912, 304).m);
    let count = 0; for (const n of ['stubble', 'barley', 'furrows', 'grass', 'camel-thorn']) for (let x = 640; x < 1100; x += 48) for (let z = 200; z < 600; z += 48) { const m = at(n, Math.floor(x / 16) * 16, Math.floor(z / 16) * 16).m; for (let i = 0; i < m.length; i += 16) { const X = m[i + 12]!, Z = m[i + 14]!; count++; expect(a.site.way(X, Z), `${n} ${X},${Z}`).toBeGreaterThan(-0.7); expect(city.buildingAt(X, Z), n).toBe(-1); } } expect(count).toBeGreaterThan(500);
  });
});
describe('lamps and fires', () => {
  it('lights the nearest lamps when there are more than the cap, and puts them all out again', () => {
    let on = 0; const near = new Set<number>(), clock = { hour: 20 }, g = { clock, look: { addLamp: (p: { x: number }) => { on++; near.add(p.x); return { remove: () => { on--; near.delete(p.x); } }; } } } as unknown as Game;
    const far = Array.from({ length: 1000 }, (_, i) => ({ x: 300 - i * 0.3, y: 0, z: 0, kind: 'roof' as const })), l = new Lights(g, far, []);
    l.refresh(0, 0); expect(on).toBeLessThanOrEqual(420); expect(near.has(far[999]!.x)).toBe(true); expect(near.has(300)).toBe(false); l.refresh(9000, 0); expect(on).toBe(0);
  });
  it('burn at their hours', () => {
    expect(baking(6)).toBe(true); expect(baking(12)).toBe(false); expect(lit('fire', 12, 1)).toBe(true); expect(lit('door', 12, 1)).toBe(false);
    const n = (h: number) => Array.from({ length: 200 }, (_, i) => lit('door', h, i)).filter(Boolean).length; expect(n(20)).toBe(200); expect(n(24.5 % 24)).toBeLessThan(150); expect(n(3)).toBeLessThan(80);
  });
});
