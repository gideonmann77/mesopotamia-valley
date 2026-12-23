/** Which way to bolt. Headings are yaws: 0 = -Z, counter-clockwise. */
interface P { x: number; z: number }

/** Directly away from the fright, with a little scatter (radians). */
export function boltHeading(a: P, from: P, scatter: number): number {
  const dx = a.x - from.x, dz = a.z - from.z;
  if (dx === 0 && dz === 0) return scatter * 4;
  return Math.atan2(-dx, -dz) + scatter;
}

/** The heading nearest to `yaw` with `reach` metres of open ground, or null if shut in. */
export function pickOpenHeading(a: P, yaw: number, open: (x: number, z: number) => boolean, reach: number): number | null {
  for (let k = 0; k <= 9; k++) {
    for (const s of k === 0 ? [1] : [1, -1]) {
      const y = yaw + s * k * 0.32, sx = -Math.sin(y), sz = -Math.cos(y);
      let ok = true;
      for (let d = 1; d <= reach && ok; d += 1) ok = open(a.x + sx * d, a.z + sz * d);
      if (ok) return y;
    }
  }
  return null;
}

export const angleDiff = (to: number, from: number) => {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
