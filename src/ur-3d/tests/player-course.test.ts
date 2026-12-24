import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { initRapier } from '../src/physics/world';
import { COURSE_ORIGIN as O } from '../src/player/course';
import { world } from './player-harness';

let w: ReturnType<typeof world>;
beforeAll(async () => { await initRapier(); });
beforeEach(() => { w = world(); });
const settled = () => w.player.mode === 'foot' && w.player.grounded;

describe('running and jumping', () => {
  it('never misses a step nor sinks on flat ground, over 10 s', () => {
    w.at(-50, 0, 64, 7); w.hold('forward', 'sprint'); w.step(20); let z = w.local().z, least = 9, lo = 9, hi = -9;
    w.step(900 / 60 * 60, () => { const p = w.local(); if (p.z > -66) { least = Math.min(least, z - p.z); lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); } z = p.z; });
    expect(least).toBeGreaterThan(0.07); expect(hi - lo).toBeLessThan(0.01);
  });
  it('walks 4.2, sprints 7.4, crouches 2.0 m/s', () => {
    for (const [keys, v] of [[['forward'], 4.2], [['forward', 'sprint'], 7.4], [['forward', 'crouch'], 2]] as const) {
      w.at(-50, 0, 40); w.hold(...keys); w.step(40);
      const z = w.local().z; w.step(60);
      expect(z - w.local().z).toBeCloseTo(v, 1);
    }
  });
  it('jumps 1.15 m', () => {
    w.at(-50, 0, 40); const y0 = w.local().y; let top = 0;
    w.press('jump'); w.step(60, () => { top = Math.max(top, w.local().y - y0); });
    expect(top).toBeCloseTo(1.15, 1); expect(w.player.grounded).toBe(true);
  });
  it('clears a 4.2 m gap at a sprint, also when the jump is a moment late', () => {
    for (const z of [0.5, 0.2, -0.3, -0.6]) {
      w.at(-40, 3, 9); w.hold('forward', 'sprint');
      expect(w.until(() => w.local().z < z)).toBe(true);
      w.press('jump'); w.step(60);
      expect(w.local().y).toBeGreaterThan(2.9);
    }
  });
  it('climbs stairs at a run without losing the ground or its speed, and comes down the ramp', () => {
    w.at(41, 0, 3); w.hold('forward', 'sprint'); let air = 0;
    expect(w.until(() => w.local().y > 2.9, 200)).toBe(true);
    w.step(100, () => { if (!w.player.grounded) air++; });
    expect(w.local().y).toBeLessThan(0.2); expect(air).toBeLessThan(15);
  });
});

describe('a floor 800 m across (where shape casts misbehave)', () => {
  it('holds him, standing, walking and landing, at its very middle too', () => {
    w.physics.addStaticBox({ x: 1000, y: -0.5, z: 0 }, { x: 400, y: 0.5, z: 400 }, 0, { layer: 1, part: 'ground', surface: 'dust' });
    for (const [x, z] of [[1000, 0], [1000, 30], [1003.3, 0], [1100.7, -200.1]] as const) {
      w.letGo(); w.player.teleport({ x, y: 0, z }, 0);
      let lo = 9, hi = -9; const see = () => { const y = w.player.position.y; lo = Math.min(lo, y); hi = Math.max(hi, y); };
      w.step(120, see); expect(Math.abs(w.player.position.x - x)).toBeLessThan(0.02); expect(Math.abs(w.player.position.z - z)).toBeLessThan(0.02);
      w.hold('forward', 'sprint'); w.step(120, see); expect(lo).toBeGreaterThan(-0.01); expect(hi).toBeLessThan(0.06);
      for (let i = 0; i < 5; i++) { w.press('jump'); w.step(50, see); }
      expect(lo).toBeGreaterThan(-0.01); expect(w.player.grounded).toBe(true);
    }
  });
});

