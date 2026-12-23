import * as THREE from 'three';
import { Layer, type CityApi, type ColliderTag, type Game, type System, type Vec3, type WaterBody } from '../core/api';

/**
 * A grey-box parkour course for tuning and testing movement, on a slab high above the
 * city (`?course=1`). Every measure of docs/v2/play.md §2 has a station. Local
 * coordinates are the slab's: x east, z south, y up from its top. All runs go north (-z).
 */
export const COURSE_ORIGIN: Vec3 = { x: 0, y: 150, z: 0 };

export interface CourseBox { c: Vec3; h: Vec3; tag?: Partial<ColliderTag>; rotX?: number; mesh?: boolean; color?: number }

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Partial<CourseBox> = {}): CourseBox => ({
  c: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 }, h: { x: Math.abs(x1 - x0) / 2, y: Math.abs(y1 - y0) / 2, z: Math.abs(z1 - z0) / 2 }, ...o,
});

/** A house block with a flat roof at `roof` and a parapet 0.3 m thick. */
function house(x0: number, x1: number, z0: number, z1: number, roof: number, parapet: number, mesh = false): CourseBox[] {
  const t = 0.3, w = { part: 'parapet', surface: 'mudbrick' as const };
  return [
    box(x0, x1, 0, roof, z0, z1, { tag: { part: 'wall', surface: 'mudbrick' }, mesh }),
    box(x0, x1, roof, roof + parapet, z0, z0 + t, { tag: w, mesh }), box(x0, x1, roof, roof + parapet, z1 - t, z1, { tag: w, mesh }),
    box(x0, x0 + t, roof, roof + parapet, z0, z1, { tag: w, mesh }), box(x1 - t, x1, roof, roof + parapet, z0, z1, { tag: w, mesh }),
  ];
}

export const POOL = { x0: 48, x1: 60, z0: -20, z1: 0, level: -0.2, floor: -2.6 };

export function courseBoxes(): CourseBox[] {
  const dust = { part: 'ground', surface: 'dust' as const };
  const out: CourseBox[] = [
    // The slab, with a hole for the pool.
    box(-70, POOL.x0, -4, 0, -70, 70, { tag: dust }), box(POOL.x1, 80, -4, 0, -70, 70, { tag: dust }),
    box(POOL.x0, POOL.x1, -4, 0, POOL.z1, 70, { tag: dust }), box(POOL.x0, POOL.x1, -4, 0, -70, POOL.z0, { tag: dust }),
    box(POOL.x0, POOL.x1, -4, POOL.floor, POOL.z0, POOL.z1, { tag: { part: 'ground', surface: 'mud' } }),
    // A quay 1.2 m above the ground on the pool's east side; a sloping bank on the south.
    box(POOL.x1, POOL.x1 + 4, 0, 1.2, POOL.z0, POOL.z1, { tag: { part: 'quay', surface: 'bakedbrick' } }),
    { c: { x: 54, y: -1.6, z: -3.1 }, h: { x: 6, y: 0.2, z: 3.4 }, rotX: -0.42, tag: { part: 'ground', surface: 'mud' } },
    // B: two roofs of equal height 4.2 m apart.
    box(-42, -38, 0, 3, 0, 12), box(-42, -38, 0, 3, -14.2, -4.2),
    // C: a 2.5 m block.
    box(-32, -28, 0, 2.5, -4, 0),
    // D: houses 3.4 m with 0.5 m parapets and lanes of 2.5 and 3 m between; one of 6.5 m.
    ...house(-22, -14, -8, 0, 3.4, 0.5), ...house(-22, -14, -18.5, -10.5, 3.4, 0.5), ...house(-22, -14, -29.5, -21.5, 3.4, 0.5, true),
    // The next house shares the wall and stands half a storey higher.
    ...house(-14, -8, -8, 0, 4.9, 0.6),
    // E: a bare wall 4.2 m high.
    box(-4, 4, 0, 4.2, -6, 0),
    // F: 6.5 m, a ladder on the south face that rises 0.9 m above the parapet.
    ...house(8, 16, -8, 0, 6.5, 0.5),
    box(11.7, 12.3, 0, 7.9, 0.02, 0.1, { tag: { layer: Layer.World | Layer.Climbable, part: 'ladder', surface: 'wood' }, color: 0x6b4a2b }),
    // G: a 1 m wall to vault, a 0.8 m stall to vault, a 0.4 m kerb.
    box(20, 24, 0, 1, -0.3, 0), box(20, 24, 0, 0.8, -12.8, -12), box(20, 24, 0, 0.4, -24, -20),
    // H: a beam with 1.1 m under it.
    box(27, 31, 1.1, 2.6, -0.5, 0),
    // I: a low ceiling 1.3 m over 5 m.
    box(33, 37, 1.3, 2.8, -5, 0),
    // K: towers for falls.
    box(-60, -57, 0, 3, -30, -27), box(-60, -57, 0, 6, -36, -33), box(-60, -57, 0, 13, -42, -39),
    box(-54, -50, 0, 0.6, -36, -33, { tag: { part: 'hay', surface: 'reed' }, color: 0xc9a94a }),
    // Corridor 2.5 m wide between tall blocks.
    box(-6, -1.25, 0, 6.5, -40, -20), box(1.25, 6, 0, 6.5, -40, -20),
  ];
  // J: stairs of 0.25 m to 3 m, then a 25° ramp down.
  for (let i = 0; i < 12; i++) out.push(box(39, 43, 0, 0.25 * (i + 1), -0.4 * (i + 1), -0.4 * i, { tag: { part: 'stair', surface: 'bakedbrick' } }));
  out.push(box(39, 43, 0, 3, -8.8, -4.8));
  out.push({ c: { x: 41, y: 1.39, z: -12 }, h: { x: 2, y: 0.12, z: 3.55 }, rotX: -0.4363, tag: { part: 'ramp', surface: 'mudbrick' } });
  return out;
}

