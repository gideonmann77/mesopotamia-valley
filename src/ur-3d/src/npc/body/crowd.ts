import * as THREE from 'three';
import type { Game, Looks, Vec3 } from '../../core/api';
import { ANIMS, GAITS, isOnce, type AnimDef } from './anims';
import type { AnimName, Bodies, BodyHandle } from './api';
import type { PeopleData, Sex } from './data';
import { dressedBody, hair, headgear, load, type Load, type Lod, type Tailor } from './garments';
import { assignLevels, RULES, type Level } from './lod';
import { PERSON_TEXELS, peopleDepthMaterial, peopleMaterial, POSE_WIDTH, type PeopleUniforms } from './material';
import { vertCount, type Buf } from './mesh';
import { J, Poser, ROW, type CarryMode, type PoseIn, type Variant } from './pose';
import { buildSpec, carryMode, type BuildSpec } from './spec';

const NEAR_ROWS = 40, ROWS = 1024, PEOPLE = 768, PART_W = 64, MAX_PARTS = 2048;
/** Poses a second in the shared store used by everybody further off. */
const BAKE_RATE = 15;

export async function loadAtlas(base: string): Promise<{ color: THREE.Texture; normal: THREE.Texture }> {
  const l = new THREE.TextureLoader();
  const [color, normal] = await Promise.all([l.loadAsync(base + 'people-color.webp'), l.loadAsync(base + 'people-normal.webp')]);
  for (const t of [color, normal]) { t.flipY = false; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
  color.colorSpace = THREE.SRGBColorSpace;
  // the sculptor's tool wrote green downward
  return { color, normal };
}

const GIRTH: Record<number, number> = { [J.pelvis]: 0.9, [J.spine1]: 1, [J.spine2]: 0.9, [J.spine3]: 0.55, [J.neck]: 0.3, [J.head]: 0.1, [J.thighL]: 0.6, [J.thighR]: 0.6, [J.calfL]: 0.25, [J.calfR]: 0.25, [J.clavL]: 0.4, [J.clavR]: 0.4, [J.upL]: 0.4, [J.upR]: 0.4, [J.loL]: 0.2, [J.loR]: 0.2 };
for (let k = 0; k < 8; k++) { GIRTH[J.knee + k] = 0.6; GIRTH[J.hem + k] = 0.35; }

const SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.55);

