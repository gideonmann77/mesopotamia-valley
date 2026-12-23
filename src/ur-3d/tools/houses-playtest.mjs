// Can one really climb, cross, drop into and walk through the houses? Drives the player over the real city.
//   node tools/houses-playtest.mjs [--url http://localhost:5180/] [--n 24] [--only up,ladder,court,door,stair,party,lane]
// Each line gives how many of the sampled places worked; exit code 0 only if every share is met.
import { chromium } from 'playwright';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const url = new URL(opt('url', 'http://localhost:5180/')), N = Number(opt('n', 24)), only = opt('only');
url.searchParams.set('tool', '1'); url.searchParams.set('quality', 'low'); url.searchParams.set('only', 'city,houses,player');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await page.goto(url.href);
await page.waitForFunction(() => (window.__ur && window.__ur.ready) || window.__bootError, null, { timeout: 240000 });
await page.evaluate((N) => { window.N = N;
  const u = __ur, g = u.game, P = () => g.player, c = g.city, H = g.houses, K = ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'crouch', 'use'];
  const t = (window.t = {
    let() { for (const k of K) u.hold(k, false); },
    at(x, y, z) { t.let(); P().health = 100; if (P().mode === 'down') P().setMode('foot'); u.tp(x, y, z, 0, 0); u.step(8); },
    face(x, z) { const p = P().position; P().yaw = Math.atan2(-(x - p.x), -(z - p.z)); },
    // Walk by way of points; true when all were reached.
    walk(pts, { sprint = false, reach = 0.35, limit = 420, hop = false } = {}) {
      for (const [i, [x, z]] of pts.entries()) {
        let n = 0; const L = () => Math.hypot(x - P().position.x, z - P().position.z);
        while (L() > reach) { if (n++ > limit) { t.let(); return `stuck before ${i + 1} of ${pts.length}, ${L().toFixed(2)} m off, y ${P().position.y.toFixed(2)}`; } t.face(x, z); u.hold('forward', true); u.hold('sprint', sprint); if (hop && n % 80 === 60) u.press('jump'); u.step(1); }
      }
      t.let(); return true;
    },
    until(f, n) { for (let i = 0; i < n; i++) { if (f()) return true; u.step(1); } return f(); },
    pick(l, n = N) { const o = []; for (let i = 0; i < n && i < l.length; i++) o.push(l[Math.floor(((i + 0.5) * l.length) / Math.min(n, l.length))]); return [...new Set(o)]; },
    all: c.plan.buildings.map((b) => H.designOf(b.id)).filter(Boolean), w: (h, x, z) => [h.f.wx(x, z), h.f.wz(x, z)],
    nx: [0, 1, 0, -1], nz: [-1, 0, 1, 0],
  });
}, N);
let failed = 0;
const tests = {
  // From the street, a running jump at a one-storey front takes him over the parapet onto the roof.
  up: [0.85, () => {
    const list = []; for (const h of t.all) { if (h.b.storeys !== 1 || ['ruin', 'reed_hut'].includes(h.b.kind)) continue; for (let s = 0; s < 4; s++) for (const g of h.segs[s]) { if (g.nb || g.b - g.a < 3) continue; const m = (g.a + g.b) / 2, e = (s % 2 ? h.b.hx : h.b.hz) * (s === 1 || s === 2 ? 1 : -1), off = (d) => (s % 2 ? [e + t.nx[s] * d, m] : [m, e + t.nz[s] * d]), [x, z] = t.w(h, ...off(1.8)), y = __ur.game.city.heightAt(x, z); if (__ur.game.city.buildingAt(x, z) >= 0 || h.b.baseY + h.H - y > 3.45 || h.doors.some((d) => d.side === s && Math.abs(d.mid - m) < 1) || h.ladders.some((l) => l.side === s && Math.abs(l.mid - m) < 1) || h.hatch) continue; list.push({ h, x, z, y, to: t.w(h, ...off(-2)) }); break; } }
    return t.pick(list).map(({ h, x, z, y, to }) => { t.at(x, y + 0.1, z); t.face(...to); __ur.hold('forward', true); __ur.step(8); __ur.press('jump'); const ok = t.until(() => __ur.game.player.grounded && __ur.game.player.position.y > h.b.baseY + h.H - 0.1, 200); t.let(); return ok || `${h.b.id} wall ${(h.b.baseY + h.H - y).toFixed(2)} got ${(__ur.game.player.position.y - y).toFixed(2)}`; });
  }],
  // The ladders, trunks, stacks and stairs from the street.
  ladder: [0.9, () => {
    const list = []; for (const h of t.all) for (const l of h.ladders) { const e = l.side % 2 ? h.b.hx : h.b.hz; if (Math.abs(Math.abs(l.at) - e) < 0.05 && l.y0 < 2) list.push({ h, l }); }
    return t.pick(list).map(({ h, l }) => { const o = (d) => (l.side % 2 ? [l.at + t.nx[l.side] * d, l.mid] : [l.mid, l.at + t.nz[l.side] * d]), [x, z] = t.w(h, ...o(1.1)); t.at(x, __ur.game.city.topAt(x, z) + 0.1, z); t.face(...t.w(h, ...o(-3))); __ur.hold('forward', true); const ok = t.until(() => __ur.game.player.grounded && __ur.game.player.position.y > h.b.baseY + Math.min(h.H, l.y1) - 0.6, 420); t.let(); return ok || `${h.b.id} ${l.kind} ${l.y0.toFixed(1)}..${l.y1.toFixed(1)} got ${(__ur.game.player.position.y - h.b.baseY).toFixed(2)} ${__ur.game.player.mode}`; });
  }],
  // Off the roof into the court, unhurt by the geometry, and out again by the ladder or by jump and mantle.
  court: [0.9, () => {
    const list = t.all.filter((h) => h.court && h.b.kind !== 'ruin' && h.court.x1 - h.court.x0 > 1.8 && h.court.z1 - h.court.z0 > 1.8);
    return t.pick(list).map((h) => {
      const k = h.court, l = h.ladders.find((q) => q.y0 === 0 && q.at > -Math.max(h.b.hx, h.b.hz)), up = h.b.baseY + h.H, m = [(k.x0 + k.x1) / 2, (k.z0 + k.z1) / 2];
      const [x, z] = t.w(h, k.x0 + 0.45, k.z0 + 0.45); t.at(x, up + 0.3, z); if (!t.until(() => __ur.game.player.grounded, 200)) return `${h.b.id} never landed`;
      const y = __ur.game.player.position.y - h.b.baseY; if (y > 1.3 || y < -0.1) return `${h.b.id} landed at ${y.toFixed(2)}`;
      __ur.game.player.health = 100; __ur.step(60); if (__ur.game.player.mode === 'down') __ur.game.player.setMode('foot');
      let ok = false;
      if (l && l.y0 === 0 && Math.abs(l.at) < Math.max(h.b.hx, h.b.hz) - 0.5) {
        const o = (d) => (l.side % 2 ? [l.at + t.nx[l.side] * d, l.mid] : [l.mid, l.at + t.nz[l.side] * d]); t.at(...((q) => [q[0], h.b.baseY + 0.1, q[1]])(t.w(h, ...o(0.75)))); t.face(...t.w(h, ...o(-4))); __ur.hold('forward', true); ok = t.until(() => __ur.game.player.grounded && __ur.game.player.position.y > up - 0.1, 420); t.let(); return ok || `${h.b.id} ladder in court ${h.H.toFixed(2)} got ${(__ur.game.player.position.y - h.b.baseY).toFixed(2)} ${__ur.game.player.mode}`;
      }
      for (let s = 0; s < 4 && !ok; s++) { t.at(...((q) => [q[0], h.b.baseY + 0.1, q[1]])(t.w(h, ...m))); t.face(...t.w(h, m[0] + t.nx[s] * 9 + 0.9 * (s % 2 ? 0 : 1), m[1] + t.nz[s] * 9 + 0.9 * (s % 2))); __ur.hold('forward', true); __ur.step(8); __ur.press('jump'); ok = t.until(() => __ur.game.player.grounded && __ur.game.player.position.y > up - 0.1, 150); t.let(); }
      return ok || `${h.b.id} court without ladder ${h.H.toFixed(2)}, no way out`;
    });
  }],
  // In at the street door, through the lobby and its offset inner door, to the court.
  door: [0.95, () => {
    const list = t.all.filter((h) => h.walk && h.court && h.b.kind !== 'ruin' && h.rooms.some((r) => r.kind === 'lobby'));
    return t.pick(list, N2()).map((h) => {
      const d = h.doors[0], e = (d.side % 2 ? h.b.hx : h.b.hz) * (d.side === 1 || d.side === 2 ? 1 : -1), o = (q, m = d.mid) => (d.side % 2 ? [e + t.nx[d.side] * q, m] : [m, e + t.nz[d.side] * q]);
      const L = h.rooms.find((r) => r.kind === 'lobby'), C = h.rooms.find((r) => r.kind === 'court'), Q = h.rooms.find((r) => r.kind === 'pass' && (d.side % 2 ? (Math.abs(r.x0 - L.x1) < 0.01 && Math.abs(r.x1 - C.x0) < 0.01) || (Math.abs(r.x1 - L.x0) < 0.01 && Math.abs(r.x0 - C.x1) < 0.01) : (Math.abs(r.z0 - L.z1) < 0.01 && Math.abs(r.z1 - C.z0) < 0.01) || (Math.abs(r.z1 - L.z0) < 0.01 && Math.abs(r.z0 - C.z1) < 0.01)));
      if (!Q) return `${h.b.id} no inner door`;
      const mid = (r) => [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2], lm = mid(L), qm = mid(Q), A = d.side % 2 ? [lm[0], d.mid] : [d.mid, lm[1]], B = d.side % 2 ? [lm[0], qm[1]] : [qm[0], lm[1]];
      const cm = d.side % 2 ? [qm[0] + (mid(C)[0] > qm[0] ? 0.75 : -0.75), qm[1]] : [qm[0], qm[1] + (mid(C)[1] > qm[1] ? 0.75 : -0.75)];
      const [x, z] = t.w(h, ...o(1.3)); t.at(x, __ur.game.city.topAt(x, z) + 0.1, z);
      const r = t.walk([o(0.2), A, B, qm, cm].map((q) => t.w(h, ...q)), { reach: 0.22 }); return r === true || `${h.b.id} ${h.b.kind} ${r}`;
    });
    function N2() { return 40; }
  }],
  // Up the stair inside, to the roof.
  stair: [0.95, () => {
    const list = []; for (const h of t.all) for (const r of h.ramps) if (r.y1 - r.y0 > 2 && h.b.kind !== 'ruin') list.push({ h, r });
    return t.pick(list).map(({ h, r }) => { const L = Math.hypot(r.x1 - r.x0, r.z1 - r.z0), d = [(r.x1 - r.x0) / L, (r.z1 - r.z0) / L], [x, z] = t.w(h, r.x0 - d[0] * 0.55, r.z0 - d[1] * 0.55); t.at(x, h.b.baseY + r.y0 + 0.1, z); const w = t.walk([[r.x0 + d[0] * 0.5, r.z0 + d[1] * 0.5], [r.x1 - d[0] * 0.2, r.z1 - d[1] * 0.2]].map((q) => t.w(h, ...q)), { reach: 0.3 }), y = __ur.game.player.position.y - h.b.baseY; return (w === true && y > h.H - 0.35) || `${h.b.id} ${h.b.kind} ${w} y ${y.toFixed(2)} of ${h.H.toFixed(2)}`; });
  }],
  // Over the party wall from one roof to the next.
  party: [0.95, () => {
    const list = []; for (const h of t.all) { if (h.b.kind === 'ruin' || h.b.kind === 'reed_hut') continue; for (let s = 1; s < 3; s++) for (const g of h.segs[s]) if (g.nb && !g.nb.ruined && g.nb.kind !== 'ruin' && Math.abs(g.top - h.H) < 1.2 && g.b - g.a > 3) { const m = (g.a + g.b) / 2, e = s === 1 ? h.b.hx : h.b.hz, o = (d) => (s === 1 ? [e + d, m] : [m, e + d]), a = t.w(h, ...o(-1)), b = t.w(h, ...o(1)), n = __ur.game.city; if (Math.abs(n.topAt(...a) - h.b.baseY - h.H) < 0.05 && Math.abs(n.topAt(...b) - g.nb.baseY - g.nb.height) < 0.05) { list.push({ h, a, b, y: n.topAt(...b) }); break; } } }
    return t.pick(list).map(({ h, a, b, y }) => { t.at(a[0], h.b.baseY + h.H + 0.1, a[1]); t.face(...b); __ur.hold('forward', true); __ur.hold('sprint', true); __ur.press('jump'); const d = [b[0] - a[0], b[1] - a[1]], ok = t.until(() => { const p = __ur.game.player.position; return (p.x - a[0]) * d[0] + (p.z - a[1]) * d[1] > 1.5 * 2 && p.y > y - 0.15; }, 160); t.let(); return ok || `${h.b.id} to roof ${(y - h.b.baseY - h.H).toFixed(2)}: got ${(__ur.game.player.position.y - y).toFixed(2)}`; });
  }],
  // A running jump over the lane to the roofs across.
  lane: [0.85, () => {
    const list = [], n = __ur.game.city; for (const h of t.all) { if (h.b.kind === 'ruin' || h.b.kind === 'reed_hut') continue; for (let s = 0; s < 4; s++) for (const g of h.segs[s]) { if (g.nb || g.b - g.a < 2.4) continue; const m = (g.a + g.b) / 2, e = (s % 2 ? h.b.hx : h.b.hz) * (s === 1 || s === 2 ? 1 : -1), o = (d) => t.w(h, ...(s % 2 ? [e + t.nx[s] * d, m] : [m, e + t.nz[s] * d])), Y = h.b.baseY + h.H; for (let w = 1.8; w < 3.1; w += 0.2) { const i = n.buildingAt(...o(w + 0.3)); if (i < 0) continue; const b = n.plan.buildings[i], y = b.baseY + b.height; if (!b.ruined && n.buildingAt(...o(w - 0.5)) < 0 && Math.abs(y - Y) < 0.6 && [-1, -2, -3, -4].every((d) => Math.abs(n.topAt(...o(d)) - Y) < 0.05) && Math.abs(n.topAt(...o(w + 1.5)) - y) < 0.05 && !h.parapets.some((p) => p.side === s && p.a < m + 0.5 && p.b > m - 0.5 && p.y1 - h.H > 0.62)) list.push({ h, o, w, y, Y }); break; } break; } }
    return t.pick(list).map(({ h, o, w, y, Y }) => { const a = o(-4); t.at(a[0], Y + 0.1, a[1]); t.face(...o(9)); __ur.hold('forward', true); __ur.hold('sprint', true); const D = () => { const p = __ur.game.player.position, z = o(0), q = o(1); return (p.x - z[0]) * (q[0] - z[0]) + (p.z - z[1]) * (q[1] - z[1]); }; let hop = 0; const ok = t.until(() => { if (!hop && D() > -1.5) { __ur.press('jump'); hop = 1; } else if (hop === 1 && __ur.game.player.grounded && D() > -0.75) { __ur.press('jump'); hop = 2; } return D() > w + 0.3 && __ur.game.player.grounded && __ur.game.player.position.y > y - 0.15; }, 260); t.let(); return ok || `${h.b.id} lane ${w.toFixed(1)} rise ${(y - Y).toFixed(2)}: at ${D().toFixed(1)}, y ${(__ur.game.player.position.y - y).toFixed(2)}`; });
  }],
};
for (const [name, [share, f]] of Object.entries(tests)) {
  if (only && !only.split(',').includes(name)) continue;
  const r = await page.evaluate(`(${f})()`), ok = r.filter((q) => q === true).length, pass = r.length > 0 && ok / r.length >= share; if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${ok} of ${r.length}`); for (const q of r.filter((v) => v !== true).slice(0, 8)) console.log('      ', q);
}
await browser.close(); process.exit(failed ? 1 : 0);