describe('steps', () => {
  it('takes a 0.4 m kerb and a stair at any speed without a check, and does not vault them', () => {
    for (const keys of [['forward'], ['forward', 'sprint'], ['forward', 'crouch']] as const) for (const [x, z0, z1] of [[22, -18, -21], [41, 1, -4.9]] as const) {
      w.at(x, 0, z0); w.hold(...keys); let vault = false, slow = 0, last = w.local().z; w.step(15);
      expect(w.until(() => { const z = w.local().z; if (last - z < 0.4 * w.speed() / 60 || w.speed() < 1) slow++; last = z; vault ||= w.player.motion.kind === 'vault'; return z < z1; }, 300)).toBe(true);
      expect(vault).toBe(false); expect(slow, keys.join()).toBeLessThan(4);
    }
  });
});

describe('climbing', () => {
  it('stands, jumps and is pulled up 2.5 m', () => {
    w.at(-30, 0, 0.6); w.hold('forward'); w.press('jump'); w.release('forward');
    w.until(settled, 90); expect(w.local().y).toBeCloseTo(2.5, 1);
  });
  it('runs at a one-storey house, jumps, and stands on its roof behind the parapet', () => {
    for (const start of [1.0, 1.5, 2.2, 3]) {
      w.at(-18, 0, 8); w.hold('forward', 'sprint'); w.until(() => w.local().z < start); w.press('jump');
      expect(w.until(() => w.local().y > 3.3 && settled(), 180)).toBe(true);
      expect(w.local().y).toBeLessThan(3.6); expect(w.inside()).toBe(false);
    }
  });
  it('does the same from standing at the wall, and on a hollow mesh house', () => {
    w.at(-18, 0, 0.5); w.hold('forward'); w.press('jump');
    expect(w.until(() => w.local().y > 3.3 && settled(), 180)).toBe(true);
    w.at(-18, 0, -20.5, 0); w.hold('forward'); w.press('jump');
    w.until(() => w.local().y > 3.3 && settled(), 240); expect(w.local().y).toBeGreaterThan(3.3);
  });
  it('climbs a bare wall of 4.2 m but not one of 6.5 m', () => {
    w.at(0, 0, 3); w.hold('forward', 'sprint'); w.until(() => w.local().z < 1.2); w.press('jump');
    expect(w.until(() => w.local().y > 4.1 && settled(), 240)).toBe(true);
    w.at(14, 0, 3); w.hold('forward', 'sprint');
    let top = 0;
    for (let i = 0; i < 8; i++) { w.press('jump'); w.step(60, () => { top = Math.max(top, w.local().y); }); }
    expect(top).toBeLessThan(4);
  });
  it('goes up the ladder to 6.5 m and down it again from the roof', () => {
    w.at(12, 0, 2); w.hold('forward');
    expect(w.until(() => w.player.mode === 'ladder', 90)).toBe(true);
    expect(w.until(() => w.local().y > 6.4 && settled(), 400)).toBe(true);
    expect(w.local().y).toBeLessThan(6.7);
    w.at(12, 6.5, -3, 180); w.hold('forward');
    expect(w.until(() => w.player.mode === 'ladder', 240)).toBe(true);
    w.until(() => !w.player.motion || w.player.motion.kind === 'none', 60);
    w.release('forward'); w.hold('back');
    expect(w.until(() => w.local().y < 0.1 && settled(), 400)).toBe(true);
    expect(w.player.health).toBe(100);
  });
  it('climbs a palm trunk and leaps from it', () => {
    w.at(-26, 0, -18.5); w.hold('forward'); w.step(150);
    expect(w.player.mode).toBe('ladder'); expect(w.local().y).toBeGreaterThan(4);
    w.release('forward'); w.input.addVirtualLook(Math.PI, 0); w.press('jump'); w.step(10);
    expect(w.player.mode).toBe('foot'); expect(w.local().z).toBeGreaterThan(-19);
  });
});

