import type { Action, Game, System } from '../core/api';
import type { GameImpl } from '../core/game';

/**
 * Tools' door into the running game (docs/v2/architecture.md "Tools"): `window.__ur`.
 * Used by tools/shot.mjs and tools/playtest.mjs; also handy in the browser console.
 */
export interface DebugApi {
  game: Game;
  ready: boolean;
  /** Run n fixed steps with no rendering. */
  step(n: number): void;
  /** Render one frame now. */
  render(): void;
  tp(x: number, y: number, z: number, yawDeg?: number, pitchDeg?: number): void;
  time(hour: number, day?: number): void;
  press(a: Action, steps?: number): void;
  hold(a: Action, down: boolean): void;
  look(yawDeg: number, pitchDeg: number): void;
  state(): Record<string, unknown>;
  /** Draw a frame and count it: everything in it (shadow maps, post passes), and the view of the scene alone. */
  measure(): { calls: number; tris: number; viewCalls: number; viewTris: number; programs: number; geometries: number; textures: number };
  errors: string[];
}

export class DebugSystem implements System {
  readonly name = 'debug';
  private overlay: HTMLElement | null = null;
  private show = false;

  init(game: Game) {
    const g = game as GameImpl;
    const errors: string[] = [];
    window.addEventListener('error', (e) => errors.push(String(e.message)));
    window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
    const api: DebugApi = {
      game, ready: false, errors,
      step: (n) => game.stepManually(n),
      render: () => { if (game.renderOverride) game.renderOverride(); else game.renderer.render(game.scene, game.camera); },
      tp: (x, y, z, yawDeg, pitchDeg) => {
        game.player.teleport({ x, y, z }, yawDeg === undefined ? undefined : (yawDeg * Math.PI) / 180);
        if (pitchDeg !== undefined) game.player.pitch = (pitchDeg * Math.PI) / 180;
      },
      time: (hour, day) => game.clock.set(day ?? game.clock.day, hour),
      press: (a, steps = 2) => { game.input.setVirtual(a, true); game.stepManually(steps); game.input.setVirtual(a, false); game.stepManually(1); },
      hold: (a, down) => game.input.setVirtual(a, down),
      look: (yawDeg, pitchDeg) => game.input.addVirtualLook((yawDeg * Math.PI) / 180, (pitchDeg * Math.PI) / 180),
      measure: () => {
        const r = game.renderer, info = r.info, auto = info.autoReset, shadows = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate;
        info.autoReset = false; info.reset();
        api.render();
        const { calls, triangles } = info.render;
        info.reset();
        r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
        r.render(game.scene, game.camera);
        const view = { viewCalls: info.render.calls, viewTris: info.render.triangles };
        r.shadowMap.autoUpdate = shadows; r.shadowMap.needsUpdate = need; info.autoReset = auto;
        return { calls, tris: triangles, ...view, programs: info.programs?.length ?? 0, geometries: info.memory.geometries, textures: info.memory.textures };
      },
      state: () => ({
        tick: game.tick, hour: game.clock.hour, day: game.clock.day,
        player: {
          position: { ...game.player.position }, velocity: { ...game.player.velocity },
          yaw: game.player.yaw, pitch: game.player.pitch, mode: game.player.mode,
          grounded: game.player.grounded, health: game.player.health, stamina: game.player.stamina,
          mount: game.player.mount, boat: game.player.boat,
        },
        district: game.city.districtAt(game.player.position.x, game.player.position.z),
        heat: game.heat.level, grains: game.wallet.grains,
        job: game.jobs.active?.id ?? null, objective: game.jobs.active?.objective ?? null,
        npcs: game.npcs.all.length, active: game.npcs.all.filter((n) => n.active).length,
        found: game.codex.found.length, held: game.props.held?.kind ?? null,
        prompt: game.interact.current?.prompt() ?? null,
        frameMs: g.frameMs, cost: Object.fromEntries(g.cost),
        draw: { calls: game.renderer.info.render.calls, tris: game.renderer.info.render.triangles },
        errors,
      }),
    };
    (window as any).__ur = api;
    this.overlay = document.getElementById('debug');
    window.addEventListener('keydown', (e) => { if (e.code === 'F3') { this.show = !this.show; e.preventDefault(); if (this.overlay) this.overlay.style.display = this.show ? 'block' : 'none'; } });
    this.game = game;
  }
  private game!: Game;
  private acc = 0;

  update(dt: number) {
    if (!this.show || !this.overlay) return;
    this.acc += dt;
    if (this.acc < 0.25) return;
    this.acc = 0;
    const g = this.game as GameImpl, p = g.player.position, i = g.renderer.info.render, f = g.look.perf?.();
    const cost = [...g.cost].filter(([, v]) => v > 0.05).map(([k, v]) => `${k} ${v.toFixed(2)}`).join('  ');
    this.overlay.textContent =
      (f ? `${f.fps.toFixed(0)} fps  p95 ${f.p95.toFixed(1)} ms  worst ${f.worst.toFixed(0)} ms  ${f.tier}  ×${f.scale.toFixed(2)} ${f.pixels.join('×')}  calls ${f.calls}  tris ${(f.triangles / 1000).toFixed(0)}k  programs ${f.programs}${f.waiting ? ` (+${f.waiting})` : ''}\n${f.gpu}\n` :
      `${(1000 / g.frameMs).toFixed(0)} fps  ${g.frameMs.toFixed(1)} ms  calls ${i.calls}  tris ${(i.triangles / 1000).toFixed(0)}k\n`) +
      `pos ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}  yaw ${((g.player.yaw * 180) / Math.PI).toFixed(0)}  ${g.player.mode}  ${g.city.districtAt(p.x, p.z) ?? '-'}\n` +
      `day ${g.clock.day} ${g.clock.hour.toFixed(2)}h  heat ${g.heat.level}  npcs ${g.npcs.all.filter((n) => n.active).length}/${g.npcs.all.length}\n${cost}`;
  }
}
