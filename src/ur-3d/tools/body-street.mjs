// The people where they belong: boots the whole game, finds the liveliest stretch of street and
// takes a picture of it at eye height.  node tools/body-street.mjs [--url …] [--hour 9] [--out shots/body/street.png]
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1300, height: 650 } });
await page.routeWebSocket(/.*/, () => {}); page.setDefaultTimeout(300000);
page.on('pageerror', (e) => console.log('[pageerror]', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 1200)); });
await page.goto(opt('url', 'http://localhost:5180/') + '?tool=1&quality=high');
await page.waitForFunction(() => window.__ur?.ready || window.__bootError);
console.log(await page.evaluate(async (hour) => {
  if (window.__bootError) return window.__bootError;
  const g = __ur.game; __ur.time(hour); __ur.step(30);
  const all = g.npcs.all, P = all.map((n) => n.position), score = P.map((p) => P.filter((q) => Math.hypot(p.x - q.x, p.z - q.z) < 14).length), i = score.indexOf(Math.max(...score)), at = P[i];
  // stand where another of them stands, some way off, and look at the crowd
  const off = P.map((q) => Math.abs(Math.hypot(at.x - q.x, at.z - q.z) - 11)), q = P[off.indexOf(Math.min(...off))], from = { x: q.x, y: q.y, z: q.z };
  const yaw = (Math.atan2(-(at.x - from.x), -(at.z - from.z)) * 180) / Math.PI;
  __ur.tp(from.x, from.y + 0.1, from.z, yaw, -5);
  for (let k = 0; k < 60; k++) __ur.step(2);
  __ur.tp(from.x, from.y + 0.1, from.z, yaw, -5); __ur.step(2);
  const B = g.system('npcs')?.bodies ?? g.system('npc')?.bodies;
  __ur.render(); __ur.render(); window.png = g.renderer.domElement.toDataURL('image/png');
  return JSON.stringify({ people: all.length, near: score[i], levels: B?.stats.levels, ms: B?.stats.ms, at, errors: __ur.errors });
}, Number(opt('hour', 9))));
const png = await page.evaluate(() => window.png); if (png) writeFileSync(opt('out', 'shots/body/street.png'), Buffer.from(png.split(',')[1], 'base64'));
await browser.close();
