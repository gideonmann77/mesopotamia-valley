import type { Building } from '../core/api';
import { carve, type Cut, type Room } from './carve';
import { bench, brickStack, FACING, heap, oven, pithos, portal, seated, shutDoor, torch, turned, type Side } from './details';
import { Shape, type P3, type RGB } from './shape';
import { emblem } from './ziggurat';

/**
 * The buildings of the sacred precinct (bible §2.2) and the city's other temples. Each is written
 * in its building's own frame, its floor at `baseY`. In the precinct local -z is north-east.
 */
type Make = (b: Building, lite: boolean) => Shape;
const TAN: RGB = [1.02, 0.97, 0.9];
const shape = (b: Building, lite: boolean) => new Shape(b.place ?? b.name ?? 'monument', b, lite);
const BUTTRESS = { pitch: 3.4, w: 1.5, d: 0.36 };

/** Warad-Sîn's great court: sunk below the ground around it, ringed by rooms, half-columns on its walls. */
export const greatCourt: Make = (b, lite) => {
  const clear = [[13, -22], [-26, 22], [0, 22], [33, -14], [33, 14]].map(([x, z]) => ({ x: x!, z: z! }));
  const s = shape(b, lite), B = b.baseY, F = B + 0.9, R = B + b.height, top = F + 2.7, rooms: Room[] = [
    { x0: -30.5, x1: 30.5, z0: -19.5, z1: 19.5, sky: true, floor: B + 0.03 },
    { x0: -33, x1: 33, z0: -22, z1: 22, sky: true, floor: F, columns: { r: 0.4, pitch: 1.02, h: 3.7, clear } },
  ], doors: Cut[] = [], cut = (x0: number, x1: number, z0: number, z1: number, t = top) => doors.push({ x0, x1, z0, z1, top: t, floor: F });
  const blind: [Side, number, number][] = [];
  for (let i = 0; i < 5; i++) {
    const x = -26 + i * 13;
    if (i % 2 === 0 || i === 1) { rooms.push({ x0: x - 5, x1: x + 5, z0: -28.4, z1: -23.5, floor: F }); cut(x - 0.8, x + 0.8, -23.5, -22); } else blind.push(['s', -22, x]);
    if (i < 4 && x < 18) { if (i % 2) { rooms.push({ x0: x - 5, x1: x + 5, z0: 23.5, z1: 28.4, floor: F }); cut(x - 0.8, x + 0.8, 22, 23.5); } else blind.push(['n', 22, x]); }
  }
  for (const z of [-14, 14]) blind.push(['w', 33, z]);
  // The sanctuary on the ziggurat's side: a broad room, the god's dais behind a curtain.
  rooms.push({ x0: -41, x1: -34.8, z0: -9, z1: 9, floor: F, ceil: R - 0.4 }); cut(-34.8, -33, -1.8, 1.8, F + 3.6);
  // The ways in, from Nanna's Way and from the storehouse passage.
  const d1 = 26, w = 3.2;
  rooms.push({ x0: d1 - 4, x1: d1 + 4, z0: 25.2, z1: 33.2, floor: F }); cut(d1 - w / 2, d1 + w / 2, 33.2, 36, F + 3.4); cut(d1 - w / 2, d1 + w / 2, 22, 25.2, F + 3.4);
  rooms.push({ x0: 36, x1: 46.5, z0: -4, z1: 4, floor: F }); cut(46.5, 50, -w / 2, w / 2, F + 3.4); cut(33, 36, -w / 2, w / 2, F + 3.4);
  carve(s, { x0: -b.hx, x1: b.hx, z0: -b.hz, z1: b.hz, bottom: B - 1.6, base: B, roof: R, rooms, doors, tint: TAN, footing: 1.3, buttress: BUTTRESS, parapet: 0.8, parapetThick: 0.55 });
  const steps = (side: Side, face: number, along: number, half: number, from: number, to: number) => {
    // From the ground at `face + run` up to the threshold.
    const [ax, dir] = side === 's' || side === 'n' ? ['z' as const, side === 's' ? 1 : -1] : ['x' as const, side === 'e' ? 1 : -1];
    s.stairs('bakedbrick', ax, face + dir * 2, face, from, to, along - half, along + half, { steps: 6, bottom: B - 0.6 });
  };
  steps('s', b.hz, d1, w / 2 + 0.6, B, F); steps('e', b.hx, 0, w / 2 + 0.6, B, F);
  portal(s, 's', b.hz, d1, w, F, F + 3.4, R, { tint: TAN, tower: 3, deep: 1.3, bottom: B - 1.6 }); portal(s, 'e', b.hx, 0, w, F, F + 3.4, R, { tint: TAN, tower: 3, deep: 1.3, bottom: B - 1.6 });
  // Down into the court from the middle of each side.
  const y0 = B + 0.03;
  s.stairs('bakedbrick', 'z', 17.5, 19.5, y0, F, 20, 32 - 1.5, { steps: 6, bottom: B - 0.3 }); s.stairs('bakedbrick', 'x', 28.5, 30.5, y0, F, -3, 3, { steps: 6, bottom: B - 0.3 });
  s.stairs('bakedbrick', 'x', -28.5, -30.5, y0, F, -4, 4, { steps: 6, bottom: B - 0.3 }); s.stairs('bakedbrick', 'z', -17.5, -19.5, y0, F, -3, 3, { steps: 6, bottom: B - 0.3 });
  if (lite) return s;
  for (const [side, face, at] of blind) shutDoor(s, side, face, at, 1.4, 2.2, F);
  // The dais, its curtain and the emblem before it.
  s.box('bakedbrick', -41, -39, F, F + 0.7, -3, 3); s.box('bakedbrick', -39, -38.4, F, F + 0.35, -3, 3); s.box('cloth', -40.1, -40, F + 0.7, F + 3.6, -3.4, 3.4, { solid: false, tint: [0.62, 0.24, 0.2], vary: 0 });
  s.mark('lamp', -38.7, F + 0.5, -2.2); s.mark('lamp', -38.7, F + 0.5, 2.2); s.mark('shrine', -37.4, F, 0, { rot: 0, what: 'nanna' });
  emblem(s, -28, y0, -7.5, 4.6); emblem(s, -28, y0, 7.5, 4.6);
  // Altars of brick and bitumen, the bases of stelae, a basin.
  s.box('bakedbrick', -21, -17.4, y0, y0 + 1.2, -1.8, 1.8, { solid: 'altar' }); s.box('bitumen', -20.8, -17.6, y0 + 1.2, y0 + 1.3, -1.6, 1.6, { solid: 'altar' }); s.box('bakedbrick', -17.4, -16.4, y0, y0 + 0.4, -1.8, 1.8, { solid: 'altar' });
  s.mark('smoke', -19.2, y0 + 1.5, 0, { size: 0.5 }); s.mark('shrine', -14.6, B, 0, { rot: Math.PI, what: 'altar' });
  for (let i = 0; i < 7; i++) { const x = -12 + i * 4.6; s.box('bakedbrick', x - 0.55, x + 0.55, y0, y0 + 0.55, -16.4, -15.3, { solid: 'stela_base' }); if (i % 3 !== 1) s.box('stone', x - 0.32, x + 0.32, y0 + 0.55, y0 + 1.7 + s.dice() * 0.7, -16, -15.75, { tint: i % 2 ? 0.55 : 1.05, solid: 'stela' }); }
  s.box('stone', 12, 14, y0, y0 + 0.9, 9, 11, { solid: 'basin', skip: 't' }); s.quad('water', [12.18, y0 + 0.78, 10.82], [13.82, y0 + 0.78, 10.82], [13.82, y0 + 0.78, 9.18], [12.18, y0 + 0.78, 9.18], [0.9, 0.95, 1]); for (const [x0, x1, z0, z1] of [[12, 14, 9, 9.18], [12, 14, 10.82, 11], [12, 12.18, 9, 11], [13.82, 14, 9, 11]] as const) s.box('stone', x0, x1, y0 + 0.7, y0 + 0.92, z0, z1, { solid: false, vary: 0 });
  boatOfLight(s, 6, y0, -3);
  for (const [x, z] of [[-23.9, 21.44], [2, 21.44], [16, 21.44], [-11, -21.44], [11, -21.44]] as const) torch(s, x, F + 2.2, z);
  for (const e of [-1, 1]) { s.mark('gate_post', d1 + e * 2.6, F, b.hz + 2.8, { rot: FACING.s, what: 'doorkeeper' }); s.mark('gate_post', b.hx + 2.8, F, e * 2.6, { rot: 0, what: 'doorkeeper' }); }
  s.mark('stand', 4, B, 6, { what: 'worship', radius: 6 });
  return s;
};

