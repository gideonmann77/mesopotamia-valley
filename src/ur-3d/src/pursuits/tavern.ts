import * as THREE from 'three';
import { Layer, type Building, type Game, type Npc, type Vec3 } from '../core/api';
import { hash32, rng } from '../core/rng';
import { at, join, paint } from './models';
import { clamp, ease, Every, Extras, flat, line, world, yawTo, type Part } from './util';

const NEAR = 36, FAR = 55, SIP = 3, SOBER = 110;
const YIELD = ['Enough! Enough. You have a grip like a boat-knot.', 'My foot slipped. Everyone saw my foot slip.', 'Who fed you?'];
const CROW = ['Down he goes! Who is next?', 'You will feel that in the rains.', 'Drink something. You are thin.'];
const MEN = ['Ibbi-Sîn', 'Awīl-Adad', 'Erra-gāmil', 'Nannatum'];

/** One bout of belt-wrestling: he gives an opening now and then; heave in it and he goes back, heave out of it and you do. Pure. */
export class Bout {
  /** -1 he has thrown you … 1 you have thrown him. */
  balance = 0;
  open = false;
  private t = 0; private next: number; private took = false;
  constructor(private rand: () => number, readonly strength: number) { this.next = 1.2 + rand(); }
  get result(): 'won' | 'lost' | null { return this.balance >= 1 ? 'won' : this.balance <= -1 ? 'lost' : null; }
  /** Returns what happened this step, for the noise of it. */
  step(dt: number, heave: boolean): 'opening' | 'heave' | 'slip' | 'missed' | null {
    if (this.result) return null;
    this.t += dt; this.balance -= dt * 0.03 * this.strength;
    const wide = 0.55 - 0.07 * this.strength;
    if (heave) {
      if (this.open && !this.took) { this.took = true; this.balance = clamp(this.balance + 0.34, -1, 1); return 'heave'; }
      this.balance = clamp(this.balance - 0.2, -1, 1); return 'slip';
    }
    if (!this.open && this.t >= this.next) { this.open = true; this.took = false; this.t = 0; return 'opening'; }
    if (this.open && this.t >= wide) { this.open = false; this.t = 0; this.next = 0.7 + this.rand() * 1.3; if (!this.took) { this.balance = clamp(this.balance - 0.1 - 0.05 * this.strength, -1, 1); return 'missed'; } }
    return null;
  }
}

/** Beer through a straw from the common jar, a man to wrestle, two who talk, and a house-mistress who answers to the law. */
export class Taverns implements Part {
  private game!: Game;
  houses: Building[] = [];
  here: Building | null = null;
  private extras!: Extras; private slow = new Every(0.5);
  private jar: { at: Vec3; mesh: THREE.Object3D; solid: number } | null = null;
  private mesh: THREE.Mesh | null = null;
  private drunk = 0;
  private talk = { wait: 6, reply: '', left: 0 };
  private cried = -999; private now = 0; private wins = 0; private wrestledDay = -1; private losses = 0;
  bout: Bout | null = null; private stake = 0; private lean = 0; private jolt = 0; private spot: Vec3 = { x: 0, y: 0, z: 0 }; private flash = 0;

  init(game: Game) {
    this.game = game; this.extras = new Extras(game);
    this.houses = game.city.plan.buildings.filter((b) => b.kind === 'tavern' && b.court);
    game.save.register('pursuits.tavern', () => ({ wins: this.wins }), (d) => { this.wins = d?.wins ?? 0; this.quit(); });
    game.interact.add({
      id: 'tavern:jar', radius: 1.9, hold: 1.1, priority: 0.5, position: () => (this.jar ? { ...this.jar.at, y: this.jar.at.y + 0.9 } : { x: 0, y: -1000, z: 0 }),
      prompt: () => (this.jar && !this.bout ? `Drink from the common jar — ${SIP} grains` : null),
      onUse: () => {
        if (!game.wallet.pay(SIP, 'for beer')) { game.ui.toast('You have not the silver', 'bad'); return; }
        const p = game.player; p.health = Math.min(100, p.health + 12); p.restoreStamina?.();
        this.drunk = Math.min(1, this.drunk + 0.24); game.audio.play('drink'); game.codex.discover('codex.beer');
        for (const n of game.npcs.near(p.position, 8)) n.regard = Math.min(100, n.regard + 2);
      },
    });
    game.interact.add({
      id: 'tavern:wrestle', radius: 2.1, hold: 0.4, priority: 0.5,
      position: () => { const n = this.extras.ready('man'); return n ? { x: n.position.x, y: n.position.y + 1.2, z: n.position.z } : { x: 0, y: -1000, z: 0 }; },
      prompt: () => (this.bout || !this.extras.ready('man') || this.wrestledDay === game.clock.day || game.wallet.grains < this.purse ? null : `Wrestle ${this.extras.ready('man')!.name} by the belt — ${this.purse} grains`),
      onUse: () => this.begin(),
    });
  }
  private get purse() { return [10, 20, 30, 45, 60][Math.min(4, this.wins)]!; }

