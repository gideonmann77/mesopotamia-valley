import type { Anchor, PropKind, Vec3 } from '../core/api';
import { hash32, rng, type Rng } from '../core/rng';
import { TABLE } from './models';

/**
 * What stands at each of the city's stall and prop_cluster anchors (city.md §8, bible §5).
 * Pure and repeatable: the same anchor is always dressed the same way.
 *
 * Local frame: +z is the way the anchor faces (out toward the customer, away from the
 * wall), +x to the side. A stall's frame starts SHIFT behind its anchor, which is the
 * middle of the table; the seller stands behind that.
 */
export interface Item {
  kind: PropKind;
  /** Which model of the kind: a tag ('barley', 'stack') or an index. */
  variant?: string | number;
  /** World position of its foot. */
  at: Vec3;
  rotY: number;
  /** Lying on its side along local x. */
  lie?: boolean;
  good?: string;
  /** What is in it. */
  holds?: 'oil' | 'beer' | 'water' | 'barley' | 'dates';
  name?: string;
  value?: number;
  forSale: boolean;
  /** Belongs to somebody even when nobody in particular is known. */
  claimed: boolean;
}
export type FixtureName = 'awning' | 'awning_down' | 'floor_mat' | 'brick_stack' | 'reed_shock' | 'rubbish' | 'net_rack' | 'clay_heap' | 'wheel' | 'cloth_line' | 'scales' | 'fish_line' | 'hay_stack' | 'wood_pile' | 'timber' | 'pitch' | `kind:${string}:${number}`;
export interface Fixture { shape: FixtureName; at: Vec3; rotY: number; tint?: [number, number, number]; scale?: number }
export interface Solid { at: Vec3; half: Vec3; rotY: number; part: string; surface: 'reed' | 'mudbrick' | 'dust' | 'wood' | 'bitumen' }
export interface Dressing {
  anchor: Anchor;
  stall: boolean;
  items: Item[];
  fixtures: Fixture[];
  solids: Solid[];
}

export const AWNING = { w: 2.7, d: 2.0, front: 2.0, back: 2.3, z: 0.75 };
export type Ground = (x: number, z: number) => number;
/** Is a circle here on open ground, not in a wall? Things that would not fit are left out. */
export type Clear = (x: number, z: number, r: number) => boolean;
const SHIFT = 0.85;

const STALL_TYPES: [RegExp, string][] = [
  [/fish/, 'fish'], [/bread|bak/, 'bread'], [/date|onion|fruit|veg|leek|garlic/, 'dates'], [/wool|cloth|textile|garment/, 'cloth'],
  [/oil|ghee|lamp/, 'oil'], [/beer|tavern|ale/, 'beer'], [/bead|jewel|seal|plaque|amulet/, 'trinkets'], [/sandal|leather|shoe/, 'sandals'], [/copper|metal|tin|smith/, 'copper'], [/barley|grain|flour|sesame|salt/, 'grain'],
  [/pot|jar|bowl|ware/, 'pottery'], [/mat|reed|basket/, 'mats'],
];
const CLUSTER_TYPES: [RegExp, string][] = [
  [/potter|kiln|drying_pot/, 'potter'], [/brick/, 'bricks'], [/hay|straw|fodder/, 'hay'], [/firewood|brush/, 'firewood'], [/timber|beam|log/, 'timber'], [/bitumen|pitch/, 'bitumen'], [/fish_rack|drying/, 'fish_rack'], [/rubbish|refuse|midden|dung/, 'rubbish'], [/net|fish/, 'nets'], [/reed/, 'reeds'],
  [/wool|fleece|loom|cloth/, 'wool'], [/sack|barley|grain|sesame/, 'sacks'], [/basket|date/, 'baskets'], [/bird|duck|goose|geese|dove|cage/, 'cages'],
  [/quern|mill|grind|kitchen|hearth/, 'kitchen'], [/crate|chest|cargo|bale|goods/, 'cargo'], [/beer|jar|pot|water|oil|storage/, 'jars'],
];
export const stallType = (what?: string) => STALL_TYPES.find(([r]) => r.test((what ?? '').toLowerCase()))?.[1] ?? 'mixed';
export const clusterType = (what?: string) => CLUSTER_TYPES.find(([r]) => r.test((what ?? '').toLowerCase()))?.[1] ?? 'mixed';