/** The processional boat of the moon god, up on trestles until the feast. */
function boatOfLight(s: Shape, x: number, y: number, z: number) {
  const L = 4.4, n = 14, up = (t: number) => 0.95 + 1.7 * Math.abs(t) ** 3.2, w = (t: number) => 0.78 * (1 - Math.abs(t) ** 2.6) + 0.04, dep = (t: number) => 0.62 * (1 - t * t * 0.7);
  for (let i = 0; i < n; i++) {
    const a = -1 + (2 * i) / n, b = a + 2 / n, P = (t: number, e: number, top: boolean): P3 => [x + t * L, y + up(t) + (top ? 0.12 : -dep(t) * 0.25), z + e * w(t) * (top ? 1 : 0.55)], k: RGB = [0.95, 0.85, 0.7], g: RGB = Math.abs(a + b) > 1.55 ? [1.5, 1.2, 0.6] : k;
    for (const e of [-1, 1]) { const q = [P(a, e, false), P(b, e, false), P(b, e, true), P(a, e, true)] as const; if (e > 0) { s.quad('wood', q[0], q[1], q[2], q[3], g); s.quad('wood', q[1], q[0], q[3], q[2], [0.5, 0.45, 0.4]); } else { s.quad('wood', q[1], q[0], q[3], q[2], g); s.quad('wood', q[0], q[1], q[2], q[3], [0.5, 0.45, 0.4]); } }
    s.quad('wood', P(a, -1, false), P(b, -1, false), P(b, 1, false), P(a, 1, false), [0.6, 0.5, 0.4]); s.quad('wood', P(a, 1, false), P(b, 1, false), P(b, -1, false), P(a, -1, false), [0.7, 0.6, 0.5]);
  }
  for (const e of [-1.9, 1.9]) { for (const o of [-0.6, 0.6]) s.box('wood', x + e - 0.08, x + e + 0.08, y, y + 0.85, z + o - 0.08, z + o + 0.08, { solid: false, tint: 0.8 }); s.box('wood', x + e - 0.1, x + e + 0.1, y + 0.75, y + 0.9, z - 0.85, z + 0.85, { solid: false, tint: 0.8 }); }
  s.block(x - 3, x + 3, y, y + 1.15, z - 0.7, z + 0.7, 'boat', 'wood');
  for (const e of [-0.9, 0.9]) for (const o of [-0.45, 0.45]) s.post('wood', x + e, z + o, y + 1, y + 2.6, 0.04, { solid: false }); s.box('cloth', x - 1.05, x + 1.05, y + 2.55, y + 2.62, z - 0.6, z + 0.6, { solid: false, tint: [0.95, 0.9, 0.8], skip: 'B' });
}

