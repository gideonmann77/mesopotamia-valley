import { beforeAll, describe, expect, it } from 'vitest';
import { Physics, initRapier } from '../src/physics/world';
import { Layer } from '../src/core/api';

describe('physics', () => {
  beforeAll(async () => { await initRapier(); });

  it('raycast hits a static box and reports its tag', () => {
    const p = new Physics();
    p.addStaticBox({ x: 0, y: 1, z: 0 }, { x: 1, y: 1, z: 1 }, 0, { layer: Layer.World, part: 'roof', building: 7 });
    p.step(1 / 60);
    const hit = p.raycast({ x: 0, y: 10, z: 0 }, { x: 0, y: -1, z: 0 }, 50);
    expect(hit).not.toBeNull();
    expect(hit!.point.y).toBeCloseTo(2, 3);
    expect(hit!.tag.building).toBe(7);
  });

  it('heightfield follows heights[iz*n+ix] at world x,z', () => {
    const p = new Physics();
    const n = 5, size = 40;
    const h = new Float32Array(n * n);
    // height = 1 per 10 m of +x, 0 along z
    for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) h[iz * n + ix] = ix;
    p.addHeightfield({ x: 100, y: 0, z: 200 }, size, n, h, { layer: Layer.World, surface: 'dust' });
    p.step(1 / 60);
    const at = (x: number, z: number) => p.raycast({ x, y: 50, z }, { x: 0, y: -1, z: 0 }, 100)!.point.y;
    expect(at(80, 200)).toBeCloseTo(0, 2);
    expect(at(120, 200)).toBeCloseTo(4, 2);
    expect(at(100, 185)).toBeCloseTo(2, 2);
    expect(at(110, 215)).toBeCloseTo(3, 2);
  });

  it('a character walks on the ground, is stopped by a wall and steps up a kerb', () => {
    const p = new Physics();
    p.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 50, y: 0.5, z: 50 }, 0, { layer: Layer.World, surface: 'dust' });
    p.addStaticBox({ x: 5, y: 1.5, z: 0 }, { x: 0.5, y: 1.5, z: 5 }, 0, { layer: Layer.World, part: 'wall' });
    p.addStaticBox({ x: -3, y: 0.15, z: 0 }, { x: 1, y: 0.15, z: 5 }, 0, { layer: Layer.World, part: 'kerb' });
    p.step(1 / 60);
    const c = p.createCharacter({ x: 0, y: 0.9, z: 0 }, 0.3, 1.75);
    let r = c.move({ x: 0, y: -0.2, z: 0 });
    expect(r.grounded).toBe(true);
    for (let i = 0; i < 200; i++) { r = c.move({ x: 0.08, y: -0.05, z: 0 }); p.step(1 / 60); }
    expect(c.position.x).toBeLessThan(4.3);
    expect(c.position.x).toBeGreaterThan(3.9);
    expect(r.hitWall).toBe(true);
    for (let i = 0; i < 100; i++) { r = c.move({ x: -0.08, y: -0.05, z: 0 }); p.step(1 / 60); }
    expect(c.position.x).toBeLessThan(-2.5);
    expect(c.position.y).toBeGreaterThan(1.1);
  });

  it('dynamic bodies fall and come to rest; capsuleBlocked sees walls', () => {
    const p = new Physics();
    p.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 50, y: 0.5, z: 50 }, 0, { layer: Layer.World });
    const d = p.addDynamic({ kind: 'cylinder', halfHeight: 0.2, radius: 0.15 }, { x: 0, y: 3, z: 0 }, 2, { layer: Layer.Prop });
    for (let i = 0; i < 240; i++) p.step(1 / 60);
    expect(d.position.y).toBeLessThan(0.4);
    expect(d.position.y).toBeGreaterThan(0.1);
    expect(p.dynamicsNear({ x: 0, y: 0, z: 0 }, 1).length).toBe(1);
    expect(p.capsuleBlocked({ x: 10, y: 0.05, z: 10 }, 0.3, 1.75)).toBe(false);
    p.addStaticBox({ x: 10, y: 1, z: 10 }, { x: 1, y: 1, z: 1 }, 0, { layer: Layer.World });
    p.step(1 / 60);
    expect(p.capsuleBlocked({ x: 10, y: 0.05, z: 10 }, 0.3, 1.75)).toBe(true);
  });

  it('a loose thing can be told to let the player through, and still lies on the ground', () => {
    const p = new Physics();
    p.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 50, y: 0.5, z: 50 }, 0, { layer: Layer.World });
    const d = p.addDynamic({ kind: 'box', hx: 0.4, hy: 0.6, hz: 0.4 }, { x: 0, y: 0.62, z: -2 }, 400, { layer: Layer.Prop });
    for (let i = 0; i < 30; i++) p.step(1 / 60);
    /** How far past the box he gets. */
    const walk = () => { d.setTransform({ x: 0, y: 0.61, z: -2 }); d.setLinvel({ x: 0, y: 0, z: 0 }); const c = p.createCharacter({ x: 0, y: 0.9, z: 0 }, 0.3, 1.75); for (let i = 0; i < 90; i++) { c.move({ x: 0, y: -0.02, z: -0.05 }); p.step(1 / 60); } return d.position.z - c.position.z; };
    expect(walk()).toBeLessThan(0);
    d.setBlocksPlayer!(false);
    expect(walk()).toBeGreaterThan(1);
    expect(d.position.y).toBeCloseTo(0.6, 1);
    d.setBlocksPlayer!(true);
    expect(walk()).toBeLessThan(0);
    // Carried it touches nothing; let go, it keeps what it was last told.
    d.setBlocksPlayer!(false); d.setKinematic(true); d.setKinematic(false);
    expect(walk()).toBeGreaterThan(1);
  });
});
