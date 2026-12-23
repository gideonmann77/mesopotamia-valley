import * as THREE from 'three';
import { Layer, type Game } from '../src/core/api';
import { createEventBus } from '../src/core/events';
import { Input } from '../src/core/input';
import { createSave } from '../src/core/save';
import { defaultSettings } from '../src/core/settings';
import { installStubs } from '../src/core/stubs';
import { generatePlan } from '../src/city/plan';
import { City } from '../src/city/queries';
import type { Shape } from '../src/monuments/shape';
import { settle, survey } from '../src/monuments/survey';
import { Physics } from '../src/physics/world';
import { Player } from '../src/player/player';

/** The real plan, all the monuments' solids on the real ground, and the real player among them. Call initRapier() first. */
export function monumentWorld() {
  const plan = generatePlan(1740), city = new City(plan), input = new Input(null as any), events = createEventBus();
  const game: any = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(78, 16 / 9, 0.08, 4000), events, input, clock: { daylight: 1, moonAge: 0, hour: 12 }, settings: defaultSettings(), save: createSave(events), rand: () => 0.5, paused: false, tick: 0 };
  installStubs(game); const physics = new Physics(); physics.init(game); game.city = city;
  const n = 801, h = new Float32Array(n * n), O = { x: 200, z: 200 }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) h[i * n + j] = city.heightAt(O.x - 800 + j * 2, O.z - 800 + i * 2);
  physics.addHeightfield({ x: O.x, y: 0, z: O.z }, 1600, n, h, { layer: Layer.World, surface: 'dust' });
  const shapes: Shape[] = [], s = survey(city); settle(plan, s.taken);
  for (const i of s.items) { const near = i.make(false); shapes.push(near); for (const q of near.solids) { const tag = { layer: q.layer ?? Layer.World, surface: q.surface, part: q.part }; if (q.kind === 'box') physics.addStaticBox(q.c, q.h, q.rot, tag); else if (q.kind === 'mesh') physics.addStaticTrimesh(new Float32Array(q.v), new Uint32Array(q.i), tag); else physics.addStaticCylinder(q.c, q.half, q.r, tag); } }
  physics.step(1 / 60);
  const player = new Player(); player.init(game as Game);
  const step = (k = 1) => { for (let i = 0; i < k; i++) { input.poll(1 / 60); physics.fixedUpdate(1 / 60); player.fixedUpdate(1 / 60); input.endStep(); game.tick++; } player.update(1 / 60); };
  /** Highest solid under a point near y. */
  const ground = (x: number, y: number, z: number, down = 30) => physics.raycast({ x, y, z }, { x: 0, y: -1, z: 0 }, down)?.point.y ?? NaN;
  /** Run through the points in order; where he got to and how long it took. */
  const go = (pts: { x: number; z: number }[], o: { jump?: boolean; sprint?: boolean; r?: number; max?: number } = {}) => {
    let t = 0, reached = 0, low = Infinity; input.setVirtual('forward', true); input.setVirtual('sprint', o.sprint ?? true);
    for (const p of pts) {
      let best = Infinity, since = 0;
      for (;;) {
        const q = player.position, d = Math.hypot(p.x - q.x, p.z - q.z); low = Math.min(low, q.y); if (d < (o.r ?? 0.7)) { reached++; break; }
        if (d < best - 0.05) { best = d; since = 0; } else if (++since > (o.jump ? 240 : 90)) break;
        player.yaw = Math.atan2(-(p.x - q.x), -(p.z - q.z)); if (o.jump && since > 10 && since % 40 === 11) input.setVirtual('jump', true); step(); input.setVirtual('jump', false);
        player.health = 100; if (++t > (o.max ?? 12000)) break;
      }
      if (reached < pts.indexOf(p) + 1) break;
    }
    input.setVirtual('forward', false); input.setVirtual('sprint', false); step(6);
    return { reached, of: pts.length, seconds: +(t / 60).toFixed(1), y: +player.position.y.toFixed(2), x: +player.position.x.toFixed(1), z: +player.position.z.toFixed(1), low: +low.toFixed(2), mode: player.mode };
  };
  const put = (x: number, y: number, z: number) => { player.teleport({ x, y, z }, 0); step(10); };
  return { plan, city, physics, player, shapes, survey: s, step, go, put, ground, game: game as Game };
}
export const inFrame = (f: { x: number; z: number; rot: number }, x: number, z: number) => ({ x: f.x + x * Math.cos(f.rot) + z * Math.sin(f.rot), z: f.z - x * Math.sin(f.rot) + z * Math.cos(f.rot) });