/** The god's storehouse: a block fifty-seven metres square of long parallel strong-rooms. */
export const ganunmah: Make = (b, lite) => {
  const s = shape(b, lite), B = b.baseY + 0.04, R = b.baseY + b.height, W = b.hx, c = b.court!, top = B + 2.4;
  const rooms: Room[] = [
    { x0: -c.hx, x1: c.hx, z0: -c.hz, z1: c.hz, sky: true }, { x0: -8.4, x1: 4, z0: -c.hz - 1.7, z1: -c.hz, sky: true },
    { x0: -23, x1: -17, z0: -3.6, z1: 3.6 }, { x0: 11.7, x1: 16.4, z0: -15, z1: 15, wall: 'plaster' }, { x0: 19.1, x1: 23.8, z0: -15, z1: 15, wall: 'plaster' },
  ];
  const doors: Cut[] = [
    { x0: -W, x1: -23, z0: -1.2, z1: 1.2, top: B + 2.8 }, { x0: -17, x1: -c.hx, z0: -0.9, z1: 0.9, top }, { x0: c.hx, x1: 11.7, z0: -0.75, z1: 0.75, top }, { x0: 16.4, x1: 19.1, z0: 10.5, z1: 11.8, top },
  ];
  carve(s, { x0: -W, x1: W, z0: -b.hz, z1: b.hz, bottom: b.baseY - 1.6, base: B, roof: R, rooms, doors, tint: [0.98, 0.94, 0.88], footing: 1.8, buttress: { pitch: 4.4, w: 2.2, d: 0.45 }, parapet: 0.7, parapetThick: 0.7, gaps: [{ x0: 2, x1: 4.6, z0: -12, z1: -9 }] });
  portal(s, 'w', -W, 0, 2.4, B, B + 2.8, R, { tint: [0.98, 0.94, 0.88], tower: 3.2, deep: 1.4, footing: 1.8, bottom: b.baseY - 1.6 });
  // The stair to the roof, in its slot beside the court.
  s.stairs('bakedbrick', 'x', -8.2, 3.2, B, R, -c.hz - 1.7, -c.hz - 0.1, { steps: 40, bottom: b.baseY - 0.2 }); s.box('bakedbrick', 3.2, 4, B, R, -c.hz - 1.7, -c.hz - 0.1, { solid: 'stair' });
  // The long walls show through the roof as low ridges, with hatches for light between them.
  for (let i = 0; i < 9; i++) {
    const x = -24 + i * 6; if (Math.abs(x) < 11) { s.box('plaster', x - 0.6, x + 0.6, R, R + 0.18, -25.5, -12.5, { solid: false }); s.box('plaster', x - 0.6, x + 0.6, R, R + 0.18, 12.5, 25.5, { solid: false }); } else s.box('plaster', x - 0.6, x + 0.6, R, R + 0.18, -25.5, 25.5, { solid: false });
    if (lite || i === 8) continue;
    for (const z of [-20, 20, ...(Math.abs(x + 3) > 12 ? [-7, 7] : [])]) { s.box('mudbrick', x + 2.4, x + 3.6, R, R + 0.45, z - 0.6, z + 0.6, { solid: 'hatch' }); s.box('shadow_door', x + 2.65, x + 3.35, R + 0.45, R + 0.46, z - 0.35, z + 0.35, { solid: false, vary: 0 }); }
  }
  if (lite) return s;
  // Every other strong-room is shut and sealed.
  for (const z of [-6, 6]) shutDoor(s, 'e', -c.hx, z, 1.1, 2, B);
  for (const x of [-5.5, 0, 5.5]) shutDoor(s, 'n', c.hz, x, 1.1, 2, B); shutDoor(s, 'w', c.hx, 6, 1.1, 2, B); shutDoor(s, 'w', c.hx, -6, 1.1, 2, B);
  // Oil, butter, honey and dates in jars let into brick benches.
  for (const [x0, x1] of [[11.7, 12.8], [22.7, 23.8]] as const) for (const e of [-1, 1]) {
    const [z0, z1] = e > 0 ? [2, 14.6] : [-14.6, -2]; s.box('bakedbrick', x0, x1, B, B + 0.5, z0, z1, { solid: 'bench' });
    for (let i = 0; i < 9; i++) pithos(s, (x0 + x1) / 2, B + 0.35, z0 + 0.7 + i * 1.38, 0.85 + 0.25 * s.dice());
  }
  for (const z of [-13, -9, -5, 5, 9]) s.mark('prop_cluster', 15.4, B, z, { what: z % 2 ? 'sacks' : 'baskets', rot: Math.PI });
  s.mark('lamp', 16.2, B + 1.7, 0); s.mark('lamp', 21.4, B + 1.7, 11.2); s.mark('lamp', -20, B + 1.9, 3.4);
  bench(s, -23, -17, 2.9, 3.6, B); s.mark('seat', -21, B, 2.6, { rot: FACING.n }); s.mark('stand', -20, B, -2, { what: 'guard' });
  // Where the god's goods are weighed.
  s.box('bakedbrick', -2.4, 2.4, B, B + 0.6, 4.4, 6.8, { solid: 'platform' }); s.post('wood', 0, 5.6, B + 0.6, B + 2.6, 0.07); s.box('wood', -0.9, 0.9, B + 2.5, B + 2.6, 5.56, 5.64, { solid: false }); for (const e of [-0.85, 0.85]) { s.box('rope', e - 0.012, e + 0.012, B + 1.5, B + 2.5, 5.59, 5.61, { solid: false }); s.post('copper', e, 5.6, B + 1.42, B + 1.5, 0.16, { r1: 0.24, solid: false, sides: 9 }); }
  s.mark('work', -3.2, B, 5.6, { what: 'weighing' });
  for (const e of [-1, 1]) s.mark('gate_post', -W - 2.4, B, e * 2.6, { rot: Math.PI, what: 'soldier' });
  return s;
};

/** The old gate of the terrace, walled into a shrine: oaths are sworn here and the judges sit. */
export const dublamah: Make = (b, lite) => {
  const s = shape(b, lite), B = b.baseY + 0.04, R = b.baseY + b.height, c = b.court!, F = B + 0.9, zc = c.oz + c.hz, cx = c.hx + 2.2;
  carve(s, { x0: -b.hx, x1: b.hx, z0: zc, z1: b.hz, bottom: b.baseY - 1.6, base: B, roof: R + 1.4, tint: [1.08, 1.03, 0.96], footing: 1.2, buttress: BUTTRESS, parapet: 0.9, parapetThick: 0.6,
    rooms: [{ x0: -6.4, x1: 6.4, z0: zc + 2.2, z1: b.hz - 2, floor: F, ceil: R, ground: 'bakedbrick' }], doors: [{ x0: -1.7, x1: 1.7, z0: zc, z1: zc + 2.2, top: F + 4.3, floor: F }] });
  // The forecourt: lower walls, open to the great way.
  carve(s, { x0: -b.hx, x1: b.hx, z0: -b.hz, z1: zc, bottom: b.baseY - 1.6, base: B, roof: B + 3.4, tint: TAN, footing: 1, buttress: BUTTRESS, parapet: 0.45,
    rooms: [{ x0: -cx, x1: cx, z0: c.oz - c.hz + 0.4, z1: zc, sky: true }], doors: [{ x0: -1.6, x1: 1.6, z0: -b.hz, z1: c.oz - c.hz + 0.4, top: B + 9 }] });
  portal(s, 'n', -b.hz, 0, 3.2, B, B + 2.9, B + 3.4, { tint: TAN, tower: 1.8, deep: 0.8, bottom: b.baseY - 1.6 });
  s.stairs('bakedbrick', 'z', zc - 2.4, zc, B, F, -3, 3, { steps: 6, bottom: B - 0.4 });
  portal(s, 'n', zc, 0, 3.4, F, F + 4.3, R + 1.4, { tint: [1.08, 1.03, 0.96], tower: 1.9, deep: 0.8, bottom: B - 0.4 });
  if (lite) return s;
  // The judges' bench along the back, the god's emblem and weapon in the middle.
  const z1 = b.hz - 2; bench(s, -6.2, -1.3, z1 - 0.8, z1, F, 0.5); bench(s, 1.3, 6.2, z1 - 0.8, z1, F, 0.5); s.box('bakedbrick', -1.1, 1.1, F, F + 0.8, z1 - 1.1, z1, { solid: 'altar' }); s.box('bitumen', -1, 1, F + 0.8, F + 0.86, z1 - 1, z1, { solid: false });
  emblem(s, 0, F + 0.8, z1 - 0.45, 1.5, 0.3);
  for (const x of [-4.6, -2.6, 2.6, 4.6]) s.mark('seat', x, F, z1 - 1, { rot: FACING.n, what: 'judge' });
  s.mark('shrine', 0, F, z1 - 2, { rot: FACING.s, what: 'oath' });
  for (const e of [-1, 1]) { s.mark('lamp', e * 6.1, F + 1.7, zc + 3.4); torch(s, e * 6.4, B + 2.1, -6.4); bench(s, e > 0 ? cx - 0.5 : -cx, e > 0 ? cx : -cx + 0.5, -5.4, -0.6, B); s.mark('seat', e * (cx - 0.7), B, -3, { rot: e > 0 ? Math.PI : 0, what: 'petitioner' }); s.mark('gate_post', e * 2.5, B, -b.hz - 1.7, { rot: FACING.n, what: 'doorkeeper' }); }
  s.mark('stand', 0, B, -b.hz - 7, { rot: FACING.n, what: 'judgment_gate', radius: 5 });
  s.box('stone', -5.4, -4.7, B, B + 1.9, -7, -6.7, { tint: 0.45, solid: 'stela' });
  return s;
};

