// A whole day goes by; dawn, noon, dusk and night are drawn; sleep, save, and the same game after a reload.
export const params = { quality: 'medium' };
export async function run(ctx) {
  await ctx.ur(() => { pt.hear(['hour', 'day-started', 'night-fell', 'slept', 'game-saved']); __ur.time(5.5, 1); });
  const light = {};
  for (const [name, hour] of [['dawn', 5.9], ['noon', 12], ['dusk', 18.3], ['night', 22.5]]) {
    await ctx.ur((h) => { const g = __ur.game; g.clock.timeScale = 960; let n = 0; while (Math.abs(g.clock.hour - h) > 0.02 && n < 6000) { __ur.step(1); n++; } g.clock.timeScale = 48; }, hour);
    await ctx.shot(name);
    light[name] = await ctx.ur(() => { __ur.render(); const s = document.getElementById('view'), c = document.createElement('canvas'); c.width = 96; c.height = 54; const x = c.getContext('2d'); x.drawImage(s, 0, 0, 96, 54); const d = x.getImageData(0, 0, 96, 54).data; let l = 0, r = 0, b = 0; for (let i = 0; i < d.length; i += 4) { l += (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; r += d[i]; b += d[i + 2]; } return { light: +(l / (96 * 54)).toFixed(3), warmth: +(r / Math.max(1, b)).toFixed(2), hour: +__ur.game.clock.hour.toFixed(2) }; });
  }
  ctx.check(light.noon.light > 0.2 && light.noon.light < 0.9, 'noon is drawn bright', light);
  ctx.check(light.night.light > 0.01 && light.night.light < light.noon.light * 0.5, 'night is dark, not black', light);
  ctx.check(light.dawn.light > light.night.light && light.dusk.light > light.night.light, 'dawn and dusk lie between', light);
  await ctx.ur(() => { __ur.game.clock.timeScale = 960; let n = 0; while (__ur.game.clock.day < 2 && n < 6000) { __ur.step(1); n++; } while (__ur.game.clock.hour < 6 && n < 9000) { __ur.step(1); n++; } __ur.game.clock.timeScale = 48; });
  const day = await ctx.ur(() => ({ hours: new Set(pt.log.filter((l) => l.k === 'hour').map((l) => l.hour)).size, dawned: pt.count('day-started'), night: pt.count('night-fell'), day: __ur.game.clock.day }));
  ctx.check(day.day === 2 && day.hours >= 23 && day.dawned >= 1 && day.night === 1, 'a full day and night pass', day);

  // To bed, in the evening, with silver he did not have in the morning.
  const bed = await ctx.ur(() => {
    const g = __ur.game, s = g.city.plan.start; g.heat.clear(); __ur.time(20, 2); g.wallet.add(137, 'playtest'); pt.letGo(); __ur.tp(s.x, s.y + 0.1, s.z, 0, -50); __ur.step(130); pt.log.length = 0;
    const prompt = g.interact.current?.prompt() ?? null; __ur.hold('use', true); __ur.step(80); __ur.hold('use', false); return { prompt, mode: g.player.mode };
  });
  ctx.check(/sleep/i.test(bed.prompt ?? ''), 'his bed on the roof offers sleep', bed);
  await ctx.page.waitForFunction(() => pt.count('slept') > 0, null, { timeout: 30000 }).catch(() => {});
  await ctx.page.waitForTimeout(1500); await ctx.step(10);
  const woke = await ctx.ur(() => ({ slept: pt.count('slept'), day: __ur.game.clock.day, hour: +__ur.game.clock.hour.toFixed(2), saved: pt.count('game-saved'), has: __ur.game.save.hasSave(), mode: __ur.game.player.mode }));
  ctx.expect(woke.slept === 1 && woke.day === 3 && Math.abs(woke.hour - 5.5) < 0.2 && woke.mode === 'foot', 'sleep passes to the next dawn', woke);
  ctx.check(woke.saved >= 1 && woke.has, 'and saves', woke);

  // Somewhere else, a little richer, saved from the pause menu's own call; then the page is reloaded and "Continue" pressed.
  const kept = await ctx.ur(() => { const g = __ur.game, h = g.city.landmark('five_ways'); g.wallet.add(55, 'playtest'); pt.stand(h.x, h.z, 40); __ur.time(9.25, 3); __ur.step(20); g.save.saveNow(); const p = g.player.position; return { x: p.x, y: p.y, z: p.z, grains: g.wallet.grains, hour: g.clock.hour, day: g.clock.day }; });
  await ctx.page.evaluate(() => { const u = new URL(location.href); u.searchParams.set('ui_title', '1'); history.replaceState(null, '', u); });
  await ctx.reload();
  const fresh = await ctx.ur(() => ({ grains: __ur.game.wallet.grains, buttons: [...document.querySelectorAll('.title button')].map((b) => b.textContent) }));
  ctx.check(fresh.buttons.includes('Continue'), 'the title offers to continue', fresh);
  await ctx.ur(() => { const b = [...document.querySelectorAll('.title button')].find((q) => q.textContent === 'Continue'); if (b) b.click(); else __ur.game.save.loadNow(); __ur.step(3); });
  const back = await ctx.ur(() => { const g = __ur.game, p = g.player.position; return { x: p.x, y: p.y, z: p.z, grains: g.wallet.grains, hour: g.clock.hour, day: g.clock.day, mode: g.player.mode }; });
  ctx.check(Math.hypot(back.x - kept.x, back.z - kept.z) < 1 && Math.abs(back.y - kept.y) < 0.6, 'the reloaded game has his place', { kept, back });
  ctx.check(back.grains === kept.grains, 'his silver', { kept: kept.grains, back: back.grains });
  ctx.check(back.day === kept.day && Math.abs(back.hour - kept.hour) < 0.05, 'and the time', { kept: [kept.day, kept.hour], back: [back.day, back.hour] });
}
