import { Layer, type Game, type Mark, type Marker, type NpcId, type Vec3 } from '../core/api';
import { CLAMPED, SubtitleQueue, headingOf, markerAlpha, metres, pickSpoken, placeMarker, readingSeconds, relBearing, type Placed, type SubLine } from './logic';
import { GLYPH, glyphPath, glyphSvg, h, markSvg, rule, setStyle, setText, svg, type GlyphKind } from './dom';

const DEG = Math.PI / 180;
/** Degrees of the horizon shown on the compass strip. */
const SPAN = 120;
/** Distance beyond which the compass leaves a kind out (the map still has it). */
const COMPASS_RANGE: Partial<Record<Marker['kind'], number>> = { giver: 260, buyer: 260, place: 300, danger: 200, happening: 120, tavern: 140, game: 90, race: 160, view: 60 };
const COMPASS_ORDER: Marker['kind'][] = ['place', 'home', 'donkey', 'tavern', 'game', 'race', 'view', 'buyer', 'giver', 'happening', 'danger', 'waypoint', 'job', 'objective'];
const WORLD_ORDER = [...COMPASS_ORDER].reverse();
const SPEAR = 'M6 0C9.2 5 10.2 9 9.4 12.6L7.3 15.4V23H4.7V15.4L2.6 12.6C1.8 9 2.8 5 6 0Z';

export interface BannerSpec { title: string; sub?: string; seconds: number; lines?: { text: string; right?: string }[]; foot?: string; tone?: 'good' | 'bad' }
export type ToastKind = 'info' | 'good' | 'bad' | 'codex';
interface Toast { el: HTMLElement; until: number; text: string; dying: boolean }
interface Spoken { npc: NpcId; el: HTMLElement; until: number; hidden: boolean; lookAt: number; x: number; y: number; onScreen: boolean; dist: number }
interface WorldMark { el: HTMLElement; arrow: HTMLElement; label: HTMLElement; dist: HTMLElement; kind: Marker['kind'] }

/** Everything that lies over the view while the player is free to move (play.md §10). */
export class Hud {
  readonly el = h('div', 'hud');
  /** Above the black of a fade: banners and speech. */
  readonly over = h('div', 'over');
  readonly markers = new Map<string, Marker>();
  readonly subs = new SubtitleQueue();

  private compass = h('canvas', 'compass');
  private cg = this.compass.getContext('2d')!;
  private strip = document.createElement('canvas');
  private em = 0; private dpr = 1; private cw = 0; private ch = 0;
  private lastYaw = NaN; private lastX = NaN; private lastZ = NaN; private compassDirty = true; private lastCompassAt = 0; private lastCount = -1;
  private objectiveEl = h('div', 'goalline');
  private objectiveText: string | null = null;

  private worldEl = h('div', 'marks');
  private world = new Map<string, WorldMark>();
  private placed: Placed = { x: 0, y: 0, off: false, angle: 0 };

  private spokenEl = h('div', 'spoken');
  private spoken = new Map<NpcId, Spoken>();

  private reticle = h('div', 'reticle');
  private prompt = h('div', 'prompt');
  private promptKey = h('span', 'key');
  private promptKeyText = h('span', '', 'E');
  private promptText = h('span', 'what');
  private promptPrice = h('span', 'price');
  private promptHold = h('span', 'holdhint', 'hold');
  private ring: SVGSVGElement;

  private subsEl = h('div', 'subs');
  private subEls = new Map<number, HTMLElement>();
  private subsSeen: readonly SubLine[] | null = null;
  private toastsEl = h('div', 'toasts');
  private toasts: Toast[] = [];

  private heatEl = h('div', 'heat');
  private spears: SVGSVGElement[] = [];
  private arc: SVGSVGElement;
  private heatLevel = -1;

  private vitals = h('div', 'vitals');
  private healthFill = h('i'); private staminaFill = h('i');
  private healthBar = h('div', 'bar health', this.healthFill);
  private staminaBar = h('div', 'bar stamina', this.staminaFill);
  private vignette = h('div', 'vignette');
  private pulse = h('div', 'lowhealth');
  private lastHealth = NaN; private hurt = 0;

  private bannerEl = h('div', 'banner');
  private banners: BannerSpec[] = [];
  private bannerUntil = 0; private bannerNow: BannerSpec | null = null; private bannerGap = 0;
  private whisperEl = h('div', 'whisper');
  private whisperUntil = 0;
  private hint = h('div', 'lockhint', 'Click to look around');

