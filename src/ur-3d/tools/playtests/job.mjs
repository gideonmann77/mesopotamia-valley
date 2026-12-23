// The opening to its end; one job of every kind of play.md §7 started; at least three finished.
// Jobs are played by the jobs module's own scripted player (window.__urJobs.autopilot), which goes
// from place to place by teleport: it shows that every step can be reached and left, not that a
// person can run it in time. The first errand of the opening's street is walked, by the keys.
export async function run(ctx) {
  const jobs = await ctx.ur(() => { const s = __ur.game.system('jobs'); pt.hear(['job-started', 'job-step', 'job-completed', 'job-failed']); return s && window.__urJobs ? __ur.game.jobs.all.map((j) => ({ id: j.id, title: j.title, kind: s.def(j.id)?.kind })) : null; });
  ctx.expect(jobs && jobs.length, 'the jobs module is there', jobs);
  await ctx.ur(() => { __ur.time(8, 2); __ur.step(30); });
  /** Play one through; the choice at a fork is the first exit. */
  const play = async (id, seconds = 1500) => {
    const ok = await ctx.ur((id) => { __ur.game.jobs.abandon(); __ur.game.heat.clear(); __ur.game.player.health = 100; __ur.step(30); pt.log.length = 0; return window.__urJobs.start(id); }, id);
    if (!ok) return { id, ok: false, why: 'would not start' };
    let r; const steps = [];
    for (let t = 0; t < seconds; t += 5) {
      r = await ctx.ur(() => { for (let i = 0; i < 300; i++) { __urJobs.autopilot(); __ur.step(1); if (pt.count('job-completed') || pt.count('job-failed')) break; } return { step: __urJobs.step(), done: pt.count('job-completed'), failed: pt.log.find((l) => l.k === 'job-failed')?.reason, steps: pt.log.filter((l) => l.k === 'job-step').map((l) => l.step), active: __ur.game.jobs.active?.id ?? null, objective: __ur.game.jobs.active?.objective }; });
      if (r.done || r.failed || !r.active) break;
      await ctx.page.waitForTimeout(20);
    }
    return { id, ok: !!r.done, why: r.failed ?? (r.done ? undefined : `stuck at "${r.step}" (${r.objective})`), steps: r.steps.join(' > ') };
  };
  const first = await play('opening');
  ctx.check(first.ok, 'the opening can be played to its end', first);
  ctx.note(`opening: ${first.steps}`);

  const KINDS = ['chase', 'tail', 'carry', 'retrieve', 'escort', 'run', 'race', 'brawl'], done = [], failed = [];
  for (const kind of KINDS) {
    const j = jobs.find((q) => q.kind === kind);
    if (!ctx.check(!!j, `there is a job of the kind "${kind}"`)) continue;
    const s = await ctx.ur((id) => { __ur.game.jobs.abandon(); __ur.game.heat.clear(); __ur.time(id.includes('tavern') ? 18 : 9, 3); __ur.step(60); pt.log.length = 0; const ok = window.__urJobs.start(id); __ur.step(90); const a = __ur.game.jobs.active; return { ok, active: a?.id ?? null, objective: a?.objective ?? null, step: __urJobs.step(), failed: pt.log.find((l) => l.k === 'job-failed')?.reason }; }, j.id);
    ctx.check(s.ok && s.active === j.id && !!s.objective, `${kind}: "${j.title}" starts and says what to do`, s);
    const r = await play(j.id); (r.ok ? done : failed).push(r);
  }
  for (const r of done) ctx.note(`${r.id}: ${r.steps}`);
  ctx.check(done.length >= 3, 'at least three are completed', { done: done.map((r) => r.id), failed });
  if (failed.length) ctx.note(`not completed by the scripted player: ${JSON.stringify(failed)}`);

  // Offered in the street: walk up to a giver, hear him, hold E.
  const giver = await ctx.ur(() => {
    const g = __ur.game, c = g.city; __ur.time(9, 6); g.heat.clear(); if (g.jobs.active) g.jobs.abandon(); pt.stand(c.landmark('five_ways').x, c.landmark('five_ways').z); __ur.step(600);
    const free = g.jobs.all.filter((j) => j.state === 'available'), out = [];
    for (const j of free) { const n = g.npcs.byPerson(j.giver); if (n && !n.indoors) out.push({ id: j.id, npc: n.id, x: n.position.x, y: n.position.y, z: n.position.z }); }
    out.sort((a, b) => pt.flat(a, g.player.position) - pt.flat(b, g.player.position)); if (!out[0]) return { free: free.map((j) => j.id) };
    const p = c.findPath(g.player.position, out[0]); return { ...out[0], free: free.length, points: p.points.slice(1), length: Math.round(p.length) };
  });
  ctx.check(giver.points, 'somebody in the street has work to give', giver);
  if (giver.points) {
    await ctx.ur(() => pt.hear(['npc-spoke']));
    const w = await ctx.followPath(giver.points, { reach: 2 });
    const t = await ctx.ur((q) => {
      const g = __ur.game, n = g.npcs.get(q.npc); __ur.step(240); if (pt.flat(n.position, g.player.position) > 2.3) { const l = pt.flat(n.position, g.player.position), p = g.player.position; pt.stand(n.position.x + ((p.x - n.position.x) / l) * 1.8, n.position.z + ((p.z - n.position.z) / l) * 1.8); }
      pt.face({ x: n.position.x, y: n.position.y + 1.3, z: n.position.z }); __ur.step(6); const prompt = g.interact.current?.prompt() ?? null, called = pt.log.filter((l) => l.k === 'npc-spoke' && l.npc === q.npc).map((l) => l.text);
      __ur.hold('use', true); __ur.step(60); __ur.hold('use', false); __ur.step(10); return { prompt, called: called.slice(0, 3), active: g.jobs.active?.id ?? null };
    }, giver);
    await ctx.shot('offer');
    ctx.check(t.active === giver.id, 'he calls out; E held takes the job', { ...t, giver: giver.id, walk: w.ok ? `${giver.length} m` : w });
  }
}
