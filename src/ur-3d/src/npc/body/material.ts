import * as THREE from 'three';
import { JOINTS } from './pose';

/**
 * One material for everybody. Geometry comes from a BatchedMesh (one draw call); each drawn
 * part looks up its person's pose row and colours by its own number.
 */
export const PERSON_TEXELS = 5;
export interface PeopleUniforms {
  uPose: { value: THREE.Texture };
  uPart: { value: THREE.Texture };
  uPeople: { value: THREE.Texture };
  uTime: { value: number };
  uFlat: { value: THREE.Vector2 };
}

const PARS = /* glsl */`
attribute vec4 aColor; // rgb, and how far this point swells with girth
attribute vec4 aAux;   // slot, nose, jaw, -
attribute vec4 aJoint;
attribute vec4 aWeight;
uniform highp sampler2D uPose;
uniform highp sampler2D uPart;
uniform highp sampler2D uPeople;
uniform float uTime;
vec3 pplPos; vec3 pplNor; int pplPid;
vec4 pplTex(int k) { return texelFetch(uPeople, ivec2(k, pplPid), 0); }
void pplSkin() {
  int id = int(getIndirectIndex(gl_DrawID)), pw = textureSize(uPart, 0).x;
  vec4 part = texelFetch(uPart, ivec2(id % pw, id / pw), 0);
  int row = int(part.x + 0.5); pplPid = int(part.y + 0.5);
  vec4 r0 = vec4(0.0), r1 = vec4(0.0), r2 = vec4(0.0);
  float hem = 0.0;
  for (int k = 0; k < 4; k++) {
    float w = aWeight[k];
    if (w <= 0.0) continue;
    int j = int(aJoint[k] + 0.5);
    if (j >= 42 && j < 50) hem += w;
    r0 += w * texelFetch(uPose, ivec2(j * 3, row), 0);
    r1 += w * texelFetch(uPose, ivec2(j * 3 + 1, row), 0);
    r2 += w * texelFetch(uPose, ivec2(j * 3 + 2, row), 0);
  }
  vec4 look = pplTex(0);
  vec3 p = position + normal * aColor.a * look.a;
  p += vec3(0.0, -0.004, 0.011) * aAux.y / 255.0 * pplTex(3).a;
  float jaw = aAux.z / 255.0 * pplTex(4).a;
  p += vec3(sign(p.x) * smoothstep(0.0, 0.03, abs(p.x)) * 0.005, -0.004, 0.003) * jaw;
  pplPos = vec3(dot(r0, vec4(p, 1.0)), dot(r1, vec4(p, 1.0)), dot(r2, vec4(p, 1.0)));
  pplNor = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));
  int slot = int(aAux.x + 0.5);
  if (slot == 1 || slot == 2 || slot == 6 || slot == 7) {
    float s = float(pplPid) * 1.7;
    pplPos.xz += hem * 0.009 * vec2(sin(uTime * 2.1 + s + position.y * 7.0 + position.x * 5.0), sin(uTime * 1.7 + s + position.x * 9.0));
    pplPos.y = max(pplPos.y, 0.012 + 0.01 * aAux.x); // cloth lies on the ground, not in it
  }
}
`;

const FRAG_PARS = /* glsl */`
varying vec3 vPTint; varying vec3 vPTrim; varying vec4 vPInfo; varying vec3 vPRest; varying vec2 vPCloth; varying vec3 vPCol;
float pplHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float pplNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pplHash(i), pplHash(i + vec2(1, 0)), f.x), mix(pplHash(i + vec2(0, 1)), pplHash(i + vec2(1, 1)), f.x), f.y); }
`;

