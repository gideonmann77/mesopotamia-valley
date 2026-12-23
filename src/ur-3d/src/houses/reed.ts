import type { ColliderTag, Surface } from '../core/api';
import type { AddBox, Solid } from './build';
import type { Ctx, House } from './design';
import type { Out, Rgb, V3 } from './mesh';

/** A small arched reed house: bundles bent over and tied, mats between them (as the marsh mudhif). */

const T1: Rgb = [0.95, 0.9, 0.8], T2: Rgb = [0.78, 0.7, 0.56];
/** The arch, from the low-z foot over to the high-z foot: [z, y]. */
function arch(h: House, n: number, inset = 0): [number, number][] {
  const R = h.b.hz - 0.15 - inset, H = h.H - 0.12 - inset;
  return Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n), c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * R * Math.pow(Math.abs(c), 0.75), H * Math.pow(s, 0.72)] as [number, number]; });
}
/** The doorway: in the long side where the plan has it, else in the end. */
function doorOf(h: House) { const d = h.doors[0] ?? { side: 2, mid: 0, w: 1 }; return { side: d.side, mid: d.mid, w: Math.max(1.05, d.w), top: 1.95 }; }

export function reedMesh(h: House, out: Out, ctx: Ctx, near: boolean) {
  const { f, b } = h, B = out.get('reed'), L = b.hx - 0.1, d = doorOf(h), n = near ? 12 : 6, foot = h.block.bottom;
  for (const skin of near ? [0, 1] : [0]) {
    const p = arch(h, n, skin * 0.12), sg = skin ? -1 : 1, cols = [-L, L];
    if (d.side % 2 === 0) cols.push(d.mid - d.w / 2, d.mid + d.w / 2);
    if (near) for (let x = -L + 1.3; x < L - 0.6; x += 1.3) cols.push(x);
    cols.sort((a, c) => a - c);
    for (let i = 0; i < n; i++) {
      const [z0, y0] = p[i]!, [z1, y1] = p[i + 1]!, dz = z1 - z0, dy = y1 - y0, N: V3 = [0, dz * sg, -dy * sg], lowSide = i < n / 2 ? 0 : 2, k = (y: number) => 0.72 + 0.28 * Math.min(1, y / 1.2);
      for (let c = 0; c + 1 < cols.length; c++) {
        const x0 = cols[c]!, x1 = cols[c + 1]!, m = (x0 + x1) / 2;
        if (d.side === lowSide && Math.abs(m - d.mid) < d.w / 2 && Math.min(y0, y1) < d.top - 0.35) continue;
        const a0 = i === 0 ? foot : y0, a1 = i === n - 1 ? foot : y1, t = skin ? T2 : T1, q = skin ? 0.55 : 1;
        f.face(B, [[x0, a0, z0], [x1, a0, z0], [x1, a1, z1], [x0, a1, z1]], N, t, k(y0) * q, k(y0) * q, k(y1) * q, k(y1) * q);
      }
    }
  }
  // The ends: a wall of upright reeds, open where the door is.
  const p = arch(h, 10);
  for (const s of [-1, 1]) {
    const side = s < 0 ? 3 : 1, has = d.side === side;
    for (let i = 0; i < 10; i++) {
      const [z0, y0] = p[i]!, [z1, y1] = p[i + 1]!, open = has && Math.abs((z0 + z1) / 2 - d.mid) < d.w / 2 + 0.1, base = open ? Math.min(d.top, y0, y1) : foot;
      f.face(B, [[s * L, base, z0], [s * L, base, z1], [s * L, y1, z1], [s * L, y0, z0]], [s, 0, 0], T1, 0.75, 0.75, 0.95, 0.95);
      if (near) f.face(B, [[s * (L - 0.08), base, z0], [s * (L - 0.08), base, z1], [s * (L - 0.08), y1, z1], [s * (L - 0.08), y0, z0]], [-s, 0, 0], T2, 0.5);
    }
  }
  if (!near) return;
  // Bundled ribs, and ties along the ridge.
  const ribs = Math.max(3, Math.round((2 * L) / 1.3)), o = arch(h, n, -0.07);
  for (let i = 0; i <= ribs; i++) {
    const x = -L + ((2 * L) * i) / ribs, w = 0.13;
    for (let j = 0; j < n; j++) {
      const [z0, y0] = o[j]!, [z1, y1] = o[j + 1]!, side = j < n / 2 ? 0 : 2;
      if (d.side === side && Math.abs(x - d.mid) < d.w / 2 + 0.05 && Math.min(y0, y1) < d.top - 0.35) continue;
      const N: V3 = [0, z1 - z0, -(y1 - y0)], [ia, ib] = [arch(h, n, 0.02)[j]!, arch(h, n, 0.02)[j + 1]!], a0 = j === 0 ? foot : y0, a1 = j === n - 1 ? foot : y1;
      f.face(B, [[x - w, a0, z0], [x + w, a0, z0], [x + w, a1, z1], [x - w, a1, z1]], N, [1, 0.94, 0.8]);
      for (const e of [-1, 1]) f.face(B, [[x + e * w, a0, z0], [x + e * w, a1, z1], [x + e * w, ib[1], ib[0]], [x + e * w, ia[1], ia[0]]], [e, 0, 0], T2, 0.8);
    }
  }
  // The door's frame: two bundles and a rolled mat above.
  const P = (u: number, y: number, off: number): V3 => (d.side === 2 ? [u, y, b.hz - 0.1 + off] : d.side === 0 ? [u, y, -b.hz + 0.1 - off] : d.side === 1 ? [L + off, y, u] : [-L - off, y, u]);
  for (const e of [-1, 1]) { const q = P(d.mid + e * (d.w / 2 + 0.06), 0, 0); f.lathe(B, q[0], q[2], [[0.12, foot], [0.11, 1], [0.12, d.top + 0.1], [0.02, d.top + 0.25]], 7, T1); }
  const a = P(d.mid - d.w / 2 - 0.15, 0, 0), c = P(d.mid + d.w / 2 + 0.15, 0, 0);
  f.box(out.get('reed_mat'), Math.min(a[0], c[0]) - 0.07, Math.max(a[0], c[0]) + 0.07, d.top, d.top + 0.2, Math.min(a[2], c[2]) - 0.07, Math.max(a[2], c[2]) + 0.07, T1, 0.9, '');
  // Cheeks from the frame back to the arch.
  if (d.side % 2 === 0) for (const e of [-1, 1]) { const u = d.mid + (e * d.w) / 2, s = d.side === 2 ? 1 : -1; f.face(B, [[u, foot, s * (b.hz - 0.1)], [u, d.top, s * (b.hz - 0.1)], [u, d.top, s * (b.hz - 0.9)], [u, foot, s * (b.hz - 0.4)]], [-e, 0, 0], T2, 0.7); }
  if (d.side % 2 === 0) { const s = d.side === 2 ? 1 : -1; f.face(B, [[d.mid - d.w / 2, d.top + 0.1, s * (b.hz - 0.1)], [d.mid + d.w / 2, d.top + 0.1, s * (b.hz - 0.1)], [d.mid + d.w / 2, d.top + 0.35, s * (b.hz - 1.15)], [d.mid - d.w / 2, d.top + 0.35, s * (b.hz - 1.15)]], [0, 1, 0], T1, 0.9); }
  f.face(out.get('reed_mat'), [[-L, 0.024, -b.hz + 0.2], [L, 0.024, -b.hz + 0.2], [L, 0.024, b.hz - 0.2], [-L, 0.024, b.hz - 0.2]], [0, 1, 0], [0.75, 0.68, 0.56], 0.8);
  void ctx;
}

