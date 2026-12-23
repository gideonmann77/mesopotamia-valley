import type { Game } from '../core/api';
import type { Glow, Smoke } from './place';
import { dice } from './site';

/**
 * Lamps, hearths and their smoke, handed to the look module only while they are near enough to
 * see. Ovens burn when bread is baked: before sunrise and before dusk. Lamps stand lit all day
 * (the look module lets them tell only in the dark); most are put out toward midnight.
 */
interface Held { remove(): void }
const LAMP: Record<Glow['kind'], { color: number; intensity: number; radius: number; flicker: boolean }> = {
  door: { color: 0xffb25a, intensity: 1.3, radius: 3.6, flicker: true }, court: { color: 0xffae58, intensity: 1.4, radius: 4, flicker: true }, shrine: { color: 0xffa64c, intensity: 0.7, radius: 2.2, flicker: true },
  roof: { color: 0xffb25a, intensity: 1.5, radius: 4, flicker: true },
  oven: { color: 0xff7a30, intensity: 1.0, radius: 2.6, flicker: true }, fire: { color: 0xff8a3a, intensity: 2.1, radius: 7, flicker: true }, kiln: { color: 0xff6a24, intensity: 2.2, radius: 6, flicker: true },
};
export const baking = (hour: number) => (hour >= 4.5 && hour < 8) || (hour >= 15.5 && hour < 19.5);
/** Is this one burning at this hour? `n` tells it from its neighbours. */
export function lit(kind: Glow['kind'], hour: number, n: number): boolean {
  if (kind === 'oven') return baking(hour) && dice(n, 7, 1) < 0.42;
  if (kind === 'door' || kind === 'court' || kind === 'roof') { const out = 21.5 + 7 * dice(n, 3, 2), h = hour < 12 ? hour + 24 : hour; return hour >= 16 ? h < out : hour < 6 ? h < out || (hour > 4.4 && dice(n, 5, 4) < 0.4) : false; }
  return true;
}
const REACH = 330, SMOKE = 260, MOST = 420, PLUMES = 24;

export class Lights {
  private lamps = new Map<number, Held>(); private plumes = new Map<number, Held>(); private wanted: { i: number; d: number }[] = [];
  constructor(private game: Game, private glows: readonly Glow[], private smokes: readonly Smoke[]) {}
  get counts() { return { lamps: this.lamps.size, plumes: this.plumes.size }; }
  refresh(x: number, z: number) {
    const { look, clock } = this.game, hour = clock.hour;
    // Nearest first, counted against each kind's reach, so that the cap only ever costs far ones.
    const want = this.wanted; want.length = 0;
    for (let i = 0; i < this.glows.length; i++) {
      const g = this.glows[i]!, far = g.kind === 'fire' || g.kind === 'kiln' ? REACH * 3 : g.kind === 'oven' || g.kind === 'court' ? 90 : g.kind === 'door' ? 170 : REACH, d = Math.hypot(g.x - x, g.z - z);
      if (d < far + (this.lamps.has(i) ? 30 : 0) && lit(g.kind, hour, i)) want.push({ i, d: d / far });
    }
    want.sort((p, q) => p.d - q.d); if (want.length > MOST) want.length = MOST;
    const burn = new Set(want.map((w) => w.i));
    for (const [i, h] of this.lamps) if (!burn.has(i)) { h.remove(); this.lamps.delete(i); }
    for (const i of burn) if (!this.lamps.has(i)) this.lamps.set(i, look.addLamp(this.glows[i]!, LAMP[this.glows[i]!.kind]));
    if (!look.addSmoke) return;
    // The nearest plumes: kilns and fires always, ovens at baking time.
    const bake = baking(hour), near: { i: number; d: number }[] = [];
    this.smokes.forEach((s, i) => { if (s.when === 'meals' && (!bake || dice(i, 2, 2) > 0.55)) return; const d = Math.hypot(s.x - x, s.z - z) / (s.size > 1 ? 6 : 1); if (d < SMOKE) near.push({ i, d }); });
    near.sort((a, b) => a.d - b.d); near.length = Math.min(near.length, PLUMES); const keep = new Set(near.map((n) => n.i));
    for (const [i, h] of this.plumes) if (!keep.has(i)) { h.remove(); this.plumes.delete(i); }
    for (const i of keep) if (!this.plumes.has(i)) { const s = this.smokes[i]!; this.plumes.set(i, look.addSmoke(s, { size: s.size, rise: s.size > 1 ? 1.5 : 0.8, color: s.size > 1 ? 0x5a524b : 0x9a9086, density: s.size > 1 ? 1 : 0.5 })); }
  }
}
