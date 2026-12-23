import * as THREE from 'three';
import type { Game, LookApi, MaterialName, System, Vec3 } from '../core/api';
import { atm, HAZE_GLSL, patchChunks } from './chunks';
import { dayAngle, skyState } from './ephemeris';
import { gradeAt, HAZE, makeGrade, STORM } from './grades';
import { Casters } from './casters';
import { Governor } from './governor';
import { QUALITY } from '../core/settings';
import { createLibrary, type Library } from './materials';
import { Sky } from './sky';
import { Lights } from './lights';
import { Particles } from './particles';
import { Lamps } from './lamps';
import { Post } from './post';

// Before any material compiles, whoever makes it.
patchChunks();

/** Before the city, so that what it builds has the real materials from the start (main.ts holds this at 15). */
export const order = 15;
export function createSystems(): System[] { return [new RenderSystem()]; }

const DEG = 180 / Math.PI;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const GROUND = new Set<string>(['dust', 'field', 'field_green', 'grass', 'mud', 'salt', 'water']);

/** Owner of the picture as a whole: sky, light, air, film, shared materials, particles, lamps. */
export class RenderSystem implements System, LookApi {
  readonly name = 'render';
  readonly sunDir = new THREE.Vector3(0, 1, 0);
  readonly haze = new THREE.Color();
  sunAltitude = 0; moonlight = 0;
  private game!: Game;
  private lib!: Library; private sky!: Sky; private lights!: Lights; private particles!: Particles; private lamps!: Lamps; private post: Post | null = null;
  private grade = makeGrade();
  private time = 0; private storm = 0; private stormWant = 0;
  private keyCol = new THREE.Color(); private keyI = 0; private night = 0; private dust = 0; private day = 1;
  private lastHour = -1; private jump = true;
  private fwd = new THREE.Vector3(); private c = new THREE.Color(); private v2 = new THREE.Vector2(); private size = new THREE.Vector2(-1, -1);
  private pmrem!: THREE.PMREMGenerator; private envScene = new THREE.Scene(); private env: THREE.WebGLRenderTarget | null = null; private envAlt = 1e9; private envAge = 0;
  private tool = false; private warmed = false; private warming: Promise<void> | null = null; private frames = 0;
  private pacer = new Governor(); private lastDraw = 0; private configured = '';
  /** How long `prewarm` took, ms. */
  warmMs = 0;
  private casters = new Casters(); private scanIn = 0;

  async init(game: Game) {
    this.game = game;
    const r = game.renderer, params = new URLSearchParams(location.search);
    this.tool = params.has('tool');
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.info.autoReset = false;
    r.setClearColor(0x101420, 1);
    this.lib = createLibrary(Math.min(game.settings.quality === 'high' ? 8 : 4, r.capabilities.getMaxAnisotropy()), game.settings.quality === 'low');
    this.adoptScene();
    game.look = this;

    this.sky = new Sky(); this.lights = new Lights(); this.lamps = new Lamps();
    this.particles = new Particles(HAZE_GLSL, (x, y, z) => {
      const top = game.city.topAt(x, z) ?? 0; return top <= y + 0.3 ? top : Math.min(game.city.heightAt(x, z) ?? 0, y);
    });
    game.scene.background = null; game.scene.fog = new THREE.FogExp2(0xffffff, 0.001);
    game.scene.add(this.sky.group, this.lights.group, this.lamps.group, this.particles.group);
    this.pmrem = new THREE.PMREMGenerator(r);
    const twin = new THREE.Mesh(this.sky.dome.geometry, this.sky.dome.material); twin.frustumCulled = false; this.envScene.add(twin);

    if (params.has('render_demo')) (await import('./demo')).buildDemo(game);
    this.configure();
    game.events.on('settings-changed', () => this.configure());
    await this.lib.ready;
    this.time = 100;
    this.solve(0); this.environment(true);
    game.renderOverride = () => this.draw();
  }

