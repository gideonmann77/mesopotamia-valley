import * as THREE from 'three';
import type { LookApi, Vec3 } from '../core/api';
import { atm, atmUniform, SKY_GLSL } from './chunks';
import { getNoise } from './materials';

/**
 * All particles are camera-facing quads moved entirely in the vertex shader from their birth
 * state, so a burst costs one buffer write and nothing per frame. One draw call for bursts,
 * one for standing smoke, one for motes.
 */
type Kind = Parameters<LookApi['burst']>[0];
const KIND: Record<Kind, number> = { dust: 0, flour: 0, shards: 1, splash: 2, smoke: 3, feathers: 4, sparks: 5, leaves: 6 };
interface Recipe { n: number; color: number; speed: number; up: number; life: number; size: number; grav: number; drag: number; spread: number }
const RECIPE: Record<Kind, Recipe> = {
  dust:     { n: 14, color: 0xc9ae84, speed: 1.1, up: 0.7, life: 1.5, size: 0.42, grav: -0.15, drag: 2.6, spread: 0.18 },
  flour:    { n: 22, color: 0xf3ead6, speed: 1.5, up: 1.0, life: 2.6, size: 0.5, grav: 0.12, drag: 2.4, spread: 0.2 },
  shards:   { n: 16, color: 0xb97a4e, speed: 2.8, up: 2.4, life: 2.2, size: 0.055, grav: 9.8, drag: 0.4, spread: 0.12 },
  splash:   { n: 26, color: 0xb8cfcb, speed: 1.7, up: 3.4, life: 1.0, size: 0.06, grav: 9.8, drag: 0.5, spread: 0.2 },
  smoke:    { n: 10, color: 0x77706a, speed: 0.3, up: 1.0, life: 4.0, size: 0.6, grav: -0.25, drag: 0.8, spread: 0.2 },
  feathers: { n: 12, color: 0xe9e0cf, speed: 1.6, up: 1.7, life: 4.5, size: 0.075, grav: 0.8, drag: 2.2, spread: 0.2 },
  sparks:   { n: 18, color: 0xffa040, speed: 1.6, up: 2.4, life: 1.1, size: 0.02, grav: 2.0, drag: 1.2, spread: 0.08 },
  leaves:   { n: 10, color: 0x7e8a4a, speed: 1.3, up: 1.3, life: 4.0, size: 0.07, grav: 1.0, drag: 1.8, spread: 0.25 },
};
const CAP = 1600, PLUMES = 40, PER = 16, MOTES = 420, BOX = 14;

