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

let plan: CityPlan, city: City, phys: Physics, ground: Ground;
beforeAll(async () => {
  await initRapier();
  phys = new Physics(); plan = generatePlan(1740); city = new City(plan);
  const game = { scene: new THREE.Scene(), physics: phys } as unknown as Game;
  installStubs(game);
  ground = new Ground(game, city);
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
  it('is drawn without a hole: looking down one always sees it', () => {
    ground.group.updateMatrixWorld(true);
    const r = rng(14), ray = new THREE.Raycaster(), chunks = ground.group.children.filter((m) => m.name.startsWith('ground')) as THREE.Mesh[], bad: string[] = [];
    for (const m of chunks) (m.material as THREE.Material).side = THREE.FrontSide;
    for (let i = 0; i < 1200; i++) {
      const x = r.range(-200, 760), z = r.range(-430, 740), over = chunks.filter((m) => { const b = m.geometry.boundingBox!; return x >= b.min.x - 0.01 && x <= b.max.x + 0.01 && z >= b.min.z - 0.01 && z <= b.max.z + 0.01; });
      ray.set(new THREE.Vector3(x, 80, z), new THREE.Vector3(0, -1, 0)); const hit = ray.intersectObjects(over, false)[0], h = city.ground.height(x, z), f = city.buildingAt(x, z) >= 0 ? city.heightAt(x, z) - 0.05 : h;
      if (!hit || Math.abs(hit.point.y - f) > 0.06 + (city.bridges.some((b) => Math.hypot(b.a.x - x, b.a.z - z) < 40) ? 2 : 0)) bad.push(`${x.toFixed(1)},${z.toFixed(1)} ${hit?.point.y.toFixed(2)} not ${f.toFixed(2)}`);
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
  it('keeps its draw count small', () => {
    expect(ground.group.children.length).toBeLessThan(330);
  });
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
