// Several screenshots from one boot of the game, for judging animals and boats by eye.
//   node tools/ride-shots.mjs [--url U] [--hour 9] [--size 1280x720] name=x,y,z,yaw,pitch[;js] …
// With `name!=x,y,z,yaw,pitch[,steps]` the camera itself is put there (the player stays put);
// if the js returns an array that is the camera instead.
// Each shot is written to shots/<name>.png after running its js, if any.
import { openGame } from './ride-lib.mjs';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
// near(x, z, dist, height, yaw°): a camera looking at a point from a bearing, player set down behind it.
const HELP = `window.near = (x, z, d, h, yaw, pitch = -8, steps = 40) => { const a = yaw * Math.PI / 180, cx = x + Math.sin(a) * d, cz = z + Math.cos(a) * d, g = __ur.game.city.topAt(cx, cz); __ur.tp(cx + Math.sin(a) * 9, __ur.game.city.topAt(cx + Math.sin(a) * 9, cz + Math.cos(a) * 9) + 0.1, cz + Math.cos(a) * 9, yaw); __ur.step(steps); return [cx, g + h, cz, yaw, pitch]; }; window.A = __ur.game.animals.all; window.B = __ur.game.boats.all;`;
const url = opt('url', 'http://localhost:5180/?ride_demo=1'), hour = opt('hour', '9'), size = opt('size', '1280x720').split('x').map(Number);
const g = await openGame(url, { size, quality: opt('quality', 'high') });
await g.page.evaluate((h) => __ur.time(h), Number(hour));
await g.page.evaluate(HELP);
for (const a of args) {
  const eq = a.indexOf('='), free = a[eq - 1] === '!', name = a.slice(0, free ? eq - 1 : eq), [tp, ...js] = a.slice(eq + 1).split(';');
  let cam = tp.split(',').map(Number);
  if (tp && !free) await g.page.evaluate((t) => __ur.tp(...t), tp.split(',').map(Number));
  if (js.length) { const r = await g.page.evaluate(js.join(';')); if (r !== undefined) console.log(name, JSON.stringify(r)); if (free && Array.isArray(r)) cam = r; }
  if (free) {
    await g.page.evaluate((c) => {
      __ur.step(c[5] ?? 1);
      const k = __ur.game.camera; k.position.set(c[0], c[1], c[2]); k.rotation.set((c[4] ?? 0) * Math.PI / 180, (c[3] ?? 0) * Math.PI / 180, 0); k.updateMatrixWorld();
      for (let i = 0; i < 24; i++) for (const n of ['zoo', 'animals', 'boats']) __ur.game.system(n)?.update?.(1 / 60); // what the player did not see was not animated
    }, cam);
    await g.shot(`shots/${name}.png`, 0);
  } else await g.shot(`shots/${name}.png`, 1);
}
console.log([...new Set(g.logs)].join('\n'));
await g.browser.close();