type Put = Partial<Omit<Item, 'kind' | 'at' | 'rotY'>> & { rot?: number };

const ROOM: Partial<Record<PropKind, number>> = { storage_jar: 0.33, sack: 0.3, bundle_wool: 0.28, crate: 0.32, chicken_cage: 0.3, basket: 0.22, net: 0.36, stool: 0.18, table: 0.5, oar: 0.5 };
const EVERYWHERE: Clear = () => true;

class Builder {
  items: Item[] = []; fixtures: Fixture[] = []; solids: Solid[] = [];
  readonly R: Rng;
  private c: number; private s: number;
  /** Turn about y that takes local +z to the way the anchor faces (Door.facing: 0 = +x). */
  readonly rot: number;
  constructor(readonly a: Anchor, private ground: Ground, private forSale: boolean, private claimed: boolean, private clear: Clear, private back = 0) {
    this.R = rng(hash32('dress', a.id));
    this.rot = a.rot + Math.PI / 2;
    this.c = Math.cos(this.rot); this.s = Math.sin(this.rot);
  }
  xz(x: number, z: number) { z -= this.back; return { x: this.a.x + x * this.c + z * this.s, z: this.a.z - x * this.s + z * this.c }; }
  private fits(x: number, z: number, r: number) { const p = this.xz(x, z); return this.clear(p.x, p.z, r); }
  /** World point at local x,z, `up` above the ground there (or above `floor`). */
  at(x: number, z: number, up = 0, floor?: number): Vec3 { const p = this.xz(x, z); return { x: p.x, y: (floor ?? this.ground(p.x, p.z)) + up, z: p.z }; }
  put(kind: PropKind, x: number, z: number, up: number, o: Put = {}, floor?: number) {
    const { rot, ...rest } = o;
    if (!this.fits(x, z, ROOM[kind] ?? 0.15)) return;
    this.items.push({ kind, at: this.at(x, z, up, floor), rotY: this.rot + (rot ?? this.R() * 6.283), forSale: this.forSale, claimed: this.claimed, ...rest });
  }
  fix(shape: FixtureName, x: number, z: number, up = 0, rot = 0, tint?: [number, number, number], scale?: number) { if (shape === 'awning' || this.fits(x, z, 0.35)) this.fixtures.push({ shape, at: this.at(x, z, up), rotY: this.rot + rot, tint, scale }); }
  solid(x: number, z: number, y0: number, hx: number, hy: number, hz: number, part: string, surface: Solid['surface'], rot = 0) {
    if (part === 'awning' || this.fits(x, z, 0.35)) this.solids.push({ at: this.at(x, z, y0 + hy), half: { x: hx, y: hy, z: hz }, rotY: this.rot + rot, part, surface });
  }
  /** n things in a row with a hand's unevenness. */
  row(kind: PropKind, n: number, x0: number, x1: number, z: number, up: number, o: Put | ((i: number) => Put) = {}, floor?: number, jitter = 0.012) {
    for (let i = 0; i < n; i++) this.put(kind, n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1) + this.R.range(-jitter, jitter), z + this.R.range(-jitter, jitter), up, typeof o === 'function' ? o(i) : o, floor);
  }
}

const TOP = TABLE.h + 0.003;