  fixed(dt: number) {
    const g = this.game; this.now += dt;
    if (this.drunk > 0) { this.drunk = Math.max(0, this.drunk - dt / SOBER); g.player.tipsy = this.drunk; }
    if (this.bout) { this.wrestle(dt); return; }
    if (!this.slow.due(dt)) return;
    const me = g.player.position, h = g.clock.hour, open = h >= 10 && h < 23.8;
    if (this.here && (!open || flat(this.here, me) > FAR)) this.shut();
    if (!this.here && open) { const b = this.houses.find((q) => flat(q, me) < NEAR); if (b) this.serve(b); }
    if (this.here) { this.overheard(0.5); this.law(); }
  }

  /** Spots of the court where a man can stand, best spread. */
  private serve(b: Building) {
    const g = this.game, c = b.court!, free: Vec3[] = [], r = rng(hash32('tavern', b.id));
    for (const [u, v] of [[-0.62, -0.62], [0.62, 0.62], [0.62, -0.62], [-0.62, 0.62], [0, -0.7], [0.7, 0], [0, 0.7], [-0.7, 0], [0, 0]] as const) {
      const p = world(b, c.ox + u * c.hx, c.oz + v * c.hz), hit = g.physics.raycast({ x: p.x, y: b.baseY + 1.6, z: p.z }, { x: 0, y: -1, z: 0 }, 2.4, Layer.World), y = hit ? hit.point.y : NaN;
      if (Math.abs(y - b.baseY) < 0.35 && !g.physics.capsuleBlocked({ x: p.x, y: y + 0.05, z: p.z }, 0.3, 1.6, Layer.World)) free.push({ x: p.x, y, z: p.z });
    }
    if (free.length < 5) return; // not built yet, or no room
    this.here = b;
    const mid = world(b, c.ox, c.oz), [j, p1, , man, wife] = free as [Vec3, Vec3, Vec3, Vec3, Vec3], look = (p: Vec3, q: { x: number; z: number } = mid) => yawTo(p, q);
    const mesh = (this.mesh ??= this.vat()); mesh.position.set(j.x, j.y, j.z); g.scene.add(mesh);
    this.jar = { at: j, mesh, solid: g.physics.addStaticCylinder({ x: j.x, y: j.y + 0.4, z: j.z }, 0.4, 0.3, { layer: Layer.World, surface: 'plaster', part: 'jar' }) };
    // Two who drink together, side by side, by the jar's far corner.
    const p2 = this.beside(p1, mid) ?? free[2]!;
    this.extras.put('a', { role: 'boatman', name: 'A drinker', looks: { sex: 'm', age: 'adult' }, position: p1, yaw: look(p1, p2) }, 'sit');
    this.extras.put('b', { role: 'porter', name: 'Another drinker', looks: { sex: 'm', age: 'old' }, position: p2, yaw: look(p2, p1) }, 'sit');
    this.extras.put('man', { role: 'porter', name: MEN[Math.floor(r() * MEN.length)]!, looks: { sex: 'm', age: 'adult', build: 'heavy', height: 1.82, dress: 'kilt', beard: 'long' }, position: man, yaw: look(man) }, 'idle');
    if (!this.wifeOf(b)) this.extras.put('wife', { role: 'alewife', looks: { sex: 'f', age: 'adult' }, name: 'The house-mistress', position: wife, yaw: look(wife, j) }, 'work');
    this.talk = { wait: 5, reply: '', left: 0 };
  }
  private beside(p: Vec3, mid: { x: number; z: number }): Vec3 | null {
    const g = this.game, a = Math.atan2(mid.z - p.z, mid.x - p.x);
    for (const w of [0.9, -0.9, 0.5, -0.5]) { const x = p.x + Math.cos(a + w) * 1.15, z = p.z + Math.sin(a + w) * 1.15; if (!g.physics.capsuleBlocked({ x, y: p.y + 0.05, z }, 0.28, 1.5, Layer.World)) return { x, y: p.y, z }; }
    return null;
  }
  private wifeOf(b: Building): Npc | null { return this.game.npcs.near({ x: b.x, y: b.baseY, z: b.z }, 14, (n) => n.role === 'alewife' && n.state !== 'down')[0] ?? null; }
  private shut() {
    this.quit(); this.extras.drop(); this.here = null;
    if (this.jar) { this.game.scene.remove(this.jar.mesh); this.game.physics.removeStatic(this.jar.solid); this.jar = null; }
  }

