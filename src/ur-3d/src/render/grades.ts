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

const NIGHT: Row = [-18, ['#0d1630', 0.55], ['#1d2c56', 0.55], ['#1d2c56', 0], '#ffffff', 0, '#31436f', '#1a2036', 0.13, 0.0009, 1.5, 1];
const NOON: Row = [48, ['#4f86c4', 0.80], ['#cfd6d2', 0.80], ['#fff0d0', 0.30], '#fff1d6', 4.6, '#a9c3e0', '#b39a72', 1.75, 0.00040, 1, 0];

export const KEYS = {
  am: [
    NIGHT,
    [-11, ['#141f42', 0.7], ['#34406e', 0.6], ['#6a4a58', 0.35], '#ffb27a', 0, '#465a8c', '#262a40', 0.22, 0.0011, 1.45, 0.75],
    [-6, ['#2a3f70', 0.75], ['#8a7f9c', 0.6], ['#d9875f', 0.65], '#ffa56a', 0, '#7286b4', '#4a4350', 0.5, 0.0013, 1.35, 0.2],
    [-1.5, ['#4d6a9e', 0.75], ['#d9b3a0', 0.62], ['#ff9f5e', 0.95], '#ff9c58', 0, '#93a5c8', '#7a675e', 0.95, 0.0014, 1.2, 0],
    [2, ['#5b7fb4', 0.75], ['#eac6a4', 0.68], ['#ffb066', 1.1], '#ffa75e', 2.2, '#9bb0d2', '#97795a', 1.15, 0.0013, 1.1, 0],
    [10, ['#5a8ac4', 0.78], ['#e6d2b4', 0.74], ['#ffd092', 0.8], '#ffcf95', 3.9, '#a4bada', '#ac8c62', 1.4, 0.00095, 1.02, 0],
    [25, ['#5389c8', 0.8], ['#d9d6c6', 0.78], ['#ffe6bc', 0.45], '#ffe7c0', 4.5, '#a8c0de', '#b2966c', 1.6, 0.00055, 1, 0],
    NOON,
  ].map((r) => key(r as Row)),
  pm: [
    NIGHT,
    [-11, ['#141d45', 0.8], ['#33366a', 0.62], ['#7a3f46', 0.40], '#ff9a52', 0, '#4a5890', '#2a2840', 0.24, 0.0010, 1.45, 0.7],
    [-6, ['#28386f', 0.85], ['#6d5c86', 0.62], ['#e0683a', 0.75], '#ff8a48', 0, '#6f7cb0', '#50404e', 0.5, 0.0010, 1.35, 0.15],
    [-1.5, ['#43588f', 0.8], ['#c98b78', 0.62], ['#ff7f38', 1.15], '#ff8440', 0, '#8c94bc', '#806058', 0.9, 0.0011, 1.2, 0],
    [2, ['#5571a6', 0.78], ['#dfa67e', 0.66], ['#ff9440', 1.25], '#ff9248', 2.3, '#969fc0', '#9c7452', 1.1, 0.0010, 1.1, 0],
    [10, ['#5583bc', 0.78], ['#e4c49c', 0.72], ['#ffb86a', 0.95], '#ffbe78', 4.0, '#a1b2d0', '#b08a5c', 1.35, 0.0008, 1.02, 0],
    [25, ['#5085c4', 0.8], ['#dcd2ba', 0.77], ['#ffdfae', 0.5], '#ffe0b2', 4.5, '#a8bedb', '#b4956a', 1.55, 0.0005, 1, 0],
    NOON,
  ].map((r) => key(r as Row)),
};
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
