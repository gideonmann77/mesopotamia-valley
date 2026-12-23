import type { AnimalKind, PackKind } from '../core/api';
import { Herd, thin, type Model } from './vat';
import { loadAnimal } from './gltf';
import { makeModel, type MadeKind } from './species';
import { blanket, packs, trainLoad } from './gear';

/** The models of every kind, near and far, and the donkey's gear; one draw call each. */
export interface KindView { near: Herd; far: Herd | null; fur: number }
export interface Views { kinds: Record<AnimalKind, KindView>; blanket: Herd; packs: Herd; loads: Record<Exclude<PackKind, 'panniers'>, Herd>;
  /** The gear on a far donkey. */
  farBlanket: Herd; farPacks: Herd; farLoads: Views['loads'] }

const MADE: Record<MadeKind, { fur: number; near: number; far: number }> = {
  sheep: { fur: 0.55, near: 40, far: 160 }, goat: { fur: 1.1, near: 24, far: 80 }, pig: { fur: 1.2, near: 16, far: 40 }, dog: { fur: 1.2, near: 16, far: 40 },
  cat: { fur: 2, near: 6, far: 1 }, goose: { fur: 1.4, near: 30, far: 60 }, duck: { fur: 1.8, near: 30, far: 60 }, pigeon: { fur: 2.4, near: 90, far: 260 },
};

export async function loadViews(): Promise<Views> {
  const base = 'models/animals/';
  const common = { idle: { from: 'Idle', fps: 9 }, idle2: { from: 'Idle_2', fps: 9 }, graze: { from: 'Eating', fps: 7 }, walk: { from: 'Walk', fps: 18 }, run: { from: 'Gallop', fps: 28 } };
  const [donkey, ox] = await Promise.all([
    loadAnimal(base + 'donkey.glb', 1.5, { ...common, low: { from: 'Idle_Headlow', fps: 9 }, jump: { from: 'Gallop_Jump', fps: 20, loop: false }, call: { from: 'Attack_Kick', fps: 20, loop: false } }, { blanket: blanket(), packs: packs(), jars: trainLoad('jars'), reeds: trainLoad('reeds'), bricks: trainLoad('bricks'), sacks: trainLoad('sacks') }),
    loadAnimal(base + 'ox.glb', 1.5, common),
  ]);
  const herd = (m: Model, n: number, fur: number) => new Herd(m, n, fur);
  const kinds = {
    donkey: { near: herd(donkey.model, 90, 1.1), far: herd(thin(donkey.model, 0.1), 90, 1.1), fur: 1.1 }, ox: { near: herd(ox.model, 24, 1), far: herd(thin(ox.model, 0.13), 24, 1), fur: 1 },
  } as Record<AnimalKind, KindView>;
  for (const [k, v] of Object.entries(MADE) as [MadeKind, typeof MADE[MadeKind]][]) {
    kinds[k] = { near: herd(makeModel(k, 0), v.near, v.fur), far: v.far > 1 ? herd(makeModel(k, 1), v.far, v.fur) : null, fur: v.fur };
  }
  const gear = donkey.gear, far = (k: string, n: number, cell = 0.13) => herd(thin(gear[k]!, cell), n, 0);
  for (const [k, v] of Object.entries(kinds)) { v.near.mesh.name = 'animals:' + k; if (v.far) v.far.mesh.name = `animals:${k} far`; }
  const views: Views = { kinds, farBlanket: far('blanket', 90), farPacks: far('packs', 40), farLoads: { jars: far('jars', 16), reeds: far('reeds', 16), bricks: far('bricks', 16, 0.16), sacks: far('sacks', 16) }, blanket: herd(donkey.gear.blanket!, 90, 0), packs: herd(donkey.gear.packs!, 40, 0),
    loads: { jars: herd(donkey.gear.jars!, 16, 0), reeds: herd(donkey.gear.reeds!, 16, 0), bricks: herd(donkey.gear.bricks!, 16, 0), sacks: herd(donkey.gear.sacks!, 16, 0) } };
  for (const h of gearOf(views)) h.mesh.name = 'animals:gear';
  return views;
}

/** Every herd of gear, near and far. */
export const gearOf = (v: Views): Herd[] => [v.blanket, v.packs, ...Object.values(v.loads), v.farBlanket, v.farPacks, ...Object.values(v.farLoads)];