  constructor(private game: Game) {
    this.ring = svg('0 0 40 40', '<rect x="2" y="2" width="36" height="36" rx="7" pathLength="100"/>', 'ring');
    this.promptKey.append(this.promptKeyText, this.ring);
    this.prompt.append(this.promptKey, this.promptHold, this.promptText, this.promptPrice);
    for (let i = 0; i < 5; i++) {
      const s = svg('0 0 12 23', `<path d="${SPEAR}"/>`, 'spear');
      this.spears.push(s); this.heatEl.append(s);
    }
    this.arc = svg('0 0 100 12', '<path class="track" d="M2 2Q50 14 98 2" pathLength="100"/><path class="run" d="M2 2Q50 14 98 2" pathLength="100"/>', 'arc');
    this.heatEl.append(this.arc);
    this.vitals.append(this.healthBar, this.staminaBar);
    this.el.append(this.vignette, this.pulse, this.spokenEl, this.worldEl, h('div', 'top', this.compass, this.objectiveEl),
      this.reticle, this.prompt, this.heatEl, this.vitals, this.toastsEl, this.whisperEl, this.hint, this.tipEl);
    this.over.append(this.subsEl, this.bannerEl);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    void document.fonts?.ready.then(() => this.resize());
  }

  // ───────────── api ─────────────

  subtitle(speaker: string, text: string, seconds: number | undefined, now: number) { this.subs.push(speaker, text, seconds ?? readingSeconds(text), now); }

