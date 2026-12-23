import type { CityPlan, Vec2, WallRun } from '../core/api';
import { heap } from './details';
import { Shape, type Frame, type Opt, type P3, type RGB } from './shape';

/** Warad-Sîn's wall on the rampart's crest (docs/v2/city.md §3). Local +x runs along it, -z faces out. */
export const WALL = {
  walk: 13, half: 1.75, batter: 0.3, parapet: 1.05, merlon: 0.75, parapetThick: 0.5, chunk: 58,
  tower: { half: 3.3, out: 2.3, every: 70 }, stair: { every: 150, run: 7.8, width: 1.35, steps: 30, from: 8 },
} as const;
const W = WALL;
type Height = (x: number, z: number) => number;

/** One run laid out: its frame, the lean of its ends where it meets a neighbour, and what stands on it. */
export interface Run {
  frame: Frame; L: number;
  /** How far the end faces lean along x per metre of z. */
  skew0: number; skew1: number;
  /** Tops of the wall along it: full height but for the torn ends at breaches. */
  tops: { x0: number; x1: number; y: number }[];
  towers: number[];
  /** Where flights up from the crest start, and which way they rise. */
  stairs: { x: number; dir: 1 | -1 }[];
  torn: [boolean, boolean];
}
const near = (a: Vec2, b: Vec2, d: number) => Math.hypot(a.x - b.x, a.z - b.z) < d;

export function layRuns(runs: readonly WallRun[], breaches: CityPlan['wall']['breaches']): Run[] {
  return runs.map((r) => {
    const L = Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z), dx = (r.b.x - r.a.x) / L, dz = (r.b.z - r.a.z) / L, inn = { x: -r.out.x, z: -r.out.z };
    const skew = (o: WallRun | undefined) => {
      if (!o) return 0;
      // The joint lies on the bisector of the two walls.
      const mx = -(r.out.x + o.out.x), mz = -(r.out.z + o.out.z), n = mx * inn.x + mz * inn.z;
      return (mx * dx + mz * dz) / n;
    };
    const torn: [boolean, boolean] = [breaches.some((b) => near(b, r.a, b.width / 2 + 4)), breaches.some((b) => near(b, r.b, b.width / 2 + 4))];
    const tops: Run['tops'] = [], steps = [[3, 9], [2.6, 10.1], [3.4, 11.1], [3, 12.1]] as const;
    let x0 = 0, x1 = L; const end: Run['tops'] = [];
    if (torn[0]) for (const [l, y] of steps) { tops.push({ x0, x1: x0 + l, y }); x0 += l; }
    if (torn[1]) for (const [l, y] of steps) { end.unshift({ x0: x1 - l, x1, y }); x1 -= l; }
    tops.push({ x0, x1, y: W.walk }, ...end);
    const towers: number[] = [], stairs: Run['stairs'] = [], m = x1 - x0;
    if (m > 26) { const n = Math.max(1, Math.round(m / W.tower.every)); for (let i = 0; i < n; i++) towers.push(x0 + ((i + 0.5) / n) * m); }
    if (m > 24) {
      const n = Math.max(1, Math.round(m / W.stair.every));
      for (let i = 0; i < n; i++) { const c = x0 + ((i + 0.5) / n) * m, run = W.stair.run + 1.6, dir = i % 2 ? -1 : 1; stairs.push({ x: c - (dir * run) / 2, dir }); }
    }
    return { frame: { x: r.a.x, z: r.a.z, rot: -Math.atan2(dz, dx) }, L, skew0: skew(runs.find((o) => o !== r && near(o.b, r.a, 0.2))), skew1: skew(runs.find((o) => o !== r && near(o.a, r.b, 0.2))), tops, towers, stairs, torn };
  });
}

/** Cut a run into pieces of about a chunk's length; each is one mesh. */
export function pieces(r: Run): [number, number][] {
  const n = Math.max(1, Math.round(r.L / W.chunk)), out: [number, number][] = [];
  for (let i = 0; i < n; i++) out.push([(r.L * i) / n, (r.L * (i + 1)) / n]);
  return out;
}

