/** Which level of detail a person gets. Pure, so it can be tested. */
export type Level = 0 | 1 | 2 | 3 | -1;

export interface LodRules {
  /** Outer distance of each level, metres. */
  far: [number, number, number, number];
  /** Most people allowed at levels 0 and 1. */
  max: [number, number];
  /** Most people drawn at all. */
  crowd: number;
}

export const RULES: Record<'low' | 'medium' | 'high', LodRules> = {
  low: { far: [5, 18, 60, 130], max: [3, 10], crowd: 60 },
  medium: { far: [8, 24, 75, 170], max: [6, 18], crowd: 110 },
  high: { far: [10, 28, 85, 210], max: [8, 24], crowd: 180 },
};

/** Distance bands with a dead zone: a level is only left once 12% past its edge. */
export function levelFor(dist: number, was: Level, r: LodRules): Level {
  for (let l = 0; l < 4; l++) {
    const edge = r.far[l] * (was === l ? 1.12 : was >= 0 && was < l ? 1 : 0.96);
    if (dist <= edge) return l as Level;
  }
  return -1;
}

/**
 * Levels for everybody, nearest first, within the budget. `order` lists indices sorted by
 * distance; the result is written to `out`. Those over a level's limit drop to the next one.
 */
export function assignLevels(order: ArrayLike<number>, n: number, dist: ArrayLike<number>, was: ArrayLike<number>, r: LodRules, out: Int8Array) {
  let n0 = 0, n01 = 0, all = 0;
  for (let k = 0; k < n; k++) {
    const i = order[k];
    let l = levelFor(dist[i], was[i] as Level, r);
    if (l === 0 && n0 >= r.max[0]) l = 1;
    if ((l === 0 || l === 1) && n01 >= r.max[1]) l = 2;
    if (l >= 0 && all >= r.crowd) l = -1;
    if (l === 0) n0++;
    if (l === 0 || l === 1) n01++;
    if (l >= 0) all++;
    out[i] = l;
  }
}