function patchVertex(src: string, lit: boolean) {
  let s = src.replace('#include <common>', '#include <common>\n' + (lit ? FRAG_PARS.split('\n')[1] : ''));
  s = s.replace('#include <batching_pars_vertex>', '#include <batching_pars_vertex>\n' + PARS + (lit ? 'uniform vec2 uFlat;' : ''));
  if (lit) {
    s = s.replace('#include <beginnormal_vertex>', 'pplSkin();\nvec3 objectNormal = pplNor;');
    s = s.replace('#include <begin_vertex>', /* glsl */`vec3 transformed = pplPos;
  {
    int slot = int(aAux.x + 0.5);
    vec4 cl = pplTex(1), c2 = pplTex(2);
    vec3 vcol = pow(aColor.rgb, vec3(2.2));
    vPTrim = pplTex(3).rgb;
    vPTint = slot == 0 ? pplTex(0).rgb : slot == 1 || slot == 6 ? cl.rgb : slot == 2 ? vPTrim : slot == 3 ? pplTex(4).rgb : slot == 7 ? c2.rgb : vec3(1.0);
    vPCol = vcol;
    vPInfo = vec4(aAux.x, c2.a, cl.a, float(pplPid));
    vPRest = position; vPCloth = uv;
    #ifdef USE_MAP
      vMapUv = slot == 0 || slot == 3 || slot == 4 ? uv : uFlat;
      #ifdef USE_NORMALMAP
        vNormalMapUv = vMapUv;
      #endif
    #endif
  }`);
  } else s = s.replace('#include <begin_vertex>', 'pplSkin();\nvec3 transformed = pplPos;');
  return s;
}

const COLOUR = /* glsl */`
  int slot = int(vPInfo.x + 0.5);
  #ifdef PPL_NEAR
    // One who stands with his face in the camera melts away, rather than showing the inside of his head.
    float pNear = length(vViewPosition);
    if (pNear < 0.95 && (!gl_FrontFacing || smoothstep(0.48, 0.92, pNear) < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))))) discard;
  #endif
  bool woven = slot == 1 || slot == 2 || slot == 7;
  vec3 pc = vPTint * vPCol;
  vec4 texel = texture2D(map, vMapUv);
  if (slot == 0) pc *= texel.rgb * 1.62;
  else if (slot == 3) pc *= 0.35 + texel.g * 1.9;
  else if (slot == 4) pc = texel.rgb;
  else if (slot == 6) {
    float u = vPCloth.x * 150.0, aa = fwidth(u);
    float s = abs(fract(u) - 0.5) * 2.0 + pplNoise(vec2(floor(u), 3.0)) * 0.3;
    if (aa < 0.7 && s > 1.02 - vPCloth.y * 0.5) discard;
    if (vPCloth.y > 0.86 + 0.14 * pplHash(vec2(floor(u), 1.0))) discard;
    pc = mix(pc, vPTrim, 0.35) * (1.02 - 0.3 * vPCloth.y) * (0.58 + 0.24 * step(0.5, pplHash(vec2(floor(u), 7.0))));
  }
  float pFold = 0.0;
  if (slot == 9) { // over two, under two
    vec2 g = vPCloth * vec2(46.0, 60.0); vec2 c = floor(g); float o = mod(c.x + 2.0 * c.y, 4.0) < 2.0 ? 1.0 : 0.0;
    vec2 f = abs(fract(g) - 0.5); float aa = clamp(max(fwidth(g.x), fwidth(g.y)) * 1.2, 0.0, 1.0);
    pc *= mix(mix(0.72, 1.12, o) * (1.0 - 0.45 * smoothstep(0.3, 0.5, o > 0.5 ? f.y : f.x)), 0.84, aa) * (0.85 + 0.3 * pplHash(c));
  }
  if (slot == 5) pc *= 0.88 + 0.24 * pplNoise(vPRest.xy * 60.0 + vPRest.z * 40.0);
  if (woven) {
    float e = vPCloth.y;
    if (slot != 2) {
      int pat = int(vPInfo.y + 0.5);
      if (pat >= 1 || slot == 7) pc = mix(pc, vPTrim, smoothstep(0.012, 0.015, e) - smoothstep(0.032, 0.035, e));
      if (pat == 1) pc = mix(pc, vPTrim, 0.8 * (smoothstep(0.047, 0.049, e) - smoothstep(0.055, 0.057, e)));
      if (pat == 2) { float z = abs(fract(vPCloth.x * 14.0) - 0.5) * 0.045; pc = mix(pc, vPTrim, 1.0 - smoothstep(0.004, 0.007, abs(e - 0.055 - z))); }
      if (pat == 3) { vec2 g = vec2(vPCloth.x * 16.0, vPRest.y * 16.0); g.x += 0.5 * floor(mod(g.y, 2.0)); pc = mix(pc, vPTrim, 0.8 * (1.0 - smoothstep(0.16, 0.22, length(fract(g) - 0.5)))); }
    }
    float w = vPCloth.x;
    pFold = sin(w * 95.0 + 2.5 * pplNoise(vec2(w * 9.0, vPRest.y * 3.0 + vPInfo.w)) * 2.0) * 0.5 + sin(w * 210.0 + 5.0 * pplNoise(vec2(w * 14.0, vPRest.y * 5.0))) * 0.25;
    pc *= 0.66 + 0.085 * pFold;
    pc *= 0.9 + 0.2 * pplNoise(vPRest.xy * 23.0 + vPInfo.w); // unevenly spun and fulled
    #ifdef PPL_NEAR
      vec2 th = vec2(vPRest.x + vPRest.z, vPRest.y) * 900.0; float taa = max(fwidth(th.x), fwidth(th.y));
      pc *= 1.0 + 0.16 * (1.0 - smoothstep(0.6, 2.2, taa)) * (sin(th.x) * sin(th.y));
    #endif
  }
  // the dust of the lanes climbs from the feet
  if (slot != 4 && slot != 5 && slot < 8) pc = mix(pc, vec3(0.36, 0.27, 0.17), smoothstep(0.42, 0.0, vPRest.y) * (slot == 0 ? 0.35 : 0.42));
  if (slot == 0) pc *= mix(vec3(1.0), vec3(0.72, 0.62, 0.6), smoothstep(0.35, 0.0, texel.g) * 0.5);
  if (!gl_FrontFacing) pc *= 0.4;
  diffuseColor.rgb = pc;
`;