export function wallPiece(r: Run, k: number, from: number, to: number, heightAt: Height, lite: boolean): Shape {
  const s = new Shape(`wall ${k}:${from | 0}`, r.frame, lite), H = (x: number, z: number) => { const w = s.world(x, 0, z); return heightAt(w.x, w.z); };
  const end = (x: number, z: number) => (x < 0.01 ? x + z * r.skew0 : x > r.L - 0.01 ? x + z * r.skew1 : x);
  const T: RGB = [1.04, 1, 0.95];
  for (const t of r.tops) {
    const x0 = Math.max(from, t.x0), x1 = Math.min(to, t.x1); if (x1 - x0 < 0.02) continue;
    // Its foot goes down to the ground wherever the bank falls away (at gates and breaches).
    let foot = 8; for (let i = 0; i <= 4; i++) for (const z of [-2.2, 0, 2.2]) foot = Math.min(foot, H(x0 + ((x1 - x0) * i) / 4, z));
    const bottom = foot - 0.6, o = W.half + W.batter, h = W.half, whole = t.y === W.walk;
    const e = (x: number, z: number): [number, number] => [end(x, z), z];
    const [a0, a1, b0, b1] = [e(x0, -o), e(x1, -o), e(x0, -h), e(x1, -h)], [c0, c1] = [e(x0, h), e(x1, h)];
    s.face('mudbrick', a1[0], a1[1], a0[0], a0[1], bottom, t.y, T, Math.max(foot, 7.6), b1, b0);
    s.face('mudbrick', c0[0], c0[1], c1[0], c1[1], bottom, t.y, T, Math.max(foot, 7.6));
    const ends = s.tint({ tint: T }); s.quad('mudbrick', [a0[0], bottom, a0[1]], [c0[0], bottom, c0[1]], [c0[0], t.y, c0[1]], [b0[0], t.y, b0[1]], ends); s.quad('mudbrick', [c1[0], bottom, c1[1]], [a1[0], bottom, a1[1]], [b1[0], t.y, b1[1]], [c1[0], t.y, c1[1]], ends);
    s.quad(whole ? 'roof' : 'mudbrick', [c0[0], t.y, c0[1]], [c1[0], t.y, c1[1]], [b1[0], t.y, b1[1]], [b0[0], t.y, b0[1]], whole ? [1, 0.97, 0.92] : [1.1, 1.06, 1]);
    s.hull([[a0[0], bottom, a0[1]], [a1[0], bottom, a1[1]], [c1[0], bottom, c1[1]], [c0[0], bottom, c0[1]]], [[b0[0], t.y, b0[1]], [b1[0], t.y, b1[1]], [c1[0], t.y, c1[1]], [c0[0], t.y, c0[1]]], 'city_wall', 'mudbrick');
    if (!whole) { if (!lite) tornTop(s, x0, x1, t.y); continue; }
    parapets(s, r, x0, x1, end, lite);
    if (lite) continue;
    // Buttresses outside, and the patches where plaster still holds.
    const n = Math.max(1, Math.round((x1 - x0) / 7.5));
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) / n) * (x1 - x0); if (r.towers.some((q) => Math.abs(q - x) < W.tower.half + 1)) continue;
      s.hexa('mudbrick', [[x - 0.95, bottom, -o - 0.35], [x + 0.95, bottom, -o - 0.35], [x + 0.95, bottom, -o + 0.1], [x - 0.95, bottom, -o + 0.1]], [[x - 0.95, 12.6, -h - 0.35], [x + 0.95, 12.6, -h - 0.35], [x + 0.95, 12.6, -h + 0.1], [x - 0.95, 12.6, -h + 0.1]], { tint: T, skip: 's', foot });
      if (s.dice() > 0.35) { const w = 0.7 + 1.5 * s.dice(), y0 = 9 + 1.6 * s.dice(), y1 = Math.min(12.7, y0 + 0.9 + 1.7 * s.dice()), q = x + 3 * (s.dice() - 0.5); s.box('plaster', q - w, q + w, y0, y1, h - 0.02, h + 0.03, { solid: false, skip: 'n' }); }
      if (s.dice() > 0.3) { const w = 0.4 + 0.7 * s.dice(), y0 = 8.6 + 2.4 * s.dice(), q = x + 2.4 + s.dice() * 1.4, z = (y: number) => -(o - W.batter * ((y - bottom) / (13 - bottom))), y1 = y0 + 0.8 + s.dice(); s.quad('plaster', [q + w, y0, z(y0) - 0.03], [q - w, y0, z(y0) - 0.03], [q - w * 0.7, y1, z(y1) - 0.03], [q + w * 0.8, y1, z(y1) - 0.03], [1, 0.98, 0.94]); }
      if (s.dice() > 0.5) s.tuft(x + 2, H(x + 2, o + 0.1), o + 0.05, 0.4);
    }
  }
  for (const t of r.towers) if (t >= from && t < to) tower(s, t, lite);
  for (const f of r.stairs) if (f.x >= from && f.x < to) flight(s, f, lite);
  if (!lite) for (const [e, x] of [[0, 0], [1, r.L]] as const) if (r.torn[e] && x >= from - 0.01 && x <= to + 0.01) breachEnd(s, x, e ? 1 : -1, H);
  return s;
}

