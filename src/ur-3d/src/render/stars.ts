import { precess, type V3 } from './ephemeris';
import { mulberry32 } from '../core/rng';

/** Bright stars, J2000: right ascension°, declination°, magnitude, colour (b blue-white, w white, y yellow, o orange). */
const BRIGHT = `101.29 -16.72 -1.46 b|95.99 -52.7 -.74 w|213.92 19.18 -.05 o|279.23 38.78 .03 b|79.17 46 .08 y|78.63 -8.2 .13 b|114.83 5.22 .34 w|24.43 -57.24 .46 b|88.79 7.41 .5 o|210.96 -60.37 .61 b|297.7 8.87 .77 w|68.98 16.51 .85 o|247.35 -26.43 1 o|201.3 -11.16 1 b|116.33 28.03 1.14 y|344.41 -29.62 1.16 w|310.36 45.28 1.25 w|191.93 -59.69 1.25 b|186.65 -63.1 .8 b|219.9 -60.83 -.27 y|152.09 11.97 1.35 b|104.66 -28.97 1.5 b|113.65 31.89 1.58 w|187.79 -57.11 1.63 o|263.4 -37.1 1.63 b|81.28 6.35 1.64 b|81.57 28.61 1.65 b|84.05 -1.2 1.69 b|85.19 -1.94 1.77 b|83 -.3 2.23 b|86.94 -9.67 2.09 b|165.93 61.75 1.79 y|165.46 56.38 2.37 w|178.46 53.69 2.44 w|183.86 57.03 3.3 w|193.51 55.96 1.77 w|200.98 54.93 2.27 w|206.89 49.31 1.86 b|51.08 49.86 1.8 w|47.04 40.96 2.1 b|37.95 89.26 2 w|222.68 74.16 2.08 o|211.1 64.38 3.65 w|2.1 29.09 2.06 b|17.43 35.62 2.05 o|30.97 42.33 2.1 o|346.19 15.21 2.48 b|345.94 28.08 2.42 o|3.31 15.18 2.83 b|31.79 23.46 2 o|2.29 59.15 2.27 w|10.13 56.54 2.23 o|14.18 60.72 2.47 b|21.45 60.24 2.68 w|28.6 63.67 3.37 b|177.26 14.57 2.13 w|154.99 19.84 2 o|141.9 -8.66 1.98 o|233.67 26.71 2.23 w|263.73 12.56 2.07 w|269.15 51.49 2.23 o|305.56 40.26 2.23 w|311.55 33.97 2.48 o|292.68 27.96 3.08 y|276.04 -34.38 1.85 b|283.82 -26.3 2.05 b|240.08 -22.62 2.32 b|241.36 -19.81 2.62 b|264.33 -43 1.87 w|252.54 -34.29 2.29 o|56.87 24.11 2.87 b|57.29 24.05 3.63 b|56.22 24.11 3.7 b|56.46 24.37 3.87 b|56.58 23.95 4.18 b|56.3 24.47 4.3 b|45.57 4.09 2.53 o|10.9 -17.99 2.04 o|229.25 -9.38 2.61 b|222.72 -16.04 2.75 w|332.06 -46.96 1.74 b|326.05 9.88 2.39 o|125.63 -59.51 1.86 o|107.1 -26.39 1.84 w|95.67 -17.96 1.98 b|99.43 16.4 1.93 w|89.88 44.95 1.9 w|136.99 -43.43 2.21 o|120.9 -40 2.25 b|326.76 -16.13 2.85 w|83.18 -17.82 2.58 w`;
const TINT: Record<string, [number, number, number]> = { b: [0.78, 0.87, 1.1], w: [1, 1, 1], y: [1.1, 1, 0.8], o: [1.2, 0.86, 0.6] };

export interface Star { dir: V3; mag: number; tint: [number, number, number] }
/** The true bright stars, carried back to 1740 BCE, over a field of invented faint ones that thickens along the Milky Way. */
export function starField(faint = 1500): Star[] {
  const out: Star[] = BRIGHT.split('|').map((s) => { const [ra, dec, mag, t] = s.split(' '); return { dir: precess(+ra!, +dec!), mag: +mag!, tint: TINT[t!]! }; });
  const r = mulberry32(1740), pole = galacticPole();
  while (out.length < faint) {
    const z = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - z * z), d = { x: q * Math.cos(a), y: q * Math.sin(a), z };
    const lat = d.x * pole.x + d.y * pole.y + d.z * pole.z;
    if (r() > 0.4 + 0.6 * Math.exp(-(lat * lat) / 0.05)) continue;
    out.push({ dir: d, mag: 2.9 + 2.6 * Math.pow(r(), 0.45), tint: TINT['bwwyo'[Math.floor(r() * 5)]!]! });
  }
  return out;
}
export const galacticPole = () => precess(192.86, 27.13);
export const galacticCentre = () => precess(266.4, -28.94);
