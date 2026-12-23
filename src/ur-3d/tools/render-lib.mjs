// Shared by tools/render-audit.mjs and tools/render-cost.mjs.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

/** Serve a built copy of the game on a free port. */
export async function serve(dir) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.png': 'image/png', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
  const server = createServer((q, r) => {
    const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = join(dir, p === '/' ? 'index.html' : p);
    if (!f.startsWith(normalize(dir)) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(r);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

/** The views, from the plan: the tour's where it has them, and some of our own. */
export function auditViews() {
  const g = window.__ur.game, c = g.city, P = c.plan, DEG = 180 / Math.PI, v = Object.fromEntries(pt.views().map((q) => [q.name, q]));
  const zig = c.landmark('ziggurat'), st = P.start, yaw = (a, b) => pt.yawTo(a, b) * DEG, on = (x, z) => ({ x, y: c.topAt(x, z), z });
  // Out in the fields, 200 to 330 m beyond the wall, with the wall and the ziggurat over it.
  const trees = P.anchors.filter((a) => a.kind === 'tree');
  let best = null;
  for (let k = 0; k < 64; k++) for (let r = 300; r < 900; r += 10) {
    const x = zig.x + Math.sin(k * Math.PI / 32) * r, z = zig.z + Math.cos(k * Math.PI / 32) * r;
    if (c.districtAt(x, z) !== 'fields' || !c.walkable(x, z)) continue;
    const d = Math.min(...P.wall.line.map((q) => Math.hypot(q.x - x, q.z - z))); if (d < 200 || d > 330) continue;
    // Few trees in the way: those in the first 200 m within 30 m of the line of sight count against it.
    const ux = (zig.x - x) / r, uz = (zig.z - z) / r, s = r / 50 + trees.filter((t) => { const f = (t.x - x) * ux + (t.z - z) * uz; return f > -5 && f < 200 && Math.abs((t.x - x) * uz - (t.z - z) * ux) < 30; }).length; if (!best || s < best.s) best = { s, x, z };
  }
  const f = best ?? { x: st.x, z: st.z }, quay = v['north-harbour'], kar = v.karum;
  const br = [...(c.bridges ?? [])].sort((a, b) => Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z) - Math.hypot(a.b.x - a.a.x, a.b.z - a.a.z))[0];
  // The roof with the most houses round it, away from home.
  const roof = P.buildings.filter((b) => b.kind === 'house' && c.districtAt(b.x, b.z) === 'old_quarter').map((b) => ({ b, n: c.buildingsNear(b.x, b.z, 60).length })).sort((a, b) => b.n - a.n)[0]?.b ?? st;
  const R = on(roof.x, roof.z), lane = v['lane-noon'];
  const bm = br && { x: (br.a.x + br.b.x) / 2, y: (br.a.y + br.b.y) / 2, z: (br.a.z + br.b.z) / 2 }, along = br && Math.atan2(br.b.x - br.a.x, br.b.z - br.a.z) * DEG;
  const z = P.buildings.find((b) => b.kind === 'ziggurat'), foot = [-44, -48, -52, -56].map((d) => pt.toWorld(z, 7, d)).find((p) => c.walkable(p.x, p.z)) ?? pt.toWorld(z, 7, -56);
  return {
    home: { ...st, yaw: yaw(st, zig), pitch: 1 }, lane, market: v['great-way'], stair: { ...foot, y: c.topAt(foot.x, foot.z), yaw: yaw(foot, zig), pitch: 13 }, harbour: quay, night: v['lane-night'],
    fields: { x: f.x, y: c.heightAt(f.x, f.z), z: f.z, yaw: yaw(f, zig), pitch: 2 },
    roofs: { x: roof.x, y: R.y + 3, z: roof.z, yaw: yaw(roof, zig) + 60, pitch: -9, hang: true }, roof: { ...st, yaw: yaw(st, zig) + 25, pitch: -28 },
    wall: { ...lane, yaw: lane.yaw + 62, pitch: 0 }, karum: kar, quaydown: { ...kar, pitch: -16 },
    bridge: bm && { ...bm, y: bm.y + 0.1, yaw: along + 90, pitch: -7 }, breach: v['rampart-breach'], marsh: v.marsh, carfax: v.carfax,
  };
}
