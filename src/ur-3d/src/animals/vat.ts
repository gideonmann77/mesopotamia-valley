import * as THREE from 'three';

/**
 * Baked animation. Every animal, whether from a file or made in code, is reduced to a mesh and
 * two textures holding each vertex's position and normal for each frame of its clips; the
 * vertex shader reads them back. So one draw call moves a whole flock, each at its own step.
 */
export interface Clip {
  /** First row of the texture, number of intervals, seconds, and the ground speed (m/s) at which the feet do not slide. */
  start: number; frames: number; duration: number; loop: boolean; speed: number;
}
export type Skinner = (outPos: Float32Array, outNor: Float32Array, clip: string, t: number) => void;
export interface ClipDef { name: string; duration: number; fps: number; loop: boolean }

export interface Model {
  geometry: THREE.BufferGeometry;
  position: THREE.DataTexture; normal: THREE.DataTexture;
  clips: Record<string, Clip>;
  triangles: number;
}

/** Pose every frame of every clip and pack them. `skin` writes final model-space vertices (nose to -Z, feet at 0). */
export function bake(geometry: THREE.BufferGeometry, defs: ClipDef[], skin: Skinner): Model {
  const n = geometry.attributes.position!.count;
  const clips: Record<string, Clip> = {};
  let rows = 0;
  for (const d of defs) {
    const frames = Math.max(1, Math.round(d.duration * d.fps));
    clips[d.name] = { start: rows, frames, duration: d.duration, loop: d.loop, speed: 0 };
    rows += frames + 1; // the last row repeats the first of a loop, so interpolation never wraps
  }
  const pos = new Uint16Array(n * rows * 4), nor = new Uint8Array(n * rows * 4);
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), prev = new Float32Array(n * 3);
  const half = THREE.DataUtils.toHalfFloat;
  let height = 0;
  for (const d of defs) {
    const c = clips[d.name]!;
    let slip = 0, slipN = 0;
    for (let f = 0; f <= c.frames; f++) {
      const t = d.loop ? ((f % c.frames) / c.frames) * d.duration : (f / c.frames) * d.duration;
      skin(p, q, d.name, t);
      let o = (c.start + f) * n * 4;
      for (let i = 0; i < n; i++, o += 4) {
        pos[o] = half(p[i * 3]!); pos[o + 1] = half(p[i * 3 + 1]!); pos[o + 2] = half(p[i * 3 + 2]!); pos[o + 3] = 0;
        nor[o] = q[i * 3]! * 127 + 128; nor[o + 1] = q[i * 3 + 1]! * 127 + 128; nor[o + 2] = q[i * 3 + 2]! * 127 + 128;
        if (p[i * 3 + 1]! > height) height = p[i * 3 + 1]!;
      }
      // Feet on the ground move back (+Z) under a walking animal: that is its true speed.
      if (f > 0) for (let i = 0; i < n; i++) {
        if (p[i * 3 + 1]! < height * 0.03 && prev[i * 3 + 1]! < height * 0.03) {
          const v = ((p[i * 3 + 2]! - prev[i * 3 + 2]!) * c.frames) / d.duration;
          if (v > 0.05) { slip += v; slipN++; }
        }
      }
      prev.set(p);
    }
    c.speed = slipN ? slip / slipN : 0;
  }
  const tex = (data: Uint16Array | Uint8Array, type: THREE.TextureDataType) => {
    const t = new THREE.DataTexture(data as any, n, rows, THREE.RGBAFormat, type);
    t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    return t;
  };
  return { geometry, position: tex(pos, THREE.HalfFloatType), normal: tex(nor, THREE.UnsignedByteType), clips, triangles: (geometry.index?.count ?? n) / 3 };
}