describe('flow', () => {
  it('runs the roofline: over the parapets and the lanes, and never into the street', () => {
    w.at(-18, 3.4, -2); w.hold('forward', 'sprint');
    // Jump whenever a parapet is near, as a player would.
    let low = 9;
    for (const z of [-6.9, -17.4]) { expect(w.until(() => w.local().z < z, 300)).toBe(true); w.press('jump'); }
    w.until(() => w.local().z < -25, 300);
    low = Math.min(low, w.local().y);
    expect(w.local().z).toBeLessThan(-25); expect(low).toBeGreaterThan(3.3); expect(w.player.health).toBe(100);
  });
  it('is held back by the parapet when he does not jump', () => {
    w.at(-18, 3.4, -5); w.hold('forward', 'sprint'); w.step(120);
    expect(w.local().y).toBeGreaterThan(3.3); expect(w.local().z).toBeGreaterThan(-8);
  });
  it('climbs from a roof to the neighbour half a storey higher', () => {
    w.at(-16, 3.4, -4, -90); w.hold('forward'); w.press('jump');
    expect(w.until(() => w.local().y > 4.8 && settled(), 120)).toBe(true);
  });
  it('vaults a 1 m wall and a 0.8 m stall without losing speed', () => {
    for (const [z0, z1] of [[6, -1.6], [-7, -14.5]]) {
      w.at(22, 0, z0!); w.hold('forward', 'sprint'); let slow = 99, seen = false;
      expect(w.until(() => { if (w.local().z < z0! - 2) slow = Math.min(slow, w.speed()); seen ||= w.player.motion.kind === 'vault'; return w.local().z < z1!; }, 200)).toBe(true);
      expect(seen).toBe(true); expect(slow).toBeGreaterThan(7);
    }
  });
  it('slides under a beam at 1.1 m, and stands up after it', () => {
    w.at(29, 0, 8); w.hold('forward', 'sprint'); w.until(() => w.local().z < 2.5); w.press('crouch', 3);
    expect(w.player.mode).toBe('sliding'); let top = 0; w.step(20, () => { top = Math.max(top, w.speed()); });
    expect(top).toBeLessThan(8.6);
    w.step(60); expect(w.local().z).toBeLessThan(-2); expect(w.player.crouching).toBe(false);
  });
  it('cannot stand under a low ceiling', () => {
    w.at(35, 0, 1.5); w.hold('forward', 'crouch'); w.until(() => w.local().z < -2, 200); w.release('crouch', 'forward'); w.step(30);
    expect(w.player.crouching).toBe(true); expect(w.inside()).toBe(false);
    w.hold('forward'); w.until(() => w.local().z < -6, 300); w.step(5); expect(w.player.crouching).toBe(false);
  });
});

describe('falls', () => {
  const drop = (z: number, y: number, crouch = false, yaw = 90) => {
    w.at(-58.5, y, z, yaw); w.hold('forward'); let hurt = false;
    w.until(() => !w.player.grounded, 200); w.step(5); if (crouch) w.hold('crouch');
    w.until(() => w.player.grounded, 300); hurt = w.player.motion.kind === 'stumble';
    return { health: w.player.health, hurt };
  };
  it('3 m is free, 6 m hurts, a roll halves it, 13 m puts him down, hay forgives', () => {
    const down = vi.fn(); w.game.events.on('player-down', down);
    expect(drop(-28.5, 3).health).toBe(100);
    const six = drop(-34.5, 6); expect(six.health).toBeGreaterThan(70); expect(six.health).toBeLessThan(78); expect(six.hurt).toBe(true);
    expect(drop(-34.5, 6, true).health).toBeGreaterThan(84);
    expect(drop(-34.5, 6, false, -90).health).toBe(100);
    expect(down).not.toHaveBeenCalled();
    expect(drop(-40.5, 13).health).toBe(0);
    expect(down).toHaveBeenCalledWith({ cause: 'fall' }); expect(w.player.mode).toBe('down');
    const p = w.local(); w.hold('forward'); w.step(60); expect(w.local().x).toBeCloseTo(p.x, 0);
    w.player.health = 50; w.player.setMode('foot'); w.step(30); expect(w.speed()).toBeGreaterThan(3);
  });
});

describe('water', () => {
  it('wades in by the bank, swims, drifts, and climbs out on the quay', () => {
    w.at(54, 0, 2); w.hold('forward');
    expect(w.until(() => w.player.mode === 'swimming', 400)).toBe(true);
    w.step(60); const a = w.local(); w.step(60); const b = w.local();
    expect(a.z - b.z).toBeCloseTo(2.4, 0); expect(b.x - a.x).toBeCloseTo(0.4, 1);
    expect(w.player.eye.y - O.y).toBeGreaterThan(-0.2);
    w.letGo(); w.at(57, -1, -10, -90); w.hold('forward'); w.until(() => w.local().x > 59.4, 200); w.press('jump');
    expect(w.until(() => settled() && w.local().y > 1.1, 120)).toBe(true);
  });
  it('breaks a fall', () => { w.at(54, 15, -12); w.step(200); expect(w.player.health).toBe(100); expect(w.player.mode).toBe('swimming'); });
});

