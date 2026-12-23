import type { Vec3 } from '../core/api';
import { Bank } from './bank';
import { clamp } from './dsp';
import { ALIAS, RECIPES, type Bus, type SpeechKey } from './recipes';
import { airCutoff, attenuation, pickVoice, RateLimit } from './spatial';

export interface PlayOpts { at?: Vec3; volume?: number; pitch?: number; /** Context time to start at. */ when?: number; /** Cut off after this many seconds, with a short fall. */ length?: number; prio?: number }
interface Slot {
  gain: GainNode; lp: BiquadFilterNode; pan: PannerNode; bus: Bus | null;
  src: AudioBufferSourceNode | null; env: GainNode | null;
  busy: boolean; prio: number; /** Current distance gain × volume. */ gainNow: number; vol: number; at: Vec3 | null; near: number; far: number; blocked: boolean;
}
/** A looping bed whose level is steered; its source runs only while it can be heard. */
export interface Bed { name: string; gain: GainNode; filter: BiquadFilterNode | null; pan: PannerNode | null; src: AudioBufferSourceNode | null; target: number; quietSince: number }

const SLOTS = 28;
const BUSES: Bus[] = ['ambience', 'sfx', 'voice', 'music'];

/**
 * The graph: fixed voices (gain → low-pass → panner) and beds → four buses → master → limiter,
 * with a send from the first three buses to one short reverberation. Only buffer sources and
 * their envelopes are made per sound, and they are disconnected when they end.
 * Works on any BaseAudioContext, so tools can render it offline.
 */
export class Mixer {
  readonly bank: Bank;
  readonly master: GainNode;
  readonly bus: Record<Bus, GainNode>;
  readonly limiter: DynamicsCompressorNode;
  private wet: GainNode;
  private slots: Slot[] = [];
  private beds = new Map<string, Bed>();
  private rate = new RateLimit();
  private ear: Vec3 = { x: 0, y: 0, z: 0 };
  private busLevel: Record<Bus, number> = { ambience: 0.75, sfx: 1, voice: 1, music: 0.8 };
  /** True if a wall stands between the ear and a point (set by the system; optional). */
  occluded: ((p: Vec3) => boolean) | null = null;
  /** Source nodes alive now, for leak checks. */
  live = 0;
  played = 0;

