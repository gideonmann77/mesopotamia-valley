/**
 * The shared material library (docs in ./README.md).
 *
 * No geometry needs uv: texture coordinates are made in the shader from position, in metres.
 *  - 'world' materials (walls, roofs, ground) map from world position, so courses of brick run
 *    level and true round every corner whatever the mesh's transform;
 *  - 'local' materials (wood, cloth, pots …) map from the mesh's own coordinates times its
 *    scale, so the grain travels with a thing that is carried, thrown or worn.
 * Textures hold ratios to their mean, so `color` below is what the surface looks like on average.
 */
import * as THREE from 'three';
import type { MaterialName } from '../core/api';
import { atmUniform, SKY_GLSL } from './chunks';
import { noiseTexture, waveTexture } from './noise';

type Tex = 'plaster' | 'smear' | 'dust' | 'clods' | 'grass' | 'crackle' | 'salt' | 'rubble' | 'weave' | 'stone' | 'bakedbrick' | 'mudbrick' | 'reed' | 'mat' | 'wood' | 'palm' | 'basket';

interface Def {
  tex?: Tex;
  color: string;
  /** Metres covered by one texture tile, across and up. */
  size?: [number, number];
  space: 'world' | 'local';
  rough: number; metal?: number; bump?: number;
  /** Strength of slow colour drift over metres, 0..1. */
  macro?: number;
  double?: boolean;
  /** How far the colour ratio in the texture is applied (1 = as baked). */
  detail?: number;
  /** Extra GLSL switches. */
  flags?: ('BRICK' | 'WALL' | 'GROUND' | 'LEAF' | 'THROWN')[];
}

const DEFS: Partial<Record<MaterialName, Def>> = {
  plaster:       { tex: 'plaster', color: '#bb9f76', size: [2.4, 2.4], space: 'world', rough: 0.95, bump: 0.9, macro: 0.55, flags: ['WALL'] },
  plaster_white: { tex: 'plaster', color: '#e2d8c2', size: [2.4, 2.4], space: 'world', rough: 0.9, bump: 0.6, macro: 0.35, detail: 0.7, flags: ['WALL'] },
  mudbrick:      { tex: 'mudbrick', color: '#a98d66', size: [2.16, 2.0], space: 'world', rough: 0.96, bump: 1, macro: 0.5, flags: ['BRICK', 'WALL'] },
  bakedbrick:    { tex: 'bakedbrick', color: '#a5795a', size: [2.4, 2.4], space: 'world', rough: 0.86, bump: 1, macro: 0.5, flags: ['BRICK', 'WALL'] },
  bitumen:       { tex: 'smear', color: '#1f1b19', size: [1.6, 1.6], space: 'world', rough: 0.42, bump: 1.2, macro: 0.7 },
  roof:          { tex: 'crackle', color: '#b39a72', size: [2.6, 2.6], space: 'world', rough: 0.97, bump: 0.9, macro: 0.5, flags: ['GROUND'] },
  dust:          { tex: 'dust', color: '#ab9069', size: [3.2, 3.2], space: 'world', rough: 0.97, bump: 0.9, macro: 0.6, flags: ['GROUND'] },
  field:         { tex: 'clods', color: '#8a7050', size: [3, 3], space: 'world', rough: 0.98, bump: 1, macro: 0.6, detail: 0.85, flags: ['GROUND'] },
  field_green:   { tex: 'grass', color: '#77883f', size: [2, 2], space: 'world', rough: 0.95, bump: 1, macro: 0.7, flags: ['GROUND'] },
  grass:         { tex: 'grass', color: '#8b8448', size: [2, 2], space: 'world', rough: 0.95, bump: 1, macro: 0.8, flags: ['GROUND'] },
  mud:           { tex: 'smear', color: '#6e5a45', size: [2.2, 2.2], space: 'world', rough: 0.68, bump: 1.3, macro: 0.7, flags: ['GROUND'] },
  salt:          { tex: 'salt', color: '#c9bda6', size: [2.4, 2.4], space: 'world', rough: 0.9, bump: 1, macro: 0.6, flags: ['GROUND'] },
  stone:         { tex: 'stone', color: '#8f8a80', size: [1.4, 1.4], space: 'world', rough: 0.75, bump: 0.7, macro: 0.4 },
  rubble:        { tex: 'rubble', color: '#a08663', size: [1.8, 1.8], space: 'world', rough: 0.97, bump: 1, macro: 0.4 },
  reed:          { tex: 'reed', color: '#b9a267', size: [0.6, 1.2], space: 'local', rough: 0.78, bump: 0.9, macro: 0.3, double: true },
  reed_mat:      { tex: 'mat', color: '#bda566', size: [0.48, 0.48], space: 'local', rough: 0.8, bump: 0.8, macro: 0.35, double: true },
  wood:          { tex: 'wood', color: '#7f6140', size: [0.7, 1.4], space: 'local', rough: 0.8, bump: 1, macro: 0.35 },
  palm_trunk:    { tex: 'palm', color: '#7a5e3e', size: [0.72, 0.8], space: 'local', rough: 0.95, bump: 1, macro: 0.4 },
  palm_leaf:     { color: '#5a7338', space: 'local', rough: 0.62, macro: 0.6, double: true, flags: ['LEAF'] },
  foliage:       { color: '#55703a', space: 'local', rough: 0.7, macro: 0.7, double: true, flags: ['LEAF'] },
  cloth:         { tex: 'weave', color: '#e9dcc0', size: [0.42, 0.42], space: 'local', rough: 0.95, bump: 0.5, macro: 0.2, double: true, detail: 0.7 },
  wool:          { tex: 'stone', color: '#e6d9bd', size: [0.35, 0.35], space: 'local', rough: 1, bump: 1, macro: 0.25 },
  basket:        { tex: 'basket', color: '#b39a5c', size: [0.2, 0.2], space: 'local', rough: 0.8, bump: 1, macro: 0.3, double: true },
  rope:          { tex: 'basket', color: '#a58c58', size: [0.09, 0.09], space: 'local', rough: 0.95, bump: 0.8, macro: 0.2 },
  pottery:       { tex: 'smear', color: '#b97a4e', size: [0.9, 0.9], space: 'local', rough: 0.78, bump: 0.35, macro: 0.4, double: true, detail: 0.6, flags: ['THROWN'] },
  copper:        { tex: 'stone', color: '#c07a3c', size: [0.5, 0.5], space: 'local', rough: 0.36, metal: 0.92, bump: 0.25, macro: 0.5, detail: 0.6 },
};

