import * as THREE from 'three';
import type { Building, Game, Interactable, Npc, NpcId } from '../core/api';
import { hash32, rng } from '../core/rng';
import { assign, FINDS, REWARD_SILVER, type Buyer, type Find } from './finds-data';
import { placeFinds, roofSpot, type Spot } from './finds-place';
import { findMesh, glint } from './models';
import type { Sling } from './sling';
import { clamp, ease, Every, far3, flat, type Part } from './util';

const SHOW = 60, CHIME = 12, REACH = 1.25;
const WHO: Record<Buyer, (n: Npc) => boolean> = {
  scribe: (n) => n.role === 'scribe', temple: (n) => n.role === 'priest', merchant: (n) => n.role === 'merchant' || n.role === 'vendor',
};
const PLACE_WORD: Partial<Record<Spot['place'], string>> = { palm: 'out of the crown of a palm', stage: 'from the god\'s own stair', bridge: 'from the mud under the bridge', mud: 'from the harbour mud' };

/** Where it was, for the journal: "in a loft". */
const WHERE: Record<Spot['place'], string> = {
  loft: 'in a roof loft', high_roof: 'on a high roof', wall: 'on the city wall', tower: 'on a gate tower', ruin: 'in a burnt house', mausoleum: 'by the tombs of the old kings', mound: 'on a mound', mud: 'in the harbour mud',
  bridge: 'under a bridge', islet: 'on an islet in the reeds', well: 'by a well', kiln: 'by a kiln', palm: 'in the crown of a palm', hull: 'in a stranded hull', stage: 'on the ziggurat', temple_court: 'in a temple court', cemetery: 'in the cemetery',
};

interface Lying { n: number; find: Find; spot: Spot; y: number; settled: boolean; group: THREE.Group | null; spark: THREE.Sprite | null }

/** Sixty lost things, hidden where running and climbing find them. Touch one and it is his; what he does with it is his affair. */
export class Finds implements Part {
  private game!: Game;
  private things: Lying[] = [];
  private got = new Set<number>();
  /** Still in his keeping: neither sold nor given back. */
  private kept = new Set<number>();
  private near: Lying[] = [];
  private look = new Every(0.4);
  private folk = new Every(0.5, 0.2);
  private chime = 0;
  private deal: { n: number; who: NpcId; give: boolean } | null = null;
  private refused = new Set<string>();
  private greet = 20;
  private hideout: { b: Building; x: number; y: number; z: number } | null = null;
  private resting = false;
  private note: { text: string; left: number; next: number; whose?: string } | null = null;
  private marked = false;

  constructor(private sling: Sling) {}

  get count() { return this.got.size; }
  leftIn(district: string | null) { return this.things.filter((t) => !this.got.has(t.n) && this.game.city.districtAt(t.spot.x, t.spot.z) === district).length; }
  /** For tools and tests. */
  get list(): readonly Lying[] { return this.things; }

  init(game: Game) {
    this.game = game;
    game.codex.keptOf = FINDS.length;
    this.things = assign(placeFinds(game.city)).map((q) => ({ ...q, y: q.spot.y, settled: false, group: null, spark: null }));
    this.hideout = this.findHideout();
    game.save.register('pursuits.finds', () => ({ got: [...this.got], kept: [...this.kept] }), (d) => {
      this.got = new Set((d?.got as number[] ?? []).filter((n) => FINDS[n])); this.kept = new Set((d?.kept as number[] ?? []).filter((n) => this.got.has(n)));
      for (const n of this.got) this.enter(n);
      for (const t of this.things) if (this.got.has(t.n)) this.hide(t);
      this.near.length = 0; this.look = new Every(0.4);
      if (this.got.size >= 45) this.markHideout();
    });
    game.interact.add(this.dealing());
    game.interact.add({
      id: 'pursuits:hideout', radius: 2, hold: 0.8, priority: 0.5,
      position: () => { const h = this.hideout; return h ? { x: h.x, y: h.y + 0.5, z: h.z } : { x: 0, y: -1000, z: 0 }; },
      prompt: () => (this.got.size < 45 || this.resting ? null : game.heat.seen ? 'They can see you up here' : 'Lie low until they forget you'),
      onUse: () => void this.lieLow(),
    });
  }

