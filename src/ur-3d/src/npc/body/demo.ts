import type { Game, Looks, System, Vec3 } from '../../core/api';
import type { AnimName, Bodies, BodyHandle } from './api';
import { createBodies } from './index';

/** Behind `?body_demo=1`: a line of people of Ur, and a crowd going round and round. */
export const LINEUP: { name: string; looks: Looks; anim?: AnimName }[] = [
  { name: 'merchant (the player)', looks: { sex: 'm', age: 'adult', build: 'medium', beard: 'short', hair: 'short', dress: 'fringed_robe', headgear: 'none', cloth: 0xcdb88f, trim: 0x8e2f26 } },
  { name: 'priest', looks: { sex: 'm', age: 'adult', dress: 'priest', build: 'medium' }, anim: 'pray' },
  { name: 'soldier', looks: { sex: 'm', age: 'adult', dress: 'soldier', carries: 'spear', headgear: 'helmet', beard: 'short' } },
  { name: 'porter', looks: { sex: 'm', age: 'young', dress: 'loincloth', carries: 'basket', build: 'medium' } },
  { name: 'woman with a jar', looks: { sex: 'f', age: 'adult', carries: 'jar', hair: 'bun', headgear: 'headband' } },
  { name: 'child', looks: { sex: 'm', age: 'child' } },
  { name: 'old man', looks: { sex: 'm', age: 'old', dress: 'robe', carries: 'staff', beard: 'long', headgear: 'none' } },
  { name: 'slave', looks: { sex: 'm', age: 'young', hair: 'abbuttu', beard: 'none', dress: 'kilt', carries: 'sack', headgear: 'none' } },
  { name: 'boatman', looks: { sex: 'm', age: 'adult', dress: 'loincloth', hair: 'short', skin: 0.9 }, anim: 'pole' },
  { name: 'scribe', looks: { sex: 'm', age: 'young', dress: 'robe', carries: 'tablet', beard: 'none', headgear: 'cap' } },
  { name: 'alewife', looks: { sex: 'f', age: 'adult', build: 'heavy', hair: 'covered', headgear: 'veil', cloth: 0x9c5b34 }, anim: 'talk' },
  { name: 'townsman', looks: { sex: 'm', age: 'adult', dress: 'wrap', beard: 'long', headgear: 'turban' } },
  { name: 'girl', looks: { sex: 'f', age: 'child', hair: 'braid' } },
  { name: 'farmer', looks: { sex: 'm', age: 'adult', dress: 'kilt', carries: 'hoe', build: 'slight' } },
  { name: 'fisher', looks: { sex: 'm', age: 'adult', dress: 'loincloth', carries: 'net', hair: 'long' } },
  { name: 'old woman', looks: { sex: 'f', age: 'old', hair: 'braid', headgear: 'none' } },
  { name: 'townswoman', looks: { sex: 'f', age: 'young', hair: 'long', carries: 'basket', headgear: 'headband' } },
  { name: 'judge', looks: { sex: 'm', age: 'old', dress: 'fringed_robe', headgear: 'turban', beard: 'long', cloth: 0x46597a }, anim: 'sit' },
];

export class BodyDemo implements System {
  readonly name = 'body-demo';
  bodies!: Bodies;
  line: BodyHandle[] = [];
  crowd: { b: BodyHandle; a: number; r: number; v: number; run: boolean }[] = [];
  private t = 0; private at: Vec3 = { x: 0, y: 0, z: 0 };
  constructor(private opts: { at?: Vec3; crowd?: number; gap?: number } = {}) {}

  async init(game: Game) {
    this.bodies = await createBodies(game);
    this.at = this.opts.at ?? { x: 0, y: 0, z: 0 };
    const gap = this.opts.gap ?? 1.05;
    LINEUP.forEach((p, i) => {
      const b = this.bodies.create(p.looks, 100 + i * 7);
      b.setTransform(this.at.x + (i - (LINEUP.length - 1) / 2) * gap, this.at.y, this.at.z, Math.PI);
      if (p.anim) b.setAnim(p.anim);
      this.line.push(b);
    });
    for (let i = 0; i < (this.opts.crowd ?? 150); i++) {
      const u = (i * 0.6180339) % 1, w = (i * 0.7548776) % 1, x = (i * 0.5698402) % 1;
      const looks: Looks = { sex: u < 0.42 ? 'f' : 'm', age: w < 0.12 ? 'child' : w < 0.35 ? 'young' : w < 0.85 ? 'adult' : 'old' };
      if (looks.sex === 'm' && looks.age === 'adult' && x < 0.12) { looks.dress = 'soldier'; looks.carries = 'spear'; } else if (looks.age !== 'child') looks.carries = (['none', 'none', 'none', 'basket', 'jar', 'sack', 'staff', 'none'] as const)[i % 8];
      const b = this.bodies.create(looks, i * 31 + 5), run = i % 17 === 0;
      b.setAnim(run ? 'run' : 'walk');
      this.crowd.push({ b, a: u * Math.PI * 2, r: 7 + x * 34, v: run ? 3.4 : 1.0 + w * 0.5, run });
    }
    this.update(0);
  }
  update(dt: number) {
    this.t += dt;
    for (const c of this.crowd) {
      c.a += (c.v / c.r) * dt;
      c.b.setTransform(this.at.x + Math.cos(c.a) * c.r, this.at.y, this.at.z - 48 + Math.sin(c.a) * c.r, -c.a + Math.PI);
    }
    this.bodies.update(dt);
  }
}