const PARS = /* glsl */`
varying vec3 vUrPos;
varying vec3 vUrNrm;
uniform sampler2D urNoise;
#ifdef UR_TEX
uniform sampler2D urMapC;
uniform sampler2D urMapN;
#endif
uniform vec4 urTile;  // 1/size x, 1/size y, bump, detail
uniform vec4 urVary;  // macro
vec3 urBump = vec3( 0.0 );
float urRough = 1.0;
#ifdef UR_TEX
void urTap( vec2 uv, vec2 dx, vec2 dy, vec3 T, vec3 B, float w, float fine, inout vec3 col, inout float ro ) {
	uv *= urTile.xy; dx *= urTile.xy; dy *= urTile.xy;
	col += w * textureGrad( urMapC, uv, dx, dy ).rgb * 2.0;
	if ( fine > 0.0 ) {
		vec3 m = textureGrad( urMapN, uv, dx, dy ).rgb;
		urBump += w * fine * ( ( m.x * 2.0 - 1.0 ) * T + ( m.y * 2.0 - 1.0 ) * B );
		ro += w * mix( 1.0, m.z * 2.0, fine );
	} else ro += w;
}
#endif
`;

const SURFACE = /* glsl */`
{
	vec3 N = normalize( vUrNrm );
	#ifdef DOUBLE_SIDED
		N *= gl_FrontFacing ? 1.0 : - 1.0;
	#endif
	vec3 P = vUrPos, Px = dFdx( P ), Py = dFdy( P );
	vec3 col = vec3( 0.0 ); float ro = 0.0;
	float fine = urTile.z * ( 1.0 - smoothstep( 45.0, 90.0, vViewPosition.z ) );
	#ifdef UR_LOCAL
		float top = step( max( abs( N.x ), abs( N.z ) ), abs( N.y ) );
	#else
		float top = smoothstep( 0.55, 0.75, abs( N.y ) );
	#endif
	#ifdef UR_TEX
	if ( top > 0.004 ) urTap( vec2( P.x, - P.z ), vec2( Px.x, - Px.z ), vec2( Py.x, - Py.z ), vec3( 1.0, 0.0, 0.0 ), vec3( 0.0, 0.0, - 1.0 ), top, fine, col, ro );
	#ifndef UR_LOCAL
	// From a roof or the rampart the eye finds the repeat of a tile at once: with distance, share
	// the pattern with a larger, turned copy of itself.
	float away = smoothstep( 9.0, 40.0, vViewPosition.z );
	if ( top > 0.5 && away > 0.01 ) {
		const mat2 R = mat2( 0.264, 0.211, - 0.211, 0.264 );
		vec3 broad = textureGrad( urMapC, R * vec2( P.x, - P.z ) * urTile.xy, R * vec2( Px.x, - Px.z ) * urTile.xy, R * vec2( Py.x, - Py.z ) * urTile.xy ).rgb * 2.0;
		col = mix( col, mix( vec3( 1.0 ), broad, 0.85 ), away * 0.72 );
	}
	#endif
	if ( top < 0.996 ) {
		float w = 1.0 - top;
		vec2 h = N.xz / max( length( N.xz ), 1e-4 );
		const vec3 UP = vec3( 0.0, 1.0, 0.0 );
		#ifdef UR_BRICK
			// Courses must run true along walls of any bearing: snap the wall's bearing to 5° and measure along it.
			float a = floor( atan( h.y, h.x ) * 11.459156 + 0.5 ) / 11.459156;
			vec3 T = vec3( sin( a ), 0.0, - cos( a ) );
			urTap( vec2( dot( P, T ), P.y ), vec2( dot( Px, T ), Px.y ), vec2( dot( Py, T ), Py.y ), T, UP, w, fine, col, ro );
		#elif defined( UR_LOCAL )
			vec3 T = abs( h.x ) > abs( h.y ) ? vec3( 0.0, 0.0, - sign( h.x ) ) : vec3( sign( h.y ), 0.0, 0.0 );
			urTap( vec2( dot( P, T ), P.y ), vec2( dot( Px, T ), Px.y ), vec2( dot( Py, T ), Py.y ), T, UP, w, fine, col, ro );
		#else
			vec2 b = h * h; b *= b; b /= b.x + b.y;
			if ( b.x > 0.03 ) { vec3 T = vec3( 0.0, 0.0, - sign( h.x ) ); urTap( vec2( dot( P, T ), P.y ), vec2( dot( Px, T ), Px.y ), vec2( dot( Py, T ), Py.y ), T, UP, w * ( b.y > 0.03 ? b.x : 1.0 ), fine, col, ro ); }
			if ( b.y > 0.03 ) { vec3 T = vec3( sign( h.y ), 0.0, 0.0 ); urTap( vec2( dot( P, T ), P.y ), vec2( dot( Px, T ), Px.y ), vec2( dot( Py, T ), Py.y ), T, UP, w * ( b.x > 0.03 ? b.y : 1.0 ), fine, col, ro ); }
		#endif
	}
	col = mix( vec3( 1.0 ), col, urTile.w );
	#else
	col = vec3( 1.0 ); ro = 1.0;
	#endif

	// Slow drift, so no two stretches of wall or ground are one colour.
	float m = urVary.x;
	#ifdef UR_WALL
		float along = P.x * 0.8 + P.z * 0.9;
		vec4 n1 = texture2D( urNoise, vec2( along * 0.021, P.y * 0.045 + P.x * 0.004 ) );
		vec4 n2 = texture2D( urNoise, vec2( along * 0.33, P.y * 0.028 ) );   // runnels down the face
		vec4 n3 = texture2D( urNoise, vec2( along * 0.11, P.y * 0.13 ) );
		float wall = 1.0 - top;
		col *= 1.0 + m * ( ( n1.r - 0.5 ) * 0.7 + ( n3.g - 0.5 ) * 0.42 );
		col *= mix( vec3( 1.0 ), vec3( 1.06, 0.98, 0.86 ), ( n1.g - 0.35 ) * m );
		col *= 1.0 - wall * m * 0.40 * smoothstep( 0.52, 0.85, n2.b );
		#ifndef UR_BRICK
			// Replastered patches: a shade lighter, with an edge.
			float patchy = smoothstep( 0.585, 0.60, n3.a * 0.7 + n1.b * 0.3 );
			col *= 1.0 + patchy * m * 0.24;
		#endif
	#elif defined( UR_LOCAL )
		vec4 n1 = texture2D( urNoise, vec2( P.x + P.z * 0.7, P.y + P.z * 0.4 ) * 0.17 );
		col *= 1.0 + m * ( ( n1.r - 0.5 ) * 0.9 );
		col *= mix( vec3( 1.0 ), vec3( 1.07, 0.98, 0.84 ), ( n1.g - 0.4 ) * m );
		#ifdef UR_THROWN
			float ring = texture2D( urNoise, vec2( P.y * 3.1, 0.37 ) ).b - 0.5; // finger lines of the wheel
			col *= 1.0 + ring * 0.35;
		#endif
	#else
		vec4 n1 = texture2D( urNoise, P.xz * 0.0071 + P.y * 0.01 );
		vec4 n3 = texture2D( urNoise, P.zx * 0.053 );
		col *= 1.0 + m * ( ( n1.r - 0.5 ) * 0.75 + ( n3.g - 0.5 ) * 0.55 );
		col *= mix( vec3( 1.0 ), vec3( 1.05, 0.985, 0.88 ), ( n1.g - 0.4 ) * m );
		#ifdef UR_GROUND
			ro *= 1.0 - 0.15 * n3.b;
		#endif
	#endif
	diffuseColor.rgb *= max( col, 0.0 );
	urRough = ro;
}
`;

