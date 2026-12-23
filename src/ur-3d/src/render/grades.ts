import { Color } from 'three';

/**
 * The colour of the day (bible §4.2), keyed to the sun's altitude rather than the clock so that
 * it is right in every month. Colours are the sky's own radiance and light colours; `*Mul`
 * values are folded into them when the table is built.
 */
export interface Grade {
  zenith: Color; horizon: Color; /** haze and sky on the sun's side */ glow: Color;
  sun: Color; sunI: number;
  ambSky: Color; ambGround: Color; ambI: number;
  /** Haze per metre at ground level. */ density: number;
  exposure: number; stars: number;
}
interface Key extends Grade { alt: number }

const c = (hex: string, k = 1) => new Color(hex).multiplyScalar(k);
type Row = [alt: number, zen: [string, number], hor: [string, number], glow: [string, number], sun: string, sunI: number,
  sky: string, ground: string, ambI: number, density: number, exposure: number, stars: number];
const key = (r: Row): Key => ({
  alt: r[0], zenith: c(...r[1]), horizon: c(...r[2]), glow: c(...r[3]), sun: c(r[4]), sunI: r[5],
  ambSky: c(r[6]), ambGround: c(r[7]), ambI: r[8], density: r[9], exposure: r[10], stars: r[11],
});

const NIGHT: Row = [-19, ['#0f1c42', 0.72], ['#253868', 0.72], ['#1d2c56', 0], '#ffffff', 0, '#4d68a4', '#333d5e', 0.95, 0.0010, 1.8, 1];
const NOON: Row = [48, ['#4f8ccd', 0.84], ['#cfd8d8', 0.90], ['#fff0d0', 0.32], '#fff0d4', 5.6, '#a9c0e0', '#c49c68', 1.75, 0.00052, 0.92, 0];

/**
 * Rows by sun altitude, degrees. In month VIII the evening's rows fall at about 18:28 (−14.5), 18:06 (−10),
 * 17:48 (−6), 17:26 (−1.5): the sun is down by 17:20, and dusk must still carry to 18:40 (docs/v2/play.md §8),
 * so the afterglow is held longer than in nature.
 */
export const KEYS = {
  am: [
    NIGHT,
    [-14, ['#15224a', 0.75], ['#34406e', 0.66], ['#7a4a58', 0.35], '#ffb27a', 0, '#5470ac', '#444a6a', 1.05, 0.0012, 1.7, 0.8],
    [-9, ['#24386a', 0.78], ['#75709a', 0.64], ['#c87a62', 0.6], '#ffa56a', 0, '#6e84b8', '#5a5668', 1.3, 0.0013, 1.6, 0.42],
    [-5, ['#33507f', 0.78], ['#a08a9c', 0.64], ['#ea9462', 0.8], '#ffa56a', 0, '#8298c4', '#6e6264', 1.4, 0.0013, 1.42, 0.1],
    [-1.5, ['#4a6ea2', 0.75], ['#d6b89e', 0.62], ['#ff9f5e', 0.95], '#ff9c58', 0, '#98a9c8', '#8c7462', 1.35, 0.0013, 1.25, 0],
    [2, ['#5b7fb4', 0.75], ['#eac6a4', 0.68], ['#ffb066', 1.1], '#ffa75e', 2.6, '#9ab2dc', '#a08a74', 1.3, 0.0013, 1.1, 0],
    [10, ['#5486c4', 0.78], ['#e2d2ba', 0.74], ['#ffd092', 0.8], '#ffcf95', 4.4, '#a0b9e0', '#b2997a', 1.45, 0.0010, 1.02, 0],
    [25, ['#4d88cc', 0.8], ['#d4d6cc', 0.78], ['#ffe6bc', 0.45], '#ffe7c0', 5.1, '#a8c0e0', '#c49f6c', 1.65, 0.00068, 0.95, 0],
    NOON,
  ].map((r) => key(r as Row)),
  pm: [
    NIGHT,
    [-14.5, ['#182c64', 0.8], ['#3a4e88', 0.7], ['#b8582e', 0.55], '#ff9a52', 0, '#5a74b4', '#4e5070', 1.15, 0.0011, 1.72, 0.7],
    [-10, ['#1f4078', 0.84], ['#54689a', 0.7], ['#e87a38', 0.82], '#ff8a48', 0, '#6a82ba', '#5e566a', 1.35, 0.0011, 1.62, 0.36],
    [-6, ['#28507f', 0.85], ['#7a82a0', 0.68], ['#fa8a3c', 1.0], '#ff8a48', 0, '#7c90c0', '#705e62', 1.33, 0.0011, 1.45, 0.1],
    [-1.5, ['#3f689c', 0.8], ['#caa988', 0.66], ['#ff7f38', 1.25], '#ff8440', 0, '#93a0c2', '#94705e', 1.35, 0.0012, 1.27, 0],
    [2, ['#4d78a8', 0.78], ['#dcb088', 0.68], ['#ff9440', 1.25], '#ff9248', 2.7, '#9caace', '#aa8870', 1.3, 0.0012, 1.1, 0],
    [10, ['#5080bc', 0.78], ['#e0c4a0', 0.72], ['#ffb86a', 0.95], '#ffbe78', 4.5, '#a2b4d8', '#ba9a76', 1.4, 0.0010, 1.02, 0],
    [25, ['#4a84c8', 0.8], ['#d8d2c0', 0.77], ['#ffdfae', 0.5], '#ffe0b2', 5.1, '#a6bcdc', '#c69e6a', 1.6, 0.00064, 0.95, 0],
    NOON,
  ].map((r) => key(r as Row)),
};
/** Where the air lies: thickness falls by e every 28 m up; out to `reach` metres it hides little (`hazeAmount` in chunks.ts). */
export const HAZE = { heightScale: 1 / 28, reach: 900 };
/** Shamal: the sky closes to flat ochre. Blended over the hour's grade by the storm's strength. */
export const STORM = { zenith: c('#b98a55', 0.6), horizon: c('#bc925e', 0.62), glow: c('#d9a05c', 0.4), density: 0.022, sunK: 0.12, ambient: c('#c79a62') };

export function makeGrade(): Grade {
  return { zenith: new Color(), horizon: new Color(), glow: new Color(), sun: new Color(), sunI: 0, ambSky: new Color(), ambGround: new Color(), ambI: 0, density: 0, exposure: 1, stars: 0 };
}

function sample(keys: Key[], alt: number, out: Grade) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1]!.alt < alt) i++;
  const a = keys[i]!, b = keys[i + 1]!, t = Math.max(0, Math.min(1, (alt - a.alt) / (b.alt - a.alt)));
  for (const k of ['zenith', 'horizon', 'glow', 'sun', 'ambSky', 'ambGround'] as const) out[k].lerpColors(a[k], b[k], t);
  for (const k of ['sunI', 'ambI', 'density', 'exposure', 'stars'] as const) out[k] = a[k] + (b[k] - a[k]) * t;
}

const tmp = makeGrade();
/** `altDeg` sun altitude in degrees; `pm` 0 = morning side, 1 = evening side (blend between near noon and midnight). */
export function gradeAt(altDeg: number, pm: number, out: Grade): Grade {
  sample(KEYS.am, altDeg, out);
  if (pm > 0) {
    sample(KEYS.pm, altDeg, tmp);
    for (const k of ['zenith', 'horizon', 'glow', 'sun', 'ambSky', 'ambGround'] as const) out[k].lerp(tmp[k], pm);
    for (const k of ['sunI', 'ambI', 'density', 'exposure', 'stars'] as const) out[k] += (tmp[k] - out[k]) * pm;
  }
  return out;
}
