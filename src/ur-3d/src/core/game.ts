import * as THREE from 'three';
import type { Game, System, Settings } from './api';
import { createEventBus } from './events';
import { Input } from './input';
import { Clock } from './clock';
import { createSave } from './save';
import { loadSettings, pixelRatio } from './settings';
import { mulberry32 } from './rng';

export const FIXED_DT = 1 / 60;
/** Slower than 20 frames a second the game runs slow rather than fall further behind (what is left over is dropped). */
export const MAX_STEPS_PER_FRAME = 3;

/**
 * The game object and its loop (docs/v2/architecture.md "Loop").
 * Simulation runs in fixed 1/60 s steps; rendering runs once per animation frame.
 */
export class GameImpl implements Game {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly events = createEventBus();
  readonly input: Input;
  readonly clock: Clock;
  readonly settings: Settings = loadSettings();
  readonly save = createSave(this.events);
  readonly rand: () => number;
  paused = false;
  tick = 0;
  renderOverride: (() => void) | null = null;

  // Filled by the systems (see api.ts). Declared with `!` because main.ts guarantees order.
  physics!: Game['physics'];
  city!: Game['city'];
  player!: Game['player'];
  interact!: Game['interact'];
  props!: Game['props'];
  npcs!: Game['npcs'];
  animals!: Game['animals'];
  boats!: Game['boats'];
  heat!: Game['heat'];
  wallet!: Game['wallet'];
  jobs!: Game['jobs'];
  codex!: Game['codex'];
  ui!: Game['ui'];
  audio!: Game['audio'];
  content!: Game['content'];
  look!: Game['look'];

  private systems: System[] = [];
  private acc = 0;
  private last = 0;
  private running = false;
  /** Smoothed frame time in ms, for the debug overlay and tools. */
  frameMs = 16.7;
  /** Per-system fixed-step cost in ms (smoothed), for profiling. */
  readonly cost = new Map<string, number>();

  constructor(readonly canvas: HTMLCanvasElement, seed = 1740) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(pixelRatio(this.settings, window.devicePixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, window.innerWidth / window.innerHeight, 0.12, 4000);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.input = new Input(canvas);
    this.input.sensitivity = this.settings.sensitivity;
    this.input.invertY = this.settings.invertY;
    this.clock = new Clock(this.events);
    this.rand = mulberry32(seed);
    this.save.register('clock', () => this.clock.toJSON(), (d) => this.clock.fromJSON(d));
    window.addEventListener('resize', () => this.resize());
    this.events.on('settings-changed', () => {
      this.input.sensitivity = this.settings.sensitivity;
      this.input.invertY = this.settings.invertY;
      this.camera.fov = this.settings.fov;
      this.resize();
    });
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(pixelRatio(this.settings, window.devicePixelRatio));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  add(...systems: System[]) { this.systems.push(...systems); return this; }

  system<T extends System = System>(name: string): T | null {
    return (this.systems.find((s) => s.name === name) as T | undefined) ?? null;
  }

  async init(onProgress?: (name: string, i: number, n: number) => void | Promise<void>) {
    let i = 0;
    for (const s of this.systems) {
      // Whoever shows the progress may take a frame to paint it.
      await onProgress?.(s.name, i++, this.systems.length);
      const t0 = performance.now();
      await s.init?.(this);
      const ms = performance.now() - t0;
      if (ms > 50) console.info(`[init] ${s.name}: ${ms.toFixed(0)} ms`);
    }
    await onProgress?.('ready', i, this.systems.length);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const frame = (now: number) => {
      if (!this.running) return;
      requestAnimationFrame(frame);
      const dt = Math.min((now - this.last) / 1000, 0.1);
      this.last = now;
      this.frameMs += (dt * 1000 - this.frameMs) * 0.05;
      this.frame(dt);
    };
    requestAnimationFrame(frame);
  }

  stop() { this.running = false; }

  /** One rendered frame. */
  frame(dt: number) {
    this.input.poll(dt);
    if (!this.paused) {
      this.acc += dt;
      let steps = 0;
      while (this.acc >= FIXED_DT && steps < MAX_STEPS_PER_FRAME) {
        this.fixedStep();
        this.acc -= FIXED_DT;
        steps++;
      }
      if (this.acc >= FIXED_DT) this.acc = 0; // do not spiral
    } else {
      this.input.endStep();
    }
    for (const s of this.systems) s.update?.(dt);
    if (this.renderOverride) this.renderOverride();
    else this.renderer.render(this.scene, this.camera);
  }

  private fixedStep() {
    this.clock.advance(FIXED_DT);
    for (const s of this.systems) {
      if (!s.fixedUpdate) continue;
      const t0 = performance.now();
      s.fixedUpdate(FIXED_DT);
      const ms = performance.now() - t0;
      this.cost.set(s.name, (this.cost.get(s.name) ?? ms) * 0.95 + ms * 0.05);
    }
    this.input.endStep();
    this.tick++;
  }

  stepManually(n: number) {
    for (let i = 0; i < n; i++) { this.input.poll(FIXED_DT); this.fixedStep(); }
    for (const s of this.systems) s.update?.(FIXED_DT);
  }
}