export function reedSolids(h: House, put: AddBox, T: (part: string, s: Surface, layer?: number) => ColliderTag, ph: Solid) {
  const { f, b } = h, L = b.hx - 0.1, d = doorOf(h), n = 8, p = arch(h, n), foot = h.block.bottom, tag = T('wall', 'reed');
  put(-L, L, -0.5, 0.022, -b.hz + 0.15, b.hz - 0.15, T('floor', 'reed'));
  for (let i = 0; i < n; i++) {
    const [z0, y0] = p[i]!, [z1, y1] = p[i + 1]!, side = i < n / 2 ? 0 : 2, spans: [number, number][] = d.side === side && Math.min(y0, y1) < d.top - 0.35 ? [[-L, d.mid - d.w / 2], [d.mid + d.w / 2, L]] : [[-L, L]];
    const pitch = Math.atan2(y1 - y0, z1 - z0), len = Math.hypot(z1 - z0, y1 - y0) / 2, t = 0.07, my = (y0 + y1) / 2 - Math.cos(pitch) * t, mz = (z0 + z1) / 2 + Math.sin(pitch) * t;
    // Pitch about the hut's long axis, then its own turn.
    const c = Math.cos(f.rot / 2), s = Math.sin(f.rot / 2), cp = Math.cos(-pitch / 2), sp = Math.sin(-pitch / 2), q = { x: c * sp, y: s * cp, z: -s * sp, w: c * cp };
    for (const [a, e] of spans) if (e - a > 0.05) ph.addStaticBoxQ({ x: f.wx((a + e) / 2, mz), y: f.y + my, z: f.wz((a + e) / 2, mz) }, { x: (e - a) / 2, y: t, z: len + 0.02 }, q, tag);
  }
  for (const s of [-1, 1]) {
    const has = d.side === (s < 0 ? 3 : 1), x0 = s < 0 ? -L : L - 0.1, x1 = s < 0 ? -L + 0.1 : L;
    for (let i = 0; i < n; i++) { const [z0, y0] = p[i]!, [z1, y1] = p[i + 1]!, open = has && Math.abs((z0 + z1) / 2 - d.mid) < d.w / 2 + 0.15; put(x0, x1, open ? d.top : foot, (y0 + y1) / 2, z0, z1, tag); }
  }
}
