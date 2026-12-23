import type { CityPlan, Game, Marker, Vec2 } from '../core/api';
import { FogGrid, headingOf, knownRegions, labelPoints } from './logic';
import { GLYPH, clayTile, glyphPath, h, type GlyphKind } from './dom';
import { posOf } from './hud';

const INK = '#3b2616';

/**
 * The plan of the city as a clay tablet (play.md §10): what the player has walked past is
 * incised; the wall, the river and the ziggurat he has known since childhood; the rest is blank clay.
 */
export class MapPanel {
  readonly el = h('div', 'panel map');
  private canvas = h('canvas');
  private g = this.canvas.getContext('2d')!;
  private title = h('div', 'maptitle');
  private ground = document.createElement('canvas');   // the tablet itself, per window size
  private detail = document.createElement('canvas');   // the incised city, before the unseen is wiped off
  private mask: HTMLCanvasElement | null = null; private maskVersion = -1;
  private waves: HTMLCanvasElement | null = null;
  private tablet = new Path2D();
  private W = 0; private H = 0; private dpr = 1;
  private cx = 0; private cz = 0; private scale = 1; // pixels per metre
  private dirty = true;
  private plan: CityPlan | null = null;
  private names = new Map<string, Vec2>();
  private p!: { houses: Path2D; great: Path2D; ruins: Path2D; water: Path2D; wall: Path2D; banks: { path: Path2D; kind: string }[]; ways: { path: Path2D; width: number }[] };

