import { describe, expect, it } from 'vitest';
import { Hands } from '../src/player/hands';

/** What the strike key does when something else has the hand (docs/v2/play.md §3: the sling). */
function press(armed: boolean | undefined) {
  const struck: number[] = [], played: string[] = [];
  const g = {
    input: { pressed: (a: string) => a === 'strike', down: () => true }, props: { held: null, near: () => [], get: () => null }, audio: { play: (n: string) => played.push(n) },
    npcs: { near: () => [{ id: 7, position: { x: 0, y: 0, z: -1 }, state: 'idle' }], strike: (id: number) => struck.push(id), shove() {} },
    physics: { raycast: () => null, dynamicsNear: () => [] }, events: { emit() {} }, look: { burst() {} }, player: { armed },
  };
  const h = new Hands(g as never), eye = { x: 0, y: 1.6, z: 0 }, look = { x: 0, y: 0, z: -1 }, still = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 12; i++) h.step(1 / 60, true, eye, look, still);
  return { struck, played, busy: h.busy };
}
describe('the strike key', () => {
  it('strikes with an empty hand', () => { expect(press(undefined).struck).toEqual([7]); expect(press(false).struck).toEqual([7]); });
  it('does not punch while the sling is up', () => { const r = press(true); expect(r.struck).toEqual([]); expect(r.played).toEqual([]); expect(r.busy).toBeNull(); });
});
