import * as THREE from 'three';
import type { AudioApi, Building, Game, GameEvents, Looks, System, Vec3 } from '../core/api';
import { hash32, rng } from '../core/rng';
import { alight, Ambience, sellerCry, siteSound, type Scene } from './ambience';
import { clamp } from './dsp';
import { Mixer } from './mixer';
import { Music, tensionOf } from './music';
import { ALIAS, RECIPES } from './recipes';
import { NEAR_RADIUS, nearestWater, placeOf, SpeechDedupe } from './spatial';

const BREAK: Record<string, string> = {
  storage_jar: 'jar_smash', jar: 'pot_break', pot: 'pot_break', bowl: 'pot_break', beer_jug: 'pot_break', lamp: 'pot_break', tablet: 'pot_break',
  crate: 'door', stool: 'mallet', table: 'door', chicken_cage: 'wings', brick: 'pick', quern: 'pick', stone: 'pick', basket: 'cloth', sack: 'thud',
};
export const breakSound = (kind: string) => BREAK[kind] ?? 'drop';
/** Syllables for a line of speech: longer lines, longer babble, in three sizes. */
export const syllables = (text: string | undefined) => (text === undefined ? 5 : text.length < 18 ? 3 : text.length < 45 ? 5 : 8);

/** Sound is wanted unless a tool or an automatic browser is driving the page (?audio=1 insists). */
export function wantsAudio(search: string, webdriver: boolean): boolean {
  const q = new URLSearchParams(search);
  return q.has('audio') ? q.get('audio') !== '0' : !q.has('tool') && !webdriver;
}

export class AudioSystem implements System, AudioApi {
  readonly name = 'audio';
  private game!: Game;
  /** Null until the first click or key, and for ever where there is no sound. */
  mix: Mixer | null = null;
  private ctx: AudioContext | null = null;
  private amb: Ambience | null = null;
  private music: Music | null = null;
  private scene: Scene | null = null;
  private senseAt = 0;
  private master = 0.8;
  private told: number | null = null;
  private heat = 0;
  private spoken = new SpeechDedupe();
  private lines: { npc: number; text: string }[] = [];
  private off: (() => void)[] = [];
  private static: Pick<Scene, 'sites' | 'sellers'> & { fires: { id: string; what?: string; /** In a house court: heard only close by. */ walled: boolean; at: Vec3 }[]; schools: Vec3[]; quays: Vec3[] } | null = null;
  private f = new THREE.Vector3(); private u = new THREE.Vector3(); private p = new THREE.Vector3(); private q = new THREE.Quaternion();
  private rand = rng(hash32('audio-live'));

  init(game: Game) {
    this.game = game;
    game.audio = this;
    this.master = game.settings.volume;
    this.listen();
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined' || !wantsAudio(location.search, navigator.webdriver)) return;
    const wake = () => { this.start(); if (this.ctx?.state === 'running') stop(); };
    const kinds = ['pointerdown', 'keydown', 'touchend'] as const;
    const stop = () => kinds.forEach((k) => window.removeEventListener(k, wake, true));
    kinds.forEach((k) => window.addEventListener(k, wake, true));
    const hide = () => { if (!this.ctx) return; void (document.hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); };
    document.addEventListener('visibilitychange', hide);
    this.off.push(stop, () => document.removeEventListener('visibilitychange', hide));
  }