  constructor(private game: Game, private fog: () => FogGrid, private markers: () => readonly Marker[], private visited: Set<string>, private todo: () => HTMLElement) {
    this.el.append(this.canvas, this.title, h('div', 'mapfoot', 'Drag to move', h('i'), 'Wheel to look closer', h('i'), h('kbd', '', 'C'), 'where you stand', h('i'), h('kbd', '', 'M'), 'put it away'));
    let drag: { x: number; y: number } | null = null;
    this.canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; this.canvas.setPointerCapture(e.pointerId); this.el.classList.add('dragging'); });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      this.pan((drag.x - e.clientX) / this.scale, (drag.y - e.clientY) / this.scale);
      drag = { x: e.clientX, y: e.clientY };
    });
    const end = () => { drag = null; this.el.classList.remove('dragging'); };
    this.canvas.addEventListener('pointerup', end); this.canvas.addEventListener('pointercancel', end);
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY); }, { passive: false });
    window.addEventListener('resize', () => { this.dirty = true; });
  }

  /** The list beside it, made anew when it is opened or something on it is picked. */
  list() { this.el.querySelector('.todo')?.remove(); this.el.append(this.todo()); this.dirty = true; }
  open() {
    this.list();
    const p = this.game.player.position;
    this.resize();
    this.cx = p.x; this.cz = p.z;
    this.scale = this.H / 620;
    this.dirty = true;
  }
  centre() { const p = this.game.player.position; this.cx = p.x; this.cz = p.z; this.dirty = true; }
  pan(dx: number, dz: number) {
    const e = this.plan?.extent ?? 1500;
    this.cx = Math.max(-e, Math.min(e, this.cx + dx)); this.cz = Math.max(-e, Math.min(e, this.cz + dz)); this.dirty = true;
  }
  zoom(f: number, sx = this.W / 2, sy = this.H / 2) {
    const e = this.plan?.extent ?? 1500, next = Math.max((this.H * 0.86) / (e * 2), Math.min(5, this.scale * f));
    const wx = this.cx + (sx - this.W / 2) / this.scale, wz = this.cz + (sy - this.H / 2) / this.scale;
    this.scale = next;
    this.cx = wx - (sx - this.W / 2) / next; this.cz = wz - (sy - this.H / 2) / next;
    this.pan(0, 0);
  }
  /** Tools. */
  view(x: number, z: number, metresHigh: number) { this.cx = x; this.cz = z; this.scale = this.H / metresHigh; this.dirty = true; }

  update(dt: number) {
    const m = this.game.input.move;
    if (m.x || m.y) this.pan((m.x * dt * 620) / this.scale, (-m.y * dt * 620) / this.scale);
    if (this.dirty) { this.dirty = false; this.draw(); }
  }

  // ───────────── drawing ─────────────

  private build(plan: CityPlan) {
    this.plan = plan;
    this.names = labelPoints(plan.districts, plan.extent);
    const houses = new Path2D(), great = new Path2D(), ruins = new Path2D(), water = new Path2D(), wall = new Path2D();
    for (const b of plan.buildings) {
      if (b.kind === 'wall_segment') continue;
      const path = b.ruined || b.kind === 'ruin' ? ruins : b.access === 'sacred' || b.kind === 'ziggurat' || b.kind === 'temple' || b.kind === 'palace' ? great : houses;
      // Three.js rotation about Y: local (x, z) → (x cos + z sin, −x sin + z cos).
      const c = Math.cos(b.rot), s = Math.sin(b.rot);
      const at = (x: number, z: number): [number, number] => [b.x + x * c + z * s, b.z - x * s + z * c];
      path.moveTo(...at(-b.hx, -b.hz)); path.lineTo(...at(b.hx, -b.hz)); path.lineTo(...at(b.hx, b.hz)); path.lineTo(...at(-b.hx, b.hz)); path.closePath();
      if (b.court) {
        const k = b.court;
        path.moveTo(...at(k.ox - k.hx, k.oz - k.hz)); path.lineTo(...at(k.ox - k.hx, k.oz + k.hz)); path.lineTo(...at(k.ox + k.hx, k.oz + k.hz)); path.lineTo(...at(k.ox + k.hx, k.oz - k.hz)); path.closePath();
      }
    }
    const poly = (p: Path2D, o: readonly Vec2[]) => { o.forEach((v, i) => (i ? p.lineTo(v.x, v.z) : p.moveTo(v.x, v.z))); if (o.length) p.closePath(); };
    for (const w of plan.water) poly(water, w.outline);
    poly(wall, plan.wall.line);
    const banks = plan.districts.filter((d) => d.kind === 'fields' || d.kind === 'grove' || d.kind === 'marsh').map((d) => { const path = new Path2D(); poly(path, d.outline); return { path, kind: d.kind }; });
    const by = new Map<number, Path2D>();
    const node = new Map(plan.nodes.map((n) => [n.id, n]));
    for (const e of plan.edges) {
      const a = node.get(e.a), b = node.get(e.b);
      if (!a || !b || e.width < 3) continue;
      const w = Math.round(e.width);
      let p = by.get(w); if (!p) by.set(w, (p = new Path2D()));
      p.moveTo(a.x, a.z); p.lineTo(b.x, b.z);
    }
    this.p = { houses, great, ruins, water, wall, banks, ways: [...by].map(([width, path]) => ({ width, path })) };
  }

  private resize() {
    const W = window.innerWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (W === this.W && H === this.H && dpr === this.dpr) return;
    this.W = W; this.H = H; this.dpr = dpr;
    for (const c of [this.canvas, this.ground, this.detail]) { c.width = W * dpr; c.height = H * dpr; }
    this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
    // The tablet: a pillow of clay, a little uneven, as they are in the hand.
    const m = Math.min(W, H) * 0.035, t = new Path2D(), n = 26, pts: [number, number][] = [];
    const wob = (i: number) => Math.sin(i * 1.7) * 2.4 + Math.sin(i * 0.61 + 2) * 3.2;
    const x0 = m, x1 = W - m, y0 = m, y1 = H - m, r = m * 1.5;
    let i = 0;
    for (let k = 0; k <= n; k++) pts.push([x0 + r + ((x1 - x0 - 2 * r) * k) / n, y0 + wob(i++)]);
    for (let k = 0; k <= n / 2; k++) pts.push([x1 + wob(i++), y0 + r + ((y1 - y0 - 2 * r) * k) / (n / 2)]);
    for (let k = n; k >= 0; k--) pts.push([x0 + r + ((x1 - x0 - 2 * r) * k) / n, y1 + wob(i++)]);
    for (let k = n / 2; k >= 0; k--) pts.push([x0 + wob(i++), y0 + r + ((y1 - y0 - 2 * r) * k) / (n / 2)]);
    const mid = (a: [number, number], b: [number, number]): [number, number] => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    t.moveTo(...mid(pts[pts.length - 1]!, pts[0]!));
    pts.forEach((p, j) => t.quadraticCurveTo(...p, ...mid(p, pts[(j + 1) % pts.length]!)));
    t.closePath();
    this.tablet = t;

    const g = this.ground.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(16,10,6,.78)'; g.fillRect(0, 0, W, H);
    g.save(); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 40 * dpr; g.shadowOffsetY = 14 * dpr;
    g.fillStyle = '#c9a67c'; g.fill(t); g.restore();
    g.save(); g.clip(t);
    const lg = g.createLinearGradient(0, 0, W * 0.6, H);
    lg.addColorStop(0, '#dcbd92'); lg.addColorStop(0.55, '#c8a378'); lg.addColorStop(1, '#a98058');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    g.fillStyle = g.createPattern(clayTile(320), 'repeat')!; g.fillRect(0, 0, W, H);
    // The rounded edge catches light at the top left and falls away at the bottom right.
    g.lineJoin = 'round';
    for (const [w, a] of [[34, 0.05], [22, 0.07], [12, 0.1], [5, 0.14]] as const) {
      g.lineWidth = w; g.strokeStyle = `rgba(70,42,20,${a})`; g.stroke(t);
      g.save(); g.translate(-3, -4); g.strokeStyle = `rgba(255,236,200,${a * 0.6})`; g.lineWidth = w * 0.5; g.stroke(t); g.restore();
    }
    g.restore();
    this.dirty = true;
  }

  /** The seen ground as a soft-edged mask, one pixel per fog cell. */
  private fogMask(f: FogGrid): HTMLCanvasElement {
    if (this.mask && this.maskVersion === f.version && this.mask.width === f.n) return this.mask;
    const c = this.mask ?? (this.mask = document.createElement('canvas'));
    c.width = c.height = f.n; this.maskVersion = f.version;
    const g = c.getContext('2d')!, img = g.createImageData(f.n, f.n);
    for (let z = 0; z < f.n; z++) for (let x = 0; x < f.n; x++) {
      let s = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (f.get(x + dx, z + dz)) s++;
      img.data[(z * f.n + x) * 4 + 3] = Math.round((s / 9) * 255);
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  private wavePattern(g: CanvasRenderingContext2D) {
    if (!this.waves) {
      const c = (this.waves = document.createElement('canvas')); c.width = 48; c.height = 18;
      const w = c.getContext('2d')!; w.lineWidth = 1.5; w.strokeStyle = 'rgba(44,74,84,.62)';
      for (const y of [4.5, 13.5]) { w.beginPath(); for (let x = -2; x <= 50; x++) w.lineTo(x, y + Math.sin((x / 48) * Math.PI * 4 + (y > 9 ? 1.6 : 0)) * 2); w.stroke(); }
    }
    return g.createPattern(this.waves, 'repeat')!;
  }

  private draw() {
    this.resize();
    const plan = this.game.city.plan;
    if (plan !== this.plan) this.build(plan);
    const { W, H, dpr, scale: s } = this, P = this.p, fog = this.fog();
    const world = (g: CanvasRenderingContext2D, ox = 0, oy = 0) => g.setTransform(s * dpr, 0, 0, s * dpr, (W / 2 - this.cx * s + ox) * dpr, (H / 2 - this.cz * s + oy) * dpr);
    const px = 1 / s; // one screen pixel in world units

    const d = this.detail.getContext('2d')!;
    d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, this.detail.width, this.detail.height);
    world(d);
    for (const b of P.banks) { d.fillStyle = b.kind === 'marsh' ? 'rgba(92,104,58,.2)' : b.kind === 'grove' ? 'rgba(76,96,48,.24)' : 'rgba(150,130,60,.13)'; d.fill(b.path); }
    d.lineCap = 'round';
    for (const w of P.ways) { d.strokeStyle = 'rgba(255,238,205,.34)'; d.lineWidth = Math.max(w.width, px); d.stroke(w.path); }
    d.fillStyle = 'rgba(72,104,112,.42)'; d.fill(P.water);
    d.save(); d.clip(P.water); d.setTransform(dpr, 0, 0, dpr, 0, 0);
    const wp = this.wavePattern(d); wp.setTransform(new DOMMatrix().translate(-(this.cx * s) % 48, -(this.cz * s) % 18));
    d.fillStyle = wp; d.fillRect(0, 0, W, H); d.restore();
    // Incised: a dark cut and the light it throws on its lower lip.
    const cut = (path: Path2D, fill: string, line: number, a: number) => {
      world(d, 0.9, 1.1); d.strokeStyle = 'rgba(255,240,210,.5)'; d.lineWidth = line * px; if (s > 0.55) d.stroke(path);
      world(d); d.fillStyle = fill; d.fill(path, 'evenodd');
      d.strokeStyle = `rgba(59,34,16,${a})`; d.lineWidth = line * px; d.stroke(path);
    };
    cut(P.houses, 'rgba(96,60,32,.3)', s > 1 ? 1 : 0.6, s > 0.55 ? 0.72 : 0.4);
    cut(P.ruins, 'rgba(96,60,32,.1)', 0.8, 0.4);
    cut(P.great, 'rgba(140,66,34,.46)', 1.5, 0.9);
    if (plan.wall.line.length) { d.strokeStyle = 'rgba(88,52,26,.6)'; d.lineWidth = Math.max(9, 3 * px); d.lineJoin = 'round'; d.stroke(P.wall); }
    d.strokeStyle = 'rgba(214,184,142,1)'; d.lineCap = 'butt';
    for (const b of plan.wall.breaches) { d.beginPath(); d.arc(b.x, b.z, Math.max(6, 3 * px), 0, 7); d.fillStyle = 'rgba(214,184,142,1)'; d.fill(); }
    world(d); d.globalCompositeOperation = 'destination-in'; d.imageSmoothingEnabled = true; d.imageSmoothingQuality = 'high';
    const span = fog.n * FogGrid.CELL;
    d.drawImage(this.fogMask(fog), -fog.extent, -fog.extent, span, span);
    // destination-in only clears inside the image's own box; beyond the world there is nothing to clear.

    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.drawImage(this.ground, 0, 0);
    g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clip(this.tablet);
    world(g);
    // What every child of Ur can draw from memory.
    g.fillStyle = 'rgba(72,104,112,.2)'; g.fill(P.water);
    if (plan.wall.line.length) { g.strokeStyle = 'rgba(88,52,26,.3)'; g.lineWidth = Math.max(7, 2 * px); g.lineJoin = 'round'; g.stroke(P.wall); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.detail, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.labels(g, plan, fog);
    this.drawMarkers(g);
    this.drawPlayer(g);
    g.restore();
    const p = this.game.player.position, here = plan.districts.find((q) => q.id === this.game.city.districtAt(p.x, p.z));
    this.title.replaceChildren(h('b', '', 'Ur'), here ? h('span', '', here.name) : '');
  }

  private sx(x: number) { return this.W / 2 + (x - this.cx) * this.scale; }
  private sy(z: number) { return this.H / 2 + (z - this.cz) * this.scale; }

  private taken: { x: number; y: number; w: number; h: number }[] = [];
  private claim(x: number, y: number, w: number, hh: number) {
    for (const r of this.taken) if (Math.abs(r.x - x) * 2 < r.w + w && Math.abs(r.y - y) * 2 < r.h + hh) return false;
    this.taken.push({ x, y, w, h: hh });
    return true;
  }

  private labels(g: CanvasRenderingContext2D, plan: CityPlan, fog: FogGrid) {
    const em = Math.max(13, this.H * 0.0185), s = this.scale;
    this.taken = [];
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const write = (text: string, x: number, y: number, size: number, font: string, a: number, spacing = '0px') => {
      if (x < -200 || y < -50 || x > this.W + 200 || y > this.H + 50) return;
      g.font = `${font} ${size}px "Gentium Book Plus", Georgia, serif`; g.letterSpacing = spacing;
      const w = g.measureText(text).width;
      if (!this.claim(x, y, w + 10, size * 1.15)) return;
      g.lineJoin = 'round'; g.lineWidth = size * 0.28; g.strokeStyle = 'rgba(222,194,152,.72)'; g.strokeText(text, x, y);
      g.fillStyle = `rgba(48,28,14,${a})`; g.fillText(text, x, y);
      g.letterSpacing = '0px';
    };
    const marks = plan.landmarks.filter((l) => l.known || fog.seen(l.x, l.z));
    const zig = marks.some((l) => /ziggurat/i.test(l.id + l.name));
    if (!zig) this.landmark(g, 0, 0, 'ziggurat');
    for (const l of marks) {
      const isZig = /ziggurat/i.test(l.id + l.name);
      if (s < 0.45 && !isZig && !l.known) { continue; }
      this.landmark(g, l.x, l.z, isZig ? 'ziggurat' : /gate/i.test(l.id) ? 'gate' : 'place');
      write(l.name, this.sx(l.x), this.sy(l.z) + em * 1.35, isZig ? em * 1.08 : em * 0.94, isZig ? '700' : '400', 0.95);
    }
    const known = knownRegions(this.names, fog, this.visited);
    for (const q of plan.districts) {
      const at = this.names.get(q.id);
      if (!at || !known.has(q.id) || q.kind === 'rampart' || s > 2.2) continue;
      write(q.name.toUpperCase(), this.sx(at.x), this.sy(at.z), em * 0.9, '700', 0.6, `${em * 0.2}px`);
    }
    if (s > 1.1) for (const b of plan.buildings) if (b.name && (s > 3.4 || !/^An? /.test(b.name)) && fog.seen(b.x, b.z) && !marks.some((l) => l.name === b.name || (l.place && l.place === b.place))) write(b.name, this.sx(b.x), this.sy(b.z), em * 0.82, 'italic 400', 0.85);
  }

  private landmark(g: CanvasRenderingContext2D, x: number, z: number, kind: GlyphKind) {
    this.glyph(g, this.sx(x), this.sy(z), kind, this.H * (kind === 'place' ? 0.014 : 0.024));
  }
  private glyph(g: CanvasRenderingContext2D, x: number, y: number, kind: GlyphKind, size: number) {
    g.save(); g.translate(x - size / 2, y - size / 2); g.scale(size / 16, size / 16);
    g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(240,216,176,.95)'; g.stroke(glyphPath(kind));
    g.fillStyle = GLYPH[kind].ink; g.fill(glyphPath(kind), 'evenodd'); g.restore();
  }

  private drawMarkers(g: CanvasRenderingContext2D) {
    const em = Math.max(13, this.H * 0.0185), m = Math.min(this.W, this.H) * 0.075;
    for (const k of this.markers()) {
      const p = posOf(k), goal = k.kind === 'objective' || k.kind === 'job' || k.kind === 'waypoint';
      let x = this.sx(p.x), y = this.sy(p.z);
      if (goal) { x = Math.max(m, Math.min(this.W - m, x)); y = Math.max(m, Math.min(this.H - m, y)); }
      this.glyph(g, x, y, k.kind, em * (goal ? 1.6 : 1.25));
      if (!k.label || k.kind === 'home') continue; // his house has its name already
      g.font = `700 ${em * 0.9}px "Gentium Book Plus", Georgia, serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
      const w = g.measureText(k.label).width, right = x + em * 1.1 + w < this.W - m;
      const lx = right ? x + em * 1.1 : x - em * 1.1 - w;
      if (!goal && !this.claim(lx + w / 2, y, w, em)) continue;
      g.lineJoin = 'round'; g.lineWidth = em * 0.3; g.strokeStyle = 'rgba(232,206,166,.9)'; g.strokeText(k.label, lx, y);
      g.fillStyle = goal ? '#8a3c10' : INK; g.fillText(k.label, lx, y);
    }
  }

  private drawPlayer(g: CanvasRenderingContext2D) {
    const p = this.game.player, r = this.H * 0.017;
    g.save(); g.translate(this.sx(p.position.x), this.sy(p.position.z));
    const halo = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.6);
    halo.addColorStop(0, 'rgba(255,244,214,.85)'); halo.addColorStop(1, 'rgba(255,244,214,0)');
    g.fillStyle = halo; g.beginPath(); g.arc(0, 0, r * 2.6, 0, 7); g.fill();
    g.rotate(headingOf(p.yaw));
    g.beginPath(); g.moveTo(0, -r * 1.25); g.lineTo(r * 0.85, r); g.lineTo(0, r * 0.5); g.lineTo(-r * 0.85, r); g.closePath();
    g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#fbeccb'; g.stroke(); g.fillStyle = '#244f9e'; g.fill();
    g.restore();
  }
}