const VERT = /* glsl */`
attribute vec4 aPos;   // xyz, birth time (or phase when looping)
attribute vec4 aVel;   // xyz, life
attribute vec4 aCol;   // rgb, kind
attribute vec4 aMisc;  // size, gravity, drag, floor y
uniform vec4 urAtm[8]; uniform float uLoop;
varying vec2 vQ; varying vec4 vCol; varying vec3 vFx; varying vec3 vFogRel;
float h1( float n ) { return fract( sin( n ) * 43758.5453 ); }
void main() {
	float id = float( gl_InstanceID ), life = aVel.w, k = aCol.a;
	float t = uLoop > 0.5 ? mod( urAtm[4].w + aPos.w * life, life ) : urAtm[4].w - aPos.w;
	gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
	vQ = position.xy * 2.0; vCol = vec4( 0.0 ); vFx = vec3( 0.0 ); vFogRel = vec3( 0.0 );
	if ( life <= 0.0 || t < 0.0 || t > life ) return;
	float a = t / life, drag = max( aMisc.z, 0.01 ), e = ( 1.0 - exp( - drag * t ) ) / drag;
	// Velocity decays under drag; gravity reaches terminal speed g / drag.
	vec3 p = aPos.xyz + aVel.xyz * e;
	p.y -= aMisc.y / drag * ( t - e );
	bool puff = k < 0.5 || ( k > 2.5 && k < 3.5 );
	float cycle = uLoop > 0.5 ? floor( ( urAtm[4].w + aPos.w * life ) / life ) : 0.0;
	float r1 = h1( id * 1.37 + cycle * 3.1 + 0.5 ), r2 = h1( id * 2.91 + cycle * 1.7 );
	if ( puff || k > 3.5 && k < 4.5 || k > 5.5 ) p += vec3( sin( t * 1.7 + r1 * 40.0 ), 0.0, cos( t * 1.3 + r2 * 40.0 ) ) * 0.10 * min( t, 2.0 );
	if ( k > 2.5 && k < 3.5 ) p.xz += vec2( 0.22, 0.10 ) * ( 0.4 + urAtm[6].w * 2.0 ) * t * ( 0.6 + 0.5 * a ) + ( vec2( r1, r2 ) - 0.5 ) * t * 0.30;
	bool landed = p.y < aMisc.w; p.y = max( p.y, aMisc.w );
	float size = aMisc.x * ( 0.7 + 0.6 * r1 ), spin = ( r2 - 0.5 ) * ( landed ? 0.0 : 1.0 );
	float alpha = 1.0;
	if ( puff ) { size *= 0.45 + ( k > 2.5 ? 3.0 : 2.0 ) * sqrt( a ); alpha = smoothstep( 0.0, 0.10, a ) * ( 1.0 - a ) * ( 1.0 - a ); }
	else alpha = 1.0 - smoothstep( 0.75, 1.0, a );
	if ( k > 1.5 && k < 2.5 && landed ) alpha = 0.0;
	vec4 mv = viewMatrix * vec4( p, 1.0 );
	float ang = r1 * 6.283 + ( puff ? spin * 0.8 * t : spin * 14.0 * t );
	vec2 c = position.xy;
	if ( k > 0.5 && k < 1.5 || k > 3.5 && k < 4.5 || k > 5.5 ) c.x *= abs( cos( ang * 1.7 ) ) * 0.8 + 0.2;    // tumbling flat bits
	if ( k > 4.5 && k < 5.5 ) c.y *= 2.5;
	c = mat2( cos( ang ), sin( ang ), - sin( ang ), cos( ang ) ) * c;
	mv.xy += c * size;
	if ( puff ) alpha *= smoothstep( 0.35, 1.4, - mv.z );
	vFogRel = mv.xyz * mat3( viewMatrix );
	gl_Position = projectionMatrix * mv;
	// Light on the grain: fill, plus sun scattered forward through it.
	vec3 V = normalize( p - cameraPosition ); float f = max( dot( V, urAtm[3].xyz ), 0.0 );
	vec3 L = urAtm[7].rgb * 0.36 + urAtm[6].rgb * ( puff ? 0.15 + 0.35 * f * f * f * f : 0.22 );
	vCol = vec4( k > 4.5 && k < 5.5 ? aCol.rgb * mix( 14.0, 2.0, a ) : aCol.rgb * L, alpha );
	vFx = vec3( k, r1, r2 );
}`;
const FRAG = SKY_GLSL + /* glsl */`
varying vec2 vQ; varying vec4 vCol; varying vec3 vFx; varying vec3 vFogRel; uniform sampler2D urNoise;
HAZE
void main() {
	float k = vFx.x, r = length( vQ ), a = vCol.a, add = 0.0; vec3 c = vCol.rgb;
	if ( k < 0.5 || ( k > 2.5 && k < 3.5 ) ) {
		float n = texture2D( urNoise, vQ * 0.11 + vFx.yz ).r;
		a *= smoothstep( 1.0, 0.1, r + ( n - 0.5 ) * 0.9 ) * ( k < 0.5 ? 0.34 : 0.26 );
	} else if ( k < 1.5 ) { // a sherd: a clipped polygon with a lit face
		float e = max( abs( vQ.x + vQ.y * 0.4 * ( vFx.y - 0.5 ) ), abs( vQ.y ) + vQ.x * ( vFx.z - 0.5 ) * 0.8 );
		a *= step( e, 0.8 ); c *= 0.7 + 0.6 * vFx.y;
	} else if ( k < 2.5 ) { a *= smoothstep( 1.0, 0.3, r ) * 0.7; c *= 1.0 + 1.6 * smoothstep( 0.5, 0.0, length( vQ - vec2( - 0.3, 0.3 ) ) ); }
	else if ( k < 4.5 ) { float w = 0.34 * ( 1.0 - vQ.y * vQ.y ); a *= smoothstep( w + 0.06, w - 0.06, abs( vQ.x - vQ.y * vQ.y * 0.2 ) ); }
	else if ( k < 5.5 ) { a *= smoothstep( 1.0, 0.0, r ); add = 1.0; }
	else { float w = 0.42 * ( 1.0 - vQ.y * vQ.y ); a *= step( abs( vQ.x ), w ); }
	if ( a < 0.004 ) discard;
	c = add > 0.5 ? c : urHaze( c, vFogRel );
	gl_FragColor = vec4( c, a );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	gl_FragColor.rgb *= gl_FragColor.a;
	gl_FragColor.a *= 1.0 - add;
}`;

function quads(cap: number) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const at = ['aPos', 'aVel', 'aCol', 'aMisc'].map((n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; });
  g.instanceCount = cap;
  return { g, at: at as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute] };
}

export interface SmokeOpts { color?: number; size?: number; rise?: number; density?: number }
interface Plume { at: Vec3; o: SmokeOpts; d: number }