const NORMAL = /* glsl */`
#ifdef PPL_NEAR
  if (slot == 0 || slot == 3) {
    vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
    mapN.xy *= normalScale * (slot == 0 && vPRest.y < 1.47 && abs(vPRest.x) < 0.7 ? vPInfo.z : 0.85);
    normal = normalize(tbn * mapN);
  } else if (woven) {
    float hh = pFold * 0.0042;
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 R1 = cross(sy, normal), R2 = cross(normal, sx);
    float det = dot(sx, R1) * faceDirection;
    vec3 g = sign(det) * (dFdx(hh) * R1 + dFdy(hh) * R2);
    normal = normalize(abs(det) * normal - g);
  }
#endif
`;

export function peopleMaterial(map: THREE.Texture, normalMap: THREE.Texture | null, uniforms: PeopleUniforms): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, normalMap, side: THREE.DoubleSide, roughness: 0.9, metalness: 0 });
  m.name = normalMap ? 'people-near' : 'people-far';
  if (normalMap) m.defines = { ...m.defines, PPL_NEAR: 1 };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = patchVertex(sh.vertexShader, true);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <map_fragment>', COLOUR)
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = slot == 0 ? 0.58 : slot == 3 ? 0.5 : slot == 4 ? 0.15 : slot == 5 ? 0.78 : slot == 8 ? 0.36 : 0.95;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = slot == 8 ? 0.55 : 0.0;');
  };
  m.customProgramCacheKey = () => (normalMap ? 'ppl-near' : 'ppl-far');
  return m;
}

export function peopleDepthMaterial(uniforms: PeopleUniforms): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uniforms); sh.vertexShader = patchVertex(sh.vertexShader, false); };
  m.customProgramCacheKey = () => 'ppl-depth';
  return m;
}

export const POSE_WIDTH = JOINTS * 3;
