// Taking another man's donkey as a player does it: from any side, looking at any part of it, by the real keys.
// Part of tools/playtest-ride.mjs; alone:   node tools/ride-steal.mjs [--url …] [--shots shots/fix3]
import { openGame } from './playtests/lib.mjs';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export async function steal(url, ok, shots) {
  const { page, browser, errors } = await openGame(url, { size: [960, 540], params: { quality: 'low' } });
  const ur = (f, a) => page.evaluate(f, a), key = async (code) => { await page.keyboard.down(code); await ur(() => __ur.step(3)); await page.keyboard.up(code); await ur(() => __ur.step(2)); };
  const shot = async (n) => { if (!shots) return; mkdirSync(shots, { recursive: true }); await ur(() => { __ur.render(); __ur.render(); }); await page.screenshot({ path: `${shots}/${n}.png`, timeout: 240000 }); };
  try {
    // Every sort of donkey: tied to a post, loaded, led in a train, merely standing.
    const kinds = await ur(() => {
      const g = __ur.game, A = g.animals.all.filter((a) => a.kind === 'donkey'); __ur.time(9, 2); pt.hear(['crime', 'animal-mounted', 'animal-dismounted', 'toast']);
      window.__open = (a) => { let n = 0; for (let k = 0; k < 8; k++) if (g.city.walkable(a.position.x + Math.cos(k * 0.785) * 1.7, a.position.z + Math.sin(k * 0.785) * 1.7)) n++; return n; };
      window.__run = (a) => { let best = { r: 0, y: 0 }; for (let k = 0; k < 32; k++) { const y = (k * Math.PI) / 16; let r = 0; while (r < 110 && [0, 1.3, -1.3].every((s) => g.city.walkable(a.position.x - Math.sin(y) * r + Math.cos(y) * s, a.position.z - Math.cos(y) * r - Math.sin(y) * s))) r++; if (r > best.r) best = { r, y }; } return best; };
      const by = { tied: A.filter((a) => a.tethered), led: A.filter((a) => a.doing === 'led'), loaded: A.filter((a) => a.pack || a.packed || a.loads?.length), loose: A.filter((a) => !a.tethered && a.doing !== 'led') };
      const out = {}; for (const [k, l] of Object.entries(by)) { const b = l.map((a) => [a, __open(a)]).sort((p, q) => q[1] - p[1])[0]; out[k] = { n: l.length, id: b?.[0].id ?? null, open: b?.[1] }; }
      return out;
    });
    console.log('      ' + JSON.stringify(kinds));
    // Every one of them, from each side he can be reached, looking at his head, back and rump: what is offered?
    const r = await ur(() => {
      const g = __ur.game, said = {}; let n = 0, ride = 0, donkeys = 0;
      for (const b of g.animals.all) {
        if (b.kind !== 'donkey') continue; donkeys++;
        for (let i = 0; i < 4; i++) for (const [part, along, up] of [['head', 0.85, 1.2], ['back', 0, 1], ['rump', -0.55, 0.95]]) {
          const a = i * 1.57 + 0.5, x = b.position.x + Math.cos(a) * 1.5, z = b.position.z + Math.sin(a) * 1.5; if (!g.city.walkable(x, z)) continue;
          __ur.tp(x, g.city.heightAt(x, z) + 0.05, z, 0, 0); __ur.step(3); pt.face({ x: b.position.x - Math.sin(b.yaw) * along, y: b.position.y + up, z: b.position.z - Math.cos(b.yaw) * along }); __ur.step(13);
          const p = g.interact.current?.prompt() ?? 'nothing'; n++; if (/^Ride/.test(p)) ride++; else { const k = `${part}: ${p.replace(/ (belonging|to|—) .*/, '')}`; said[k] = (said[k] ?? 0) + 1; }
        }
      }
      return { donkeys, n, ride, said };
    });
    ok('looked at anywhere, from any side, a donkey offers "Ride"', r.ride >= r.n * 0.97, `${r.ride} of ${r.n} looks at ${r.donkeys} donkeys; else ${JSON.stringify(r.said)}`);
    // One with a master who sees it. Walk up, look at his neck, tap E.
    const it = await ur(() => {
      const g = __ur.game, l = g.animals.all.filter((a) => a.kind === 'donkey' && a.tethered && !a.mine).map((a) => [a, __run(a)]).sort((p, q) => q[1].r - p[1].r);
      for (const [b, way] of l.filter((q) => q[1].r > 50)) for (let i = 0; i < 8; i++) {
        const x = b.position.x + Math.cos(i * 0.785) * 1.6, z = b.position.z + Math.sin(i * 0.785) * 1.6; if (!g.city.walkable(x, z)) continue;
        pt.stand(x, z); pt.face({ x: b.position.x - Math.sin(b.yaw) * 0.5, y: b.position.y + 1.1, z: b.position.z - Math.cos(b.yaw) * 0.5 }); __ur.step(20);
        const m = b.owner !== null ? g.npcs.get(b.owner) : null; if (m && m.fighter && m.brave > 0.3 && m.role !== 'watch') return { id: b.id, owner: b.owner, ...way, prompt: g.interact.current?.prompt() ?? null };
      }
      return null;
    });
    ok('a tied donkey with a master', !!it, JSON.stringify(it));
    if (!it) return;
    await shot('ride-prompt');
    // The master is put four metres off, awake to it, before the tap.
    await ur((it) => { const g = __ur.game, n = g.npcs.get(it.owner), p = g.player.position; let put = 0; for (let i = 0; i < 16 && !put; i++) { const x = p.x + Math.cos(i * 0.39) * 4, z = p.z + Math.sin(i * 0.39) * 4; if (g.city.walkable(x, z)) { Object.assign(n.position, { x, y: g.city.heightAt(x, z), z }); n.yaw = Math.atan2(-(p.x - x), -(p.z - z)); put = 1; } } }, it);
    const t0 = await ur(() => __ur.game.tick); await key('KeyE');
    const up = await ur((t0) => { const g = __ur.game; let t = 0; while (g.player.mode !== 'riding' && t < 60) { __ur.step(1); t++; } return { mode: g.player.mode, prompt: g.interact.current?.prompt() ?? null, seconds: +((g.tick - t0) / 60).toFixed(2) }; }, t0);
    ok('one tap of E and he is up, within a second', up.mode === 'riding' && up.seconds <= 1, JSON.stringify(up));
    // He taps again, unsure it took; and Space, which he was told breaks a grip.
    await key('KeyE'); for (let i = 0; i < 5; i++) await key('Space');
    ok('a second tap at once, or Space, does not throw him off', (await ur(() => __ur.game.player.mode)) === 'riding');
    if ((await ur(() => __ur.game.player.mode)) !== 'riding') await ur((id) => { __ur.game.player.ride(id); __ur.step(2); }, it.id);
    await shot('riding');
    // He dithers: the master comes for him. Off, and up again under the man's fists, by the same key.
    const come = await ur((it) => { const g = __ur.game, n = g.npcs.get(it.owner); let t = 0; while (n.state !== 'fighting' && t < 480) { __ur.step(5); t += 5; } return { owner: n.state, after: +(t / 60).toFixed(1) }; }, it);
    await key('KeyE'); const off = await ur(() => __ur.game.player.mode);
    await ur((it) => { const b = __ur.game.animals.all.find((a) => a.id === it.id); for (let i = 0; i < 3; i++) { pt.face({ x: b.position.x, y: b.position.y + 1, z: b.position.z }); __ur.step(6); } }, it);
    const said = await ur(() => __ur.game.interact.current?.prompt() ?? null); await key('KeyE'); const again = await ur(() => ({ mode: __ur.game.player.mode, health: Math.round(__ur.game.player.health) }));
    ok('the master comes at him with his fists; off, and up again by E in the thick of it', come.owner === 'fighting' && off === 'foot' && again.mode === 'riding', JSON.stringify({ ...come, off, prompt: said, ...again }));
    // A hand on him: the screen says Space, and Space it is, still in the saddle.
    await ur((it) => { __ur.game.events.emit('player-grabbed', { by: it.owner }); __ur.step(1); }, it); const held = await ur(() => !!__ur.game.heat.struggle);
    let taps = 0; for (; taps < 40 && await ur(() => !!__ur.game.heat.struggle); taps++) await key('Space');
    ok('held by a man, Space breaks free and he is still in the saddle', held && taps < 40 && (await ur(() => __ur.game.player.mode)) === 'riding', JSON.stringify({ held, taps }));
    // Away, with W and Shift, by the open way.
    const go = await ur((it) => {
      const g = __ur.game, b = g.animals.all.find((a) => a.id === it.id), n = g.npcs.get(it.owner), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), c = g.city, gap = () => Math.hypot(n.position.x - b.position.x, n.position.z - b.position.z);
      const gaps = [+gap().toFixed(1)]; let peak = 0, y = it.y, after = new Set(); __ur.hold('forward', true); __ur.hold('sprint', true);
      for (let t = 1; t <= 60 * 16; t++) { const e = wrap(y - b.yaw); __ur.hold('left', e > 0.08); __ur.hold('right', e < -0.08); __ur.step(1); peak = Math.max(peak, pt.speed()); after.add(n.state); if (t % 120 === 0) gaps.push(+gap().toFixed(1)); if (g.player.mode !== 'riding' || (t > 240 && gap() > it.r - 12)) break; }
      pt.letGo(); return { mode: g.player.mode, peak: +peak.toFixed(1), gaps, owner: [...after], crimes: pt.log.filter((l) => l.k === 'crime').map((l) => l.kind), wind: g.animals.wind };
    }, it);
    ok('off at a gallop, the master after him on foot and losing ground', go.mode === 'riding' && go.peak > 7 && go.gaps.at(-1) > go.gaps[0] + 12, JSON.stringify(go));
    await shot('getaway');
    await ur(() => { __ur.hold('forward', false); __ur.step(120); }); await key('KeyE');
    ok('E gets down again', (await ur(() => __ur.game.player.mode)) === 'foot');
  } finally { for (const e of new Set(errors)) ok('the page says no error', false, e.slice(0, 300)); await browser.close(); }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; }; let bad = 0;
  await steal(opt('url', 'http://localhost:5180/'), (n, pass, d = '') => { console.log(`${pass ? 'PASS' : 'FAIL'}  ${n}${d ? '  — ' + d : ''}`); if (!pass) bad++; }, opt('shots'));
  process.exit(bad ? 1 : 0);
}
