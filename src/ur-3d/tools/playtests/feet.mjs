// Extra, not one of the ten of docs/v2/v2.validation.md: everyone near the twelve views stands on the
// ground that is really there (terrain, paving, quay), not on what the plan alone says is there.
import { viewHelpers } from './views.mjs';

export async function run(ctx) {
  await ctx.ur(viewHelpers);
  for (const v of await ctx.ur(() => pt.views())) {
    const r = await ctx.ur((v) => {
      const g = __ur.game, bad = []; let people = 0; pt.stage(v); __ur.step(120);
      for (const m of g.npcs.near(g.player.position, 60)) {
        if (m.indoors) continue;
        const p = m.position, h = g.physics.raycast({ x: p.x, y: p.y + 1.6, z: p.z }, { x: 0, y: -1, z: 0 }, 6);
        people++; const off = h ? p.y - h.point.y : 9;
        if (Math.abs(off) > 0.25) bad.push({ who: m.role, state: m.state, off: +off.toFixed(2), x: +p.x.toFixed(1), z: +p.z.toFixed(1) });
      }
      return { people, off: bad.length, worst: bad.sort((a, b) => Math.abs(b.off) - Math.abs(a.off)).slice(0, 4) };
    }, v);
    ctx.check(r.off === 0, `${v.name}: everybody's feet are on the ground`, r);
  }
}