const NORMAL_WORLD = /* glsl */`
	normal = normalize( normal + ( viewMatrix * vec4( urBump, 0.0 ) ).xyz );
`;
/** Carry a tangent-plane vector from the mesh's coordinates to the view through screen derivatives: right for skinned and instanced meshes too. */
const NORMAL_LOCAL = /* glsl */`
	{
		vec3 lx = dFdx( vUrPos ), ly = dFdy( vUrPos ), ex = - dFdx( vViewPosition ), ey = - dFdy( vViewPosition );
		float a = dot( lx, lx ), b = dot( lx, ly ), c = dot( ly, ly ), det = a * c - b * b;
		vec2 r = vec2( dot( urBump, lx ), dot( urBump, ly ) );
		if ( det > 1e-18 ) {
			vec3 v = ( ( c * r.x - b * r.y ) * ex + ( a * r.y - b * r.x ) * ey ) / det;
			float l = length( v );
			normal = normalize( normal + v * min( 1.0, 0.9 / max( l, 1e-4 ) ) );
		}
	}
`;

let noise: THREE.Texture | null = null, waves: THREE.Texture | null = null;
export const getNoise = () => (noise ??= noiseTexture());
export const getWaves = () => (waves ??= waveTexture());

/** MeshStandardMaterial that keeps its shader when cloned. */
export class UrMaterial extends THREE.MeshStandardMaterial {
  urKey = '';
  urUniforms: Record<string, THREE.IUniform> = {};
  urInject: (s: { vertexShader: string; fragmentShader: string }) => void = () => {};
  /** What a missing attribute reads as: untinted, unswayed. */
  defaultAttributeValues = { color: [1, 1, 1], sway: [0] };

