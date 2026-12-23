// Solid ground in every district, the great way walked from gate to Dublamah, every named place there.
export async function run(ctx) {
  await ctx.ur(() => __ur.time(9.5, 2));
  const spots = await ctx.ur(() => {
    const g = __ur.game, c = g.city; let s = 1740; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const ids = [...new Set(c.plan.districts.map((d) => d.id))], out = [], none = [];
    for (let i = 0; out.length < 44 && i < 400; i++) {
      const id = ids[i % ids.length]; let p = c.randomStreetPoint(rnd, id);
      // The river and the marsh have no ways: any dry point of theirs will do.
      if (c.districtAt(p.x, p.z) !== id) { const o = c.plan.districts.filter((d) => d.id === id).flatMap((d) => d.outline), xs = o.map((q) => q.x), zs = o.map((q) => q.z), x0 = Math.max(-1490, Math.min(...xs)), x1 = Math.min(1490, Math.max(...xs)), z0 = Math.max(-1490, Math.min(...zs)), z1 = Math.min(1490, Math.max(...zs)); for (let k = 0; k < 400; k++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (c.districtAt(x, z) === id && c.walkable(x, z)) { p = { x, y: c.heightAt(x, z), z }; none.push(id); break; } } }
      if (c.districtAt(p.x, p.z) === id) out.push({ id, ...p });
    }
    return { out, noWays: [...new Set(none)], missing: ids.filter((id) => !out.some((p) => p.id === id)) };
  });
  const bad = [];
  for (const s of spots.out) {
    const r = await ctx.ur((s) => {
      const g = __ur.game, c = g.city, P = g.player; pt.letGo(); __ur.tp(s.x, s.y + 0.15, s.z); __ur.step(60);
      const p = P.position, w = [];
      if (!P.grounded) w.push('not grounded'); if (P.mode !== 'foot') w.push(P.mode); if (pt.buried()) w.push('inside something solid');
      if (p.y < c.heightAt(p.x, p.z) - 0.35) w.push(`${(c.heightAt(p.x, p.z) - p.y).toFixed(1)} m under the ground`); if (p.y > s.y + 1.2) w.push(`${(p.y - s.y).toFixed(1)} m over it`);
      if (pt.flat(p, s) > 2.5) w.push('thrown aside');
      return w.length ? { district: s.id, x: +s.x.toFixed(1), y: +s.y.toFixed(1), z: +s.z.toFixed(1), what: w.join(', '), ground: g.physics.raycast({ x: p.x, y: p.y + 1, z: p.z }, { x: 0, y: -1, z: 0 }, 4, 1)?.tag } : null;
    }, s);
    if (r) bad.push(r);
  }
  ctx.check(!spots.missing.length, 'every district has ground to stand on', spots.missing);
  ctx.check(!bad.length, `solid ground at ${spots.out.length} points`, bad);

  if (spots.noWays.length) ctx.note(`no ways in: ${spots.noWays.join(', ')} (dry points taken instead)`);

  const places = await ctx.ur(() => {
    const g = __ur.game, all = g.content.places.filter((p) => p.kind !== 'spot'), lost = [], shut = [];
    for (const p of all) { const q = g.city.place(p.id); if (!q || !g.city.plan.buildings[q.building.id]) lost.push(p.id); else if (q.building.place !== p.id && !g.city.plan.anchors.some((a) => a.place === p.id)) shut.push(p.id); }
    return { n: all.length, lost, shut };
  });
  ctx.check(places.n > 40 && !places.lost.length, `all ${places.n} places of version 1 resolve to a building`, places.lost);
  if (places.shut.length) ctx.note(`resolve only by nearness: ${places.shut.join(', ')}`);

  // The great way, on foot, by the keys.
  const path = await ctx.ur(() => {
    const g = __ur.game, c = g.city, gate = c.plan.wall.gates.find((q) => q.id === 'great_gate'), to = c.place('place.dublamah').anchor;
    const a = { x: gate.x + 12, z: gate.z }; const p = c.findPath(a, to); if (!p) return null;
    pt.stand(a.x, a.z, 90); return { points: p.points.slice(1), length: Math.round(p.length), ways: [...new Set(p.points.map((q) => c.districtAt(q.x, q.z)))] };
  });
  ctx.expect(path, 'there is a way from the great gate to the Dublamah');
  const w = await ctx.followPath(path.points, { reach: 2.2 });
  await ctx.shot('dublamah');
  ctx.note(`walked ${path.length} m in ${w.seconds} s of play, freed himself ${w.freed} times`);
  ctx.check(w.ok, 'the great way can be walked from the great gate to the Dublamah', { length: path.length, ...w, heat: (await ctx.state()).heat });
  ctx.check(w.freed <= 5, 'without being hung up more than a few times', w.freed);
}
