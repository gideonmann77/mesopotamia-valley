// The game is ready within 60 s in software rendering, with no console errors; the player stands on
// the roof of his house and the ziggurat is in view.
export async function run(ctx) {
  ctx.expect(ctx.loadMs < 60000, 'ready within 60 s', `${(ctx.loadMs / 1000).toFixed(1)} s`);
  await ctx.step(60);
  const r = await ctx.ur(() => {
    const g = __ur.game, p = g.player.position, c = g.city, home = c.plan.home, b = c.plan.buildings[home], z = c.landmark('ziggurat');
    const cam = g.camera; cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const top = cam.position.clone().set(z.x, 30, z.z), s = top.clone().project(cam);
    // Is anything between his eyes and the ziggurat's upper stage? By the plan (roofs and parapets) and by the solids.
    const e = g.player.eye, L = Math.hypot(z.x - e.x, z.z - e.z); let hidden = null;
    for (let d = 1.5; d < L - 45 && !hidden; d += 1) {
      const x = e.x + ((z.x - e.x) * d) / L, q = e.z + ((z.z - e.z) * d) / L, y = e.y + ((30 - e.y) * d) / L;
      if (c.topAt(x, q) + 0.8 > y) hidden = { d, building: c.buildingAt(x, q), top: c.topAt(x, q), line: y };
    }
    const hit = g.physics.raycast(e, { x: (z.x - e.x) / L, y: (30 - e.y) / L, z: (z.z - e.z) / L }, 60, 1);
    return { on: c.buildingAt(p.x, p.z), home, over: p.y - b.baseY - b.height, grounded: g.player.grounded, mode: g.player.mode, x: s.x, y: s.y, z: s.z, hidden, wall: hit ? { d: hit.distance, ...hit.tag } : null, buried: pt.buried() };
  });
  await ctx.shot('start');
  ctx.check(r.on === r.home && r.grounded && Math.abs(r.over) < 0.6, 'he stands on the roof of his own house', { on: r.on, home: r.home, over: r.over, grounded: r.grounded });
  ctx.check(!r.buried && r.mode === 'foot', 'on his feet, in the clear', { mode: r.mode, buried: r.buried });
  ctx.check(Math.abs(r.x) < 0.9 && Math.abs(r.y) < 0.9 && r.z < 1, 'the ziggurat is within the first view', { x: +r.x.toFixed(2), y: +r.y.toFixed(2) });
  ctx.check(!r.hidden && !r.wall, 'nothing stands in front of it', { hidden: r.hidden, wall: r.wall });
}
