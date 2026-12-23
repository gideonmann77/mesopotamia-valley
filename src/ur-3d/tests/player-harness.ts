import * as THREE from 'three';
import type { Action, Game } from '../src/core/api';
import { createEventBus } from '../src/core/events';
import { Input } from '../src/core/input';
import { createSave } from '../src/core/save';
import { defaultSettings } from '../src/core/settings';
import { installStubs } from '../src/core/stubs';
import { Physics } from '../src/physics/world';
import { buildCourse, COURSE_ORIGIN as O } from '../src/player/course';
import { Player } from '../src/player/player';

/** The real player on the real physics and the parkour course, with no browser. Call initRapier() first. */
export function world() {
  const input = new Input(null as any);
  const events = createEventBus();
  const game: any = {
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(78, 16 / 9, 0.08, 4000), events, input,
    clock: { daylight: 1, moonAge: 0, hour: 12 }, settings: defaultSettings(), save: createSave(events), rand: () => 0.5, paused: false, tick: 0,
  };
  installStubs(game);
  const physics = new Physics();
  physics.init(game);
  game.city = {
    plan: { start: { x: O.x, y: O.y, z: O.z + 40, yaw: 0 } }, waterAt: () => null, heightAt: () => 0, surfaceAt: () => 'dust',
    districtAt: () => null,
  };
  buildCourse(game as Game);
  physics.step(1 / 60);
  const player = new Player();
  player.init(game);
  const g = game as Game;
  const local = () => { const p = player.position; return { x: p.x - O.x, y: p.y - O.y, z: p.z - O.z }; };
  const w = {
    game: g, player, input, physics, local,
    step(n = 1, each?: () => void) {
      for (let i = 0; i < n; i++) { input.poll(1 / 60); physics.fixedUpdate(1 / 60); player.fixedUpdate(1 / 60); input.endStep(); game.tick++; each?.(); }
      player.update(1 / 60);
    },
    hold(...a: Action[]) { for (const k of a) input.setVirtual(k, true); },
    release(...a: Action[]) { for (const k of a) input.setVirtual(k, false); },
    letGo() { for (const k of ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'crouch', 'use', 'strike', 'throw', 'drop'] as Action[]) input.setVirtual(k, false); },
    press(a: Action, n = 2) { w.hold(a); w.step(n); w.release(a); },
    at(x: number, y: number, z: number, yawDeg = 0) { w.letGo(); player.teleport({ x: O.x + x, y: O.y + y, z: O.z + z }, (yawDeg * Math.PI) / 180); player.pitch = 0; player.health = 100; player.stamina = 1; w.step(5); },
    /** Step until `ok` or `max`; returns whether it came true. */
    until(ok: () => boolean, max = 600) { for (let i = 0; i < max; i++) { if (ok()) return true; w.step(); } return ok(); },
    inside() { const p = player.position; return physics.capsuleBlocked({ x: p.x, y: p.y + 0.06, z: p.z }, 0.25, 0.85); },
    speed() { return Math.hypot(player.velocity.x, player.velocity.z); },
  };
  return w;
}
