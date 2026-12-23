import type { Building, Vec3 } from '../core/api';

/** How far inside a temple's gate a layman may stand: its gate hall. */
export const HALL = 4.6;

/**
 * For the rules of trespass (`CityApi.zoneAt`): the gate halls of the closed buildings are open to
 * anyone, so that one can look in; for the rest the rules judge by building and by the ziggurat's
 * own shape.
 */
export function gateHalls(buildings: readonly Building[]): (p: Vec3) => 'open' | 'closed' | null {
  const halls = buildings.filter((b) => b.kind !== 'ziggurat').flatMap((b) => b.doors.map((d) => ({ x: d.x, z: d.z, c: Math.cos(d.facing), s: -Math.sin(d.facing), half: d.width / 2 + 1, y: b.baseY })));
  return (p) => {
    for (const h of halls) {
      const dx = p.x - h.x, dz = p.z - h.z; if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
      const inward = -(dx * h.c + dz * h.s), along = Math.abs(dx * h.s - dz * h.c);
      if (inward > -0.5 && inward < HALL && along < h.half && p.y < h.y + 2.5) return 'open';
    }
    return null;
  };
}
