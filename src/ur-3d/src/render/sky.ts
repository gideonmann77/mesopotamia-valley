import * as THREE from 'three';
import { atmUniform, SKY_GLSL } from './chunks';
import { equatorialToWorld, type V3 } from './ephemeris';
import { galacticCentre, galacticPole, starField } from './stars';
import { getNoise } from './materials';

/** The dome: air, sun, moon in its phase, thin cloud, Milky Way; and the stars. Follows the camera at the far plane. */
export class Sky {
  readonly group = new THREE.Group();
  readonly dome: THREE.Mesh;
  private stars: THREE.Points;
  private u = {
    urAtm: atmUniform, urNoise: { value: null as THREE.Texture | null },
    uSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() },
    uSunCol: { value: new THREE.Vector4() }, uMoonK: { value: 1 }, uStars: { value: 0 }, uCloud: { value: 0.5 },
    uGalPole: { value: new THREE.Vector3() }, uGalCentre: { value: new THREE.Vector3() }, uDisc: { value: 1 },
  };
  private su = { uX: { value: new THREE.Vector3() }, uY: { value: new THREE.Vector3() }, uZ: { value: new THREE.Vector3() }, uStars: this.u.uStars, uMoon: this.u.uMoon, uPx: { value: 1 }, urAtm: atmUniform };
  private pole = galacticPole(); private centre = galacticCentre();

  constructor() {
    this.u.urNoise.value = getNoise();
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
      name: 'ur:sky', side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: /* glsl */`varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }`,
      fragmentShader: SKY_GLSL + /* glsl */`
        varying vec3 vDir; uniform sampler2D urNoise;
        uniform vec3 uSun, uMoon, uGalPole, uGalCentre; uniform vec4 uSunCol; uniform float uMoonK, uStars, uCloud, uDisc;
        void main() {
          vec3 d = normalize( vDir );
          vec3 col = urSky( d );
          float up = smoothstep( - 0.01, 0.10, d.y );
          float az = dot( normalize( d.xz + 1e-5 ), urAtm[4].xy ) * 0.5 + 0.5;

          // Milky Way
          if ( uStars > 0.01 ) {
            float lat = dot( d, uGalPole ), lon = atan( dot( d, cross( uGalPole, uGalCentre ) ), dot( d, uGalCentre ) ) / 6.2831853;
            float n = textureLod( urNoise, vec2( lon * 3.0, lat * 0.9 ), 0.0 ).r, n2 = textureLod( urNoise, vec2( lon * 7.0, lat * 2.0 + 0.3 ), 0.0 ).g;
            float band = exp( - lat * lat / 0.022 ) * ( 0.35 + 0.65 * exp( - lon * lat * 0.0 - lon * lon * 14.0 ) );
            float rift = smoothstep( 0.42, 0.70, n2 ) * exp( - lat * lat / 0.004 );
            col += vec3( 0.085, 0.094, 0.120 ) * band * ( 0.10 + 0.9 * n * ( 0.55 + 0.9 * textureLod( urNoise, vec2( lon * 19.0, lat * 5.0 ), 0.0 ).b ) ) * ( 1.0 - 0.75 * rift ) * uStars * uStars * up;
          }

          // Moon: a sphere lit from where the sun really is, so phase and tilt come out by themselves.
          float md = dot( d, uMoon ); const float MR = 0.0125;
          float moonMask = 0.0;
          if ( md > 0.999 ) {
            vec3 e = d - uMoon * md; float r = length( e ) / MR;
            float edge = 1.0 - smoothstep( 0.95, 1.03, r );
            if ( edge > 0.0 ) {
              vec3 n = normalize( e / MR - uMoon * sqrt( max( 1.0 - r * r, 0.0 ) ) );
              float lit = smoothstep( - 0.02, 0.22, dot( n, uSun ) );
              vec3 right = normalize( cross( vec3( 0.0, 1.0, 0.0 ), uMoon ) ), top = cross( uMoon, right );
              vec2 q = vec2( dot( e, right ), dot( e, top ) ) / MR;
              float maria = smoothstep( 0.40, 0.62, texture2D( urNoise, q * 0.085 + 0.31 ).r );
              vec3 mc = mix( vec3( 1.0, 0.97, 0.88 ), vec3( 0.60, 0.60, 0.60 ), maria * 0.75 ) * ( 0.86 + 0.28 * texture2D( urNoise, q * 0.3 ).b );
              // Low moons redden like low suns.
              mc *= mix( vec3( 1.0, 0.62, 0.34 ), vec3( 1.0 ), smoothstep( 0.0, 0.28, uMoon.y ) );
              moonMask = edge * up;
              col += edge * up * ( mc * lit * uMoonK + vec3( 0.010, 0.013, 0.020 ) * uStars );
            }
          }

          // High thin cloud
          if ( d.y > 0.015 ) {
            vec2 q = d.xz / ( d.y + 0.16 );
            float t = urAtm[4].w * 0.0006;
            float a = texture2D( urNoise, vec2( q.x * 0.055 + q.y * 0.03 + t, q.y * 0.16 - q.x * 0.05 ) ).r;
            float b = texture2D( urNoise, vec2( q.x * 0.21 + a * 0.10 + t * 1.6, q.y * 0.52 + a * 0.2 ) ).g;
            float dens = smoothstep( 1.0 - uCloud, 1.45 - uCloud, a * 0.72 + b * 0.42 ) * smoothstep( 0.02, 0.24, d.y );
            float s = max( dot( d, uSun ), 0.0 ); s *= s; s *= s;
            vec3 lit = urAtm[1].rgb * 1.08 + urAtm[2].rgb * ( 0.28 * az + 0.7 * s * s ) + urAtm[6].rgb * 0.035;
            lit = mix( lit, col * 1.35, uStars * 0.7 );
            col = mix( col, lit, dens * 0.62 * ( 1.0 - moonMask * 0.6 ) );
          }

          // Sun
          float sd = dot( d, uSun );
          if ( uDisc > 0.0 && sd > 0.99 ) {
            float r = acos( min( sd, 1.0 ) ) / 0.0105;
            float disc = 1.0 - smoothstep( 0.9, 1.05, r );
            col += uSunCol.rgb * uSunCol.w * ( disc * ( 1.0 - 0.35 * r * r ) + 0.018 * exp( - r * 0.55 ) ) * smoothstep( - 0.012, 0.004, d.y );
          }
          // Under the horizon: the far ground, already air.
          col = mix( urSky( vec3( d.x, 0.015, d.z ) ) * vec3( 0.93, 0.90, 0.86 ), col, smoothstep( - 0.05, 0.0, d.y ) );
          gl_FragColor = vec4( col, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 900; this.dome.name = 'sky';

    const list = starField(), g = new THREE.BufferGeometry(), p = new Float32Array(list.length * 3), c = new Float32Array(list.length * 4);
    list.forEach((s, i) => {
      p.set([s.dir.x, s.dir.y, s.dir.z], i * 3);
      c.set([...s.tint, s.mag], i * 4);
    });
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('star', new THREE.BufferAttribute(c, 4));
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({
      name: 'ur:stars', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.su,
      vertexShader: /* glsl */`
        attribute vec4 star; uniform vec3 uX, uY, uZ, uMoon; uniform float uStars, uPx; uniform vec4 urAtm[8];
        varying vec3 vC;
        void main() {
          vec3 d = uX * position.x + uY * position.y + uZ * position.z;
          float flux = pow( 10.0, - 0.4 * ( star.a - 1.2 ) );
          float tw = sin( urAtm[4].w * ( 3.0 + fract( star.r * 7.0 + position.x * 91.0 ) * 5.0 ) + position.y * 400.0 );
          float k = 1.0 + tw * 0.35 * ( 1.0 - smoothstep( 0.05, 0.7, d.y ) );
          // Faint stars drown first: in twilight, in moonlight, in the haze low down.
          float veil = smoothstep( 0.0, 0.32, d.y ) * uStars;
          float limit = mix( 0.05, 1.0, uStars );
          float size = clamp( 1.5 + 1.5 * sqrt( flux ), 1.5, 4.6 );
          vC = star.rgb * min( 0.42 + flux * 0.9, 3.2 ) * min( 0.25 + flux * 9.0, 1.0 ) * k * veil * limit * step( dot( d, uMoon ), 0.99985 );
          vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * d, 1.0 );
          gl_Position = p.xyww; gl_PointSize = size * uPx;
          if ( d.y < 0.0 || uStars < 0.01 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
        }`,
      fragmentShader: /* glsl */`varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float a = exp( - dot( q, q ) * 2.6 ); gl_FragColor = vec4( vC * a, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    this.stars.frustumCulled = false; this.stars.renderOrder = -50; this.stars.name = 'stars';
    this.group.add(this.dome, this.stars);
  }

  set(o: { sun: V3; moon: V3; lst: number; stars: number; sunCol: THREE.Color; sunK: number; moonK: number; cloud: number; px: number }) {
    const u = this.u;
    u.uSun.value.copy(o.sun as THREE.Vector3); u.uMoon.value.copy(o.moon as THREE.Vector3);
    u.uSunCol.value.set(o.sunCol.r, o.sunCol.g, o.sunCol.b, o.sunK); u.uMoonK.value = o.moonK; u.uStars.value = o.stars; u.uCloud.value = o.cloud;
    u.uGalPole.value.copy(equatorialToWorld(this.pole, o.lst) as THREE.Vector3); u.uGalCentre.value.copy(equatorialToWorld(this.centre, o.lst) as THREE.Vector3);
    this.su.uX.value.copy(equatorialToWorld({ x: 1, y: 0, z: 0 }, o.lst) as THREE.Vector3);
    this.su.uY.value.copy(equatorialToWorld({ x: 0, y: 1, z: 0 }, o.lst) as THREE.Vector3);
    this.su.uZ.value.copy(equatorialToWorld({ x: 0, y: 0, z: 1 }, o.lst) as THREE.Vector3);
    this.su.uPx.value = o.px; this.stars.visible = o.stars > 0.01;
  }
  /** The dome without the sun's disc, for the reflection probe. */
  probe(on: boolean) { this.u.uDisc.value = on ? 0 : 1; this.stars.visible = !on && this.u.uStars.value > 0.01; }
}
