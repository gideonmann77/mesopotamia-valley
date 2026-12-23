// Bakes the shared texture set of src/render/ into public/textures/.
//
//   node tools/bake-textures.mjs --raw <dir with Poly Haven 1k JPGs> --sharp <path to sharp> [--only plaster,mat]
//
// Each surface becomes two JPEGs:
//   <name>_c.jpg  colour RATIO to the mean (0.5 linear = the mean), sRGB coded: the material's
//                 own colour decides the hue, so one texture serves several materials
//   <name>_n.jpg  R,G = tangent normal x,y (OpenGL); B = roughness ratio / 2
// Photographic sources are CC0 from polyhaven.com (public/CREDITS.md); the rest is drawn here.
// `sharp` is not a dependency of the game: install it anywhere (`npm i sharp`) and pass its path.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const RAW = opt('raw'), OUT = resolve(import.meta.dirname, '../public/textures');
const only = opt('only')?.split(',');
const sharp = createRequire(import.meta.url)(opt('sharp', 'sharp'));
mkdirSync(OUT, { recursive: true });

// ── helpers ──
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toS = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const h2 = (x, y, s = 0) => { let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul((y | 0) + 0x9e37, 0x165667b1) ^ Math.imul((s | 0) + 77, 0x5bd1e995)) | 0; for (let k = 0; k < 2; k++) { h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); } return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const wrap = (i, n) => ((i % n) + n) % n;
/** Tileable value noise; x,y in [0,1), p cells per tile. */
function vn(x, y, px, py, s) {
  x *= px; y *= py; const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j;
  f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10);
  const a = h2(wrap(i, px), wrap(j, py), s), b = h2(wrap(i + 1, px), wrap(j, py), s), c = h2(wrap(i, px), wrap(j + 1, py), s), d = h2(wrap(i + 1, px), wrap(j + 1, py), s);
  return mix(mix(a, b, f), mix(c, d, f), g);
}
const fbm = (x, y, px, py, s, o = 4) => { let v = 0, a = 0.5, t = 0; for (let k = 0; k < o; k++) { v += a * vn(x, y, px << k, py << k, s + k * 17); t += a; a *= 0.5; } return v / t; };

async function load(id, suf, n) {
  const f = `${RAW}/${id}_${suf}.jpg`;
  if (!existsSync(f)) throw new Error('missing ' + f);
  const { data } = await sharp(f).resize(n, n).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return data;
}

