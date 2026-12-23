import type { Looks } from '../../core/api';
import type { CarryMode } from './pose';

/** Everything needed to build and tint one person, with nothing left open. */
export interface BuildSpec {
  sex: 'm' | 'f';
  age: Looks['age'];
  /** Uniform scale of the 1.81 m body. */
  scale: number;
  height: number;
  head: [number, number, number];
  /** Metres added round the belly, hips and limbs; negative for the thin. */
  girth: number;
  stoop: number;
  /** 0..1: how much of the sculpted muscle shows. */
  muscle: number;
  nose: number; jaw: number;
  skin: number; hair: number; cloth: number; cloth2: number; trim: number;
  /** 0 plain, 1 bands at the hem, 2 zigzag bands, 3 spotted. */
  pattern: number;
  dress: NonNullable<Looks['dress']>;
  hairStyle: NonNullable<Looks['hair']>;
  beard: NonNullable<Looks['beard']>;
  headgear: NonNullable<Looks['headgear']>;
  carries: NonNullable<Looks['carries']>;
  /** Fringed shawl over the left shoulder, on a man in a wrap or kilt; a second cloth on a woman. */
  shawl: boolean;
  cloak: boolean;
  shield: boolean;
  sandals: boolean;
  jewels: 'none' | 'beads' | 'earring';
  /** Hip instead of head for baskets. */
  hip: boolean;
  /** Second choice of clip where the table offers one. */
  altIdle: boolean; altWalk: boolean; altWork: boolean;
  /** Personal tempo. */
  tempo: number;
}

/** A small stream of numbers from a seed (looks only). */
export function stream(seed: number): () => number {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lerpHex = (a: number, b: number, t: number) => { let o = 0; for (const s of [16, 8, 0]) o |= Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t) << s; return o; };

/** Undyed fleece first: creams, browns, greys (bible §6: about three quarters of all cloth). */
export const WOOL = [0xe3d8bf, 0xd8c8a4, 0xcdb88f, 0xb89c70, 0x9b7c55, 0x7d6146, 0xa89c88, 0x8a8074, 0xe9e0cc, 0xc2ab84];
export const OCHRE = [0xb07a35, 0x9c5b34, 0xa8683a, 0x8d4a30];
export const RICH = [0x8e2f26, 0x7b2a2c, 0x46597a, 0x5a4a6b, 0xa03a28];
export const LINEN = [0xefe8d8, 0xe8dfca, 0xf1ecdf];
export const TRIMS = [0x8e4a2c, 0x7a3a28, 0x4d5a6e, 0x6b4a30, 0xa8763a, 0x59453a];

const COVERS_CHEST = new Set(['robe', 'fringed_robe', 'shawl_dress', 'tunic']);

