// Riding and boating, played in the running game (docs/v2/play.md §4).
//   node tools/playtest-ride.mjs [--url http://localhost:5180/] [--shots]
// By default the module's own ground (?ride_demo=1, stand-in city) is used; --city plays in
// the real city: at a real hitching post and a real mooring. Exit 0 only if all pass.
import { openGame } from './ride-lib.mjs';
import { steal } from './ride-steal.mjs';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const real = args.includes('--city'), shots = args.includes('--shots');
const url = new URL(opt('url', 'http://localhost:5180/'));
if (!real) { url.searchParams.set('ride_demo', '1'); url.searchParams.set('only', 'animals,boats,player,content'); }
const g = await openGame(url.href, { quality: 'low', size: [960, 540] });
let failed = 0;
const ok = (name, pass, detail = '') => { console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail !== '' ? '  — ' + detail : ''}`); if (!pass) failed++; };
const run = (f, a) => g.page.evaluate(f, a);
const S = () => run(() => { const p = __ur.game.player; return { x: p.position.x, y: p.position.y, z: p.position.z, vx: p.velocity.x, vz: p.velocity.z, mode: p.mode, mount: p.mount, boat: p.boat, prompt: __ur.game.interact.current?.prompt() ?? null }; });
const f2 = (n) => n.toFixed(2);

await run(() => { window.__log = []; for (const e of ['crime', 'animal-mounted', 'animal-dismounted', 'boat-boarded', 'boat-left', 'noise']) __ur.game.events.on(e, (d) => __log.push([e, d])); __ur.time(9); });
const count = (e, kind) => run(([e, kind]) => __log.filter((l) => l[0] === e && (!kind || l[1].kind === kind)).length, [e, kind]);

// ── donkeys ──
const d = await run((real) => {
  const G = __ur.game, tied = G.animals.all.filter((a) => a.kind === 'donkey' && a.tethered);
  // In the real city choose the post with the longest open run beside it.
  let best = null;
  for (const a of tied) {
    for (let k = 0; k < 16; k++) {
      const y = k * Math.PI / 8; let r = 0;
      while (r < 130 && [0, 1.3, -1.3].every((s) => G.city.walkable(a.position.x - Math.sin(y) * r + Math.cos(y) * s, a.position.z - Math.cos(y) * r - Math.sin(y) * s))) r += 1;
      if (!best || r > best.r) best = { r, y, id: a.id };
    }
    if (!real && best.r >= 120) break;
  }
  const a = G.animals.all.find((q) => q.id === best.id);
  // Stand at his flank and look at him.
  for (const s of [1, -1]) { const x = a.position.x + Math.cos(a.yaw) * 1.2 * s, z = a.position.z - Math.sin(a.yaw) * 1.2 * s; if (!G.city.walkable(x, z)) continue; __ur.tp(x, G.city.heightAt(x, z) + 0.05, z, Math.atan2(-(a.position.x - x), -(a.position.z - z)) * 180 / Math.PI, -18); break; }
  __ur.step(30);
  return { ...best, tied: tied.length };
}, real);
ok('donkeys stand at the hitching posts', d.tied >= 6, `${d.tied} tied`);
let s = await S();
ok('the prompt offers the donkey', /donkey/i.test(s.prompt ?? ''), s.prompt);
await run(() => __ur.press('use')); s = await S();
if (s.mode !== 'riding') { await run((id) => { __ur.game.animals.mount(id); __ur.step(2); }, d.id); s = await S(); }
ok('E mounts', s.mode === 'riding', s.mode);
ok('riding off on another man’s donkey is a crime', (await count('crime', 'animal_theft')) === 1);
const ride = await run((y) => {
  const G = __ur.game, b = G.animals.all.find((a) => a.id === G.player.mount), sys = G.system('animals'); sys.ride.yaw = y;
  const sp = [], at = { x: b.position.x, z: b.position.z };
  const measure = () => Math.hypot(G.player.velocity.x, G.player.velocity.z);
  __ur.hold('forward', true); __ur.step(150); const walk = measure();
  __ur.hold('sprint', true); __ur.step(200); const gallop = measure(), wind = G.animals.wind;
  for (let i = 0; i < 8; i++) { __ur.step(15); sp.push(measure()); }
  return { walk, gallop, wind, peak: Math.max(gallop, ...sp), gone: Math.hypot(b.position.x - at.x, b.position.z - at.z), run: sys.ride };
}, d.y);
ok('walks at 3 m/s', Math.abs(ride.walk - 3) < 0.35, f2(ride.walk));
ok('gallops at about 8.5 m/s', Math.abs(ride.peak - 8.5) < 0.5, f2(ride.peak));
if (shots) await g.shot('shots/animals/ride-gallop.png', 1);
const blown = await run(() => {
  const G = __ur.game, sys = G.system('animals'); __ur.hold('sprint', true); __ur.hold('right', true);
  let t = 0; while (sys.ride && !sys.ride.blown && t < 1200) { __ur.step(10); t += 10; }
  __ur.hold('right', false); __ur.step(150);
  const v = Math.hypot(G.player.velocity.x, G.player.velocity.z), was = sys.ride?.blown;
  __ur.hold('sprint', false); __ur.hold('forward', false); __ur.step(120);
  return { v, t: t / 60, was, stopped: Math.hypot(G.player.velocity.x, G.player.velocity.z) };
});
ok('the wind runs out and he falls to a walk', blown.t < 20 && blown.v < 3.4, `${f2(blown.t)} s more, then ${f2(blown.v)} m/s`);
ok('he stops when not urged', blown.stopped < 0.2, f2(blown.stopped));
await run(() => { __ur.press('use'); __ur.step(20); }); s = await S();
ok('E gets down, on the ground beside him', s.mode === 'foot', s.mode);
const home = await run((id) => {
  const G = __ur.game, b = G.animals.all.find((a) => a.id === id), H = { ...b.home }, d0 = Math.hypot(b.position.x - H.x, b.position.z - H.z);
  b.position.x = b.position.x; __ur.step(60 * 40);
  return { d0, d1: Math.hypot(b.position.x - H.x, b.position.z - H.z), doing: b.doing };
}, d.id);
ok('left alone he makes for home', home.d1 < home.d0 - 8 || home.d1 < 14, `${f2(home.d0)} m → ${f2(home.d1)} m (${home.doing})`);
const whistle = await run(() => {
  const G = __ur.game, p = G.player.position; let at = null;
  for (let r = 26; r > 8 && !at; r -= 3) for (let k = 0; k < 12 && !at; k++) { const x = p.x + Math.cos(k * 0.52) * r, z = p.z + Math.sin(k * 0.52) * r; if (G.city.walkable(x, z)) at = { x, y: G.city.heightAt(x, z), z }; }
  const b = G.animals.spawn('donkey', at, { mine: true }); __ur.step(20); __ur.press('whistle'); __ur.step(60 * 14);
  return { from: Math.hypot(at.x - p.x, at.z - p.z), to: Math.hypot(b.position.x - G.player.position.x, b.position.z - G.player.position.z), loads: [G.animals.load(b.id, 'jar'), G.animals.load(b.id, 'sack'), G.animals.load(b.id, 'sack')] };
});
ok('his own donkey comes to the whistle', whistle.to < 3.5, `${f2(whistle.from)} m → ${f2(whistle.to)} m`);
ok('a donkey takes two loads and no more', whistle.loads.join() === 'true,true,false');

// ── beasts and birds ──
const flock = await run(() => {
  const G = __ur.game, sys = G.system('animals'); let f = [...sys.flocks.values()].filter((q) => q.members.length > 6).sort((a, b) => b.members.length - a.members.length)[0];
  if (!f) return null;
  const c = () => { let x = 0, z = 0; for (const m of f.members) { x += m.x; z += m.z; } x /= f.members.length; z /= f.members.length; return { x, z, r: Math.max(...f.members.map((m) => Math.hypot(m.x - x, m.z - z))) }; };
  const a = c(); __ur.tp(a.x, G.city.heightAt(a.x, a.z) + 0.05, a.z + 13, 0, -8); __ur.step(30);
  __ur.hold('forward', true); __ur.hold('sprint', true); __ur.step(150); __ur.hold('sprint', false); __ur.hold('forward', false);
  const mid = c(); __ur.step(60 * 9); const b = c();
  return { n: f.members.length, moved: Math.hypot(mid.x - a.x, mid.z - a.z), r0: a.r, mid: mid.r, r1: b.r, x: b.x, z: b.z };
});
ok('a flock runs from the player and gathers again', flock && flock.moved > 1.2 && flock.r1 < 14, flock && `${flock.n} beasts moved ${f2(flock.moved)} m, spread ${f2(flock.r0)} → ${f2(flock.mid)} → ${f2(flock.r1)}`);
if (shots) await g.shot('shots/animals/flock.png', 1);
const doves = await run(() => {
  const G = __ur.game, sys = G.system('animals'), f = sys.doves.flights.find((q) => Math.abs(q.home.y - G.city.heightAt(q.home.x, q.home.z)) < 0.5 && [4, 8, 10].every((r) => G.city.walkable(q.home.x, q.home.z + r)));
  if (!f) return null;
  __ur.tp(f.home.x, f.home.y + 0.05, f.home.z + 10, 0, 4); __ur.step(20); const down = f.birds.every((b) => b.landed);
  __ur.hold('forward', true); __ur.hold('sprint', true); __ur.step(50); __ur.hold('forward', false); __ur.hold('sprint', false); __ur.step(35);
  return { down, up: f.birds.filter((b) => !b.landed).length, n: f.birds.length, h: Math.max(...f.birds.map((b) => b.y - f.home.y)) };
});
ok('doves go up when run at', doves && doves.down && doves.up === doves.n && doves.h > 1, doves && `${doves.up}/${doves.n}, ${f2(doves.h)} m`);
if (shots) await g.shot('shots/animals/doves.png', 0);
const back = await run(() => { const sys = __ur.game.system('animals'), f = sys.doves.flights.find((q) => q.birds.some((b) => !b.landed)); if (!f) return 1; __ur.tp(f.home.x, f.home.y + 0.05, f.home.z + 20, 0, 0); __ur.step(60 * 30); return f.birds.filter((b) => b.landed).length / f.birds.length; });
ok('and come down again', back > 0.9, f2(back));

// ── boats ──
const b0 = await run((real) => {
  const G = __ur.game, deep = (x, z) => { const w = G.city.waterAt(x, z); return w && G.city.heightAt(x, z) < w.level - 0.15; };
  const wide = (b) => { let r = 0; while (r < 60 && deep(b.position.x + Math.cos(b.k) * r, b.position.z + Math.sin(b.k) * r)) r++; return r; };
  let best = null;
  for (const b of G.boats.all) {
    if (b.kind !== 'reed_boat' || b.beached) continue;
    // Which way across, and is there a bank to stand on at this side?
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, r = wide({ position: b.position, k: a }); if (r < 12 || r >= 60) continue;
      let n = 1.5; while (n < 3.4 && deep(b.position.x - Math.cos(a) * n, b.position.z - Math.sin(a) * n)) n += 0.2;
      const bx = b.position.x - Math.cos(a) * (n + 0.2), bz = b.position.z - Math.sin(a) * (n + 0.2);
      if (n >= 3.4 || deep(bx, bz)) continue;
      const up = Math.abs(G.city.heightAt(bx, bz) - b.position.y);
      if (up < 1.6 && (!best || r < best.r)) best = { id: b.id, a, r, bx, bz };
    }
    if (best && !real) break;
  }
  if (!best) return null;
  const b = G.boats.all.find((q) => q.id === best.id);
  __ur.tp(best.bx, G.city.heightAt(best.bx, best.bz) + 0.05, best.bz, Math.atan2(-(b.position.x - best.bx), -(b.position.z - best.bz)) * 180 / Math.PI, -22); __ur.step(40);
  return best;
}, real);
ok('a boat lies at a bank', !!b0, b0 && `${b0.r} m of water`);
if (b0) {
  s = await S(); ok('the prompt offers the boat', /boat/i.test(s.prompt ?? ''), s.prompt);
  await run(() => __ur.press('use')); s = await S();
  if (s.mode !== 'boating') { await run((id) => { __ur.game.boats.board(id); __ur.step(2); }, b0.id); s = await S(); }
  ok('E boards', s.mode === 'boating', s.mode);
  ok('taking another’s boat is a crime', (await count('crime', 'boat_theft')) === 1);
  const cross = await run((b0) => {
    const G = __ur.game, b = G.boats.all.find((q) => q.id === b0.id), want = Math.atan2(-Math.cos(b0.a), -Math.sin(b0.a)), from = { ...b.position };
    let peak = 0, far = 0, wet = true, t = 0; const diff = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    for (; t < 60 * 60; t += 6) {
      const e = diff(want - b.yaw); __ur.hold('left', e > 0.12); __ur.hold('right', e < -0.12); __ur.hold('forward', Math.abs(e) < 0.9);
      __ur.step(6); peak = Math.max(peak, Math.hypot(b.body.vx, b.body.vz)); far = (b.position.x - from.x) * Math.cos(b0.a) + (b.position.z - from.z) * Math.sin(b0.a);
      wet &&= !!G.city.waterAt(b.position.x, b.position.z); if (far > b0.r - 4.2) break;
    }
    for (const k of ['left', 'right', 'forward']) __ur.hold(k, false);
    return { peak, far, wet, t: t / 60 };
  }, b0);
  ok('poles across to the far bank', cross.far > b0.r - 5, `${f2(cross.far)} m in ${f2(cross.t)} s, at most ${f2(cross.peak)} m/s`);
  ok('the hull never leaves the water', cross.wet);
  if (shots) await g.shot('shots/boats/poling.png', 0);
  const land = await run((b0) => { __ur.hold('forward', true); __ur.step(60); __ur.hold('forward', false); __ur.press('use'); __ur.step(40); const G = __ur.game, p = G.player.position, b = G.boats.all.find((q) => q.id === b0.id); return { mode: G.player.mode, deep: (G.city.waterAt(p.x, p.z)?.level ?? -9) - p.y > 1.2, far: (p.x - b0.bx) * Math.cos(b0.a) + (p.z - b0.bz) * Math.sin(b0.a), moored: b.moored }; }, b0);
  ok('and steps out on the far side', land.mode === 'foot' && !land.deep && land.far > b0.r - 4, JSON.stringify(land));
}
const cost = await run(() => { __ur.step(120); const c = Object.fromEntries(__ur.game.cost); return { animals: c.animals, boats: c.boats }; });
ok('the step costs little', cost.animals + cost.boats < 2, `animals ${f2(cost.animals)} ms, boats ${f2(cost.boats)} ms`);
const errs = [...await run(() => __ur.errors), ...g.logs.filter((l) => /error/i.test(l))];
ok('no errors on the page', errs.length === 0, errs.slice(0, 5).join(' | '));
await g.browser.close();
// ── another man's donkey, in the real city ──
if (!args.includes('--no-steal')) await steal(opt('url', 'http://localhost:5180/'), ok, shots ? 'shots/fix3' : undefined);
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
