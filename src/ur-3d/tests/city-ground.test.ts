import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { CityPlan, Game } from '../src/core/api';
import { rng } from '../src/core/rng';
import { installStubs } from '../src/core/stubs';
import { initRapier, Physics } from '../src/physics/world';
import { generatePlan } from '../src/city/plan';
import { City } from '../src/city/queries';
import { Ground } from '../src/city/ground';
import { Placeholders } from '../src/city/blocks-placeholder';

let plan: CityPlan, city: City, phys: Physics, ground: Ground, early: number;
beforeAll(async () => {
  await initRapier();
  phys = new Physics(); plan = generatePlan(1740); city = new City(plan);
  const game = { scene: new THREE.Scene(), physics: phys } as unknown as Game;
  installStubs(game);
  ground = new Ground(game, city); early = phys.world.colliders.len(); ground.settle();
  phys.step(1 / 60);
}, 60000);

describe('the ground', () => {
  it('is solid exactly where heightAt says', () => {
    const r = rng(11), bad: string[] = [];
    for (let i = 0; i < 4000; i++) {
      const wide = i % 2 ? 1480 : 440, x = r.range(-wide, wide) + (wide === 440 ? 190 : 0), z = r.range(-wide, wide) + (wide === 440 ? 190 : 0);
      const hit = phys.raycast({ x, y: 60, z }, { x: 0, y: -1, z: 0 }, 200), h = city.heightAt(x, z);
      if (!hit || Math.abs(hit.point.y - h) > 0.03) bad.push(`${x.toFixed(1)},${z.toFixed(1)} says ${h.toFixed(2)}, is ${hit?.point.y.toFixed(2)}`);
    }
    expect(bad.slice(0, 10)).toEqual([]);
  });
  it('has solid floors at baseY right up to the walls, and the lanes\' earth outside them', () => {
    const r = rng(13), bad: string[] = [];
    for (let i = 0; i < 6000; i++) {
      const b = r.pick(plan.buildings), out = i % 2 ? 0.12 : -0.12, onX = r.chance(0.5), s = r.chance(0.5) ? 1 : -1, ox = onX ? s * (b.hx + out) : r.range(-1, 1) * (b.hx - 0.1), oz = onX ? r.range(-1, 1) * (b.hz - 0.1) : s * (b.hz + out);
      const x = b.x + ox * Math.cos(b.rot) + oz * Math.sin(b.rot), z = b.z - ox * Math.sin(b.rot) + oz * Math.cos(b.rot), h = city.heightAt(x, z), hit = phys.raycast({ x, y: 60, z }, { x: 0, y: -1, z: 0 }, 200);
      if (!hit || Math.abs(hit.point.y - h) > 0.03) bad.push(`${b.id} ${b.kind} ${x.toFixed(1)},${z.toFixed(1)} says ${h.toFixed(2)}, is ${hit?.point.y.toFixed(2)}`);
    }
    expect(bad.slice(0, 10), `${bad.length} bad`).toEqual([]);
  });
  it('is solid all round him from the first step, wherever he is set down, before the rest is made', () => {
    expect(early).toBeLessThan(phys.world.colliders.len());
    const p2 = new Physics(), g2 = { scene: new THREE.Scene(), physics: p2 } as unknown as Game; installStubs(g2); const g = new Ground(g2, city), r = rng(17), bad: string[] = [];
    for (const at of [plan.start, { x: 90, z: 20 }, { x: 700, z: 150 }, { x: 340, z: 640 }]) {
      g.footing(at.x, at.z); p2.step(1 / 60);
      for (let i = 0; i < 300; i++) { const x = at.x + r.range(-140, 140), z = at.z + r.range(-140, 140), hit = p2.raycast({ x, y: 60, z }, { x: 0, y: -1, z: 0 }, 200), h = city.heightAt(x, z); if (!hit || Math.abs(hit.point.y - h) > 0.03) bad.push(`${x.toFixed(1)},${z.toFixed(1)} says ${h.toFixed(2)}, is ${hit?.point.y.toFixed(2)}`); }
    }
    expect(bad.slice(0, 10), `${bad.length} bad`).toEqual([]);
    expect(g.settle(0)).toBe(false); expect(g.settle()).toBe(true); expect(p2.world.colliders.len()).toBe(phys.world.colliders.len());
  }, 60000);
  /** What is drawn of the ground, looking straight down: every height hit, by the mesh hit. */
  const down = (x: number, z: number) => { const ray = new THREE.Raycaster(new THREE.Vector3(x, 80, z), new THREE.Vector3(0, -1, 0)), hits: { y: number; name: string }[] = []; for (const m of ground.group.children as THREE.Mesh[]) if (m.visible && m.name.startsWith('ground') && m.geometry.index) { (m.material as THREE.Material).side = THREE.FrontSide; const l: THREE.Intersection[] = []; if ((m as THREE.BatchedMesh).isBatchedMesh) THREE.BatchedMesh.prototype.raycast.call(m as THREE.BatchedMesh, ray, l); else ray.intersectObject(m, false, l); for (const h of l) hits.push({ y: h.point.y, name: m.name }); } return hits.sort((a, b) => b.y - a.y); };
  it('is drawn without a hole: looking down one always sees it, close up as it is, further off nearly so', () => {
    ground.group.updateMatrixWorld(true);
    const r = rng(14), bad: string[] = [], bridge = (x: number, z: number) => city.bridges.some((b) => Math.hypot(b.a.x - x, b.a.z - z) < 40);
    for (let k = 0; k < 14; k++) {
      const X = r.range(-200, 760), Z = r.range(-430, 740); ground.update(X, Z);
      for (let i = 0; i < 90; i++) {
        const far = i % 3, d = [75, 220, 700][far]!, x = X + r.range(-d, d), z = Z + r.range(-d, d), hits = down(x, z), hit = hits[0], h = city.ground.height(x, z), house = city.buildingAt(x, z) >= 0, f = house ? city.heightAt(x, z) - 0.05 : h;
        const at = `${x.toFixed(1)},${z.toFixed(1)} from ${X.toFixed(0)},${Z.toFixed(0)}: ${hit?.name} ${hit?.y.toFixed(2)} not ${f.toFixed(2)}`;
        if (!hit) { bad.push(at); continue; }
        if (far === 0) { if (!hit.name.startsWith('ground near') || Math.abs(hit.y - f) > 0.06 + (bridge(x, z) ? 2 : 0)) bad.push(at); }
        else if (!house && Math.abs(hit.y - h) > (hit.name.startsWith('ground near') ? 0.06 : hit.name.startsWith('ground middle') ? 0.7 : 1.6)) bad.push(at);
        // One tile, one net: nothing is drawn twice over.
        if (new Set(hits.map((q) => q.name.replace(/ -?[\d.]+,.*/, ''))).size > 1 && !house) bad.push('twice: ' + at + JSON.stringify(hits));
      }
    }
    expect(bad.slice(0, 10), `${bad.length} bad`).toEqual([]);
  }, 60000);
  it('agrees with heightAt along the canal at the Reed Gate street', () => {
    const r = rng(12), bad: string[] = [];
    for (let i = 0; i < 3000; i++) {
      const x = 296 + r.range(-25, 25), z = 397 + r.range(-25, 25), hit = phys.raycast({ x, y: 60, z }, { x: 0, y: -1, z: 0 }, 200), h = city.heightAt(x, z);
      if (!hit || Math.abs(hit.point.y - h) > 0.02) bad.push(`${x.toFixed(1)},${z.toFixed(1)} says ${h.toFixed(2)}, is ${hit?.point.y.toFixed(2)}`);
    }
    expect(bad.slice(0, 8)).toEqual([]);
  });
  it('gives up its stand-ins to the real builders, and only those asked for', () => {
    const g2 = { scene: new THREE.Scene(), physics: new Physics() } as unknown as Game; installStubs(g2);
    const p = new Placeholders(g2, city), hit = (b: { x: number; z: number; hx: number; hz: number; rot: number }) => { const l = b.hx - 0.4; return (g2.physics as Physics).raycast({ x: b.x + Math.cos(b.rot) * l, y: 80, z: b.z - Math.sin(b.rot) * l }, { x: 0, y: -1, z: 0 }, 150)?.tag.building; };
    const house = plan.buildings.find((b) => b.kind === 'house')!, temple = plan.buildings.find((b) => b.kind === 'temple')!;
    (g2.physics as Physics).step(1 / 60);
    expect(hit(house)).toBe(house.id); expect(hit(temple)).toBe(temple.id);
    p.release((o) => o >= 0 && plan.buildings[o]!.kind === 'house'); (g2.physics as Physics).step(1 / 60);
    expect(hit(house)).toBeUndefined(); expect(hit(temple)).toBe(temple.id);
    p.release((o) => o >= 0); p.releaseWall();
    expect(p.group.children.length).toBe(0);
  });
  it('is few meshes and little memory, however far he walks', () => {
    const size = () => { let b = 0; for (const m of ground.group.children as THREE.Mesh[]) for (const a of [...Object.values(m.geometry.attributes), m.geometry.index]) if (a) b += (a as THREE.BufferAttribute).array.byteLength; return b / 1048576; };
    for (let x = -300; x < 900; x += 20) ground.update(x, 150 + 200 * Math.sin(x / 90));
    expect(ground.group.children.length).toBeLessThan(50); expect(size()).toBeLessThan(25);
  }, 60000);
  it('can be walked on foot along the streets, over the bridges and through the gates', () => {
    const game = { scene: new THREE.Scene(), physics: phys } as unknown as Game; installStubs(game);
    new Placeholders(game, city); phys.step(1 / 60);
    const by = (id: string) => plan.wall.gates.find((g) => g.id === id)!, home = plan.buildings[plan.home]!.doors[0]!;
    const goals: [string, { x: number; z: number }][] = [['great gate to home', { x: 650, z: 150 }], ['precinct', { x: 110, z: 78 }], ['north quay', { x: 100, z: -250 }], ['west postern', by('west_postern')], ['new quarter', { x: 340, z: 640 }], ['breach', plan.wall.breaches[1]!], ['terrace', { x: 62, z: -10 }]];
    const stuck: string[] = [];
    for (const [name, to] of goals) {
      const start = { x: home.x + Math.cos(home.facing) * 0.9, z: home.z - Math.sin(home.facing) * 0.9 }, path = city.findPath(start, to)!;
      const body = phys.createCharacter({ x: start.x, y: city.heightAt(start.x, start.z) + 1, z: start.z }, 0.3, 1.75);
      let k = 1, steps = 0, still = 0;
      while (k < path.points.length && still < 90) {
        const p = body.position, t = path.points[k]!, dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
        if (d < 0.6) { k++; still = 0; continue; }
        body.move({ x: (dx / d) * 0.12, y: -0.02, z: (dz / d) * 0.12 }); steps++;
        const q = body.position; still = Math.hypot(q.x - p.x, q.z - p.z) < 0.02 ? still + 1 : 0;
      }
      const p = body.position;
      if (k < path.points.length) stuck.push(`${name}: stuck at ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} after ${steps} steps, point ${k}/${path.points.length}, making for ${path.points[k]!.x.toFixed(1)},${path.points[k]!.y.toFixed(1)},${path.points[k]!.z.toFixed(1)} from ${path.points[k - 1]!.x.toFixed(1)},${path.points[k - 1]!.y.toFixed(1)},${path.points[k - 1]!.z.toFixed(1)}`);
      body.remove();
    }
    expect(stuck).toEqual([]);
  }, 60000);
});
