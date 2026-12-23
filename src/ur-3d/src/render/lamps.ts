import * as THREE from 'three';
import type { Vec3 } from '../core/api';
import { atmUniform } from './chunks';

/**
 * Lamps, torches and ovens. Every one is a flame-and-halo quad (one draw call for all of them);
 * the few that matter most to the eye also get a real point light from a fixed pool, faded in
 * and out so that lights changing hands is not seen. The pool never changes size in play:
 * a change in the number of lights would recompile every shader.
 */
interface Lamp { i: number; x: number; y: number; z: number; r: number; g: number; b: number; k: number; radius: number; flicker: boolean; seed: number; score: number; slot: number }
interface Slot { light: THREE.PointLight; lamp: Lamp | null; next: Lamp | null; k: number }
const CAP = 1024;

export class Lamps {
  readonly group = new THREE.Group();
  private lamps: Lamp[] = []; private slots: Slot[] = [];
  private g = new THREE.InstancedBufferGeometry(); private aPos: THREE.InstancedBufferAttribute; private aCol: THREE.InstancedBufferAttribute;
  private u = { urAtm: atmUniform, uNight: { value: 0 }, uPx: { value: 1 / 500 } };
  private mesh: THREE.Mesh; private timer = 0; private col = new THREE.Color(); private near: Lamp[] = [];