  private start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {}); return; }
    try {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx = ctx;
      const mix = new Mixer(ctx, { worker: true, rand: this.rand });
      mix.master.gain.value = this.master;
      mix.occluded = (p) => this.blocked(p);
      this.amb = new Ambience(mix, this.rand); this.music = new Music(mix, this.rand);
      mix.bank.wantAll();
      void mix.bank.loadFiles(import.meta.env.BASE_URL + 'audio/');
      void ctx.resume().catch(() => {});
      this.mix = mix;
    } catch (e) { console.warn('[audio] no sound:', e); this.mix = null; }
  }
  private blocked(p: Vec3): boolean {
    try {
      const e = this.p, dx = p.x - e.x, dy = p.y + 0.4 - e.y, dz = p.z - e.z, d = Math.hypot(dx, dy, dz);
      if (d < 1 || d > 70) return false;
      const h = this.game.physics.raycast(e, { x: dx / d, y: dy / d, z: dz / d }, d - 0.7, 1);
      return !!h;
    } catch { return false; }
  }

  // ── AudioApi ──
  play(name: string, opts: { at?: Vec3; volume?: number; pitch?: number } = {}) { this.mix?.play(name, opts); }
  setMaster(volume: number) { if (!Number.isFinite(volume)) return; this.master = clamp(volume, 0, 1); this.mix?.setMaster(this.master); }
  setTension(t: number) { if (Number.isFinite(t)) this.told = clamp(t, 0, 1); }
  voice(at: Vec3, looks: Pick<Looks, 'sex' | 'age'>, shout = false, opts: { id?: number; text?: string } = {}) {
    const mix = this.mix; if (!mix || !at) return;
    if (!this.spoken.claim(mix.ctx.currentTime, at.x, at.z, opts.id)) return;
    const sex = looks?.sex === 'f' ? 'f' : 'm', age = looks?.age ?? 'adult';
    // One person always has the same pitch when we know who it is.
    const own = opts.id === undefined ? this.rand() : hash32('voice', opts.id) / 4294967296;
    mix.speak({ sex, age, shout, syl: syllables(opts.text), take: this.rand.int(0, 2) }, { x: at.x, y: at.y + (at.y - this.p.y < -1 ? 1.5 : 0), z: at.z }, 0.9 + 0.22 * own);
  }

  /** For the debug console and tools. */
  status() {
    const m = this.mix;
    return { state: this.ctx?.state ?? 'none', live: m?.live ?? 0, played: m?.played ?? 0, ready: m?.bank.size ?? 0, beds: m?.bedLevels() ?? {}, place: this.scene?.place ?? null, sites: this.scene?.sites.map((s) => s.sound) ?? [], tension: this.tension };
  }
  private get tension() { return this.told ?? tensionOf(this.heat); }

  // ── events ──
  private listen() {
    const g = this.game, on = <K extends keyof GameEvents>(k: K, fn: (e: GameEvents[K]) => void) => this.off.push(g.events.on(k, fn));
    const npcAt = (id: number): Vec3 | undefined => { const p = g.npcs.get(id)?.position; return p && { x: p.x, y: p.y + 1.2, z: p.z }; };
    const me = (): Vec3 => { const p = g.player.position; return { x: p.x, y: p.y + 0.8, z: p.z }; };
    on('footstep', (e) => {
      if (!Number.isFinite(e.loud)) return;
      const v = 0.45 + 0.75 * clamp(e.loud, 0, 1.6);
      this.play('footstep_' + e.surface, { at: e.at, volume: v, pitch: 1.04 - 0.08 * clamp(e.loud, 0, 1) });
    });
    on('prop-broken', (e) => this.play(breakSound(e.kind), { at: e.at }));
    on('prop-taken', (e) => this.play('grab', { at: e.at }));
    on('npc-struck', (e) => { const at = npcAt(e.npc); this.play('punch', { at }); this.play('grunt', { at, pitch: this.sexPitch(e.npc) }); });
    on('npc-shoved', (e) => { const at = npcAt(e.npc); this.play('thud', { at, volume: 0.7 }); this.play('cloth', { at }); this.play('grunt', { at, volume: 0.8, pitch: this.sexPitch(e.npc) }); });
    on('npc-down', (e) => this.play('land', { at: npcAt(e.npc) }));
    on('npc-spoke', (e) => { if (this.mix && this.lines.length < 12) this.lines.push({ npc: e.npc, text: e.text }); });
    on('crime-witnessed', (e) => {
      const at = npcAt(e.witness), m = this.mix; if (!at || !m) return;
      if ((e.kind === 'theft' || e.kind === 'animal_theft' || e.kind === 'boat_theft') && this.spoken.claim(m.ctx.currentTime, at.x, at.z, e.witness)) m.play('cry_thief', { at, pitch: this.sexPitch(e.witness) });
    });
    on('animal-mounted', (e) => { const at = me(); this.play('cloth', { at }); if (g.animals.all.find((a) => a.id === e.animal)?.kind === 'donkey' && this.rand.chance(0.6)) this.play('donkey_bray', { at, volume: 0.7 }); });
    on('animal-dismounted', () => this.play('land', { at: me(), volume: 0.5 }));
    on('boat-boarded', () => { this.play('wood_creak', { at: me() }); this.play('splash', { at: me(), volume: 0.5 }); });
    on('boat-left', () => this.play('wood_creak', { at: me() }));
    on('discovered', () => this.play('discover'));
    on('job-started', () => this.play('job_start'));
    on('job-step', () => this.play('ui_open'));
    on('job-completed', () => this.play('job_done'));
    on('job-failed', () => this.play('job_fail'));
    on('silver-changed', (e) => { if (e.delta) this.play('coins', { volume: clamp(0.5 + Math.log10(Math.abs(e.delta) + 1) * 0.2, 0.5, 1.2) }); });
    on('heat-changed', (e) => {
      this.heat = e.level;
      if (e.level === 0) this.told = null;
      if (e.level > e.previous) this.play('heat_up');
      if (e.level >= 3 && e.previous < 3) this.play('horn', { at: this.nearestGate() });
    });
    on('player-arrested', () => { this.told = null; this.play('arrest'); });
    on('player-down', () => this.play('land'));
    // A `noise` whose kind is one of our words is heard as well as noticed.
    on('noise', (e) => { const k = e.kind; if (Object.hasOwn(RECIPES, k) ? !RECIPES[k]!.loop && !k.startsWith('footstep') : Object.hasOwn(ALIAS, k) && k !== 'footstep' && k !== 'step') this.play(k, { at: e.at }); });
    on('paused', (e) => this.play(e.paused ? 'ui_open' : 'ui_close'));
    on('settings-changed', () => this.setMaster(g.settings.volume));
  }
  private sexPitch(id: number) { return this.game.npcs.get(id)?.looks?.sex === 'f' ? 1.35 : 1; }
  private nearestGate(): Vec3 {
    const p = this.game.player.position; let best: Vec3 = { x: 0, y: 15, z: 0 }, bd = Infinity;
    for (const g of this.game.city.plan?.wall?.gates ?? []) { const d = Math.hypot(g.x - p.x, g.z - p.z); if (d < bd) { bd = d; best = { x: g.x, y: 8, z: g.z }; } }
    return best;
  }

  // ── each frame ──
  update(dt: number) {
    const mix = this.mix, g = this.game; if (!mix || this.ctx?.state !== 'running') { this.lines.length = 0; return; }
    const cam = g.camera; cam.updateMatrixWorld();
    cam.getWorldPosition(this.p); cam.getWorldQuaternion(this.q);
    this.f.set(0, 0, -1).applyQuaternion(this.q); this.u.set(0, 1, 0).applyQuaternion(this.q);
    mix.listener(this.p, this.f, this.u);
    const quiet = g.paused, mv = clamp(g.settings.music ?? 0.8, 0, 1);
    // Under a chase the town falls back a little.
    mix.setBus('ambience', quiet ? 0.15 : 0.75 - 0.22 * this.tension); mix.setBus('voice', quiet ? 0 : 1); mix.setBus('music', quiet ? mv * 0.3 : mv);
    mix.bank.pump();
    // Look about twice a second, and at once after a leap (a teleport, a respawn).
    const now = mix.ctx.currentTime, e = this.scene?.ear;
    if (now >= this.senseAt || !e || Math.hypot(e.x - this.p.x, e.z - this.p.z) > 15) { this.senseAt = now + 0.5; try { this.scene = this.sense(); } catch (e) { if (!this.warned) { this.warned = true; console.warn('[audio] cannot read the scene', e); } } }
    this.speakLines();
    if (!quiet) {
      if (this.scene) { this.scene.ear.x = this.p.x; this.scene.ear.y = this.p.y; this.scene.ear.z = this.p.z; this.amb!.update(dt, this.scene); }
      this.music!.update(dt, g.clock.hour, this.scene?.kind === 'precinct', this.tension);
    }
    mix.update();
  }
  private warned = false;
  /** Lines nobody voiced through `voice` by the end of the frame are voiced here. */
  private speakLines() {
    for (const l of this.lines) {
      const n = this.game.npcs.get(l.npc); if (!n) continue;
      this.voice({ x: n.position.x, y: n.position.y + 1.5, z: n.position.z }, n.looks, /!\s*$/.test(l.text), { id: l.npc, text: l.text });
    }
    this.lines.length = 0;
  }

  private sense(): Scene {
    const g = this.game, { x, y, z } = this.p, city = g.city, plan = city.plan;
    const st = (this.static ??= this.survey());
    const near = city.buildingsNear(x, z, NEAR_RADIUS) ?? [], place = placeOf(x, y, z, near);
    const within = <T extends { at: Vec3 }>(l: T[], r: number, n: number) => l.map((s) => ({ s, d: Math.hypot(s.at.x - x, s.at.z - z) })).filter((e) => e.d < r).sort((a, b) => a.d - b.d).slice(0, n).map((e) => e.s);
    const pts = (l: Vec3[], r: number, n: number) => within(l.map((at) => ({ at })), r, n).map((e) => e.at);
    const id = city.districtAt(x, z), kind = plan.districts?.find((d) => d.id === id)?.kind ?? null, bodies = plan.water ?? [];
    const w = nearestWater(x, z, bodies, ['river', 'canal', 'harbour', 'pool']), m = nearestWater(x, z, bodies, ['marsh']);
    const people = g.npcs.near(this.p, 25) ?? [], anyNpc = (g.npcs.all?.length ?? 0) > 0;
    const zig = city.landmark?.('ziggurat');
    return {
      ear: { x, y, z }, hour: g.clock.hour, place, kind, up: Math.max(0, y - 1.6 - city.heightAt(x, z)),
      crowd: people.filter((n) => n.state !== 'sleeping').length,
      water: w && w.d < 130 ? { at: w, d: w.d, river: w.body.kind === 'river' } : null, marsh: m && m.d < 90 ? { at: m, d: m.d } : null,
      sites: within(st.sites, 80, 4), fires: pts(st.fires.filter((f) => Math.hypot(f.at.x - x, f.at.z - z) < (f.walled ? 9 : 24) && alight(f.what, f.id, g.clock.hour)).map((f) => f.at), 24, 2),
      // A cry needs a seller behind it.
      sellers: within(st.sellers, 70, 6).filter((s) => anyNpc && g.npcs.near(s.at, 4, (n) => n.role === 'vendor' || n.role === 'alewife' || n.role === 'fisher').length > 0),
      houses: near.filter((b: Building) => (b.kind === 'house' || b.kind === 'big_house') && !b.ruined).map((b) => ({ x: b.x, y: b.baseY + 1.2, z: b.z })),
      schools: pts(st.schools, 55, 2), quays: pts(st.quays, 130, 4),
      animals: (g.animals.near(this.p, 60) ?? []).slice(0, 24).map((a) => ({ kind: a.kind, at: { x: a.position.x, y: a.position.y + 0.8, z: a.position.z } })),
      temple: { x: zig?.x ?? 0, y: 15, z: zig?.z ?? 0 }, tension: this.tension,
    };
  }
  /** What the plan holds that sounds; it does not change, so read it once. */
  private survey() {
    const c = this.game.city, at = (a: { x: number; y: number; z: number }) => ({ x: a.x, y: a.y + 0.8, z: a.z });
    const sites: Scene['sites'] = [], sellers: Scene['sellers'] = [];
    const kindOf = (i: number | undefined) => (i === undefined ? undefined : c.plan.buildings?.[i]?.kind);
    for (const a of [...(c.anchors('work') ?? []), ...(c.anchors('prop_cluster') ?? []).filter((a) => /quern|loom/.test(a.what ?? '')), ...(c.anchors('stall') ?? []).filter((a) => a.what === 'copper')]) {
      const sound = siteSound(a.what) ?? (a.kind === 'work' && kindOf(a.building) === 'workshop' ? 'mallet' : null);
      if (sound) sites.push({ id: a.id, sound, at: at(a) });
    }
    for (const a of c.anchors('stall') ?? []) { const sound = sellerCry(a.what); if (sound) sellers.push({ sound, at: at(a) }); }
    return {
      sites, sellers, fires: [...(c.anchors('fire') ?? []), ...(c.anchors('oven') ?? [])].map((a) => ({ id: a.id, what: a.what, walled: a.what === 'court', at: at(a) })),
      quays: (c.anchors('mooring') ?? []).filter((a) => !a.what || /cargo/.test(a.what)).map(at),
      schools: (c.plan.buildings ?? []).filter((b) => b.kind === 'school').map((b) => ({ x: b.x, y: b.baseY + 1.2, z: b.z })),
    };
  }

  dispose() { for (const f of this.off) f(); this.off = []; this.mix?.dispose(); this.mix = null; void this.ctx?.close().catch(() => {}); this.ctx = null; }
}
