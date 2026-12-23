/**
 * The look of the air, shared by every material in the game.
 *
 * three.js builds its shaders from named chunks. Replacing the fog, tone-mapping and
 * directional-light chunks here, once, before anything compiles, means every built-in material
 * any module creates gets the same haze, the same shadow cascades and the same film curve with
 * no registration. State reaches the shaders through one array uniform (`urAtm`) whose storage
 * is shared: three passes a plain typed array through its uniform cloning by reference.
 */
import * as THREE from 'three';

/**
 * vec4 × 8:
 *  0 zenith rgb, haze per metre      1 horizon rgb, haze height scale (1/m)
 *  2 glow rgb, clear reach (m)       3 direction of the sky's light (sun, else moon), glow strength
 *  4 true sun horizontal x,z; dusk belt; time (s)
 *  5 moon direction, moon glow       6 key light colour × intensity, wind strength
 *  7 ambient sky colour × intensity, storm 0..1
 */
export const atm = new Float32Array(32);
export const atmUniform = { value: atm };

/** Never quite all: the last of a far thing's shape. */
export const HAZE_MOST = 0.985;
/**
 * How much of a thing the air hides, 0..1 (the same sum as `urHaze` below, kept here for tests and tools).
 * Two bends make the city's own distances clear and leave the country beyond in haze: the air within
 * the clear reach counts for little (d²/(d + reach) instead of d), and it lies low, thinning with height,
 * so that what stands above the roofs, the ziggurat first, stands out of it.
 */
export function hazeAmount(o: { density: number; heightScale: number; reach: number }, eyeY: number, dy: number, dist: number): number {
  const h = Math.max(eyeY, 0) * o.heightScale, k = dy * o.heightScale, through = Math.abs(k) > 0.002 ? (1 - Math.exp(-k)) / k : 1;
  return Math.min(1 - Math.exp(-o.density * Math.exp(-h) * ((dist * dist) / (dist + o.reach)) * through), HAZE_MOST);
}

export const SKY_GLSL = /* glsl */`
#ifndef UR_ATM
#define UR_ATM
uniform vec4 urAtm[8];
#endif
#ifndef UR_SKY
#define UR_SKY
// Sky radiance without sun disc, stars or cloud. Also the colour distant things fade to.
vec3 urSky( vec3 d ) {
	float y = max( d.y, 0.0 );
	float c = max( dot( d, urAtm[3].xyz ), 0.0 );
	float az = dot( normalize( d.xz + 1e-5 ), urAtm[4].xy ) * 0.5 + 0.5;
	float low = exp( - y * 5.5 );
	vec3 col = mix( urAtm[0].rgb, urAtm[1].rgb, low );
	col = mix( col, urAtm[0].rgb * 0.72, smoothstep( 0.35, 1.0, y ) * 0.5 );
	float az2 = az * az; az2 *= az2;
	float c4 = c * c; c4 *= c4;
	float c32 = c4 * c4; c32 *= c32;
	// The sun's side of the sky: a low band along the horizon, a broad bloom, a tight aureole.
	// The band replaces the blue rather than adding to it (orange over blue would go pink) and
	// passes through straw yellow on its way up.
	float gl = max( urAtm[2].r, 1e-4 ), band = az2 * exp( - y * 7.0 ) * urAtm[3].w * min( gl * 1.7, 1.0 );
	vec3 straw = vec3( gl * 0.78, gl * 0.66, gl * 0.42 );
	col = mix( col, mix( urAtm[2].rgb, straw, smoothstep( 0.03, 0.20, y ) ) * 0.85, band * 0.94 );
	col += urAtm[2].rgb * ( c4 * 0.13 * ( 0.4 + low ) + c32 * 0.45 ) * urAtm[3].w * smoothstep( - 0.09, 0.03, urAtm[3].y );
	// Belt of Venus: the rose band over the earth's shadow, opposite the sun at twilight.
	float belt = ( 1.0 - az ) * ( 1.0 - az ) * smoothstep( 0.02, 0.14, y ) * ( 1.0 - smoothstep( 0.16, 0.40, y ) );
	col += vec3( 0.13, 0.055, 0.07 ) * belt * urAtm[4].z;
	// Moonlit air.
	float m = max( dot( d, urAtm[5].xyz ), 0.0 ); m *= m; m *= m;
	col += vec3( 0.10, 0.14, 0.24 ) * urAtm[5].w * ( 0.10 + 0.07 * low + m * 0.30 + m * m * m * m * 0.5 );
	return col;
}
#endif
`;

