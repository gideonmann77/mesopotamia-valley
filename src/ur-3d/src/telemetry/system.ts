import type { Action, Game, GameEvents, NpcId, PlayerMode, System } from '../core/api';
import { Errors, Frames, Prompts, Rate, Stuck, trim, xyz } from './detect';
import type { Recorder } from './recorder';

const FLUSH_S = 5, INPUT_S = 10;
const ACTIONS: Action[] = ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'crouch', 'use', 'strike', 'throw', 'drop', 'whistle', 'camera', 'map', 'journal', 'pause'];

/** Every event on the bus: true = part of the story. A new event in api.ts belongs here too (tests/telemetry.test.ts looks). */
export const EVENTS: Partial<Record<keyof GameEvents, boolean>> = {
  'crime': true, 'crime-witnessed': true, 'heat-changed': true, 'player-arrested': true, 'player-down': true, 'player-respawned': true,
  'district-entered': true, 'place-entered': true, 'place-left': true, 'prop-broken': true, 'prop-taken': true, 'damage-paid': true,
  'npc-shoved': true, 'npc-struck': true, 'npc-down': true, 'npc-spoke': true, 'player-seized': true, 'player-grabbed': true, 'player-loose': true,
  'player-pointed-out': true, 'chase-phase': true, 'animal-mounted': true, 'animal-dismounted': true, 'boat-boarded': true, 'boat-left': true,
  'job-offered': true, 'job-started': true, 'job-step': true, 'job-completed': true, 'job-failed': true, 'discovered': true,
  'silver-changed': true, 'item-changed': true, 'day-started': true, 'weather': true, 'happening': true, 'night-fell': true, 'slept': true,
  'game-saved': true, 'game-loaded': true, 'map-revealed': true,
  // Told in the recorder's own words (panel, tier), in every sample (hour), or far too often.
  'paused': false, 'settings-changed': false, 'hour': false, 'footstep': false, 'noise': false,
};
/** Modes in which a man who pushes on should be getting somewhere. */
const FREE: ReadonlySet<PlayerMode> = new Set<PlayerMode>(['foot', 'climbing', 'ladder', 'swimming', 'riding', 'boating']);

/** Watches the game and writes the session down (src/telemetry/README.md). It changes nothing in it. */
export class TelemetrySystem implements System {
  readonly name = 'telemetry';
  private game!: Game;
  private frames = new Frames(); private stuck = new Stuck(); private rate = new Rate(); private errors = new Errors();
  private prompts = new Prompts((text) => this.rec.add('use', { prompt: text, p: xyz(this.game.player.position) }));
  private presses = new Uint32Array(ACTIONS.length); private mouse = 0;
  private drawn = 0; private last = 0; private sampleAt = 0; private inputAt = 0; private tick = 0;
  private px = NaN; private py = 0; private pz = 0;
  private panel = ''; private panelAt = 0;
  private quality = ''; private scale = 1; private kept = 0; private under = false;

  constructor(private rec: Recorder) {}

  /** Before the world is built, so that a boot that fails is on record as well. */
  listen() {
    const { rec } = this;
    addEventListener('error', (e) => this.error(e.error instanceof Error ? e.error : e.message || 'error'));
    addEventListener('unhandledrejection', (e) => this.error(e.reason, 'rejection'));
    const was = console.error;
    console.error = (...a: unknown[]) => { was.apply(console, a); try { this.error(a.map(say).join(' '), 'console'); } catch { /* never in the way */ } };
    addEventListener('mousemove', (e) => { if (document.pointerLockElement) this.mouse += Math.abs(e.movementX) + Math.abs(e.movementY); });
    document.addEventListener('visibilitychange', () => {
      rec.add('vis', { hidden: document.hidden });
      this.last = 0; this.frames.clear();
      if (document.hidden) { this.summary(); rec.leave(); }
    });
    addEventListener('pagehide', () => { this.summary(true); rec.add('end', { why: 'left the page' }); rec.leave(); });
    addEventListener('keydown', (e) => { if (e.code === 'F9' && !e.repeat) { e.preventDefault(); this.download(); } });
    setInterval(() => { void rec.flush(); }, FLUSH_S * 1000);
  }

  private error(e: unknown, from = 'error') {
    const m = say(e).slice(0, 600), c = this.errors.count(m);
    if (c) this.rec.add('err', { m, from, c });
  }

  /** The session as a file on the player's own disk. */
  download(saved = false) {
    const text = saved ? this.rec.savedText() : (this.summary(), this.rec.text());
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/x-ndjson' }));
    a.download = `streets-of-ur-${saved ? 'saved' : this.rec.id}.jsonl`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    this.game?.ui.toast('Session log saved to your downloads', 'info');
  }