/** s: { n, col(i)->[r,g,b] linear any scale, nrm(i)->[x,y], rough(i) } */
async function write(name, n, col, nrm, rough, { sat = 1, contrast = 1, normal = 1, q = 82 } = {}) {
  const N = n * n, mean = [0, 0, 0]; let rm = 0;
  for (let i = 0; i < N; i++) { mean[0] += col[i * 3]; mean[1] += col[i * 3 + 1]; mean[2] += col[i * 3 + 2]; rm += rough[i]; }
  mean.forEach((_, k) => (mean[k] /= N)); rm /= N;
  const c = Buffer.alloc(N * 3), m = Buffer.alloc(N * 3);
  for (let i = 0; i < N; i++) {
    const r = [0, 1, 2].map((k) => Math.max(col[i * 3 + k] / mean[k], 0.001) ** contrast);
    const l = r[0] * 0.3 + r[1] * 0.55 + r[2] * 0.15;
    for (let k = 0; k < 3; k++) c[i * 3 + k] = Math.round(255 * toS(cl(mix(l, r[k], sat) * 0.5)));
    m[i * 3] = Math.round(255 * cl(nrm[i * 2] * normal * 0.5 + 0.5)); m[i * 3 + 1] = Math.round(255 * cl(nrm[i * 2 + 1] * normal * 0.5 + 0.5));
    m[i * 3 + 2] = Math.round(255 * cl((rough[i] / rm) * 0.5));
  }
  const raw = { raw: { width: n, height: n, channels: 3 } };
  const a = await sharp(c, raw).jpeg({ quality: q, mozjpeg: true }).toFile(`${OUT}/${name}_c.jpg`);
  const b = await sharp(m, raw).jpeg({ quality: q, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(`${OUT}/${name}_n.jpg`);
  console.log(name.padEnd(12), n, `${(a.size / 1024) | 0}K + ${(b.size / 1024) | 0}K`);
}

/** From a height field in metres over a tile of su × sv metres. v grows upward (row 0 is the top). */
function normals(h, n, su, sv, k = 1) {
  const out = new Float32Array(n * n * 2);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (h[y * n + wrap(x + 1, n)] - h[y * n + wrap(x - 1, n)]) / (2 * su / n);
    const dy = (h[wrap(y - 1, n) * n + x] - h[wrap(y + 1, n) * n + x]) / (2 * sv / n);
    const l = Math.hypot(dx * k, dy * k, 1);
    out[(y * n + x) * 2] = -dx * k / l; out[(y * n + x) * 2 + 1] = -dy * k / l;
  }
  return out;
}

async function photo(name, id, n, o = {}, extra) {
  if (only && !only.includes(name)) return;
  const [d, g, a] = await Promise.all([load(id, 'diff', n), load(o.nor ?? id, 'nor_gl', n), load(id, 'arm', n)]);
  const col = new Float32Array(n * n * 3), nrm = new Float32Array(n * n * 2), ro = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const ao = mix(1, a[i * 3] / 255, 0.8);
    for (let k = 0; k < 3; k++) col[i * 3 + k] = toLin(d[i * 3 + k] / 255) * ao;
    nrm[i * 2] = g[i * 3] / 127.5 - 1; nrm[i * 2 + 1] = g[i * 3 + 1] / 127.5 - 1; ro[i] = a[i * 3 + 1] / 255;
  }
  if (o.normal > 2) blurN(nrm, n);
  if (extra) extra(col, nrm, ro, n);
  // Take out slow brightness drift so the tile does not show at a distance.
  if (o.flatten !== 0) flatten(col, n, o.flatten ?? 0.7);
  await write(name, n, col, nrm, ro, o);
}
/** Amplifying an 8-bit normal map shows its steps; a small binomial blur in float first removes them. */
function blurN(a, n) {
  for (let pass = 0; pass < 3; pass++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const b = a.slice();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < 2; k++)
      a[(y * n + x) * 2 + k] = (b[(wrap(y - dy, n) * n + wrap(x - dx, n)) * 2 + k] + 2 * b[(y * n + x) * 2 + k] + b[(wrap(y + dy, n) * n + wrap(x + dx, n)) * 2 + k]) / 4;
  }
}
function flatten(col, n, amt) {
  const G = 16, s = n / G, acc = new Float64Array(G * G); let mean = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = col[(y * n + x) * 3 + 1]; acc[Math.floor(y / s) * G + Math.floor(x / s)] += v / (s * s); mean += v / (n * n); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / s - 0.5, v = y / s - 0.5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, at = (a, b) => acc[wrap(b, G) * G + wrap(a, G)];
    const l = mix(mix(at(i, j), at(i + 1, j), f), mix(at(i, j + 1), at(i + 1, j + 1), f), g), k = mix(1, mean / l, amt);
    for (let c = 0; c < 3; c++) col[(y * n + x) * 3 + c] *= k;
  }
}
/** Chopped straw pressed into mud: short bright strokes with a little relief. */
function straw(count, len, bright, seed, relief = 0.35) {
  return (col, nrm, ro, n) => {
    for (let s = 0; s < count; s++) {
      const x0 = h2(s, 1, seed) * n, y0 = h2(s, 2, seed) * n, a = h2(s, 3, seed) * Math.PI * 2, L = len * n * (0.4 + h2(s, 4, seed)), bend = (h2(s, 5, seed) - 0.5) * 0.9 / L, br = h2(s, 6, seed);
      let x = x0, y = y0, d = a; const w = 0.6 + h2(s, 7, seed) * 0.9;
      for (let t = 0; t < L; t += 0.6) {
        x += Math.cos(d) * 0.6; y += Math.sin(d) * 0.6; d += bend;
        for (let q = -2; q <= 2; q++) {
          const k = Math.exp(-(q * q) / (w * w)) * 0.35; if (k < 0.01) continue;
          const px = wrap(Math.round(x - Math.sin(d) * q), n), py = wrap(Math.round(y + Math.cos(d) * q), n), i = py * n + px;
          const g = br > 0.25 ? bright : 0.55;
          for (let c = 0; c < 3; c++) col[i * 3 + c] = mix(col[i * 3 + c], col[i * 3 + c] * g * [1.04, 1, 0.86][c], k);
          nrm[i * 2] += -Math.sin(d) * Math.sign(q) * k * relief; nrm[i * 2 + 1] += -Math.cos(d) * Math.sign(q) * k * relief;
        }
      }
    }
  };
}
/** Draw per pixel: fn(u,v, x,y) -> { h metres, c:[r,g,b] linear, r roughness }; u right, v UP, both [0,1). */
async function draw(name, n, su, sv, fn, o = {}) {
  if (only && !only.includes(name)) return;
  const h = new Float32Array(n * n), col = new Float32Array(n * n * 3), ro = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const p = fn((x + 0.5) / n, 1 - (y + 0.5) / n, x, y), i = y * n + x;
    h[i] = p.h; ro[i] = p.r ?? 0.9; for (let k = 0; k < 3; k++) col[i * 3 + k] = p.c[k];
  }
  await write(name, n, col, normals(h, n, su, sv, o.relief ?? 1), ro, o);
}
const hex = (s) => [1, 3, 5].map((i) => toLin(parseInt(s.slice(i, i + 2), 16) / 255));
const mul = (c, k) => c.map((v) => v * k);
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// ── photographic ──
await photo('plaster', 'clay_plaster', 1024, { nor: 'clay_floor_001', contrast: 1.5, sat: 0.7, normal: 7 }, straw(2600, 0.0085, 1.22, 5, 0.03));
await photo('smear', 'clay_floor_001', 512, { contrast: 1.3, sat: 0.6, normal: 8, q: 90 });
await photo('dust', 'dirt_floor', 1024, { sat: 0.75, contrast: 1.0 });
await photo('clods', 'brown_mud_dry', 1024, { sat: 0.6, contrast: 0.8, q: 76 });
await photo('grass', 'sparse_grass', 512, { sat: 0.7, contrast: 0.8 });
await photo('crackle', 'sandstone_cracks', 1024, { sat: 0.6, contrast: 1.1 }, straw(1500, 0.011, 1.25, 9, 0.2));
await photo('salt', 'dry_ground_01', 512, { sat: 0.5 });
await photo('rubble', 'rubble', 512, { sat: 0.5 });
await photo('weave', 'hessian_230', 512, { sat: 0.3, contrast: 0.55 });
await photo('stone', 'withered_grass', 512, { sat: 0.35, contrast: 0.7 });