export const HAZE_GLSL = /* glsl */`
// rel: from the camera to the point, in world axes.
vec3 urHaze( vec3 col, vec3 rel ) {
	float dist = length( rel );
	vec3 d = rel / max( dist, 1e-3 );
	float b = urAtm[1].w, h = max( cameraPosition.y, 0.0 ) * b, k = rel.y * b;
	float through = abs( k ) > 0.002 ? ( 1.0 - exp( - k ) ) / k : 1.0;
	float od = urAtm[0].w * exp( - h ) * dist * dist / ( dist + urAtm[2].w ) * through;
	float f = min( 1.0 - exp( - od ), 0.985 );
	// Below the horizon the air is seen against the ground: use the horizon's colour, a little under.
	#ifdef TONE_MAPPING
		// Straight to the screen, without the post passes: the low setting. The sky at the horizon only.
		float az = dot( normalize( d.xz + 1e-5 ), urAtm[4].xy ) * 0.5 + 0.5; az *= az;
		vec3 air = mix( urAtm[1].rgb, urAtm[0].rgb, 0.08 );
		air = mix( air, urAtm[2].rgb * 0.85, 0.85 * az * az * urAtm[3].w * min( urAtm[2].r * 1.7, 1.0 ) );
	#else
		vec3 air = urSky( normalize( vec3( d.x, max( d.y, 0.0 ) + 0.015, d.z ) ) );
	#endif
	return mix( col, air, f );
}
`;

/** Film curve and grade: used inline when post-processing is off, and by the final pass when on. */
export const TONE_GLSL = /* glsl */`
vec3 urFilm( vec3 x ) {
	// Hue-keeping filmic curve: the shoulder is applied to the peak channel and to each channel,
	// and the two are mixed, so orange stays orange until it is very bright.
	x = max( x, 0.0 );
	const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
	vec3 per = clamp( ( x * ( a * x + b ) ) / ( x * ( c * x + d ) + e ), 0.0, 1.0 );
	float p = max( max( x.r, x.g ), max( x.b, 1e-5 ) );
	float pt = clamp( ( p * ( a * p + b ) ) / ( p * ( c * p + d ) + e ), 0.0, 1.0 );
	vec3 keep = x / p * pt;
	keep = mix( keep, vec3( pt ), smoothstep( 1.5, 9.0, p ) * 0.7 );
	return mix( per, keep, 0.45 );
}
vec3 urGrade( vec3 c ) {
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	// Mud in full sun is pale, not yellow: the brightest tones give up some colour, as film does.
	c = mix( vec3( l ), c, 1.06 - 0.24 * smoothstep( 0.42, 0.85, l ) );
	// Yellow-greens (stubble, reeds, young barley) toward straw and olive.
	float top = max( max( c.r, c.g ), 1e-3 ), lime = smoothstep( - 0.10, 0.03, ( c.g - c.r ) / top ) * smoothstep( 0.10, 0.35, ( c.g - c.b ) / top );
	c = mix( c, vec3( l ) * vec3( 1.10, 1.0, 0.74 ), 0.55 * lime );
	// Lift the darkest tones toward blue, warm the lights: the print the bible's palette asks for.
	c += vec3( 0.0010, 0.0022, 0.0060 ) * ( 1.0 - smoothstep( 0.0, 0.18, l ) );
	c *= mix( vec3( 1.0 ), vec3( 1.02, 1.0, 0.97 ), smoothstep( 0.15, 0.7, l ) );
	return clamp( c, 0.0, 1.0 );
}
`;