  constructor() {
    this.group.name = 'lamps';
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.g.setAttribute('aPos', this.aPos); this.g.setAttribute('aCol', this.aCol); this.g.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({
      name: 'ur:lamps', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: /* glsl */`
        attribute vec4 aPos, aCol; uniform vec4 urAtm[8]; uniform float uNight, uPx;
        varying vec2 vQ; varying vec3 vC; varying vec3 vS;
        void main() {
          float t = urAtm[4].w, s = fract( aCol.a ), flick = floor( aCol.a );
          float f = 1.0 + flick * ( 0.10 * sin( t * 11.0 + s * 50.0 ) + 0.08 * sin( t * 17.3 + s * 90.0 ) );
          vec4 mv = viewMatrix * vec4( aPos.xyz, 1.0 ); float d = length( mv.xyz );
          mv.xyz *= 1.0 - min( 0.22 / d, 0.5 );                       // a hand's breadth toward the eye, clear of the wall behind
          float size = aPos.w * 0.62;
          float least = d * uPx * 3.2, grow = max( size, least );     // never less than a few pixels: far lamps prick the dark
          vS = vec3( grow / 0.10, s * 6.28 + t * 9.0, flick );
          mv.xy += position.xy * grow;
          float far = 1.0 / ( 1.0 + d * urAtm[0].w * 0.8 );
          vC = aCol.rgb * f * mix( 0.10, 1.0, uNight ) * far * ( size < least ? 0.55 + 0.45 * size / least : 1.0 );
          vQ = position.xy * 2.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying vec3 vS;
        void main() {
          float r = length( vQ ); if ( r > 1.0 ) discard;
          float halo = pow( 1.0 - r, 3.0 ) * 0.16;
          vec2 q = vQ * vS.x; q.y += 0.15;                            // units of ~5 cm: the flame itself
          q.x += ( sin( vS.y ) * 0.22 + sin( vS.y * 1.7 ) * 0.12 ) * max( q.y, 0.0 ) * vS.z;
          float w = 0.62 * ( 1.0 - 0.45 * q.y );
          float flame = exp( - ( q.x * q.x / ( w * w ) + ( q.y < 0.0 ? q.y * q.y * 3.0 : q.y * q.y * 0.55 ) ) * 2.0 );
          gl_FragColor = vec4( vC * halo + mix( vC, vec3( dot( vC, vec3( 0.5 ) ) ), 0.25 ) * flame * 5.0, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; this.mesh.name = 'lamp glow';
    this.group.add(this.mesh);
    this.setPool(6);
  }

  setPool(n: number) {
    while (this.slots.length > n) { const s = this.slots.pop()!; if (s.lamp) s.lamp.slot = -1; this.group.remove(s.light); s.light.dispose(); }
    while (this.slots.length < n) { const light = new THREE.PointLight(0xffffff, 0, 8, 1.7); this.group.add(light); this.slots.push({ light, lamp: null, next: null, k: 0 }); }
  }

  add(at: Vec3, o: { color?: number; intensity?: number; radius?: number; flicker?: boolean } = {}) {
    this.col.set(o.color ?? 0xffa550);
    const l: Lamp = { i: this.lamps.length, x: at.x, y: at.y, z: at.z, r: this.col.r, g: this.col.g, b: this.col.b, k: o.intensity ?? 1, radius: o.radius ?? 3, flicker: o.flicker ?? true, seed: Math.random() * 0.999, score: 0, slot: -1 };
    this.lamps.push(l); this.write(l);
    if (this.lamps.length > CAP) console.warn('render: more than ' + CAP + ' lamps');
    let gone = false;
    return {
      remove: () => {
        if (gone) return; gone = true;
        const last = this.lamps.pop()!;
        if (last !== l) { this.lamps[l.i] = last; last.i = l.i; this.write(last); }
        this.g.instanceCount = Math.min(CAP, this.lamps.length);
        l.k = 0; this.timer = 0;
      },
      setPosition: (p: Vec3) => { l.x = p.x; l.y = p.y; l.z = p.z; if (!gone) this.write(l); },
    };
  }
  get count() { return this.lamps.length; }

  private write(l: Lamp) {
    if (l.i >= CAP) return;
    this.aPos.setXYZW(l.i, l.x, l.y, l.z, l.radius);
    const k = Math.sqrt(l.k); this.aCol.setXYZW(l.i, l.r * k, l.g * k, l.b * k, l.seed + (l.flicker ? 1 : 0));
    this.aPos.needsUpdate = this.aCol.needsUpdate = true;
    this.g.instanceCount = Math.min(CAP, this.lamps.length);
  }

  update(dt: number, camera: THREE.Camera, fwd: THREE.Vector3, night: number, time: number, px: number, jump: boolean) {
    this.u.uNight.value = night; this.u.uPx.value = px;
    this.mesh.visible = this.lamps.length > 0;
    this.timer -= dt;
    if (this.timer <= 0 || jump) {
      this.timer = 0.2;
      // The best few by light reaching the scene in front of the eye.
      const near = this.near; near.length = 0; const c = camera.position, n = this.slots.length;
      for (const l of this.lamps) {
        const dx = l.x - c.x, dy = l.y - c.y, dz = l.z - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > 55 + l.radius) continue;
        const behind = dx * fwd.x + dy * fwd.y + dz * fwd.z < -l.radius ? 0.25 : 1;
        l.score = (behind * l.k * l.radius) / (d + 1.5) * (l.slot >= 0 ? 1.25 : 1);
        let i = near.length;
        if (i === n && near[n - 1]!.score >= l.score) continue;
        if (i < n) near.push(l); else i = n - 1;
        while (i > 0 && near[i - 1]!.score < l.score) { near[i] = near[i - 1]!; i--; }
        near[i] = l;
      }
      for (const s of this.slots) s.next = s.lamp && s.lamp.k > 0 && near.includes(s.lamp) ? s.lamp : null;
      for (const l of near) { if (this.slots.some((s) => s.next === l)) continue; const s = this.slots.find((x) => !x.next); if (s) s.next = l; }
    }
    for (const s of this.slots) {
      if (s.lamp !== s.next || !s.next) { s.k = jump ? 0 : Math.max(0, s.k - dt * 5); if (s.k === 0) { if (s.lamp) s.lamp.slot = -1; s.lamp = s.next; if (s.lamp) s.lamp.slot = 1; } }
      if (s.lamp && s.lamp === s.next) s.k = jump ? 1 : Math.min(1, s.k + dt * 4);
      const l = s.lamp; if (!l) { s.light.intensity = 0; continue; }
      const fl = l.flicker ? 1 + 0.09 * Math.sin(time * 11 + l.seed * 50) + 0.07 * Math.sin(time * 17.3 + l.seed * 90) + 0.05 * Math.sin(time * 5.1 + l.seed * 20) : 1;
      s.light.position.set(l.x, l.y + 0.05, l.z); s.light.color.setRGB(l.r, l.g * 0.92, l.b * 0.8);
      s.light.distance = l.radius * 2.6; s.light.intensity = (0.45 + 0.75 * night) * l.k * (l.radius / 3) * fl * s.k;
    }
  }
}