export function dressStall(a: Anchor, ground: Ground = () => a.y, clear: Clear = EVERYWHERE): Dressing {
  const b = new Builder(a, ground, true, true, clear, SHIFT), R = b.R, type = stallType(a.what);
  const tz = 0.85, floor = b.at(0, tz).y, tone = R.range(0.88, 1.08);
  const T = (kind: PropKind, x: number, dz: number, o: Put = {}, up = 0) => b.put(kind, x, tz + dz, TOP + up, o, floor);
  const rowT = (kind: PropKind, n: number, x0: number, x1: number, dz: number, o: Put | ((i: number) => Put) = {}, up = 0) => b.row(kind, n, x0, x1, tz + dz, TOP + up, o, floor);
  b.fix('awning', 0, AWNING.z, 0, 0, [tone * 0.95, tone * 0.88, tone * 1.2]);
  const hy = 0.05;
  b.solid(0, AWNING.z, (AWNING.front + AWNING.back) / 2 - hy, AWNING.w / 2, hy, AWNING.d / 2, 'awning', 'reed');
  b.put('table', 0, tz, 0.002, { variant: 0, rot: 0, forSale: false }, floor);
  if (R.chance(0.6)) b.put('stool', R.pick([-0.9, 0.9]), 0.32, 0.002, { forSale: false });
  const mat = () => b.fix('floor_mat', 0, 1.75, 0.012, 0, [0.8, 0.68, 0.85]);

  switch (type) {
    case 'pottery': {
      mat();
      rowT('bowl', 4, -0.72, -0.12, 0.2, (i) => ({ variant: i % 4 === 1 ? 3 : R.int(0, 2) }));
      rowT('pot', 2, -0.66, -0.3, -0.13); rowT('jar', 4, 0.02, 0.72, -0.14); rowT('beer_jug', 2, 0.14, 0.42, 0.17);
      T('lamp', 0.62, 0.12); T('lamp', 0.75, 0.2);
      b.row('jar', 5, -1.0, 0.5, 1.6, 0.016, {}); b.row('pot', 3, -0.85, 0.1, 2.02, 0.016); b.row('bowl', 2, 0.5, 0.85, 2.0, 0.016, { variant: 3 });
      b.put('storage_jar', 1.3, 0.95, 0.002, { good: 'item.jar', name: 'storage jar' }); b.put('storage_jar', -1.3, 0.9, 0.002, { good: 'item.jar', name: 'storage jar' });
      break;
    }
    case 'fish': {
      rowT('fish', 7, -0.7, 0.32, 0.15, (i) => ({ variant: 'one', rot: 1.57 + R.range(-0.12, 0.12) + (i % 2) * 0.05, good: 'item.grilled_fish' }));
      rowT('fish', 3, -0.62, 0.1, -0.17, () => ({ variant: 'string', rot: R.range(-0.3, 0.3), good: 'item.grilled_fish', value: 4, name: 'string of fish' }));
      T('fish', 0.6, 0.12, { variant: 'carp', rot: 0.25, name: 'fat carp', value: 5 }); T('fish', 0.55, -0.16, { variant: 'carp', rot: -0.2, name: 'fat carp', value: 5 });
      b.row('basket', 2, -0.85, -0.3, 1.55, 0.002, { variant: 'fish', good: 'good.dried_fish' }); b.put('basket', 0.75, 1.6, 0.002, { variant: 'fish', good: 'good.dried_fish' });
      b.put('jar', 1.15, 1.0, 0.002, { holds: 'water' }); b.put('net', -1.35, 0.9, 0.002, { forSale: false });
      b.fix('fish_line', 0, AWNING.z + AWNING.d / 2 - 0.12, 0);
      break;
    }
    case 'bread': {
      rowT('bread', 5, -0.68, 0.68, 0.17, { variant: 'stack', value: 4, name: 'four loaves', good: 'item.bread' }); rowT('bread', 6, -0.72, 0.72, -0.14, (i) => ({ variant: i % 2 ? 'loaf' : 'stack', value: i % 2 ? 1 : 4, name: i % 2 ? 'bread' : 'four loaves', good: 'item.bread' }));
      b.row('basket', 2, -0.7, 0.0, 1.55, 0.002, { variant: 'bread', name: 'basket of bread', value: 12 }); b.put('sack', 1.0, 1.55, 0.002, { variant: 'upright', name: 'sack of barley', good: 'good.barley' });
      b.put('jar', -1.2, 1.0, 0.002, { holds: 'water' });
      break;
    }
    case 'dates': {
      rowT('dates', 5, -0.66, 0.0, 0.17, () => ({ rot: R.range(-0.5, 0.5) })); rowT('dates', 4, -0.62, -0.08, -0.15, () => ({ rot: R.range(-0.5, 0.5) }));
      rowT('onions', 3, 0.3, 0.72, 0.16, () => ({ rot: 1.5 + R.range(-0.2, 0.2), good: 'item.onions' })); rowT('onions', 3, 0.3, 0.72, -0.17, () => ({ rot: 1.5 + R.range(-0.2, 0.2), good: 'item.onions' }));
      b.row('basket', 2, -0.95, -0.45, 1.55, 0.002, { variant: 'dates', good: 'good.dates' }); b.row('basket', 2, 0.15, 0.68, 1.55, 0.002, { variant: 'onions', name: 'basket of onions', value: 8 });
      b.put('sack', 1.2, 1.0, 0.002, { variant: 'upright', name: 'sack of barley', good: 'good.barley' });
      b.fix('scales', 0.9, AWNING.z + AWNING.d / 2 - 0.1);
      break;
    }
    case 'cloth': {
      for (const x of [-0.62, -0.19, 0.24, 0.67]) for (let k = 0, n = R.int(1, 3); k < n; k++) T('cloth', x + R.range(-0.012, 0.012), R.range(-0.03, 0.03), { rot: R.range(-0.05, 0.05), good: 'good.textile', name: 'woollen cloth' }, k * 0.108);
      b.row('bundle_wool', 2, -0.85, -0.2, 1.6, 0.002, () => ({ rot: R.range(-0.15, 0.15), good: 'good.wool' })); b.put('bundle_wool', -0.52, 1.6, 0.365, { rot: 0.1, good: 'good.wool' });
      b.put('basket', 0.75, 1.6, 0.002, { variant: 'empty' });
      b.fix('cloth_line', 0, AWNING.z - AWNING.d / 2 + 0.1);
      break;
    }
    case 'oil': {
      rowT('jar', 6, -0.72, 0.42, -0.13, { good: 'good.sesame_oil', holds: 'oil' }); rowT('pot', 2, 0.1, 0.4, 0.17, { good: 'good.ghee' }); rowT('lamp', 5, -0.72, -0.2, 0.19);
      T('beer_jug', 0.7, 0.0, { name: 'oil jug', holds: 'oil' });
      b.row('storage_jar', 2, -0.95, -0.25, 1.65, 0.002, { holds: 'oil', name: 'great jar of oil', value: 860 }); b.put('storage_jar', 1.3, 0.95, 0.002, { holds: 'oil', name: 'great jar of oil', value: 860 });
      b.fix('scales', 0.9, AWNING.z + AWNING.d / 2 - 0.1);
      break;
    }
    case 'beer': {
      rowT('beer_jug', 5, -0.7, 0.35, -0.13, { good: 'good.beer', holds: 'beer' }); rowT('bowl', 6, -0.72, 0.6, 0.18, { variant: 1 });
      b.row('storage_jar', 2, 0.95, 1.6, 1.0, 0.002, { holds: 'beer', name: 'beer vat', value: 60 }); b.row('stool', 3, -0.8, 0.6, 1.8, 0.002, { forSale: false }, undefined, 0.12);
      break;
    }
    case 'copper': {
      rowT('ingot', 5, -0.72, 0.0, 0.2, { good: 'good.copper' }); rowT('ingot', 3, -0.68, -0.25, -0.02, { good: 'good.copper' }); rowT('ingot', 2, 0.6, 0.78, 0.2, { good: 'good.copper' });
      T('stick', 0.1, -0.24, { rot: 0.05, good: 'item.axe', name: 'copper axe', variant: 'axe' }); T('bowl', 0.4, 0.0, { variant: 'copper', good: 'item.copper_bowl', name: 'copper bowl' }); T('bowl', 0.2, 0.18, { variant: 'copper', good: 'item.copper_bowl', name: 'copper bowl' });
      b.put('crate', -0.9, 1.5, 0.002, { rot: 0.1, name: 'chest', forSale: true }); b.put('basket', 0.8, 1.5, 0.002, { variant: 'empty' });
      b.fix('scales', 0.9, AWNING.z + AWNING.d / 2 - 0.1);
      break;
    }
    case 'trinkets': {
      rowT('bowl', 4, -0.7, 0.05, 0.17, (i) => (i % 2 ? { variant: 0, name: 'bowl' } : { variant: 'beads', good: 'good.carnelian', name: 'string of carnelian' }));
      rowT('tablet', 5, -0.72, 0.0, -0.14, () => ({ variant: 2, rot: R.range(-0.15, 0.15), good: 'item.clay_plaque', name: 'clay plaque' }));
      T('crate', 0.52, 0, { variant: 0, rot: 0.08, name: 'seal-cutter\u2019s box' }); b.put('basket', 0.7, 1.5, 0.002, { variant: 'empty' }); b.fix('scales', 0.9, AWNING.z + AWNING.d / 2 - 0.1);
      T('lamp', 0.24, 0.24); T('lamp', 0.2, -0.2); mat();
      break;
    }
    case 'sandals': {
      rowT('bowl', 5, -0.68, 0.68, 0.16, () => ({ variant: 'sandals', rot: R.range(-0.2, 0.2), good: 'item.sandals', name: 'sandals' })); rowT('bowl', 4, -0.6, 0.3, -0.16, () => ({ variant: 'sandals', rot: R.range(-0.2, 0.2), good: 'item.sandals', name: 'sandals' }));
      b.row('basket', 2, -0.8, -0.2, 1.55, 0.002, { variant: 'empty' }); b.fix('cloth_line', 0, AWNING.z - AWNING.d / 2 + 0.1);
      break;
    }
    case 'grain': {
      b.row('sack', 4, -1.0, 0.8, 1.6, 0.002, { variant: 'upright', name: 'sack of barley', good: 'good.barley', holds: 'barley' }); rowT('basket', 3, -0.55, 0.5, 0, { variant: 'barley', name: 'basket of barley', value: 6, holds: 'barley' });
      T('bowl', 0.76, 0.22, { name: 'measuring pot', variant: 1 }); b.fix('scales', 0.9, AWNING.z + AWNING.d / 2 - 0.1);
      break;
    }
    case 'mats': {
      const roll: Put = { variant: 'mats', rot: 0, good: 'good.reed_mats' };
      for (const [x, z, y] of [[-0.35, -0.12, 0], [-0.35, 0.13, 0], [-0.35, 0, 0.205]]) T('bundle_reeds', x!, z!, { ...roll, rot: R.range(-0.03, 0.03) }, y);
      rowT('basket', 1, 0.5, 0.62, 0.05, (i) => ({ variant: 'empty', name: i ? 'basket' : 'basket' }));
      b.row('basket', 3, -0.9, 0.2, 1.65, 0.002, { variant: 'empty' }); b.put('bundle_reeds', 1.2, 0.95, 0.002, { variant: 'reeds' }); b.put('bundle_reeds', 1.55, 0.8, 0.002, { variant: 'reeds' });
      break;
    }
    default: {
      rowT('jar', 2, -0.7, -0.4, -0.12); rowT('bowl', 3, -0.7, -0.2, 0.18); rowT('onions', 2, 0.1, 0.35, 0.1, { rot: 1.5, good: 'item.onions' }); T('dates', 0.62, 0.15, { rot: 0 }); T('cloth', 0.55, -0.15, { rot: 0, good: 'item.shawl', name: 'shawl' });
      b.row('basket', 3, -0.9, 0.4, 1.55, 0.002, (i) => ({ variant: ['dates', 'onions', 'barley'][i]!, value: 8 })); b.put('storage_jar', 1.3, 0.95, 0.002, { good: 'item.jar', name: 'storage jar' });
    }
  }
  return { anchor: a, stall: true, items: b.items, fixtures: b.fixtures, solids: b.solids };
}

