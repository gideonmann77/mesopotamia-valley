// Every state of the screen, one page load (src/ui/demo.ts).
//   node tools/ui-shots.mjs [--url http://localhost:5180/] [--size 1280x720] [--names map,heat5] [--query "only=ui"] [--tag 720] [--hour 7]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const [width, height] = opt('size', '1280x720').split('x').map(Number);
const tag = opt('tag', String(height));
mkdirSync('shots/ui', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(`${opt('url', 'http://localhost:5180/')}?tool=1&ui_demo=1&quality=low&${opt('query', 'only=ui')}`);
await page.waitForFunction(() => window.__ur?.ready && window.__uiDemo, null, { timeout: 180000 });
await page.evaluate((h) => { window.__ur.time(h); window.__ur.step(20); window.__ur.render(); }, Number(opt('hour', '9')));
const all = await page.evaluate(() => window.__uiDemo.names);
for (const n of opt('names') ? opt('names').split(',') : all) {
  await page.evaluate((name) => { window.__uiDemo.show(name); window.__ur.step(2); window.__ur.step(1); window.__ur.render(); }, n);
  await page.waitForTimeout(1000);
  for (let i = 0; i < 3; i++) {
    try { await page.screenshot({ path: `shots/ui/${tag}-${n}.png`, timeout: 60000 }); break; }
    catch (e) { console.log(`[retry] ${n}: ${String(e.message).split('\n')[0]}`); }
  }
  // let banners and notices run out before the next one
  await page.evaluate(() => { window.__uiDemo.show('quiet'); for (let i = 0; i < 4; i++) window.__ur.step(1000); });
}
for (const e of await page.evaluate(() => window.__ur.errors)) console.log('[error]', e);
await browser.close();