/** A mesh in the batch's vertex format: 40 bytes a vertex. */
export function toGeometry(b: Buf, headY: number, headZ: number): THREE.BufferGeometry {
  const n = vertCount(b), g = new THREE.BufferGeometry(), c = new Uint8Array(n * 4), a = new Uint8Array(n * 4), nn = new Int8Array(n * 4);
  for (let v = 0; v < n; v++) {
    const x = b.p[v * 3], y = b.p[v * 3 + 1] - headY, z = b.p[v * 3 + 2] - headZ;
    let s = 0; for (let k = 0; k < 4; k++) s += b.w[v * 4 + k] * (GIRTH[b.j[v * 4 + k]] ?? 0);
    const front = b.p[v * 3 + 2] > 0 ? Math.exp(-(((b.p[v * 3 + 1] - 1.08) / 0.16) ** 2)) * Math.min(1, b.p[v * 3 + 2] * 10) : 0;
    s *= 0.62 + 0.38 * front;
    for (let k = 0; k < 3; k++) { c[v * 4 + k] = Math.round(Math.min(1, b.c[v * 3 + k]) * 255); nn[v * 4 + k] = Math.round(b.n[v * 3 + k] * 127); }
    c[v * 4 + 3] = Math.round(Math.min(1, s) * 255);
    a[v * 4] = b.s[v];
    if (b.s[v] === 0) { // the nose and the jaw, so that not everyone is brothers
      a[v * 4 + 1] = Math.round(255 * Math.exp(-((x / 0.014) ** 2) - ((y - 0.06) / 0.022) ** 2) * (z > 0.09 ? 1 : 0));
      a[v * 4 + 2] = Math.round(255 * Math.exp(-(((y - 0.005) / 0.032) ** 2)) * (z > 0.0 && Math.abs(x) < 0.12 ? 1 : 0));
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  g.setAttribute('aColor', new THREE.BufferAttribute(c, 4, true));
  g.setAttribute('aAux', new THREE.BufferAttribute(a, 4, false));
  g.setAttribute('aJoint', new THREE.BufferAttribute(Uint8Array.from(b.j), 4, false));
  g.setAttribute('aWeight', new THREE.BufferAttribute(Uint8Array.from(b.w, (w) => Math.round(w * 255)), 4, true));
  g.setIndex(new THREE.BufferAttribute(Uint32Array.from(b.i), 1));
  g.boundingSphere = SPHERE;
  return g;
}

/** A BatchedMesh that grows, with geometries kept by name. */
class Batch {
  readonly mesh: THREE.BatchedMesh;
  private ids = new Map<string, number>();
  private maxV: number; private maxI: number;
  constructor(mat: THREE.Material, verts: number, index: number) {
    this.maxV = verts; this.maxI = index;
    this.mesh = new THREE.BatchedMesh(MAX_PARTS, verts, index, mat);
    this.mesh.sortObjects = false; this.mesh.frustumCulled = false; this.mesh.perObjectFrustumCulled = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.raycast = () => {};
  }
  has(key: string) { return this.ids.has(key); }
  geometry(key: string, make: () => THREE.BufferGeometry): number {
    let id = this.ids.get(key);
    if (id !== undefined) return id;
    const g = make(), nv = g.getAttribute('position').count, ni = g.index!.count;
    if (nv === 0 || ni === 0) id = -1;
    else {
      const m = this.mesh;
      if (m.unusedVertexCount < nv || m.unusedIndexCount < ni) {
        this.maxV = Math.ceil(this.maxV * 1.5 + nv); this.maxI = Math.ceil(this.maxI * 1.5 + ni);
        m.setGeometrySize(this.maxV, this.maxI);
      }
      id = m.addGeometry(g);
    }
    g.dispose();
    this.ids.set(key, id);
    return id;
  }
}

interface Baked { row: number; head: Vec3 }

class Person implements BodyHandle {
  x = 0; y = 0; z = 0; yaw = 0;
  lx = NaN; lz = NaN; vx = 0; vz = 0; still = 0;
  visible = true; dist = 1e9; level: Level = -1; next: Level = -1;
  dirty = true; row = -1;
  insts: number[] = []; batch: Batch | null = null;
  anim: AnimName = 'idle'; def: AnimDef = ANIMS.idle; t = 0; speed = 1;
  back: AnimName = 'idle'; backSpeed = 1; once = false; done = false;
  prev: AnimDef | null = null; prevAlt = false; prevT = 0; fade = 0; fadeLen = 0.2;
  carries: BuildSpec['carries']; mode: CarryMode; carryW = 1;
  lookYaw = 0; lookPitch = 0; lookAt: Vec3 | null = null;
  swayX = 0; swayZ = 0;
  readonly headLocal: Vec3 = { x: 0, y: 1.8, z: 0 };
  constructor(readonly crowd: Crowd, readonly id: number, readonly spec: BuildSpec, readonly seed: number, readonly variant: Variant, readonly tailor: Tailor) {
    this.carries = spec.carries; this.mode = carryMode(spec.carries, spec);
    this.t = ((seed * 0.6180339887) % 1) * 3; // nobody in step
  }
  setTransform(x: number, y: number, z: number, yaw: number) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; }
  setVisible(v: boolean) { this.visible = v; }
  setLook(p: Vec3 | null) { this.lookAt = p; }
  setCarry(what: Looks['carries']) {
    const w = what ?? 'none';
    if (w === this.carries) return;
    this.carries = w; this.mode = carryMode(w, this.spec); this.carryW = 0; this.dirty = true;
  }
  altOf(n: AnimName) { return n === 'idle' ? this.spec.altIdle && this.mode === 'none' : n === 'walk' ? this.spec.altWalk : n === 'work' ? this.spec.altWork : (this.seed & 1) === 1; }
  setAnim(name: AnimName, opts?: { speed?: number; fade?: number; once?: boolean }) {
    const d = ANIMS[name], speed = opts?.speed ?? 1, once = isOnce(d) || (!!opts?.once && !d.hold);
    if (this.once && !this.done && !once && !URGENT.has(name)) { this.back = name; this.backSpeed = speed; return; } // let the blow land first
    if (name === this.anim && !once) { this.speed = speed; this.once = false; return; }
    if (once && !this.once && d.loop !== false || once && !this.once) { this.back = this.def.hold ? 'idle' : this.anim; this.backSpeed = this.speed; }
    this.start(name, speed, once, opts?.fade ?? d.fade ?? 0.25);
  }
  start(name: AnimName, speed: number, once: boolean, fade: number) {
    const was = this.anim, wasDef = this.def, wasT = this.t, wasAlt = this.altOf(was), P = this.crowd.poser;
    this.prev = wasDef; this.prevAlt = wasAlt; this.prevT = wasT; this.fade = this.fadeLen = Math.max(0.001, fade);
    this.anim = name; this.def = ANIMS[name]; this.speed = speed; this.once = once; this.done = false;
    // walking into running keeps the same foot forward
    if (GAITS.has(name) && GAITS.has(was)) this.t = (wasT / P.length(wasDef, wasAlt)) % 1 * P.length(this.def, this.altOf(name));
    else this.t = this.def.loop && !once ? ((this.seed * 0.7548776662) % 1) * P.length(this.def, this.altOf(name)) : 0;
    if (STOOL.has(name) !== STOOL.has(was) || (name === 'pole') !== (was === 'pole')) this.dirty = true;
  }
  head(out: Vec3): Vec3 {
    const h = this.headLocal, s = this.spec.scale, a = this.yaw + Math.PI, c = Math.cos(a), n = Math.sin(a);
    out.x = this.x + (h.x * c + h.z * n) * s; out.y = this.y + h.y * s; out.z = this.z + (h.z * c - h.x * n) * s;
    return out;
  }
  dispose() { this.crowd.remove(this); }
}
/** These break off anything. */
const URGENT = new Set<AnimName>(['down', 'sleep', 'swim', 'climb', 'ride', 'pole']);
const STOOL = new Set<AnimName>(['sit']);

export class Crowd implements Bodies {
  readonly poser: Poser;
  drawn = 0;
  /** Counts for tools: people at each level, poses worked out this frame, geometries built. */
  readonly stats = { levels: [0, 0, 0, 0] as [number, number, number, number], posed: 0, baked: 0, ms: 0 };
  private near: Batch; private far: Batch;
  private people: (Person | null)[] = []; private list: Person[] = []; private freeIds: number[] = []; private freeRows: number[] = [];
  private pose = new Float32Array(ROWS * ROW); private poseTex: THREE.DataTexture;
  private parts = new Float32Array(MAX_PARTS * 4); private partTex: THREE.DataTexture;
  private looks = new Float32Array(PEOPLE * PERSON_TEXELS * 4); private lookTex: THREE.DataTexture;
  private baked = new Map<string, Baked>(); private bakeRow = NEAR_ROWS;
  private uniforms: PeopleUniforms;
  private blobs: THREE.InstancedMesh; private gait = new Map<string, number>();
  private order: Person[] = []; private dists = new Float32Array(PEOPLE); private was = new Int8Array(PEOPLE); private levels = new Int8Array(PEOPLE); private index = new Uint16Array(PEOPLE);
  private frustum = new THREE.Frustum(); private m = new THREE.Matrix4(); private s = new THREE.Sphere();
  private pin: PoseIn = { a: ANIMS.idle, ta: 0, b: null, tb: 0, wb: 0, altA: false, altB: false, carry: 'none', carryW: 1, lookYaw: 0, lookPitch: 0, swayX: 0, swayZ: 0 };
  private time = 0; private variants = new Map<string, Variant>();

  constructor(private game: Game, private data: PeopleData, atlas: { color: THREE.Texture; normal: THREE.Texture }) {
    this.poser = new Poser(data);
    const tex = (d: Float32Array<ArrayBuffer>, w: number, h: number) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
    this.poseTex = tex(this.pose, POSE_WIDTH, ROWS);
    this.partTex = tex(this.parts, PART_W, MAX_PARTS / PART_W);
    this.lookTex = tex(this.looks, PERSON_TEXELS, PEOPLE);
    this.uniforms = { uPose: { value: this.poseTex }, uPart: { value: this.partTex }, uPeople: { value: this.lookTex }, uTime: { value: 0 }, uFlat: { value: new THREE.Vector2(...data.flatUv) } };
    // Parts of the far batch are numbered after those of the near one, in the same table.
    const farU: PeopleUniforms = { ...this.uniforms, uPart: { value: this.farPart() } };
    this.near = new Batch(peopleMaterial(atlas.color, atlas.normal, this.uniforms), 200_000, 700_000);
    this.far = new Batch(peopleMaterial(atlas.color, null, farU), 60_000, 180_000);
    this.near.mesh.name = 'people-near'; this.far.mesh.name = 'people-far';
    this.near.mesh.customDepthMaterial = peopleDepthMaterial(this.uniforms);
    game.scene.add(this.near.mesh, this.far.mesh);
    this.blobs = this.makeBlobs(); game.scene.add(this.blobs);
    for (let i = NEAR_ROWS - 1; i >= 0; i--) this.freeRows.push(i);
  }
  private farParts!: Float32Array<ArrayBuffer>; private farPartTex!: THREE.DataTexture;
  private farPart() { this.farParts = new Float32Array(MAX_PARTS * 4); this.farPartTex = new THREE.DataTexture(this.farParts, PART_W, MAX_PARTS / PART_W, THREE.RGBAFormat, THREE.FloatType); this.farPartTex.needsUpdate = true; return this.farPartTex; }

  private makeBlobs() {
    const c = new Uint8Array(32 * 32 * 4);
    for (let i = 0; i < 1024; i++) { const x = ((i % 32) - 15.5) / 15.5, y = ((i >> 5) - 15.5) / 15.5, d = Math.max(0, 1 - Math.hypot(x, y)); c[i * 4 + 3] = 255 * d * d * (3 - 2 * d) * 0.62; }
    const t = new THREE.DataTexture(c, 32, 32); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 256);
    m.count = 0; m.frustumCulled = false; m.renderOrder = 1; m.name = 'people-blobs'; m.raycast = () => {};
    return m;
  }

  create(looks: Looks, seed: number): BodyHandle {
    const spec = buildSpec(looks, seed), child = spec.age === 'child';
    const sex: Sex = child ? 'c' : spec.sex;
    if (child) spec.scale = spec.height / 1.68;
    const long = spec.dress !== 'kilt' && spec.dress !== 'loincloth' && spec.dress !== 'soldier' && spec.dress !== 'tunic';
    const stoop = Math.round(spec.stoop * 12) / 12, key = `${sex}${stoop}${long ? 'L' : ''}`;
    let base = this.variants.get(key);
    if (!base) this.variants.set(key, (base = { key, rig: this.data.rigs[sex], head: child ? [1.18, 1.16, 1.16] : [1.03, 1.03, 1.03], stoop, long, narrow: sex === 'm' ? 0.075 : 0.1 }));
    const id = this.freeIds.pop() ?? this.people.length;
    if (id >= PEOPLE) throw new Error('too many people');
    const p = new Person(this, id, spec, seed >>> 0, { ...base, head: spec.head }, { data: this.data, sex });
    this.people[id] = p; this.list.push(p);
    this.writeLook(p);
    return p;
  }

  private writeLook(p: Person) {
    const s = p.spec, o = p.id * PERSON_TEXELS * 4, c = new THREE.Color(), L = this.looks;
    const put = (k: number, hex: number, a: number) => { c.setHex(hex); L[o + k * 4] = c.r; L[o + k * 4 + 1] = c.g; L[o + k * 4 + 2] = c.b; L[o + k * 4 + 3] = a; };
    put(0, s.skin, s.girth); put(1, s.cloth, s.muscle); put(2, s.cloth2, s.pattern); put(3, s.trim, s.nose); put(4, s.hair, s.jaw);
    this.lookTex.addUpdateRange(o, PERSON_TEXELS * 4); this.lookTex.needsUpdate = true;
  }

  remove(p: Person) {
    if (this.people[p.id] !== p) return;
    this.undraw(p);
    this.people[p.id] = null; this.freeIds.push(p.id);
    this.list.splice(this.list.indexOf(p), 1);
  }

  private undraw(p: Person) {
    if (p.batch) for (const i of p.insts) p.batch.mesh.deleteInstance(i);
    p.insts.length = 0; p.batch = null;
    if (p.row >= 0 && p.row < NEAR_ROWS) this.freeRows.push(p.row);
    p.row = -1; p.level = -1;
  }

  /** What a person is drawn from at a level: names shared by all who wear the same, and how to make each. */
  private pieces(p: Person, l: Lod): [string, () => Buf][] {
    const s = p.spec, t = p.tailor, o: [string, () => Buf][] = [], small = l < 2, f = (x: boolean) => (x ? 1 : 0), jewels = small ? s.jewels : 'none', sandals = small && s.sandals;
    o.push([`body|${t.sex}|${s.dress}|${f(s.shawl)}${f(s.cloak)}${f(s.shield)}${f(sandals)}|${jewels}|${l}`, () => dressedBody(t, l, { dress: s.dress, shawl: s.shawl, cloak: s.cloak, shield: s.shield, sandals, jewels })]);
    const under = s.headgear === 'cap' || s.headgear === 'helmet' || s.headgear === 'turban' ? 'cap' : 'none';
    if (s.hairStyle !== 'shaven' || s.beard !== 'none') o.push([`hair|${t.sex}|${s.hairStyle}|${s.beard}|${under}|${l}`, () => hair(t, l, s.hairStyle, s.beard, under)]);
    if (s.headgear !== 'none') o.push([`hat|${t.sex}|${s.headgear}|${l}`, () => headgear(t, l, s.headgear)]);
    const what: Load = p.anim === 'pole' ? 'pole' : STOOL.has(p.anim) ? 'stool' : p.carries;
    if (what !== 'none') o.push([`load|${what}|${p.seed % 3}|${l}`, () => load(l, what, p.seed)]);
    return o;
  }

  /** Puts a person's parts into the right batch at a level. */
  private outfit(p: Person, l: Lod): void {
    const near = l < 2, b = near ? this.near : this.far, t = p.tailor, R = t.data.rigs[t.sex].rest, hy = R[J.head * 3 + 1], hz = R[J.head * 3 + 2];
    const keepRow = p.row >= 0 && p.row < NEAR_ROWS && near ? p.row : -1;
    if (keepRow >= 0) p.row = -1;
    this.undraw(p);
    p.row = keepRow >= 0 ? keepRow : near ? this.freeRows.pop() ?? -1 : -1;
    if (near && p.row < 0) return this.outfit(p, 2);
    for (const [key, make] of this.pieces(p, l)) {
      if (!b.has(key)) this.cut++;
      const g = b.geometry(key, () => toGeometry(make(), hy, hz));
      if (g >= 0) p.insts.push(b.mesh.addInstance(g));
    }
    p.batch = b; p.level = l; p.dirty = false;
    this.writeParts(p);
  }
  /** New clothes cut this frame; tools, which draw single frames, have them all at once. */
  private cut = 0; private readonly patient = !new URLSearchParams(globalThis.location?.search ?? '').has('tool');
  private change(p: Person) {
    const l = p.next as Lod, b = l < 2 ? this.near : this.far;
    // Cutting cloth takes some milliseconds: a few pieces a frame, the rest wait their turn as they are.
    if (this.patient && this.cut >= 2 && p.dist > 6 && !p.dirty && this.pieces(p, l).some(([k]) => !b.has(k))) return;
    this.outfit(p, l);
  }
  private writeParts(p: Person) {
    const near = p.batch === this.near, a = near ? this.parts : this.farParts, t = near ? this.partTex : this.farPartTex;
    for (const i of p.insts) { a[i * 4] = p.row; a[i * 4 + 1] = p.id; }
    t.needsUpdate = true; // 32 KB in one go: cheaper than hundreds of one-texel uploads
  }

  /** Ground speed that fits a clip on a rig: how fast the planted foot goes back. */
  private gaitOf(p: Person): number {
    const alt = p.altOf(p.anim), key = `${p.variant.key}|${p.anim}|${alt}`;
    let g = this.gait.get(key);
    if (g === undefined) {
      const c = this.poser.clipOf(p.def, alt), out = new Float32Array(ROW), N = 48, dt = c.dur / N, R = p.variant.rig.rest;
      const pin: PoseIn = { ...this.pin, a: p.def, altA: alt, b: null, carry: 'none' };
      let lz = 0, rz = 0, sum = 0, n = 0;
      for (let k = 0; k <= N; k++) {
        pin.ta = k * dt; this.poser.eval(out, 0, p.variant, pin);
        const at = (j: number) => { const o = j * 12, x = R[j * 3], y = R[j * 3 + 1], z = R[j * 3 + 2]; return [out[o + 4] * x + out[o + 5] * y + out[o + 6] * z + out[o + 7], out[o + 8] * x + out[o + 9] * y + out[o + 10] * z + out[o + 11]]; };
        const [ly, l] = at(J.ballL), [ry, r] = at(J.ballR);
        if (k) { const v = ly < ry ? lz - l : rz - r; if (v > 0) { sum += v; n++; } }
        lz = l; rz = r;
      }
      g = Math.max(0.5, sum / Math.max(1, n) / dt);
      this.gait.set(key, g);
    }
    return g * p.spec.scale;
  }

  private lastTick = -1; private lastFrame = -1;
  update(dt: number) {
    // The npc module and the player may both drive the one crowd: once a frame is enough.
    const tick = this.game.tick, frame = this.game.renderer.info.render.frame;
    if (tick === this.lastTick && frame === this.lastFrame && dt > 0) return;
    this.lastTick = tick; this.lastFrame = frame;
    const t0 = performance.now(), cam = this.game.camera, R = RULES[this.game.settings.quality] ?? RULES.medium;
    this.time += dt; this.uniforms.uTime.value = this.time;
    cam.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const e = cam.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14];
    const L = this.order; L.length = 0;
    for (const p of this.list) {
      this.advance(p, dt);
      if (!p.visible) { if (p.batch) this.undraw(p); continue; }
      p.dist = Math.hypot(p.x - cx, p.y + 1 - cy, p.z - cz);
      L.push(p);
    }
    L.sort((a, b) => a.dist - b.dist);
    const n = L.length;
    for (let i = 0; i < n; i++) { this.dists[i] = L[i].dist; this.was[i] = L[i].level; this.index[i] = i; }
    assignLevels(this.index, n, this.dists, this.was, R, this.levels);
    // First those who step back, so that their rows are free for those who come forward.
    for (let i = 0; i < n; i++) { L[i].next = this.levels[i] as Level; if (L[i].next < 0 && L[i].batch) this.undraw(L[i]); }
    for (let i = n - 1; i >= 0; i--) { const p = L[i]; if (p.next >= 0 && (p.next !== p.level || p.dirty)) this.change(p); }
    this.cut = 0;

    const st = this.stats; st.levels.fill(0); st.posed = 0; st.baked = 0;
    let blobs = 0; this.drawn = 0;
    const shade = this.game.settings.shadows;
    for (let i = 0; i < n; i++) {
      const p = L[i];
      if (p.level < 0) continue;
      st.levels[p.level as Lod]++;
      if (p.level < 2) this.drawn++;
      this.s.center.set(p.x, p.y + 0.9 * p.spec.scale, p.z); this.s.radius = 1.6;
      const seen = this.frustum.intersectsSphere(this.s);
      if (!seen && (p.level >= 2 || p.dist > 14)) continue;
      if (p.level < 2) this.poseNear(p, cam, dt); else this.poseFar(p);
      const s = p.spec.scale, a = p.yaw + Math.PI, c = Math.cos(a) * s, d = Math.sin(a) * s;
      this.m.set(c, 0, d, p.x, 0, s, 0, p.y, -d, 0, c, p.z, 0, 0, 0, 1);
      for (const id of p.insts) p.batch!.mesh.setMatrixAt(id, this.m);
      if (p.level < 3 && blobs < 256 && (p.level === 2 || !shade) && p.anim !== 'swim' && p.anim !== 'ride' && p.anim !== 'climb') {
        const w = 1.05 * s; this.m.set(w, 0, 0, p.x, 0, 1, 0, p.y + 0.025, 0, 0, w, p.z, 0, 0, 0, 1); this.blobs.setMatrixAt(blobs++, this.m);
      }
    }
    this.blobs.count = blobs; if (blobs) this.blobs.instanceMatrix.needsUpdate = true;
    const look = this.game.look;
    if (this.near.mesh.castShadow !== shade) { look.shadows?.(this.near.mesh, shade, shade); look.shadows?.(this.far.mesh, false, shade); this.near.mesh.castShadow = shade; }
    st.ms = performance.now() - t0;
  }

  /** Time passes for everybody, drawn or not. */
  private advance(p: Person, dt: number) {
    // how fast he is really going
    if (dt > 0) {
      const dx = p.x - p.lx, dz = p.z - p.lz, jump = !(Math.abs(dx) + Math.abs(dz) < 2), k = 1 - Math.exp(-dt / 0.12);
      p.vx += ((jump ? 0 : dx / dt) - p.vx) * k; p.vz += ((jump ? 0 : dz / dt) - p.vz) * k;
      p.lx = p.x; p.lz = p.z;
    }
    const v = Math.hypot(p.vx, p.vz);
    let rate = p.speed * (p.def.rate ?? 1) * p.spec.tempo;
    if (GAITS.has(p.anim) && v > 0.2 && v < 9) rate = Math.min(1.9, Math.max(0.45, v / this.gaitOf(p)));
    p.t += dt * rate;
    if (p.fade > 0) { p.fade -= dt; if (p.prev && !p.prev.hold && !(isOnce(p.prev))) p.prevT += dt; if (p.fade <= 0) p.prev = null; }
    if (p.carryW < 1) p.carryW = Math.min(1, p.carryW + dt * 4);
    if (p.once && !p.done) {
      const len = this.poser.length(p.def, p.altOf(p.anim));
      if (p.t >= len - 0.12) { p.done = true; p.start(p.back, p.backSpeed, false, 0.2); }
    }
  }

  private poseNear(p: Person, cam: THREE.Camera, dt: number) {
    const s = this.pin;
    s.a = p.def; s.ta = p.t; s.altA = p.altOf(p.anim);
    s.b = p.prev; s.tb = p.prevT; s.altB = p.prevAlt; const f = p.prev ? Math.max(0, p.fade / p.fadeLen) : 0; s.wb = f * f * (3 - 2 * f);
    s.carry = p.mode; s.carryW = p.carryW;
    // Eyes follow: whoever stands about looks at what he was told to, or at a stranger who comes close.
    let yaw = 0, pitch = 0;
    const free = p.def.carry !== 'away' && !(p.anim === 'sprint');
    const at = p.lookAt ?? (free && p.dist < 5.5 && p.dist > 0.9 && (p.anim === 'idle' || p.anim === 'talk' || p.anim === 'walk' || p.anim === 'carry_idle' || p.anim === 'carry_walk') && Math.sin(this.time * 0.35 + p.seed) > -0.35 ? cam.position : null);
    if (at && free) {
      let a = Math.atan2(-(at.x - p.x), -(at.z - p.z)) - p.yaw; a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
      if (Math.abs(a) < 1.75) { yaw = Math.max(-1.05, Math.min(1.05, a)); pitch = -Math.max(-0.4, Math.min(0.4, Math.atan2(at.y - (p.y + 1.6 * p.spec.scale), Math.max(0.5, Math.hypot(at.x - p.x, at.z - p.z))))); }
    }
    const k = 1 - Math.exp(-dt * 5);
    p.lookYaw += (yaw - p.lookYaw) * k; p.lookPitch += (pitch - p.lookPitch) * k;
    s.lookYaw = Math.abs(p.lookYaw) > 0.002 ? p.lookYaw : 0; s.lookPitch = p.lookPitch;
    // The hem is left behind a little.
    const c = Math.cos(p.yaw + Math.PI), d = Math.sin(p.yaw + Math.PI), lim = (x: number) => Math.max(-0.16, Math.min(0.16, x));
    p.swayX += (lim(-(p.vx * c - p.vz * d) * 0.035) - p.swayX) * k; p.swayZ += (lim(-(p.vx * d + p.vz * c) * 0.035) - p.swayZ) * k;
    s.swayX = p.swayX; s.swayZ = p.swayZ;
    this.poser.eval(this.pose, p.row * ROW, p.variant, s, p.headLocal);
    this.poseTex.addUpdateRange(p.row * ROW, ROW); this.poseTex.needsUpdate = true;
    this.stats.posed++;
  }

  /** Further off everybody shares poses: the same step of the same walk is worked out once. */
  private poseFar(p: Person) {
    const alt = p.altOf(p.anim), len = this.poser.length(p.def, alt), n = Math.max(1, Math.round(len * BAKE_RATE));
    let k = p.t / len; k = p.def.loop ? k - Math.floor(k) : Math.min(0.9999, k);
    const f = Math.floor(k * n), key = `${this.baseKey(p)}|${p.anim}|${alt ? 1 : 0}|${p.def.carry === 'away' ? '' : p.mode}|${f}`;
    let b = this.baked.get(key);
    if (!b) {
      if (this.bakeRow >= ROWS) { this.baked.clear(); this.bakeRow = NEAR_ROWS; for (const q of this.list) if (q.level >= 2) q.row = -1; }
      b = { row: this.bakeRow++, head: { x: 0, y: 0, z: 0 } };
      const s = this.pin; s.a = p.def; s.ta = ((f + 0.5) / n) * len; s.altA = alt; s.b = null; s.wb = 0; s.carry = p.mode; s.carryW = 1; s.lookYaw = s.lookPitch = s.swayX = s.swayZ = 0;
      this.poser.eval(this.pose, b.row * ROW, this.variants.get(this.baseKey(p))!, s, b.head);
      this.poseTex.addUpdateRange(b.row * ROW, ROW); this.poseTex.needsUpdate = true;
      this.baked.set(key, b); this.stats.baked++;
    }
    if (p.row !== b.row) { p.row = b.row; this.writeParts(p); }
    p.headLocal.x = b.head.x; p.headLocal.y = b.head.y; p.headLocal.z = b.head.z;
  }
  private baseKey(p: Person) { return p.variant.key; }
}