describe('stamina', () => {
  it('sprints 10 s, then jogs, never stops', () => {
    w.at(-50, 0, 60); w.hold('forward', 'sprint'); let n = 0;
    while (w.player.stamina > 0 && n < 900) { if (w.local().z < -60) w.input.addVirtualLook(Math.PI, 0); if (w.local().z > 65) w.input.addVirtualLook(Math.PI, 0); w.step(); n++; }
    expect(n / 60).toBeGreaterThan(9.5); expect(n / 60).toBeLessThan(11);
    w.step(20); expect(w.speed()).toBeGreaterThan(5); expect(w.speed()).toBeLessThan(5.5);
  });
});

describe('never stuck', () => {
  it('is let out of solid walls, by the top from deep inside', () => { for (const y of [0, 1]) { w.at(-18, y, -4); w.step(60); expect(w.inside()).toBe(false); expect(w.local().y).toBeGreaterThan(3.3); expect(w.player.health).toBe(100); } });
  it('ends outside geometry after 60 s of a madman at the keys', () => {
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (const [x, z] of [[-18, 4], [12, 3], [22, 3], [-3, 4], [52, 3], [0, -15]]) {
      w.at(x!, 0, z!); let bad = 0;
      for (let i = 0; i < 80; i++) {
        w.letGo();
        w.hold('forward'); if (r() < 0.6) w.hold('sprint'); if (r() < 0.2) w.hold('crouch'); if (r() < 0.2) w.hold('left');
        w.input.addVirtualLook((r() - 0.5) * 2.5, 0);
        if (r() < 0.6) w.press('jump');
        w.step(Math.floor(5 + r() * 40));
        w.player.health = 100; w.player.setMode(w.player.mode === 'down' ? 'foot' : w.player.mode);
        bad = settled() && w.inside() ? bad + 1 : 0;
        expect(bad, `at ${JSON.stringify(w.local())}`).toBeLessThan(2);
        const q = w.local();
        if (Math.abs(q.x) > 66 || Math.abs(q.z) > 66) { w.at(x!, 0, z!); continue; } // off the slab
        expect(q.y, `at ${JSON.stringify(q)}`).toBeGreaterThan(-3);
      }
    }
  });
});

describe('camera', () => {
  it('does not pop on steps, and stays out of walls in both views', () => {
    w.at(41, 0, 3); w.hold('forward'); let last = w.game.camera.position.y, jump = 0;
    for (let i = 0; i < 120; i++) { w.step(); const y = w.game.camera.position.y; jump = Math.max(jump, Math.abs(y - last)); last = y; }
    expect(jump).toBeLessThan(0.11);
    w.at(-18, 0, 0.35, 180); w.press('camera'); w.step(10); // his back to a wall
    expect(w.player.thirdPerson).toBe(true);
    expect(w.game.camera.position.z - O.z).toBeGreaterThan(0.1);
    w.at(-50, 0, 30); for (let i = 0; i < 60; i++) w.step();
    expect(w.game.camera.position.z - w.player.position.z).toBeGreaterThan(2.5);
  });
});

describe('drawing between steps', () => {
  it('moves the camera evenly at 144 Hz and at 75 Hz', () => {
    for (const hz of [144, 75]) {
      w.game.settings.headBob = false;
      w.at(-50, 0, 50); w.hold('forward', 'sprint'); w.step(60);
      let acc = 0, last = w.game.camera.position.z; const d: number[] = [];
      for (let i = 0; i < 200; i++) {
        acc += 1 / hz; w.input.poll(1 / hz);
        while (acc >= 1 / 60) { w.physics.fixedUpdate(1 / 60); w.player.fixedUpdate(1 / 60); w.input.endStep(); (w.game as any).tick++; acc -= 1 / 60; }
        w.player.update(1 / hz);
        if (i > 10) d.push(last - w.game.camera.position.z);
        last = w.game.camera.position.z;
      }
      const want = 7.4 / hz;
      expect(Math.min(...d)).toBeGreaterThan(want * 0.9); expect(Math.max(...d)).toBeLessThan(want * 1.1);
    }
  });
});

