import type { Anchor } from '../core/api';

/** `?props_demo=1`: a small market and yards on the open plain, to work on this module alone. */
export const DEMO = { x: 80, z: 60 };
export function demoAnchors(ground: (x: number, z: number) => number): Anchor[] {
  const out: Anchor[] = [];
  const add = (kind: Anchor['kind'], what: string, x: number, z: number, rot: number) => out.push({ id: `demo:${kind}:${what}`, kind, what, x: DEMO.x + x, z: DEMO.z + z, y: ground(DEMO.x + x, DEMO.z + z), rot: rot - Math.PI / 2, district: 'old_quarter' });
  ['pottery', 'fish', 'bread', 'dates and onions', 'wool and cloth'].forEach((w, i) => add('stall', w, -8 + i * 4, -4, 0));
  ['oil', 'copper', 'reed mats', 'beer', 'barley', 'beads', 'sandals'].forEach((w, i) => add('stall', w, -8 + i * 4, 4, Math.PI));
  ['potter', 'bricks', 'reeds', 'rubbish', 'jars', 'nets'].forEach((w, i) => add('prop_cluster', w, -14 + i * 5.5, -16, 0));
  ['wool', 'sacks', 'baskets', 'cages', 'kitchen', 'cargo', 'hay', 'firewood', 'timber', 'bitumen', 'fish_rack'].forEach((w, i) => add('prop_cluster', w, -14 + i * 5.5, 16, Math.PI));
  return out;
}