function parapets(s: Shape, r: Run, x0: number, x1: number, end: (x: number, z: number) => number, lite: boolean) {
  const { parapet: h, merlon, parapetThick: t, half } = W, y = W.walk, gapsOut = r.towers.map((q) => [q - W.tower.half + 0.4, q + W.tower.half - 0.4] as const), gapsIn = r.stairs.map((f) => { const a = f.x + f.dir * (W.stair.run - 0.2), b = f.x + f.dir * (W.stair.run + 1.6); return [Math.min(a, b), Math.max(a, b)] as const; });
  const split = (gaps: (readonly [number, number])[]) => { let out: [number, number][] = [[x0, x1]]; for (const [a, b] of gaps) out = out.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q] as [number, number]] : [[p, a] as [number, number], [b, q] as [number, number]].filter(([u, v]) => v - u > 0.05))); return out; };
  const strip = (a: number, b: number, z0: number, z1: number, top: number, o: Opt) => s.hexa('plaster', [[end(a, z0), y, z0], [end(b, z0), y, z0], [end(b, z1), y, z1], [end(a, z1), y, z1]], [[end(a, z0), top, z0], [end(b, z0), top, z0], [end(b, z1), top, z1], [end(a, z1), top, z1]], { solid: 'parapet', ...o });
  for (const [a, b] of split(gapsOut)) {
    if (lite) { strip(a, b, -half, -half + t, y + h + merlon * 0.6, {}); continue; }
    const n = Math.max(1, Math.round((b - a) / 5.7));
    for (let i = 0; i < n; i++) {
      const p = a + ((b - a) * i) / n, q = a + ((b - a) * (i + 1)) / n, d = s.dice(), worn = d < 0.1;
      strip(p, q, -half, -half + t, y + (worn ? 0.45 : h), { tint: worn ? 0.88 : 1 });
      if (worn) continue;
      const m = Math.max(1, Math.round((q - p) / 1.9));
      for (let j = 0; j < m; j++) { if (s.dice() < 0.08) continue; const c = p + ((j + 0.5) / m) * (q - p); s.box('plaster', c - 0.52, c + 0.52, y + h, y + h + merlon * 0.66, -half, -half + t, { solid: 'parapet' }); s.box('plaster', c - 0.26, c + 0.26, y + h + merlon * 0.66, y + h + merlon, -half + 0.02, -half + t - 0.02, { solid: false }); }
    }
  }
  for (const [a, b] of split(gapsIn)) strip(a, b, half - 0.35, half, y + 0.35, {});
}

