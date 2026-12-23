import { beforeEach, describe, expect, it } from 'vitest';
import type { Action } from '../src/core/api';
import { createEventBus } from '../src/core/events';
import { GrappleSystem } from '../src/play/grapple';
import { GRAB, Struggle } from '../src/play/grapple-rules';

const DT = 1 / 60;
function world() {
  const events = createEventBus(), log: string[] = [], pressed = new Set<Action>(), down = new Set<Action>();
  const men = [1, 2].map((id) => ({ id, role: 'watch', state: 'chasing', position: { x: id === 1 ? 0.9 : 30, y: 0, z: 0 } }));
  const heat: any = { points: 30, level: 2, record: [{}], truce: false, frozen: false, seizing: null, struggle: null, chasers: () => men };
  const shoved: number[] = [];
  const g: any = {
    events, heat, audio: { play() {} }, player: { position: { x: 0, y: 0, z: 0 }, mode: 'foot', hindered: 1 },
    input: { pressed: (a: Action) => pressed.has(a), down: (a: Action) => down.has(a), move: { x: 0, y: 1 } },
    npcs: { get: (id: number) => men.find((n) => n.id === id) ?? null, loosen: (id: number) => log.push(`loosen ${id}`), shove: (id: number) => { shoved.push(id); events.emit('npc-shoved', { npc: id, by: 'player' }); } },
  };
  for (const t of ['player-seized', 'player-loose'] as const) events.on(t, (e: any) => log.push(`${t} ${e.how ?? e.by}`));
  const sys = new GrappleSystem(heat); sys.init(g);
  const step = (s: number, each?: (i: number) => void) => { for (let i = 0; i < Math.round(s * 60); i++) { each?.(i); sys.fixedUpdate(DT); pressed.clear(); } };
  return { g, heat, men, log, pressed, down, shoved, step, grab: () => events.emit('player-grabbed', { by: 1 }) };
}

describe('the grapple', () => {
  let w: ReturnType<typeof world>;
  beforeEach(() => { w = world(); });
  it('one man slows him and never seizes him, however long he stands', () => {
    w.grab(); w.step(20);
    expect(w.heat.struggle.by).toBe(1); expect(w.g.player.hindered).toBe(GRAB.pace); expect(w.log).toEqual([]);
  });
  it('a second man finishes it, but not in the first moment', () => {
    w.men[1]!.position.x = -1; w.grab(); w.step(0.7); expect(w.log).toEqual([]);
    w.step(0.5); expect(w.log).toEqual(['player-seized 2']); expect(w.g.player.hindered).toBe(1);
  });
  it('running tears him loose in under three seconds, hammering in under two; then nobody can grab for a while', () => {
    w.grab(); w.down.add('sprint'); w.step(2); expect(w.log).toEqual([]); w.step(1); expect(w.log).toEqual(['loosen 1', 'player-loose broke']);
    w.grab(); expect(w.heat.struggle).toBeNull(); w.step(GRAB.cooldown + 0.1);
    w.down.clear(); w.log.length = 0; w.grab(); w.step(2.2, (i) => { if (i % 12 === 0) w.pressed.add('jump'); }); expect(w.log).toEqual(['loosen 1', 'player-loose broke']);
  });
  it('a shove frees him, whichever way he faces, once', () => {
    w.grab(); w.pressed.add('throw'); w.step(1); expect(w.shoved).toEqual([1]); expect(w.log).toEqual(['player-loose shoved']);
  });
  it('means nothing when nobody is looking for him, or after a bribe', () => {
    w.heat.truce = true; w.grab(); expect(w.heat.struggle).toBeNull();
    w.heat.truce = false; w.heat.points = 0; w.heat.record = []; w.grab(); expect(w.heat.struggle).toBeNull();
  });
  it('lets go of one it cannot reach', () => { w.grab(); w.men[0]!.position.x = 5; w.step(0.1); expect(w.log).toEqual(['player-loose lost']); });
  it('the grip comes back if he does nothing', () => { const s = new Struggle(); s.step(DT, false, 3); const l = s.left; for (let i = 0; i < 60; i++) s.step(DT, false, 0); expect(s.left).toBeGreaterThan(l); });
});