  fixed(dt: number) {
    const g = this.game, me = g.player.position;
    if (this.look.due(dt)) {
      this.near = this.things.filter((t) => !this.got.has(t.n) && flat(t.spot, me) < SHOW);
      for (const t of this.things) if (t.group && !this.near.includes(t)) this.hide(t);
      for (const t of this.near) this.settle(t);
    }
    this.chime -= dt;
    for (const t of this.near) {
      const at = { x: t.spot.x, y: t.y, z: t.spot.z }, d = far3(at, me);
      if (d < CHIME && this.chime <= 0) { this.chime = 1.4 + d * 0.16; g.audio.play('lyre_high', { at, volume: 0.35, pitch: 1.5 }); }
      if (flat(at, me) < REACH && at.y > me.y - 0.9 && at.y < me.y + 2.4) { this.take(t); break; }
    }
    if (this.note) { const n = this.note; n.left -= dt; n.next -= dt; if (n.next <= 0) { n.next = 3; g.ui.toast(n.text, 'good'); } if (n.left <= 0) { if (n.whose) g.ui.toast(n.whose, 'info'); this.note = null; } }
    if (this.kept.size && this.folk.due(dt)) this.whoWants();
    if (this.got.size >= FINDS.length && (this.greet -= dt) <= 0) this.greeted();
  }

  frame(dt: number) {
    if (!this.near.length) return;
    const t = performance.now() / 1000, cam = this.game.camera.position;
    for (const q of this.near) {
      if (!q.group || !q.spark) continue;
      const d = Math.hypot(cam.x - q.spot.x, cam.y - q.y, cam.z - q.spot.z), p = Math.max(0, Math.sin(t * 1.9 + q.n));
      q.group.children[0]!.rotation.y += dt * 0.5;
      q.spark.scale.setScalar((0.14 + 0.5 * p ** 5) * (0.7 + clamp(d / 22, 0, 1.6)) * ease((SHOW - d) / 15));
    }
  }

  /** Put it on the real surface once that is built. */
  private settle(t: Lying) {
    const g = this.game, s = t.spot, me = g.player.position;
    if (!t.settled && flat(s, me) < 50) {
      const from = s.y + s.above, h = g.physics.raycast?.({ x: s.x, y: from, z: s.z }, { x: 0, y: -1, z: 0 }, s.above + s.below, 1);
      if (h && (s.place !== 'palm' || h.tag?.part === 'ladder')) { t.y = h.point.y; t.settled = true; }
      // The trunk leans, and stands a little off the anchor.
      else if (s.place === 'palm') for (let r = 0.25; r < 0.9 && !t.settled; r += 0.2) for (let k = 0; k < 8; k++) {
        const x = s.x + Math.cos(k * Math.PI / 4) * r, z = s.z + Math.sin(k * Math.PI / 4) * r, q = g.physics.raycast?.({ x, y: from, z }, { x: 0, y: -1, z: 0 }, s.above + s.below, 1);
        if (q?.tag?.part === 'ladder') { t.spot = { ...s, x, z }; t.y = q.point.y; t.settled = true; break; }
      }
      if (t.group) t.group.position.set(t.spot.x, t.y, t.spot.z);
    }
    if (t.group) return;
    const group = new THREE.Group(), m = findMesh(g, t.find.shape), spark = glint();
    m.position.y = 0.02; spark.position.y = 0.2; m.rotation.y = t.n; group.add(m, spark);
    group.position.set(t.spot.x, t.y, t.spot.z); g.scene.add(group);
    t.group = group; t.spark = spark;
  }
  private hide(t: Lying) { if (t.group) this.game.scene.remove(t.group); t.group = null; t.spark = null; }

  private take(t: Lying) {
    const g = this.game, f = t.find;
    this.got.add(t.n); if (f.buyer || f.owner) this.kept.add(t.n);
    this.near = this.near.filter((q) => q !== t); this.hide(t);
    const at = { x: t.spot.x, y: t.y + 0.3, z: t.spot.z };
    g.audio.play('discover', { volume: 0.9 }); g.look.burst('sparks', at, { count: 14, color: 0xffd890 });
    const how = PLACE_WORD[t.spot.place];
    g.ui.toast(`Found: ${f.name}${how ? `, ${how}` : ''}  ·  Finds ${this.got.size}/${FINDS.length}`, 'good');
    const whose = f.owner && g.content.person(f.owner.person);
    this.note = { text: f.note, left: 6, next: 0.5, ...(whose ? { whose: `It could be ${whose.name}'s${whose.title ? `, ${whose.title}` : ''}` } : {}) };
    this.enter(t.n);
    if (f.codex) g.codex.discover(f.codex);
    if (t.spot.route === 'sacred') g.events.emit('crime', { kind: 'sacrilege', at: { ...g.player.position }, value: f.value, what: `${f.name}, out of the god's house` });
    this.reward();
  }
  /** Into the journal, when the codex has room for things that are not lessons. */
  private enter(n: number) {
    const f = FINDS[n]!, g = this.game, s = this.things.find((t) => t.n === n)?.spot, area = s && g.city.plan.districts.find((d) => d.id === s.district)?.name;
    g.codex.addEntry?.({ id: `find.${n + 1}`, title: f.name[0]!.toUpperCase() + f.name.slice(1), text: f.note, mark: f.mark, source: f.source, topic: 'finds', day: g.clock.day, ...(s ? { where: [area, WHERE[s.place]].filter(Boolean).join(', ') } : {}) });
  }