let done = false;
export function patchChunks() {
  if (done) return;
  done = true;
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  const must = (name: string, from: string, to: string) => {
    if (!C[name]!.includes(from)) throw new Error(`render: three's chunk ${name} has changed; cannot patch`);
    C[name] = C[name]!.replace(from, () => to);
  };

  // Every built-in shader gets the array.
  const libs = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, unknown> }>;
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap', 'points', 'dashed', 'sprite']) if (libs[k]) libs[k].uniforms.urAtm = atmUniform;
  (THREE.UniformsLib.fog as any).urAtm = atmUniform;

  // ── haze ──
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRel;\n#endif\n';
  C.fog_vertex = '#ifdef USE_FOG\n vFogRel = mvPosition.xyz * mat3( viewMatrix );\n#endif\n';
  C.fog_pars_fragment = '#ifdef USE_FOG\n varying vec3 vFogRel;\n' + SKY_GLSL + HAZE_GLSL + '#endif\n';
  // Haze is light, so it goes in before the film curve; materials without that chunk get it here.
  C.fog_fragment = '#if defined( USE_FOG ) && ! defined( UR_HAZED )\n gl_FragColor.rgb = urHaze( gl_FragColor.rgb, vFogRel );\n#endif\n';
  C.tonemapping_fragment = '#ifdef USE_FOG\n#define UR_HAZED\n gl_FragColor.rgb = urHaze( gl_FragColor.rgb, vFogRel );\n#endif\n' + C.tonemapping_fragment;

  // ── film curve ──
  must('tonemapping_pars_fragment', 'vec3 CustomToneMapping( vec3 color ) { return color; }',
    TONE_GLSL + 'vec3 CustomToneMapping( vec3 color ) { return urGrade( urFilm( color * toneMappingExposure ) ); }');

  // ── one key light, up to three shadow cascades, each its own DirectionalLight ──
  const src = C.lights_fragment_begin!;
  const a = src.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), b = src.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (a < 0 || b < a) throw new Error("render: three's lights_fragment_begin has changed; cannot patch");
  C.lights_fragment_begin = src.slice(0, a) + /* glsl */`
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	if ( receiveShadow ) {
		float urLit = 0.0, urLeft = 1.0, urW;
		vec3 urC;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			if ( urLeft > 0.004 ) {
				urC = abs( vDirectionalShadowCoord[ i ].xyz - 0.5 ) * 2.0;
				urW = urLeft * ( 1.0 - smoothstep( 0.86, 0.98, max( urC.x, urC.y ) ) ) * step( urC.z, 1.0 );
				if ( urW > 0.0 ) {
					urLit += urW * getShadow( directionalShadowMap[ i ], directionalLightShadows[ i ].shadowMapSize, directionalLightShadows[ i ].shadowIntensity, directionalLightShadows[ i ].shadowBias, directionalLightShadows[ i ].shadowRadius, vDirectionalShadowCoord[ i ] );
					urLeft -= urW;
				}
			}
		}
		#pragma unroll_loop_end
		directLight.color *= urLit + urLeft;
	}
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif

` + src.slice(b);
  // ── what sunlit walls and the afterglow give to the shade ──
  must('lights_fragment_begin', 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', /* glsl */`vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#ifdef UR_ATM
	{
		vec3 urN = geometryNormal * mat3( viewMatrix );            // back to world axes
		float urF = dot( urN.xz, urAtm[4].xy );                    // 1 = faces the sun's quarter of the sky
		// A wall in shade looks at walls and ground in the sun: light the colour of mud, strongest where
		// it faces away from the sun. Nothing is traced; in a city of lanes and courts it is nearly true.
		float urB = 0.05 + 0.13 * max( - urF, 0.0 ) + 0.05 * abs( urN.y );
		irradiance += urAtm[6].rgb * vec3( 2.05, 1.42, 0.86 ) * urB;
		// At dawn and dusk one side of the sky does most of the lighting.
		float urG = max( urF * 0.5 + 0.5, 0.0 );
		irradiance += mix( urAtm[2].rgb, vec3( urAtm[2].r * 0.62 ), 0.3 ) * urAtm[3].w * urG * urG * ( 0.36 - 0.12 * abs( urN.y ) );
	}
	#endif`);
  // Lamps out of reach cost one distance test, not a BRDF.
  const pa = C.lights_fragment_begin.indexOf('getPointLightInfo( pointLight'), call = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  const pb = C.lights_fragment_begin.indexOf(call, pa);
  C.lights_fragment_begin = C.lights_fragment_begin.slice(0, pb) + 'if ( directLight.visible ) ' + C.lights_fragment_begin.slice(pb);
}
