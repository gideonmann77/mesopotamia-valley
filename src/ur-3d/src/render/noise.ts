import * as THREE from 'three';
import { mulberry32 } from '../core/rng';

const wrap = (i: number, n: number) => ((i % n) + n) % n;
function lattice(p: number, seed: number) {
  const r = mulberry32(seed), a = new Float32Array(p * p);
  for (let i = 0; i < a.length; i++) a[i] = r();
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j;
    f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    const i0 = wrap(i, p), i1 = wrap(i + 1, p), j0 = wrap(j, p) * p, j1 = wrap(j + 1, p) * p;
    const A = a[j0 + i0]!, B = a[j0 + i1]!, C = a[j1 + i0]!, D = a[j1 + i1]!;
    return A + (B - A) * f + (C - A) * g + (A - B - C + D) * f * g;
  };
}

/** 256² tileable RGBA fbm: four independent fields, each stretched to fill 0..1. Used for all large-scale variation. */
export function noiseTexture(): THREE.DataTexture {
  const n = 256, data = new Uint8Array(n * n * 4), f = new Float32Array(n * n);
  for (let ch = 0; ch < 4; ch++) {
    let lo = 9, hi = -9;
    const oct = [0, 1, 2, 3, 4].map((o) => ({ p: 6 << o, f: lattice(6 << o, 1740 + ch * 31 + o) }));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let v = 0, a = 0.5;
      for (const o of oct) { v += a * o.f((x / n) * o.p, (y / n) * o.p); a *= 0.5; }
      f[y * n + x] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    for (let i = 0; i < n * n; i++) data[i * 4 + ch] = Math.round(((f[i]! - lo) / (hi - lo)) * 255);
  }
  return finish(new THREE.DataTexture(data, n, n, THREE.RGBAFormat));
}

/** 256² tileable normals of small wind waves: a sum of sines with whole wave numbers. xy in RG. */
export function waveTexture(): THREE.DataTexture {
  const n = 256, data = new Uint8Array(n * n * 4), waves: number[][] = [], rand = mulberry32(991);
  for (let i = 0; i < 26; i++) {
    const dir = (rand() - 0.5) * 2.4, len = 2 + Math.floor(rand() * rand() * 20);
    const kx = Math.round(Math.cos(dir) * len), ky = Math.round(Math.sin(dir) * len);
    if (kx || ky) waves.push([kx, ky, rand() * 6.283, 0.55 / Math.pow(Math.hypot(kx, ky), 0.35)]);
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let dx = 0, dy = 0;
    for (const [kx, ky, p, a] of waves as [number, number, number, number][]) {
      const ph = ((x * kx + y * ky) / n) * Math.PI * 2 + p, l = Math.hypot(kx, ky), s = Math.cos(ph) + 0.35 * Math.cos(2 * ph);
      dx += (a * s * kx) / l; dy += (a * s * ky) / l;
    }
    const i = (y * n + x) * 4;
    data[i] = Math.max(0, Math.min(255, 128 + dx * 30)); data[i + 1] = Math.max(0, Math.min(255, 128 + dy * 30));
    data[i + 2] = 255; data[i + 3] = 255;
  }
  return finish(new THREE.DataTexture(data, n, n, THREE.RGBAFormat));
}

function finish(t: THREE.DataTexture) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