describe('hands and the E key', () => {
  it('taps, holds with progress, and ignores what is behind or walled off', () => {
    w.at(-50, 0, 40); const tap = vi.fn(), long = vi.fn();
    const p = w.player.position;
    w.game.interact.add({ id: 'back', position: { x: p.x, y: p.y + 1, z: p.z + 1.5 }, prompt: () => 'x', onUse: tap });
    w.step(5); expect(w.game.interact.current).toBeNull();
    w.game.interact.add({ id: 'front', position: { x: p.x, y: p.y + 1, z: p.z - 1.5 }, prompt: () => 'x', onUse: tap });
    w.step(5); expect(w.game.interact.current!.id).toBe('front'); w.press('use'); w.step(30); expect(tap).toHaveBeenCalledTimes(1);
    w.game.interact.add({ id: 'hold', position: { x: p.x, y: p.y + 1, z: p.z - 1.5 }, prompt: () => 'x', hold: 0.5, priority: 1, onUse: long });
    w.step(5); w.hold('use'); w.step(15); expect(w.game.interact.holdProgress).toBeGreaterThan(0.3); expect(long).not.toHaveBeenCalled();
    w.step(60); expect(long).toHaveBeenCalledTimes(1);
  });
  it('at a stall: the goods under the reticle are taken, the man looked in the face is sold to', () => {
    w.at(-50, 0, 40); const p = w.player.position, none = vi.fn();
    w.game.interact.add({ id: 'jar', position: { x: p.x, y: p.y + 0.95, z: p.z - 1.2 }, prompt: () => 'Take jar', onUse: none });
    w.game.interact.add({ id: 'seller', position: { x: p.x, y: p.y + 1.5, z: p.z - 2.1 }, radius: 3.2, priority: 1, aim: 12, size: 0.25, prompt: () => 'Sell', onUse: none });
    w.game.interact.add({ id: 'bread', position: () => ({ ...w.player.eye }), radius: 2, priority: -0.8, prompt: () => 'Eat', onUse: none });
    w.player.pitch = -0.5; w.step(5); expect(w.game.interact.current!.id).toBe('jar');
    w.player.pitch = -0.02; w.step(5); expect(w.game.interact.current!.id).toBe('seller');
  });
  it('strikes and shoves the person in front, throws what is held', () => {
    w.at(-50, 0, 40); const p = w.player.position;
    const strike = vi.fn(), shove = vi.fn(), release = vi.fn();
    const npc = { id: 5, position: { x: p.x, y: p.y, z: p.z - 1.4 }, state: 'idle' };
    w.game.npcs = { near: () => [npc], strike, shove } as any;
    w.press('strike'); w.step(20); expect(strike).toHaveBeenCalledTimes(1); expect(strike.mock.calls[0]![1]).toBe(34);
    w.press('throw'); w.step(20); expect(shove).toHaveBeenCalledTimes(1); expect(shove.mock.calls[0]![1].z).toBeCloseTo(-1);
    npc.position.z = p.z + 1.4; w.press('strike'); w.step(30); expect(strike).toHaveBeenCalledTimes(1);
    w.game.props = { held: { id: 1, kind: 'jar', position: { x: 0, y: 0, z: 0 } }, release, near: () => [], smash: vi.fn() } as any;
    w.press('throw', 40); w.step(3); expect(release).toHaveBeenCalledTimes(1); expect(release.mock.calls[0]![0].z).toBeLessThan(-12);
    w.press('drop'); w.step(2); expect(release).toHaveBeenCalledTimes(2);
  });
});