  init(game: Game) {
    this.game = game;
    const gl = game.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), s = game.settings, plan = game.city.plan;
    const line = (o: { x: number; z: number }[]) => o.flatMap((p) => [Math.round(p.x), Math.round(p.z)]);
    this.rec.add('boot', {
      gpu: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
      quality: s.quality, settings: trim(s), seed: plan.seed,
      // For the reader: names and outlines, so that a log can be read and drawn without the game.
      names: Object.fromEntries(plan.districts.map((d) => [d.id, d.name])),
      map: {
        extent: plan.extent, districts: plan.districts.map((d) => [d.id, line(d.outline)]), water: plan.water.map((w) => line(w.outline)), wall: line(plan.wall.line),
        landmarks: plan.landmarks.map((l) => [l.name, Math.round(l.x), Math.round(l.z)]),
      },
    }, true);
    this.quality = s.quality;
    for (const k in EVENTS) {
      const kind = k as keyof GameEvents;
      if (EVENTS[kind]) game.events.on(kind, (e) => this.event(kind, e as unknown as Record<string, unknown>));
    }
    game.events.on('paused', () => this.panels());
    game.events.on('settings-changed', () => {
      if (s.quality === this.quality) return;
      // The governor (src/render/governor.ts) acts while the game runs; behind a panel it is the menu, or the machine being measured.
      this.rec.add('tier', { from: this.quality, to: s.quality, by: !game.paused ? 'governor' : s.auto ? 'measured' : 'player' });
      this.quality = s.quality;
    });
    game.events.on('game-loaded', () => { this.kept = game.codex.kept?.length ?? 0; });
    const view = game.renderer.domElement;
    view.addEventListener('webglcontextlost', () => { this.rec.add('gl', { what: 'context lost' }); void this.rec.flush(); });
    view.addEventListener('webglcontextrestored', () => this.rec.add('gl', { what: 'context restored' }));
  }

  private event(kind: keyof GameEvents, e: Record<string, unknown>) {
    const g = this.game, p = g.player.position;
    // What others do to each other is the city's life, not this session's story.
    if ((kind === 'npc-shoved' || kind === 'npc-struck') && e.by !== 'player') return;
    if (kind === 'npc-spoke') { const n = g.npcs.get(e.npc as NpcId); if (!n || Math.hypot(n.position.x - p.x, n.position.z - p.z) > 8) return; }
    if (!this.rate.allow(kind, performance.now() / 1000)) return;
    const d = trim(e) as Record<string, unknown>;
    for (const k of ['npc', 'by', 'witness', 'victim', 'owner', 'to']) if (typeof d[k] === 'number') d[k] = g.npcs.label?.(d[k] as NpcId) ?? d[k];
    if (typeof d.job === 'string') {
      const j = g.jobs.all.find((x) => x.id === d.job);
      if (j) { d.title = j.title; if (kind !== 'job-offered' && j.objective) d.objective = trim(j.objective); }
    }
    if (kind === 'discovered') { const c = g.codex.entry(d.id as string); if (c) d.title = c.title; }
    if (kind === 'item-changed') { const c = g.content.good(d.item as string); if (c) d.name = c.name; }
    this.rec.add('e', { e: kind, p: xyz(p), d });
  }

  /** The full-screen panel that is open (src/ui marks it on its root). */
  private panels() {
    const now = performance.now(), open = this.game.paused ? document.getElementById('ui')?.dataset.panel ?? 'paused' : '';
    if (open === this.panel) return;
    this.rec.add('panel', { open, was: this.panel, for: Math.round((now - this.panelAt) / 100) / 10 });
    this.panel = open; this.panelAt = now;
  }

  fixedUpdate(dt: number) {
    const g = this.game, { input, player } = g, p = player.position;
    for (let i = 0; i < ACTIONS.length; i++) if (input.pressed(ACTIONS[i]!)) this.presses[i]!++;
    this.prompts.step(g.interact.current, g.interact.holdProgress ?? 0, input.pressed('use'), dt);
    const free = FREE.has(player.mode);
    if (this.stuck.feed(dt, p, free && input.move.y > 0.5))
      this.rec.add('stuck', { p: xyz(p), yaw: deg(player.yaw), m: player.mode, dist: g.city.districtAt(p.x, p.z), held: (player.hindered ?? 1) < 1 || undefined });
    // No legs, hooves or fall cover 3 m in a sixtieth of a second.
    if (Math.abs(p.x - this.px) + Math.abs(p.y - this.py) + Math.abs(p.z - this.pz) > 3)
      this.rec.add('tp', { from: xyz({ x: this.px, y: this.py, z: this.pz }), p: xyz(p), m: player.mode });
    this.px = p.x; this.py = p.y; this.pz = p.z;
  }

  update() {
    const now = performance.now();
    if (this.drawn < 2) {
      this.rec.add(this.drawn++ ? 'first-frame' : 'ready');
      if (this.drawn === 1) { this.sampleAt = this.inputAt = now; }
    }
    if (this.last) this.frames.feed(now - this.last);
    this.last = now;
    if (now - this.sampleAt >= 1000) this.sample(now);
    if (now - this.inputAt >= INPUT_S * 1000) this.summary();
  }

  private pace() { return (this.game.system('render') as { paceScale?: number } | null)?.paceScale ?? 1; }

  private sample(now: number) {
    const g = this.game, f = this.frames, pl = g.player, p = pl.position, v = pl.velocity, info = g.renderer.info.render;
    this.sampleAt = now;
    this.panels();
    const scale = this.pace();
    if (scale !== this.scale) { this.rec.add('scale', { from: this.scale, to: scale }); this.scale = scale; }
    // Lost things picked up are put in the codex without an event.
    const kept = g.codex.kept?.length ?? 0;
    for (let i = this.kept; i < kept; i++) { const c = g.codex.kept![i]!; if (!g.paused) this.rec.add('find', { id: c.id, title: c.title, where: c.where, p: xyz(p) }); }
    this.kept = kept;
    const ground = g.city.heightAt(p.x, p.z), under = p.y < ground - 3;
    if (under && !this.under) this.rec.add('under', { p: xyz(p), ground: Math.round(ground * 10) / 10, m: pl.mode });
    this.under = under;

    let sim = 0;
    const cost = (g as { cost?: ReadonlyMap<string, number> }).cost, slow = f.worst > 50 || f.fps < 40;
    if (cost) for (const c of cost.values()) sim += c;
    this.rec.add('s', {
      h: Math.round(g.clock.hour * 100) / 100, d: g.clock.day, p: xyz(p), yaw: deg(pl.yaw), m: pl.mode, v: Math.round(Math.hypot(v.x, v.z) * 10) / 10,
      heat: g.heat.level, hp: Math.round(pl.health), st: Math.round(pl.stamina * 100) / 100,
      dt: Math.round(f.sum / 10) / 100, fps: Math.round(f.fps * 10) / 10, ms: Math.round(f.worst * 10) / 10, slow: f.slow, steps: g.tick - this.tick, calls: info.calls, tris: info.triangles,
      heap: Math.round(((performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1e6) || undefined,
      sim: Math.round(sim * 100) / 100, dist: g.city.districtAt(p.x, p.z), see: this.ahead(), ppl: this.people(),
      top: slow && cost ? [...cost].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, c]) => `${k} ${c.toFixed(1)}`).join(', ') : undefined,
      /** Halted, and by which panel. */ pause: g.paused ? this.panel || 'paused' : undefined,
    });
    this.tick = g.tick;
    f.clear();
  }

  /** The nearest landmark he has before him, within 400 m. */
  private ahead(): string | undefined {
    const { position: p, yaw } = this.game.player, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    let best: string | undefined, near = 400;
    for (const l of this.game.city.plan.landmarks) {
      const x = l.x - p.x, z = l.z - p.z, d = Math.hypot(x, z);
      if (d < near && x * fx + z * fz > 0.8 * d) { near = d; best = l.name; }
    }
    return best;
  }
  /** Active people within 40 m. */
  private people(): number {
    const p = this.game.player.position; let n = 0;
    for (const a of this.game.npcs.all) if (a.active && !a.indoors && Math.abs(a.position.x - p.x) < 40 && Math.abs(a.position.z - p.z) < 40) n++;
    return n;
  }

  /** What the hands did in the last ten seconds: how often each action, how far the mouse; never the keys themselves. */
  private summary(all = false) {
    if (!this.game) return;
    this.inputAt = performance.now();
    const keys: Record<string, number> = {}; let any = false;
    for (let i = 0; i < ACTIONS.length; i++) if (this.presses[i]) { keys[ACTIONS[i]!] = this.presses[i]!; any = true; }
    const prompts = this.prompts.take(all), miss = this.prompts.misses;
    if (any || this.mouse || prompts || miss) this.rec.add('in', { keys, mouse: Math.round(this.mouse), prompts, miss: miss || undefined });
    this.presses.fill(0); this.mouse = 0; this.prompts.misses = 0;
  }
}

const deg = (r: number) => ((Math.round((r * 180) / Math.PI) % 360) + 360) % 360;
function say(e: unknown): string {
  if (e instanceof Error) return `${e.name}: ${e.message}${e.stack ? ' | ' + e.stack.split('\n').filter((l) => /^\s*at |@/.test(l)).slice(0, 3).map((l) => l.trim()).join(' < ') : ''}`;
  if (typeof e === 'object' && e !== null) { try { return JSON.stringify(trim(e)); } catch { return String(e); } }
  return String(e);
}
