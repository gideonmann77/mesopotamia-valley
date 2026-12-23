/**
 * A spatial hash over the ground plane, rebuilt every step without allocating: linked
 * lists threaded through typed arrays. Ids are small integers below `capacity`.
 */
export class SpatialHash {
  private heads: Int32Array;
  private next: Int32Array;
  private xs: Float32Array;
  private zs: Float32Array;
  private mask: number;

  constructor(private cell: number, capacity: number) {
    let n = 64;
    while (n < capacity * 2) n *= 2;
    this.mask = n - 1;
    this.heads = new Int32Array(n).fill(-1);
    this.next = new Int32Array(capacity);
    this.xs = new Float32Array(capacity);
    this.zs = new Float32Array(capacity);
  }

  clear() { this.heads.fill(-1); }

  private slot(cx: number, cz: number) {
    return ((Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) >>> 0) & this.mask;
  }

  insert(id: number, x: number, z: number) {
    if (id >= this.next.length) this.grow(id + 1);
    const s = this.slot(Math.floor(x / this.cell), Math.floor(z / this.cell));
    this.xs[id] = x; this.zs[id] = z;
    this.next[id] = this.heads[s]!;
    this.heads[s] = id;
  }

  /** Writes the ids within `r` into `out` and returns how many (never more than out.length). */
  query(x: number, z: number, r: number, out: Int32Array): number {
    const c = this.cell, r2 = r * r;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c);
    let n = 0;
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      for (let i = this.heads[this.slot(cx, cz)]!; i >= 0; i = this.next[i]!) {
        const px = this.xs[i]!, pz = this.zs[i]!;
        // Two cells may share a slot: take an entry only while visiting its own cell.
        if (Math.floor(px / c) !== cx || Math.floor(pz / c) !== cz) continue;
        const dx = px - x, dz = pz - z;
        if (dx * dx + dz * dz <= r2 && n < out.length) out[n++] = i;
      }
    }
    return n;
  }

  private grow(n: number) {
    const cap = Math.max(n, this.next.length * 2);
    const nx = new Int32Array(cap); nx.set(this.next); this.next = nx;
    const xs = new Float32Array(cap); xs.set(this.xs); this.xs = xs;
    const zs = new Float32Array(cap); zs.set(this.zs); this.zs = zs;
  }
}
