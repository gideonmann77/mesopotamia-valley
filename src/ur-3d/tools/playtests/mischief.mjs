// A jar taken under its owner's eyes, the same with nobody to see, and a jar smashed: all by the keys.
export async function run(ctx) {
  await ctx.ur(() => {
    const g = __ur.game, c = g.city, s = g.system('props');
    pt.hear(['crime', 'crime-witnessed', 'npc-spoke', 'prop-taken', 'prop-broken', 'heat-changed']);
    pt.front = (a) => ({ x: Math.cos(a.rot), z: -Math.sin(a.rot) });
    /** Go to a stall, look at a jar (or whatever is carried in the hand) and wait for the prompt. */
    pt.reachFor = (site) => {
      const a = site.d.anchor, f = pt.front(a), wares = [...site.recs].filter((r) => r.forSale && !r.spec.bag && r.spec.carry === 'hand').sort((p, q) => (q.kind === 'jar') - (p.kind === 'jar'));
      // From the front, then a little to either side, then close up: as a person would shuffle about to get at it.
      for (const [out, side] of [[1.75, 0], [1.5, 0.9], [1.5, -0.9], [1.2, 0]]) for (const r of wares.slice(0, 6)) {
        pt.stand(a.x + f.x * out - f.z * side, a.z + f.z * out + f.x * side); pt.face(r.position); __ur.step(4);
        const q = g.interact.current?.prompt() ?? ''; pt.instead = q || 'nothing';
        if (/^Take/.test(q) && q.includes(r.noun)) return { id: r.id, kind: r.kind, noun: r.noun, prompt: q, value: r.value };
      }
      return null;
    };
    pt.stalls = (what) => {
      const out = [];
      for (const a of c.anchors('stall')) {
        if (what && a.what !== what) continue;
        const f = pt.front(a); if (c.buildingAt(a.x + f.x * 2.2, a.z + f.z * 2.2) >= 0) continue;
        out.push(a);
      }
      return out;
    };
    pt.siteOf = (a) => s.sites.find((q) => q.d.anchor === a);
  });
  await ctx.ur(() => { __ur.time(9.5, 2); __ur.step(120); });
  const seen = await ctx.ur(() => {
    const g = __ur.game; let looked = 0, tried = 0;
    for (const a of pt.stalls('pottery')) {
      const f = pt.front(a); pt.stand(a.x + f.x * 1.9, a.z + f.z * 1.9); __ur.step(70); looked++;
      const site = pt.siteOf(a); if (!site || site.seller === null) continue;
      const n = g.npcs.get(site.seller); if (!n || n.indoors || pt.flat(n.position, a) > 3) continue;
      tried++; const jar = pt.reachFor(site); if (!jar) continue;
      window.site = site; return { looked, anchor: a.id, seller: n.name, jar };
    }
    return { looked, sellers: tried, offeredInstead: pt.instead };
  });
  ctx.expect(seen.jar, 'a pottery stall with its seller, and a jar the prompt offers', seen);
  ctx.check(seen.jar.kind === 'jar', 'what is offered is a jar', seen.jar);
  await ctx.shot('stall');
  const theft = await ctx.ur(() => {
    const g = __ur.game, n = g.npcs.get(site.seller), sees = g.npcs.canSee(n.id, g.player.position); pt.log.length = 0;
    __ur.press('use'); __ur.step(6); const held = g.props.held?.kind ?? null;
    // Off with it, down the street.
    const a = g.player.position, to = g.city.nearestNode(a.x + pt.front(site.d.anchor).x * 14, a.z + pt.front(site.d.anchor).z * 14);
    const far = [...g.city.plan.nodes].filter((q) => pt.flat(q, a) > 18 && pt.flat(q, a) < 34).sort((p, q) => pt.flat(p, to) - pt.flat(q, to))[0];
    const path = g.city.findPath(a, far); window.path = path.points.slice(1); return { held, sees, metres: Math.round(path.length) };
  });
  ctx.check(theft.held === 'jar', 'E takes it into his hands', theft);
  const off = await ctx.followPath(await ctx.ur(() => window.path), { sprint: true, reach: 1.5 });
  await ctx.step(240);
  const after = await ctx.ur(() => ({ level: __ur.game.heat.level, points: __ur.game.heat.points, peak: Math.max(0, ...pt.log.filter((l) => l.k === 'heat-changed').map((l) => l.level)), crimes: pt.log.filter((l) => l.k === 'crime').map((l) => `${l.kind} ${l.value ?? ''}`), witnessed: pt.count('crime-witnessed'), said: pt.log.filter((l) => l.k === 'npc-spoke' && l.npc === site.seller).map((l) => l.text) }));
  ctx.check(after.crimes.some((k) => k.startsWith('theft')), 'walking off with it is theft', { ...after, off });
  ctx.check(after.peak >= 1, 'taken in front of its owner it raises heat', after);
  ctx.check(after.said.length > 0, 'and the owner shouts', after.said);

  // The same again with every eye turned away: sellers and neighbours sent out of the street.
  const alone = await ctx.ur(() => {
    const g = __ur.game; g.heat.clear(); if (g.props.held) g.props.remove(g.props.held.id); __ur.time(1.5, 3); __ur.step(240);
    let looked = 0;
    for (const a of pt.stalls('pottery')) {
      const s = pt.siteOf(a); if (!s || s === site || s.seller === null && looked > 12) continue;
      looked++; const f = pt.front(a); pt.stand(a.x + f.x * 1.9, a.z + f.z * 1.9); __ur.step(70);
      // An owner is needed for it to be a theft at all; by night he is at home.
      if (s.seller === null) for (const r of s.recs) r.owner = site.seller;
      const near = g.npcs.near(g.player.position, 45, (n) => !n.indoors); if (near.length) continue;
      const jar = pt.reachFor(s); if (!jar) continue;
      pt.log.length = 0; __ur.press('use'); __ur.step(6); const held = g.props.held?.kind;
      const p = g.player.position, far = [...g.city.plan.nodes].filter((q) => pt.flat(q, p) > 14 && pt.flat(q, p) < 30 && !g.npcs.near(q, 40, (n) => !n.indoors).length)[0];
      if (!far) continue;
      window.path = g.city.findPath(p, far).points.slice(1); return { looked, jar, held, hour: g.clock.hour };
    }
    return { looked };
  });
  ctx.expect(alone.held, 'a second jar can be taken with nobody about', alone);
  await ctx.followPath(await ctx.ur(() => window.path), { reach: 1.5 }); await ctx.step(400);
  const quiet = await ctx.ur(() => ({ crimes: pt.log.filter((l) => l.k === 'crime').map((l) => l.kind), witnessed: pt.count('crime-witnessed'), level: __ur.game.heat.level, points: __ur.game.heat.points }));
  ctx.check(quiet.crimes.includes('theft'), 'it is still theft', quiet);
  ctx.check(quiet.level === 0 && !quiet.points && !quiet.witnessed, 'but unseen it raises no heat', quiet);

  // Throw what he holds at the nearest wall.
  const smash = await ctx.ur(() => {
    const g = __ur.game, s = g.system('props'), P = g.player, had = g.props.held?.kind ?? null, bits0 = s.stats().bits; let best = null;
    for (let k = 0; k < 24; k++) { const y = (k * Math.PI) / 12, h = g.physics.raycast(P.eye, { x: -Math.sin(y), y: 0, z: -Math.cos(y) }, 14, 1); if (h && h.distance > 1.5 && (!best || h.distance < best.d)) best = { d: h.distance, p: h.point }; }
    if (!had || !best) return { had, best }; pt.face(best.p); pt.log.length = 0;
    __ur.hold('throw', true); __ur.step(30); __ur.hold('throw', false); let most = 0; for (let i = 0; i < 60; i++) { __ur.step(1); most = Math.max(most, s.stats().bits); }
    return { had, wall: +best.d.toFixed(1), held: g.props.held?.kind ?? null, broken: pt.log.filter((l) => l.k === 'prop-broken').map((l) => l.kind), shards: most - bits0 };
  });
  await ctx.shot('shards');
  ctx.check(smash.broken?.length === 1 && smash.shards >= 5, 'a smashed jar leaves shards', smash);
}
