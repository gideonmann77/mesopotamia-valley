import { describe, expect, it } from 'vitest';
import { Net } from '../src/city/net';

/** A lumpy grid, and the nets over it. */
const nx = 65, nz = 97, h = Float32Array.from({ length: nx * nz }, (_, i) => { const x = i % nx, z = (i - x) / nx; return Math.sin(x / 5) * Math.cos(z / 7) + (x > 30 && x < 34 ? 1.5 : 0); });
const net = new Net(nx, nz, 32, (m, a, b) => Math.abs(h[m]! - (h[a]! + h[b]!) / 2));
const at = (i: number) => [i % nx, Math.floor(i / nx)] as const;
const whole = (allowed: number, most: number) => { const out: number[] = []; for (let z = 0; z + 32 < nz; z += 32) for (let x = 0; x + 32 < nx; x += 32) net.mesh(x, z, allowed, most, out); return out; };
const twice = (t: number[], i: number) => { const [a, b, c] = [at(t[i]!), at(t[i + 1]!), at(t[i + 2]!)]; return (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]); };

describe('the coarser nets of the ground', () => {
  it('cover every tile once, facing up', () => {
    for (const [allowed, most] of [[0, 1], [0.1, 8], [1e9, 32]] as const) { const t = whole(allowed, most); let area = 0; for (let i = 0; i < t.length; i += 3) { const a = twice(t, i); expect(a).toBeGreaterThan(0); area += a / 2; } expect(area).toBe(64 * 96); }
  });
  it('have no cracks: each line belongs to two triangles, or lies on the edge of the world', () => {
    const t = whole(0.12, 16), lines = new Map<string, number>(); for (let i = 0; i < t.length; i += 3) for (let k = 0; k < 3; k++) { const a = t[i + k]!, b = t[i + ((k + 1) % 3)]!, n = a < b ? `${a},${b}` : `${b},${a}`; lines.set(n, (lines.get(n) ?? 0) + 1); }
    const bad = [...lines].filter(([n, c]) => { if (c === 2) return false; const [a, b] = n.split(',').map((i) => at(+i)); return !((a![0] === b![0] && (a![0] === 0 || a![0] === 64)) || (a![1] === b![1] && (a![1] === 0 || a![1] === 96))); });
    expect(bad).toEqual([]);
  });
  it('are as near as asked, with fewer triangles the more is allowed', () => {
    const off = (allowed: number) => { const t = whole(allowed, 32); let worst = 0; for (let i = 0; i < t.length; i += 3) { const [A, B, C] = [t[i]!, t[i + 1]!, t[i + 2]!], [a, b, c] = [at(A), at(B), at(C)], D = twice(t, i); for (let z = Math.min(a[1], b[1], c[1]); z <= Math.max(a[1], b[1], c[1]); z++) for (let x = Math.min(a[0], b[0], c[0]); x <= Math.max(a[0], b[0], c[0]); x++) { const u = ((b[1] - z) * (c[0] - x) - (b[0] - x) * (c[1] - z)) / D, v = ((c[1] - z) * (a[0] - x) - (c[0] - x) * (a[1] - z)) / D, w = 1 - u - v; if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue; worst = Math.max(worst, Math.abs(h[z * nx + x]! - (h[A]! * u + h[B]! * v + h[C]! * w))); } } return { n: t.length / 3, worst }; };
    const fine = off(0.05), rough = off(0.3); expect(fine.worst).toBeLessThan(0.2); expect(rough.worst).toBeLessThan(1); expect(rough.n).toBeLessThan(fine.n * 0.7);
  });
});