  private reward() {
    const g = this.game, n = this.got.size;
    if (n === 10) { g.wallet.add(REWARD_SILVER, 'for ten lost things'); g.ui.banner('A finder of lost things', 'Ten, and a dealer in the lanes pays you a shekel to hear where', 5); }
    if (n === 25) { this.sling.improve(); g.ui.banner('A better sling', 'Plaited wool, and a pouch that lets go when you do', 5); }
    if (n === 45) { this.markHideout(); g.ui.banner('A roof of your own', 'Nobody has slept in that loft for years. Lie low there when they are looking for you', 6); }
    if (n === FINDS.length) g.ui.banner('Mūdû', 'The one who knows: every lost thing in Ur has been through your hands', 7);
  }

  // ── what becomes of them ──

  private whoWants() {
    const g = this.game, me = g.player.position;
    this.deal = null;
    if (g.props.held) return;
    for (const p of g.npcs.near(me, 2.8, (n) => n.state !== 'down' && n.state !== 'chasing' && n.state !== 'fighting' && n.state !== 'fleeing')) {
      for (const n of this.kept) if (FINDS[n]!.owner?.person === p.person && p.person) { this.deal = { n, who: p.id, give: true }; return; }
      for (const n of this.kept) { const f = FINDS[n]!; if (f.buyer && f.value && WHO[f.buyer](p) && !this.refused.has(`${n}:${p.id}`)) { this.deal = { n, who: p.id, give: false }; return; } }
    }
  }
  private dealing(): Interactable {
    const g = this.game, npc = () => (this.deal ? g.npcs.get(this.deal.who) : null);
    return {
      id: 'pursuits:find', radius: 2.4, hold: 0.6, priority: 1.5,
      position: () => { const p = npc()?.position; return p ? { x: p.x, y: p.y + 1.3, z: p.z } : { x: 0, y: -1000, z: 0 }; },
      prompt: () => { const d = this.deal, f = d && FINDS[d.n]!; return !d || !f || !npc() ? null : d.give ? `Give back ${f.name}` : `Sell ${f.name} — ${g.wallet.format(this.price(f))}`; },
      onUse: () => {
        const d = this.deal, f = d && FINDS[d.n]!, who = npc();
        if (!d || !f || !who) return;
        this.kept.delete(d.n); this.deal = null;
        if (d.give) { who.regard = Math.min(100, who.regard + 45); g.npcs.say(who.id, f.owner!.says); g.audio.play('discover', { volume: 0.5 }); g.ui.toast(`${who.name} will not forget it`, 'good'); for (const o of g.npcs.near(who.position, 14)) if (o !== who) o.regard = Math.min(100, o.regard + 6); return; }
        g.wallet.add(this.price(f), `for ${f.name}`);
        g.npcs.say(who.id, f.buyer === 'temple' ? 'This should never have left the god. We will not ask.' : f.buyer === 'scribe' ? 'Give it here, into the light. Yes. Yes, I will have that.' : 'A pretty thing. I have seen worse, and paid more.');
      },
    };
  }
  private price(f: Find) { return Math.max(1, f.value ?? 1); }

  // ── the roof of his own ──

  private findHideout() {
    const city = this.game.city, r = rng(hash32('hideout', city.plan.seed)), taken = new Set(this.things.map((t) => t.spot.building));
    const b = city.plan.buildings.filter((q) => q.loft && q.district === 'east_quarter' && !q.ruined && !taken.has(q.id)).sort((p, q) => hash32('hide', p.id) - hash32('hide', q.id))[0];
    const p = b && roofSpot(city, b, r);
    return b && p ? { b, ...p } : null;
  }
  private markHideout() {
    if (this.marked || !this.hideout) return;
    this.marked = true; const h = this.hideout;
    this.game.ui.addMarker({ id: 'pursuits.hideout', kind: 'place', label: 'Your roof', position: { x: h.x, y: h.y + 1.5, z: h.z } });
  }
  private async lieLow() {
    const g = this.game;
    if (this.resting || g.heat.seen) return;
    this.resting = true;
    try { await g.ui.fade(1.6, () => { g.heat.clear(); g.clock.skipTo((g.clock.hour + 3) % 24); g.player.health = Math.min(100, g.player.health + 40); g.player.restoreStamina?.(); }); g.ui.toast('Nobody looked up', 'good'); } finally { this.resting = false; }
  }

  private greeted() {
    const g = this.game, p = g.npcs.near(g.player.position, 7, (n) => (n.state === 'idle' || n.state === 'walking' || n.state === 'working') && n.role !== 'watch' && n.role !== 'soldier')[0];
    this.greet = p ? 50 : 4;
    if (p) g.npcs.say(p.id, ['Mūdû! Find my brother\'s boat next!', 'Mūdû, there goes Mūdû. Nothing stays lost.', 'May Nanna light your way, Mūdû.'][hash32(g.tick) % 3]!);
  }
}