const quatX = (a: number) => ({ x: Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) });

/** Adds the colliders, and wraps the city's water query so the pool holds water. */
export function buildCourse(game: Game, scene?: THREE.Object3D) {
  const O = COURSE_ORIGIN;
  for (const b of courseBoxes()) {
    const c = { x: O.x + b.c.x, y: O.y + b.c.y, z: O.z + b.c.z };
    const tag: ColliderTag = { layer: Layer.World, surface: 'mudbrick', part: 'wall', ...b.tag };
    if (b.mesh) {
      const g = new THREE.BoxGeometry(b.h.x * 2, b.h.y * 2, b.h.z * 2).translate(c.x, c.y, c.z);
      game.physics.addStaticTrimesh(new Float32Array(g.attributes.position!.array), new Uint32Array(g.index!.array), tag);
    } else if (b.rotX) game.physics.addStaticBoxQ(c, b.h, quatX(b.rotX), tag);
    else game.physics.addStaticBox(c, b.h, 0, tag);
    if (scene) {
      const tint = b.color ?? (tag.part === 'ground' ? 0xb8a27a : tag.part === 'parapet' ? 0xd8c29a : 0xc4a878);
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.h.x * 2, b.h.y * 2, b.h.z * 2), new THREE.MeshLambertMaterial({ color: tint }));
      m.position.set(c.x, c.y, c.z);
      if (b.rotX) m.rotation.x = b.rotX;
      scene.add(m);
    }
  }
  game.physics.addStaticCylinder({ x: O.x - 26, y: O.y + 4, z: O.z - 20 }, 4, 0.2, { layer: Layer.World | Layer.Climbable, part: 'trunk', surface: 'wood' });
  if (scene) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 8), new THREE.MeshLambertMaterial({ color: 0x7a5a38 }));
    p.position.set(O.x - 26, O.y + 4, O.z - 20); scene.add(p);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(12, 20).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4f7f86, transparent: true, opacity: 0.7 }));
    w.position.set(O.x + 54, O.y + POOL.level, O.z - 10); scene.add(w);
  }
  const pool: WaterBody = {
    id: 'course_pool', kind: 'pool', level: O.y + POOL.level, depth: POOL.level - POOL.floor, flow: { x: 0.4, z: 0 },
    outline: [{ x: O.x + POOL.x0, z: O.z + POOL.z0 }, { x: O.x + POOL.x1, z: O.z + POOL.z0 }, { x: O.x + POOL.x1, z: O.z + POOL.z1 }, { x: O.x + POOL.x0, z: O.z + POOL.z1 }],
  };
  const city = game.city;
  const inPool = (x: number, z: number) => x > O.x + POOL.x0 && x < O.x + POOL.x1 && z > O.z + POOL.z0 && z < O.z + POOL.z1;
  const over: Partial<CityApi> = {
    waterAt: (x, z) => (inPool(x, z) ? pool : city.waterAt(x, z)),
    heightAt: (x, z) => (Math.abs(x - O.x) < 80 && Math.abs(z - O.z) < 70 ? O.y - 4 : city.heightAt(x, z)),
  };
  game.city = new Proxy(city, { get: (t, k) => (over as any)[k] ?? (t as any)[k] });
}

export class CourseSystem implements System {
  readonly name = 'course';
  init(game: Game) {
    const g = new THREE.Group();
    g.name = 'course';
    game.scene.add(g);
    buildCourse(game, g);
  }
}

export const courseWanted = () => {
  try { return new URLSearchParams(globalThis.location?.search ?? '').get('course') === '1'; } catch { return false; }
};