/** The Gipar: Ningal's temple alive on the south-east, the priestess's residence shut on the north-west. */
export const gipar: Make = (b, lite) => {
  const s = shape(b, lite), B = b.baseY + 0.04, R = b.baseY + b.height, W = b.hx, D = b.hz, top = B + 2.3, C = b.court!, x0 = C.ox - C.hx, x1 = C.ox + C.hx;
  const rooms: Room[] = [
    { x0, x1, z0: -C.hz, z1: C.hz, sky: true, wall: 'plaster_white' },                                          // C7, the stela court
    { x0: 14, x1: 26, z0: -35.8, z1: -30.2, ground: 'bakedbrick' }, { x0: 14.5, x1: 25.5, z0: -28.4, z1: -11, sky: true }, // entrance and forecourt
    { x0: 11, x1: 27, z0: 11, z1: 16.4, ground: 'bakedbrick' }, { x0: 11, x1: 27, z0: 18.4, z1: 26, ceil: R - 0.4, ground: 'bakedbrick' }, // before the goddess, and her room
    { x0: 29, x1: 36, z0: 18.4, z1: 26, wall: 'plaster_white' }, { x0: 31.8, x1: 37, z0: -7, z1: 1.6, ground: 'bitumen' },        // bed-chamber; Bau
    { x0: 2.4, x1: 6.2, z0: -9.5, z1: 8, sky: true },                                                         // kitchen
    { x0: -1.5, x1: 0.9, z0: -36, z1: 36, sky: true, ground: 'dust' },                                        // the corridor that splits the house
    { x0: -29, x1: -15, z0: -16, z1: 0, sky: true, ground: 'dust', wall: 'plaster' }, { x0: -26, x1: -12, z0: 12, z1: 24, sky: true, ground: 'dust', wall: 'plaster' }, { x0: -13, x1: -4, z0: -14, z1: -8, wall: 'plaster', ground: 'dust' },
  ];
  const doors: Cut[] = [
    { x0: 18.7, x1: 21.3, z0: -D, z1: -35.8, top: B + 3 }, { x0: 19.1, x1: 20.9, z0: -30.2, z1: -28.4, top }, { x0: 18.8, x1: 21.2, z0: -11, z1: -C.hz, top: B + 2.9 },
    { x0: 17.4, x1: 20.6, z0: C.hz, z1: 11, top: B + 3.2 }, { x0: 17.8, x1: 20.2, z0: 16.4, z1: 18.4, top: B + 3 }, { x0: 27, x1: 29, z0: 21, z1: 22.3, top }, { x0: x1, x1: 31.8, z0: -3.6, z1: -2.2, top }, { x0: 6.2, x1: x0, z0: -2.7, z1: -1.4, top },
    { x0: 0.9, x1: 2.4, z0: 5, z1: 6.1, top: B + 2 }, { x0: -4, x1: -1.5, z0: -11.6, z1: -10.5, top: B + 2 }, { x0: -15, x1: -13, z0: -11.6, z1: -10.5, top: B + 2 }, { x0: -21, x1: -19.8, z0: 0, z1: 12, top: B + 2 },
  ];
  carve(s, { x0: -W, x1: W, z0: -D, z1: D, bottom: b.baseY - 1.6, base: B, roof: R, rooms, doors, tint: TAN, footing: 1.2, buttress: BUTTRESS, courtButtress: { pitch: 3.1, w: 1.1, d: 0.18 }, parapet: 0.6 });
  portal(s, 'n', -D, 20, 2.6, B, B + 3, R, { tint: TAN, tower: 2.6, deep: 1.1, bottom: b.baseY - 1.6 });
  if (lite) return s;
  portal(s, 's', C.hz, 19, 3.2, B, B + 3.2, R - 1.4, { tint: 1, tower: 1.6, deep: 0.4, footing: 0.02, torch: false });
  // The residence: nobody has been High Priestess for sixty years.
  shutDoor(s, 'n', -D, -20, 1.8, 2.5, B); for (const [z, x] of [[-16, -25], [-16, -18]] as const) shutDoor(s, 's', z, x, 1.1, 2, B); shutDoor(s, 'e', -29, -8, 1.1, 2, B); shutDoor(s, 'e', -26, 18, 1.1, 2, B); shutDoor(s, 'w', -12, 18, 1.1, 2, B); for (const z of [-24, 14, 28]) shutDoor(s, 'e', -1.5, z, 1, 2, B);
  for (let i = 0; i < 26; i++) { const k = i % 2; s.tuft(k ? -28.6 + s.dice() * 13 : -25.6 + s.dice() * 13, B, k ? -15.7 + s.dice() * 15 : 12.3 + s.dice() * 11, 0.3 + 0.25 * s.dice()); }
  heap(s, -27, B, -2.2, 1.5, 0.8); heap(s, -13.6, B, 22.2, 1.3, 0.7); s.box('bakedbrick', -23, -21, B, B + 0.6, -9, -7, { solid: 'altar', tint: 0.85 });
  // ── C7 (bible §2.2, to the measure) ──
  const cx = C.ox;
  s.box('bakedbrick', cx - 1.1, cx + 1.1, B, B + 0.9, -5.4, -3.2, { solid: 'platform' });                       // 2.20 m square, 0.90 m high
  { const y = B + 0.9, k: RGB = [0.3, 0.3, 0.32], z = -4.3; s.hexa('stone', [[cx - 0.42, y, z - 0.2], [cx + 0.42, y, z - 0.2], [cx + 0.42, y, z + 0.2], [cx - 0.42, y, z + 0.2]], [[cx - 0.34, y + 1.75, z - 0.16], [cx + 0.34, y + 1.75, z - 0.16], [cx + 0.34, y + 1.75, z + 0.16], [cx - 0.34, y + 1.75, z + 0.16]], { tint: k, vary: 0, solid: 'stela' }); s.hexa('stone', [[cx - 0.34, y + 1.75, z - 0.16], [cx + 0.34, y + 1.75, z - 0.16], [cx + 0.34, y + 1.75, z + 0.16], [cx - 0.34, y + 1.75, z + 0.16]], [[cx - 0.17, y + 2.02, z - 0.14], [cx + 0.17, y + 2.02, z - 0.14], [cx + 0.17, y + 2.02, z + 0.14], [cx - 0.17, y + 2.02, z + 0.14]], { tint: k, vary: 0, solid: false });
    // Lines of writing, too fine to read from here.
    for (let i = 0; i < 13; i++) for (const e of [-1, 1]) { const yy = y + 0.25 + i * 0.105, w = 0.4 - 0.045 * ((yy - y) / 1.75) * 1.2, o = e * (0.203 - 0.04 * ((yy - y) / 1.75)) + z, q = [[cx - w, yy, o], [cx + w, yy, o], [cx + w, yy + 0.018, o - e * 0.0004], [cx - w, yy + 0.018, o - e * 0.0004]] as P3[]; if (e > 0) s.quad('stone', q[0]!, q[1]!, q[2]!, q[3]!, [0.12, 0.12, 0.13]); else s.quad('stone', q[1]!, q[0]!, q[3]!, q[2]!, [0.12, 0.12, 0.13]); } }
  s.box('bitumen', cx + 4, cx + 5.55, B, B + 1.05, -4.8, -3.85, { solid: 'altar' });                                 // 1.55 × 0.95 × 1.05 m
  s.post('stone', cx - 4, -4.3, B, B + 0.8, 0.36, { r1: 0.42, sides: 10, tint: 1.25, solid: 'laver' }); s.post('copper', cx - 4, -4.3, B + 0.8, B + 1.02, 0.34, { r1: 0.6, sides: 14, solid: false, tint: 0.95 }); s.post('water', cx - 4, -4.3, B + 0.99, B + 1.025, 0.5, { r1: 0.55, sides: 14, solid: false, vary: 0 });
  for (let i = 0; i < 6; i++) { const z = 7.4, x = x0 + 1.6 + i * 1.5; if (Math.abs(x - 19) < 2.8) continue; s.box('bitumen', x - 0.45, x + 0.45, B, B + 0.4, z - 0.35, z + 0.35, { solid: 'stela_base' }); if (i % 2 === 0) s.box('stone', x - 0.27, x + 0.27, B + 0.4, B + 1.1 + s.dice() * 0.5, z - 0.12, z + 0.12, { tint: 1.45, solid: 'stela' }); }
  for (let i = 0; i < 4; i++) { const x = 23.6 + i * 1.6; s.box('bitumen', x - 0.45, x + 0.45, B, B + 0.4, 7.05, 7.75, { solid: 'stela_base' }); }
  bench(s, x1 - 0.55, x1, 1, 8, B, 0.42);
  // The water tank of bitumen, and the drain from it.
  for (const [a, c, d, e] of [[x0 + 0.6, x0 + 4.2, 3.4, 3.7], [x0 + 0.6, x0 + 4.2, 5.7, 6], [x0 + 0.6, x0 + 0.9, 3.7, 5.7], [x0 + 3.9, x0 + 4.2, 3.7, 5.7]] as const) s.box('bitumen', a, c, B, B + 0.7, d, e, { solid: 'tank' });
  s.quad('water', [x0 + 0.9, B + 0.52, 5.7], [x0 + 3.9, B + 0.52, 5.7], [x0 + 3.9, B + 0.52, 3.7], [x0 + 0.9, B + 0.52, 3.7], [0.75, 0.8, 0.85]); s.box('bitumen', x0 + 4.2, cx + 3, B, B + 0.012, 4.55, 4.75, { solid: false });
  s.mark('shrine', cx, B, -1.6, { rot: FACING.n, what: 'stela' }); s.mark('shrine', cx + 4.8, B, -2.8, { rot: FACING.n, what: 'altar' }); for (const [x, z] of [[x0 + 0.35, -7], [x1 - 0.35, -7]] as const) torch(s, x, B + 2.1, z);
  // ── the goddess's rooms ──
  s.box('bakedbrick', 15, 23, B, B + 0.35, 23, 26); s.box('bakedbrick', 16.6, 21.4, B + 0.35, B + 0.75, 24, 26); seated(s, 19, B + 0.75, 25.1, 2.3, 'n', 'wood', [1.35, 1.15, 0.85]); for (const e of [-1, 1]) { s.box('cloth', 19 + e * 2.6 - 0.9, 19 + e * 2.6 + 0.9, B + 0.4, B + 4.2, 23.4, 23.46, { solid: false, tint: [0.7, 0.3, 0.24], vary: 0 }); s.mark('lamp', 19 + e * 3.6, B + 0.7, 22.6); }
  s.box('bakedbrick', 18.2, 19.8, B, B + 0.9, 20.6, 21.4, { solid: 'altar' }); s.mark('shrine', 19, B, 19.6, { rot: FACING.s, what: 'ningal' }); s.mark('stand', 14, B, 13.6, { what: 'priest' });
  s.box('wood', 31.4, 33.6, B + 0.35, B + 0.5, 22.4, 25.4, { solid: 'bed' }); for (const x of [31.5, 33.5]) for (const z of [22.5, 25.3]) s.box('wood', x - 0.07, x + 0.07, B, B + 0.75, z - 0.07, z + 0.07, { solid: false }); s.box('cloth', 31.5, 33.5, B + 0.5, B + 0.62, 22.5, 25.3, { solid: false, tint: [0.8, 0.45, 0.32] }); s.mark('lamp', 30, B + 1.1, 25.4);
  seated(s, 35.6, B, -2.9, 0.75 * 2.2, 'w', 'stone', 0.24); s.mark('shrine', 33.6, B, -2.9, { rot: 0, what: 'bau' }); s.mark('lamp', 36, B + 0.4, -5.6); shutDoor(s, 'w', x1, 6.6, 1.1, 2, B);
  // ── the kitchen: well, scored butcher's table, beehive oven, double range ──
  oven(s, 4.3, B, -8, 1.2, 1.7, Math.PI / 2); s.mark('smoke', 4.3, B + 1.9, -8, { size: 0.9 }); for (const z of [-4.6, -3.2]) { s.box('bakedbrick', 2.4, 3.5, B, B + 0.55, z - 0.6, z + 0.6, { solid: 'range' }); s.box('shadow_door', 2.6, 3.3, B + 0.55, B + 0.56, z - 0.35, z + 0.35, { solid: false, vary: 0 }); }
  s.box('bakedbrick', 4.6, 6, B, B + 0.8, 0.6, 2.2, { solid: 'table' }); for (let i = 0; i < 6; i++) s.box('bakedbrick', 4.75 + i * 0.2, 4.77 + i * 0.2, B + 0.8, B + 0.806, 0.8 + s.dice() * 0.4, 1.9, { solid: false, tint: 0.25, vary: 0 });
  s.post('bakedbrick', 4.2, 6.2, B, B + 0.6, 0.62, { sides: 12, solid: 'well' }); s.post('shadow_door', 4.2, 6.2, B + 0.6, B + 0.61, 0.42, { sides: 12, solid: false, vary: 0 }); s.mark('work', 5, B, -5.6, { what: 'cook' });
  // The forecourt.
  for (const e of [-1, 1]) { bench(s, e > 0 ? 24.9 : 14.5, e > 0 ? 25.5 : 15.1, -26, -14, B); s.mark('gate_post', 20 + e * 2.3, B, -D - 1.9, { rot: FACING.n, what: 'doorkeeper' }); } emblem(s, 17, B, -13, 3.6); emblem(s, 23, B, -13, 3.6); s.mark('stand', 20, B, -20, { what: 'sweeper' }); s.mark('lamp', 14.4, B + 1.8, -33);
  return s;
};

