/** How far and how wide people see (docs/v2/play.md §5). Pure. */
export const DAY_RANGE = 35;
export const DARK_RANGE = 10;
/** What a full moon high in the sky adds to the moonless range. */
export const MOON_BONUS = 10;
/** Half of the 140° cone. */
export const HALF_CONE = (70 * Math.PI) / 180;
const COS_CONE = Math.cos(HALF_CONE);
const SYNODIC = 29.53;

/** 0..1: how much light the moon gives now, by its phase and whether it has risen. */
export function moonlight(moonAge: number, hour: number): number {
  const phase = (1 - Math.cos((2 * Math.PI * moonAge) / SYNODIC)) / 2;
  // The moon crosses the south at noon when new and 24 h / 29.53 later each day.
  const ha = ((hour - 12 - (moonAge * 24) / SYNODIC) / 24) * 2 * Math.PI;
  const up = Math.max(0, Math.cos(ha));
  return phase * Math.min(1, up * 1.6);
}

export function sightRange(daylight: number, moonAge: number, hour: number): number {
  const night = DARK_RANGE + MOON_BONUS * moonlight(moonAge, hour);
  return night + (DAY_RANGE - night) * Math.min(1, daylight * 1.15);
}

/** Is a direction (dx, dz) inside the cone of someone facing `yaw` (0 = -Z, growing toward -X)? */
export function inCone(yaw: number, dx: number, dz: number, cos = COS_CONE): boolean {
  const l = Math.hypot(dx, dz);
  if (l < 1e-4) return true;
  return (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / l >= cos;
}