export class Particles {
  readonly group = new THREE.Group();
  private b = quads(CAP); private s = quads(PLUMES * PER);
  private head = 0; private aliveUntil = 0;
  private burstMesh: THREE.Mesh; private smokeMesh: THREE.Mesh; private motes: THREE.Points;
  private plumes: Plume[] = []; private plumesDirty = true; private plumeTimer = 0; private lastCam = new THREE.Vector3(1e9, 0, 0);
  private mu = { urAtm: atmUniform, uCam: { value: new THREE.Vector3() }, uShadow: { value: null as THREE.Texture | null }, uSM: { value: new THREE.Matrix4() }, uK: { value: 0 }, uPx: { value: 1 } };
  private motesMat: THREE.ShaderMaterial;
  private col = new THREE.Color();

  constructor(hazeGlsl: string, private floorAt: (x: number, y: number, z: number) => number) {
    const mat = (loop: number) => new THREE.ShaderMaterial({
      name: 'ur:particles', transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
      uniforms: { urAtm: atmUniform, urNoise: { value: getNoise() }, uLoop: { value: loop } }, vertexShader: VERT, fragmentShader: FRAG.replace('HAZE', hazeGlsl),
    });
    this.burstMesh = new THREE.Mesh(this.b.g, mat(0)); this.smokeMesh = new THREE.Mesh(this.s.g, mat(1));
    for (const m of [this.burstMesh, this.smokeMesh]) { m.frustumCulled = false; m.renderOrder = 20; }
    this.burstMesh.name = 'bursts'; this.smokeMesh.name = 'smoke'; this.s.g.instanceCount = 0;

    const g = new THREE.BufferGeometry(), p = new Float32Array(MOTES * 3);
    for (let i = 0; i < p.length; i++) p[i] = Math.random() * BOX;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.motesMat = new THREE.ShaderMaterial({
      name: 'ur:motes', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.mu, defines: {},
      vertexShader: /* glsl */`
        uniform vec4 urAtm[8]; uniform vec3 uCam; uniform float uK, uPx; uniform mat4 uSM;
        #ifdef SHADOWED
          uniform highp sampler2DShadow uShadow;
        #endif
        varying vec3 vC;
        void main() {
          float t = urAtm[4].w, id = position.x * 7.13 + position.z;
          vec3 drift = vec3( 0.10 * t + 0.5 * sin( t * 0.23 + id ), - 0.012 * t + 0.25 * sin( t * 0.31 + id * 2.0 ), 0.04 * t + 0.5 * cos( t * 0.19 + id * 1.3 ) );
          vec3 rel = mod( position + drift - uCam, ${BOX.toFixed(1)} ) - ${(BOX / 2).toFixed(1)};
          vec3 w = uCam + rel; float d = length( rel );
          float lit = 1.0;
          #ifdef SHADOWED
            vec3 sc = ( uSM * vec4( w, 1.0 ) ).xyz;
            if ( all( lessThan( abs( sc.xy - 0.5 ), vec2( 0.48 ) ) ) ) lit = textureLod( uShadow, vec3( sc.xy, sc.z - 0.0005 ), 0.0 );
          #endif
          float f = max( dot( rel / max( d, 0.01 ), urAtm[3].xyz ), 0.0 ); f *= f;
          float edge = ( 1.0 - smoothstep( 4.5, 7.0, d ) ) * smoothstep( 0.4, 1.4, d );
          vC = urAtm[6].rgb * ( 0.05 + 0.55 * f * f ) * lit * edge * uK * ( 0.5 + 0.5 * sin( t * ( 0.7 + fract( id ) ) + id * 9.0 ) );
          vec4 mv = viewMatrix * vec4( w, 1.0 );
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp( uPx * ( 5.5 + 5.0 * fract( id * 3.7 ) ) / max( - mv.z, 0.3 ), 1.0, 7.0 );
        }`,
      fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; gl_FragColor = vec4( vC * exp( - dot( q, q ) * 3.0 ), 1.0 );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    this.motes = new THREE.Points(g, this.motesMat); this.motes.frustumCulled = false; this.motes.renderOrder = 21; this.motes.name = 'motes';
    this.group.add(this.burstMesh, this.smokeMesh, this.motes); this.group.name = 'particles';
  }

  burst(kind: Kind, at: Vec3, o: { count?: number; color?: number; velocity?: Vec3; spread?: number } = {}) {
    const r = RECIPE[kind] ?? RECIPE.dust, n = Math.min(o.count ?? r.n, 200), now = atm[19]!, [P, V, C, M] = this.b.at;
    const spread = o.spread ?? r.spread, vx = o.velocity?.x ?? 0, vy = o.velocity?.y ?? 0, vz = o.velocity?.z ?? 0;
    const floor = this.floorAt(at.x, at.y, at.z) + 0.015;
    this.col.set(o.color ?? r.color);
    const start = this.head;
    for (let i = 0; i < n; i++) {
      const j = this.head; this.head = (this.head + 1) % CAP;
      const a = Math.random() * Math.PI * 2, q = Math.sqrt(Math.random()), s = r.speed * (0.4 + 0.8 * Math.random()), life = r.life * (0.6 + 0.7 * Math.random()), v = 0.82 + 0.36 * Math.random();
      P.setXYZW(j, at.x + Math.cos(a) * q * spread, at.y + (Math.random() - 0.3) * spread, at.z + Math.sin(a) * q * spread, now + Math.random() * 0.04);
      V.setXYZW(j, Math.cos(a) * q * s + vx * (0.5 + 0.6 * Math.random()), r.up * (0.3 + Math.random()) + vy, Math.sin(a) * q * s + vz * (0.5 + 0.6 * Math.random()), life);
      C.setXYZW(j, this.col.r * v, this.col.g * v, this.col.b * v, KIND[kind] ?? 0);
      M.setXYZW(j, r.size, r.grav, r.drag, floor);
      this.aliveUntil = Math.max(this.aliveUntil, now + life + 0.1);
    }
    for (const t of this.b.at) {
      if (start + n <= CAP) t.addUpdateRange(start * 4, n * 4); else { t.addUpdateRange(start * 4, (CAP - start) * 4); t.addUpdateRange(0, (start + n - CAP) * 4); }
      t.needsUpdate = true;
    }
  }

  addSmoke(at: Vec3, o: SmokeOpts = {}) {
    const p: Plume = { at: { x: at.x, y: at.y, z: at.z }, o, d: 0 };
    this.plumes.push(p); this.plumesDirty = true;
    return {
      remove: () => { const i = this.plumes.indexOf(p); if (i >= 0) this.plumes.splice(i, 1); this.plumesDirty = true; },
      setPosition: (v: Vec3) => { p.at.x = v.x; p.at.y = v.y; p.at.z = v.z; this.plumesDirty = true; },
    };
  }

  private assignPlumes(cam: THREE.Vector3) {
    if (this.plumes.length > PLUMES) { for (const p of this.plumes) p.d = (p.at.x - cam.x) ** 2 + (p.at.z - cam.z) ** 2; this.plumes.sort((a, b) => a.d - b.d); }
    const n = Math.min(PLUMES, this.plumes.length), [P, V, C, M] = this.s.at;
    for (let i = 0; i < n; i++) {
      const { at, o } = this.plumes[i]!, size = o.size ?? 0.7, rise = o.rise ?? 1;
      this.col.set(o.color ?? 0x8a837b);
      for (let k = 0; k < PER; k++) {
        const j = i * PER + k, h = (k * 0.618 + i * 0.37) % 1;
        P.setXYZW(j, at.x + (h - 0.5) * size * 0.3, at.y, at.z + (((h * 7) % 1) - 0.5) * size * 0.3, k / PER + h * 0.03);
        V.setXYZW(j, 0, rise * (0.9 + 0.5 * h), 0, 7 + 3 * ((h * 3) % 1));
        C.setXYZW(j, this.col.r, this.col.g, this.col.b, 3); M.setXYZW(j, size * (o.density ?? 1) ** 0.25, -0.05, 0.12, -1e6);
      }
    }
    for (const t of this.s.at) t.needsUpdate = true;
    this.s.g.instanceCount = n * PER;
  }

  update(dt: number, camera: THREE.Camera, light: THREE.DirectionalLight, shadow: THREE.Texture | null, daylight: number, px: number) {
    this.burstMesh.visible = atm[19]! < this.aliveUntil;
    if (atm[19]! > this.aliveUntil) for (const t of this.b.at) t.clearUpdateRanges();
    this.plumeTimer -= dt;
    if (this.plumesDirty || (this.plumes.length > PLUMES && this.plumeTimer < 0 && this.lastCam.distanceToSquared(camera.position) > 25)) {
      this.assignPlumes(camera.position); this.plumesDirty = false; this.plumeTimer = 1; this.lastCam.copy(camera.position);
    }
    this.smokeMesh.visible = this.s.g.instanceCount > 0;
    this.motes.visible = daylight > 0.02;
    this.mu.uCam.value.copy(camera.position); this.mu.uK.value = daylight; this.mu.uPx.value = px;
    const want = shadow !== null;
    if (want !== ('SHADOWED' in this.motesMat.defines)) { if (want) this.motesMat.defines.SHADOWED = ''; else delete this.motesMat.defines.SHADOWED; this.motesMat.needsUpdate = true; }
    this.mu.uShadow.value = shadow; this.mu.uSM.value = light.shadow.matrix;
  }
}