function tower(s: Shape, x: number, lite: boolean) {
  const { half, out } = W.tower, z0 = -W.half - out, z1 = -W.half + 0.05, y = W.walk, T: RGB = [1.02, 0.98, 0.92], a = x - half, b = x + half, i = 0.3;
  s.hexa('mudbrick', [[a - i, 6.5, z0 - i], [b + i, 6.5, z0 - i], [b + i, 6.5, z1], [a - i, 6.5, z1]], [[a, y, z0], [b, y, z0], [b, y, z1], [a, y, z1]], { tint: T, top: 'roof', skip: 's', foot: 7.8, solid: 'city_wall' });
  battlement(s, a, b, z0, z1, y, 's', lite);
  if (lite) return;
  if (s.dice() > 0.45) awning(s, x, y, -W.half - 0.6, 2.1, 1.5);
  if (s.dice() > 0.6) s.mark('fire', x, y, -W.half - 0.9, { what: 'watch' });
}
/** A breast wall with stepped merlons round a platform; `open` names sides left out. */
export function battlement(s: Shape, x0: number, x1: number, z0: number, z1: number, y: number, open = '', lite = s.lite, o: { h?: number; gapE?: [number, number]; gapW?: [number, number] } = {}) {
  const t = 0.5, h = o.h ?? W.parapet + 0.1, m = W.merlon;
  const run = (alongX: boolean, a: number, b: number, c: number) => {
    const put = (p: number, q: number, ya: number, yb: number, solid: string | false, ins = 0) => (alongX ? s.box('plaster', p, q, ya, yb, c + ins, c + t - ins, { solid }) : s.box('plaster', c + ins, c + t - ins, ya, yb, p, q, { solid }));
    put(a, b, y, y + h + (lite ? m * 0.6 : 0), 'parapet'); if (lite) return;
    const n = Math.max(1, Math.round((b - a) / 1.8)); for (let j = 0; j < n; j++) { const k = a + ((j + 0.5) / n) * (b - a); put(k - 0.5, k + 0.5, y + h, y + h + m * 0.66, 'parapet'); put(k - 0.25, k + 0.25, y + h + m * 0.66, y + h + m, false, 0.02); }
  };
  const side = (c: number, gap?: [number, number]) => { if (!gap) run(false, z0, z1, c); else { if (gap[0] - z0 > 0.3) run(false, z0, gap[0], c); if (z1 - gap[1] > 0.3) run(false, gap[1], z1, c); } };
  if (!open.includes('n')) run(true, x0, x1, z0); if (!open.includes('s')) run(true, x0, x1, z1 - t);
  if (!open.includes('w')) side(x0, o.gapW); if (!open.includes('e')) side(x1 - t, o.gapE);
}
/** Four poles and a mat: shade for the man on watch. */
export function awning(s: Shape, x: number, y: number, z: number, hx: number, hz: number) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) s.post('wood', x + a * hx, z + b * hz, y, y + 2.45, 0.06, { sides: 5 });
  for (const b of [-1, 1]) s.box('wood', x - hx - 0.2, x + hx + 0.2, y + 2.4, y + 2.5, z + b * hz - 0.05, z + b * hz + 0.05, { solid: false });
  s.box('reed_mat', x - hx - 0.25, x + hx + 0.25, y + 2.5, y + 2.55, z - hz - 0.25, z + hz + 0.25, { solid: 'awning', skip: 'B', surface: 'reed' });
}
function flight(s: Shape, f: Run['stairs'][number], lite: boolean) {
  const { run, width, steps, from } = W.stair, z0 = W.half - 0.02, z1 = W.half + width, a = f.x, b = f.x + f.dir * run;
  s.stairs('bakedbrick', 'x', a, b, from, W.walk, z0, z1, { steps: lite ? 1 : steps, bottom: 6.8, tint: [1, 1, 1], skip: '0' });
  const [p, q] = f.dir > 0 ? [b, b + 1.6] : [b - 1.6, b]; s.box('mudbrick', p, q, 6.8, W.walk, z0, z1, { foot: 8, solid: 'stair', top: 'roof' });
}
/** Ragged courses along a torn top. */
function tornTop(s: Shape, x0: number, x1: number, y: number) {
  for (let i = 0; i < 9; i++) { const x = x0 + s.dice() * (x1 - x0 - 0.8), z = -W.half + s.dice() * (2 * W.half - 0.9), w = 0.3 + 0.6 * s.dice(), h = 0.1 * Math.ceil(s.dice() * 3); s.box('mudbrick', x, Math.min(x1, x + w), y, y + h, z, z + 0.35 + 0.4 * s.dice(), { solid: false, vary: 0.12 }); }
}
/** Where the gang is at work: fallen brick, a ramp of rubble one can scramble up, tools and baskets. */
function breachEnd(s: Shape, x: number, dir: 1 | -1, H: Height) {
  const at = (a: number, z: number, r: number, h: number) => heap(s, x + dir * a, H(x + dir * a, z), z, r, h);
  at(1.6, 0.4, 3.4, 2.5); at(3.4, 3.4, 2, 1); at(2.8, -3.4, 2.3, 1.2);
  const px = x + dir * 4.2, y = (z: number) => H(px, z);
  s.mark('work', px, y(1.6), 1.6, { what: 'demolition', rot: dir > 0 ? Math.PI : 0 }); s.mark('work', px - dir * 1, y(-1.8), -1.8, { what: 'demolition', rot: dir > 0 ? Math.PI : 0 });
  s.mark('prop_cluster', px, y(5.4), 5.4, { what: 'baskets' }); s.mark('prop_cluster', px - dir * 2, y(-6), -6, { what: 'bricks' });
  // A pole ladder against the face.
  const g = H(x + dir * 1.1, -1), foot = x + dir * 1.1, head = x + dir * 0.06; if (g > 8.4) return;
  for (const e of [-0.25, 0.25]) bar(s, 'x', foot, head, g, 9.5, -1 + e - 0.04, -1 + e + 0.04, 0.09);
  for (let y = g + 0.35, k = 0; y < 9.3; y += 0.35, k++) { const q = foot + (head - foot) * ((y - g) / (9.5 - g)); s.box('wood', q - 0.03, q + 0.03, y - 0.03, y + 0.03, -1.27, -0.73, { solid: false }); }
}
/** A straight timber that slopes along x or z, from (a, ya) to (b, yb). */
export function bar(s: Shape, axis: 'x' | 'z', a: number, b: number, ya: number, yb: number, c0: number, c1: number, thick: number, o: Opt = { solid: false }) {
  if (a > b) [a, b, ya, yb] = [b, a, yb, ya];
  // Steep ones keep their thickness along the ground.
  const steep = Math.abs(yb - ya) > b - a, t = steep ? 0 : thick, w = steep ? thick : 0, up = yb > ya ? 1 : -1;
  const [p, q, r, u]: [number, number][] = steep ? (up > 0 ? [[a, ya], [a + w, ya], [b + w, yb], [b, yb]] : [[b, yb], [b + w, yb], [a + w, ya], [a, ya]]) : [[a, ya - t], [b, yb - t], [b, yb], [a, ya]];
  const P = ([m, y]: [number, number], c: number): P3 => (axis === 'x' ? [m, y, c] : [c, y, m]);
  s.hexa('wood', axis === 'x' ? [P(p, c0), P(q, c0), P(q, c1), P(p, c1)] : [P(p, c0), P(p, c1), P(q, c1), P(q, c0)], axis === 'x' ? [P(u, c0), P(r, c0), P(r, c1), P(u, c1)] : [P(u, c0), P(u, c1), P(r, c1), P(r, c0)], o);
}