  constructor(p?: THREE.MeshStandardMaterialParameters) { super(p); this.vertexColors = true; }
  override onBeforeCompile = (s: THREE.WebGLProgramParametersWithUniforms) => { Object.assign(s.uniforms, this.urUniforms); this.urInject(s); };
  override customProgramCacheKey() { return 'ur:' + this.urKey; }
  override copy(o: this) {
    super.copy(o);
    this.urKey = o.urKey; this.urUniforms = o.urUniforms; this.urInject = o.urInject; this.shadowSide = o.shadowSide;
    return this;
  }
}

const swap = (src: string, from: string, to: string) => {
  if (!src.includes(from)) throw new Error('render: shader anchor missing: ' + from);
  return src.replace(from, () => to);
};

function surface(name: MaterialName, d: Def, map: (t: Tex) => [THREE.Texture, THREE.Texture]): UrMaterial {
  const m = new UrMaterial({ color: d.color, roughness: d.rough, metalness: d.metal ?? 0, side: d.double ? THREE.DoubleSide : THREE.FrontSide });
  m.name = 'ur:' + name;
  m.shadowSide = THREE.DoubleSide;
  const [su, sv] = d.size ?? [1, 1], f = d.flags ?? [], leaf = f.includes('LEAF');
  m.urUniforms = {
    urNoise: { value: getNoise() }, urTile: { value: new THREE.Vector4(1 / su, 1 / sv, d.bump ?? 0, d.detail ?? 1) },
    urVary: { value: new THREE.Vector4(d.macro ?? 0, 0, 0, 0) }, urAtm: atmUniform,
  };
  if (d.tex) { const [c, n] = map(d.tex); m.urUniforms.urMapC = { value: c }; m.urUniforms.urMapN = { value: n }; }
  const defs = [d.tex ? 'UR_TEX' : '', d.space === 'local' ? 'UR_LOCAL' : '', ...f.map((x) => 'UR_' + x)].filter(Boolean);
  m.urKey = defs.join();
  const head = defs.map((x) => `#define ${x}\n`).join('');
  m.urInject = (s) => {
    s.vertexShader = head + '#ifndef UR_ATM\n#define UR_ATM\nuniform vec4 urAtm[8];\n#endif\nvarying vec3 vUrPos;\nvarying vec3 vUrNrm;\n#ifdef UR_LEAF\nattribute float sway;\n#endif\n' + s.vertexShader;
    s.vertexShader = swap(s.vertexShader, '#include <project_vertex>', /* glsl */`
      mat4 urM = modelMatrix;
      #ifdef USE_BATCHING
        urM = urM * batchingMatrix;
      #endif
      #ifdef USE_INSTANCING
        urM = urM * instanceMatrix;
      #endif
      #ifdef UR_LOCAL
        vUrPos = position * vec3( length( urM[0].xyz ), length( urM[1].xyz ), length( urM[2].xyz ) );
        vUrNrm = normal;
      #else
        vUrPos = ( urM * vec4( transformed, 1.0 ) ).xyz;
        vUrNrm = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
      #endif
      #ifdef UR_LEAF
        {
          vec3 w = ( urM * vec4( transformed, 1.0 ) ).xyz;
          float t = urAtm[4].w, g = urAtm[6].w * sway;
          float ph = dot( w.xz, vec2( 0.13, 0.17 ) );
          vec3 off = vec3( sin( t * 1.1 + ph ) + 0.4 * sin( t * 2.7 + ph * 3.0 ), 0.25 * sin( t * 1.9 + ph * 2.0 ), 0.6 * sin( t * 0.9 + ph * 1.7 ) + 0.25 * sin( t * 3.3 + w.y * 2.0 ) ) * g;
          transformed += ( off * mat3( urM ) ) / max( dot( urM[1].xyz, urM[1].xyz ), 1e-4 );
        }
      #endif
      #include <project_vertex>`);
    s.fragmentShader = head + s.fragmentShader;
    s.fragmentShader = swap(s.fragmentShader, '#include <map_pars_fragment>', SKY_GLSL + PARS);
    s.fragmentShader = swap(s.fragmentShader, '#include <map_fragment>', SURFACE);
    s.fragmentShader = swap(s.fragmentShader, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( roughness * urRough, 0.05, 1.0 );');
    s.fragmentShader = swap(s.fragmentShader, '#include <normal_fragment_maps>', d.tex ? (d.space === 'local' ? NORMAL_LOCAL : NORMAL_WORLD) : '');
    if (leaf) s.fragmentShader = swap(s.fragmentShader, '#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      {
        // Light coming through the blade when it stands between the eye and the sun.
        vec3 toSun = ( viewMatrix * vec4( urAtm[3].xyz, 0.0 ) ).xyz;
        float through = max( dot( - geometryViewDir, toSun ), 0.0 );
        reflectedLight.directDiffuse += urAtm[6].rgb * diffuseColor.rgb * vec3( 1.15, 1.2, 0.45 ) * ( through * through * 0.16 + 0.03 );
      }`);
  };
  return m;
}

/** Canals, river, harbours. Vertex colour tints the body: white = deep, darker/browner = shallow or muddy. */
function water(): UrMaterial {
  const m = new UrMaterial({ color: '#51573f', roughness: 0.16, metalness: 0, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
  m.name = 'ur:water'; m.urKey = 'water'; m.depthWrite = true;
  m.urUniforms = { urWaves: { value: getWaves() }, urNoise: { value: getNoise() }, urAtm: atmUniform };
  m.urInject = (s) => {
    s.vertexShader = 'varying vec3 vUrPos;\n' + swap(s.vertexShader, '#include <project_vertex>', 'vUrPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\n#include <project_vertex>');
    let f = swap(s.fragmentShader, '#include <map_pars_fragment>', SKY_GLSL + 'varying vec3 vUrPos;\nuniform sampler2D urWaves;\nuniform sampler2D urNoise;\n');
    f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( roughness + vViewPosition.z * 0.0011, 0.0, 0.42 );');
    f = swap(f, '#include <normal_fragment_maps>', /* glsl */`
      vec2 wp = vUrPos.xz; float wt = urAtm[4].w;
      vec4 big = texture2D( urNoise, wp * 0.006 + wt * 0.0011 );
      vec2 r1 = texture2D( urWaves, wp * 0.31 + vec2( wt * 0.050, wt * 0.021 ) ).xy - 0.502;
      vec2 r2 = texture2D( urWaves, wp.yx * 0.113 + vec2( - wt * 0.017, wt * 0.026 ) ).yx - 0.502;
      vec2 r3 = texture2D( urWaves, wp * 0.029 + vec2( wt * 0.006, - wt * 0.009 ) ).xy - 0.502;
      vec2 r0 = texture2D( urWaves, wp * 1.07 + wp.yx * 0.31 + vec2( - wt * 0.11, wt * 0.09 ) ).xy - 0.502;
      // Cat's-paws: still glassy reaches beside ruffled ones.
      float ruffle = 0.10 + 0.50 * smoothstep( 0.35, 0.75, big.r );
      vec2 rip = ( r0 * 0.7 * ( 1.0 - smoothstep( 4.0, 22.0, vViewPosition.z ) ) + r1 * 0.65 + r2 * 0.8 + r3 * 0.45 ) * ruffle / ( 1.0 + vViewPosition.z * 0.012 );
      vec3 wn = normalize( vec3( rip.x, 1.0, rip.y ) );
      normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz ) * faceDirection;`);
    f = swap(f, '#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      {
        vec3 V = - normalize( ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz ); // eye → water
        vec3 R = reflect( V, wn * ( V.y > 0.0 ? - 1.0 : 1.0 ) ); R.y = abs( R.y );
        float ct = saturate( dot( - V, wn ) );
        float F = 0.025 + 0.975 * pow( 1.0 - ct, 5.0 );
        vec3 sky = urSky( R );
        // The far bank, never quite absent from a canal: a broken dark band low in the reflection.
        float bank = 1.0 - smoothstep( 0.02, 0.10 + 0.10 * big.g, R.y );
        sky = mix( sky, urAtm[1].rgb * vec3( 0.42, 0.36, 0.27 ), bank * 0.55 );
        reflectedLight.indirectSpecular += sky * F;
        reflectedLight.indirectDiffuse *= 0.8 * ( 1.0 - F ); reflectedLight.directDiffuse *= 0.6 * ( 1.0 - F );
        diffuseColor.a = mix( diffuseColor.a, 1.0, F );
      }`);
    s.fragmentShader = f;
  };
  return m;
}