const HEAD = /* glsl */`
#include <common>
attribute vec3 aAnim;
uniform highp sampler2D vatPos;
uniform highp sampler2D vatNor;
varying vec3 vRest;
vec3 vatP(float f){ int a=int(floor(f)); float k=fract(f); vec3 p=texelFetch(vatPos,ivec2(gl_VertexID,a),0).xyz; return k<0.001?p:mix(p,texelFetch(vatPos,ivec2(gl_VertexID,a+1),0).xyz,k); }
vec3 vatN(float f){ return texelFetch(vatNor,ivec2(gl_VertexID,int(floor(f+0.5))),0).xyz*2.0-1.0; }
`;

function patch(m: THREE.Material, model: Model, fur: number) {
  m.onBeforeCompile = (s) => {
    s.uniforms.vatPos = { value: model.position };
    s.uniforms.vatNor = { value: model.normal };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', HEAD)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(vatN(aAnim.x), vatN(aAnim.y), aAnim.z)+vec3(0.0,1e-5,0.0));')
      .replace('#include <begin_vertex>', 'vec3 transformed = aAnim.z<0.001 ? vatP(aAnim.x) : mix(vatP(aAnim.x), vatP(aAnim.y), aAnim.z); vRest = position;');
    if (fur > 0) {
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vRest;
float furH(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float furN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
 return mix(mix(mix(furH(i),furH(i+vec3(1,0,0)),f.x),mix(furH(i+vec3(0,1,0)),furH(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(furH(i+vec3(0,0,1)),furH(i+vec3(1,0,1)),f.x),mix(furH(i+vec3(0,1,1)),furH(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
 { float a=furN(vRest*vec3(90.0,90.0,45.0)*${fur.toFixed(2)}); float b=furN(vRest*9.0);
   diffuseColor.rgb*=0.74+0.34*a+0.2*b; }`);
    }
  };
  m.customProgramCacheKey = () => 'vat' + fur.toFixed(2);
  return m;
}

/** Every animal of one model, drawn together. Fill with put() each frame between begin() and end(). */
export class Herd {
  readonly mesh: THREE.InstancedMesh;
  private anim: THREE.InstancedBufferAttribute;
  private n = 0;
  constructor(readonly model: Model, readonly capacity: number, fur = 1, extra?: Partial<THREE.MeshStandardMaterialParameters>) {
    const g = model.geometry.clone();
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.anim.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aAnim', this.anim);
    const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, ...extra }), model, fur);
    this.mesh = new THREE.InstancedMesh(g, mat, capacity);
    this.mesh.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), model, 0);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(1), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0; this.mesh.visible = false;
  }
  begin() { this.n = 0; }
  put(m: THREE.Matrix4, a: AnimState, color: THREE.Color) {
    if (this.n >= this.capacity) return;
    const i = this.n++;
    m.toArray(this.mesh.instanceMatrix.array, i * 16);
    this.anim.setXYZ(i, row(this.model, a.clip, a.t), row(this.model, a.from, a.fromT), a.blend);
    color.toArray(this.mesh.instanceColor!.array, i * 3);
  }
  end() {
    const m = this.mesh;
    m.count = this.n; m.visible = this.n > 0;
    if (!this.n) return;
    upload(m.instanceMatrix, this.n * 16); upload(this.anim, this.n * 3); upload(m.instanceColor!, this.n * 3);
  }
}
function upload(a: THREE.InstancedBufferAttribute, count: number) { a.clearUpdateRanges(); a.addUpdateRange(0, count); a.needsUpdate = true; }

function row(m: Model, clip: string, t: number): number {
  const c = m.clips[clip] ?? m.clips.idle!;
  const k = t / c.duration;
  return c.start + (c.loop ? k - Math.floor(k) : Math.min(1, Math.max(0, k))) * c.frames;
}

/** What one animal is playing, with a short cross-fade from what it played before. */
export class AnimState {
  clip = 'idle'; t = 0; from = 'idle'; fromT = 0; blend = 0;
  play(name: string, restart = false) {
    if (name === this.clip && !restart) return;
    this.from = this.clip; this.fromT = this.t; this.blend = 1;
    this.clip = name; this.t = 0;
  }
  advance(dt: number, rate = 1) { this.t += dt * rate; this.fromT += dt; this.blend = Math.max(0, this.blend - dt / 0.22); }
}
