// Several screenshots from one boot of the game, for judging animals and boats by eye.
//   node tools/ride-shots.mjs [--url U] [--hour 9] [--size 1280x720] name=x,y,z,yaw,pitch[;js] …
// Each shot is written to shots/<name>.png after running its js, if any.
import { openGame } from './ride-lib.mjs';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const url = opt('url', 'http://localhost:5180/?ride_demo=1'), hour = opt('hour', '9'), size = opt('size', '1280x720').split('x').map(Number);
const g = await openGame(url, { size, quality: opt('quality', 'high') });
await g.page.evaluate((h) => __ur.time(h), Number(hour));
for (const a of args) {
  const eq = a.indexOf('='), name = a.slice(0, eq), [tp, ...js] = a.slice(eq + 1).split(';');
  if (tp) await g.page.evaluate((t) => __ur.tp(...t), tp.split(',').map(Number));
  if (js.length) { const r = await g.page.evaluate(js.join(';')); if (r !== undefined) console.log(name, JSON.stringify(r)); }
  await g.shot(`shots/${name}.png`, 1);
}
console.log([...new Set(g.logs)].join('\n'));
await g.browser.close();
