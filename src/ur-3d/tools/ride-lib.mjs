// Shared by the riding and boating tools: open the game headless, without Vite's live reload
// (other people edit the tree while a test runs).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export async function openGame(url, { size = [1280, 720], quality = 'high', hud = false } = {}) {
  const u = new URL(url); u.searchParams.set('tool', '1'); u.searchParams.set('quality', quality);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
  await page.routeWebSocket(/.*/, () => {});
  const logs = [];
  page.on('console', (m) => { if (m.type() !== 'debug' && !/\[vite\]/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(u.href);
  try { await page.waitForFunction(() => (window.__ur && window.__ur.ready) || window.__bootError, null, { timeout: 240000 }); }
  catch (e) { console.log(logs.join('\n')); throw e; }
  page.setDefaultTimeout(240000);
  await page.addStyleTag({ content: hud ? 'html{}' : '#ui{display:none!important}' });
  const boot = await page.evaluate(() => window.__bootError);
  if (boot) { console.log(logs.join('\n')); await browser.close(); throw new Error('boot failed: ' + boot); }
  const shot = async (file, steps = 2) => {
    mkdirSync(dirname(file), { recursive: true });
    await page.evaluate((n) => { if (n) __ur.step(n); __ur.render(); }, steps);
    await page.waitForTimeout(150);
    await page.evaluate(() => __ur.render());
    await page.screenshot({ path: file, timeout: 180000 });
    console.log('wrote', file);
  };
  return { browser, page, logs, shot };
}
