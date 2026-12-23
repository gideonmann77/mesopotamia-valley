import type { Anchor } from '../../core/api';

/**
 * The ground a stall takes up, as the props module lays it out (src/props/dress.ts): the table
 * stands on the anchor, the goods before it on a mat, the big jars at its ends. The seller's
 * place behind the table is free.
 */
export interface Stall { x: number; z: number; ax: number; az: number; /** Outward, to the customer. */ nx: number; nz: number }
/** Half the width along the lane, half the depth. */
export const HALF_W = 1.3, HALF_D = 0.85;
const OUT = 0.45;

export function stallOf(a: Anchor): Stall {
  const nx = Math.cos(a.rot), nz = -Math.sin(a.rot);
  return { x: a.x + nx * OUT, z: a.z + nz * OUT, ax: a.x, az: a.z, nx, nz };
}
export function inStall(s: Stall, x: number, z: number, pad: number): boolean {
  const dx = x - s.x, dz = z - s.z;
  return Math.abs(dx * s.nx + dz * s.nz) < HALF_D + pad && Math.abs(-dx * s.nz + dz * s.nx) < HALF_W + pad;
}

/**
 * How to bend a walk of unit direction (dx, dz) from (x, z) round the stall: sideways push,
 * -1..1, to the walker's right (+) or left (-); 0 when his line misses it within `ahead` metres.
 */
export function roundStall(s: Stall, x: number, z: number, dx: number, dz: number, ahead: number, pad: number): number {
  const w = HALF_W + pad, d = HALF_D + pad;
  let far = -Infinity, near = Infinity, right = -Infinity, left = Infinity;
  for (let i = 0; i < 4; i++) {
    const a = i & 1 ? w : -w, b = i & 2 ? d : -d;
    const cx = s.x + s.nx * b - s.nz * a - x, cz = s.z + s.nz * b + s.nx * a - z;
    const f = cx * dx + cz * dz, r = -cx * dz + cz * dx;
    near = Math.min(near, f); far = Math.max(far, f); right = Math.max(right, r); left = Math.min(left, r);
  }
  if (far < 0 || near > ahead || right <= 0 || left >= 0) return 0;
  // The shorter way round.
  return right < -left ? Math.min(1, 0.35 + right) : -Math.min(1, 0.35 - left);
}