  /** A line of the street over the head of him who says it. */
  overhead(npc: NpcId, speaker: string, text: string, seconds: number | undefined, now: number) {
    this.spoken.get(npc)?.el.remove();
    const el = h('div', 'over-head', h('b', '', speaker), h('span', '', text));
    el.style.opacity = '0'; this.spokenEl.append(el);
    this.spoken.set(npc, { npc, el, until: now + (seconds ?? readingSeconds(text)), hidden: true, lookAt: -1, x: 0, y: 0, onScreen: false, dist: Infinity });
  }
  private simNow = 0;
  private paintSpoken(playing: boolean) {
    const g = this.game, eye = g.player.eye, W = window.innerWidth, H = window.innerHeight, cam = g.camera, v = cam.matrixWorldInverse.elements, pr = cam.projectionMatrix.elements;
    for (const [id, s] of this.spoken) {
      const n = g.npcs.get(id);
      if (!n || this.simNow >= s.until) { this.spoken.delete(id); s.el.classList.add('out'); setTimeout(() => s.el.remove(), 300); continue; }
      const p = n.position, top = p.y + (n.state === 'sleeping' || n.state === 'down' ? 0.6 : (n.looks.height ?? 1.65) + 0.28);
      const ex = v[0]! * p.x + v[4]! * top + v[8]! * p.z + v[12]!, ey = v[1]! * p.x + v[5]! * top + v[9]! * p.z + v[13]!, ez = v[2]! * p.x + v[6]! * top + v[10]! * p.z + v[14]!;
      s.dist = Math.hypot(p.x - eye.x, top - eye.y, p.z - eye.z);
      const nx = (pr[0]! * ex) / -ez, ny = (pr[5]! * ey) / -ez;
      s.onScreen = -ez > 0.3 && Math.abs(nx) < 0.94 && ny > -0.9;
      s.x = (nx * 0.5 + 0.5) * W; s.y = Math.max((0.5 - ny * 0.5) * H, this.em * 9);
      // Through a wall one hears, but does not see who speaks.
      if (s.onScreen && s.dist < 14 && this.simNow - s.lookAt > 0.2) {
        s.lookAt = this.simNow;
        const d = { x: p.x - eye.x, y: top - 0.35 - eye.y, z: p.z - eye.z };
        s.hidden = !!g.physics.raycast(eye, d, Math.max(0.1, Math.hypot(d.x, d.y, d.z) - 0.4), Layer.World);
      }
    }
    const shown = playing ? pickSpoken([...this.spoken.values()]) : [];
    let last: Spoken | null = null;
    for (const s of this.spoken.values()) {
      const q = shown.find((o) => o.npc === s.npc);
      setStyle(s.el, 'opacity', q ? q.alpha.toFixed(2) : '0');
      if (!q) continue;
      // Two heads close together: the farther one's words stand above the nearer's.
      const y = last && Math.abs(last.x - s.x) < this.em * 15 && Math.abs(last.y - s.y) < this.em * 4 ? last.y - this.em * 4 : s.y;
      s.y = y; last = s;
      s.el.style.transform = `translate(${s.x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    }
  }

  toast(text: string, kind: ToastKind, now: number, mark?: Mark) {
    if (kind === 'codex') text = text.replace(/^learned\s*[:·–—-]?\s*/i, '');
    const same = this.toasts.find((t) => t.text === text && !t.dying);
    if (same) { same.until = now + 4; return; }
    const body = kind === 'codex' ? h('span', 'body', h('b', '', 'Learned'), text) : h('span', 'body', text);
    const el = h('div', `toast ${kind}`, body, kind === 'codex' ? markSvg(mark ?? 'attested') : h('span', 'wedge'));
    this.toastsEl.append(el);
    const t: Toast = { el, until: now + 4, text, dying: false };
    this.toasts.push(t);
    const live = this.toasts.filter((x) => !x.dying);
    if (live.length > 5) live[0]!.until = 0;
  }

  banner(b: BannerSpec) {
    if (this.bannerNow?.title === b.title && this.bannerNow.sub === b.sub) return;
    const i = this.banners.findIndex((x) => x.title === b.title);
    if (i >= 0) this.banners[i] = b; else if (b.lines) this.banners.unshift(b); else this.banners.push(b);
  }
  get bannerShowing() { return this.bannerNow !== null || this.banners.length > 0; }

  objective(text: string | null) {
    if (text === this.objectiveText) return;
    this.objectiveText = text;
    if (text) {
      this.objectiveEl.textContent = text;
      this.objectiveEl.classList.remove('on'); void this.objectiveEl.offsetWidth; // restart the entrance
    }
    this.objectiveEl.classList.toggle('on', !!text);
  }

  whisper(text: string, now: number, icon?: Element) {
    this.whisperEl.replaceChildren(...(icon ? [icon] : []), text);
    this.whisperEl.classList.add('on');
    this.whisperUntil = now + 5;
  }

  /** Something has begun over there: rings go out from its place on the compass. */
  ping(at: () => Vec3, now: number, seconds = 4) { this.pings.push({ at, from: now, until: now + seconds }); }
  private pings: { at: () => Vec3; from: number; until: number }[] = [];
  private tipEl = h('div', 'tip'); private tipUntil = 0;
  /** One thing to know about the keys, for a while. */
  tip(parts: (Node | string)[], now: number, seconds = 10) { this.tipEl.replaceChildren(...parts); this.tipEl.classList.add('on'); this.tipUntil = now + seconds; }

  /** What is on the screen now, for tools. */
  snapshot() {
    return {
      subtitles: this.subs.at(-Infinity).map((l) => `${l.speaker}: ${l.text}`), toasts: this.toasts.filter((t) => !t.dying).map((t) => t.text),
      overhead: [...this.spoken.values()].map((s) => ({ text: s.el.textContent, shown: s.el.style.opacity !== '0', dist: s.dist })), banner: this.bannerNow?.title ?? null, objective: this.objectiveText, tip: this.tipUntil ? this.tipEl.textContent : null, pings: this.pings.length, markers: [...this.markers.keys()],
    };
  }

  resize() {
    const em = parseFloat(getComputedStyle(this.el).fontSize) || 15;
    this.em = em;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cw = Math.min(window.innerWidth * 0.62, em * 38); this.ch = em * 3.5;
    this.compass.width = Math.round(this.cw * this.dpr); this.compass.height = Math.round(this.ch * this.dpr);
    this.compass.style.width = this.cw + 'px'; this.compass.style.height = this.ch + 'px';
    this.drawStrip();
    this.compassDirty = true;
  }

  // ───────────── per frame ─────────────

  /** `simT` stops with the simulation (speech); `t` always runs (notices). */
  update(simT: number, t: number, dt: number, playing: boolean) {
    const g = this.game;
    this.simNow = simT;
    this.updateSubs(simT);
    this.updateToasts(t);
    this.updateBanner(t);
    if (this.whisperUntil && t > this.whisperUntil) { this.whisperUntil = 0; this.whisperEl.classList.remove('on'); }
    if (this.tipUntil && t > this.tipUntil) { this.tipUntil = 0; this.tipEl.classList.remove('on'); }
    this.updateHeat();
    this.updateVitals(dt);
    this.updatePrompt(playing);
    this.objectiveSync(g);
  }

  private jobShown: string | null = null;
  /** The active job's own objective line, when nobody set one through the api. */
  private objectiveSync(g: Game) {
    const o = g.jobs.active?.objective ?? null;
    if (o === this.jobShown) return;
    const ours = this.objectiveText === null || this.objectiveText === this.jobShown;
    this.jobShown = o;
    if (ours) this.objective(o);
  }

  showLockHint(on: boolean) { this.hint.classList.toggle('on', on); }

  private updateSubs(now: number) {
    const lines = this.subs.at(now);
    if (lines === this.subsSeen && lines.length === this.subEls.size) return;
    this.subsSeen = lines;
    for (const [k, el] of this.subEls) if (!lines.some((l) => l.key === k)) {
      this.subEls.delete(k); el.classList.add('out'); setTimeout(() => el.remove(), 350);
    }
    for (const l of lines) if (!this.subEls.has(l.key)) {
      const el = h('p', 'sub', l.speaker ? h('b', '', l.speaker) : null, h('span', '', l.text));
      this.subsEl.append(el); this.subEls.set(l.key, el);
    }
    lines.forEach((l, i) => this.subEls.get(l.key)!.classList.toggle('old', i < lines.length - 1 && lines.length > 1));
  }

  private updateToasts(now: number) {
    for (const t of this.toasts) if (!t.dying && now >= t.until) {
      t.dying = true; t.el.classList.add('out');
      setTimeout(() => { t.el.remove(); this.toasts = this.toasts.filter((x) => x !== t); }, 450);
    }
  }

  private updateBanner(now: number) {
    if (this.bannerNow && now >= this.bannerUntil) {
      this.bannerNow = null; this.bannerEl.classList.remove('on'); this.bannerGap = now + 0.6;
    }
    if (!this.bannerNow && this.banners.length && now >= this.bannerGap) {
      const b = (this.bannerNow = this.banners.shift()!);
      this.bannerUntil = now + b.seconds;
      this.bannerEl.replaceChildren(
        h('h2', '', b.title), rule(), b.sub ? h('p', 'under', b.sub) : '',
        ...(b.lines?.length ? [h('ul', '', ...b.lines.map((l) => h('li', '', h('span', '', l.text), l.right ? h('em', '', l.right) : null)))] : []),
        b.foot ? h('p', 'foot', b.foot) : '');
      this.bannerEl.className = `banner on ${b.tone ?? ''}${b.lines ? ' judgment' : ''}`;
    }
  }

  private updateHeat() {
    const ht = this.game.heat, lv = Math.max(0, Math.min(5, Math.round(ht.level || 0)));
    if (lv !== this.heatLevel) {
      const up = lv > this.heatLevel && this.heatLevel >= 0;
      this.heatLevel = lv;
      this.heatEl.classList.toggle('on', lv > 0);
      if (lv > 0) this.spears.forEach((s, i) => { s.classList.toggle('lit', i < lv); s.classList.toggle('fresh', up && i === lv - 1); });
      this.heatEl.dataset.level = String(lv);
    }
    if (!lv) return;
    const seen = !!ht.seen, cooling = seen ? 0 : Math.max(0, Math.min(1, ht.cooling || 0));
    this.heatEl.classList.toggle('seen', seen);
    this.heatEl.classList.toggle('cooling', cooling > 0);
    setStyle(this.arc.lastElementChild as SVGElement, 'stroke-dashoffset', String(-Math.round(cooling * 100)));
  }

  private updateVitals(dt: number) {
    const p = this.game.player, hp = p.health, st = p.stamina;
    if (hp < this.lastHealth) this.hurt = Math.min(1, this.hurt + 0.25 + (this.lastHealth - hp) / 45);
    this.lastHealth = hp;
    if (this.hurt > 0) this.hurt = Math.max(0, this.hurt - dt * 1.3);
    setStyle(this.vignette, 'opacity', this.hurt.toFixed(2));
    const hf = Math.max(0, Math.min(1, hp / 100));
    this.healthBar.classList.toggle('on', hf < 0.995); this.staminaBar.classList.toggle('on', st < 0.985);
    this.healthBar.classList.toggle('low', hf < 0.3); this.staminaBar.classList.toggle('low', st < 0.2);
    this.pulse.classList.toggle('on', hf < 0.25);
    setStyle(this.healthFill, 'transform', `scaleX(${hf.toFixed(3)})`);
    setStyle(this.staminaFill, 'transform', `scaleX(${Math.max(0, Math.min(1, st)).toFixed(3)})`);
  }

  private updatePrompt(playing: boolean) {
    const g = this.game, mode = g.player.mode;
    const able = playing && mode !== 'down' && mode !== 'seized' && mode !== 'sleeping' && mode !== 'cutscene';
    // A man has hold of him: nothing else matters just now.
    const grip = able ? g.heat.struggle ?? null : null;
    this.prompt.classList.toggle('struggle', !!grip);
    if (grip) {
      this.reticle.classList.remove('on', 'usable');
      this.prompt.classList.add('on', 'hold'); this.prompt.classList.remove('holding');
      setText(this.promptKeyText, 'Space'); setText(this.promptText, 'Break free! Again, again!'); setText(this.promptPrice, 'or shove him — R');
      setStyle(this.ring, '--p', String(Math.round(Math.max(0, Math.min(1, grip.left)) * 100)));
      return;
    }
    setText(this.promptKeyText, 'E');
    const cur = able ? g.interact.current : null, text = cur?.prompt() ?? null;
    // The dot is there for aiming at something: with nothing to use or throw, the view is his own (§10).
    this.reticle.classList.toggle('on', !!text || (able && ((g.player.throwCharge ?? 0) > 0 || g.input.down('strike'))));
    this.reticle.classList.toggle('usable', !!text);
    this.prompt.classList.toggle('on', !!text);
    if (!text) return;
    const cut = text.lastIndexOf(' — ');
    setText(this.promptText, cut > 0 ? text.slice(0, cut) : text);
    setText(this.promptPrice, cut > 0 ? text.slice(cut + 3) : '');
    this.prompt.classList.toggle('hold', !!cur!.hold);
    const hp = Math.max(0, Math.min(1, g.interact.holdProgress ?? 0));
    setStyle(this.ring, '--p', String(Math.round(100 - hp * 100)));
    this.prompt.classList.toggle('holding', hp > 0);
  }

  // ───────────── compass and world marks: drawn after the camera has moved ─────────────

  paint(t: number, all: readonly Marker[], playing: boolean) {
    this.paintWorld(all, playing);
    this.paintSpoken(playing);
    const p = this.game.player.position, yaw = this.game.player.yaw;
    const moved = Math.abs(yaw - this.lastYaw) > 0.0008 || Math.abs(p.x - this.lastX) > 0.05 || Math.abs(p.z - this.lastZ) > 0.05;
    this.pings = this.pings.filter((q) => t < q.until);
    if (!moved && !this.pings.length && !this.compassDirty && all.length === this.lastCount && Math.abs(t - this.lastCompassAt) < 0.1) return;
    this.lastCount = all.length; this.lastYaw = yaw; this.lastX = p.x; this.lastZ = p.z; this.compassDirty = false; this.lastCompassAt = t;
    this.paintCompass(all, yaw, p);
    for (const q of this.pings) this.paintPing(relBearing(yaw, p, q.at()), t - q.from, q.until - t);
  }
  private paintPing(rel: number, age: number, left: number) {
    const g = this.cg, em = this.em, half = this.cw / 2 - em * 1.1, dx = Math.max(-half, Math.min(half, (rel / DEG) * this.ppd));
    g.save(); g.strokeStyle = '#ff9d6b'; g.lineWidth = em * 0.12;
    for (const k of [0, 0.5]) { const f = (age * 0.9 + k) % 1; g.globalAlpha = (1 - f) * Math.min(1, left * 2); g.beginPath(); g.arc(this.cw / 2 + dx, em * 2.1, em * (0.5 + f * 1.0), 0, 7); g.stroke(); }
    g.restore();
  }

  private get ppd() { return this.cw / SPAN; }

  /** The whole horizon once, with a window's width to spare, so a frame only copies a slice. */
  private drawStrip() {
    const s = this.strip, k = this.dpr, em = this.em, ppd = this.ppd;
    s.width = Math.ceil((360 + SPAN) * ppd * k); s.height = Math.ceil(em * 1.7 * k);
    const g = s.getContext('2d')!;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.shadowColor = 'rgba(18,11,5,.95)'; g.shadowBlur = 3 * k; g.shadowOffsetY = 0.5 * k;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const NAMES: Record<number, string> = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let d = -SPAN / 2; d <= 360 + SPAN / 2; d += 5) {
      const x = (d + SPAN / 2) * ppd, deg = ((d % 360) + 360) % 360, name = NAMES[deg];
      if (name) {
        const main = name.length === 1;
        g.font = `${main ? 700 : 400} ${em * (main ? 1.24 : 0.88)}px "Gentium Book Plus", Georgia, serif`;
        g.fillStyle = deg === 0 ? '#ffc861' : main ? '#fbf0d8' : 'rgba(251,240,216,.92)';
        g.fillText(name, x, em * 1.24);
        continue;
      }
      // A tick is a wedge, as a stylus leaves it: a head and a tapering tail.
      const big = deg % 15 === 0, top = em * 0.42, len = em * (big ? 0.84 : 0.56), w = em * (big ? 0.2 : 0.14);
      g.fillStyle = big ? 'rgba(251,240,216,.95)' : 'rgba(251,240,216,.66)';
      g.beginPath(); g.moveTo(x - w, top); g.lineTo(x + w, top); g.lineTo(x + em * 0.03, top + w * 1.5); g.lineTo(x, top + len); g.lineTo(x - em * 0.03, top + w * 1.5); g.closePath(); g.fill();
    }
  }

  private paintCompass(all: readonly Marker[], yaw: number, me: Vec3) {
    const g = this.cg, k = this.dpr, W = this.cw, em = this.em;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.compass.width, this.compass.height);
    const heading = headingOf(yaw) / DEG;
    g.drawImage(this.strip, Math.round(heading * this.ppd * k), 0, this.compass.width, this.strip.height, 0, 0, this.compass.width, this.strip.height);
    g.setTransform(k, 0, 0, k, 0, 0);
    // A breath of bitumen behind it, so it reads against a noon sky.
    g.globalCompositeOperation = 'destination-over';
    const band = g.createLinearGradient(0, 0, 0, em * 3);
    band.addColorStop(0, 'rgba(21,16,12,.5)'); band.addColorStop(0.5, 'rgba(21,16,12,.42)'); band.addColorStop(1, 'rgba(21,16,12,0)');
    g.fillStyle = band; g.fillRect(0, 0, W, em * 3);
    // The ends melt into the view.
    g.globalCompositeOperation = 'destination-in';
    const gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.16, '#000'); gr.addColorStop(0.84, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, this.ch);
    g.globalCompositeOperation = 'source-over';
    // Where he is looking.
    g.fillStyle = '#ffc861'; g.shadowColor = 'rgba(18,11,5,.9)'; g.shadowBlur = 3 * k;
    g.beginPath(); g.moveTo(W / 2 - em * 0.22, 0); g.lineTo(W / 2 + em * 0.22, 0); g.lineTo(W / 2, em * 0.34); g.closePath(); g.fill();

    this.compassMark('ziggurat', relBearing(yaw, me, ZIGGURAT), 0, false);
    for (const kind of COMPASS_ORDER) for (const m of all) {
      if (m.kind !== kind) continue;
      const p = posOf(m), d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d > (COMPASS_RANGE[kind] ?? Infinity) || d < 1.5) continue;
      const goal = kind === 'objective' || kind === 'job' || kind === 'waypoint';
      this.compassMark(kind, relBearing(yaw, me, p), d, goal);
    }
    g.shadowBlur = 0; g.globalAlpha = 1;
  }

  private compassMark(kind: GlyphKind, rel: number, dist: number, goal: boolean) {
    const g = this.cg, em = this.em, W = this.cw, half = W / 2 - em * 1.1;
    let dx = (rel / DEG) * this.ppd, held = false;
    if (Math.abs(dx) > half) { if (!goal) return; dx = Math.sign(dx) * half; held = true; }
    const edge = 1 - Math.max(0, (Math.abs(dx) - W * 0.27) / (W * 0.23));
    const size = em * (goal ? 1.02 : kind === 'giver' ? 0.95 + 0.17 * Math.sin(performance.now() / 260) : 0.88), x = W / 2 + dx, y = em * 1.72;
    g.save();
    g.globalAlpha = goal ? 1 : Math.max(0, Math.min(1, edge));
    g.translate(x - size / 2, y); g.scale(size / 16, size / 16);
    g.lineJoin = 'round'; g.lineWidth = 3.4; g.strokeStyle = 'rgba(18,11,5,.72)'; g.stroke(glyphPath(kind));
    g.fillStyle = GLYPH[kind].color;
    g.fill(glyphPath(kind), 'evenodd');
    if (held) { // it lies further round this way
      const s = Math.sign(dx);
      g.beginPath(); g.moveTo(8 + s * 11, 4); g.lineTo(8 + s * 15.5, 8); g.lineTo(8 + s * 11, 12); g.closePath(); g.fill();
    }
    g.restore();
    if (goal) {
      g.font = `${em * 0.76}px "Gentium Book Plus", Georgia, serif`; g.textAlign = 'center'; g.fillStyle = '#fbf0d8';
      g.lineJoin = 'round'; g.lineWidth = em * 0.22; g.strokeStyle = 'rgba(18,11,5,.7)';
      g.strokeText(metres(dist), x, em * 3.42); g.fillText(metres(dist), x, em * 3.42);
    }
  }

  private paintWorld(all: readonly Marker[], playing: boolean) {
    setStyle(this.worldEl, 'display', playing ? 'block' : 'none');
    if (!playing) return;
    const W = window.innerWidth, H = window.innerHeight, cam = this.game.camera;
    const v = cam.matrixWorldInverse.elements, pr = cam.projectionMatrix.elements, me = this.game.player.position;
    for (const [id, w] of this.world) if (!this.liveHas(all, id, w.kind)) { w.el.remove(); this.world.delete(id); }
    this.caps.length = 0;
    for (const kind of WORLD_ORDER) for (const m of all) {
      if (m.kind !== kind) continue;
      const p = posOf(m), d = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z);
      let a = markerAlpha(m.kind, d), w = this.world.get(m.id);
      if (a > 0) {
        const ex = v[0]! * p.x + v[4]! * p.y + v[8]! * p.z + v[12]!, ey = v[1]! * p.x + v[5]! * p.y + v[9]! * p.z + v[13]!, ez = v[2]! * p.x + v[6]! * p.y + v[10]! * p.z + v[14]!;
        const pl = placeMarker(pr[0]! * ex + pr[8]! * ez, pr[5]! * ey + pr[9]! * ez, -ez, W, H, this.em * 4.4, this.placed);
        if (pl.off && !CLAMPED.has(m.kind)) a = 0;
      }
      if (a <= 0) { if (w) setStyle(w.el, 'opacity', '0'); continue; }
      if (!w) this.world.set(m.id, (w = this.makeWorldMark(m)));
      const pl = this.placed;
      if (pl.off) pl.y = Math.max(pl.y, this.em * 9.5); // clear of the compass and the objective
      w.el.style.transform = `translate(${pl.x.toFixed(1)}px,${pl.y.toFixed(1)}px)`;
      setStyle(w.el, 'opacity', a.toFixed(2));
      w.el.classList.toggle('off', pl.off);
      if (pl.off) setStyle(w.arrow, 'transform', `rotate(${pl.angle.toFixed(2)}rad)`);
      // Where two marks fall together only the weightier one keeps its words.
      const em = this.em;
      const crowded = this.caps.some((c) => Math.abs(c.x - pl.x) < em * 5.5 && Math.abs(c.y - pl.y) < em * 2.6);
      if (!crowded) this.caps.push({ x: pl.x, y: pl.y });
      w.el.classList.toggle('bare', crowded);
      setText(w.label, m.label ?? '');
      setText(w.dist, d > 6 ? metres(d) : '');
    }
  }
  private caps: { x: number; y: number }[] = [];
  private liveHas(all: readonly Marker[], id: string, kind: string) { for (const m of all) if (m.id === id && m.kind === kind) return true; return false; }

  private makeWorldMark(m: Marker): WorldMark {
    const arrow = h('span', 'arrow'), label = h('span', 'label'), dist = h('span', 'dist');
    const el = h('div', `mark3d ${m.kind}`, arrow, glyphSvg(m.kind), h('span', 'cap', label, dist));
    this.worldEl.append(el);
    return { el, arrow, label, dist, kind: m.kind };
  }
}

const ZIGGURAT = { x: 0, z: 0 };
export function posOf(m: Marker): Vec3 { return typeof m.position === 'function' ? m.position() : m.position; }