/** Old kitchens and Nur-Adad's great oven, which roars day and night. */
export const kitchens: Make = (b, lite) => {
  const s = shape(b, lite), B = b.baseY + 0.04, R = b.baseY + b.height, c = b.court!;
  carve(s, { x0: -b.hx, x1: b.hx, z0: -b.hz, z1: b.hz, bottom: b.baseY - 1.4, base: B, roof: R, tint: [0.92, 0.87, 0.8], footing: 1, buttress: { pitch: 4, w: 1.6, d: 0.3 }, parapet: 0.5,
    rooms: [{ x0: c.ox - c.hx, x1: c.ox + c.hx, z0: -c.hz - 1.2, z1: c.hz + 1.2, sky: true, wall: 'plaster', groundTint: 0.75 }, { x0: -b.hx + 1.2, x1: c.ox - c.hx, z0: -5.2, z1: 5.2, sky: true, wall: 'plaster', ground: 'dust', groundTint: 0.6 }], doors: [{ x0: c.ox + c.hx, x1: b.hx, z0: -1, z1: 1, top: B + 2.4 }] });
  oven(s, -6.8, B, 0, 3.5, 5.2, 0);
  if (lite) return s;
  s.post('plaster', -7.6, 0, B + 4.6, B + 6.6, 0.75, { r1: 0.55, tint: 0.6, sides: 10 }); s.mark('smoke', -7.6, B + 6.8, 0, { size: 3 }); s.mark('oven', -2.6, B, 0, { rot: Math.PI, what: 'great_oven' });
  for (const e of [-1, 1]) { oven(s, 0.6, B, e * 4.6, 0.95, 1.4, e > 0 ? -Math.PI / 2 : Math.PI / 2); s.mark('smoke', 0.6, B + 1.5, e * 4.6, { size: 0.7 }); s.box('bakedbrick', 3.2, 6.6, B, B + 0.8, e > 0 ? 5 : -6.1, e > 0 ? 6.1 : -5, { solid: 'table' }); s.mark('work', 4.8, B, e * 3.9, { what: 'baker', rot: e > 0 ? FACING.s : FACING.n }); }
  s.mark('prop_cluster', 6.8, B, -3, { what: 'firewood' }); s.mark('prop_cluster', -1.2, B, 3, { what: 'baskets' }); brickStack(s, b.hx + 3, -5, b.baseY, 1.3, 0.8, 1.1); brickStack(s, b.hx + 3, -7.4, b.baseY, 1.3, 0.8, 0.8);
  return s;
};

