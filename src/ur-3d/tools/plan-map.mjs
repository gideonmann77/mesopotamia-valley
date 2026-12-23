// Draw the city plan from above, to look at and judge (docs/v2/city.md).
//   node tools/plan-map.mjs [--seed 1740] [--out shots/city/plan.svg] [--view x0,z0,x1,z1] [--png] [--width 1600]
// Writes the SVG and prints the plan's numbers; --png also renders a picture beside it.
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const out = opt('out', 'shots/city/plan.svg'), seed = Number(opt('seed', '1740'));
const [x0, z0, x1, z1] = opt('view', '-420,-560,860,900').split(',').map(Number);
const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { generatePlan, terrainOf } = await vite.ssrLoadModule('/src/city/plan/index.ts');
generatePlan(seed + 1);
const t0 = performance.now(), plan = generatePlan(seed), ms = performance.now() - t0, ground = terrainOf(plan);
await vite.close();

const f = (v) => v.toFixed(1), poly = (o) => o.map((q) => `${f(q.x)},${f(q.z)}`).join(' ');
const COL = { house: '#c9ac7c', big_house: '#d8bd8c', shop: '#d98f4a', tavern: '#b8432f', chapel: '#8e4b9e', school: '#3f7fb0', bakery: '#e0b040', storehouse: '#8a6f4a', workshop: '#a5673f', ruin: '#8d8778',
  barracks: '#6b3030', gatehouse: '#5b4636', temple: '#b5623c', ziggurat: '#93401f', hut: '#b99b62', reed_hut: '#b7b04e', wall_segment: '#a08a6a' };
const s = [];
s.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${z0} ${x1 - x0} ${z1 - z0}" font-family="sans-serif">`);
s.push(`<rect x="${x0}" y="${z0}" width="${x1 - x0}" height="${z1 - z0}" fill="#cdbb8b"/>`);
// Ground, shaded from the north-west.
const st = Math.max(4, Math.round((x1 - x0) / 220));
for (let z = z0; z < z1; z += st) for (let x = x0; x < x1; x += st) {
  const h = ground.height(x, z), d = ground.height(x + 2, z + 2) - ground.height(x - 2, z - 2);
  if (h < -0.8) { s.push(`<rect x="${x}" y="${z}" width="${st}" height="${st}" fill="#5f9094"/>`); continue; }
  const l = Math.max(18, Math.min(88, 58 + h * 2.2 - d * 9));
  s.push(`<rect x="${x}" y="${z}" width="${st + 0.3}" height="${st + 0.3}" fill="hsl(38 34% ${l.toFixed(0)}%)"/>`);
}
for (const w of plan.water) s.push(`<polygon points="${poly(w.outline)}" fill="#4f8a92" fill-opacity=".35" stroke="#2f5f66" stroke-width=".6"/>`);
if (args.includes('--districts')) for (const d of plan.districts) s.push(`<polygon points="${poly(d.outline)}" fill="none" stroke="#c0f" stroke-width="2"/>`);
const KC = { processional: '#fff3cf', street: '#f3e2b4', lane: '#e9d6a6', quay: '#cfe0c0', path: '#b39d6a', bridge: '#6a3f1e', gate: '#ff5a36', stair: '#ffb347', causeway: '#aaa' };
for (const e of plan.edges) { const a = plan.nodes[e.a], b = plan.nodes[e.b]; s.push(`<line x1="${f(a.x)}" y1="${f(a.z)}" x2="${f(b.x)}" y2="${f(b.z)}" stroke="${KC[e.kind]}" stroke-width="${e.width}" stroke-linecap="round"/>`); }
for (const b of plan.buildings) {
  const c = Math.cos(b.rot), n = Math.sin(b.rot), at = (ox, oz) => `${f(b.x + ox * c + oz * n)},${f(b.z - ox * n + oz * c)}`;
  const box = (ox, oz, hx, hz) => [at(ox - hx, oz - hz), at(ox + hx, oz - hz), at(ox + hx, oz + hz), at(ox - hx, oz + hz)].join(' ');
  s.push(`<polygon points="${box(0, 0, b.hx, b.hz)}" fill="${COL[b.kind] ?? '#f0f'}" stroke="${b.place ? '#000' : '#6b5640'}" stroke-width="${b.place ? 0.8 : 0.35}"/>`);
  if (b.court) s.push(`<polygon points="${box(b.court.ox, b.court.oz, b.court.hx, b.court.hz)}" fill="#7d6748"/>`);
  if (b.loft) s.push(`<polygon points="${box(b.loft.ox, b.loft.oz, b.loft.hx, b.loft.hz)}" fill="#efdcae"/>`);
  for (const d of b.doors) s.push(`<circle cx="${f(d.x)}" cy="${f(d.z)}" r=".7" fill="#301"/>`);
}
const AC = { tree: '#4f6b3a', stall: '#e0562b', well: '#2060d0', ladder: '#000', mooring: '#123', hitch: '#705', oven: '#f80', fire: '#f30', gate_post: '#900', shrine: '#a0f' };
for (const a of plan.anchors) if (AC[a.kind]) s.push(`<circle cx="${f(a.x)}" cy="${f(a.z)}" r="${a.kind === 'tree' ? 2.2 : 0.8}" fill="${AC[a.kind]}" fill-opacity=".8"/>`);
const L = plan.wall.line; s.push(`<polygon points="${poly(L)}" fill="none" stroke="#7a5a35" stroke-width="3.5"/>`);
for (const b of plan.wall.breaches) s.push(`<circle cx="${b.x}" cy="${b.z}" r="${b.width / 2}" fill="none" stroke="#f00" stroke-width="1.5"/>`);
s.push(`<circle cx="${plan.start.x}" cy="${plan.start.z}" r="3" fill="#0a0"/>`);
if ((x1 - x0) < 700) for (const b of plan.buildings) if (b.place && b.x > x0 && b.x < x1 && b.z > z0 && b.z < z1) s.push(`<text x="${f(b.x)}" y="${f(b.z)}" font-size="4.5" text-anchor="middle">${b.name}</text>`);
s.push('</svg>');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, s.join('\n'));

const tally = (l) => Object.fromEntries(Object.entries(l.reduce((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]));
const homes = plan.buildings.filter((b) => b.block !== undefined);
console.log(JSON.stringify({ ms: Math.round(ms), houses: homes.length, blocks: new Set(homes.map((b) => b.block)).size, nodes: plan.nodes.length, edges: plan.edges.length,
  size: tally(homes.map((b) => b.size)), storeys: tally(homes.map((b) => b.storeys + (b.loft ? '+loft' : ''))), kinds: tally(plan.buildings.map((b) => b.kind)), district: tally(homes.map((b) => b.district)),
  anchors: tally(plan.anchors.map((a) => a.kind)), start: plan.start }, null, 1));
if (args.includes('--png')) {
  const { chromium } = await import('playwright');
  const w = Number(opt('width', '1600')), h = Math.round((w * (z1 - z0)) / (x1 - x0)), br = await chromium.launch(), pg = await br.newPage({ viewport: { width: w, height: h } });
  await pg.setContent(`<body style="margin:0">${s.join('')}</body>`);
  await pg.screenshot({ path: out.replace(/\.svg$/, '.png') });
  await br.close();
}
