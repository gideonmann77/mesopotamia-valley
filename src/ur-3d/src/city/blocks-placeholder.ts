import * as THREE from 'three';
import { Layer, type Building, type Game, type Surface } from '../core/api';
import type { City } from './queries';

/**
 * Plain boxes for every building and the wall, so the world can be played before the real
 * builders (src/city/build/) exist. Switch off when they land.
 */
export const PLACEHOLDER_BUILDINGS = true;

const TINT: Partial<Record<Building['kind'], number>> = {
  chapel: 0xf2d6c8, tavern: 0xf4dcc4, shop: 0xf8e8cc, temple: 0xead2b6, ziggurat: 0xd9a583, storehouse: 0xe2d2bc, ruin: 0xc4bcae, workshop: 0xead2b8, reed_hut: 0xf4e8b8, hut: 0xf0e0c0, gatehouse: 0xd8c4a4, barracks: 0xdcc6b4, school: 0xfff6e4,
};

interface Box { x: number; z: number; hx: number; hz: number; rot: number; y0: number; y1: number; tint: number; shade: number; owner: number; handle: number }
/** Owner of the stand-in wall's boxes; buildings own theirs by id. */
const WALL_OWNER = -1;

/** The stand-ins, kept box by box so that each building can be taken away on its own. */
export class Placeholders {
  readonly group = new THREE.Group();
  private cells = new Map<string, { boxes: Box[]; mesh: THREE.Mesh | null }>();

  constructor(private game: Game, city: City) {
    this.group.name = 'city:placeholders';
    layBoxes(city, (box, tag) => {
      const handle = game.physics.addStaticBox({ x: box.x, y: (box.y0 + box.y1) / 2, z: box.z }, { x: box.hx, y: (box.y1 - box.y0) / 2, z: box.hz }, box.rot, { layer: Layer.World, ...tag });
      const key = `${Math.floor(box.x / 128)},${Math.floor(box.z / 128)}`;
      let c = this.cells.get(key); if (!c) this.cells.set(key, (c = { boxes: [], mesh: null }));
      c.boxes.push({ ...box, handle });
    });
    for (const c of this.cells.values()) this.draw(c);
    game.scene.add(this.group);
  }

  /** Remove the boxes whose owner is accepted, redrawing only the cells that held any. */
  release(gone: (owner: number) => boolean) {
    for (const [key, c] of this.cells) {
      const keep: Box[] = [];
      for (const b of c.boxes) if (gone(b.owner)) this.game.physics.removeStatic(b.handle); else keep.push(b);
      if (keep.length === c.boxes.length) continue;
      c.boxes = keep; this.draw(c);
      if (!keep.length) this.cells.delete(key);
    }
  }
  releaseWall() { this.release((o) => o === WALL_OWNER); }

  private draw(c: { boxes: Box[]; mesh: THREE.Mesh | null }) {
    if (c.mesh) { c.mesh.removeFromParent(); c.mesh.geometry.dispose(); c.mesh = null; }
    if (!c.boxes.length) return;
    const pos: number[] = [], nor: number[] = [], col: number[] = [], ix: number[] = [], color = new THREE.Color();
    for (const { x, z, hx, hz, rot, y0, y1, tint, shade } of c.boxes) {
      const cs = Math.cos(rot), s = Math.sin(rot), P = (ox: number, oz: number) => [x + ox * cs + oz * s, z - ox * s + oz * cs] as const;
      const k = [P(-hx, -hz), P(hx, -hz), P(hx, hz), P(-hx, hz)], N = [[-s, -cs], [cs, -s], [s, cs], [-cs, s]];
      color.set(tint).multiplyScalar(shade);
      const face = (v: number[][], n: number[], f: number) => {
        const o = pos.length / 3;
        for (const q of v) { pos.push(q[0]!, q[1]!, q[2]!); nor.push(n[0]!, n[1]!, n[2]!); col.push(color.r * f, color.g * f, color.b * f); }
        ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
      };
      for (let i = 0; i < 4; i++) { const p = k[i]!, q = k[(i + 1) % 4]!; face([[q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]]], [N[i]![0]!, 0, N[i]![1]!], 1); }
      face([[k[0]![0], y1, k[0]![1]], [k[3]![0], y1, k[3]![1]], [k[2]![0], y1, k[2]![1]], [k[1]![0], y1, k[1]![1]]], [0, 1, 0], 0.93);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, this.game.look.material('plaster')); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
    this.group.add(m); c.mesh = m;
  }
}

function layBoxes(city: City, put: (b: Omit<Box, 'handle'>, tag: { building?: number; part: string; surface: Surface }) => void) {
  const box = (x: number, z: number, hx: number, hz: number, rot: number, y0: number, y1: number, tint: number, shade: number, tag: { building?: number; part: string; surface: Surface }) =>
    put({ x, z, hx, hz, rot, y0, y1, tint, shade, owner: tag.building ?? WALL_OWNER }, tag);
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
  for (const w of city.wallRuns) {
    const L = Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z), n = Math.max(1, Math.round(L / 5)), rot = -Math.atan2(w.b.z - w.a.z, w.b.x - w.a.x);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = w.a.x + (w.b.x - w.a.x) * t, z = w.a.z + (w.b.z - w.a.z) * t, y = city.ground.height(x, z);
      box(x, z, L / n / 2 + 0.05, w.thickness / 2, rot, y - 1, y + w.height, 0xf0dfc4, 0.95, { part: 'city_wall', surface: 'mudbrick' });
    }
  }
}