class UrBasic extends THREE.MeshBasicMaterial { defaultAttributeValues = { color: [1, 1, 1] }; }

export interface Library { get(name: MaterialName): THREE.Material; all: Map<string, THREE.Material>; ready: Promise<void> }

export function createLibrary(anisotropy: number, small: boolean): Library {
  const loader = new THREE.TextureLoader(), cache = new Map<Tex, [THREE.Texture, THREE.Texture]>(), waits: Promise<unknown>[] = [];
  const base = `${import.meta.env.BASE_URL}textures/`;
  const load = (file: string, srgb: boolean) => {
    let done!: () => void; waits.push(new Promise<void>((r) => (done = r)));
    const t = loader.load(base + file, () => done(), undefined, () => { console.error('render: texture missing: ' + file); done(); });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  const map = (t: Tex) => {
    let e = cache.get(t);
    if (!e) cache.set(t, (e = [load(t + '_c.jpg', true), load(t + '_n.jpg', false)]));
    return e;
  };
  void small;
  const all = new Map<string, THREE.Material>();
  for (const [name, d] of Object.entries(DEFS)) all.set(name, surface(name as MaterialName, d, map));
  all.set('water', water());
  const door = new UrBasic({ color: 0x0b0806, vertexColors: true, side: THREE.DoubleSide }); door.name = 'ur:shadow_door'; all.set('shadow_door', door);
  const flame = new UrBasic({ vertexColors: true, side: THREE.DoubleSide }); flame.color.setRGB(7, 2.9, 0.75); flame.name = 'ur:flame'; all.set('flame', flame);
  return {
    all, ready: Promise.all(waits).then(() => {}),
    get: (n) => { const m = all.get(n); if (!m) { console.warn('render: no material ' + n); return all.get('plaster')!; } return m; },
  };
}
