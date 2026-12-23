import * as THREE from 'three';
import type { Anchor, Game, System, WaterBody } from '../core/api';
import { insidePolygon } from './population';

/**
 * `?ride_demo=1`: something for donkeys and boats to do before (or without) the real city.
 * If the city has no water and no anchors it lends it a canal, a pond, hitching posts, a
 * field and moorings, by wrapping the city's queries. In the real city it does nothing.
 */
export class RideDemo implements System {
  readonly name = 'ride-demo';
  init(game: Game) {
    const { city } = game, plan = city.plan;
    if (plan.water.length || plan.anchors.length) return;
    const box = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];
    const water: WaterBody[] = [
      { id: 'demo_canal', kind: 'canal', outline: box(-120, -20, 120, 6), level: 0.05, depth: 2, flow: { x: 0.6, z: 0 } },
      { id: 'demo_pond', kind: 'pool', outline: box(70, 25, 110, 60), level: 0.05, depth: 2 },
    ];
    // The blockout's stand-in ziggurat lies in the canal's way: keep the canal north of it.
    for (const w of water) if (w.kind === 'canal') w.outline = box(-120, -70, 120, -44);
    const a = (id: string, kind: Anchor['kind'], x: number, z: number, rot: number, what?: string): Anchor => ({ id, kind, x, y: 0, z, rot, district: 'old_quarter', what });
    const anchors: Anchor[] = [];
    for (let i = 0; i < 6; i++) anchors.push(a(`h${i}`, 'hitch', -54, 28 + i * 2.4, Math.PI / 2));
    for (let i = 0; i < 4; i++) anchors.push(a(`r${i}`, 'prop_cluster', -70 - i * 9, 40, 0, 'rubbish'));
    anchors.push(a('m0', 'mooring', -30, -46.5, Math.PI / 2, 'cargo_boat'), a('m1', 'mooring', -14, -45.2, Math.PI / 2, 'reed_boat'), a('m2', 'mooring', -4, -45.4, 0, 'coracle'),
      a('m3', 'mooring', 4, -45.2, Math.PI / 2, 'reed_boat'), a('m4', 'mooring', 14, -45.4, 0, 'coracle'), a('m5', 'mooring', 74, 26.2, Math.PI / 2, 'reed_boat'));
    anchors.push(a('w0', 'well', 58, 0, 0), a('w1', 'well', -60, 0, 0), a('w2', 'well', 56, 100, 0));
    plan.water.push(...water); plan.anchors.push(...anchors);
    plan.districts.push({ id: 'demo_field', name: 'Field', kind: 'fields', outline: box(-160, 130, 160, 330), blurb: '' });
    const waterAt = (x: number, z: number) => water.find((w) => insidePolygon(x, z, w.outline)) ?? null;
    const walkable = city.walkable.bind(city), heightAt = city.heightAt.bind(city), districtAt = city.districtAt.bind(city);
    const field = plan.districts[plan.districts.length - 1]!;
    game.city = {
      ...city, waterAt,
      heightAt: (x, z) => { const w = waterAt(x, z); return w ? w.level - w.depth : heightAt(x, z); },
      districtAt: (x, z) => (insidePolygon(x, z, field.outline) ? field.id : districtAt(x, z)),
      walkable: (x, z) => walkable(x, z) && !waterAt(x, z),
      anchors: (kind, district) => anchors.filter((q) => (!kind || q.kind === kind) && (!district || q.district === district)),
    };
    const mat = new THREE.MeshStandardMaterial({ color: 0x4b6d68, roughness: 0.15, metalness: 0 });
    for (const w of water) {
      const [p, , q] = w.outline as [typeof w.outline[0], unknown, typeof w.outline[0]];
      const m = new THREE.Mesh(new THREE.PlaneGeometry(q.x - p.x, q.z - p.z).rotateX(-Math.PI / 2), mat);
      m.position.set((p.x + q.x) / 2, w.level, (p.z + q.z) / 2); game.scene.add(m);
    }
  }
}