describe('riding and boating', () => {
  it('a second tap of E, or Space, leaves him in the saddle; E a moment later gets him down', () => {
    w.at(-50, 0, 40); const pos = { ...w.player.position }, toast = vi.spyOn(w.game.ui, 'toast'), dismount = vi.fn(), was = w.game.animals;
    w.game.animals = { near: () => [{ id: 3, kind: 'donkey', position: pos }], mount: () => true, dismount, drive: () => ({ position: { ...pos, y: pos.y + 1.1 }, yaw: 0, speed: 0 }) } as any;
    w.press('use'); expect(w.player.mode).toBe('riding'); expect(toast.mock.calls.flat().join()).toMatch(/Shift to gallop/);
    w.step(4); w.press('use'); w.step(4); expect(w.player.mode).toBe('riding');
    for (let i = 0; i < 12; i++) { w.press('jump'); w.step(6); } expect(w.player.mode).toBe('riding');
    w.press('use'); expect(w.player.mode).toBe('foot'); expect(dismount).toHaveBeenCalledTimes(1); w.game.animals = was;
  });
  it('drives a donkey and gets off beside it', () => {
    w.at(-50, 0, 40);
    const pos = { ...w.player.position, y: O.y + 1.1 }; let up = false, yaw = 0;
    const drive = vi.fn((t: number, s: number, _g: boolean, dt: number) => { yaw -= s * dt; pos.x -= Math.sin(yaw) * t * 3 * dt; pos.z -= Math.cos(yaw) * t * 3 * dt; return { position: { ...pos }, yaw, speed: t * 3 }; });
    const dismount = vi.fn(() => { up = false; w.game.events.emit('animal-dismounted', { animal: 3 }); });
    w.game.animals = { near: () => [{ id: 3, kind: 'donkey', position: pos }], mount: () => { up = true; w.game.events.emit('animal-mounted', { animal: 3 }); return true; }, dismount, drive } as any;
    w.press('use'); expect(up).toBe(true); expect(w.player.mode).toBe('riding'); expect(w.player.mount).toBe(3);
    w.hold('forward'); w.step(60); expect(w.player.position.z).toBeLessThan(O.z + 37.5);
    expect(w.player.eye.y - O.y).toBeCloseTo(1.9, 1);
    w.letGo(); w.press('use'); w.step(20);
    expect(dismount).toHaveBeenCalledTimes(1); expect(w.player.mode).toBe('foot'); expect(w.player.mount).toBeNull();
    expect(Math.hypot(w.player.position.x - pos.x, w.player.position.z - pos.z)).toBeGreaterThan(0.7); expect(w.local().y).toBeLessThan(0.1);
  });
  it('poles a boat and steps ashore where the boats module says', () => {
    w.at(57, -1, -10); w.step(30);
    const shore = { x: O.x + 62, y: O.y + 1.2, z: O.z - 10 };
    w.game.boats = { near: () => [{ id: 9, position: w.player.position }], board: () => true, leave: () => { w.game.events.emit('boat-left', { boat: 9 }); return shore; }, drive: () => ({ position: { x: O.x + 57, y: O.y, z: O.z - 10 }, yaw: 0, speed: 0 }) } as any;
    w.press('use'); expect(w.player.mode).toBe('boating'); expect(w.player.boat).toBe(9); w.step(10);
    w.press('use'); w.step(10); expect(w.player.mode).toBe('foot'); expect(w.local().x).toBeCloseTo(62, 0); expect(w.local().y).toBeGreaterThan(1.1);
  });
});

describe('on the donkey', () => {
  it('the wind shown is the beast\'s, and his own is as he left it', () => {
    w.at(0, 0, 40); w.player.stamina = 0.4;
    const animals: any = w.game.animals;
    Object.assign(animals, { wind: 0.7, mount: () => true, dismount() {}, drive: () => ({ position: { ...w.player.position }, yaw: 0, speed: 0 }) });
    expect(w.player.ride(1)).toBe(true);
    w.step(5);
    expect(w.player.stamina).toBeCloseTo(0.7);
    expect(w.player.mountWind).toBeCloseTo(0.7);
    w.step(50); w.press('use'); w.step(2);
    expect(w.player.mode).toBe('foot');
    expect(w.player.mountWind).toBeUndefined();
    expect(w.player.stamina).toBeGreaterThan(0.38); expect(w.player.stamina).toBeLessThan(0.6);
  });
});
