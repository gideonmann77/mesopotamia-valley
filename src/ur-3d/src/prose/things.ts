import * as THREE from 'three';
import type { Game, Interactable, Vec3 } from '../core/api';
import { hash32, rng } from '../core/rng';
import type { Spot } from './place';
import type { Reading, ReadingType } from './types';
import { TYPE_NAMES } from './data/readings';

const SHOW = 40, MOST = 8, REACH = 3;
type Shape = 'brick' | 'tablet' | 'stone' | 'scratch' | 'sherd';
const SHAPE: Record<ReadingType, Shape> = {
  brick: 'brick', socket: 'stone', notice: 'tablet', scratch: 'scratch', tally: 'sherd', school: 'tablet', potmark: 'sherd', letter: 'tablet', omen: 'tablet', song: 'tablet', boundary: 'stone', proverb: 'scratch', votive: 'tablet',
};
const SIZE: Record<Shape, [w: number, h: number, d: number]> = { brick: [0.36, 0.36, 0.05], tablet: [0.2, 0.26, 0.045], stone: [0.42, 0.62, 0.16], scratch: [0.8, 0.42, 0.004], sherd: [0.26, 0.2, 0.03] };

interface Lying { spot: Spot; at: THREE.Vector3 | null; mesh: THREE.Mesh | null; offered: boolean }

/** The bricks, letters and scratches themselves: only the few nearest him exist as anything to look at. */
export class Things {
  readonly lying: Lying[];
  private near: Lying[] = [];
  private geo = new Map<Shape, THREE.BufferGeometry>();
  private mat = new Map<Shape, THREE.Material>();

  constructor(private game: Game, spots: readonly Spot[], private read: (r: Reading) => void, private open: () => string | undefined) { this.lying = spots.map((spot) => ({ spot, at: null, mesh: null, offered: false })); }

  /** About once a second: bring out what is near, put away what is not. */
  refresh() {
    const p = this.game.player.position;
    const by = this.lying.map((l) => ({ l, d: Math.hypot(l.spot.x - p.x, l.spot.z - p.z) + Math.abs(l.spot.y - p.y) * 0.5 })).filter((e) => e.d < SHOW).sort((a, b) => a.d - b.d).slice(0, MOST).map((e) => e.l);
    for (const l of this.near) if (!by.includes(l)) this.putAway(l);
    for (const l of by) { if (!l.at) this.settle(l); if (l.at && !l.mesh) this.bringOut(l); }
    this.near = by;
  }
  /** The one he is looking straight at, within reading distance. */
  looked(): Lying | null {
    const { eye } = this.game.player, f = this.game.player.forward();
    let best: Lying | null = null, close = 0.982;
    for (const l of this.near) {
      if (!l.at) continue;
      const dx = l.at.x - eye.x, dy = l.at.y - eye.y, dz = l.at.z - eye.z, d = Math.hypot(dx, dy, dz);
      if (d > REACH + 0.6) continue;
      const c = (dx * f.x + dy * f.y + dz * f.z) / (d || 1);
      if (c > close) { close = c; best = l; }
    }
    return best;
  }
  private settle(l: Lying) {
    const s = l.spot, d = SIZE[SHAPE[s.reading.type]][2] / 2 + 0.004, ph = this.game.physics;
    if (s.on === 'wall') {
      const hit = ph.raycast({ x: s.x + s.nx * 1.3, y: s.y, z: s.z + s.nz * 1.3 }, { x: -s.nx, y: 0, z: -s.nz }, 3.2, 1);
      if (hit) l.at = new THREE.Vector3(hit.point.x + s.nx * d, s.y, hit.point.z + s.nz * d);
    } else {
      const hit = ph.raycast({ x: s.x, y: s.y + 1.4, z: s.z }, { x: 0, y: -1, z: 0 }, 3, 1);
      if (hit) l.at = new THREE.Vector3(s.x, hit.point.y + d, s.z);
    }
  }
  private bringOut(l: Lying) {
    const s = l.spot, shape = SHAPE[s.reading.type], m = new THREE.Mesh(this.geometry(shape), this.material(shape)), r = rng(hash32('thing', s.reading.id));
    m.position.copy(l.at!); m.receiveShadow = true;
    if (s.on === 'wall') { m.rotation.y = Math.atan2(s.nx, s.nz); m.rotateZ(r.range(-0.07, 0.07)); }
    else if (shape === 'stone') { m.rotation.y = Math.atan2(s.nx, s.nz); m.position.y += SIZE.stone[1] / 2 - 0.12; m.rotateX(-0.08); }
    else { m.rotation.set(-Math.PI / 2, 0, r.range(0, Math.PI * 2)); }
    m.name = `prose:${s.reading.type}`;
    this.game.scene.add(m); l.mesh = m;
    const at: Vec3 = { x: m.position.x, y: m.position.y, z: m.position.z };
    const it: Interactable = { id: s.reading.id, position: at, radius: REACH, aim: 11, size: 0.12, priority: -0.1, prompt: () => (this.open() === s.reading.id ? null : `Read the ${TYPE_NAMES[s.reading.type][0]}`), onUse: () => this.read(s.reading) };
    this.game.interact.add(it); l.offered = true;
  }
  private putAway(l: Lying) {
    if (l.mesh) { this.game.scene.remove(l.mesh); l.mesh = null; }
    if (l.offered) { this.game.interact.remove(l.spot.reading.id); l.offered = false; }
  }
  clear() { for (const l of this.near) this.putAway(l); this.near = []; }

