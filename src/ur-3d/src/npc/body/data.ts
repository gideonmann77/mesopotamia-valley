/**
 * The people assets, unpacked: two bodies and their hair in four levels of detail, one rig of
 * 34 joints, and the clips. Written by tools/body-build.mjs (sources: public/CREDITS.md).
 */
import { type Buf, emptyBuf, SLOT } from './mesh';

/** Man, woman, child. */
export type Sex = 'm' | 'f' | 'c';

export interface Clip {
  name: string;
  frames: number;
  dur: number;
  loop: boolean;
  /**
   * Per frame and joint, the rotation (xyzw) from the rest pose to the animated pose about the
   * model's axes. In this form a clip plays on any body with the same rest pose, needs no
   * hierarchy walk for rotations, and parts of different clips can simply be mixed.
   */
  q: Float32Array;
  /** Pelvis position per frame, metres, for the source body. */
  p: Float32Array;
}

export interface Rig {
  /** Rest position of every joint in model space (Y up, facing +Z), 3 per joint. */
  rest: Float32Array;
  /** Hip height relative to the clips' body. */
  hip: number;
}

export interface PeopleData {
  bones: string[];
  parents: number[];
  rigs: Record<Sex, Rig>;
  meshes: Record<string, Buf[]>;
  clips: Record<string, Clip>;
  /** Plain white, flat-normal corner of the atlas. */
  flatUv: [number, number];
}

interface RawPart { slot: 'skin' | 'raw' | 'hair'; n: number; tris: number; P: number; N: number; U: number; J: number; W: number; I: number }
interface Header {
  bones: string[]; parents: number[]; fps: number;
  rigs: Record<Sex | 'src', number[][]>;
  meshes: Record<string, RawPart[][]>;
  clips: Record<string, { frames: number; dur: number; loop: boolean; Q: number; T: number }>;
  rects: Record<string, number[]>;
}

export function parsePeople(ab: ArrayBuffer): PeopleData {
  const len = new DataView(ab).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, len))) as Header;
  const base = 4 + len, B = h.bones.length;

  const meshes: Record<string, Buf[]> = {};
  for (const [name, lods] of Object.entries(h.meshes)) {
    meshes[name] = [0, 1, 2, 3].map((l) => {
      const o = emptyBuf();
      for (const p of lods[l] ?? []) {
        const at = o.p.length / 3;
        const P = new Int16Array(ab, base + p.P, p.n * 3), N = new Int8Array(ab, base + p.N, p.n * 3), U = new Uint16Array(ab, base + p.U, p.n * 2);
        const J = new Uint8Array(ab, base + p.J, p.n * 4), W = new Uint8Array(ab, base + p.W, p.n * 4), I = new Uint16Array(ab, base + p.I, p.tris * 3);
        for (let i = 0; i < p.n; i++) {
          for (let k = 0; k < 3; k++) { o.p.push((P[i * 3 + k] / 32767) * 2); o.n.push(N[i * 3 + k] / 127); }
          o.uv.push(U[i * 2] / 65535, U[i * 2 + 1] / 65535);
          for (let k = 0; k < 4; k++) { o.j.push(J[i * 4 + k]); o.w.push(W[i * 4 + k] / 255); }
          o.c.push(1, 1, 1);
          o.s.push(SLOT[p.slot]);
        }
        for (let i = 0; i < I.length; i++) o.i.push(at + I[i]);
      }
      return o;
    });
  }

  const src = h.rigs.src;
  const rig = (k: Sex): Rig => ({ rest: Float32Array.from(h.rigs[k].flatMap((b) => b.slice(0, 3))), hip: h.rigs[k][0][1] / src[0][1] });

  const clips: Record<string, Clip> = {};
  for (const [name, c] of Object.entries(h.clips)) {
    const Q = new Int16Array(ab, base + c.Q, c.frames * B * 4), T = new Int16Array(ab, base + c.T, c.frames * 3);
    const q = new Float32Array(c.frames * B * 4), w = new Float64Array(B * 4);
    for (let f = 0; f < c.frames; f++) for (let b = 0; b < B; b++) {
      const o = (f * B + b) * 4;
      let x = Q[o] / 32767, y = Q[o + 1] / 32767, z = Q[o + 2] / 32767, s = Q[o + 3] / 32767;
      const p = h.parents[b];
      if (p >= 0) { // world = parent's world * local
        const a = w[p * 4], e = w[p * 4 + 1], d = w[p * 4 + 2], g = w[p * 4 + 3];
        [x, y, z, s] = [g * x + a * s + e * z - d * y, g * y - a * z + e * s + d * x, g * z + a * y - e * x + d * s, g * s - a * x - e * y - d * z];
      }
      const n = 1 / Math.hypot(x, y, z, s);
      x *= n; y *= n; z *= n; s *= n;
      w[b * 4] = x; w[b * 4 + 1] = y; w[b * 4 + 2] = z; w[b * 4 + 3] = s;
      // delta = world * inverse(rest)
      const r = src[b], a = -r[3], e = -r[4], d = -r[5], g = r[6];
      q[o] = s * a + x * g + y * d - z * e;
      q[o + 1] = s * e - x * d + y * g + z * a;
      q[o + 2] = s * d + x * e - y * a + z * g;
      q[o + 3] = s * g - x * a - y * e - z * d;
      if (f > 0) { // keep neighbours on the same side so they can be blended
        const m = o - B * 4;
        if (q[o] * q[m] + q[o + 1] * q[m + 1] + q[o + 2] * q[m + 2] + q[o + 3] * q[m + 3] < 0) for (let k = 0; k < 4; k++) q[o + k] = -q[o + k];
      }
    }
    clips[name] = { name, frames: c.frames, dur: c.dur, loop: c.loop, q, p: Float32Array.from(T, (v) => v / 8192) };
  }
  const fr = h.rects.flat;
  return { bones: h.bones, parents: h.parents, rigs: { m: rig('m'), f: rig('f'), c: rig('c') }, meshes, clips, flatUv: [fr[0] + fr[2] / 2, fr[1] + fr[2] / 2] };
}