/** Shulgi's palace, dead four hundred years: a mound of its own walls. */
export const ehursag: Make = (b, lite) => {
  const s = shape(b, lite), B = b.baseY - 0.05, W = b.hx, c = b.court!, N = lite ? 10 : 20, g = Array.from({ length: 144 }, (_, i) => s.dice(5000 + i));
  const noise = (x: number, z: number) => { const u = ((x + W) / (2 * W)) * 10.99, v = ((z + W) / (2 * W)) * 10.99, i = Math.min(10, Math.max(0, u | 0)), j = Math.min(10, Math.max(0, v | 0)), a = u - i, e = v - j, q = (m: number, n: number) => g[n * 12 + m]!; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - e) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * e; };
  const H = (x: number, z: number) => { const edge = Math.min(1, Math.max(0, W - Math.max(Math.abs(x), Math.abs(z))) / 9), hollow = Math.min(1, Math.max(0, Math.max(Math.abs(x - c.ox) - c.hx + 3, Math.abs(z - c.oz) - c.hz + 3) / 7)), way = z > -4 && z < 4 && x < c.ox ? Math.min(1, Math.max(0, Math.abs(z) - 1.8) / 4) : 1; return B - 0.25 + (0.3 + 3 * noise(x, z)) * edge * (0.12 + 0.88 * hollow) * (0.2 + 0.8 * way); };
  const v: number[] = [], ix: number[] = [], at = (i: number, j: number): P3 => { const x = -W + (2 * W * i) / N, z = -W + (2 * W * j) / N; return [x, H(x, z), z]; };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const q = at(i, j), w = s.world(q[0], q[1], q[2]); v.push(w.x, w.y, w.z); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, k = (q: P3): RGB => { const t = 0.8 + 0.35 * noise(-q[2], q[0]); return [t, t * 0.98, t * 0.95]; }, p = at(i, j), q = at(i + 1, j), r = at(i + 1, j + 1), t = at(i, j + 1); s.quad((i * 7 + j * 3) % 5 < 2 ? 'rubble' : 'dust', p, t, r, q, k(p), k(t), k(r), k(q)); ix.push(a, a + N + 1, a + N + 2, a, a + N + 2, a + 1); }
  if (!lite) s.solids.push({ kind: 'mesh', v, i: ix, part: 'mound', surface: 'mudbrick' });
  // What still stands of the walls: thick stubs, stepped and broken, the outer ones highest.
  const lines: [number, number, number, number, number][] = [[-26, -26, 26, -26, 3.8], [26, -26, 26, 26, 3.4], [26, 26, -26, 26, 3.8], [-26, 26, -26, 5, 3], [-26, -5, -26, -26, 3.4], [-26, -13, -8, -13, 2.2], [-8, -26, -8, -6, 2.6], [-8, 7, -8, 26, 2.4], [-26, 14, -8, 14, 1.8], [8, 12, 8, 26, 2.4], [-8, 12, 26, 12, 2.2], [20, -26, 20, 6, 2], [-17, 14, -17, 26, 1.6]];
  for (const [ax, az, bx, bz, h] of lines) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / (lite ? 8 : 2.7)), alongX = az === bz;
    for (let i = 0; i < n; i++) {
      const d = s.dice(); if (!lite && d < 0.16) continue;
      const m = (i + 0.5) / n, x = ax + (bx - ax) * m, z = az + (bz - az) * m, l = L / n / 2 + 0.02, t = 1.05, y = H(x, z), y1 = Math.max(y + 0.4, B + h * (lite ? 0.75 : 0.45 + 0.75 * d)), [hx, hz] = alongX ? [l, t] : [t, l], brick = d > 0.55;
      s.box(brick ? 'bakedbrick' : 'mudbrick', x - hx, x + hx, B - 0.8, y1, z - hz, z + hz, { foot: y, tint: 0.92, vary: 0.1, solid: 'ruin' });
      if (!lite && d > 0.4) s.box(brick ? 'bakedbrick' : 'mudbrick', x - hx * (alongX ? 0.55 : 0.8), x + hx * (alongX ? 0.4 : 0.8), y1, y1 + 0.25 + 0.4 * s.dice(), z - hz * (alongX ? 0.8 : 0.4), z + hz * (alongX ? 0.8 : 0.55), { tint: 0.95, vary: 0.1, solid: 'ruin' });
      if (!lite && d > 0.75) s.tuft(x, y1, z + 0.4, 0.45);
    }
  }
  if (lite) return s;
  for (const [x, z, r, h] of [[-15, -20, 3, 1.5], [15, 19, 2.6, 1.3], [-20, 20, 2.4, 1.2], [14, -19, 3, 1.4], [2, 9, 2, 0.9]] as const) heap(s, x, H(x, z), z, r, h);
  for (let i = 0; i < 70; i++) { const x = (s.dice() - 0.5) * 2 * (W - 3), z = (s.dice() - 0.5) * 2 * (W - 3); s.tuft(x, H(x, z), z, 0.35 + 0.35 * s.dice()); }
  s.mark('prop_cluster', c.ox, B + 0.1, c.oz + 4, { what: 'bricks' });
  return s;
};

