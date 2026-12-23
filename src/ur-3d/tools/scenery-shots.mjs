// Pictures of the scenery from a free camera, many views in one page load.
//   node tools/scenery-shots.mjs [--hour 16.5] [--quality high] [--size 1280x720] [--skip npc,animals] [--post] name=x,y,z,yaw,pitch[,hour] …
// or name=@model#k,distance,height,yaw,pitch[,hour]: the k-th placed thing of that model, seen from so far off its front (yaw 0), side (90) or back.
// y is metres above the ground there (or above the roof with r, e.g. r1.6; absolute with a leading =).
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args.splice(i, 2)[1] : d; }, flag = (n) => { const i = args.indexOf('--' + n); if (i >= 0) args.splice(i, 1); return i >= 0; };
const url = new URL(opt('url', 'http://localhost:5180/')), [w, h] = opt('size', '1280x720').split('x').map(Number), hour = Number(opt('hour', '16.5')), post = flag('post');
url.searchParams.set('skip', opt('skip', 'npc,animals,audio,ui,play,content,boats')); url.searchParams.set('tool', '1'); url.searchParams.set('quality', opt('quality', 'high'));
mkdirSync('shots/scenery', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await b.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => { if (/scenery|\[init\]/.test(m.text()) || (m.type() === 'error' || m.type() === 'warning') && !/GPU stall|vite|GL Driver/.test(m.text())) console.log(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => console.log('[pageerror] ' + e.stack));
await page.routeWebSocket(/.*/, () => {}); // no live reload while others edit
await page.goto(url.href, { timeout: 180000 });
await page.waitForFunction(() => window.__ur?.ready || window.__bootError, null, { timeout: 400000 });
const boom = await page.evaluate(() => window.__bootError); if (boom) { console.log(boom); process.exit(1); }
if (flag('parts')) await page.evaluate(() => { window.__parts = true; });
let last = null;
for (const a of args) {
  const [name, v] = a.split('='), q = a.slice(name.length + 1).split(','), hr = q[5] ? Number(q[5]) : hour; void v;
  if (hr !== last) { await page.evaluate((x) => window.__ur.time(x), hr); last = hr; }
  const [data, info] = await page.evaluate(([x, y, z, yaw, pitch, post]) => {
    const g = window.__ur.game, c = g.camera;
    if (x[0] === '@') { const [m, k] = x.slice(1).split('#'), l = g.system('scenery').arrangement.puts.filter((p) => p.model === m), p = l[+(k ?? 0) % l.length], d = +y; yaw += (p.rot * 180) / Math.PI; const a = (yaw * Math.PI) / 180; y = '=' + (p.y + +z); x = p.x + Math.sin(a) * d; z = p.z + Math.cos(a) * d; }
    x = +x; z = +z;
    const Y = y[0] === '=' ? +y.slice(1) : y[0] === 'r' ? g.city.topAt(x, z) + +y.slice(1) : g.city.heightAt(x, z) + +y;
    g.player.teleport({ x, y: Y - 1.6, z }, (yaw * Math.PI) / 180); g.player.pitch = (pitch * Math.PI) / 180;
    window.__ur.step(1);
    c.position.set(x, Y, z); c.rotation.set((pitch * Math.PI) / 180, (yaw * Math.PI) / 180, 0); c.updateMatrixWorld();
    const sc = g.system('scenery'); if (sc) { sc.at.set(1e9, 0, 0); sc.lightTick = 0; sc.update(); }
    for (const n of ['city', 'houses', 'monuments', 'render']) for (let i = 0; i < 3; i++) g.system(n)?.update?.(0.1);
    const draw = () => { if (g.renderOverride) g.renderOverride(); else g.renderer.render(g.scene, c); };
    const ri = g.renderer.info; ri.autoReset = false;
    const cost = (fn) => { ri.reset(); fn(); return [ri.render.calls, ri.render.triangles]; };
    for (let i = 0; i < 2; i++) draw();
    let mine = sc ? ` | lamps ${sc.lights.counts.lamps}, smokes ${sc.lights.counts.plumes}` : '';
    if (sc) { const all = cost(() => g.renderer.render(g.scene, c)), off = [...sc.flocks.map((f) => f.group), sc.stage.group]; off.forEach((o) => (o.visible = false)); const non = cost(() => g.renderer.render(g.scene, c)); off.forEach((o) => (o.visible = true)); mine += ` | scenery ${all[0] - non[0]} calls ${((all[1] - non[1]) / 1000).toFixed(0)}k tris of ${all[0]}/${(all[1] / 1000).toFixed(0)}k`; }
    if (sc && x === x && window.__parts) mine += ' | ' + [...sc.flocks.flatMap((f) => f.group.children).filter((m) => m.visible).map((m) => [m.name, m.count * m.geometry.index.count / 3])].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, t]) => `${n} ${(t / 1000).toFixed(0)}k`).join(', ');
    draw(); if (post) draw();
    return [g.renderer.domElement.toDataURL('image/jpeg', 0.92), `y ${Y.toFixed(1)}${mine}`];
  }, [q[0], q[1], q[2], +q[3], +q[4], post]);
  writeFileSync(`shots/scenery/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(name, info);
}
await b.close();
