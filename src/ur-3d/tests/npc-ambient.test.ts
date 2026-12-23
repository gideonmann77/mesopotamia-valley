import { beforeAll, describe, expect, it } from 'vitest';
import type { CityApi } from '../src/core/api';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { world } from './happenings-fake';

/** Whose words go to the bottom of the screen: only those meant for the player. */
let city: CityApi;
beforeAll(() => { city = createCityApi(generatePlan(1740)); }, 60000);
async function street() {
  const s = city.anchors('stall')[40]!, w = await world(city, city.nearestNode(s.x, s.z), 10), bottom: string[] = [], over: { id: number; text: string }[] = [];
  w.g.ui.subtitle = (_: string, t: string) => bottom.push(t); w.g.ui.overhead = (id: number, _: string, text: string) => over.push({ id, text });
  return { w, bottom, over };
}
describe('speech', () => {
  it('to the player is a subtitle; of the street it hangs over the speaker', async () => {
    const { w, bottom, over } = await street(), n = w.npcs.spawn({ role: 'townsperson', position: { ...w.me.position } });
    w.npcs.say(n.id, 'To you'); w.npcs.say(n.id, 'To them', { ambient: true }); expect(bottom).toEqual(['To you']); expect(over).toEqual([{ id: n.id, text: 'To them' }]);
  });
  it('falls back on a subtitle where nothing can be hung', async () => {
    const { w, bottom } = await street(), n = w.npcs.spawn({ role: 'townsperson', position: { ...w.me.position } }); delete w.g.ui.overhead; w.npcs.say(n.id, 'Fish!', { ambient: true }); expect(bottom).toEqual(['Fish!']);
  });
  it('of a market minute, none is at the bottom', async () => {
    const { w, bottom, over } = await street(); w.street.hush = true; w.step(60 * 90); expect(over.length).toBeGreaterThan(3); expect(bottom).toEqual([]);
  }, 60000);
  it('of a scene goes to the bottom only once he has a hand in it', async () => {
    const { w, bottom, over } = await street(); w.street.hush = true; w.step(3);
    let s = null as any; for (let k = 0; k < 12 && !s; k++) s = w.street.stage('neighbours_quarrel', true); expect(s).toBeTruthy(); w.put(s.site.at); w.step(300);
    expect(over.length).toBeGreaterThan(1); expect(bottom).toEqual([]); s.joined = true; const n = [...s.folk][0]; s.say(w.npcs.get(n), 'And you, stranger?'); expect(bottom).toEqual(['And you, stranger?']);
  }, 60000);
});
