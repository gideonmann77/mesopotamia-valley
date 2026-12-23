/** Sheep and goats keeping together: separation, cohesion, a goal, and people who walk at them. */

export interface FlockMember { x: number; z: number; vx: number; vz: number; /** 0 calm .. 1 bolting; set by a fright, fades. */ fear: number }
export interface Pressure { x: number; z: number; radius: number; strength: number }
export interface FlockEnv {
  /** Where the flock is being led or grazes toward; null = where it is. */
  goal: { x: number; z: number } | null;
  pressure: readonly Pressure[];
  walkable: (x: number, z: number) => boolean;
  /** Walking speed toward the goal when driven, m/s. */
  pace?: number;
}

const APART = 1.15, WALK = 0.9, TROT = 2.6, BOLT = 5.6;

export function flockStep(m: readonly FlockMember[], env: FlockEnv, dt: number) {
  const n = m.length, walk = env.pace ?? WALK;
  if (!n) return;
  let cx = 0, cz = 0;
  for (const a of m) { cx += a.x; cz += a.z; }
  cx /= n; cz /= n;
  const spread = 1.1 + Math.sqrt(n) * 0.95; // comfortable radius of the whole flock
  for (let i = 0; i < n; i++) {
    const a = m[i]!;
    let ax = 0, az = 0;
    // Apart.
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const b = m[j]!, dx = a.x - b.x, dz = a.z - b.z, d2 = dx * dx + dz * dz;
      if (d2 < APART * APART) {
        const d = Math.sqrt(d2) || 0.01, k = ((APART - d) / APART) * 9;
        ax += (dx / d) * k + (d2 < 1e-3 ? 0.1 * (i - j) : 0); az += (dz / d) * k;
      }
    }
    // Together, harder when frightened.
    const tx = cx - a.x, tz = cz - a.z, td = Math.hypot(tx, tz) || 1;
    if (td > spread) { const k = Math.min(3.5, (td - spread) * 1.1); ax += (tx / td) * k; az += (tz / td) * k; }
    // Toward the goal: the ones behind press more than the ones in front.
    let top = WALK * 0.35;
    if (env.goal) {
      const gx = env.goal.x - a.x, gz = env.goal.z - a.z, g = Math.hypot(gx, gz) || 1;
      if (g > spread * 0.8) { const k = env.pace ? 2.6 : 1.3; ax += (gx / g) * k; az += (gz / g) * k; top = walk; }
    }
    if (td > spread * 1.5) top = Math.max(top, TROT * 0.8);
    // Away from whoever walks at them.
    for (const p of env.pressure) {
      const dx = a.x - p.x, dz = a.z - p.z, d = Math.hypot(dx, dz) || 0.01;
      if (d < p.radius) {
        const k = (1 - d / p.radius) * 7 * p.strength;
        ax += (dx / d) * k; az += (dz / d) * k;
        top = Math.max(top, TROT + (BOLT - TROT) * Math.min(1, (1 - d / p.radius) * p.strength * 0.8));
      }
    }
    if (a.fear > 0.05) { top = Math.max(top, BOLT * a.fear); a.fear = Math.max(0, a.fear - dt * 0.28); }
    a.vx += ax * dt * 2; a.vz += az * dt * 2;
    const drag = Math.exp(-(a.fear > 0.1 ? 0.4 : 1.6) * dt);
    a.vx *= drag; a.vz *= drag;
    const v = Math.hypot(a.vx, a.vz);
    if (v > top) { const k = Math.max(top / v, 1 - 5 * dt); a.vx *= k; a.vz *= k; }
    slide(a, env.walkable, dt);
  }
}

/** Move by the velocity, sliding along whatever cannot be walked on. */
export function slide(a: { x: number; z: number; vx: number; vz: number }, walkable: (x: number, z: number) => boolean, dt: number): boolean {
  const nx = a.x + a.vx * dt, nz = a.z + a.vz * dt;
  if (walkable(nx, nz)) { a.x = nx; a.z = nz; return true; }
  if (walkable(nx, a.z)) { a.x = nx; a.vz *= -0.3; return true; }
  if (walkable(a.x, nz)) { a.z = nz; a.vx *= -0.3; return true; }
  if (!walkable(a.x, a.z)) { a.x = nx; a.z = nz; return true; } // already somewhere bad: let him walk out
  a.vx *= -0.4; a.vz *= -0.4;
  return false;
}