  // ── LookApi ──
  material(name: MaterialName) { return this.lib.get(name); }
  shadows(obj: THREE.Object3D, cast: boolean, receive: boolean) {
    obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = cast; o.receiveShadow = receive; if (cast) this.casters.sort(o as THREE.Mesh); } });
  }
  burst(kind: Parameters<LookApi['burst']>[0], at: Vec3, opts?: Parameters<LookApi['burst']>[2]) { this.particles.burst(kind, at, opts); }
  addLamp(at: Vec3, opts?: Parameters<LookApi['addLamp']>[1]) { return this.lamps.add(at, opts); }
  addSmoke(at: Vec3, opts?: { color?: number; size?: number; rise?: number; density?: number }) { return this.particles.addSmoke(at, opts); }
  setStorm(a: number) { this.stormWant = Math.max(0, Math.min(1, a)); }

  /**
   * Best called while the loading screen is still up; otherwise it runs at the first update. Compiles
   * what is in the scene, then draws real frames, small, looking four ways from where play begins and
   * once down from above: that is what builds the shadow and post programs and sends textures and
   * geometry to the GPU.
   */
  prewarm(): Promise<void> {
    this.warmed = true;
    return (this.warming ??= (async () => {
      const g = this.game, r = g.renderer, cam = g.camera, t0 = performance.now(), at = cam.position.clone(), turn = cam.rotation.clone(), ratio = r.getPixelRatio();
      cam.updateMatrixWorld();
      this.solve(0); this.beforeDraw(1 / 60);
      // A program is made for the kind of target it draws to, so compile as for the one it will.
      if (this.post) r.setRenderTarget(this.post.composer.inputBuffer);
      const compiled = r.compileAsync(g.scene, cam); r.setRenderTarget(null);
      await compiled;
      const small = Math.min(ratio, 0.3), pause = () => new Promise((ok) => setTimeout(ok, 0));
      try {
        r.setPixelRatio(small);
        for (const [lift, pitch, yaw] of [[0, 0, 0], [0, 0, 1.57], [0, 0, 3.14], [0, 0, 4.71], [25, -0.6, 0.8]] as const) {
          cam.position.set(at.x, at.y + lift, at.z); cam.rotation.set(pitch, turn.y + yaw, 0); this.jump = true;
          this.render(1 / 60); await pause();
        }
      } finally { cam.position.copy(at); cam.rotation.copy(turn); r.setPixelRatio(ratio); this.jump = true; }
      this.warmMs = performance.now() - t0;
      console.info(`[render] warm in ${this.warmMs.toFixed(0)} ms, ${r.info.programs?.length ?? 0} programs`);
    })());
  }

  /**
   * If anything was built before this module booted it wears the stub's stand-in materials. Give
   * every mesh already in the scene the real one, with shadows by kind (`userData.noShadow` opts out),
   * and point the stub at this object for anyone who kept a reference to it.
   */
  private adoptScene() {
    const g = this.game, stub = g.look, real = new Map<THREE.Material, THREE.Material>();
    for (const [name, m] of this.lib.all) { const s = stub.material(name as MaterialName); if (s && s !== m) real.set(s, m); }
    const swap = (m: THREE.Material) => real.get(m) ?? m;
    g.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const before = mesh.material;
      mesh.material = Array.isArray(before) ? before.map(swap) : swap(before);
      if (o.userData.noShadow) return;
      const m = Array.isArray(mesh.material) ? mesh.material[0]! : mesh.material, name = m.name.replace('ur:', '');
      if (!m.transparent && name !== 'shadow_door' && name !== 'flame') o.receiveShadow = true;
      if (!GROUND.has(name) && name !== 'shadow_door' && name !== 'flame' && !m.transparent) o.castShadow = true;
    });
    const s = stub as any;
    s.material = (n: MaterialName) => this.material(n);
    s.shadows = (o: THREE.Object3D, a: boolean, b: boolean) => this.shadows(o, a, b);
    s.burst = (k: any, at: Vec3, o: any) => this.burst(k, at, o); s.addLamp = (at: Vec3, o: any) => this.addLamp(at, o); s.addSmoke = (at: Vec3, o: any) => this.addSmoke(at, o);
    s.sunDir = this.sunDir; s.haze = this.haze;
  }

  /** The key light is chosen by position in the light list, so no one else may add a sun or a fill. */
  private dropForeignLights() {
    const drop: THREE.Object3D[] = [];
    this.game.scene.traverse((o) => { const l = o as THREE.DirectionalLight & THREE.HemisphereLight; if ((l.isDirectionalLight || l.isHemisphereLight) && l.parent !== this.lights.group) drop.push(o); });
    for (const o of drop) { console.warn('render: removed a light that belongs to another module: ' + (o.name || o.type)); o.removeFromParent(); }
  }

  /** Fit lights, lamps and post to the settings; nothing is touched unless one of ours has changed. */
  private configure() {
    const { quality, shadows, post, resolution } = this.game.settings, g = this.game, want = `${quality} ${shadows} ${post}`;
    if (this.resolution !== resolution || want !== this.configured) { this.resolution = resolution; this.pacer.reset(this.ourDrop); }
    if (want === this.configured) return;
    this.configured = want;
    this.lights.configure(!shadows || quality === 'low' ? 'none' : quality === 'high' ? 'cascades' : 'near');
    this.lamps.setPool(quality === 'high' ? 8 : quality === 'medium' ? 6 : 3);
    this.post?.dispose(); this.post = null; this.size.set(-1, -1);
    if (post && quality !== 'low') { this.post = new Post(g.renderer, g.scene, g.camera, quality === 'high', this.lights); g.renderer.toneMapping = THREE.NoToneMapping; }
    else g.renderer.toneMapping = THREE.CustomToneMapping;
    this.jump = true; this.envAlt = 1e9;
  }
  private resolution = -1; private ourDrop = false;

  // ── per frame ──
  update(dt: number) {
    const h = this.game.clock.hour, d = Math.abs(h - this.lastHour);
    if (this.lastHour >= 0 && d > 0.1 && d < 23.9) this.jump = true;
    this.lastHour = h;
    this.time += dt;
    if (this.frames++ === 0) { this.dropForeignLights(); this.game.scene.background = null; }
    this.solve(dt);
    if (!this.warmed && !this.tool && this.frames > 1) void this.prewarm();
  }

  /** Sun, moon and the colours of the hour → uniforms and lights. */
  private solve(dt: number) {
    const k = this.game.clock, s = skyState(dayAngle(k.month, k.dayOfMonth), k.hour, k.moonAge), G = this.grade;
    const alt = s.sun.altitude * DEG, noon = 11.75, h = k.hour;
    this.sunAltitude = alt;
    // Evening or morning palette; the two tables agree near noon and at night, where this changes over.
    const pm = h > noon ? smooth(noon - 0.6, noon + 0.6, h) : smooth(0.3, 0, h) + (h > noon - 0.6 ? smooth(noon - 0.6, noon + 0.6, h) : 0);
    gradeAt(alt, Math.min(1, pm), G);
    this.storm += (this.stormWant - this.storm) * Math.min(1, dt * 0.4);
    const st = this.storm;
    const dark = smooth(-3, -10, alt), moonUp = smooth(0, 0.22, s.moon.altitude), full = Math.pow(s.lit, 1.4);
    this.night = smooth(3, -6, alt); this.day = smooth(-2, 8, alt);
    this.moonlight = full * moonUp;
    // Air thick enough to show the light: most when the sun is low, a little by the moon.
    this.dust = alt > -2 ? 0.0030 + 0.0065 * smooth(30, 4, alt) : alt > -16 ? 0 : 0.006;
    const moonK = this.moonlight * dark;

    // Key light: the sun, then nothing for a while, then the moon.
    if (G.sunI > 0 || dark <= 0) { this.sunDir.set(s.sun.dir.x, Math.max(s.sun.dir.y, 0.05), s.sun.dir.z).normalize(); this.keyCol.copy(G.sun); this.keyI = G.sunI * (1 - st * (1 - STORM.sunK)); }
    else { this.sunDir.set(s.moon.dir.x, Math.max(s.moon.dir.y, 0.05), s.moon.dir.z).normalize(); this.keyCol.set(0x86a6f0); this.keyI = 0.95 * moonK * (1 - st * 0.9); }

    if (st > 0.001) {
      const lum = Math.max(0.04, this.day);
      G.zenith.lerp(this.c.copy(STORM.zenith).multiplyScalar(lum), st); G.horizon.lerp(this.c.copy(STORM.horizon).multiplyScalar(lum), st); G.glow.lerp(this.c.copy(STORM.glow).multiplyScalar(lum), st);
      G.ambSky.lerp(STORM.ambient, st * 0.8); G.density += (STORM.density - G.density) * st * st; G.stars *= 1 - st;
    }
    const wind = 0.035 + 0.02 * Math.sin(this.time * 0.13) + 0.012 * Math.sin(this.time * 0.41) + st * 0.12;
    const hx = s.sun.dir.x, hz = s.sun.dir.z, hl = Math.hypot(hx, hz) || 1;
    const belt = smooth(-8, -3, alt) * smooth(3, -1, alt);
    const put = (i: number, x: number, y: number, z: number, w: number) => { atm[i * 4] = x; atm[i * 4 + 1] = y; atm[i * 4 + 2] = z; atm[i * 4 + 3] = w; };
    put(0, G.zenith.r, G.zenith.g, G.zenith.b, G.density);
    put(1, G.horizon.r, G.horizon.g, G.horizon.b, HAZE.heightScale + (1 / 400 - HAZE.heightScale) * st);
    put(2, G.glow.r, G.glow.g, G.glow.b, HAZE.reach * (1 - st));
    // The afterglow follows the sun down; only when it is quite gone does the moon take this slot.
    const L = alt > -19 ? s.sun.dir : s.moon.dir;
    put(3, L.x, L.y, L.z, smooth(-19, -13, alt));
    put(4, hx / hl, hz / hl, belt, this.time);
    put(5, s.moon.dir.x, s.moon.dir.y, s.moon.dir.z, moonK);
    put(6, this.keyCol.r * this.keyI / Math.PI, this.keyCol.g * this.keyI / Math.PI, this.keyCol.b * this.keyI / Math.PI, wind);
    // Eyes grow used to the dark: with no moon the starlit fill is turned up, so that a wall is still seen at 6–8 m.
    const ambI = G.ambI + moonK * 0.25 + 0.75 * dark * dark * (1 - moonK) * (1 - this.day);
    put(7, G.ambSky.r * ambI, G.ambSky.g * ambI, G.ambSky.b * ambI, st);
    this.haze.copy(G.horizon).lerp(G.glow, 0.15);

    const envShare = this.game.scene.environment ? 0.8 : 1;
    this.lights.hemi.color.copy(G.ambSky); this.lights.hemi.groundColor.copy(G.ambGround); this.lights.hemi.intensity = ambI * envShare;
    const cloud = 0.42 + 0.22 * Math.sin(k.day * 2.4 + h * 0.11) + 0.08 * Math.sin(k.day * 7.1);
    const low = smooth(12, 0, alt);
    this.c.copy(G.sun).lerp(this.keyCol.clone().set(0xff5a1e), low * 0.55);
    this.sky.set({ sun: s.sun.dir, moon: s.moon.dir, lst: s.lst, stars: G.stars * G.stars * (1 - 0.45 * moonK), sunCol: this.c, sunK: (42 - 26 * low) * (1 - st), moonK: 0.75 + 0.95 * dark, cloud, px: Math.max(1, this.game.renderer.getDrawingBufferSize(this.v2).y / 900) });
  }

  /** Reflections of the sky, redrawn when the light has moved on. */
  private environment(force = false) {
    const g = this.game;
    if (!force && (this.envAge < 8 || Math.abs(this.envAlt - this.sunAltitude) < 1.6) && !(this.jump && this.envAge > 0)) return;
    if (!force && Math.abs(this.envAlt - this.sunAltitude) < 0.01) return;
    this.envAlt = this.sunAltitude; this.envAge = 0;
    this.sky.probe(true);
    const rt = this.pmrem.fromScene(this.envScene, 0, 0.1, 10, { size: 64 }) as unknown as THREE.WebGLRenderTarget;
    this.sky.probe(false);
    const old = this.env; this.env = rt;
    const copper = this.lib.get('copper') as THREE.MeshStandardMaterial; copper.envMap = rt.texture; copper.envMapIntensity = 1;
    const high = g.settings.quality === 'high';
    g.scene.environment = high ? rt.texture : null; g.scene.environmentIntensity = 0.22;
    old?.dispose();
  }

  private beforeDraw(dt: number) {
    const g = this.game, cam = g.camera;
    cam.updateMatrixWorld();
    cam.getWorldDirection(this.fwd);
    this.scanIn -= dt;
    if (this.lights.nearReach && (this.scanIn <= 0 || this.jump)) { this.scanIn = 0.5; this.casters.scan(g.scene, cam.position, this.lights.nearReach); }
    this.lights.update(this.sunDir, this.keyCol, this.keyI, cam, this.jump);
    const px = 1 / (cam.projectionMatrix.elements[5]! * 0.5 * Math.max(1, g.renderer.getDrawingBufferSize(this.v2).y)); // world size of a pixel at 1 m
    this.lamps.update(dt, cam, this.fwd, this.night, this.time, px, this.jump);
    this.particles.update(dt, cam, this.lights.key, this.lights.shadowMap, this.day * (1 - this.storm), 0.004 / px);
    this.envAge += dt; this.environment();
    this.jump = false;
  }

  private draw() {
    const g = this.game, r = g.renderer, now = performance.now(), ms = now - this.lastDraw;
    this.lastDraw = now;
    if (!this.tool) {
      this.pace(ms);
      const want = Math.min(window.devicePixelRatio, 2) * g.settings.resolution * this.pacer.scale;
      if (Math.abs(r.getPixelRatio() - want) > 0.001) r.setPixelRatio(want);
    }
    r.info.reset();
    this.render(Math.min(0.1, ms / 1000));
  }

  private render(dt: number) {
    const g = this.game, r = g.renderer;
    this.beforeDraw(dt);
    if (this.post) {
      r.getDrawingBufferSize(this.v2);
      if (!this.v2.equals(this.size)) { this.size.copy(this.v2); r.getSize(this.v2); this.post.setSize(this.v2.x, this.v2.y); }
      this.post.render(dt, this.grade.exposure, 0.38 + 0.4 * this.night, this.dust);
    } else { r.toneMappingExposure = this.grade.exposure; r.render(g.scene, g.camera); }
  }

  /**
   * One frame took `ms`. If the machine cannot keep up, give up resolution in steps, then one quality
   * tier, and say so (governor.ts). Public so that a tool can pretend to be slow (tools/render-pace.mjs).
   */
  pace(ms: number) {
    const s = this.game.settings, act = this.pacer.feed(ms, s.quality === 'low');
    if (act !== 'tier') return;
    const next = s.quality === 'high' ? 'medium' : 'low';
    // Not stored: another day, another machine or fewer windows open, and his own choice stands.
    Object.assign(s, QUALITY[next], { quality: next });
    this.ourDrop = true;
    try { this.game.events.emit('settings-changed', {}); } finally { this.ourDrop = false; }
    this.game.ui?.toast?.(`Graphics set to ${next} for speed`, 'info');
  }
  get paceScale() { return this.pacer.scale; }
}
