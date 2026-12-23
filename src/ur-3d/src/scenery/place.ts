import type { Anchor, Building, CityApi, StreetEdge } from '../core/api';
import { hash32, rng, type Rng } from '../core/rng';
import type { Species } from './flora';
import type { Put, Solid } from './stage';
import { Cells, dice, fieldOf, isMeadow, Site, toLocal, toWorld, type P } from './site';

/**
 * Where everything stands. Pure and repeatable: from the plan's anchors where it has them, else
 * grown from its districts, streets, waters and houses. Nothing here draws.
 */
export interface Tree { sp: 'palm' | Species; x: number; y: number; z: number; /** Palms: metres to the crown. Others: size against the model. */ h: number; k: number; yaw: number; lx: number; lz: number; t: number }
export interface Bed { x: number; y: number; z: number; yaw: number }
export interface Glow { x: number; y: number; z: number; kind: 'door' | 'court' | 'roof' | 'shrine' | 'oven' | 'fire' | 'kiln' }
export interface Smoke { x: number; y: number; z: number; when: 'always' | 'meals'; size: number }
export interface Span { a: number; b: number; at: P; length: number; rise: number; y: number }
export interface Arrangement { site: Site; trees: Tree[]; beds: Bed[]; puts: Put[]; solids: Solid[]; glows: Glow[]; smokes: Smoke[]; planks: Span[] }

const TAU = Math.PI * 2;
/** A model's front is +z; an anchor's `rot` is a facing (0 = +x). */
const face = (rot: number) => rot + Math.PI / 2;
const LIVED = new Set(['house', 'big_house', 'shop', 'workshop', 'tavern', 'school', 'bakery', 'hut']);
/** Parapets stand this high over a roof; planks and lines go over them (city.md §5: 0.4–0.78). */
export const PARAPET = 0.79;

export function arrange(city: CityApi): Arrangement { return new Arranger(city).run(); }

class Arranger {
  readonly site: Site;
  trees: Tree[] = []; beds: Bed[] = []; puts: Put[] = []; solids: Solid[] = []; glows: Glow[] = []; smokes: Smoke[] = []; planks: Span[] = [];
  private taken: { x: number; z: number; r: number }[] = []; private takenAt = new Cells(8);
  private treeAt = new Cells(8);
  /** Ground kept free of trees for work: threshing floors, the boatyard, the brick field. */
  private yards: { x: number; z: number; r: number }[] = [];
  constructor(readonly city: CityApi) { this.site = new Site(city); }

  run(): Arrangement {
    this.works(); this.anchors(); this.groves(); this.gardens(); this.lanes(); this.roofs(); this.doors(); this.heaps(); this.quays(); this.country();
    const { site, trees, beds, puts, solids, glows, smokes, planks } = this;
    return { site, trees, beds, puts, solids, glows, smokes, planks };
  }

  // ── keeping things apart ──
  private claim(x: number, z: number, r: number) { this.takenAt.put(this.taken.push({ x, z, r }) - 1, x - r, z - r, x + r, z + r); }
  private busy(x: number, z: number, r: number): boolean { let hit = false; this.takenAt.each(x, z, r, (i) => { const t = this.taken[i]!; if (Math.hypot(t.x - x, t.z - z) < t.r + r) hit = true; }); return hit; }
  /** Open, dry ground with room for a thing of radius r that blocks no way. */
  private open(x: number, z: number, r: number, clear = 1.2): boolean { return this.site.house(x, z, r) < 0 && this.site.shore(x, z) > r && this.site.passable(x, z, r, clear) && !this.busy(x, z, r); }
  private y(x: number, z: number) { return this.city.heightAt(x, z); }
  private put(model: string, x: number, z: number, rot: number, more: Partial<Put> = {}): Put { const p = { model, x, y: this.y(x, z), z, rot, ...more }; this.puts.push(p); return p; }
  /** A box in a placed thing's frame: ox to its side, oz to its front, from `lo` to `hi` above its foot. */
  private solid(p: Put, ox: number, oz: number, hx: number, hz: number, lo: number, hi: number, part: string, surface: Solid['surface'], more: Partial<Solid> = {}) {
    const q = toWorld(p, ox, oz); this.solids.push({ x: q.x, y: p.y + (lo + hi) / 2, z: q.z, hx, hy: (hi - lo) / 2, hz, rot: p.rot, part, surface, ...more });
  }

