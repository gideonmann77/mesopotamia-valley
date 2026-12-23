/**
 * Coarser meshes of a height grid, by right-angled triangles that halve (a "4-8" net). A triangle is cut in two while
 * the point in the middle of its long side is further off than allowed, and every point carries the worst of what hangs
 * on it, so that two triangles either side of a line always agree about it: no cracks, across tiles neither.
 */
export class Net {
  /** For every point: how wrong the net is, in metres, if it leaves this point out. */
  private error: Float32Array | Uint8Array;
  /** `tile`: squares along a tile, a power of two that divides both sides of the grid. `off(m, a, b)`: how far point m is from the middle of a and b. */
  constructor(readonly nx: number, readonly nz: number, readonly tile: number, off: (m: number, a: number, b: number) => number) {
    const e = new Float32Array(nx * nz); this.error = e;
    for (let s = 1; s * 2 <= tile; s *= 2) {
      const h = s >> 1;
      // Middles of the sides of squares 2s wide; on them hang the squares s wide about them.
      for (let z = 0; z < nz; z += s) for (let x = (z / s) & 1 ? 0 : s; x < nx; x += 2 * s) {
        const i = z * nx + x, along = (z / s) & 1 ? s * nx : s; let v = off(i, i - along, i + along);
        if (h) for (const dz of [-h, h]) for (const dx of [-h, h]) { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < nx && Z < nz) v = Math.max(v, e[Z * nx + X]!); }
        e[i] = v;
      }
      // Middles of those squares; on them hang their four sides.
      for (let z = s; z < nz; z += 2 * s) for (let x = s; x < nx; x += 2 * s) { const i = z * nx + x, d = this.diagonal(x, z, s) * s; e[i] = Math.max(off(i, i - d, i + d), e[i - s]!, e[i + s]!, e[i - s * nx]!, e[i + s * nx]!); }
    }
  }
  /** The way the long side runs through a square's middle: toward the middle of the square twice as wide. */
  private diagonal(x: number, z: number, s: number): number { return (((x + s) / (2 * s)) & 1) === (((z + s) / (2 * s)) & 1) ? this.nx + 1 : this.nx - 1; }

  /** Only one allowance will be asked for from now on: keep no more than that needs, and ask with 0. */
  settle(allowed: number): this { const e = this.error, o = new Uint8Array(e.length); for (let i = 0; i < o.length; i++) o[i] = e[i]! > allowed ? 1 : 0; this.error = o; return this; }

  /** Triangles of the tile whose first corner is (x, z), as threes of grid indices, facing up. None is wider than `most` squares. `size`: of the tile, if it is but a part of one. */
  mesh(x: number, z: number, allowed: number, most: number, out: number[] = [], size = this.tile): number[] {
    const { nx, error } = this, s = size / 2, d = this.diagonal(x + s, z + s, s) * s, m = (z + s) * nx + x + s;
    const cut = (apex: number, a: number, b: number, side: number, square: boolean) => {
      const mid = (a + b) / 2;
      // `side`: half the square this triangle is a half (square) or a quarter of.
      if (side >= 1 && (side * 2 > most || error[mid]! > allowed)) { const next = square ? side : side / 2; cut(mid, apex, a, next, !square); cut(mid, b, apex, next, !square); return; }
      const ax = a % nx, az = (a - ax) / nx, bx = b % nx, bz = (b - bx) / nx, cx = apex % nx, cz = (apex - cx) / nx;
      if ((bx - ax) * (cz - az) - (bz - az) * (cx - ax) < 0) out.push(a, b, apex); else out.push(a, apex, b);
    };
    const a = m - d, b = m + d, other = d === (nx + 1) * s ? (nx - 1) * s : (nx + 1) * s;
    cut(m - other, a, b, s, true); cut(m + other, a, b, s, true);
    return out;
  }
}