  private geometry(s: Shape) {
    let g = this.geo.get(s);
    if (!g) { const [w, h, d] = SIZE[s]; g = s === 'scratch' ? new THREE.PlaneGeometry(w, h) : new THREE.BoxGeometry(w, h, d); this.geo.set(s, g); }
    return g;
  }
  private material(s: Shape) {
    let m = this.mat.get(s);
    if (!m) {
      const scratch = s === 'scratch', map = new THREE.CanvasTexture(face(s)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      m = new THREE.MeshStandardMaterial({ map, roughness: 0.95, transparent: scratch, depthWrite: !scratch, ...(scratch ? { polygonOffset: true, polygonOffsetFactor: -2 } : {}) });
      this.mat.set(s, m);
    }
    return m;
  }
}

/** Rows of wedges, not any real text: too small to read, plain enough to be seen as writing. */
function face(s: Shape): HTMLCanvasElement {
  const c = document.createElement('canvas'), [w, h] = SIZE[s]; c.width = 256; c.height = Math.round((256 * h) / w);
  const g = c.getContext('2d')!, r = rng(hash32('wedges', s));
  const ground = { brick: '#b9784f', tablet: '#d8b27f', stone: '#77736c', sherd: '#c98d5e', scratch: '' }[s], ink = { brick: '#5b2f1b', tablet: '#6b4322', stone: '#2c2a27', sherd: '#4a2714', scratch: '#4b2413' }[s];
  if (ground) { g.fillStyle = ground; g.fillRect(0, 0, c.width, c.height); for (let i = 0; i < 260; i++) { g.fillStyle = `rgb(${r.chance(0.5) ? '255 235 200' : '60 30 10'} / ${r.range(0.03, 0.09)})`; g.fillRect(r.range(0, 256), r.range(0, c.height), r.range(2, 22), r.range(1, 5)); } }
  const rows = s === 'brick' ? 6 : s === 'stone' ? 8 : s === 'scratch' ? 3 : s === 'sherd' ? 3 : 7, pad = 22, step = (c.height - pad * 2) / rows;
  g.strokeStyle = ink; g.fillStyle = ink; g.lineCap = 'round';
  if (s === 'brick') { g.lineWidth = 3; g.strokeRect(14, 14, c.width - 28, c.height - 28); }
  for (let y = 0; y < rows; y++) for (let x = pad; x < 256 - pad - 14; x += r.range(15, 26)) {
    const cy = pad + step * (y + 0.5), len = r.range(0.3, 0.72) * step, a = r.pick([0, Math.PI / 2, Math.PI / 2, Math.PI / 4]);
    g.save(); g.translate(x, cy - len / 2); g.rotate(a);
    if (s === 'scratch') { g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(len, r.range(-4, 4)); g.stroke(); } else { g.beginPath(); g.moveTo(-1, -5); g.lineTo(6, 0); g.lineTo(-1, 5); g.closePath(); g.fill(); g.lineWidth = 2.4; g.beginPath(); g.moveTo(4, 0); g.lineTo(len + 4, 0); g.stroke(); }
    g.restore();
  }
  return c;
}