  constructor(readonly ctx: BaseAudioContext, opts: { worker?: boolean; rand?: () => number } = {}) {
    this.rand = opts.rand ?? Math.random;
    this.bank = new Bank(ctx, opts.worker ?? false);
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -9; this.limiter.knee.value = 6; this.limiter.ratio.value = 14; this.limiter.attack.value = 0.003; this.limiter.release.value = 0.18;
    this.master = ctx.createGain();
    // Peaks faster than the limiter's attack are rounded off, so the output cannot exceed 0.94.
    const round = ctx.createWaveShaper(), curve = new Float32Array(1025);
    for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.24 * Math.sin(((a - 0.7) / 0.3) * (Math.PI / 2))); }
    round.curve = curve;
    this.master.connect(this.limiter); this.limiter.connect(round); round.connect(ctx.destination);
    this.wet = ctx.createGain(); this.wet.gain.value = 0.1;
    const rev = ctx.createConvolver(); rev.normalize = true; rev.buffer = this.impulse();
    this.wet.connect(rev); rev.connect(this.master);
    this.bus = {} as Record<Bus, GainNode>;
    for (const b of BUSES) {
      const g = ctx.createGain(); g.gain.value = this.busLevel[b]; g.connect(this.master); this.bus[b] = g;
      if (b === 'sfx' || b === 'voice') g.connect(this.wet);
      if (b === 'ambience') { const s = ctx.createGain(); s.gain.value = 0.3; g.connect(s); s.connect(this.wet); }
    }
    for (let i = 0; i < SLOTS; i++) {
      const gain = ctx.createGain(), lp = ctx.createBiquadFilter(), pan = this.panner();
      lp.type = 'lowpass'; lp.Q.value = 0.3; gain.connect(lp); lp.connect(pan);
      this.slots.push({ gain, lp, pan, bus: null, src: null, env: null, busy: false, prio: 0, gainNow: 0, vol: 1, at: null, near: 1, far: 1, blocked: false });
    }
  }
  private rand: () => number;

  private panner(): PannerNode {
    const p = this.ctx.createPanner();
    // Direction only: the distance curve is ours (spatial.ts), kept up to date while a sound plays.
    p.panningModel = 'equalpower'; p.distanceModel = 'linear'; p.rolloffFactor = 0;
    return p;
  }
  /** Mud walls: a few early slaps, then a short, dull tail. */
  private impulse(): AudioBuffer {
    const sr = this.ctx.sampleRate, n = Math.floor(sr * 0.75), b = this.ctx.createBuffer(2, n, sr);
    let s = 12345; const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296) * 2 - 1;
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, k = 0.55 * Math.exp(-3 * t) + 0.05; lp += (rnd() - lp) * k; d[i] = lp * Math.exp(-t / 0.13) * Math.min(1, t / 0.012); }
      for (const [t, g] of [[0.011, 0.6], [0.019, -0.5], [0.031, 0.4], [0.047, 0.28]] as const) d[Math.floor((t + c * 0.0023) * sr)]! += g;
    }
    return b;
  }

  private ramp(p: AudioParam, v: number, tau: number) { p.setTargetAtTime(v, this.ctx.currentTime, tau); }
  setMaster(v: number) { this.ramp(this.master.gain, Number.isFinite(v) ? clamp(v, 0, 1.5) : 0.8, 0.03); }
  setBus(b: Bus, v: number, tau = 0.15) { if (Math.abs(v - this.busLevel[b]) < 0.003) return; this.busLevel[b] = v; this.ramp(this.bus[b].gain, v, tau); }
  setWet(v: number) { this.ramp(this.wet.gain, v, 0.35); }

  listener(p: Vec3, f: Vec3, u: Vec3) {
    this.ear = { x: p.x, y: p.y, z: p.z };
    const l = this.ctx.listener, vals = [p.x, p.y, p.z, f.x, f.y, f.z, u.x, u.y, u.z];
    if (!vals.every(Number.isFinite)) return;
    if (l.positionX) {
      const ps = [l.positionX, l.positionY, l.positionZ, l.forwardX, l.forwardY, l.forwardZ, l.upX, l.upY, l.upZ];
      for (let i = 0; i < 9; i++) ps[i]!.value = vals[i]!;
    } else { // Firefox
      l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
    }
  }
  private place(p: PannerNode, at: Vec3 | null) {
    // No place: straight ahead of the ear is not constant, so sit on the ear itself.
    const q = at ?? this.ear;
    if (p.positionX) { p.positionX.value = q.x; p.positionY.value = q.y; p.positionZ.value = q.z; } else p.setPosition(q.x, q.y, q.z);
  }
  private dist(at: Vec3) { return Math.hypot(at.x - this.ear.x, at.y - this.ear.y, at.z - this.ear.z); }

  /** Play a sound by name. Returns true if it was started. */
  play(name: string, o: PlayOpts = {}): boolean {
    const n = Object.hasOwn(RECIPES, name) ? name : Object.hasOwn(ALIAS, name) ? ALIAS[name]! : null;
    if (!n) return false;
    const q = RECIPES[n]!, now = this.ctx.currentTime;
    if (q.loop) return false;
    if (o.at && !(attenuation(this.dist(o.at), q.near, q.far) > 0.004)) return false;
    if (q.gap && !this.rate.allow(n, now, q.gap)) return false;
    const b = this.bank.get(n, Math.floor(this.rand() * this.bank.takes(n)));
    return !!b && this.start(b, q.bus, o, q.near, q.far, o.prio ?? q.prio, 1 + (this.rand() * 2 - 1) * q.jitter);
  }
  speak(k: SpeechKey, at: Vec3, pitch = 1, volume = 1): boolean {
    const near = k.shout ? 5 : 2.2, far = k.shout ? 70 : 24;
    if (!(attenuation(this.dist(at), near, far) > 0.004)) return false;
    return this.start(this.bank.speech(k), 'voice', { at, volume }, near, far, k.shout ? 6 : 4, pitch);
  }

  private start(b: AudioBuffer, bus: Bus, o: PlayOpts, near: number, far: number, prio: number, jitter: number): boolean {
    const ctx = this.ctx, now = ctx.currentTime, vol = clamp(Number.isFinite(o.volume) ? o.volume! : 1, 0, 3);
    if (o.at && !(Number.isFinite(o.at.x) && Number.isFinite(o.at.y) && Number.isFinite(o.at.z))) return false;
    const d = o.at ? this.dist(o.at) : 0, g = vol * (o.at ? attenuation(d, near, far) : 1);
    if (g < 0.002) return false;
    const i = pickVoice(this.slots, prio, g); if (i < 0) return false;
    const s = this.slots[i]!;
    if (s.src) this.cut(s, now);
    const blocked = !!o.at && d > 3 && bus !== 'ambience' && !!this.occluded?.(o.at);
    if (s.bus !== bus) { if (s.bus) s.pan.disconnect(); s.pan.connect(this.bus[bus]); s.bus = bus; }
    s.at = o.at ? { x: o.at.x, y: o.at.y, z: o.at.z } : null;
    Object.assign(s, { busy: true, prio, vol, near, far, blocked, gainNow: g });
    this.place(s.pan, s.at);
    s.lp.frequency.setValueAtTime(s.at ? airCutoff(d, blocked) : 20000, now);
    s.gain.gain.cancelScheduledValues(now); s.gain.gain.setValueAtTime(g * (blocked ? 0.6 : 1), now);
    const src = ctx.createBufferSource(), env = ctx.createGain();
    src.buffer = b; src.playbackRate.value = clamp((Number.isFinite(o.pitch) ? o.pitch! : 1) * jitter, 0.1, 6);
    src.connect(env); env.connect(s.gain);
    const at = Math.max(now, o.when ?? now);
    src.onended = () => { src.disconnect(); env.disconnect(); this.live--; if (s.src === src) { s.src = null; s.env = null; s.busy = false; s.at = null; } };
    src.start(at); this.live++; this.played++;
    if (o.length) { env.gain.setValueAtTime(1, at + o.length); env.gain.linearRampToValueAtTime(0, at + o.length + 0.12); src.stop(at + o.length + 0.13); }
    s.src = src; s.env = env;
    return true;
  }
  private cut(s: Slot, now: number) {
    const e = s.env!.gain; e.cancelScheduledValues(now); e.setValueAtTime(1, now); e.linearRampToValueAtTime(0, now + 0.012);
    try { s.src!.stop(now + 0.015); } catch { /* already stopped */ }
    s.src = null; s.env = null;
  }

  /** Steer a looping bed toward a level (0 = off). `at` places it; `cutoff` filters it. */
  bed(name: string, target: number, at?: Vec3 | null, cutoff?: number, key = name) {
    const now = this.ctx.currentTime, q = RECIPES[name]; if (!q?.loop) return;
    if (at) target *= attenuation(this.dist(at), q.near, q.far);
    let b = this.beds.get(key);
    if (!b) {
      if (target < 0.004) return;
      const gain = this.ctx.createGain(); gain.gain.value = 0;
      const filter = cutoff ? this.ctx.createBiquadFilter() : null, pan = at !== undefined ? this.panner() : null;
      let tail: AudioNode = gain;
      if (filter) { filter.type = 'lowpass'; filter.Q.value = 0.8; filter.frequency.value = cutoff!; tail.connect(filter); tail = filter; }
      if (pan) { tail.connect(pan); tail = pan; }
      tail.connect(this.bus[q.bus]);
      this.beds.set(key, (b = { name, gain, filter, pan, src: null, target: 0, quietSince: now }));
    }
    if (target > 0.004 && !b.src) {
      const buffer = this.bank.get(name, 0);
      if (buffer) {
        const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true; src.connect(b.gain); this.live++;
        src.onended = () => { src.disconnect(); this.live--; };
        src.start(now, this.rand() * buffer.duration); b.src = src;
      }
    }
    if (target > 0.004) b.quietSince = now;
    else if (b.src && now - b.quietSince > 5) { b.src.stop(); b.src = null; }
    if (Math.abs(target - b.target) > 0.002) { b.target = target; this.ramp(b.gain.gain, target, 0.6); }
    if (b.filter && cutoff) this.ramp(b.filter.frequency, cutoff, 0.4);
    if (b.pan && at) this.place(b.pan, at);
  }
  bedLevels(): Record<string, number> { return Object.fromEntries([...this.beds].filter(([, b]) => b.src).map(([k, b]) => [k, Math.round(b.target * 100) / 100])); }

  /** Keep playing sounds right as the listener moves. Once a frame. */
  update() {
    const now = this.ctx.currentTime;
    for (const s of this.slots) {
      if (!s.busy) continue;
      if (!s.at) { this.place(s.pan, null); continue; }
      const d = this.dist(s.at), g = s.vol * attenuation(d, s.near, s.far);
      if (Math.abs(g - s.gainNow) > 0.01) { s.gainNow = g; s.gain.gain.setTargetAtTime(g * (s.blocked ? 0.6 : 1), now, 0.05); s.lp.frequency.setTargetAtTime(airCutoff(d, s.blocked), now, 0.05); }
    }
  }
  dispose() {
    for (const s of this.slots) if (s.src) { try { s.src.stop(); } catch { /* ended */ } }
    for (const b of this.beds.values()) b.src?.stop();
    this.beds.clear(); this.bank.dispose(); this.master.disconnect();
  }
}
