import * as THREE from 'three';
import type { Animal, AnimalKind, NpcId, PackKind, Vec3 } from '../core/api';
import { mulberry32 } from '../core/rng';
import type { FlockMember } from './flock';
import type { Follow } from './follow';
import { AnimState } from './vat';

export type Doing = 'stand' | 'wander' | 'bolt' | 'follow' | 'wait' | 'bark' | 'lie' | 'plough' | 'ridden' | 'led';

/** How each kind goes about: walking and fleeing speed, how far it strays, how near it lets a man come. */
export const HABITS: Record<AnimalKind, { walk: number; run: number; stray: number; shy: number; voice: string | null; size: number }> = {
  donkey: { walk: 1.2, run: 7.5, stray: 7, shy: 0, voice: 'donkey_bray', size: 0.7 },
  ox: { walk: 0.8, run: 3.6, stray: 5, shy: 0, voice: 'ox', size: 0.9 },
  sheep: { walk: 0.9, run: 5.6, stray: 6, shy: 2.6, voice: 'sheep', size: 0.45 },
  goat: { walk: 1, run: 6, stray: 8, shy: 2.4, voice: 'goat', size: 0.45 },
  pig: { walk: 0.7, run: 4.6, stray: 5, shy: 2, voice: null, size: 0.4 },
  dog: { walk: 1.2, run: 6.6, stray: 9, shy: 0, voice: 'dog_bark', size: 0.4 },
  cat: { walk: 0.7, run: 5, stray: 3, shy: 3.5, voice: null, size: 0.2 },
  goose: { walk: 0.6, run: 2.6, stray: 6, shy: 2.6, voice: 'goose', size: 0.3 },
  duck: { walk: 0.4, run: 2.2, stray: 6, shy: 3.6, voice: null, size: 0.2 },
  pigeon: { walk: 0.3, run: 5, stray: 3, shy: 4, voice: 'dove', size: 0.15 },
};

const COATS: Record<AnimalKind, number[]> = {
  donkey: [0xffffff, 0xf2e6d6, 0xd8c2a8, 0xb8a896, 0xe6dccf], ox: [0xffffff, 0xe8c6a4, 0xc79a7a, 0xf6ead8, 0x9a8272],
  sheep: [0xffffff, 0xfffaf0, 0xf2e8d8, 0xb8a894, 0x8c8076], goat: [0xffffff, 0xe6cdb8, 0xffe9d2, 0xb8b0a8], pig: [0xffffff, 0xd8c0b4, 0xb09a90],
  dog: [0xffffff, 0xe8d2b0, 0xb89878, 0x8a7a70, 0xfff0dc], cat: [0xffffff, 0xd0c0b0, 0xa89888], goose: [0xffffff, 0xf0ece4], duck: [0xffffff, 0xf0e0cc, 0xd8c8b4],
  pigeon: [0xffffff, 0xe0e4ea, 0xc8b8a8, 0xf6f6f6],
};

let nextId = 1;
export class Beast implements Animal, FlockMember {
  readonly id = nextId++;
  readonly position: Vec3;
  yaw: number;
  owner: NpcId | null = null;
  tethered = false;
  mine = false;
  ridden = false;

  // FlockMember
  get x() { return this.position.x; } set x(v) { this.position.x = v; }
  get z() { return this.position.z; } set z(v) { this.position.z = v; }
  vx = 0; vz = 0; fear = 0;

  doing: Doing = 'stand';
  /** Seconds left of what it is doing. */
  left = 0;
  speed = 0;
  pitch = 0; roll = 0;
  to: { x: number; z: number } | null = null;
  heading = 0;
  readonly home: Vec3;
  tether: Vec3 | null = null;
  path: Follow | null = null;
  /** Where he was when the path was found, so that it is not sought again for nothing. */
  calledTo: { x: number; z: number } | null = null;
  group: string | null = null;
  /** Ridden off, loosed or led away against its owner's will. */
  stolen = false;
  /** Went looking for an owner already. */
  asked = false;
  /** Carries a trader's baskets though nobody loaded them. */
  packed = false;
  /** What a train or a gang has loaded on it. */
  pack: PackKind | null = null;
  /** It was in hand and broke away; lead(id, null) forgets it. */
  loose = false;
  /** Speed at which it was sent somewhere, m/s. */
  pace = 1.7;
  readonly loads: string[] = [];
  /** Off home once left alone this long. */
  alone = 0;
  voiceIn: number;
  active = false;
  /** Swimming or on a roof: heights come from elsewhere than the ground. */
  roof = false;
  dist = 1e9;
  readonly anim = new AnimState();
  readonly tint: THREE.Color;
  readonly scale: number;
  readonly rand: () => number;

  constructor(readonly kind: AnimalKind, p: Vec3, yaw: number, seed: number) {
    this.position = { ...p }; this.home = { ...p }; this.yaw = yaw; this.heading = yaw;
    this.rand = mulberry32(seed);
    const c = COATS[kind];
    this.tint = new THREE.Color(c[Math.floor(this.rand() * c.length)]!).multiplyScalar(0.9 + this.rand() * 0.16);
    this.scale = (kind === 'sheep' || kind === 'goat' ? 0.86 : 0.93) + this.rand() * (kind === 'sheep' || kind === 'goat' ? 0.24 : 0.14);
    this.anim.t = this.rand() * 4;
    this.voiceIn = 4 + this.rand() * 40;
    this.left = this.rand() * 5;
  }
}