  // ── the plan's own anchors ──
  private anchors() {
    const { site, city } = this;
    for (const a of city.anchors('stall')) this.claim(a.x, a.z, 1.35);
    for (const a of city.plan.anchors) {
      const s = hash32(a.id), r = rng(s);
      switch (a.kind) {
        case 'well': this.well(a, r); break;
        case 'oven': this.oven(a, r); break;
        case 'fire': {
          if (a.district === 'karum' || site.passable(a.x, a.z, 0.5)) { const p = this.put('campfire', a.x, a.z, r() * TAU); this.solid(p, 0, 0, 0.45, 0.45, 0, 0.16, 'hearth', 'stone'); this.glows.push({ x: a.x, y: p.y + 0.3, z: a.z, kind: 'fire' }); this.smokes.push({ x: a.x, y: p.y + 0.5, z: a.z, when: 'always', size: 0.5 }); this.claim(a.x, a.z, 0.7); }
          break;
        }
        case 'hitch': { if (!site.passable(a.x, a.z, 0.1, 1.2)) break; const p = this.put('hitch', a.x, a.z, face(a.rot)); this.solid(p, 0, 0, 0.07, 0.07, 0, 1.05, 'post', 'wood'); this.claim(a.x, a.z, 0.3); break; }
        case 'mooring': this.mooring(a); break;
        case 'seat': {
          const x = a.x - Math.cos(a.rot) * 0.24, z = a.z + Math.sin(a.rot) * 0.24; if (!site.passable(x, z, 0.26) || site.shore(x, z) < 1) break;
          const p = this.put('bench', x, z, face(a.rot)); this.solid(p, 0, 0, 0.85, 0.22, 0, 0.45, 'bench', 'plaster'); this.claim(x, z, 0.6); break;
        }
        case 'game_board': if (site.passable(a.x, a.z, 0.3)) { const p = this.put('game_board', a.x, a.z, face(a.rot)); this.solid(p, 0, 0, 0.3, 0.19, 0, 0.34, 'game_board', 'mudbrick'); this.claim(a.x, a.z, 0.5); } break;
        case 'shrine': {
          if (a.what === 'stela') break;
          if (a.what === 'pedestal') { const q = this.nudge(a.x, a.z, 0.75, 3); if (q) { const p = this.put('pedestal', q.x, q.z, r() * TAU); this.solid(p, 0, 0, 0.7, 0.7, 0, 0.32, 'pedestal', 'bakedbrick'); this.solid(p, 0, 0, 0.55, 0.55, 0.32, 1.3, 'pedestal', 'bakedbrick'); this.glows.push({ x: q.x, y: p.y + 1.42, z: q.z, kind: 'shrine' }); this.claim(q.x, q.z, 1); } break; }
          const x = a.x - Math.cos(a.rot) * 0.24, z = a.z + Math.sin(a.rot) * 0.24, p = this.put('shrine', x, z, face(a.rot)); this.solid(p, 0, 0, 0.38, 0.22, 0, 0.75, 'shrine', 'mudbrick');
          const g = toWorld(p, 0.2, 0.14); this.glows.push({ x: g.x, y: p.y + 0.83, z: g.z, kind: 'shrine' }); this.claim(x, z, 0.5); break;
        }
        case 'prop_cluster': case 'work': this.work(a, r); break;
        default: break;
      }
    }
    for (const a of city.anchors('tree')) this.anchorTree(a);
  }
  /** The nearest free spot to a wanted one. */
  private nudge(x: number, z: number, r: number, far: number): P | null {
    for (let k = 0; k < 60; k++) { const d = (far * k) / 60, a = k * 2.4, q = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d }; if (this.open(q.x, q.z, r)) return q; }
    return null;
  }
  private well(a: Anchor, r: Rng) {
    if (this.busy(a.x, a.z, 3)) return;
    const q = this.nudge(a.x, a.z, 1.0, 3.5); if (!q) return;
    let rot = r() * TAU, trough = false;
    for (let k = 0; k < 16 && !trough; k++) { const t = { x: q.x, z: q.z, rot: rot + k * 0.393 }, e = toWorld(t, 1.95, 0), f = toWorld(t, 2.6, 0); if (this.site.passable(e.x, e.z, 0.4) && this.site.passable(f.x, f.z, 0.35) && this.site.house(e.x, e.z, 0.5) < 0 && this.site.house(f.x, f.z, 0.45) < 0) { rot = t.rot; trough = true; } }
    const p = this.put('well', q.x, q.z, rot); this.solids.push({ x: q.x, y: p.y + 0.2, z: q.z, hx: 1, hy: 0.48, hz: 1, rot: 0, round: true, part: 'well', surface: 'bakedbrick' });
    this.solid(p, 1.95, 0, 0.75, 0.38, 0, 0.44, 'trough', 'bakedbrick'); this.claim(q.x, q.z, 1.4); const t = toWorld(p, 2, 0); this.claim(t.x, t.z, 0.8);
  }
  private oven(a: Anchor, r: Rng) {
    if (a.what === 'brick_kiln') {
      const p = this.put('kiln', a.x, a.z, a.rot + 0.4 + r()); this.solids.push({ x: a.x, y: p.y + 1.45, z: a.z, hx: 2.6, hy: 1.65, hz: 2.6, rot: 0, round: true, part: 'kiln', surface: 'bakedbrick' }); this.solid(p, 0, 2.95, 0.95, 0.65, 0, 1.6, 'kiln', 'bakedbrick');
      const m = toWorld(p, 0, 3.35); this.glows.push({ x: m.x, y: p.y + 0.5, z: m.z, kind: 'kiln' }); this.smokes.push({ x: a.x, y: p.y + 3.4, z: a.z, when: 'always', size: 1.8 }); this.claim(a.x, a.z, 5); return;
    }
    if (a.district === 'precinct') return; // the temple's own kitchens (monuments)
    const court = a.what === 'court', b = a.building === undefined ? null : this.city.plan.buildings[a.building]!;
    if (!court && (!this.site.passable(a.x, a.z, 0.45) || this.busy(a.x, a.z, 0.5))) return;
    let rot = face(a.rot);
    if (court && b?.court) { const c = toWorld(b, b.court.ox, b.court.oz); rot = Math.atan2(c.x - a.x, c.z - a.z); }
    const big = a.what === 'bakery' ? 1.25 : 1, y = court ? a.y : this.y(a.x, a.z), p = this.put('tannur', a.x, a.z, rot, { y, sx: big * r.range(0.9, 1.08) });
    this.solids.push({ x: a.x, y: y + 0.36 * big, z: a.z, hx: 0.42 * big, hy: 0.4 * big, hz: 0.42, rot: 0, round: true, part: 'oven', surface: 'mudbrick' }); if (!court) this.claim(a.x, a.z, 0.7);
    this.glows.push({ x: a.x, y: y + 0.72 * big, z: a.z, kind: 'oven' });
    if (r.chance(court ? 0.3 : 0.8)) this.smokes.push({ x: a.x, y: y + 0.85 * big, z: a.z, when: 'meals', size: 0.45 });
    if (court && b?.court && b.court.hx > 2.1 && b.court.hz > 2.1 && r.chance(0.3)) {
      const l = toLocal(b, a.x, a.z), q = toWorld(b, l.x, b.court.oz + (l.z > b.court.oz ? 1 : -1) * (b.court.hz - 2.2)), k = this.put('range', q.x, q.z, Math.atan2(b.x - q.x, b.z - q.z), { y }); k.rot = b.rot + (l.x > b.court.ox ? -Math.PI / 2 : Math.PI / 2); const w = toWorld(b, l.x > b.court.ox ? b.court.ox + b.court.hx - 0.36 : b.court.ox - b.court.hx + 0.36, toLocal(b, q.x, q.z).z); k.x = w.x; k.z = w.z; this.solid(k, 0, 0, 0.71, 0.32, 0, 0.6, 'range', 'mudbrick');
    }
    if (court && b && !b.ruined && r.chance(0.13)) this.glows.push({ x: a.x, y: y + 0.95, z: a.z, kind: 'court' });
  }
  private mooring(a: Anchor) {
    // The post stands on the bank, just in from the edge.
    let best: P | null = null, hy = -0.45;
    for (let k = 0; k < 12; k++) for (const d of [0.7, 1.2]) { const q = { x: a.x + Math.cos(k * 0.5236) * d, z: a.z + Math.sin(k * 0.5236) * d }, y = this.y(q.x, q.z); if (y > hy + 0.02 && y < 2.4 && this.site.house(q.x, q.z, 0.3) < 0 && this.site.passable(q.x, q.z, 0.12)) { hy = y; best = q; } }
    if (!best || this.busy(best.x, best.z, 0.2)) return;
    const p = this.put('mooring', best.x, best.z, dice(Math.round(a.x), Math.round(a.z), 2) * TAU); this.solid(p, 0, 0, 0.1, 0.1, 0, 0.95, 'post', 'wood'); this.claim(best.x, best.z, 0.25);
  }
  private work(a: Anchor, r: Rng) {
    const court = a.building !== undefined, y = court ? a.y : this.y(a.x, a.z), rot = court ? this.city.plan.buildings[a.building!]!.rot : face(a.rot);
    const what = a.what ?? '';
    if (what === 'loom' || (what === 'court' && r.chance(0.35))) {
      const b = this.city.plan.buildings[a.building ?? -1]; if (!b?.court) return;
      // Along the court's longer side, drawn in from the corner.
      const c = b.court, l = toLocal(b, a.x, a.z), along = c.hx > c.hz, q = toWorld(b, c.ox + Math.sign(l.x - c.ox) * Math.max(0, c.hx - (along ? 1.35 : 0.85)), c.oz + Math.sign(l.z - c.oz) * Math.max(0, c.hz - (along ? 0.85 : 1.35)));
      if (Math.min(c.hx, c.hz) > 1.35) { this.put('loom', q.x, q.z, b.rot + (along ? Math.PI / 2 : 0), { y }); return; }
      this.put('quern', a.x, a.z, rot, { y }); return;
    }
    if (what === 'bedding') { this.put(r.chance(0.5) ? 'bedding' : 'bedroll', a.x, a.z, rot, { y }); return; }
    if (what === 'court') { this.put(r.chance(0.55) ? 'quern' : 'matwork', a.x, a.z, rot + (r.chance(0.5) ? Math.PI : 0), { y }); return; }
    if (court) return;
    if (what === 'demolition') { if (this.open(a.x, a.z, 1.1)) this.stack('bricks', a.x, a.z, r() * TAU); }
    else if (what === 'plough') { this.put('plough', a.x, a.z, r() * TAU, { y }); this.claim(a.x, a.z, 1.5); }
    else if (what === 'shaduf') { const q = this.nudge(a.x, a.z, 0.8, 4) ?? a; this.put('shaduf', q.x, q.z, face(a.rot)); this.solids.push({ x: q.x, y: this.y(q.x, q.z) + 1.2, z: q.z, hx: 0.5, hy: 1.3, hz: 0.12, rot: face(a.rot), part: 'frame', surface: 'wood' }); }
    else if (what === 'hay' && a.kind === 'work') this.hay(a.x, a.z, r);
    else if (what === 'reeds' && a.kind === 'work') this.stack('reed_stack', a.x, a.z, r() * TAU);
    else if (what === 'sluice') { const p = this.put('sluice', a.x, a.z, r() * 0.3, { y: Math.max(y, -0.2) }); this.solid(p, 0, 0, 1.9, 0.5, -0.5, 0.8, 'sluice', 'dust'); }
  }
  private hay(x: number, z: number, r: Rng) {
    if (!this.open(x, z, 1.9)) return; const k = r.range(0.75, 1.2), p = this.put('haystack', x, z, r() * TAU, { sx: k, sy: k * r.range(0.85, 1.15) });
    const h = 2.35 * p.sy!; this.solids.push({ x, y: p.y + h * 0.28, z, hx: 1.55 * k, hy: h * 0.28, hz: 1, rot: 0, round: true, part: 'hay', surface: 'reed' }, { x, y: p.y + h * 0.7, z, hx: 0.95 * k, hy: h * 0.22, hz: 1, rot: 0, round: true, part: 'hay', surface: 'reed' }); this.claim(x, z, 1.9 * k);
  }
  private stack(kind: 'bricks' | 'reed_stack', x: number, z: number, rot: number) {
    const p = this.put(kind, x, z, rot);
    if (kind === 'bricks') { this.solid(p, 0, 0, 0.92, 0.46, 0, 0.82, 'brick_pile', 'mudbrick'); this.solid(p, -0.4, 0, 0.47, 0.44, 0.82, 1.2, 'brick_pile', 'mudbrick'); this.claim(x, z, 1.1); }
    else { this.solid(p, 0, 0, 0.92, 1.6, 0, 0.45, 'reed_bundle', 'reed'); this.solid(p, 0, 0, 0.5, 1.6, 0.45, 1.15, 'reed_bundle', 'reed'); this.claim(x, z, 1.8); }
  }

  // ── trees ──
  private addTree(t: Tree) { this.treeAt.put(this.trees.push(t) - 1, t.x, t.z); }
  private treeNear(x: number, z: number, r: number): boolean { let hit = false; this.treeAt.each(x, z, r, (i) => { const t = this.trees[i]!; if (Math.hypot(t.x - x, t.z - z) < r) hit = true; }); return hit; }
  private palm(x: number, z: number, h: number, k: number, seed: number, lean = 0.1) {
    const r = rng(seed), a = r() * TAU, l = lean * Math.sqrt(r()), y = this.y(x, z) - 0.12;
    this.addTree({ sp: 'palm', x, y, z, h, k, yaw: r() * TAU, lx: Math.cos(a) * l, lz: Math.sin(a) * l, t: r() });
    // Leaning trunks: the post stands under the middle of the climb.
    this.solids.push({ x: x + Math.cos(a) * l * h * 0.35, y: y + h / 2, z: z + Math.sin(a) * l * h * 0.35, hx: 0.21, hy: h / 2, hz: 0.21, rot: 0, round: true, climb: true, part: 'ladder', surface: 'wood' });
  }
  private broad(sp: Species, x: number, z: number, k: number, seed: number, y = this.y(x, z)) {
    const r = rng(seed); this.addTree({ sp, x, y: y - 0.05, z, h: k * r.range(0.9, 1.12), k, yaw: r() * TAU, lx: 0, lz: 0, t: r() });
    const R = { fig: 0.17, pomegranate: 0.12, tamarisk: 0.15, poplar: 0.2 }[sp] * k, H = (sp === 'poplar' ? 4 : 1.7) * k; this.solids.push({ x, y: y + H / 2, z, hx: R, hy: H / 2, hz: R, rot: 0, round: true, part: 'trunk', surface: 'wood' });
  }
  private anchorTree(a: Anchor) {
    const s = hash32(a.id), r = rng(s), sp = a.what ?? 'date_palm';
    if (this.yards.some((q) => Math.hypot(q.x - a.x, q.z - a.z) < q.r)) return;
    const court = a.building !== undefined;
    if (!court && !this.site.passable(a.x, a.z, 0.3)) return;
    if (sp === 'date_palm' || sp === 'palm') { this.palm(a.x, a.z, sp === 'palm' ? r.range(6.5, 9) : r.range(6, 9.5) + 4.5 * r() * r(), r.range(0.85, 1.12), s, this.site.rampart(a.x, a.z) < 150 ? 0.05 : 0.12); return; }
    const b = court ? this.city.plan.buildings[a.building!]! : null, room = b?.court ? Math.min(b.court.hx, b.court.hz) : 9;
    if (court && b?.court && room > 1.4) { // drawn in from the corner, so the crown fits the court
      const l = toLocal(b, a.x, a.z), c = b.court, m = Math.min(room - 0.3, 1.15), q = toWorld(b, c.ox + Math.sign(l.x - c.ox) * (c.hx - m), c.oz + Math.sign(l.z - c.oz) * (c.hz - m)); this.broad(sp as Species, q.x, q.z, sp === 'fig' ? r.range(0.62, 0.8) : r.range(0.75, 0.95), s, a.y);
    } else this.broad(sp as Species, a.x, a.z, sp === 'poplar' ? r.range(0.75, 1.2) : r.range(0.75, 1.15), s, court ? a.y : undefined);
  }
  /** What the plan leaves bare: the river's far bank, the south bank, loose trees on the western waste. */
  private groves() {
    const { site } = this, R = rng(hash32(this.city.plan.seed, 'groves'));
    const ok = (x: number, z: number, gap: number) => Math.abs(x) < 1500 && Math.abs(z) < 1500 && site.shore(x, z) > 5 && site.way(x, z) > 1.2 && site.house(x, z, 4) < 0 && !this.treeNear(x, z, gap);
    const patch = (x0: number, z0: number, x1: number, z1: number, step: number, thin: number, others: Species[]) => {
      for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
        const q = { x: x + R.range(-0.3, 0.3) * step, z: z + R.range(-0.3, 0.3) * step }, roll = R(), t = R();
        if (site.noise(q.x / 62 + 3, q.z / 62 + 17) < thin || !ok(q.x, q.z, 4) || site.inMarsh(q.x, q.z)) continue;
        if (roll < 0.85) this.palm(q.x, q.z, 6 + 3.5 * R() + 4 * t * t, 0.85 + 0.27 * R(), hash32('w', Math.round(q.x * 10), Math.round(q.z * 10)), 0.12); else this.broad(others[Math.floor(t * others.length)]!, q.x, q.z, 0.8 + 0.4 * R(), hash32('v', Math.round(q.x * 10), Math.round(q.z * 10)));
      }
    };
    patch(-545, -1480, -424, 500, 10, 0.5, ['tamarisk', 'poplar', 'pomegranate']);
    patch(150, 992, 1480, 1090, 11, 0.5, ['tamarisk', 'poplar']);
    for (let k = 0; k < 620; k++) { const x = R.range(-1480, -420), z = R.range(-1480, 470); if (ok(x, z, 6) && site.noise(x / 90, z / 90) > 0.42) { if (R.chance(0.7)) this.broad(R.chance(0.75) ? 'tamarisk' : 'poplar', x, z, R.range(0.6, 1.1), hash32('x', k)); else this.palm(x, z, R.range(6, 11), 1, hash32('x', k), 0.12); } }
  }
  /** Onions, leeks and garlic in raised beds between the palms (bible §1.6). */
  private gardens() {
    const { site } = this;
    for (let ix = Math.floor(-290 / 5); ix < 850 / 5; ix++) for (let iz = Math.floor(-560 / 5); iz < 860 / 5; iz++) {
      const X = ix * 5, Z = iz * 5; if (site.noise(X / 40 + 50, Z / 40 + 8) < 0.42 || !this.treeNear(X, Z, 9)) continue;
      const yaw = Math.floor(site.noise(X / 130 + 7, Z / 130 + 2) * 6) * 0.5;
      for (const o of [-0.85, 0.85]) {
        const x = X + Math.sin(yaw) * o, z = Z + Math.cos(yaw) * o; if (dice(ix, iz, o > 0 ? 5 : 6) < 0.3) continue;
        if (site.within(x, z) || site.shore(x, z) < 4 || site.way(x, z) < 2 || site.rampart(x, z) < 24 || site.house(x, z, 3) >= 0 || this.busy(x, z, 1.8) || this.yards.some((q) => Math.hypot(q.x - x, q.z - z) < q.r)) continue;
        let near = 0, hit = false; this.treeAt.each(x, z, 9, (i) => { const t = this.trees[i]!, d = Math.hypot(t.x - x, t.z - z); if (d < 1.9) hit = true; if (d < 9 && t.sp === 'palm') near++; }); if (hit || near < 2) continue;
        this.beds.push({ x, y: this.y(x, z), z, yaw });
      }
    }
  }

  // ── across the lanes ──
  /** Walls either side of a point on a way: how far, and whose. */
  private walls(e: StreetEdge, t: number, max: number) {
    const { nodes, buildings } = this.city.plan, a = nodes[e.a]!, b = nodes[e.b]!, L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, x = a.x + ux * t, z = a.z + uz * t, nx = -uz, nz = ux;
    const cast = (s: number) => { for (let d = 0.2; d < max; d += 0.15) { const i = this.city.buildingAt(x + nx * s * d, z + nz * s * d); if (i >= 0) { let f = d; while (f > d - 0.15 && this.city.buildingAt(x + nx * s * (f - 0.02), z + nz * s * (f - 0.02)) === i) f -= 0.02; return { i, d: f }; } } return null; };
    const l = cast(1), r = cast(-1); if (!l || !r || l.i === r.i) return null;
    // Both walls must run on a little either way, or the end hangs at a corner.
    for (const o of [-0.7, 0.7]) for (const [w, s] of [[l, 1], [r, -1]] as const) { const j = this.city.buildingAt(x + ux * o + nx * s * (w.d + 0.6), z + uz * o + nz * s * (w.d + 0.6)); if (j !== w.i) return null; }
    const mid = (l.d - r.d) / 2;
    return { left: buildings[l.i]!, right: buildings[r.i]!, gap: l.d + r.d, x: x + nx * mid, z: z + nz * mid, nx, nz, ux, uz };
  }
  private lanes() {
    const { plan } = this.city, MARKET = /^(The Great Way|Harbour Way|Date Street|Paternoster Row|Street of Amurrum|Quay Lane|Barley Street|Kiln Street|Broad Street|Quiet Street|South Way)$/, shade: P[] = [], lines: P[] = [];
    const plankable: { w: NonNullable<ReturnType<Arranger['walls']>>; score: number; dy: number }[] = [];
    const flat = (b: Building, x: number, z: number) => { // a stretch of open roof, 1.6 m in from the edge
      if (!LIVED.has(b.kind) || b.ruined) return false; const l = toLocal(b, x, z);
      if (Math.abs(l.x) > b.hx - 0.3 || Math.abs(l.z) > b.hz - 0.3) return false;
      if (b.court && Math.abs(l.x - b.court.ox) < b.court.hx + 0.45 && Math.abs(l.z - b.court.oz) < b.court.hz + 0.45) return false;
      if (b.loft && Math.abs(l.x - b.loft.ox) < b.loft.hx + 0.4 && Math.abs(l.z - b.loft.oz) < b.loft.hz + 0.4) return false;
      return !(b.stair && Math.hypot(l.x - b.stair.ox, l.z - b.stair.oz) < 1.2);
    };
    plan.edges.forEach((e, ei) => {
      if (e.kind === 'bridge' || e.kind === 'path' || e.kind === 'gate' || e.kind === 'stair' || e.width > 8) return;
      const a = plan.nodes[e.a]!, b = plan.nodes[e.b]!, L = Math.hypot(b.x - a.x, b.z - a.z), market = !!e.name && MARKET.test(e.name);
      if (a.district === 'precinct' && b.district === 'precinct') return;
      for (let t = 1.4, k = 0; t < L - 1.2; t += 2.5, k++) {
        const roll = dice(ei, k, 1), clump = this.site.noise((a.x + b.x) / 60 + k * 0.07, (a.z + b.z) / 60);
        const wantMat = market ? clump > 0.36 && roll < 0.8 : roll < 0.035, wantLine = e.width < 5 && roll > 0.82, wantPlank = e.width < 3.6 && roll > 0.35 && roll < 0.75;
        if (!wantMat && !wantLine && !wantPlank) continue;
        const w = this.walls(e, t, e.width / 2 + 2.2); if (!w) continue;
        const g = this.y(w.x, w.z), yaw = Math.atan2(w.nx, w.nz) + Math.PI / 2, top = (q: Building) => q.baseY + q.height;
        if (wantMat && w.gap < 8.8 && w.gap > 1.8 && Math.min(top(w.left), top(w.right)) > g + 3.05 && !shade.some((q) => Math.hypot(q.x - w.x, q.z - w.z) < 2.2)) {
          const wide = 1.9 + 0.7 * dice(ei, k, 2), y = g + 2.92 + 0.3 * dice(ei, k, 3), sag = Math.min(1.15, 0.6 + w.gap * 0.07), v = 0.86 + 0.22 * dice(ei, k, 4), p: Put = { model: 'mat_shade', x: w.x, y, z: w.z, rot: yaw, sx: w.gap, sy: sag, sz: wide, tint: [v, v * 0.98, v * 0.95] };
          this.puts.push(p); shade.push(w); for (const [ox, hx, dy] of [[-0.37, 0.13, 0.12], [0, 0.24, 0.215], [0.37, 0.13, 0.12]] as const) this.solid(p, ox * w.gap, 0, hx * w.gap, wide * 0.48, -dy * sag - 0.05, -dy * sag, 'awning', 'reed');
          continue;
        }
        if (wantLine && w.gap < 5.2 && !lines.some((q) => Math.hypot(q.x - w.x, q.z - w.z) < 11) && !shade.some((q) => Math.hypot(q.x - w.x, q.z - w.z) < 3)) {
          const y0 = top(w.left) + 0.92, y1 = top(w.right) + 0.92; if (Math.abs(y0 - y1) > 1.2 || Math.min(y0, y1) < g + 3.7) continue;
          const wool = dice(ei, k, 5) < 0.4, over = w.gap + 1.1; for (const [s, q] of [[1, w.left], [-1, w.right]] as const) { const d = w.gap / 2 + 0.55, X = w.x + w.nx * s * d, Z = w.z + w.nz * s * d; this.puts.push({ model: 'hitch', x: X, y: top(q), z: Z, rot: yaw, sx: 0.7, sy: 0.96, sz: 0.7 }); this.roofTaken.push({ x: X, z: Z, r: 0.4 }); } this.puts.push({ model: wool ? 'skeins' : 'washing' + (ei & 1), x: w.x, y: (y0 + y1) / 2, z: w.z, rot: yaw, sx: over, sy: 1, sz: 1, roll: Math.atan2(y1 - y0, over) * -1 }); lines.push(w); continue;
        }
        if (wantPlank && w.gap <= 3.5 && w.gap > 1.2) {
          const dy = top(w.left) - top(w.right); if (Math.abs(dy) > 0.6) continue;
          const h = w.gap / 2, inL = [0.5, 1.1, 1.7].every((d) => flat(w.left, w.x + w.nx * (h + d), w.z + w.nz * (h + d))), inR = [0.5, 1.1, 1.7].every((d) => flat(w.right, w.x - w.nx * (h + d), w.z - w.nz * (h + d)));
          if (inL && inR) plankable.push({ w, score: dice(ei, k, 7), dy });
        }
      }
    });
    // A handful of crossings to each quarter, well apart.
    plankable.sort((a, b) => a.score - b.score); const n = new Map<string, number>(), done: P[] = [];
    for (const { w, dy } of plankable) {
      const d = w.left.district, c = n.get(d) ?? 0; if (c >= 12 || done.some((q) => Math.hypot(q.x - w.x, q.z - w.z) < 34) || shade.some((q) => Math.hypot(q.x - w.x, q.z - w.z) < 2.6) || lines.some((q) => Math.hypot(q.x - w.x, q.z - w.z) < 3)) continue;
      n.set(d, c + 1); done.push(w); this.bridge(w, dy);
    }
  }
  private bridge(w: NonNullable<ReturnType<Arranger['walls']>>, dy: number) {
    const inn = 0.72, len = Math.hypot(w.gap + inn * 2, dy), l = w.left.baseY + w.left.height + PARAPET, r = w.right.baseY + w.right.height + PARAPET, rot = Math.atan2(w.nx, w.nz), pitch = -Math.asin(dy / len), y = (l + r) / 2 + 0.05;
    this.puts.push({ model: 'planks', x: w.x, y, z: w.z, rot, sx: 1, sy: 1, sz: len, pitch });
    this.solids.push({ x: w.x, y: y - 0.045, z: w.z, hx: 0.36, hy: 0.045, hz: len / 2, rot, pitch, part: 'plank', surface: 'wood' });
    for (const [s, b] of [[1, w.left], [-1, w.right]] as const) { const d = w.gap / 2 + inn + 0.21, x = w.x + w.nx * s * d, z = w.z + w.nz * s * d, base = b.baseY + b.height, p: Put = { model: 'step', x, y: base, z, rot, sx: 1, sy: 0.42, sz: 1 }; this.puts.push(p); this.solid(p, 0, 0, 0.42, 0.2, 0, 0.42, 'step', 'mudbrick');
      // The end lies on a pier just inside the parapet, so it holds whether there is a parapet or not.
      const e = w.gap / 2 + 0.49, pier: Put = { ...p, x: w.x + w.nx * s * e, z: w.z + w.nz * s * e, sx: 1.02, sy: PARAPET, sz: 0.96 }; this.puts.push(pier); this.solid(pier, 0, 0, 0.42, 0.19, 0, PARAPET, 'step', 'mudbrick'); this.roofTaken.push({ x, z, r: 1 }); this.roofTaken.push({ x: w.x + w.nx * s * (w.gap / 2 + 0.4), z: w.z + w.nz * s * (w.gap / 2 + 0.4), r: 0.9 }); }
    this.planks.push({ a: w.left.id, b: w.right.id, at: { x: w.x, z: w.z }, length: w.gap, rise: Math.abs(dy), y });
  }

  // ── on the roofs ──
  private roofTaken: { x: number; z: number; r: number }[] = [];
  private roofs() {
    const { buildings, start } = this.city.plan, busy = new Cells(16); this.roofTaken.push({ x: start.x, z: start.z, r: 1.3 }); this.roofTaken.forEach((t, i) => busy.put(i, t.x, t.z));
    for (const b of buildings) {
      if (!LIVED.has(b.kind) || b.ruined || b.height < 2) continue;
      const r = rng(hash32(b.seed, 'roof')), y = b.baseY + b.height, mine: { x: number; z: number; r: number }[] = [];
      const spot = (rad: number): P | null => {
        for (let k = 0; k < 9; k++) {
          const x = r.range(-1, 1) * (b.hx - rad - 0.45), z = r.range(-1, 1) * (b.hz - rad - 0.45); if (b.hx < rad + 0.5 || b.hz < rad + 0.5) return null;
          if (b.court && Math.abs(x - b.court.ox) < b.court.hx + rad + 0.35 && Math.abs(z - b.court.oz) < b.court.hz + rad + 0.35) continue;
          if (b.loft && Math.abs(x - b.loft.ox) < b.loft.hx + rad + 0.1 && Math.abs(z - b.loft.oz) < b.loft.hz + rad + 0.1) continue;
          if (b.stair && Math.hypot(x - b.stair.ox, z - b.stair.oz) < rad + 1) continue;
          if (mine.some((m) => Math.hypot(m.x - x, m.z - z) < m.r + rad)) continue;
          const w = toWorld(b, x, z); let hit = false; busy.each(w.x, w.z, rad + 1.4, (i) => { const t = this.roofTaken[i]!; if (Math.hypot(t.x - w.x, t.z - w.z) < t.r + rad) hit = true; }); if (hit) continue;
          mine.push({ x, z, r: rad }); return w;
        }
        return null;
      };
      const turn = () => b.rot + r.int(0, 3) * (Math.PI / 2) + r.range(-0.08, 0.08), on = (model: string, rad: number, rot = turn(), more: Partial<Put> = {}): Put | null => { const w = spot(rad); return w ? this.put(model, w.x, w.z, rot, { y, ...more }) : null; };
      for (let pass = Math.min(3, 1 + Math.floor((b.hx * b.hz * 4) / 110)); pass > 0; pass--) {
      const water = b.district === 'north_quarter' || b.district === 'marsh' || b.district === 'karum', poor = b.kind === 'hut';
      if (r.chance(0.25) && !poor) { const p = on('sleep_shelter', 1.45); if (p) { for (const sx of [-1.2, 1.2]) for (const sz of [-0.9, 0.9]) this.solid(p, sx, sz, 0.04, 0.04, 0, 1.7, 'post', 'wood'); this.solid(p, 0, 0, 1.3, 1, 1.74, 1.8, 'awning', 'reed'); this.puts.push({ ...p, model: 'bedding', x: p.x + 0.3 * Math.cos(p.rot), z: p.z - 0.3 * Math.sin(p.rot) }); } }
      if (r.chance(0.55)) on('bedding', 0.75); if (r.chance(0.3)) on('bedroll', 0.5); if (r.chance(0.25)) on('bedding', 0.75);
      if (r.chance(water ? 0.28 : 0.03)) { const p = on('fish_rack', 0.95); if (p) this.solid(p, 0, 0, 0.9, 0.1, 0, 1.4, 'rack', 'wood'); }
      if (r.chance(0.4)) { const p = on('drying_rack', 0.9); if (p) this.solid(p, 0, 0, 0.88, 0.45, 0.6, 0.77, 'rack', 'reed'); }
      if (r.chance(0.42)) { const p = on('roof_jars', 0.6); if (p) this.solid(p, 0.2, -0.05, 0.4, 0.35, 0, 0.62, 'jars', 'mudbrick'); }
      if (r.chance(0.24)) { const p = on('lamp_dish', 0.35); if (p) this.glows.push({ x: p.x, y: y + 0.36, z: p.z, kind: 'roof' }); }
      if (r.chance(0.13)) on('roof_poles', 1.3); if (r.chance(0.13)) { const p = on('reed_screen', 1.1); if (p) this.solid(p, 0, 0, 1.2, 0.04, 0, 1.4, 'screen', 'reed'); }
      if (r.chance(0.22)) { // a line between two posts
        const w = spot(1.6); if (w) { const rot = turn(), n = r.chance(0.3) ? 'skeins' : 'washing' + r.int(0, 1), len = 2.9; this.puts.push({ model: n, x: w.x, y: y + 1.75, z: w.z, rot, sx: len, sy: 1, sz: 1 }); for (const s of [-1, 1]) this.puts.push({ model: 'hitch', x: w.x + Math.cos(rot) * s * len / 2, y, z: w.z - Math.sin(rot) * s * len / 2, rot, sx: 0.7, sy: 1.72, sz: 0.7 }); }
      }
      }
    }
    const h = buildings[this.city.plan.home]!; this.puts.push({ model: 'bedding', x: start.x + Math.cos(h.rot) * 0.95, y: h.baseY + h.height, z: start.z - Math.sin(h.rot) * 0.95, rot: h.rot });
  }

  // ── against the walls ──
  /** A point on the door wall `along` metres from the door, `out` metres off it; null if the wall does not reach there. */
  private onWall(b: Building, along: number, out: number, half: number): P | null {
    const d = b.doors[0]; if (!d) return null; const c = Math.cos(d.facing), s = -Math.sin(d.facing), at = (al: number, o: number): P => ({ x: d.x + c * o - s * al, z: d.z + s * o + c * al });
    for (const e of [-half - 0.15, half + 0.15]) { const q = at(along + e, -0.25), f = at(along + e, 0.25); if (this.city.buildingAt(q.x, q.z) !== b.id || this.city.buildingAt(f.x, f.z) >= 0) return null; }
    return at(along, out);
  }
  private doors() {
    for (const b of this.city.plan.buildings) {
      const d = b.doors[0]; if (!d || !LIVED.has(b.kind) || b.ruined || b.kind === 'hut') continue;
      const r = rng(hash32(b.seed, 'door')), rot = face(d.facing);
      if (r.chance(b.kind === 'tavern' ? 1 : b.kind === 'big_house' ? 0.45 : 0.2)) { const q = this.onWall(b, (r.chance(0.5) ? 1 : -1) * (d.width / 2 + 0.55), 0, 0.17); if (q) { const y = this.y(q.x + Math.cos(d.facing) * 0.4, q.z - Math.sin(d.facing) * 0.4) + 1.6; this.puts.push({ model: 'lamp_niche', x: q.x, y, z: q.z, rot }); this.glows.push({ x: q.x + Math.cos(d.facing) * 0.09, y: y + 0.02, z: q.z - Math.sin(d.facing) * 0.09, kind: 'door' }); } }
      if (r.chance(b.district === 'west_quarter' || b.district === 'north_quarter' ? 0.07 : 0.02)) for (const s of [2.4, -2.4]) { const q = this.onWall(b, s, 0, 1.15); if (q && !this.busy(q.x, q.z, 0.6)) { this.puts.push({ model: 'dung_wall', x: q.x, y: this.y(q.x + Math.cos(d.facing) * 0.4, q.z - Math.sin(d.facing) * 0.4), z: q.z, rot }); break; } }
    }
  }
  /** Rubbish at blind ends; bricks and reeds where men are building. All of it soft or good to climb. */
  private heaps() {
    const { nodes, edges, buildings } = this.city.plan, deg = new Uint8Array(nodes.length), last: StreetEdge[] = [];
    for (const e of edges) { deg[e.a]!++; deg[e.b]!++; last[e.a] = e; last[e.b] = e; }
    nodes.forEach((n, i) => {
      if (deg[i] !== 1 || !this.site.within(n.x, n.z) || n.district === 'precinct') return; const e = last[i]!, o = nodes[e.a === i ? e.b : e.a]!, L = Math.hypot(o.x - n.x, o.z - n.z) || 1, ux = (o.x - n.x) / L, uz = (o.z - n.z) / L;
      for (const s of dice(i, 1, 1) < 0.5 ? [1, -1] : [-1, 1]) for (const d of [0.95, 1.2, 1.5]) { const x = n.x + ux * 0.8 - uz * s * d, z = n.z + uz * 0.8 + ux * s * d; if (this.site.house(x, z, 0.35) >= 0 || !this.site.passable(x, z, 0.8) || this.busy(x, z, 0.9) || this.site.shore(x, z) < 1.5) continue; this.midden(x, z, dice(i, 2, 3) * TAU); return; }
    });
    for (const b of buildings) if (b.ruined && b.doors[0] && b.block !== undefined) { const r = rng(hash32(b.seed, 'site')); if (!r.chance(0.5)) continue; const d = b.doors[0]!, x = d.x + Math.cos(d.facing) * 0.75, z = d.z - Math.sin(d.facing) * 0.75, q = { x: x + Math.sin(d.facing) * 1.9, z: z + Math.cos(d.facing) * 1.9 }; if (this.site.house(q.x, q.z, 0.4) < 0 && this.site.passable(q.x, q.z, 0.5) && !this.busy(q.x, q.z, 0.9)) this.stack('bricks', q.x, q.z, face(d.facing)); }
  }
  private midden(x: number, z: number, rot: number) { const p = this.put('midden', x, z, rot, { sx: 0.85 }); this.solids.push({ x, y: p.y + 0.18, z, hx: 0.75, hy: 0.24, hz: 1, rot: 0, round: true, part: 'dung_heap', surface: 'dust' }); this.claim(x, z, 1); }

  // ── the quays ──
  private quays() {
    const { plan } = this.city, R = rng(hash32(plan.seed, 'quays')), kar = plan.districts.find((d) => d.kind === 'quay');
    // Grain under mats, waiting for the measurers.
    if (kar) { let n = 0; const xs = kar.outline.map((q) => q.x), zs = kar.outline.map((q) => q.z), X = Math.min(...xs), Z0 = Math.min(...zs), Z1 = Math.max(...zs); for (let k = 0; k < 260 && n < 8; k++) { const x = X + R.range(9, 34), z = R.range(Z0, Z1); if (!this.open(x, z, 1.7, 2.4) || this.nearAnchor(x, z, 2.6)) continue; const s = R.range(0.8, 1.15), p = this.put('grain', x, z, R() * TAU, { sx: s }); this.solids.push({ x, y: p.y + 0.3 * s, z, hx: 1.15 * s, hy: 0.32 * s, hz: 1, rot: 0, round: true, part: 'hay', surface: 'dust' }); this.claim(x, z, 2); n++; } }
    let n = 0;
    for (const a of this.city.anchors('mooring')) {
      if (n >= 26 || a.what === 'cargo_boat' || !(a.district === 'north_quarter' || a.district === 'marsh' || a.district === 'river' || a.district === 'west_quarter' || a.district === 'rampart')) continue;
      if (dice(Math.round(a.x), Math.round(a.z), 9) < 0.35) continue;
      for (let k = 0; k < 14; k++) { const an = k * 0.449, d = 5 + (k % 3) * 2, x = a.x + Math.cos(an) * d, z = a.z + Math.sin(an) * d; if (!this.open(x, z, 2.1, 1.6) || this.nearAnchor(x, z, 2.4)) continue; const p = this.put('net_rack', x, z, a.rot); this.solid(p, 0, 0, 2, 0.08, 0, 1.9, 'rack', 'wood'); this.claim(x, z, 2.2); n++; break; }
    }
  }
  private anchorsAt: Cells | null = null;
  private nearAnchor(x: number, z: number, r: number): boolean { const l = this.city.plan.anchors; if (!this.anchorsAt) { this.anchorsAt = new Cells(8); l.forEach((a, i) => { if (a.kind !== 'tree') this.anchorsAt!.put(i, a.x, a.z); }); } let hit = false; this.anchorsAt.each(x, z, r, (i) => { if (Math.hypot(l[i]!.x - x, l[i]!.z - z) < r) hit = true; }); return hit; }

  // ── large works, set out first so that trees keep off ──
  private works() {
    for (const a of this.city.anchors('work')) if (a.what === 'threshing') this.yards.push({ ...this.level(a.x, a.z), r: 15 });
    for (const [x, z] of [[1085, 300], [560, -720]] as const) { const q = this.field(x, z, 14); if (q) this.yards.push({ ...this.level(q.x, q.z), r: 15 }); }
    for (const y of this.yards) this.floor(y.x, y.z);
    const kilns = this.city.anchors('oven').filter((a) => a.what === 'brick_kiln'); for (const k of kilns) this.yards.push({ x: k.x, z: k.z, r: 13 });
    if (kilns.length) this.bricks(kilns);
    this.boatyard();
  }
  /** The flattest place for a threshing floor within a few steps of the one wanted. */
  private level(x: number, z: number): P {
    let best = { x, z }, least = 1e9;
    for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
      const X = x + i * 1.5, Z = z + j * 1.5; if (this.site.house(X, Z, 10) >= 0 || this.site.shore(X, Z) < 10 || !this.site.passable(X, Z, 9.4, 3)) continue;
      let lo = 1e9, hi = -1e9; for (let k = 0; k < 24; k++) { const r = k % 2 ? 9 : 5, y = this.y(X + Math.cos(k * 0.262) * r, Z + Math.sin(k * 0.262) * r); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      const cost = hi - lo + Math.hypot(X - x, Z - z) * 0.012; if (cost < least) { least = cost; best = { x: X, z: Z }; }
    }
    return best;
  }
  /** Open field near a wanted place. */
  private field(x: number, z: number, r: number): P | null { for (let k = 0; k < 80; k++) { const q = { x: x + Math.cos(k * 2.4) * k, z: z + Math.sin(k * 2.4) * k }; if (this.site.way(q.x, q.z) > 2 && this.site.way(q.x + r, q.z) > 0 && this.site.way(q.x - r, q.z) > 0 && this.site.way(q.x, q.z + r) > 0 && this.site.way(q.x, q.z - r) > 0 && this.site.house(q.x, q.z, r) < 0 && this.site.shore(q.x, q.z) > r && fieldOf(q.x, q.z).ditch > r + 4) return q; } return null; }
  private floor(x: number, z: number) {
    const r = rng(hash32('floor', Math.round(x), Math.round(z))), p = this.put('threshing', x, z, 0, { y: this.top(x, z, 9) }); this.solids.push({ x, y: p.y - 0.4, z, hx: 9.4, hy: 0.49, hz: 1, rot: 0, round: true, part: 'ground', surface: 'dust' });
    const y = p.y + 0.07; this.puts.push({ model: 'sheaves', x, y, z, rot: r() * TAU }); this.claim(x, z, 9.5);
    const s = r() * TAU; this.puts.push({ model: 'sledge', x: x + Math.cos(s) * 3.6, y, z: z + Math.sin(s) * 3.6, rot: -s }, { model: 'fork', x: x + 1.2, y, z: z - 0.6, rot: s });
    for (const [d, k] of [[2.0, 1.15], [6.3, 0.95]] as const) { const a = s + 2.1 * d, X = x + Math.cos(a) * (d === 2 ? 0.6 : d), Z = z + Math.sin(a) * (d === 2 ? 0.6 : d); this.puts.push({ model: 'chaff', x: X, y: y - 0.03, z: Z, rot: a, sx: k, sy: k * (d > 5 ? 1.3 : 1) }); this.solids.push({ x: X, y: y + 0.25 * k, z: Z, hx: 1.05 * k, hy: 0.27 * k, hz: 1, rot: 0, round: true, part: 'hay', surface: 'reed' }); }
    for (let k = 0; k < 4; k++) { const a = s + 0.7 + k * 1.5 + r() * 0.4, d = 12.4 + r() * 1.6; this.hay(x + Math.cos(a) * d, z + Math.sin(a) * d, r); }
  }
  private top(x: number, z: number, r: number) { let y = this.y(x, z); for (let k = 0; k < 8; k++) y = Math.max(y, this.y(x + Math.cos(k * 0.785) * r * 0.8, z + Math.sin(k * 0.785) * r * 0.8)); return y - 0.03; }
  /** The kiln field: rows of bricks drying, clay pits, moulds lying about (bible §1.6; city.md §2). */
  private bricks(kilns: readonly Anchor[]) {
    const c = kilns.reduce((s, k) => ({ x: s.x + k.x / kilns.length, z: s.z + k.z / kilns.length }), { x: 0, z: 0 }), r = rng(hash32('bricks')), { site } = this; let rows = 0;
    this.yards.push({ x: c.x, z: c.z, r: 62 });
    for (const [dx, dz] of [[-52, 22], [44, -34], [56, 12]] as const) { const q = this.field(c.x + dx, c.z + dz, 7) ?? null; if (!q || this.busy(q.x, q.z, 6)) continue; this.put('clay_pit', q.x, q.z, r() * TAU, { y: this.top(q.x, q.z, 4) }); this.claim(q.x, q.z, 7); }
    for (let bx = -3; bx < 4; bx++) for (let bz = -3; bz < 4; bz++) {
      if (dice(bx, bz, 40) < 0.25) continue; const X = c.x + bx * 15.5, Z = c.z + bz * 13.5;
      for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) { const x = X + (i - 1) * 4.05, z = Z + (j - 2) * 1.9; if (Math.hypot(x - c.x, z - c.z) > 58 || dice(bx * 9 + i, bz * 9 + j, 41) < 0.12 || rows >= 260 || !this.free(x, z, 2.4) || site.way(x, z) < 1.5) continue; const p = this.put('brick_row', x, z, 0.03 * Math.sin(bx + j)); this.solid(p, 0, 0, 1.98, 0.14, 0, 0.5, 'brick_pile', 'mudbrick'); rows++; }
      const x = X + 7.4, z = Z + 5; if (dice(bx, bz, 42) < 0.5 && this.free(x, z, 0.6)) this.put('mould', x, z, r() * TAU);
    }
    for (let k = 0; k < 40 && k < 40; k++) { const x = c.x + r.range(-40, 40), z = c.z + r.range(-36, 36); if (k % 4 === 0 && this.free(x, z, 1.4)) this.stack('bricks', x, z, r() * TAU); }
  }
  private free(x: number, z: number, r: number) { return this.site.house(x, z, r) < 0 && this.site.shore(x, z) > r + 1 && this.site.way(x, z) > 0.4 && !this.busy(x, z, r) && !this.nearKiln(x, z, r); }
  private nearKiln(x: number, z: number, r: number) { return this.city.anchors('oven').some((a) => a.what === 'brick_kiln' && Math.hypot(a.x - x, a.z - z) < 6 + r); }
  /** Beside the kārum, on the bank: two hulls in frame, pitch on the boil. */
  private boatyard() {
    const kar = this.city.plan.districts.find((d) => d.kind === 'quay'); if (!kar) return;
    const X = Math.min(...kar.outline.map((q) => q.x)) + 25, Z = Math.min(...kar.outline.map((q) => q.z)) - 16; let c: P | null = null;
    for (let k = 0; k < 120 && !c; k++) { const q = { x: X + Math.cos(k * 2.4) * k * 0.4, z: Z + Math.sin(k * 2.4) * k * 0.4 }; let ok = true; for (let dx = -11; dx <= 11 && ok; dx += 5.5) for (let dz = -8; dz <= 8 && ok; dz += 4) ok = this.site.house(q.x + dx, q.z + dz, 1) < 0 && this.site.shore(q.x + dx, q.z + dz) > 2 && this.site.way(q.x + dx, q.z + dz) > 0; if (ok) c = q; }
    if (!c) return; this.yards.push({ ...c, r: 17 });
    for (const [dx, rot] of [[-5.5, 0.12], [2.2, -0.05]] as const) { const p = this.put('boat_frame', c.x + dx, c.z, rot, { sx: dx < 0 ? 1 : 0.85 }); this.solid(p, 0, 0, 1.3, 4.1, 0.7, 1.6, 'hull', 'wood'); this.claim(p.x, p.z, 4.4); }
    for (const [dx, dz] of [[7.6, -2.5], [8.4, 3.2]] as const) { const p = this.put('kettle', c.x + dx, c.z + dz, dx); this.solids.push({ x: p.x, y: p.y + 0.55, z: p.z, hx: 0.6, hy: 0.6, hz: 1, rot: 0, round: true, part: 'kettle', surface: 'bitumen' }); this.glows.push({ x: p.x, y: p.y + 0.25, z: p.z + 0.5, kind: 'fire' }); this.smokes.push({ x: p.x, y: p.y + 1.2, z: p.z, when: 'always', size: 0.8 }); this.claim(p.x, p.z, 1.5); }
    this.stack('reed_stack', c.x + 11, c.z - 6, 0.4); this.stack('reed_stack', c.x + 10.6, c.z + 7, 1.3); this.put('roof_poles', c.x - 10, c.z + 2, 1.5); this.put('roof_poles', c.x - 10.4, c.z - 3, 1.4);
  }
  /** Stacks and stooks out in the strips; clay fires and bundles about the hamlets. */
  private country() {
    const R = rng(hash32(this.city.plan.seed, 'country')); let n = 0;
    for (let k = 0; k < 900 && n < 74; k++) { const x = R.range(-120, 1480), z = R.range(-1480, 860); if (isMeadow(x, z) || this.site.within(x, z) || fieldOf(x, z).crop !== 'stubble' || this.site.way(x, z) < 2 || this.site.inMarsh(x, z) || this.treeNear(x, z, 4) || this.yards.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 4)) continue; for (let j = 0; j < R.int(1, 3); j++) this.hay(x + j * 4.4, z + R.range(-1, 1), R); n++; }
    for (const b of this.city.plan.buildings) if (b.kind === 'reed_hut' || b.kind === 'hut') { const r = rng(hash32(b.seed, 'yard')), a = r() * TAU, d = Math.max(b.hx, b.hz) + 3, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d; if (r.chance(0.55) && this.open(x, z, 1.9)) this.stack(b.kind === 'reed_hut' ? 'reed_stack' : r.chance(0.5) ? 'bricks' : 'reed_stack', x, z, r() * TAU); const x2 = b.x - Math.cos(a) * d, z2 = b.z - Math.sin(a) * d; if (r.chance(0.4) && this.open(x2, z2, 0.7)) { const p = this.put('campfire', x2, z2, a); this.glows.push({ x: x2, y: p.y + 0.3, z: z2, kind: 'fire' }); this.smokes.push({ x: x2, y: p.y + 0.5, z: z2, when: 'meals', size: 0.5 }); this.claim(x2, z2, 0.8); } }
  }
}
