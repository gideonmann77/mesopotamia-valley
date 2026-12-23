// Every shader program the running game has made, and what sets those of one kind apart. On a real graphics card a
// program costs 50–500 ms to make the first time, so each one here is a hitch or a slice of the loading screen.
//   node tools/perf-programs.mjs [--url http://localhost:5180/] [--quality medium] [--night]
import { openGame } from './playtests/lib.mjs';
import { setPriority } from 'node:os';
setPriority(19);
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const { page, browser } = await openGame(opt('url', 'http://localhost:5180/'), { params: { quality: opt('quality', 'medium') }, tries: 3 });
try {
  const list = await page.evaluate(async (night) => {
    const g = __ur.game; if (night) { __ur.time(22); __ur.step(2); }
    await g.look.prewarm(); for (let i = 0; i < 3; i++) { __ur.step(1); __ur.render(); }
    // Who wears each program.
    const who = new Map(), props = g.renderer.properties;
    g.scene.traverse((o) => { for (const m of [].concat(o.material ?? [], o.customDepthMaterial ?? [])) { const ps = props.get(m).programs; if (ps) for (const p of ps.values()) { const s = who.get(p) ?? who.set(p, new Set()).get(p); if (s.size < 4) s.add((m.name || m.type) + '<' + (o.name || o.parent?.name || o.type).slice(0, 24) + (o.isInstancedMesh ? ':inst' : o.isBatchedMesh ? ':batch' : '')); } } });
    return g.renderer.info.programs.map((p) => ({ name: p.name, type: p.type, used: p.usedTimes, key: p.cacheKey, who: [...(who.get(p) ?? [])] }));
  }, args.includes('--night'));
  console.log(`${list.length} programs`);
  const groups = new Map();
  for (const p of list) { const parts = p.key.split(','); const k = p.name || parts[0].slice(0, 30); (groups.get(k) ?? groups.set(k, []).get(k)).push({ ...p, parts }); }
  for (const [k, l] of [...groups].sort((a, b) => b[1].length - a[1].length)) {
    console.log(`\n${l.length} × ${k}`);
    // Only the fields of the key in which they differ.
    const n = Math.max(...l.map((p) => p.parts.length)), diff = []; for (let i = 0; i < n; i++) if (new Set(l.map((p) => p.parts[p.parts.length - n + i])).size > 1) diff.push(i);
    for (const p of l) console.log(`   used ${p.used}  ${diff.map((i) => (p.parts[p.parts.length - n + i] ?? '-').replace(/\s+/g, ' ').slice(0, 26)).join(' | ').slice(0, 170)}   ${p.who.join('  ')}`);
  }
} finally { await browser.close(); }
