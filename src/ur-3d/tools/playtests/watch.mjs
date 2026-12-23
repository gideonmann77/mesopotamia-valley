// The watch come at heat 2; he can get away from them by running and hiding; if he stands, he is judged.
export async function run(ctx) {
  await ctx.ur(() => {
    const g = __ur.game, c = g.city; pt.hear(['player-arrested', 'heat-changed', 'chase-phase', 'player-seized', 'silver-changed', 'npc-spoke']);
    /** A clean slate in a street of the old quarter with a neighbour looking on, then a theft of 720 grains before his eyes. */
    pt.scene = () => {
      g.heat.clear(); g.player.health = 100; __ur.time(10, 2);
      if (g.wallet.grains < 5000) g.wallet.add(5000 - g.wallet.grains, 'playtest');
      const h = c.landmark('five_ways'), n = [...c.plan.nodes].filter((q) => c.districtAt(q.x, q.z) === 'old_quarter' && c.walkable(q.x, q.z)).sort((a, b) => pt.flat(a, h) - pt.flat(b, h))[3];
      pt.stand(n.x, n.z); __ur.step(60); pt.log.length = 0;
      const w = g.npcs.near(g.player.position, 30, (q) => !q.indoors && g.npcs.canSee(q.id, g.player.position))[0];
      const who = w ?? g.npcs.spawn({ role: 'townsperson', position: { x: n.x + 2, y: n.y, z: n.z }, yaw: Math.PI / 2, scripted: true });
      g.events.emit('crime-witnessed', { kind: 'theft', value: 720, what: 'a mina of tin', at: { ...g.player.position }, witness: who.id }); __ur.step(2);
      return { level: g.heat.level, points: g.heat.points, witness: w ? 'a passer-by' : 'spawned', grains: g.wallet.grains };
    };
    pt.men = () => g.npcs.pursuers().map((n) => ({ role: n.role, d: +pt.flat(n.position, g.player.position).toFixed(1), y: +(n.position.y - g.player.position.y).toFixed(1), state: n.state }));
  });
  const s0 = await ctx.ur(() => pt.scene());
  ctx.expect(s0.level === 2, 'a witnessed theft of four shekels is heat 2', s0);
  const came = await ctx.ur(() => { let first = null, most = 0, near = 99; for (let t = 0; t < 40 * 60; t += 15) { __ur.step(15); const m = pt.men().filter((q) => q.role === 'watch'); if (m.length && first === null) first = t / 60; most = Math.max(most, m.length); near = Math.min(near, ...m.map((q) => q.d)); if (most >= 2) break; if (pt.count('player-arrested')) break; } return { first, most, near, now: pt.men() }; });
  ctx.check(came.first !== null && came.most >= 2 && came.now.some((m) => m.state === "chasing"), 'two or more watchmen come and chase', came);
  await ctx.ur(() => { const m = __ur.game.npcs.pursuers()[0]; if (m) pt.face({ x: m.position.x, y: m.position.y + 1.4, z: m.position.z }); });
  await ctx.shot('they-come');

  // Away, as a person would. A watchman runs 6.4 m/s for ever and he has breath for ten seconds of
  // 7.4, so the streets alone do not save him: he makes for the canal, which they will not swim, and
  // on the far side keeps running while any of them sees him, crouches when he has shaken them off,
  // and runs again if they come on him.
  await ctx.ur(() => { pt.swim = () => {
    const g = __ur.game, c = g.city, p = g.player.position, men = g.npcs.pursuers(), w = c.plan.water.find((q) => q.id === 'canal'), o = w.outline; let best = null;
    for (let i = 0; i < o.length; i++) {
      const a = o[i], b = o[(i + 1) % o.length], l = pt.flat(a, b); if (l < 8) continue;
      for (const s of [1, -1]) {
        const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, d = { x: (s * -(b.z - a.z)) / l, z: (s * (b.x - a.x)) / l };
        if (pt.flat(m, p) > 260 || c.bridges.some((q) => pt.flat(q.a, m) < 25 || pt.flat(q.b, m) < 25)) continue;
        let k0 = 0; while (k0 > -6 && !c.walkable(m.x + d.x * k0, m.z + d.z * k0)) k0 -= 0.5; let k1 = 4; while (k1 < 20 && !c.walkable(m.x + d.x * k1, m.z + d.z * k1)) k1 += 0.5; if (k0 <= -6 || k1 >= 20) continue;
        const from = { x: m.x + d.x * (k0 - 1), z: m.z + d.z * (k0 - 1) }, to = { x: m.x + d.x * (k1 + 1.5), z: m.z + d.z * (k1 + 1.5) }, path = c.findPath(p, from); if (!path) continue;
        let near = 99; for (const q of path.points.slice(1, 8)) for (const n of men) near = Math.min(near, pt.flat(q, n.position));
        const score = path.length + (near < 10 ? 150 : 0); if (!best || score < best.score) best = { score, length: Math.round(path.length), points: [...path.points.slice(1), from], to };
      }
    }
    return best;
  }; });
  const begin = (await ctx.state()).tick, legs = [], trail = [];
  let away = null;
  // Six tries at the water, turning off whenever a man stands in the way.
  for (let k = 0, over = null; k < 6 && !over?.ok; k++) {
    const swim = await ctx.ur(() => pt.swim());
    if (!swim) { legs.push('no canal within reach'); break; }
    const run = await ctx.followPath(swim.points, { sprint: true, shy: true, reach: 1.5, timeout: 90 });
    over = run.ok ? await ctx.walkTo(swim.to.x, swim.to.z, { reach: 1.5, timeout: 25 }) : null;
    legs.push(`${swim.length} m to the canal${run.ok ? '' : ' (' + run.why + ')'}${over ? (over.ok ? ', over it' : ', not over it: ' + over.why) : ''}`);
    if (/player/.test(run.why ?? '')) break;
    if (!run.ok) { const side = await ctx.ur(() => { const g = __ur.game, p = g.player.position, men = g.npcs.pursuers(); return g.city.plan.nodes.filter((n) => pt.flat(n, p) > 15 && pt.flat(n, p) < 60).map((n) => { const w = g.city.findPath(p, n); return w && { w, s: Math.min(...men.map((m) => Math.min(...w.points.slice(1, 4).map((q) => pt.flat(q, m.position))))) }; }).filter(Boolean).sort((a, b) => b.s - a.s)[0]?.w.points.slice(1) ?? null; }); if (side) { const r = await ctx.followPath(side, { sprint: true, shy: true, reach: 1.5, timeout: 20 }); legs.push('turned off' + (r.ok ? '' : ` (${r.why})`)); } }
  }
  for (let leg = 0; leg < 30 && !away; leg++) {
    const route = await ctx.ur(() => {
      const g = __ur.game, c = g.city, p = g.player.position, men = g.npcs.pursuers(); let best = null; __ur.hold('crouch', false);
      for (const n of c.plan.nodes) {
        const d = pt.flat(n, p); if (d < 60 || d > 120 || !c.walkable(n.x, n.z)) continue;
        const w = c.findPath(p, n); if (!w || w.length > 190) continue;
        // How near does this way take him to any of them, and how many corners does it put behind him?
        let near = 99; for (const q of w.points.slice(1, 8)) for (const m of men) near = Math.min(near, pt.flat(q, m.position));
        const score = Math.min(near, 30) + w.points.length * 1.5 + (men.length ? Math.min(...men.map((m) => pt.flat(m.position, n))) / 6 : 0);
        if (!best || score > best.score) best = { score, points: w.points.slice(1), length: Math.round(w.length) };
      }
      return best;
    });
    if (!route) break;
    const w = await ctx.followPath(route.points, { sprint: true, shy: true, reach: 1.5, timeout: 45 });
    legs.push(`${route.length} m${w.ok ? '' : ' (' + w.why + ')'}`);
    if (/player/.test(w.why ?? '')) { away = 'seized on the run'; break; }
    // Down and quiet, for as long as nobody has eyes on him or is about to.
    away = await ctx.ur(() => {
      const g = __ur.game; __ur.hold('crouch', true);
      for (let t = 0; t < 200 * 60; t += 15) {
        __ur.step(15); if (pt.count('player-arrested')) return 'arrested'; if (g.heat.level === 0) return 'clear';
        if (g.heat.seen && g.npcs.pursuers().some((m) => pt.flat(m.position, g.player.position) < 28)) return null;
      }
      return 'still sought';
    });
    trail.push((await ctx.ur(() => `${__ur.game.heat.level}${__ur.game.heat.seen ? ' seen' : ''}`)));
  }
  const got = await ctx.ur((from) => ({ level: __ur.game.heat.level, seconds: Math.round((__ur.game.tick - from) / 60), phases: [...new Set(pt.log.filter((l) => l.k === 'chase-phase').map((l) => l.phase))] }), begin);
  ctx.check(away === 'clear', 'he outruns them, hides, and heat falls to 0', { away, ...got, legs, trail });
  await ctx.release();

  // If they had him, let the judging be over before the second crime (the fade runs on real time).
  for (let i = 0; i < 60 && away !== 'clear' && !(await ctx.ur(() => __ur.game.player.mode === 'foot' && pt.count('player-arrested') > 0)); i++) { await ctx.seconds(1); await ctx.page.waitForTimeout(100); }
  await ctx.page.waitForTimeout(1500); await ctx.seconds(1);

  const s1 = await ctx.ur(() => pt.scene());
  ctx.expect(s1.level === 2, 'heat 2 again', s1);
  let caught = false, sec = 0; for (; sec < 120 && !caught; sec += 1) { await ctx.seconds(1); await ctx.page.waitForTimeout(30); caught = await ctx.ur(() => pt.count('player-arrested') > 0); }
  ctx.expect(caught, 'standing still he is seized and judged', { seconds: sec, men: await ctx.ur(() => pt.men()), mode: (await ctx.state()).player.mode });
  await ctx.page.waitForTimeout(1500); await ctx.step(30);
  const j = await ctx.ur((had) => { const a = pt.log.find((l) => l.k === 'player-arrested'); return { fines: a.fines, crimes: a.crimes.map((c) => c.kind), lines: a.judgment?.lines?.map((l) => l.text), took: had - __ur.game.wallet.grains, level: __ur.game.heat.level, mode: __ur.game.player.mode, dublamah: Math.round(pt.flat(__ur.game.player.position, __ur.game.city.landmark('dublamah'))) }; }, s1.grains);
  await ctx.shot('judged');
  ctx.check(j.took > 0, 'silver is taken', j);
  ctx.check(j.level === 0, 'heat is cleared', j.level);
  ctx.check(j.mode === 'foot' && j.dublamah < 60, 'and he is put out at the Dublamah on his feet', { mode: j.mode, metres: j.dublamah });
}