export function dressCluster(a: Anchor, ground: Ground = () => a.y, clear: Clear = EVERYWHERE): Dressing {
  const type = clusterType(a.what), owned = !['rubbish', 'bricks', 'reeds', 'hay'].includes(type);
  const b = new Builder(a, ground, false, owned, clear), R = b.R;
  switch (type) {
    case 'potter':
      for (let r = 0; r < 4; r++) b.row(r === 3 ? 'bowl' : r === 1 ? 'pot' : 'jar', 6 - (r === 0 ? 1 : 0), -1.25, 1.25, 0.2 + r * 0.42, 0.002, (i) => ({ variant: r === 3 ? i % 3 : r === 1 ? 0 : (r + (i > 3 ? 1 : 0)) % 3, name: 'new pot' }), undefined, 0.03);
      b.row('storage_jar', 3, -1.3, 0.3, -0.55, 0.002, { good: 'item.jar', name: 'storage jar' }, undefined, 0.04);
      b.fix('clay_heap', 1.45, -0.7); b.fix('wheel', 1.95, 0.25); b.put('stool', 2.0, -0.35, 0.002); b.put('jar', 2.3, 0.6, 0.002, { holds: 'water' }); b.put('basket', 2.1, 1.1, 0.002, { variant: 'empty' });
      break;
    case 'bricks': {
      // Three steps: a man can walk up it to a wall top.
      const h = 0.45;
      [[-1.05, 1], [0, 2], [1.05, 3]].forEach(([x, n]) => {
        for (let k = 0; k < n!; k++) b.fix('brick_stack', x! + R.range(-0.02, 0.02), 0, k * h, k % 2 ? Math.PI : 0, [1, 1, 1]);
        b.solid(x!, 0, 0, 0.52, (h * n!) / 2, 0.42, 'brick_pile', 'mudbrick');
      });
      b.row('brick', 4, -0.8, 0.9, 0.8, 0.002, {}, undefined, 0.12); b.put('brick', -1.0, 0.1, 0.453, { rot: 0.3 }, b.at(-1.05, 0).y); b.put('basket', -1.7, 0.4, 0.002, { variant: 'empty' });
      break;
    }
    case 'reeds':
      b.fix('reed_shock', 0, 0, 0, 0, [0.95, 0.88, 1.25]); b.fix('reed_shock', 1.35, 0.15, 0, 1.3, [0.85, 0.8, 1.1]);
      for (const x of [0, 1.35]) b.solid(x, x ? 0.15 : 0, 0, 0.42, 0.8, 0.42, 'reed_bundle', 'reed');
      b.row('bundle_reeds', 2, -1.1, -0.75, -0.1, 0.002, { variant: 'reeds' }); b.put('bundle_reeds', 0.5, 1.0, 0.002, { variant: 'reeds', lie: true, rot: 0.1 }); b.put('bundle_reeds', 0.6, 1.34, 0.002, { variant: 'reeds', lie: true, rot: -0.06 });
      break;
    case 'rubbish':
      b.fix('rubbish', 0, 0, -0.03, R() * 6, undefined, R.range(0.85, 1.25)); b.solid(0, 0, -0.1, 0.75, 0.17, 0.75, 'dung_heap', 'dust');
      b.put('stone', 1.1, 0.5, 0.002); b.put('stone', -0.9, 0.9, 0.002); b.put('stone', 1.3, 0.2, 0.002); if (R.chance(0.6)) b.put('stick', -1.1, -0.4, 0.002); if (R.chance(0.5)) b.put('basket', 0.4, 1.25, 0.002, { variant: 'empty', name: 'old basket' }); if (R.chance(0.5)) b.put('bowl', 1.2, -0.5, 0.002);
      break;
    case 'hay':
      b.fix('hay_stack', 0, 0, -0.03, R() * 6); b.solid(0, 0, 0, 0.75, 0.6, 0.75, 'hay', 'reed'); b.put('stick', 1.1, 0.3, 0.002); b.put('basket', -1.15, 0.35, 0.002, { variant: 'empty' });
      break;
    case 'firewood':
      b.fix('wood_pile', 0, 0); b.solid(0, 0, 0, 0.7, 0.24, 0.24, 'wood_pile', 'wood'); b.row('stick', 3, -0.5, 0.5, 0.42, 0.002, () => ({ rot: R.range(-0.5, 0.5), name: 'stick' }));
      break;
    case 'timber':
      b.fix('timber', 0, 0); b.solid(0, 0, 0, 1.5, 0.2, 0.3, 'timber', 'wood'); b.solid(0, -0.08, 0.4, 1.5, 0.1, 0.18, 'timber', 'wood');
      break;
    case 'bitumen':
      for (const [x, k] of [[-0.55, 0], [0, 0], [0.55, 0], [-0.28, 1], [0.28, 1]] as const) b.fix('pitch', x, 0, k * 0.27, R.range(-0.2, 0.2));
      b.solid(0, 0, 0, 0.8, 0.26, 0.24, 'pitch', 'bitumen'); b.put('basket', 1.2, 0.05, 0.002, { variant: 'empty' }); b.put('storage_jar', -1.3, 0, 0.002, { good: 'item.jar', name: 'storage jar' });
      break;
    case 'fish_rack':
      b.fix('net_rack', 0, 0); b.fix('fish_line', 0, 0.12, -0.32); b.put('basket', -0.6, 0.55, 0.002, { variant: 'fish', good: 'good.dried_fish' }); b.put('basket', 0.5, 0.6, 0.002, { variant: 'fish', good: 'good.dried_fish' }); b.put('fish', 0.05, 0.6, 0.002, { variant: 'string' });
      break;
    case 'nets':
      b.fix('net_rack', 0, 0); b.put('net', -0.8, 0.9, 0.002); b.put('net', 0.35, 1.1, 0.002); b.put('basket', 1.3, 0.9, 0.002, { variant: 'fish', good: 'good.dried_fish' }); b.put('basket', 1.65, 0.45, 0.002, { variant: 'empty' }); b.put('oar', 0, -0.45, 0.002, { rot: 0.04 }); b.put('oar', 0.1, -0.62, 0.002, { rot: -0.03 });
      break;
    case 'wool':
      b.row('bundle_wool', 3, -0.65, 0.65, 0, 0.002, () => ({ rot: R.range(-0.08, 0.08), good: 'good.wool' })); b.row('bundle_wool', 2, -0.32, 0.32, 0, 0.365, () => ({ rot: R.range(-0.08, 0.08), good: 'good.wool' })); b.put('basket', 1.3, 0.3, 0.002, { variant: 'empty' }); b.put('cloth', -1.2, 0.2, 0.002, { rot: 0.3, good: 'good.textile' });
      break;
    case 'sacks': {
      // Stairs of sacks: one, two, then four high.
      const step = 0.225;
      [[0.95, 1], [0.5, 2], [0.05, 4]].forEach(([z, n], row) => {
        for (let k = 0; k < n!; k++) for (const x of [-0.72, 0, 0.72]) b.fix(`kind:sack:0`, x + R.range(-0.02, 0.02) + (k % 2) * 0.05, z! + R.range(-0.01, 0.01), k * step + 0.115, R.range(-0.05, 0.05), R.pick([[0.62, 0.47, 0.3], [0.52, 0.4, 0.26], [0.7, 0.55, 0.38]]));
        b.solid(0, z!, 0, 1.08, (n! * step) / 2, row === 2 ? 0.24 : 0.23, 'sacks', 'dust');
      });
      b.put('sack', -1.5, 0.4, 0.002, { variant: 'upright', good: 'good.barley', name: 'sack of barley', holds: 'barley' }); b.put('sack', -1.45, 0.95, 0.002, { variant: 'upright', good: 'good.barley', name: 'sack of barley', holds: 'barley' }); b.put('basket', 1.5, 0.6, 0.002, { variant: 'barley', holds: 'barley' });
      break;
    }
    case 'baskets':
      b.row('basket', 3, -0.75, 0.35, 0, 0.002, (i) => ({ variant: ['dates', 'empty', 'onions'][i]! })); b.row('basket', 2, -0.45, 0.1, 0.55, 0.002, (i) => ({ variant: i ? 'empty' : 'barley' })); b.put('basket', 0.9, 0.3, 0.002, { variant: 'empty' });
      break;
    case 'cages':
      b.row('chicken_cage', 2, -0.35, 0.35, 0, 0.002, () => ({ rot: R.range(-0.08, 0.08) })); b.put('chicken_cage', 0, 0, 0.425, { rot: 0.1 }); b.put('basket', 1.0, 0.2, 0.002, { variant: 'barley' });
      break;
    case 'kitchen':
      b.put('quern', 0, 0.3, 0.002, { rot: 0.1 }); b.put('sack', -0.8, 0, 0.002, { variant: 'upright', good: 'good.barley', name: 'sack of barley', holds: 'barley' }); b.put('basket', 0.7, 0.15, 0.002, { variant: 'barley' }); b.put('pot', 0.55, 0.7, 0.002); b.put('bowl', 0.2, 0.75, 0.002); b.put('jar', -0.4, -0.1, 0.002, { holds: 'water' });
      break;
    case 'cargo':
      b.row('crate', 2, -0.6, 0.2, 0, 0.002, () => ({ variant: 1, rot: R.range(-0.06, 0.06) })); b.put('crate', -0.2, 0, 0.345, { variant: 0, rot: 0.1 }); b.put('bundle_wool', 0.95, 0.05, 0.002, { rot: 0.1, good: 'good.wool' }); b.row('jar', 3, -0.7, -0.1, 0.6, 0.002, { good: 'good.sesame_oil', holds: 'oil' }); b.put('sack', 0.8, 0.7, 0.002, { variant: 'lying', rot: 0.3, good: 'good.barley', holds: 'barley' });
      break;
    case 'jars':
      b.row('storage_jar', 3, -1.0, 0.45, 0, 0.002, (i) => ({ holds: (['water', 'barley', 'beer'] as const)[(i + R.int(0, 2)) % 3], good: 'item.jar', name: 'storage jar' }), undefined, 0.03); b.row('jar', 2, 0.95, 1.3, 0.08, 0.002, { holds: 'water' }); if (R.chance(0.5)) b.put('bowl', 1.1, 0.42, 0.002);
      break;
    default:
      b.put('storage_jar', -0.5, 0, 0.002, { holds: 'water', good: 'item.jar', name: 'storage jar' }); b.put('jar', 0.05, 0.05, 0.002); b.put('basket', 0.5, 0.05, 0.002, { variant: 'empty' }); b.put('pot', 0.2, 0.45, 0.002);
  }
  return { anchor: a, stall: false, items: b.items, fixtures: b.fixtures, solids: b.solids };
}

/** Beds, looms and ploughs are fixed furniture: the city builds those. */
const NOT_OURS = /loom|bedding|plough|plow/;
export function dress(a: Anchor, ground?: Ground, clear?: Clear): Dressing | null {
  if (NOT_OURS.test(a.what ?? '')) return null;
  return a.kind === 'stall' ? dressStall(a, ground, clear) : a.kind === 'prop_cluster' ? dressCluster(a, ground, clear) : null;
}
