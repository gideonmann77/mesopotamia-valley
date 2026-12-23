import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Building, CityPlan, Game } from '../src/core/api';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { HousesSystem } from '../src/houses/system';
import { createSystems as monuments } from '../src/monuments';
import { RULES } from '../src/npc/body/lod';
import { Visuals } from '../src/props/visuals';

/**
 * What houses, monuments and props may take of a frame (docs/v2/architecture.md §4), counted without a
 * browser: draw calls and triangles as three would count them, from places like those of the tour.
 * `tools/perf-census.mjs` counts the same in the game.
 */
const mats = new Map<string, THREE.Material>(), material = (n: string) => { let m = mats.get(n); if (!m) { mats.set(n, (m = new THREE.MeshBasicMaterial())); m.name = n; } return m; };
let k = 0; const none = { remove() {}, setPosition() {} }, handle = () => ++k;
let plan: CityPlan, game: Game, houses: HousesSystem, stone: ReturnType<typeof monuments>[number], groups: { houses: THREE.Object3D; monuments: THREE.Object3D };
beforeAll(async () => {
  plan = generatePlan(1740); const scene = new THREE.Scene();
  game = { city: createCityApi(plan), scene, settings: { quality: 'high' }, camera: new THREE.PerspectiveCamera(75, 16 / 9, 0.12, 4000), heat: {}, player: null, events: { on() {} },
    look: { material, shadows: (o: THREE.Object3D, cast: boolean) => o.traverse((q) => { q.castShadow = cast; }), addLamp: () => none, addSmoke: () => none },
    physics: { addStaticBox: handle, addStaticBoxQ: handle, addStaticCylinder: handle, addStaticTrimesh: handle, removeStatic() {} } } as unknown as Game;
  game.camera.rotation.order = 'YXZ'; game.camera.position.set(plan.start.x, plan.start.y + 1.6, plan.start.z);
  houses = new HousesSystem(); houses.init(game); stone = monuments()[0]!; await stone.init!(game);
  groups = { houses: houses.group, monuments: scene.children.find((c) => c.name === 'monuments')! };
}, 120000);

/** Calls and triangles in the camera's view, and how many meshes could be drawn into a shadow map. */
function count(root: THREE.Object3D, cam: THREE.PerspectiveCamera) {
  cam.updateMatrixWorld(); const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), ball = new THREE.Sphere(), m = new THREE.Matrix4();
  let calls = 0, tris = 0, casters = 0;
  root.traverseVisible((o) => {
    const mesh = o as THREE.Mesh, b = o as THREE.BatchedMesh; if (!mesh.isMesh) return; if (o.castShadow) casters++; if (!o.layers.test(cam.layers)) return;
    if (!b.isBatchedMesh) { if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere(); if (f.intersectsSphere(mesh.geometry.boundingSphere!)) { calls++; tris += Math.min(mesh.geometry.index!.count, mesh.geometry.drawRange.count) / 3; } return; }
    let any = 0; for (let i = 0; i < b.maxInstanceCount; i++) { try { if (!b.getVisibleAt(i)) continue; } catch { continue; } const g = b.getGeometryIdAt(i); b.getMatrixAt(i, m); if (f.intersectsSphere(b.getBoundingSphereAt(g, ball)!.applyMatrix4(m))) any += b.getGeometryRangeAt(g)!.count / 3; }
    if (any) { calls++; tris += any; }
  });
  return { calls, tris: Math.round(tris), casters };
}
/** Stand there, let everything within reach be built, and look round. */
function round(x: number, y: number, z: number, quality: 'medium' | 'high') {
  game.settings.quality = quality; const cam = game.camera; cam.position.set(x, y, z);
  // `update` builds and lets go a few milliseconds a frame: have it all, then give it frames enough to let go of the rest.
  houses.settle(); for (let i = 0; i < 40; i++) { houses.update(); stone.update!(1 / 60); }
  const worst = { houses: { calls: 0, tris: 0, casters: 0 }, monuments: { calls: 0, tris: 0, casters: 0 } };
  for (let a = 0; a < 8; a++) { cam.rotation.set(0, (a * Math.PI) / 4, 0); for (const n of ['houses', 'monuments'] as const) { const c = count(groups[n], cam); for (const q of ['calls', 'tris', 'casters'] as const) worst[n][q] = Math.max(worst[n][q], c[q]); } }
  return worst;
}
const busiest = () => plan.buildings.filter((b) => b.kind === 'house').map((b) => ({ b, n: game.city.buildingsNear(b.x, b.z, 60).length })).sort((p, q) => q.n - p.n)[0]!.b;
const eye = (b: Building) => [b.x, b.baseY + b.height + 1.6, b.z] as const;

