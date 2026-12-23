// A donkey at a real hitching post: up, gallop, down. A boat in the harbour: aboard, across, ashore.
export async function run(ctx) {
  await ctx.ur(() => { __ur.time(9, 2); pt.hear(['crime', 'animal-mounted', 'animal-dismounted', 'boat-boarded', 'boat-left']); });
  const d = await ctx.ur(() => {
    const g = __ur.game, c = g.city, tied = g.animals.all.filter((a) => a.kind === 'donkey' && a.tethered), all = [];
    for (const a of tied) { let best = null; for (let k = 0; k < 16; k++) { const y = (k * Math.PI) / 8; let r = 0; while (r < 90 && [0, 1.3, -1.3].every((s) => c.walkable(a.position.x - Math.sin(y) * r + Math.cos(y) * s, a.position.z - Math.cos(y) * r - Math.sin(y) * s))) r++; if (!best || r > best.r) best = { r, y, id: a.id }; } all.push(best); }
    all.sort((a, b) => b.r - a.r);
    for (const q of all.slice(0, 8)) {
      const a = g.animals.all.find((z) => z.id === q.id);
      for (const s of [1, -1]) {
        const x = a.position.x + Math.cos(a.yaw) * 1.3 * s, z = a.position.z - Math.sin(a.yaw) * 1.3 * s; if (!c.walkable(x, z)) continue;
        pt.stand(x, z); pt.face({ x: a.position.x, y: a.position.y + 0.9, z: a.position.z }); __ur.step(4);
        const prompt = g.interact.current?.prompt() ?? ''; if (/donkey/i.test(prompt)) return { ...q, tied: tied.length, prompt };
      }
    }
    return { tied: tied.length, best: all[0] };
  });
  ctx.expect(d.prompt, 'a tied donkey offers itself', d);
  const up = await ctx.ur(() => { __ur.press('use'); __ur.step(4); return { mode: __ur.game.player.mode, mount: __ur.game.player.mount }; });
  ctx.expect(up.mode === 'riding', 'E mounts', { ...up, prompt: d.prompt });
  const ride = await ctx.ur((d) => {
    const g = __ur.game, P = g.player, b = g.animals.all.find((a) => a.id === P.mount), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    // Turn him to the open way with the reins, then let him go.
    const from = { ...b.position }; __ur.hold('forward', true); let t = 0; const steer = () => { const e = wrap(d.y - b.yaw); __ur.hold('left', e > 0.08); __ur.hold('right', e < -0.08); };
    for (; t < 240 && Math.abs(wrap(d.y - b.yaw)) > 0.15; t++) { steer(); __ur.step(1); }
    let walk = pt.speed(), peak = 0; __ur.hold('sprint', true); for (let i = 0; i < 300; i++) { steer(); __ur.step(1); peak = Math.max(peak, pt.speed()); if (pt.flat(from, b.position) > d.r - 6) break; }
    pt.letGo(); __ur.step(150); const stopped = pt.speed(); return { walk: +walk.toFixed(1), peak: +peak.toFixed(1), went: +pt.flat(from, b.position).toFixed(1), stopped: +stopped.toFixed(2), open: d.r, turned: t < 240 };
  }, d);
  ctx.check(ride.peak > 7.8 && ride.peak < 9.2, 'gallops at about 8.5 m/s', ride);
  await ctx.shot('riding');
  const down = await ctx.ur(() => { __ur.press('use'); __ur.step(20); return { mode: __ur.game.player.mode, grounded: __ur.game.player.grounded, buried: pt.buried(), crimes: pt.log.filter((l) => l.k === 'crime').map((l) => l.kind) }; });
  ctx.check(down.mode === 'foot' && down.grounded && !down.buried, 'E gets down, onto the ground', down);
  ctx.check(down.crimes.includes('animal_theft'), "another man's donkey: a crime", down.crimes);
  await ctx.ur(() => __ur.game.heat.clear());

  const b0 = await ctx.ur(() => {
    const g = __ur.game, c = g.city, deep = (x, z) => { const w = c.waterAt(x, z); return w && c.heightAt(x, z) < w.level - 0.2; }, seen = [];
    for (const b of g.boats.all) {
      if (b.beached || b.kind === 'cargo_boat' || c.waterAt(b.position.x, b.position.z)?.kind !== 'harbour') continue;
      let best = null; // the longest clear way over the water that ends at a bank
      for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12; let r = 0; while (r < 140 && deep(b.position.x + Math.cos(a) * r, b.position.z + Math.sin(a) * r)) r++; if (r >= 18 && r < 140 && (!best || r > best.r)) best = { a, r }; }
      if (best) seen.push({ id: b.id, kind: b.kind, ...best });
    }
    seen.sort((p, q) => q.r - p.r);
    for (const q of seen) {
      const b = g.boats.all.find((z) => z.id === q.id);
      for (let k = 0; k < 16; k++) for (const r of [1.6, 2.2, 2.8]) {
        const x = b.position.x + Math.cos(k * 0.393) * r, z = b.position.z + Math.sin(k * 0.393) * r; if (!c.walkable(x, z) || Math.abs(c.heightAt(x, z) - b.position.y) > 2.2) continue;
        pt.stand(x, z); pt.face({ x: b.position.x, y: b.position.y + 0.3, z: b.position.z }); __ur.step(4); const prompt = g.interact.current?.prompt() ?? '';
        if (/boat|coracle/i.test(prompt)) return { ...q, prompt, boats: seen.length };
      }
    }
    return { boats: seen.length };
  });
  ctx.expect(b0.prompt, 'a boat at the harbour bank offers itself', b0);
  const on = await ctx.ur(() => { __ur.press('use'); __ur.step(4); return __ur.game.player.mode; });
  ctx.expect(on === 'boating', 'E boards', { mode: on, prompt: b0.prompt });
  const cross = await ctx.ur((q) => {
    const g = __ur.game, c = g.city, b = g.boats.all.find((z) => z.id === q.id), want = Math.atan2(-Math.cos(q.a), -Math.sin(q.a)), from = { ...b.position }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let far = 0, wet = true, peak = 0, t = 0;
    for (; t < 60 * 90; t += 6) { const e = wrap(want - b.yaw); __ur.hold('left', e > 0.1); __ur.hold('right', e < -0.1); __ur.hold('forward', Math.abs(e) < 0.8); __ur.step(6); far = (b.position.x - from.x) * Math.cos(q.a) + (b.position.z - from.z) * Math.sin(q.a); peak = Math.max(peak, pt.speed()); wet &&= !!c.waterAt(b.position.x, b.position.z); if (far > q.r - 4.5) break; }
    pt.letGo(); return { of: q.r, far: +far.toFixed(1), wet, peak: +peak.toFixed(1), seconds: +(t / 60).toFixed(0), kind: q.kind };
  }, b0);
  await ctx.shot('boating');
  ctx.check(cross.far > Math.min(18, cross.of - 6), 'poles across the harbour', cross);
  ctx.check(cross.wet, 'the hull keeps to the water', cross);
  const land = await ctx.ur(() => { const g = __ur.game; __ur.hold('forward', true); let t = 0; __ur.step(60); while (pt.speed() > 0.25 && t++ < 300) __ur.step(1); pt.letGo(); __ur.step(10); const prompt = g.interact.current?.prompt() ?? null; __ur.press('use'); __ur.step(60); const p = g.player.position, w = g.city.waterAt(p.x, p.z); return { prompt, mode: g.player.mode, bank: Math.min(...Array.from({ length: 64 }, (_, i) => { let r = 0.5; while (r < 12 && !g.city.walkable(p.x + Math.cos(i / 10.2) * r, p.z + Math.sin(i / 10.2) * r)) r += 0.5; return r; })), deep: !!w && w.level - p.y > 1.2, boat: g.player.boat }; });
  ctx.check(land.mode === 'foot' && !land.deep && land.boat === null, 'and steps ashore', land);
}
