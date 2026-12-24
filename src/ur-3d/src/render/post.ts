import * as THREE from 'three';
import { BlendFunction, BloomEffect, Effect, EffectComposer, EffectPass, FXAAEffect, KernelSize, RenderPass, SMAAEffect, SMAAPreset } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { TONE_GLSL } from './chunks';
import type { Lights } from './lights';
import { ShaftPass } from './shafts';

class FilmEffect extends Effect {
  constructor(air: boolean) {
    super('UrFilm', 'uniform float uExposure; uniform float uVignette; uniform sampler2D uShafts; uniform vec2 uShaftPx;\n' + TONE_GLSL + /* glsl */`
      void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) {
        vec3 air = vec3( 0.0 );
        #ifdef UR_AIR
        air = texture2D( uShafts, uv ).rgb * 0.2;
        for ( int i = 0; i < 4; i ++ ) {
          vec2 o = vec2( i < 2 ? 1.5 : - 0.5, i == 0 || i == 3 ? 0.5 : - 1.5 ); // an uneven square: covers the 4 × 4 jitter
          air += ( texture2D( uShafts, uv + o * uShaftPx ).rgb + texture2D( uShafts, uv - o.yx * uShaftPx ).rgb ) * 0.1;
        }
        #endif
        vec3 c = urGrade( urFilm( ( inputColor.rgb + air ) * uExposure ) );
        vec2 q = ( uv - 0.5 ) * vec2( 1.0, 0.86 );
        c *= 1.0 - uVignette * smoothstep( 0.10, 0.62, dot( q, q ) * 2.0 );
        outputColor = vec4( c, inputColor.a );
      }`, { blendFunction: BlendFunction.SET, defines: new Map<string, string>(air ? [['UR_AIR', '1']] : []), uniforms: new Map<string, THREE.Uniform>([['uExposure', new THREE.Uniform(1)], ['uVignette', new THREE.Uniform(0.2)], ['uShafts', new THREE.Uniform(null)], ['uShaftPx', new THREE.Uniform(new THREE.Vector2())]]) });
  }
  shafts(t: THREE.WebGLRenderTarget) { this.uniforms.get('uShafts')!.value = t.texture; (this.uniforms.get('uShaftPx')!.value as THREE.Vector2).set(1 / t.width, 1 / t.height); }
  set exposure(v: number) { this.uniforms.get('uExposure')!.value = v; }
}

/**
 * High: ambient occlusion → light shafts → bloom + film curve → edge smoothing. Plain (medium, only when the player
 * turns light and air effects on): bloom + film curve → edge smoothing, some 14 texture reads a pixel where the
 * whole chain has 38. Medium as it comes and low have no such passes: they draw straight to the screen (index.ts).
 */
export class Post {
  readonly composer: EffectComposer;
  private film: FilmEffect; private bloom: BloomEffect; readonly ao: any = null; private air: ShaftPass | null = null; private smaa: SMAAEffect | null;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, high: boolean, lights: Lights) {
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0, stencilBuffer: false });
    this.composer.addPass(new RenderPass(scene, camera));
    this.film = new FilmEffect(high);
    if (high) {
      this.air = new ShaftPass(camera, lights, 2, 18, true);
      const s = renderer.getDrawingBufferSize(new THREE.Vector2());
      this.ao = new (N8AOPostPass as any)(scene, camera, s.x, s.y);
      const c = this.ao.configuration;
      c.transparencyAware = false; c.gammaCorrection = false; c.halfRes = true; c.depthAwareUpsampling = true;
      this.ao.setQualityMode('Medium');
      // Wide enough that the foot of a wall and the corner of a lane go dark, not only the crack between bricks.
      c.aoRadius = 2.3; c.distanceFalloff = 1; c.intensity = 3.1; c.color = new THREE.Color(0x1a0f08);
      this.composer.addPass(this.ao);
      this.composer.addPass(this.air);
    }
    this.bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.95, luminanceSmoothing: 0.35, intensity: 0.5, radius: 0.72, levels: high ? 7 : 4, kernelSize: KernelSize.MEDIUM, blendFunction: BlendFunction.ADD });
    const grade = new EffectPass(camera, this.bloom, this.film);
    this.composer.addPass(grade);
    this.smaa = high ? new SMAAEffect({ preset: SMAAPreset.MEDIUM }) : null;
    const aa = new EffectPass(camera, this.smaa ?? new FXAAEffect());
    aa.dithering = true;
    this.composer.addPass(aa);
  }
  setSize(w: number, h: number) { this.composer.setSize(w, h, false); }
  render(dt: number, exposure: number, bloom: number, dust: number) { if (this.air) { this.air.strength = dust; this.film.shafts(this.air.target); } this.film.exposure = exposure; this.bloom.intensity = bloom; this.composer.render(dt); }
  dispose() {
    // SMAA forgets its two look-up tables.
    const u = this.smaa?.weightsMaterial.uniforms; for (const k of ['areaTexture', 'searchTexture']) (u?.[k]?.value as THREE.Texture | undefined)?.dispose();
    this.composer.dispose();
  }
}
