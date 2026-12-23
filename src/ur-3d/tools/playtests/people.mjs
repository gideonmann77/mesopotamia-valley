// Streets full by mid-morning, empty at midnight; a person walked into steps aside.
export async function run(ctx) {
  await ctx.ur(() => {
    const c = __ur.game.city, by = new Map(c.plan.nodes.map((n) => [n.id, n])), way = c.plan.edges.filter((e) => e.name === 'The Great Way').map((e) => [by.get(e.a), by.get(e.b)]);
    pt.onGreatWay = (p) => way.some(([a, b]) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z) < 7; });
    pt.about = () => { const n = __ur.game.npcs.all.filter((q) => !q.indoors), old = n.filter((q) => c.districtAt(q.position.x, q.position.z) === 'old_quarter'), g = n.filter((q) => !old.includes(q) && pt.onGreatWay(q.position)); return { all: __ur.game.npcs.all.length, out: n.length, old: old.length, way: g.length, asleep: n.filter((q) => q.state === 'sleeping').length }; };
  });
  // The morning lived through at the game's own pace, not jumped into: from eight to half past nine.
  await ctx.ur(() => { __ur.time(8, 2); const h = __ur.game.city.landmark('five_ways'); pt.stand(h.x, h.z); });
  await ctx.seconds(112.5);
  const day = await ctx.ur(() => ({ hour: +__ur.game.clock.hour.toFixed(2), ...pt.about() }));
  ctx.check(day.old + day.way >= 60, 'at mid-morning at least 60 people in the old quarter and on the great way', day);
  await ctx.shot('five-ways');

  // Walk at people met in the street, straight and steady, and see who gives way.
  const met = await ctx.ur(() => {
    const g = __ur.game, c = g.city, P = g.player, out = [], used = new Set();
    pt.hear(['npc-shoved', 'crime']);
    for (let k = 0; k < 40 && out.length < 8; k++) {
      const n = g.npcs.all.find((q) => !q.indoors && !used.has(q.id) && ['idle', 'walking', 'talking'].includes(q.state) && !['vendor', 'watch', 'soldier'].includes(q.role) && ['old_quarter', 'east_quarter'].includes(c.districtAt(q.position.x, q.position.z)));
      if (!n) break; used.add(n.id);
      __ur.tp(n.position.x + 12, c.heightAt(n.position.x + 12, n.position.z) + 6, n.position.z); __ur.step(2); // let him be simulated in full first
      let a = null; for (let i = 0; i < 16 && !a; i++) { const x = n.position.x + Math.cos(i * 0.393) * 4.5, z = n.position.z + Math.sin(i * 0.393) * 4.5; if (Array.from({ length: 16 }, (_, j) => j / 10).every((t) => c.walkable(x + (n.position.x - x) * t, z + (n.position.z - z) * t))) a = { x, z }; }
      if (!a) continue;
      const to = { x: n.position.x, z: n.position.z }, l = pt.flat(a, to), d = { x: (to.x - a.x) / l, z: (to.z - a.z) / l };
      pt.stand(a.x, a.z, (pt.yawTo(a, to) * 180) / Math.PI);
      const from = { ...n.position }; pt.log.length = 0; __ur.hold('forward', true); let near = 99;
      const off = () => Math.abs(-(n.position.x - P.position.x) * d.z + (n.position.z - P.position.z) * d.x), off0 = off();
      let t = 0; for (; t < 130; t++) { if (t % 6 === 0) { const s = { x: a.x + d.x * 40, z: a.z + d.z * 40 }; P.yaw = pt.yawTo(P.position, s); } __ur.step(1); near = Math.min(near, pt.flat(P.position, n.position)); if ((P.position.x - n.position.x) * d.x + (P.position.z - n.position.z) * d.z > 0.4) break; }
      pt.letGo();
      out.push({ who: n.role, state: n.state, moved: +pt.flat(from, n.position).toFixed(2), aside: +(off() - off0).toFixed(2), nearest: +near.toFixed(2), past: t < 130, shoved: pt.count('npc-shoved') });
    }
    return out;
  });
  const near = met.filter((m) => m.nearest < 2.5), gave = near.filter((m) => m.past && !m.shoved && (m.moved > 0.25 || m.aside > 0.25)).length;
  ctx.check(near.length >= 3 && gave >= near.length * 0.6, 'people walked into step aside and let him by', `${gave} of ${near.length}: ${JSON.stringify(met)}`);

  // And the evening: from nine to midnight, 225 s of play.
  await ctx.ur(() => __ur.time(21, 2)); await ctx.seconds(225);
  const night = await ctx.ur(() => { const q = pt.about(); const who = {}; for (const n of __ur.game.npcs.all) if (!n.indoors && (pt.onGreatWay(n.position) || __ur.game.city.districtAt(n.position.x, n.position.z) === 'old_quarter')) who[`${n.role} ${n.state}`] = (who[`${n.role} ${n.state}`] ?? 0) + 1; return { hour: +__ur.game.clock.hour.toFixed(2), ...q, who }; });
  ctx.check(night.old + night.way < 10, 'at midnight fewer than 10', night);
}
