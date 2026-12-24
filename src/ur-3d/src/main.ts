import { GameImpl } from './core/game';
import { installStubs } from './core/stubs';
import { Physics, initRapier } from './physics/world';
import { BlockoutCity, BlockoutPlayer } from './core/blockout';
import { DebugSystem } from './debug/debug';
import { Boot } from './boot';
import type { System } from './core/api';

/**
 * Boot (docs/v2/architecture.md "Boot order").
 *
 * Every module directory has an `index.ts` exporting
 *     export const order: number;                       // boot position, see ORDER below
 *     export function createSystems(): System[];        // its systems, in order
 * and is discovered here; no module edits this file. Slots without a real system keep a
 * stub. Tools can leave modules out: `?skip=npc,audio` or `?only=city,render`.
 *
 * ORDER: content 10, render 15 (forced), city 20, houses 22, monuments 24, scenery 26, audio 40, ui 50, player 60, props 70, npc 80,
 *        animals 90, boats 100, play 110, pursuits 115, happenings 118, jobs 120, talk 122, prose 125, telemetry 130.
 */
interface ModuleIndex { order: number; createSystems(): System[] }

async function main() {
  const canvas = document.getElementById('view') as HTMLCanvasElement;
  const loading = document.getElementById('loading')!;
  const params = new URLSearchParams(location.search), tool = params.has('tool');
  const boot = new Boot();
  const skip = new Set((params.get('skip') ?? '').split(',').filter(Boolean));
  const only = params.get('only') ? new Set(params.get('only')!.split(',')) : null;

  await boot.begin('engine', !tool);
  await initRapier();
  const game = new GameImpl(canvas, Number(params.get('seed') ?? 1740));
  installStubs(game);

  const found = import.meta.glob<ModuleIndex>('./*/index.ts', { eager: true });
  const modules = Object.entries(found)
    .map(([path, m]) => ({ name: path.split('/')[1]!, m }))
    .filter(({ name, m }) => typeof m.createSystems === 'function' && !skip.has(name) && (!only || only.has(name)))
    // The look (materials) must exist before anything builds geometry, whatever render declares.
    .map((e) => ({ ...e, at: e.name === 'render' ? 15 : e.m.order }))
    .sort((a, b) => a.at - b.at);

  const systems: System[] = [new Physics()];
  for (const { m } of modules) systems.push(...m.createSystems());
  const has = (name: string) => systems.some((s) => s.name === name);
  // Stand-ins when the real module is absent or skipped.
  if (!has('city')) systems.splice(1, 0, new BlockoutCity());
  if (!has('player')) systems.push(new BlockoutPlayer());
  systems.push(new DebugSystem());
  game.add(...systems);

  // The page paints between one system and the next: the bar moves, and the browser does not call it dead.
  const warm = tool ? [] : ['shaders', 'light', 'measure'];
  boot.expect(['engine', ...systems.map((x) => x.name), ...warm]);
  await game.init((name) => (name === 'ready' ? boot.end() : boot.begin(name, !tool)));
  // Have the first view's shaders made behind the loading screen, or the first seconds of play hitch.
  if (!tool) {
    let phase = 'shaders'; await boot.begin(phase);
    try { await game.look.prewarm?.((done, now) => { if (now !== phase) void boot.begin((phase = now), false); else boot.part(done); }); } catch (e) { console.warn('[prewarm]', e); }
  }
  canvas.addEventListener('click', () => { if (!game.ui.modal) game.input.requestLock(); });
  boot.finish();
  if (tool) loading.remove();
  else { loading.style.opacity = '0'; setTimeout(() => loading.remove(), 900); }
  if (!tool) game.start();
  Object.assign((window as any).__ur, { bootTimes: boot.times, ready: true });
}

main().catch((e) => {
  console.error(e);
  const el = document.getElementById('loading-step');
  if (el) el.textContent = 'Could not start: ' + (e?.message ?? e);
  document.getElementById('loading-slow')?.classList.add('on');
  (window as any).__bootError = String(e?.stack ?? e);
});