export function buildSpec(looks: Looks, seed: number): BuildSpec {
  const r = stream(seed), pick = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
  const { age } = looks, child = age === 'child', old = age === 'old', f = looks.sex === 'f';
  const dress = looks.dress ?? (child ? pick(['kilt', 'tunic', 'tunic', 'loincloth'] as const) : f ? 'shawl_dress' : pick(['wrap', 'wrap', 'kilt', 'robe', 'tunic'] as const));
  const priest = dress === 'priest', soldier = dress === 'soldier', rich = dress === 'fringed_robe';
  const headgear = looks.headgear ?? (soldier ? pick(['helmet', 'cap'] as const) : priest || child ? 'none' : f ? pick(['none', 'headband', 'veil', 'headband'] as const) : pick(['none', 'none', 'none', 'cap', 'headband', rich ? 'turban' : 'none'] as const));
  const hairStyle = looks.hair ?? (priest ? 'shaven' : headgear === 'veil' ? 'covered' : child ? (f ? pick(['long', 'braid', 'short'] as const) : 'short') : f ? pick(['bun', 'long', 'braid', 'bun'] as const) : pick(['short', 'short', 'long'] as const));
  const beard = f || child ? 'none' : looks.beard ?? (priest || hairStyle === 'shaven' ? 'none' : old ? 'long' : age === 'young' ? pick(['none', 'none', 'short'] as const) : pick(['short', 'short', 'none', 'long'] as const));
  const build = looks.build ?? pick(['medium', 'medium', 'slight', 'heavy'] as const);
  const labour = dress === 'loincloth' || soldier || dress === 'kilt';

  const height = looks.height ?? (child ? 1.12 + r() * 0.32 : (f ? 1.56 : 1.66) + (r() - 0.5) * 0.14 - (old ? 0.04 : 0) + (soldier ? 0.04 : 0));
  // a child is all head
  const headBase = child ? 1.2 - (height - 1.1) * 0.25 : 1.03;
  const cloth = looks.cloth ?? (priest ? pick(LINEN) : rich ? (r() < 0.55 ? pick(RICH) : pick(WOOL)) : r() < 0.88 ? pick(WOOL) : pick(OCHRE));
  const trim = looks.trim ?? (priest ? lerpHex(cloth, 0xb7a988, 0.5) : rich ? (r() < 0.5 ? 0xe0cfa4 : pick(RICH)) : pick(TRIMS));
  const grey = old ? 0.45 + r() * 0.55 : age === 'adult' ? Math.max(0, r() - 0.8) * 1.2 : 0;
  const skin = looks.skin ?? 0.2 + r() * 0.65;
  return {
    sex: looks.sex, age, height, scale: height / (f ? 1.767 : 1.81),
    head: [headBase * (0.965 + r() * 0.07), headBase * (0.97 + r() * 0.06), headBase * (0.97 + r() * 0.06)],
    girth: (build === 'heavy' ? 0.045 + r() * 0.03 : build === 'slight' ? -0.012 : r() * 0.02) + (old && build !== 'slight' ? 0.012 : 0) - (child ? 0.006 : 0),
    stoop: old ? 0.1 + r() * 0.12 : 0,
    muscle: child ? 0 : f ? 0.1 : old ? 0.25 : labour ? 0.75 : build === 'heavy' ? 0.15 : 0.4,
    nose: r() * 1.1 - 0.15, jaw: r() * 2 - 1,
    skin: lerpHex(0xc48e64, 0x68432a, skin), hair: lerpHex(pick([0x17110d, 0x1d1510, 0x241810]), 0xb9b2a6, grey),
    cloth, cloth2: headgear === 'veil' ? pick([0xe9e0cc, 0xcdb88f, 0x7d6146, 0x6f3a2e, 0x59606e]) : soldier ? pick([0x7d6146, 0x6b4a35, 0x8a6a48]) : f ? pick([...WOOL, 0x8d4a30, 0x9c5b34, 0x6f6a72]) : lerpHex(cloth, pick(WOOL), 0.35),
    trim, pattern: priest || child ? 0 : rich ? 1 : f ? pick([0, 1, 1, 2, 3]) : pick([0, 0, 1]),
    dress, hairStyle, beard, headgear, carries: looks.carries ?? 'none',
    shawl: (dress === 'wrap' && r() < 0.75) || (dress === 'shawl_dress' && headgear !== 'veil' && r() < 0.55),
    cloak: soldier && r() < 0.6,
    shield: soldier && looks.carries === 'spear' && r() < 0.4,
    sandals: !child && !priest && (rich || soldier || r() < 0.25),
    jewels: child ? 'none' : f ? (r() < 0.8 ? 'beads' : 'none') : rich ? 'earring' : 'none',
    hip: f && r() < 0.5,
    altIdle: !f && !child && r() < 0.35, altWalk: f || priest || rich || old || r() < 0.3, altWork: r() < 0.5,
    tempo: 0.93 + r() * 0.14,
  };
}

export const coversChest = (d: BuildSpec['dress']) => COVERS_CHEST.has(d);

export function carryMode(c: BuildSpec['carries'], s: Pick<BuildSpec, 'hip'>): CarryMode {
  switch (c) {
    case 'staff': case 'spear': return 'upright';
    case 'stick': return 'fist';
    case 'basket': return s.hip ? 'hip' : 'head';
    case 'jar': return 'shoulder';
    case 'tablet': return 'tablet';
    case 'sack': return 'back';
    case 'net': return 'drape';
    case 'hoe': return 'slope';
    default: return 'none';
  }
}
