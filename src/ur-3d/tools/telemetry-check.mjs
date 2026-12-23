// Plays a build for about a minute as a person would (real frames, real keys, no ?tool=1), so that a session is recorded.
//   node tools/telemetry-check.mjs --url http://localhost:5197/ [--seconds 60] [--draw]
// Without a GPU a frame takes a second, so after the first few the drawing is left out unless `--draw`: the story
// in the log is then true, its frame rates are not.
// Then: node tools/review-play.mjs latest --logdir <the server's logdir>
import { chromium } from 'playwright';
import { setPriority } from 'node:os';
import { BROWSER_ARGS } from './playtests/lib.mjs';

setPriority(19);
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const url = new URL(opt('url', 'http://localhost:5197/')); if (!url.searchParams.has('quality')) url.searchParams.set('quality', 'low');
const browser = await chromium.launch({ args: BROWSER_ARGS }), page = await browser.newPage({ viewport: { width: 480, height: 270 } });
page.setDefaultTimeout(240000);
const posts = []; page.on('response', (r) => { if (r.url().includes('/_log')) posts.push(r.status()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text()); });
const wait = (s) => page.waitForTimeout(s * 1000), hold = async (k, s) => { await page.keyboard.down(k); await wait(s); await page.keyboard.up(k); };
await page.goto(url.href);
await page.waitForFunction(() => window.__ur?.ready || window.__bootError);
const t0 = Date.now();
await wait(2); await page.locator('button.main').first().click();
await wait(3); if (!args.includes('--draw')) await page.evaluate(() => { __ur.game.renderOverride = () => {}; });
await hold('w', 6);
// To a thing that can be taken, facing it.
const thing = await page.evaluate(() => {
  const g = __ur.game, p = g.player.position, near = (g.props.near(p, 400) ?? []).filter((q) => q.owner && !q.broken && ['jar', 'pot', 'bowl', 'basket', 'bread'].includes(q.kind) && g.city.walkable(q.position.x + 1, q.position.z) && Math.abs(q.position.y - g.city.heightAt(q.position.x, q.position.z)) < 1.2);
  const q = near[0]; if (!q) return null;
  const y = g.city.heightAt(q.position.x + 1, q.position.z); __ur.tp(q.position.x + 1, y + 0.05, q.position.z, 90, -35);
  return q.kind;
});
await wait(4); const prompt = await page.evaluate(() => __ur.game.interact.current?.prompt() ?? null);
await hold('e', 1.2); await wait(2);
console.log('beside:', thing, '| offered:', prompt, '| holds:', await page.evaluate(() => __ur.game.props.held?.kind ?? null));
const m0 = Date.now(); await page.keyboard.press('m'); await page.waitForFunction(() => __ur.game.ui.modal); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
console.log(`the map took ${Date.now() - m0} ms to open`); await wait(4); await page.keyboard.press('m'); await wait(2);
while ((Date.now() - t0) / 1000 < Number(opt('seconds', '60'))) { await hold('w', 5); await hold('a', 0.6); }
console.log('session', await page.evaluate(() => window.__urLog?.id), 'posts', posts.join(' '), 'cost ms/step', await page.evaluate(() => __ur.game.cost.get('telemetry')));
await page.goto('about:blank'); await wait(1); // leaving the page sends the rest
await browser.close();
