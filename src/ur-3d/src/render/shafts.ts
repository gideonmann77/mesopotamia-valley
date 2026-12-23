import * as THREE from 'three';
import { Pass } from 'postprocessing';
import { atmUniform } from './chunks';
import type { Lights } from './lights';

/**
 * Dust in sunlight. Marches each view ray a short way through the shadow maps and adds up the
 * lit air, at a fraction of the resolution; the film pass blurs and adds the result.
 */
export class ShaftPass extends Pass {
  readonly target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  strength = 0;
  private u = {
    urAtm: atmUniform, uDepth: { value: null as THREE.Texture | null }, uInv: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uK: { value: 0 },
    uS0: { value: null as THREE.Texture | null }, uS1: { value: null as THREE.Texture | null }, uM0: { value: new THREE.Matrix4() }, uM1: { value: new THREE.Matrix4() },
  };
  constructor(private view: THREE.Camera, private lights: Lights, private divide: number, steps: number, two: boolean) {
    super('UrShafts');
    this.needsSwap = false; this.needsDepthTexture = true;
    this.fullscreenMaterial = new THREE.ShaderMaterial({
      name: 'ur:shafts', depthTest: false, depthWrite: false, toneMapped: false, uniforms: this.u, defines: { STEPS: steps, ...(two ? { TWO: '' } : {}) },
      vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 1.0, 1.0 ); }',
      fragmentShader: /* glsl */`
        varying vec2 vUv; uniform highp sampler2D uDepth; uniform mat4 uInv, uM0, uM1; uniform vec3 uEye; uniform float uK; uniform vec4 urAtm[8];
        uniform highp sampler2DShadow uS0;
        #ifdef TWO
        uniform highp sampler2DShadow uS1;
        #endif
        float lit( vec3 p ) {
          vec3 c = ( uM0 * vec4( p, 1.0 ) ).xyz;
          if ( all( lessThan( abs( c.xy - 0.5 ), vec2( 0.49 ) ) ) ) return textureLod( uS0, vec3( c.xy, c.z - 0.0004 ), 0.0 );
          #ifdef TWO
          c = ( uM1 * vec4( p, 1.0 ) ).xyz;
          if ( all( lessThan( abs( c.xy - 0.5 ), vec2( 0.49 ) ) ) ) return textureLod( uS1, vec3( c.xy, c.z - 0.0008 ), 0.0 );
          #endif
          return 1.0;
        }
        void main() {
          gl_FragColor = vec4( 0.0 );
          if ( uK <= 0.0 ) return;
          vec4 h = uInv * vec4( vUv * 2.0 - 1.0, texture2D( uDepth, vUv ).r * 2.0 - 1.0, 1.0 );
          vec3 ray = h.xyz / h.w - uEye; float len = length( ray ); ray /= len; len = min( len, 70.0 );
          float j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), sum = 0.0, prev = 0.0;
          for ( int i = 0; i < STEPS; i ++ ) {
            float f = ( float( i ) + 0.15 + 0.85 * j ) / float( STEPS ), t = f * f * len; // finer near the eye
            vec3 p = uEye + ray * t;
            sum += lit( p ) * ( t - prev ) * exp( - max( p.y - uEye.y, 0.0 ) * 0.05 ); prev = t;
          }
          float c = max( dot( ray, urAtm[3].xyz ), 0.0 ), g = 0.72;
          float phase = 0.10 + 0.9 * ( 1.0 - g * g ) / pow( 1.0 + g * g - 2.0 * g * c, 1.5 ) * 0.14;
          gl_FragColor = vec4( urAtm[6].rgb * phase * ( 1.0 - exp( - sum * uK ) ), 1.0 );
        }`,
    });
  }
  override setDepthTexture(t: THREE.Texture) { this.u.uDepth.value = t; }
  override setSize(w: number, h: number) { this.target.setSize(Math.max(1, Math.ceil(w / this.divide)), Math.max(1, Math.ceil(h / this.divide))); }
  override render(renderer: THREE.WebGLRenderer) {
    const [a, b] = this.lights.maps(), u = this.u;
    u.uK.value = a ? this.strength : 0;
    if (a) { u.uS0.value = a.shadow.map!.depthTexture; u.uM0.value = a.shadow.matrix; }
    if (b) { u.uS1.value = b.shadow.map!.depthTexture; u.uM1.value = b.shadow.matrix; }
    u.uInv.value.multiplyMatrices(this.view.matrixWorld, (this.view as THREE.PerspectiveCamera).projectionMatrixInverse); u.uEye.value.copy(this.view.position);
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
  }
  override dispose() { this.target.dispose(); super.dispose(); }
}
