// Extra, not one of the ten of docs/v2/v2.validation.md: everyone near the twelve views stands on the
// ground that is really there (terrain, paving, quay), not on what the plan alone says is there.
// Those aboard a boat stand on its deck instead: over the hull, from bow to stern, at the crew's height.
import { viewHelpers } from './views.mjs';

export async function run(ctx) {
  await ctx.ur(viewHelpers);
  for (const v of await ctx.ur(() => pt.views())) {
    const r = await ctx.ur((v) => {
      const g = __ur.game, bad = []; let people = 0, afloat = 0;
      const aboard = (p) => g.boats.near(p, 9).some((b) => {
        const a = g.boats.crewSpot?.(b.id, 'bow', { x: 0, y: 0, z: 0 }), c = g.boats.crewSpot?.(b.id, 'stern', { x: 0, y: 0, z: 0 });
        if (!a || !c) return false;
        const dx = c.x - a.x, dz = c.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) < 1.1 && Math.abs(p.y - a.y) < 0.4;
      }); pt.stage(v); __ur.step(120);
      for (const m of g.npcs.near(g.player.position, 60)) {
        if (m.indoors) continue;
        const p = m.position; if (aboard(p)) { afloat++; continue; }
        const h = g.physics.raycast({ x: p.x, y: p.y + 1.6, z: p.z }, { x: 0, y: -1, z: 0 }, 6);
        people++; const off = h ? p.y - h.point.y : 9;
        if (Math.abs(off) > 0.25) bad.push({ who: m.role, state: m.state, off: +off.toFixed(2), x: +p.x.toFixed(1), z: +p.z.toFixed(1) });
      }
      return { people, afloat, off: bad.length, worst: bad.sort((a, b) => Math.abs(b.off) - Math.abs(a.off)).slice(0, 4) };
    }, v);
    ctx.check(r.off === 0, `${v.name}: everybody's feet are on the ground`, r);
  }
}