  /** Two drinkers tell each other the quarter's news, in the words of the quarter's own people. */
  private overheard(dt: number) {
    const g = this.game, t = this.talk, a = this.extras.ready('a'), b = this.extras.ready('b');
    if (!a || !b || flat(a.position, g.player.position) > 11 || Math.abs(a.position.y - g.player.position.y) > 2) return;
    if (t.reply) { if ((t.left -= dt) <= 0) { g.npcs.say(b.id, t.reply, { ambient: true }); t.reply = ''; } return; }
    if ((t.wait -= dt) > 0) return;
    t.wait = 14 + g.rand() * 10;
    const d = this.here!.district, day = g.clock.day, news = (p: { id: string; gossip: string[] }) => g.content.talk?.(p.id, day).gossip ?? p.gossip;
    const near = g.content.people.filter((p) => p.district === d && news(p).length), pool = near.length > 3 ? near : g.content.people.filter((p) => news(p).length);
    if (pool.length < 2) return;
    const i = Math.floor(g.rand() * pool.length), j = (i + 1 + Math.floor(g.rand() * (pool.length - 1))) % pool.length, line1 = news(pool[i]!), line2 = news(pool[j]!);
    g.npcs.say(a.id, line1[Math.floor(g.rand() * line1.length)]!, { ambient: true });
    t.reply = line2[Math.floor(g.rand() * line2.length)]!; t.left = 5;
  }

  /** She must hand over outlaws who gather in her house, or answer for it with her life (LH 109). */
  private law() {
    const g = this.game, b = this.here!;
    if (g.heat.level < 2 || this.now - this.cried < 25 || flat(b, g.player.position) > Math.max(b.hx, b.hz) + 3) return;
    const w = this.extras.ready('wife') ?? this.wifeOf(b);
    if (!w || flat(w.position, g.player.position) > 12 || !(flat(w.position, g.player.position) < 6 || (g.npcs.seesPlayer?.(w.id) ?? g.npcs.canSee(w.id, g.player.position)))) return;
    this.cried = this.now;
    g.npcs.say(w.id, g.rand() < 0.5 ? 'He is here! In my house! I say it before everyone, he is here!' : 'Watch! WATCH! I will not die for this one!', { shout: true });
    g.events.emit('noise', { at: { ...w.position }, radius: 60, kind: 'cry_thief' });
    g.heat.add(6, 'the house-mistress cried out');
    for (const n of g.npcs.pursuers()) if (flat(n.position, b) < 90) { g.events.emit('player-pointed-out', { by: w.id, to: n.id, at: { ...g.player.position } }); break; }
  }

  // ── wrestling ──

