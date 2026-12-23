import { hash32 } from '../../core/rng';

/** How much of each kind of traffic there is by the hour, 0..1 (play.md §8; bible §5, §7). */
export type Flow = 'boats' | 'fishers' | 'tow' | 'trains' | 'herds' | 'bricks';

const ramp = (h: number, a: number, b: number) => Math.max(0, Math.min(1, (h - a) / (b - a)));
/** Up from a to b, level, down from c to d. */
const day = (h: number, a: number, b: number, c: number, d: number) => Math.min(ramp(h, a, b), 1 - ramp(h, c, d));

export function flow(kind: Flow, h: number, busy = 1): number {
  switch (kind) {
    case 'boats': return Math.max(0.12, day(h, 5, 6.5, 17, 19)); // one or two are out at any hour
    case 'fishers': return Math.max(day(h, 4.6, 5.2, 8.4, 9.2), 0.7 * day(h, 16.4, 17, 18.4, 19));
    case 'tow': return day(h, 6, 7, 16.5, 17.8);
    case 'trains': return Math.min(1, busy * day(h, 5.2, 6.5, 16.5, 18.5) * (h > 11.8 && h < 13.6 ? 0.6 : 1)); // slack at noon
    case 'herds': return herdHour(h) ? 1 : 0;
    case 'bricks': return h >= 6.3 && h < 17 && !(h > 12 && h < 13) ? 1 : 0;
  }
}
/** Out to the fields at dawn, in through the gate at dusk. */
export function herdHour(h: number): 'out' | 'in' | null { return h >= 5.3 && h < 7.2 ? 'out' : h >= 16.1 && h < 18.4 ? 'in' : null; }

/** Of `n` of a kind, is number `i` about at this hour? The same one drops out and comes back at the same time. */
export function about(kind: Flow, i: number, n: number, h: number, busy = 1): boolean { return flow(kind, h, busy) > (i + 0.5) / n; }

/** Every fifth day or so the booths are fuller than on others. (Invented: no market day is recorded at Ur.) */
export function marketDay(day: number): boolean { return day % 5 === 3; }

/** Does it rain on this day of this month? By the month's chance, the same for everyone who asks. */
export function rains(seed: number, day: number, chance: number): boolean { return hash32(seed, 'rain', day) / 4294967296 < chance; }
