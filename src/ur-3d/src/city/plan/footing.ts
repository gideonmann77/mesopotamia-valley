import type { Building } from '../../core/api';
import { toWorld, type Rect } from './geom';

/**
 * Where a building has a floor of its own. Inside these rectangles the ground is flat at
 * `baseY` (query, mesh and collider alike); the earth of the lanes stops at the wall.
 */
export function floorsOf(b: Pick<Building, 'x' | 'z' | 'hx' | 'hz' | 'rot' | 'name'>): Rect[] {
  if (b.name !== 'The Gate of Nanna') return [{ x: b.x, z: b.z, hx: b.hx, hz: b.hz, rot: b.rot }];
  // The stair to the terrace goes up between its two towers.
  const w = (b.hx - STAIR_HALF) / 2;
  return [-1, 1].map((s) => ({ ...toWorld(b, s * (STAIR_HALF + w), 0), hx: w, hz: b.hz, rot: b.rot }));
}
const STAIR_HALF = 3.4;