describe('a frame', () => {
  it('has houses for at most 24 calls and monuments for at most 32, wherever he stands and looks', () => {
    const zig = plan.buildings.find((b) => b.kind === 'ziggurat')!, spots: [string, readonly [number, number, number]][] = [['home roof', [plan.start.x, plan.start.y + 1.6, plan.start.z]], ['the thickest quarter', eye(busiest())], ['great way', [728, 1.9, 154]], ['ziggurat', [zig.x + 50, zig.baseY + 12, zig.z - 30]]];
    const said: string[] = [], bad: string[] = [];
    for (const [n, p] of spots) for (const q of ['medium', 'high'] as const) {
      const c = round(...p, q), line = `${n} ${q}: houses ${c.houses.calls} calls ${c.houses.tris} tris, monuments ${c.monuments.calls} calls ${c.monuments.tris} tris`; said.push(line);
      if (c.houses.calls > 24 || c.monuments.calls > 32 || c.houses.tris > (q === 'high' ? 650_000 : 540_000) || c.monuments.tris > 90_000) bad.push(line);
    }
    if (import.meta.env.VITE_SHOW) console.info(said.join('\n')); expect(bad, said.join('\n')).toEqual([]);
  }, 120000);
  it('keeps nothing of the houses he has left behind', () => {
    round(plan.start.x, plan.start.y + 1.6, plan.start.z, 'high'); const at = () => ({ near: Math.round(houses.stats.nearTris), nodes: houses.near.group.children.length, colliders: houses.stats.colliders }), was = at();
    round(728, 1.9, 154, 'high'); round(0, 30, 300, 'high'); round(plan.start.x, plan.start.y + 1.6, plan.start.z, 'high'); const now = at();
    expect(now.near).toBe(was.near); expect(now.nodes).toBe(was.nodes);
  }, 120000);
  it('draws the houses once: a quarter shown close up is not also shown plain, in the view or in the shadow', () => {
    round(plan.start.x, plan.start.y + 1.6, plan.start.z, 'high'); const s = houses as unknown as { cells: { near: unknown; far: { inst: number; geom: number; tris: number; layer: { mesh: THREE.BatchedMesh } }[]; tile: { casters: { mesh: THREE.Mesh; layer: unknown; pieces: unknown[] }[] } }[] };
    expect(s.cells.some((c) => c.near)).toBe(true); expect(s.cells.every((c) => c.far.length > 0)).toBe(true);
    for (const c of s.cells) for (const p of c.far) expect(p.layer.mesh.getVisibleAt(p.inst)).toBe(!c.near);
    for (const t of new Set(s.cells.map((c) => c.tile))) for (const q of t.casters) { const shown = s.cells.filter((c) => c.tile === t && !c.near).flatMap((c) => c.far).filter((p) => p.layer === q.layer); expect(q.mesh.geometry.drawRange.count).toBe(shown.reduce((a, p) => a + p.tris * 3, 0)); }
  }, 60000);
  it('draws every prop from one batch per material, and people from two', () => {
    expect(new Visuals(material).pool.meshes.length).toBeLessThanOrEqual(12);
    for (const r of Object.values(RULES)) { expect(r.max[1]).toBeLessThanOrEqual(24); expect(r.crowd).toBeLessThanOrEqual(180); }
  });
});