/** The tombs of Shulgi and Amar-Sîn: robbed for brick, the stairs still going down into the vaults. */
export const mausolea: Make = (b, lite) => {
  const s = shape(b, lite), B = b.baseY + 0.04, P = B + 3.3, W = b.hx, D = b.hz, low = b.baseY - 3.4;
  // A platform with two vaults under it, each reached by its own stair.
  const rooms: Room[] = [{ x0: -10.5, x1: -7.3, z0: -5, z1: 3, sky: true, wall: 'bakedbrick' }, { x0: 6, x1: 9.2, z0: -4, z1: 4, sky: true, wall: 'bakedbrick' }, { x0: -5.5, x1: 3, z0: 3.4, z1: 8.6, wall: 'bakedbrick', ground: 'dust', ceil: P - 0.35 }, { x0: 10.8, x1: 15.6, z0: -3.5, z1: 8, wall: 'bakedbrick', ground: 'dust', ceil: P - 0.35 }];
  const doors: Cut[] = [{ x0: -10.5, x1: -5.5, z0: 4, z1: 5.8, top: B + 2.3 }, { x0: -10.5, x1: -7.3, z0: 3, z1: 4, top: B + 2.3 }, { x0: 9.2, x1: 10.8, z0: 2.2, z1: 3.8, top: B + 2.3 }];
  carve(s, { x0: -W, x1: W, z0: -D, z1: D, bottom: low, base: B, roof: P, rooms, doors, outer: 'bakedbrick', tint: 0.95, parapet: 0, buttress: { pitch: 4.2, w: 2, d: 0.4 }, roofMaterial: 'dust' });
  s.stairs('bakedbrick', 'z', 2.6, -4.8, B, P, -10.5, -7.3, { steps: 22, bottom: B - 0.3 }); s.stairs('bakedbrick', 'z', 3.2, -3.9, B, P, 6, 9.2, { steps: 22, bottom: B - 0.3 }).box('bakedbrick', 6, 9.2, B - 0.2, B + 0.03, 3.2, 4, { solid: false });
  // Up from the lane, through the gap where the door was.
  s.stairs('bakedbrick', 'x', -W - 6, -W, b.baseY - 0.1, P, -1.5, 1.5, { steps: 22, bottom: low });
  // The upper walls, taken down brick by brick to a ragged edge.
  const L: [number, number, number, number][] = [[-W, -D, W, -D], [W, -D, W, D], [W, D, -W, D], [-W, D, -W, 2], [-W, -2, -W, -D], [-2, -D, -2, -3]];
  for (const [ax, az, bx, bz] of L) { const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / (lite ? 6 : 2.2)), X = az === bz; for (let i = 0; i < n; i++) { const m = (i + 0.5) / n, d = s.dice(), l = len / n / 2 + 0.02; if (!lite && d < 0.22) continue; const ix = Math.sign(-(ax + bx)) * (X ? 0 : 0.9), iz = Math.sign(-(az + bz)) * (X ? 0.9 : 0), x = ax + (bx - ax) * m + ix, z = az + (bz - az) * m + iz; s.box('bakedbrick', x - (X ? l : 0.9), x + (X ? l : 0.9), P - 0.1, P + 0.3 + 2.4 * d * d, z - (X ? 0.9 : l), z + (X ? 0.9 : l), { vary: 0.1, solid: 'ruin' }); } }
  if (lite) return s;
  heap(s, 3, P, -7, 2.4, 1.1, 'bakedbrick'); heap(s, -13.5, P, 8, 2, 0.9, 'bakedbrick'); heap(s, 0.6, B, 7, 1.1, 0.6, 'bakedbrick'); heap(s, 14, B, 6.4, 1.2, 0.6, 'bakedbrick'); heap(s, -W - 2, b.baseY, -5, 2, 1, 'bakedbrick');
  s.box('bakedbrick', -4.6, -2.4, B, B + 0.7, 7, 8.4, { solid: 'bier' }); s.mark('prop_cluster', 0, P, 0, { what: 'bricks' }); for (let i = 0; i < 24; i++) s.tuft((s.dice() - 0.5) * 34, P, (s.dice() - 0.5) * 22, 0.35);
  return s;
};

/** The walled burial ground of the priestesses, kept and guarded. */
export const cemetery: Make = (b, lite) => {
  const t = turned(b), s = new Shape(b.place ?? 'cemetery', t.frame, lite), B = b.baseY + 0.02, c = t.court!;
  carve(s, { x0: -t.hx, x1: t.hx, z0: -t.hz, z1: t.hz, bottom: b.baseY - 1.4, base: B, roof: b.baseY + b.height, tint: TAN, footing: 0.6, parapet: 0, buttress: { pitch: 4, w: 1.3, d: 0.25 }, roofMaterial: 'plaster',
    rooms: [{ x0: -c.hx, x1: c.hx, z0: -c.hz, z1: c.hz, sky: true, ground: 'dust' }], doors: [{ x0: t.door - 0.7, x1: t.door + 0.7, z0: -t.hz, z1: -c.hz, top: B + 2.15 }] });
  if (lite) return s;
  for (let i = 0; i < 12; i++) {
    const x = (i % 3 - 1) * 5.6 + (s.dice() - 0.5), z = -13 + Math.floor(i / 3) * 8.4 + (s.dice() - 0.5), h = 0.5 + 0.35 * s.dice(), b0: P3[] = [[x - 0.95, B - 0.1, z - 1.5], [x + 0.95, B - 0.1, z - 1.5], [x + 0.95, B - 0.1, z + 1.5], [x - 0.95, B - 0.1, z + 1.5]], t0: P3[] = [[x - 0.35, B + h, z - 1.3], [x + 0.35, B + h, z - 1.3], [x + 0.35, B + h, z + 1.3], [x - 0.35, B + h, z + 1.3]];
    s.hexa(i % 4 ? 'plaster' : 'bakedbrick', b0, t0, { solid: 'grave', foot: B }); pithos(s, x + 1.4, B, z - 0.9, 0.4); if (i % 3 === 0) s.box('stone', x - 0.25, x + 0.25, B, B + 0.8, z - 1.95, z - 1.8, { tint: 1.2, solid: 'stela' });
  }
  s.mark('gate_post', t.door + 1.4, B, -t.hz - 1, { rot: FACING.n, what: 'doorkeeper' }); s.mark('shrine', 0, B, t.hz - 3.4, { what: 'offering', rot: FACING.s }); s.box('bakedbrick', -0.8, 0.8, B, B + 0.8, t.hz - 2.4, t.hz - 1.4, { solid: 'altar' });
  return s;
};