// ── bricks ──
function brick(nu, nv, su, sv, joint, soft, seed) {
  // Returns for a point: distance into the brick from its nearest edge (m), and the brick's id.
  return (u, v) => {
    const wob = (vn(u, v, 24, 24, seed) - 0.5) * joint * 0.9, wob2 = (vn(u, v, 20, 26, seed + 3) - 0.5) * joint * 0.9;
    const row = Math.floor(v * nv), fy = v * nv - row, off = (row & 1) * 0.5 + (h2(row, 7, seed) - 0.5) * 0.12;
    const cu = u * nu + off, bi = Math.floor(cu), fx = cu - bi, id = wrap(bi, nu), bw = su / nu, bh = sv / nv;
    const jx = (h2(id, row, seed + 1) - 0.5) * joint * 0.8, jy = (h2(id, row, seed + 2) - 0.5) * joint * 0.6;
    const dx = Math.min(fx * bw + jx, (1 - fx) * bw - jx) + wob, dy = Math.min(fy * bh + jy, (1 - fy) * bh - jy) + wob2;
    const r = soft, ex = Math.max(r - dx + joint / 2, 0), ey = Math.max(r - dy + joint / 2, 0);
    return { d: r - Math.hypot(ex, ey), id, row, fx, fy };
  };
}
{
  const su = 2.4, sv = 2.4, f = brick(8, 30, su, sv, 0.011, 0.009, 11);
  const red = hex('#B0673F'), plum = hex('#8C4A3F'), yel = hex('#C9B47A'), bit = hex('#1F1B19'), dust = hex('#8d7657');
  await draw('bakedbrick', 1024, su, sv, (u, v) => {
    const b = f(u, v), t = h2(b.id, b.row, 21), s = h2(b.id, b.row, 22);
    const grit = fbm(u, v, 64, 64, 31, 3), blot = fbm(u, v, 12, 24, 32, 3), chip = sm(0.70, 0.78, fbm(u, v, 22, 40, 33, 3));
    const face = sm(0, 0.004, b.d) ;
    let c = t < 0.65 ? red : t < 0.85 ? plum : mix3(yel, red, 0.62);
    c = mul(mix3(c, red, 0.25), 0.74 + s * 0.42);
    c = mul(c, 0.8 + grit * 0.4); c = mix3(c, dust, sm(0.5, 0.85, blot) * 0.4); c = mix3(c, mul(c, 0.72), chip);
    const jc = mix3(bit, dust, 0.10 + sm(0.5, 0.75, fbm(u, v, 16, 16, 34, 3)) * 0.5);
    return { h: face * 0.007 + s * 0.002 * face + grit * 0.0012 - chip * 0.004 * face, c: mix3(jc, c, face), r: mix(0.55, 0.92, face) };
  }, { relief: 0.9, sat: 0.7 });
}
{
  const su = 2.16, sv = 2.0, f = brick(8, 20, su, sv, 0.02, 0.022, 41);
  const mud = hex('#B9A07A'), mort = hex('#A48B6A');
  await draw('mudbrick', 1024, su, sv, (u, v) => {
    const b = f(u, v), s = h2(b.id, b.row, 51), t = h2(b.id, b.row, 52);
    const grit = fbm(u, v, 48, 48, 53, 4), wear = fbm(u, v, 9, 12, 54, 4), pit = sm(0.66, 0.8, fbm(u, v, 34, 34, 55, 2));
    const face = sm(-0.002, 0.012, b.d);
    let c = mul(mix3(mud, [mud[0] * 1.05, mud[1] * 0.93, mud[2] * 0.82], t), 0.76 + s * 0.42);
    c = mul(c, 0.78 + grit * 0.44); c = mix3(c, mul(c, 0.6), pit * 0.8);
    const jc = mul(mort, 0.62 + 0.4 * grit);
    const keep = 1 - sm(0.55, 0.8, wear) * 0.75; // stretches where mud has washed over the joints
    return { h: face * 0.013 * keep + s * 0.003 * face + grit * 0.004 - pit * 0.004, c: mix3(mix3(c, jc, 0.35), mix3(jc, c, face), keep), r: 0.95 };
  }, { relief: 0.9 });
}
// ── reeds, mats, wood, palm, basket ──
await draw('reed', 512, 0.6, 1.2, (u, v) => {
  const N = 48, wob = (vn(u, v, 6, 5, 3) - 0.5) * 0.5, x = u * N + wob, i = Math.floor(x), f = x - i, id = wrap(i, N);
  const round = Math.sqrt(Math.max(0, 1 - (f * 2 - 1) ** 2)), nd = (v * 3 + h2(id, 1, 61)) % 1, node = Math.exp(-(((nd - 0.5) / 0.012) ** 2)), s = h2(id, 2, 61), g = fbm(u, v, 96, 10, 62, 3);
  let c = mix3(hex('#C8B273'), hex('#8f7844'), s * 0.75); c = mix3(c, hex('#5d4a2a'), sm(0.55, 0.9, fbm(u, v, 24, 8, 63, 3)) * 0.6);
  return { h: round * 0.006 + s * 0.003 + node * 0.0015, c: mul(c, (0.28 + 0.72 * round ** 0.7) * (0.75 + g * 0.5) * (1 - node * 0.45)), r: 0.8 - 0.15 * round };
}, { relief: 0.8 });
await draw('mat', 512, 0.48, 0.48, (u, v) => {
  const N = 32, x = u * N, y = v * N, i = Math.floor(x), j = Math.floor(y), over = wrap(i + j, 4) < 2, a = over ? x - i : y - j, b = over ? y : x;
  const run = over ? wrap(j + i, 4) + (y - j) : wrap(i + j - 2, 4) + (x - i), along = cl(run / 2), id = over ? h2(i, 1, 71) : h2(j, 2, 71);
  const cross = Math.min(a, 1 - a), e = sm(0, 0.14, cross), bulge = Math.sin(along * Math.PI), g = vn(u, v, over ? 128 : 16, over ? 16 : 128, 72); void b;
  const c = mix3(hex('#CDB87A'), hex('#9a8348'), id * 0.8);
  return { h: e * (0.0012 + bulge * 0.0016), c: mul(c, (0.35 + 0.65 * e) * (0.62 + 0.38 * bulge) * (0.82 + 0.36 * g)), r: 0.78 };
}, { relief: 0.9 });
await draw('wood', 512, 0.7, 1.4, (u, v) => {
  const w = fbm(u, v, 3, 2, 81, 3), g = fbm(u + w * 0.05, v, 40, 3, 82, 4), fine = fbm(u, v, 128, 6, 83, 2), knot = Math.min(...[[0.3, 0.27], [0.74, 0.66]].map(([a, b]) => Math.hypot((u - a) * 2.4, v - b)));
  const ring = Math.sin((u + w * 0.12) * 90 + Math.exp(-knot * 14) * 26) * 0.5 + 0.5, crack = sm(0.70, 0.76, fbm(u, v, 30, 2, 84, 3));
  const c = mix3(hex('#A68A5E'), hex('#6d5232'), ring * 0.4 + g * 0.6);
  return { h: g * 0.003 + fine * 0.001 + ring * 0.0006 - crack * 0.005, c: mul(c, (0.7 + fine * 0.6) * (1 - crack * 0.7) * (1 - 0.6 * Math.exp(-knot * 40))), r: 0.82 };
});
await draw('palm', 512, 0.72, 0.8, (u, v) => {
  const R = 10, C = 6, w = (fbm(u, v, 6, 6, 91, 3) - 0.5) * 0.35, row = Math.floor(v * R), best = { d: 9, k: 0 };
  for (let k = 0; k <= 1; k++) { // overlapping cut leaf bases: arcs, the lower row in front
    const r = row - k, off = (wrap(r, R) & 1) * 0.5, cx = u * C + off + w * 0.4, i = Math.floor(cx), fx = cx - i - 0.5, fy = v * R - r + w;
    const top = 1.25 - fx * fx * 1.9; if (fy < top) { best.d = top - fy; best.k = h2(wrap(i, C), wrap(r, R), 92); best.x = fx; }
    if (fy < top) break;
  }
  const fib = fbm(u, v, 70, 14, 93, 3), d = best.d === 9 ? 0 : best.d, lip = sm(0, 0.1, d) * (1 - sm(0.12, 0.7, d));
  const c = mix3(hex('#8b6d49'), hex('#5a452e'), best.k);
  return { h: lip * 0.016 + sm(0, 0.08, d) * 0.006 + fib * 0.004, c: mul(c, (0.5 + 0.5 * sm(0, 0.2, d)) * (0.8 + 0.35 * lip) * (0.5 + fib)), r: 0.92 };
}, { relief: 0.7 });
await draw('basket', 512, 0.2, 0.2, (u, v) => {
  const R = 16, S = 24, row = Math.floor(v * R), fy = v * R - row, x = u * S + (row & 1) * 0.5 + fy * 0.6, i = Math.floor(x), fx = x - i, s = h2(wrap(i, S), row, 101);
  const coil = Math.sqrt(Math.max(0, 1 - (fy * 2 - 1) ** 2)), st = Math.sqrt(Math.max(0, 1 - (fx * 2 - 1) ** 2));
  return { h: coil * 0.004 + st * 0.0012, c: mul(mix3(hex('#C8B273'), hex('#93773f'), s), (0.3 + 0.7 * coil) * (0.55 + 0.45 * st)), r: 0.8 };
}, { relief: 0.7 });
