import * as THREE from 'three';
import type { PropKind, Vec3 } from '../core/api';
import { BatchPool, type GeomRef, type Slot } from './batch';
import type { FixtureName } from './dress';
import { fixtureParts } from './fixtures';
import { buildKinds, puddleGeo, scatterGeos, type KindSpec, type Part, type ScatterName } from './models';

/** Metres at which a thing of each size stops being drawn, and at which it is drawn plainly. */
export const RANGE = { small: 42, medium: 75, large: 125 } as const;
export const NEAR_LOD = 11;

/** A shape ready to draw: one [near, far] pair per material it uses. */
export type Shape = { hi: GeomRef; lo: GeomRef; lying?: boolean }[];
/** Lays a part stored standing (its x up) back down. */
const LAY = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);

/** One drawn thing: where it is, and its slots while it is in range. */
export interface Drawn {
  p: THREE.Vector3; q: THREE.Quaternion; tint: THREE.Color; scale: number;
  shape: Shape; range: number;
  slots: Slot[] | null; near: boolean;
}

/** Everything of this module that is on the screen. */
export class Visuals {
  readonly kinds: Record<PropKind, KindSpec> = buildKinds();
  readonly pool: BatchPool;
  readonly shapes: Record<string, Shape[]> = {};
  readonly shards = new Map<string, { ref: GeomRef; at: THREE.Vector3; r: number }[]>();
  readonly scatter = {} as Record<ScatterName, GeomRef>;
  readonly puddles = {} as Record<'oil' | 'beer' | 'water', GeomRef>;
  private fixtures = {} as Record<string, Shape>;
  private m = new THREE.Matrix4(); private m2 = new THREE.Matrix4(); private s = new THREE.Vector3();
  private live = new Set<Drawn>();

  constructor(material: (name: string) => THREE.Material) {
    this.pool = new BatchPool(material);
    const shape = (parts: Part[]): Shape => parts.map((p) => {
      if (p.lying) for (const g of new Set([p.hi, p.lo])) g.rotateZ(Math.PI / 2);
      return { hi: this.pool.shape(p.mat, p.hi), lo: this.pool.shape(p.mat, p.lo), lying: p.lying };
    });
    for (const [kind, spec] of Object.entries(this.kinds)) {
      this.shapes[kind] = spec.models.map((m, i) => {
        if (m.shards) this.shards.set(`${kind}:${i}`, m.shards.map((s) => ({ ref: this.pool.shape(m.parts[0]!.mat, s.geo), at: s.at, r: s.radius })));
        return shape(m.parts);
      });
    }
    for (const [name, parts] of Object.entries(fixtureParts())) this.fixtures[name] = shape(parts);
    for (const [name, g] of Object.entries(scatterGeos())) this.scatter[name as ScatterName] = this.pool.shape('goods', g);
    this.puddles.oil = this.pool.shape('goods', puddleGeo(0x2e2410, 1));
    this.puddles.beer = this.pool.shape('goods', puddleGeo(0x6e4a22, 2));
    this.puddles.water = this.pool.shape('goods', puddleGeo(0x6b573f, 3));
    this.pool.build();
  }

  fixture(name: FixtureName): Shape {
    if (name.startsWith('kind:')) { const [, k, i] = name.split(':'); return this.shapes[k!]![Number(i)]!; }
    return this.fixtures[name]!;
  }

  private laid(m: THREE.Matrix4) { return this.m2.multiplyMatrices(m, LAY); }
  private matrix(d: Drawn) { return this.m.compose(d.p, d.q, this.s.setScalar(Math.max(1e-4, d.scale))); }

  show(d: Drawn, near: boolean) {
    if (!d.slots) {
      const m = this.matrix(d);
      d.near = near;
      d.slots = d.shape.map((s) => this.pool.add(near ? s.hi : s.lo, s.lying ? this.laid(m) : m, d.tint));
      this.live.add(d);
    } else if (d.near !== near) {
      d.near = near;
      d.slots.forEach((s, i) => this.pool.swap(s, near ? d.shape[i]!.hi : d.shape[i]!.lo));
    }
  }
  hide(d: Drawn) {
    if (!d.slots) return;
    for (const s of d.slots) this.pool.remove(s);
    d.slots = null;
    this.live.delete(d);
  }
  move(d: Drawn) { if (d.slots) { const m = this.matrix(d); d.slots.forEach((s, i) => this.pool.move(s, d.shape[i]!.lying ? this.laid(m) : m)); } }
  /** Change its shape in place (a fallen awning). */
  reshape(d: Drawn, shape: Shape) { const was = d.slots, near = d.near; this.hide(d); d.shape = shape; if (was) this.show(d, near); }

  /** Show what is in range of the eye, hide what is not. `around` yields candidates within the largest range. */
  sweep(eye: Vec3, around: Iterable<Drawn>) {
    const far = (d: Drawn) => (d.p.x - eye.x) ** 2 + (d.p.z - eye.z) ** 2 + (d.p.y - eye.y) ** 2;
    for (const d of this.live) if (far(d) > (d.range * 1.08) ** 2) this.hide(d);
    for (const d of around) {
      const f = far(d);
      if (f > d.range ** 2) continue;
      this.show(d, f < (d.near ? NEAR_LOD * 1.15 : NEAR_LOD) ** 2);
    }
  }
  get shown() { return this.live.size; }
}

/** Things by 8 m square. */
export class Grid<T extends { p: Vec3; cell: number }> {
  private cells = new Map<number, Set<T>>();
  constructor(readonly size = 8) {}
  private key(x: number, z: number) { return (Math.floor(x / this.size) + 4096) * 8192 + Math.floor(z / this.size) + 4096; }
  add(t: T) { t.cell = this.key(t.p.x, t.p.z); let c = this.cells.get(t.cell); if (!c) this.cells.set(t.cell, (c = new Set())); c.add(t); }
  remove(t: T) { const c = this.cells.get(t.cell); c?.delete(t); if (c && !c.size) this.cells.delete(t.cell); t.cell = -1; }
  move(t: T) { if (t.cell >= 0 && this.key(t.p.x, t.p.z) !== t.cell) { this.remove(t); this.add(t); } }
  /** Everything in the squares that touch the circle (a superset of the circle). */
  *around(x: number, z: number, r: number): Generator<T> {
    const s = this.size, i1 = Math.floor((x + r) / s), j1 = Math.floor((z + r) / s);
    for (let i = Math.floor((x - r) / s); i <= i1; i++) for (let j = Math.floor((z - r) / s); j <= j1; j++) {
      const c = this.cells.get((i + 4096) * 8192 + j + 4096);
      if (c) yield* c;
    }
  }
}
