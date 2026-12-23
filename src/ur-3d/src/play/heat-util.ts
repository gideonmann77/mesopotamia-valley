import { Layer, type Building, type Door, type Game, type Vec3 } from '../core/api';

export const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Could the player see a man standing at `feet` right now (in front of him, nothing in between)? */
export function inPlayersView(game: Game, feet: Vec3): boolean {
  const e = game.player.eye, f = game.player.forward();
  const d = { x: feet.x - e.x, y: feet.y + 1.4 - e.y, z: feet.z - e.z };
  const len = Math.hypot(d.x, d.y, d.z);
  if (len < 1) return true;
  if (len > 180) return false;
  const h = Math.hypot(d.x, d.z) || 1, fh = Math.hypot(f.x, f.z) || 1;
  if ((d.x * f.x + d.z * f.z) / (h * fh) < 0.3) return false;
  return !behindWall(game, e, feet);
}

export function behindWall(game: Game, eye: Vec3, feet: Vec3): boolean {
  const d = { x: feet.x - eye.x, y: feet.y + 1.4 - eye.y, z: feet.z - eye.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const hit = game.physics.raycast(eye, { x: d.x / len, y: d.y / len, z: d.z / len }, len - 0.4, Layer.World);
  return !!hit;
}

/** A spot on open ground a couple of metres out from a door (or beside the building). */
export function outside(game: Game, b: Building, door: Door | null): Vec3 {
  const c = game.city;
  const at = (x: number, z: number): Vec3 => ({ x, y: c.heightAt(x, z), z });
  if (door) {
    for (const out of [2.5, 1.5, 4]) {
      const x = door.x + Math.cos(door.facing) * out, z = door.z - Math.sin(door.facing) * out;
      if (c.walkable(x, z)) return at(x, z);
    }
  }
  const n = c.nearestNode(door?.x ?? b.x, door?.z ?? b.z);
  return n ? { x: n.x, y: c.heightAt(n.x, n.z), z: n.z } : at(b.x, b.z);
}

/** In front of the Dublamah, where judgments are given; failing that, where the game starts. */
export function dublamahGate(game: Game): Vec3 {
  const p = game.city.place('place.dublamah');
  if (p) return outside(game, p.building, p.door);
  const l = game.city.landmark('dublamah');
  if (l) {
    if (game.city.walkable(l.x, l.z)) return { x: l.x, y: game.city.heightAt(l.x, l.z), z: l.z };
    const n = game.city.nearestNode(l.x, l.z);
    if (n) return { x: n.x, y: game.city.heightAt(n.x, n.z), z: n.z };
  }
  const s = game.city.plan.start;
  return { x: s.x, y: s.y, z: s.z };
}

/** Did the player do it? (Absent = yes.) */
export const byPlayer = (e: { by?: unknown }) => e.by === undefined || e.by === 'player';

/** The part of a standing man (waist to face) the player is looking at, or the nearest to it. */
export function onBody(game: Game, feet: Vec3): Vec3 {
  const e = game.player.eye, f = game.player.forward();
  const y = e.y + (f.y / (Math.hypot(f.x, f.z) || 1e-3)) * flat(e, feet);
  return { x: feet.x, y: Math.min(feet.y + 1.65, Math.max(feet.y + 0.95, y)), z: feet.z };
}

/** Just in front of the player's eyes: where prompts about himself hang. */
export function beforeEyes(game: Game): Vec3 {
  const e = game.player.eye, f = game.player.forward();
  return { x: e.x + f.x * 0.9, y: e.y + f.y * 0.9, z: e.z + f.z * 0.9 };
}
