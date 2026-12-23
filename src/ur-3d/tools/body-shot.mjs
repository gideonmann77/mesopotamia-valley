// Pictures of the people without the city: boots the game with the renderer only, puts up the
// body demo (src/npc/body/demo.ts) and takes the views named.
//   node tools/body-shot.mjs [--url http://localhost:5180/] [--hour 8.5] [--quality high] [name…]
// A view is name:camx,camy,camz,lookx,looky,lookz[,fov]; the common ones are built in.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const url = opt('url', 'http://localhost:5180/'), hour = Number(opt('hour', 8.5)), quality = opt('quality', 'high'), crowd = Number(opt('crowd', 150)), run = opt('eval', ''), steps = Number(opt('steps', 40)), size = opt('size', '1600x800').split('x').map(Number);
const VIEWS = {
  line: [0, 1.5, 11, 0, 0.95, 0, 48], left: [-6, 1.5, 4.2, -6, 0.95, 0, 45], mid: [0, 1.5, 4.2, 0, 0.95, 0, 45], right: [6, 1.5, 4.2, 6, 0.95, 0, 45],
  back: [0, 1.6, -9, 0, 0.9, 0, 48], crowd: [0, 1.7, -8, 0, 1.2, -40, 65], far: [0, 9, 34, 0, 0, -48, 55], faces: [-7.9, 1.6, 2.1, -7.9, 1.42, 0, 45], faces2: [1.6, 1.6, 2.1, 1.6, 1.42, 0, 45],
};
const sheet = args.includes('--anims'); if (sheet) args.splice(args.indexOf('--anims'), 1);
Object.assign(VIEWS, { anims1: [-9, 2.1, 27.5, -9, 0.95, 20, 50], anims2: [9, 2.1, 27.5, 9, 0.95, 20, 50], sheetA: [-10.6, 1.8, 28, -10.6, 0.8, 20, 24], sheetB: [-6.4, 1.8, 28, -6.4, 0.8, 20, 24], sheetC: [7.4, 1.8, 28, 7.4, 0.8, 20, 24], sheetD: [11.6, 1.8, 28, 11.6, 0.8, 20, 24], walkers: [-26, 1.6, -24, -10, 0.9, -60, 40] });
const names = args.length ? args : ['line', 'left', 'mid', 'right', 'crowd', 'far'];
mkdirSync('shots/body', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
await page.routeWebSocket(/.*/, () => {}); // other people's edits must not reload the page under us
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.stack?.slice(0, 600)));
page.setDefaultTimeout(300000);
await page.goto(`${url}?tool=1&only=render&quality=${quality}`);
await page.waitForFunction(() => window.__ur?.ready, null, { timeout: 120000 });
await page.evaluate(async ({ hour, crowd }) => {
  const g = __ur.game, { BodyDemo } = await import('/src/npc/body/demo.ts');
  __ur.time(hour);
  // empty the stand-in city of everything but the ground
  g.scene.traverse((o) => { if (o.isMesh && /box|block/i.test(o.geometry?.type ?? '') && !o.name.startsWith('people')) o.visible = false; });
  const d = (window.demo = new BodyDemo({ at: { x: 0, y: 0.0, z: 300 }, crowd }));
  await d.init(g); g.add(d);
}, { hour, crowd });
if (sheet) await page.evaluate(async () => { // every animation, side by side, in two rows
  const { ANIMS } = await import('/src/npc/body/anims.ts');
  const names = Object.keys(ANIMS), looks = [{ sex: 'm', age: 'adult', dress: 'kilt', beard: 'short', headgear: 'none' }, { sex: 'f', age: 'adult', headgear: 'none' }, { sex: 'm', age: 'adult', dress: 'robe', headgear: 'none' }];
  window.sheet = names.map((n, i) => { const b = demo.bodies.create({ ...looks[i % 3], carries: 'none' }, i * 13 + 3); b.setTransform((i % 14 < 7 ? -9 : 9) + ((i % 7) - 3) * 1.6, 0, 300 + 20 - (i >= 14 ? 2.6 : 0), Math.PI - 0.5); b.n = n; return b; });
  window.pose = (k) => sheet.forEach((b, i) => { b.setAnim('idle', { fade: 0 }); b.setAnim(b.n, { fade: 0 }); const L = demo.bodies.poser.length(b.def, b.altOf(b.n)); b.t = L * k; b.advanceHold = 1; b.speed = 0; });
}); 
const t = await page.evaluate((n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) __ur.step(1); return (performance.now() - t0) / n; }, steps);
console.log('ms per step+update', t.toFixed(2));
if (run) console.log('eval', JSON.stringify(await page.evaluate(run)));
for (const n of names) {
  const [name, spec] = n.split(':'), v = spec ? spec.split(',').map(Number) : VIEWS[name];
  const s = await page.evaluate((v) => {
    const g = __ur.game, c = g.camera, put = () => { c.position.set(v[0], v[1], v[2] + 300); c.lookAt(v[3], v[4], v[5] + 300); c.fov = v[6] ?? 50; c.updateProjectionMatrix(); c.updateMatrixWorld(); };
    window.put ??= g.add({ name: 'cam', update: () => window.cam?.() }) && 1; window.cam = put; put();
    for (let i = 0; i < 24; i++) { g.tick++; demo.update(1 / 30); }
    // people alone, for the counts
    const all = []; g.scene.children.forEach((o) => { all.push([o, o.visible]); if (!o.name.startsWith('people')) o.visible = false; });
    g.renderer.info.autoReset = false; g.renderer.info.reset(); g.renderer.render(g.scene, c);
    const ppl = { calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles };
    all.forEach(([o, x]) => (o.visible = x)); g.renderer.info.autoReset = true;
    g.renderer.info.reset(); __ur.render(); __ur.render();
    window.png = g.renderer.domElement.toDataURL('image/png');
    return { people: ppl, state: __ur.state().draw, stats: demo.bodies.stats, drawn: demo.bodies.drawn };
  }, v);
  writeFileSync(`shots/body/${name}.png`, Buffer.from((await page.evaluate('png')).split(',')[1], 'base64'));
  console.log(name, JSON.stringify(s));
}
await browser.close();