/** The elders' gate on the terrace's north-east edge: two towers and a lintel over the stair. */
export const gateOfNanna: Make = (b, lite) => {
  const s = shape(b, lite), Y = 10, R = Y + b.height, bottom = 6.6, T: RGB = [1.05, 1, 0.92];
  for (const e of [-1, 1]) {
    const [x0, x1] = e > 0 ? [2, b.hx] : [-b.hx, -2]; s.box('bakedbrick', x0, x1, bottom, Y + 1.6, -b.hz, b.hz, { foot: 8.4 }); s.box('plaster', x0, x1, Y + 1.6, R, -b.hz, b.hz, { tint: T, top: 'roof' });
    for (const x of [x0 + 0.7, x1 - 0.7]) for (const z of [-1, 1]) s.box('plaster', x - 0.5, x + 0.5, bottom, R + 0.7, z > 0 ? b.hz : -b.hz - 0.3, z > 0 ? b.hz + 0.3 : -b.hz, { tint: T, foot: Y - 1.4, solid: 'wall' });
    s.box('plaster', x0, x1, R, R + 0.7, -b.hz, -b.hz + 0.5, { tint: T, solid: 'parapet' }); s.box('plaster', x0, x1, R, R + 0.7, b.hz - 0.5, b.hz, { tint: T, solid: 'parapet' });
    if (!lite) { torch(s, e * 2.7, Y + 1.7, -b.hz - 0.55); torch(s, e * 2.7, Y + 2.2, b.hz + 0.55); }
  }
  s.box('plaster', -2, 2, Y + 4.4, R - 0.6, -b.hz + 0.7, b.hz - 0.7, { tint: T, skip: 'ewB', top: 'roof' }); s.box('wood', -2, 2, Y + 4.2, Y + 4.4, -b.hz + 0.6, b.hz - 0.6, { tint: 0.7, solid: false, skip: 'ewB' });
  if (lite) return s;
  // Benches for the elders on the terrace side.
  for (const e of [-1, 1]) { const x = e * 6.6; bench(s, x - 2.4, x + 2.4, b.hz + 0.35, b.hz + 0.9, Y); for (const k of [-1.2, 1.2]) s.mark('seat', x + k, Y, b.hz + 1.2, { rot: FACING.s, what: 'elder' }); }
  emblem(s, 3.4, Y, b.hz + 3.4, 3.4);
  return s;
};

/** Any other temple: a towered door, a court, the god's room behind it, the rest shut. */
export const temple: Make = (b, lite) => {
  const t = turned(b), s = new Shape(b.place ?? b.name ?? `temple ${b.id}`, t.frame, lite), B = b.baseY + 0.05, R = b.baseY + b.height, hx = t.hx, hz = t.hz, w = Math.min(t.width, 2.4), k = t.court ?? { ox: 0, oz: 0, hx: hx * 0.4, hz: hz * 0.3 };
  // The court drawn in where needed to leave a wall before it and a sanctuary behind.
  const cz0 = Math.max(-hz + 3.4, k.oz - k.hz), cz1 = Math.max(cz0 + 3, Math.min(hz - 5.6, k.oz + k.hz)), cx0 = Math.min(Math.max(-hx + 1.4, k.ox - k.hx), t.door - w / 2 - 0.4), cx1 = Math.max(Math.min(hx - 1.4, k.ox + k.hx), t.door + w / 2 + 0.4), mx = (cx0 + cx1) / 2, sw = Math.min(5, hx - 1.3), T: RGB = [1 + 0.08 * ((b.seed % 7) / 7), 0.99, 0.92];
  const rooms: Room[] = [{ x0: cx0, x1: cx1, z0: cz0, z1: cz1, sky: true, wall: 'plaster_white' }, { x0: Math.max(-hx + 1.2, mx - sw), x1: Math.min(hx - 1.2, mx + sw), z0: cz1 + 1.2, z1: hz - 1.2, floor: B + 0.3, ground: 'bakedbrick' }];
  carve(s, { x0: -hx, x1: hx, z0: -hz, z1: hz, bottom: b.baseY - 1.8, base: B, roof: R, tint: T, footing: 1, buttress: { pitch: 2.9, w: 1.2, d: 0.28 }, courtButtress: { pitch: 2.4, w: 0.8, d: 0.14 }, parapet: 0.6,
    rooms, doors: [{ x0: t.door - w / 2, x1: t.door + w / 2, z0: -hz, z1: cz0, top: B + 2.6 }, { x0: mx - 0.9, x1: mx + 0.9, z0: cz1, z1: cz1 + 1.2, top: B + 2.9, floor: B + 0.3 }] });
  portal(s, 'n', -hz, t.door, w, B, B + 2.6, R, { tint: T, tower: Math.min(1.8, Math.max(0.8, hx - Math.abs(t.door) - w / 2 - 0.8)), deep: 0.7, footing: 1, bottom: b.baseY - 1.8 });
  if (lite) return s;
  const S = rooms[1]!, z = S.z1, y = B + 0.3; s.box('bakedbrick', mx - 1.6, mx + 1.6, y, y + 0.55, z - 1.3, z, { solid: 'dais' }); seated(s, mx, y + 0.55, z - 0.55, 1.35, 'n', b.seed % 2 ? 'wood' : 'stone', b.seed % 2 ? [1.2, 1, 0.8] : 0.8);
  s.box('bakedbrick', mx - 0.5, mx + 0.5, y, y + 0.8, z - 2.5, z - 2, { solid: 'altar' }); for (const e of [-1, 1]) s.mark('lamp', mx + e * 1.9, y + 0.5, z - 0.8);
  s.mark('shrine', mx, y, z - 3, { rot: FACING.s, what: b.name ?? 'god' });
  if (cx1 - cx0 > 5) { s.box('bakedbrick', cx1 - 1.6, cx1 - 0.5, B, B + 0.8, cz1 - 1.7, cz1 - 0.6, { solid: 'altar' }); s.box('bitumen', cx1 - 1.55, cx1 - 0.55, B + 0.8, B + 0.84, cz1 - 1.65, cz1 - 0.65, { solid: false }); shutDoor(s, 'e', cx0, (cz0 + cz1) / 2, 0.95, 1.95, B); }
  return s;
};


/** Who builds what: null where the houses' builder does it. */
export function maker(b: Building): { make: Make; reach: number } | null {
  switch (b.place) {
    case 'place.nanna_great_court': return { make: greatCourt, reach: 170 };
    case 'place.ganunmah': return { make: ganunmah, reach: 160 };
    case 'place.dublamah': return { make: dublamah, reach: 150 };
    case 'place.ningal_temple': return { make: gipar, reach: 150 };
    case 'place.en_cemetery': return { make: cemetery, reach: 130 };
  }
  if (b.name === 'The Ehursag') return { make: ehursag, reach: 150 };
  if (b.name?.startsWith('The Mausolea')) return { make: mausolea, reach: 150 };
  if (b.name === 'The Gate of Nanna') return { make: gateOfNanna, reach: 190 };
  if (b.name?.includes('Great Oven')) return { make: kitchens, reach: 140 };
  if (b.kind === 'temple' && b.doors.length) return { make: temple, reach: 130 };
  return null;
}