  private begin() {
    const g = this.game, man = this.extras.ready('man'), p = g.player;
    if (!man || this.bout || g.heat.level >= 2) return;
    this.stake = this.purse;
    if (!g.wallet.pay(this.stake, 'staked on the bout')) return;
    g.codex.discover('codex.wrestling');
    this.bout = new Bout(g.rand, 1 + Math.min(3, this.wins)); this.spot = { ...p.position }; this.jolt = 0;
    p.setMode('cutscene'); p.yaw = yawTo(p.position, man.position); p.pitch = -0.05;
    g.npcs.order(man.id, { kind: 'stay', anim: 'grab', face: yawTo(man.position, p.position) });
    g.npcs.say(man.id, 'Take hold. No biting.'); g.audio.play('drum_dum'); this.show();
  }
  private show() {
    const b = this.bout; if (!b) return;
    const n = Math.round((b.balance + 1) * 6), bar = '▰'.repeat(n) + '▱'.repeat(12 - n);
    line(this.game, b.open ? `HEAVE  —  F or click   ·   ${bar}` : `Hold him. Wait for his weight to shift   ·   ${bar}   ·   S  yield`);
  }
  private wrestle(dt: number) {
    const g = this.game, b = this.bout!, man = this.extras.get('man'), i = g.input;
    this.jolt = Math.max(0, this.jolt - dt * 3);
    if (!man || g.player.mode !== 'cutscene' || man.state === 'down' || flat(g.player.position, this.spot) > 1.2) { this.quit(); return; }
    if (i.pressed('back')) { g.npcs.say(man.id, 'Yielded! He yielded!'); this.end(false); return; }
    const did = b.step(dt, i.pressed('strike'));
    if (did === 'opening') g.audio.play('drum_tek', { volume: 1 });
    if (did === 'heave') { this.jolt = 1; g.audio.play('grunt'); g.look.burst('dust', man.position, { count: 8 }); }
    if (did === 'slip' || did === 'missed') { this.jolt = -0.6; g.audio.play('footstep_dust', { volume: 1 }); }
    this.flash += dt; if (did || this.flash > 0.2) { this.flash = 0; this.show(); }
    if (b.result) this.end(b.result === 'won');
  }
  private end(won: boolean) {
    const g = this.game, man = this.extras.get('man');
    this.wrestledDay = won && this.wins % 2 === 0 ? -1 : g.clock.day; // he will have his revenge once
    if (won) {
      this.wins++; g.wallet.add(this.stake * 2, 'won at wrestling'); g.audio.play('job_done', { volume: 0.7 });
      if (man) { g.look.burst('dust', man.position, { count: 20 }); g.npcs.say(man.id, YIELD[this.wins % YIELD.length]!); man.regard = Math.min(100, man.regard + 20); }
      for (const n of g.npcs.near(g.player.position, 10)) n.regard = Math.min(100, n.regard + 5);
    } else {
      this.losses++; g.audio.play('thud'); g.look.burst('dust', g.player.position, { count: 20 }); g.player.damage(6, 'thrown in the dust');
      if (man) g.npcs.say(man.id, CROW[this.losses % CROW.length]!);
    }
    this.quit();
  }
  private quit() {
    if (!this.bout) return;
    this.bout = null; const g = this.game, man = this.extras.ready('man');
    if (g.player.mode === 'cutscene') g.player.setMode('foot');
    if (man) g.npcs.order(man.id, { kind: 'stay', anim: 'drink' });
    line(g, null);
  }

  frame(dt: number) {
    this.lean = clamp(this.lean + (this.bout ? dt / 0.4 : -dt / 0.3), 0, 1);
    const man = this.lean > 0 ? this.extras.get('man') : null; if (!man) return;
    // Head to shoulder with him: the view leans the way the bout goes.
    const c = this.game.camera, k = ease(this.lean), b = this.bout?.balance ?? 0, p = man.position, dx = c.position.x - p.x, dz = c.position.z - p.z, d = Math.hypot(dx, dz) || 1, t = performance.now() / 1000;
    const near = 0.82 - 0.12 * b;
    c.position.x += (p.x + dx / d * near - c.position.x) * k; c.position.z += (p.z + dz / d * near - c.position.z) * k;
    c.position.y += (-0.12 - 0.22 * Math.max(0, -b) + 0.012 * Math.sin(t * 9) + this.jolt * 0.05) * k;
    c.rotation.set((-0.02 - 0.1 * b + this.jolt * 0.05) * k, yawTo(c.position, p) + Math.sin(t * 2.3) * 0.03 * k, (Math.sin(t * 1.7) * 0.05 + b * -0.14) * k, 'YXZ');
  }

  private vat(): THREE.Mesh {
    const g = this.game, pts = ([[0, 0], [0.12, 0], [0.24, 0.16], [0.3, 0.4], [0.26, 0.62], [0.19, 0.72], [0.215, 0.78], [0.18, 0.78], [0.165, 0.72], [0, 0.7]] as const).map(([x, y]) => new THREE.Vector2(x, y));
    const straw = (a: number, l: number) => paint(at(new THREE.CylinderGeometry(0.006, 0.006, 0.8, 6), 0, 0.98, 0, 0, 0, l).rotateY(a), 0xc8b070);
    const m = new THREE.Mesh(join(paint(new THREE.LatheGeometry(pts, 22), 0xb07a4a, (_x, y) => 0.7 + y * 0.4), paint(new THREE.CircleGeometry(0.17, 20).rotateX(-Math.PI / 2).translate(0, 0.725, 0), 0x8a5a22), straw(0.4, 0.42), straw(2.3, 0.5), straw(4.4, 0.38)), g.look.material('pottery'));
    g.look.shadows(m, true, true); return m;
  }
}
