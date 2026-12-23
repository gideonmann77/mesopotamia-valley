import * as THREE from 'three';
import { Layer, type Building, type Game, type Surface } from '../core/api';
import type { City } from './queries';

/**
 * Plain boxes for every building and the wall, so the world can be played before the real
 * builders (src/city/build/) exist. Switch off when they land.
 */
export const PLACEHOLDER_BUILDINGS = true;

const TINT: Partial<Record<Building['kind'], number>> = {
  chapel: 0xd98a78, tavern: 0xd9a27c, shop: 0xe2c08a, temple: 0xd6a27a, ziggurat: 0xc07a52, storehouse: 0xc2a582, ruin: 0x9c9284, workshop: 0xc79a70, reed_hut: 0xd8c67c, hut: 0xcdb68a, gatehouse: 0xb99a72, barracks: 0xb08a72, school: 0xe8dcc0,
};

export function buildPlaceholders(game: Game, city: City): THREE.Group {
  const group = new THREE.Group(); group.name = 'city:placeholders';
  interface Bin { pos: number[]; nor: number[]; col: number[]; ix: number[] }
  const bins = new Map<string, Bin>(), color = new THREE.Color();
  const box = (x: number, z: number, hx: number, hz: number, rot: number, y0: number, y1: number, tint: number, shade: number, tag: { building?: number; part: string; surface: Surface }) => {
    const key = `${Math.floor(x / 128)},${Math.floor(z / 128)}`;
    let b = bins.get(key); if (!b) bins.set(key, (b = { pos: [], nor: [], col: [], ix: [] }));
    const c = Math.cos(rot), s = Math.sin(rot), P = (ox: number, oz: number) => [x + ox * c + oz * s, z - ox * s + oz * c] as const;
    const k = [P(-hx, -hz), P(hx, -hz), P(hx, hz), P(-hx, hz)];
    color.set(tint).multiplyScalar(shade);
    const face = (v: number[][], n: number[], f: number) => {
      const o = b!.pos.length / 3;
      for (const q of v) { b!.pos.push(q[0]!, q[1]!, q[2]!); b!.nor.push(n[0]!, n[1]!, n[2]!); b!.col.push(color.r * f, color.g * f, color.b * f); }
      b!.ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
    const N = [[-s, -c], [c, -s], [s, c], [-c, s]];
    for (let i = 0; i < 4; i++) { const p = k[i]!, q = k[(i + 1) % 4]!; face([[q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]]], [N[i]![0]!, 0, N[i]![1]!], 1); }
    face([[k[0]![0], y1, k[0]![1]], [k[3]![0], y1, k[3]![1]], [k[2]![0], y1, k[2]![1]], [k[1]![0], y1, k[1]![1]]], [0, 1, 0], 0.93);
    game.physics.addStaticBox({ x, y: (y0 + y1) / 2, z }, { x: hx, y: (y1 - y0) / 2, z: hz }, rot, { layer: Layer.World, ...tag });
  };
  for (const b of city.plan.buildings) {
    const tint = TINT[b.kind] ?? 0xffffff, shade = 0.88 + ((b.seed >>> 4) % 100) / 420, y0 = b.baseY - 1.6, y1 = b.baseY + b.height;
    const tag = { building: b.id, part: 'wall', surface: (b.kind === 'ziggurat' ? 'bakedbrick' : 'mudbrick') as Surface };
    const at = (ox: number, oz: number, hx: number, hz: number, lo: number, hi: number) => { const c = Math.cos(b.rot), s = Math.sin(b.rot); box(b.x + ox * c + oz * s, b.z - ox * s + oz * c, hx, hz, b.rot, lo, hi, tint, shade, tag); };
    if (b.kind === 'ziggurat') { at(0, 0, b.hx, b.hz, y0, b.baseY + 11); at(0, 0, 18, 13, b.baseY + 11, b.baseY + 16.7); at(0, 0, 10, 5.5, b.baseY + 16.7, b.baseY + 19.6); at(0, 0, 4, 3, b.baseY + 19.6, b.baseY + 24.6); continue; }
    if (b.name === 'The Gate of Nanna') { for (const s of [-1, 1]) at(s * (b.hx + 2) / 2, 0, (b.hx - 2) / 2, b.hz, y0 - 2, y1); continue; }
    if (b.court && b.block === undefined) {
      // Monuments and farms: a ring about the open court, left open at the doors.
      const { ox, oz, hx, hz } = b.court, gap = b.doors[0]!;
      const l = (gx: number, gz: number) => { const c = Math.cos(b.rot), s = Math.sin(b.rot); return { x: (gx - b.x) * c - (gz - b.z) * s, z: (gx - b.x) * s + (gz - b.z) * c }; }, d = l(gap.x, gap.z), w = gap.width / 2;
      const side = (x0: number, x1: number, z0: number, z1: number) => { if (x1 - x0 > 0.05 && z1 - z0 > 0.05) at((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, y0, y1); };
      const onV = Math.abs(Math.abs(d.z) - b.hz) < 0.05;
      const cut = (x0: number, x1: number, z0: number, z1: number) => {
        if (onV && d.z > z0 - 0.1 && d.z < z1 + 0.1 && d.x > x0 && d.x < x1) { side(x0, d.x - w, z0, z1); side(d.x + w, x1, z0, z1); }
        else if (!onV && d.x > x0 - 0.1 && d.x < x1 + 0.1 && d.z > z0 && d.z < z1) { side(x0, x1, z0, d.z - w); side(x0, x1, d.z + w, z1); } else side(x0, x1, z0, z1);
      };
      if (onV) { cut(-b.hx, b.hx, -b.hz, oz - hz); cut(-b.hx, b.hx, oz + hz, b.hz); side(-b.hx, ox - hx, oz - hz, oz + hz); side(ox + hx, b.hx, oz - hz, oz + hz); }
      else { cut(-b.hx, ox - hx, -b.hz, b.hz); cut(ox + hx, b.hx, -b.hz, b.hz); side(ox - hx, ox + hx, -b.hz, oz - hz); side(ox - hx, ox + hx, oz + hz, b.hz); }
      continue;
    }
    at(0, 0, b.hx, b.hz, y0, y1);
    if (b.loft) at(b.loft.ox, b.loft.oz, b.loft.hx, b.loft.hz, y1, y1 + b.loft.height);
  }
  // Warad-Sîn's wall on the crest, open at gates, breaches and water.
  const { line, gates, breaches } = city.plan.wall;
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length]!, L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.round(L / 5), rot = -Math.atan2(b.z - a.z, b.x - a.x);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (gates.some((g) => Math.hypot(g.x - x, g.z - z) < g.width / 2 + (g.id === 'great_gate' ? 9 : 3)) || breaches.some((g) => Math.hypot(g.x - x, g.z - z) < g.width / 2 + 2)) continue;
      const y = city.ground.height(x, z);
      box(x, z, L / n / 2 + 0.05, 1.75, rot, y - 1, y + 5, 0xd8c09a, 0.95, { part: 'city_wall', surface: 'mudbrick' });
    }
  });
  const material = game.look.material('plaster');
  for (const b of bins.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3)); g.setIndex(b.ix);
    const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
    group.add(m);
  }
  game.scene.add(group);
  return group;
}
