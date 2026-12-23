import * as THREE from 'three';
import type { Anchor, Game, Vec3 } from '../core/api';
import { at, join, paint } from './models';
import { cell, choose, copy, homeCount, HOME, legalMoves, newGame, other, play, ROSETTES, throwDice, total, winner, type Move, type Position, type Side, type Skill } from './squares-rules';
import { clamp, ease, Every, Extras, flat, line, yawTo, type Part } from './util';

/** A board in the city and who sits at it. */
export interface Board { id: string; x: number; y: number; z: number; /** Yaw of the board's frame: +z toward the player, x along the board. */ rot: number; skill: Skill; stakes: number[]; tavern: boolean; stand: boolean; name: string; opp: Vec3; seat: Vec3; until: number; from: number }
type Phase = 'lean' | 'stake' | 'throw' | 'roll' | 'choose' | 'move' | 'wait' | 'over';

const TOP = 0.372, CELL = 0.061, NEAR = 42, FAR = 60, FOV = 46;
const LINES = {
  greet: [['Sit, sit. Pale men or dark? Pale. You look pale.', 'Seven men, four throws, one road. Sit.', 'My brother-in-law stood up a moment ago. He is not coming back.']],
  hustler: ['I hardly know the game myself.', 'Only a few grains, to keep our hands warm.'],
  took: ['Back to the reeds with him!', 'He should have stayed at home.', 'Off you go.'],
  hurt: ['Ai! That one had children.', 'You looked at the dice. I saw you look.', 'Good. Good. I am not angry.'],
  won: ['Again? No? Wise.', 'Nanna loves a patient man.', 'The silver is good. Come tomorrow.'],
  lost: ['Take it. Take it and go before my wife hears.', 'Who taught you? Was it the dead?', 'The dice are Elamite. That is what it is.'],
  broke: 'You have had enough of my silver for one day.',
};

/** The Game of Twenty Squares, played on the board that stands in the square, with the city going on behind. */
export class Squares implements Part {
  private game!: Game;
  boards: Board[] = [];
  private extras!: Extras;
  private here: Board | null = null;
  private slow = new Every(0.5);
  private beaten = new Map<string, number>(); private day = 0;
  tally = { won: 0, lost: 0 };
  /** What broke off the last game, for the tools. */
  ended = '';
  // the table
  private table: THREE.Group | null = null; private standMesh!: THREE.Mesh;
  private men: THREE.Mesh[][] = [[], []]; private dice: THREE.Mesh[] = []; private ringFrom!: THREE.Mesh; private ringTo!: THREE.Mesh;
  // the play
  on = false; phase: Phase = 'lean'; pos: Position = newGame(); turn: Side = 0; moves: Move[] = []; pick = 0; stake = 10;
  private t = 0; private rolled = 0; private faces: number[] = [0, 0, 0, 0]; private going: { side: Side; i: number; from: THREE.Vector3; to: THREE.Vector3; hit: number | null } | null = null;
  private after: (() => void) | null = null; private leanK = 0; private lamp: { remove(): void } | null = null; private paid = false; private camAt = new THREE.Vector3(); private camQ = new THREE.Quaternion(); private m4 = new THREE.Matrix4();
  private stance: Vec3 = { x: 0, y: 0, z: 0 };

  init(game: Game) {
    this.game = game; this.extras = new Extras(game); this.boards = placeBoards(game);
    game.save.register('pursuits.squares', () => ({ ...this.tally }), (d) => { this.tally = { won: d?.won ?? 0, lost: d?.lost ?? 0 }; this.leave(true); });
    game.interact.add({
      id: 'squares:sit', radius: 2.1, priority: 0.7,
      position: () => { const b = this.here; return b ? { x: b.x, y: b.y + 0.5, z: b.z } : { x: 0, y: -1000, z: 0 }; },
      prompt: () => {
        const b = this.here;
        if (!b || this.on || !this.extras.ready('opp')) return null;
        if ((this.beaten.get(b.id) ?? 0) >= 3) return null;
        return game.wallet.grains < b.stakes[0]! ? 'You have no silver to stake' : 'Sit down to the Game of Twenty Squares';
      },
      onUse: () => { if (this.here && game.wallet.grains >= this.here.stakes[0]! && game.heat.level < 2) this.sit(this.here); },
    });
  }

  fixed(dt: number) {
    const g = this.game;
    if (this.on) { this.playing(dt); return; }
    if (!this.slow.due(dt)) return;
    if (g.clock.day !== this.day) { this.day = g.clock.day; this.beaten.clear(); }
    const me = g.player.position, h = g.clock.hour;
    if (this.here && (flat(this.here, me) > FAR || !open(this.here, h))) this.clear();
    if (this.here) return;
    let best: Board | null = null, bd = NEAR;
    for (const b of this.boards) { const d = flat(b, me); if (d < bd && open(b, h)) { bd = d; best = b; } }
    if (best) this.set(best);
  }

  /** Lay the board and seat the man. */
  private set(b: Board) {
    const g = this.game;
    this.here = b;
    const t = (this.table ??= this.build());
    t.position.set(b.x, b.y, b.z); t.rotation.y = b.rot; this.standMesh.visible = b.stand; g.scene.add(t);
    this.pos = newGame(); this.arrange();
    this.extras.put('opp', { role: b.skill === 2 ? 'merchant' : 'townsperson', name: b.name, looks: { sex: 'm', age: b.skill === 1 ? 'old' : 'adult' }, position: b.opp, yaw: yawTo(b.opp, b) }, 'sit');
  }
  private clear() { this.here = null; if (this.table) this.game.scene.remove(this.table); this.extras.drop(); }

  // ── sitting down and getting up ──

  private say(l: readonly string[] | string, chance = 1) { const n = this.extras.ready('opp'), g = this.game; if (n && g.rand() < chance) g.npcs.say(n.id, typeof l === 'string' ? l : l[Math.floor(g.rand() * l.length)]!); }
  sit(b: Board) {
    const g = this.game;
    this.on = true; this.phase = 'lean'; this.t = 0; this.pos = newGame(); this.turn = 0; this.paid = false; this.moves = []; this.going = null;
    this.stake = b.stakes.find((s) => s === this.stake && s <= g.wallet.grains) ?? b.stakes[0]!;
    this.stance = { ...g.player.position };
    g.player.setMode('cutscene');
    if (g.clock.daylight < 0.35) { const p = this.spot(0.42, TOP + 0.12, -0.12); this.lamp = g.look.addLamp(p, { intensity: 1, radius: 2.4, flicker: true }); }
    this.arrange();
    this.say(b.skill === 2 ? LINES.hustler : LINES.greet[0]!);
    g.codex.discover('codex.furniture');
  }
  leave(quiet = false) {
    if (!this.on) return;
    const g = this.game;
    this.on = false; this.lamp?.remove(); this.lamp = null; this.ringFrom.visible = this.ringTo.visible = false;
    if (g.player.mode === 'cutscene') g.player.setMode('foot');
    line(g, null);
    if (!quiet && this.paid && this.phase !== 'over') { this.tally.lost++; g.ui.toast('You leave your stake on the board', 'bad'); }
  }

  // ── the play ──

  private to(p: Phase) { this.phase = p; this.t = 0; }
  private playing(dt: number) {
    const g = this.game, i = g.input, b = this.here!;
    this.t += dt;
    // Anything that lays hands on him ends it; so does getting up.
    const why = g.player.mode !== 'cutscene' ? `mode ${g.player.mode}` : !this.extras.ready('opp') ? `he is ${this.extras.get('opp')?.state ?? 'gone'}` : g.heat.level >= 2 ? 'heat' : flat(g.player.position, this.stance) > 1.5 ? 'moved' : '';
    if (why) { this.ended = why; this.leave(); return; }
    if (this.phase !== 'lean' && (i.pressed('back') || i.pressed('jump'))) { this.leave(); return; }
    switch (this.phase) {
      case 'lean': if (this.t > 0.7) { this.to('stake'); this.prompt(); } break;
      case 'stake': {
        const can = b.stakes.filter((s) => s <= g.wallet.grains), k = can.indexOf(this.stake), d = (i.pressed('right') ? 1 : 0) - (i.pressed('left') ? 1 : 0);
        if (d) { this.stake = can[clamp(k + d, 0, can.length - 1)]!; g.audio.play('ui_tick'); this.prompt(); }
        if (i.pressed('use') && g.wallet.pay(this.stake, 'staked on the squares')) { this.paid = true; this.roll(); }
        break;
      }
      case 'throw': if (i.pressed('use')) this.roll(); break;
      case 'roll':
        if (this.t > 0.75) this.rolledOut();
        break;
      case 'choose': {
        const d = (i.pressed('right') ? 1 : 0) - (i.pressed('left') ? 1 : 0);
        // Left is back along the road, right is on.
        if (d) { this.pick = (this.pick - d + this.moves.length) % this.moves.length; g.audio.play('ui_tick'); this.show(); }
        if (i.pressed('use')) this.move(this.moves[this.pick]!);
        break;
      }
      case 'move': if (this.t > 0.42) this.landed(); break;
      case 'wait': if (this.t > 0.6) { const f = this.after; this.after = null; f?.(); } break;
      case 'over': if (this.t > 2.6) this.leave(true); break;
    }
  }
  private wait(f: () => void) { this.after = f; this.to('wait'); }

  private prompt() {
    const g = this.game, p = this.phase, score = `${homeCount(this.pos, 0)}–${homeCount(this.pos, 1)}`;
    if (p === 'stake') line(g, `Stake ${this.stake} grains   ·   A / D  more or less   ·   E  throw   ·   S  get up`);
    else if (p === 'throw') line(g, `${score}   ·   E  throw the dice`);
    else if (p === 'choose') { const m = this.moves[this.pick]!; line(g, `${score}   ·   You threw ${this.rolled}   ·   ${this.moves.length > 1 ? 'A / D  which man   ·   ' : ''}E  ${m.from === 0 ? 'bring one on' : m.to === HOME ? 'bear him off' : this.takes(m) ? 'take him!' : ROSETTES.includes(m.to) ? 'to the rosette' : 'move'}`); }
  }
  private takes(m: Move) { return m.to >= 5 && m.to <= 12 && this.pos.men[1].includes(m.to); }

  private roll() {
    this.faces = throwDice(this.game.rand); this.rolled = total(this.faces); this.to('roll');
    this.game.audio.play('drop', { at: this.spot(0, TOP, 0), volume: 0.7, pitch: 1.7 });
    if (this.turn === 0) line(this.game, `${homeCount(this.pos, 0)}–${homeCount(this.pos, 1)}   ·   …`);
  }
  private rolledOut() {
    const g = this.game, s = this.turn, who = s === 0 ? 'You threw' : 'He threw';
    this.moves = legalMoves(this.pos, s, this.rolled);
    if (!this.moves.length) { line(g, `${who} ${this.rolled || 'nothing'}${this.rolled ? ': no man can move' : ''}`); this.wait(() => this.next(false)); return; }
    if (s === 0) { this.pick = 0; this.to('choose'); this.show(); return; }
    line(g, `He threw ${this.rolled}`);
    const m = choose(this.pos, 1, this.rolled, this.here!.skill, g.rand)!;
    this.wait(() => this.move(m));
  }
  private show() {
    const m = this.moves[this.pick]!, i = this.manAt(0, m.from), a = this.men[0]![i]!.position, b = this.square(0, i, m.to);
    this.ringFrom.visible = this.ringTo.visible = true; this.ringFrom.position.set(a.x, a.y + 0.012, a.z); this.ringTo.position.set(b.x, b.y + 0.004, b.z);
    this.prompt();
  }
  /** The last of the men on a square, so that those waiting are used from the near end. */
  private manAt(s: Side, from: number) { return this.pos.men[s].indexOf(from); }

  private move(m: Move) {
    const s = this.turn, i = this.manAt(s, m.from), to = this.square(s, i, m.to), hit = m.to >= 5 && m.to <= 12 ? this.pos.men[other(s)].indexOf(m.to) : -1;
    this.ringFrom.visible = this.ringTo.visible = false;
    this.going = { side: s, i, from: this.men[s]![i]!.position.clone(), to, hit: hit >= 0 ? hit : null };
    const r = play(this.pos, s, m); this.pos = copy(r.position);
    this.to('move');
    this.after = () => {
      const g = this.game;
      if (r.took) { g.audio.play('thud', { at: to2(this.spot(0, TOP, 0)), volume: 0.5, pitch: 1.5 }); this.say(s === 0 ? LINES.hurt : LINES.took, 0.7); }
      if (r.won) { this.finish(s); return; }
      this.next(r.again);
    };
  }
  private landed() {
    const g = this.game;
    this.arrange(); this.going = null;
    g.audio.play('ui_tick', { at: this.spot(0, TOP, 0), volume: 0.8, pitch: 0.7 });
    const f = this.after; this.after = null; f?.();
  }
  private next(again: boolean) {
    const g = this.game;
    if (again) { g.audio.play('lyre_mid', { volume: 0.5 }); line(g, this.turn === 0 ? 'A rosette: throw again   ·   E' : 'A rosette: he throws again'); } else this.turn = other(this.turn);
    if (this.turn === 1) this.wait(() => this.roll());
    else { this.to('throw'); if (!again) this.prompt(); }
  }
  private finish(s: Side) {
    const g = this.game, b = this.here!;
    if (winner(this.pos) === null) return;
    this.to('over');
    if (s === 0) {
      this.tally.won++; this.beaten.set(b.id, (this.beaten.get(b.id) ?? 0) + 1);
      g.wallet.add(this.stake * 2, 'won on the squares'); g.audio.play('job_done', { volume: 0.7 }); line(g, 'Seven home. You have won');
      this.say((this.beaten.get(b.id) ?? 0) >= 3 ? LINES.broke : LINES.lost);
      for (const n of g.npcs.near(b, 7)) n.regard = Math.min(100, n.regard + 4);
    } else { this.tally.lost++; g.audio.play('job_fail', { volume: 0.5 }); line(g, 'He has all seven home'); this.say(LINES.won); }
  }

  // ── the table ──

  /** A point of the board's frame in the world. */
  private spot(x: number, y: number, z: number): Vec3 { const b = this.here!, c = Math.cos(b.rot), s = Math.sin(b.rot); return { x: b.x + x * c + z * s, y: b.y + y, z: b.z - x * s + z * c }; }
  /** Where man `i` of a side stands when he is at `p`, in the board's frame. */
  private square(s: Side, i: number, p: number): THREE.Vector3 {
    const k = s === 0 ? 1 : -1;
    // Waiting: a row along his own edge at the left; home: the same at the right.
    if (p === 0) return new THREE.Vector3(-0.235 + i * 0.042, TOP - 0.018, k * 0.142);
    if (p === HOME) return new THREE.Vector3(0.09 + i * 0.029, TOP - 0.018, k * 0.142);
    const c = cell(s, p); return new THREE.Vector3((c.col - 3.5) * CELL, TOP + 0.004, (c.row - 1) * CELL);
  }
  private arrange() { if (this.table) for (const s of [0, 1] as const) this.pos.men[s].forEach((p, i) => this.men[s]![i]!.position.copy(this.square(s, i, p))); }

  private build(): THREE.Group {
    const g = this.game, stone = g.look.material('stone'), T = new THREE.Group(); T.name = 'twenty squares';
    const parts = [paint(new THREE.BoxGeometry(0.53, 0.036, 0.232).translate(0, TOP - 0.019, 0), 0x6b3f2a), paint(new THREE.BoxGeometry(0.6, 0.016, 0.36).translate(0, TOP - 0.028, 0), 0x9c7a50)];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) {
      if (r !== 1 && (c === 4 || c === 5)) { parts.push(paint(new THREE.BoxGeometry(CELL, 0.004, CELL).translate((c - 3.5) * CELL, TOP - 0.001, (r - 1) * CELL * 1.02), 0x4a2a1c)); continue; }
      const x = (c - 3.5) * CELL, z = (r - 1) * CELL, ros = (r !== 1 && (c === 0 || c === 6)) || (r === 1 && c === 3), s = CELL - 0.005;
      parts.push(paint(new THREE.BoxGeometry(s, 0.004, s).translate(x, TOP + 0.001, z), ros ? 0x9c2f22 : 0xe0cfa6));
      if (ros) { for (let k = 0; k < 8; k++) parts.push(paint(new THREE.CircleGeometry(0.0062, 8).scale(1, 2.1, 1).translate(0, 0.0135, 0).rotateX(-Math.PI / 2).rotateY(k * Math.PI / 4).translate(x, TOP + 0.0036, z), k % 2 ? 0x2a4a86 : 0xf2e8cc)); parts.push(paint(new THREE.CircleGeometry(0.0045, 10).rotateX(-Math.PI / 2).translate(x, TOP + 0.0042, z), 0xf2e8cc)); }
      else for (const [a, b] of (c + r) % 2 ? [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]] : [[0, 0]]) parts.push(paint(new THREE.RingGeometry(0.0022, 0.0056, 12).rotateX(-Math.PI / 2).translate(x + a! * 0.015, TOP + 0.0036, z + b! * 0.015), 0x2a4a86));
    }
    const flatten = parts.map((p) => (p.index ? p.toNonIndexed() : p)), board = new THREE.Mesh(join(...flatten), stone);
    g.look.shadows(board, true, true); T.add(board);
    this.standMesh = new THREE.Mesh(paint(new THREE.BoxGeometry(0.62, 0.35, 0.4).translate(0, 0.17, 0), 0xffffff, (_x, y) => 0.75 + y * 0.6), g.look.material('mudbrick')); g.look.shadows(this.standMesh, true, true); T.add(this.standMesh);
    for (const s of [0, 1] as const) {
      const c = s === 0 ? 0xf4ecd6 : 0x1f1b1a, d = s === 0 ? 0x2a2624 : 0xe8dcc0;
      const geo = join(paint(new THREE.CylinderGeometry(0.0185, 0.0195, 0.011, 20).translate(0, 0.0055, 0), c), ...[[0, 0], [0.009, 0], [-0.009, 0], [0, 0.009], [0, -0.009]].map(([x, z]) => paint(new THREE.CylinderGeometry(0.0021, 0.0021, 0.001, 8).translate(x!, 0.0114, z!), d)));
      for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(geo, stone); g.look.shadows(m, true, true); this.men[s]!.push(m); T.add(m); }
    }
    const tetra = join(paint(new THREE.TetrahedronGeometry(0.019), 0x3a2f28), paint(new THREE.SphereGeometry(0.0055, 8, 6).translate(0.011, 0.011, 0.011), 0xfff4d8), paint(new THREE.SphereGeometry(0.0055, 8, 6).translate(-0.011, -0.011, 0.011), 0xfff4d8));
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(tetra, stone); g.look.shadows(m, true, false); this.dice.push(m); T.add(m); }
    this.dice.forEach((_, i) => this.rest(i, 1));
    const ring = (hex: number, w: number) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.021, 0.021 + w, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.95, depthWrite: false })); m.visible = false; m.renderOrder = 3; T.add(m); return m; };
    this.ringFrom = ring(0xffd070, 0.005); this.ringTo = ring(0xffa030, 0.008);
    return T;
  }
  /** The corner that points up when a die lies still: a marked one for 1, a plain one for 0. */
  private static UP = [new THREE.Vector3(1, -1, -1), new THREE.Vector3(1, 1, 1)].map((v) => new THREE.Quaternion().setFromUnitVectors(v.normalize(), new THREE.Vector3(0, 1, 0)));
  private spinQ = new THREE.Quaternion(); private e = new THREE.Euler();
  private rest(i: number, k: number) {
    const d = this.dice[i]!, x = 0.325 + (i % 2) * 0.046 + (i > 1 ? 0.012 : 0), z = (i < 2 ? -0.024 : 0.024) + (this.turn ? -0.03 : 0.03);
    d.position.set(x + (1 - k) * -0.05, TOP - 0.03 + 0.0065 + Math.abs(Math.sin(k * 9)) * 0.09 * (1 - k), z + (1 - k) * (this.turn ? -0.16 : 0.16));
    d.quaternion.copy(Squares.UP[this.faces[i]!]!);
    if (k < 1) d.quaternion.premultiply(this.spinQ.setFromEuler(this.e.set((1 - k) * (11 + i * 3), (1 - k) * 7, (1 - k) * (9 - i * 2))));
    else d.quaternion.premultiply(this.spinQ.setFromEuler(this.e.set(0, i * 1.7, 0)));
  }

  frame(dt: number) {
    const g = this.game;
    this.leanK = clamp(this.leanK + (this.on ? dt / 0.7 : -dt / 0.45), 0, 1);
    if (this.on) {
      if (this.phase === 'roll') { const k = clamp(this.t / 0.6, 0, 1); for (let i = 0; i < 4; i++) this.rest(i, k); }
      const q = this.going;
      if (q && this.phase === 'move') {
        const k = ease(this.t / 0.4), m = this.men[q.side]![q.i]!; m.position.lerpVectors(q.from, q.to, k); m.position.y += Math.sin(k * Math.PI) * 0.06;
        if (q.hit !== null && k > 0.7) { const s = other(q.side), h = this.men[s]![q.hit]!; h.position.lerp(this.square(s, q.hit, 0), clamp((k - 0.7) / 0.3, 0, 1)); }
      }
      if (this.ringTo.visible) { const p = 1 + 0.12 * Math.sin(performance.now() / 160); this.ringTo.scale.set(p, 1, p); }
    }
    if (this.leanK <= 0 || !this.here) return;
    // The view leans over the board, whatever the player's own rig has set this frame.
    const c = g.camera, k = ease(this.leanK), eye = this.spot(0.035, TOP + 0.56, 0.4), mid = this.spot(0.035, TOP, 0.012);
    this.camAt.set(eye.x, eye.y, eye.z);
    this.m4.lookAt(this.camAt, new THREE.Vector3(mid.x, mid.y, mid.z), UPV); this.camQ.setFromRotationMatrix(this.m4);
    c.position.lerp(this.camAt, k); c.quaternion.slerp(this.camQ, k);
    c.fov += (FOV - c.fov) * k; c.updateProjectionMatrix();
  }
}
const UPV = new THREE.Vector3(0, 1, 0);
const to2 = (v: Vec3) => v;
const open = (b: Board, h: number) => h >= b.from && h < b.until;

/** The boards of the squares, and one by each tavern door that has none. */
export function placeBoards(g: Pick<Game, 'city'>): Board[] {
  const city = g.city, out: Board[] = [];
  const lay = (id: string, p: { x: number; z: number }, facing: number, tavern: boolean, stand: boolean, hustler: boolean) => {
    const f = { x: Math.cos(facing), z: -Math.sin(facing) }, y = city.heightAt(p.x, p.z), at2 = (d: number) => ({ x: p.x + f.x * d, z: p.z + f.z * d }), ok = (q: { x: number; z: number }) => city.walkable(q.x, q.z);
    const back = at2(-0.78), front = at2(0.85);
    // He sits with his back to the wall; if there is no room, the other way about.
    const turned = !ok(back) && ok(front), o = turned ? front : back, s = turned ? back : front, n = out.length;
    out.push({ id, x: p.x, y, z: p.z, rot: facing + Math.PI / 2 + (turned ? Math.PI : 0), tavern, stand, skill: hustler ? 2 : tavern || n % 3 === 1 ? 1 : 0,
      stakes: hustler ? [20, 40, 60] : tavern ? [10, 20, 40] : [5, 10, 20], name: hustler ? 'Kubbulum' : ['Ilī-asûm', 'Mār-erṣetim', 'Puzur-Sîn', 'Būr-Nunu', 'Apil-Ea'][n % 5]!,
      opp: { x: o.x, y: city.heightAt(o.x, o.z), z: o.z }, seat: { x: s.x, y: city.heightAt(s.x, s.z), z: s.z }, from: tavern ? 10 : 7, until: tavern ? 23.8 : 19.5 });
  };
  const anchors = city.anchors('game_board');
  for (const a of anchors as Anchor[]) { const b = a.building === undefined ? null : city.plan.buildings[a.building]; lay(a.id, a, a.rot, b?.kind === 'tavern', false, false); }
  for (const b of city.plan.buildings) {
    const d = b.doors[0];
    if (b.kind !== 'tavern' || !d || anchors.some((a) => a.building === b.id)) continue;
    const f = { x: Math.cos(d.facing), z: -Math.sin(d.facing) }, s = { x: -f.z, z: f.x };
    for (const [k, u0] of [1.35, 1.1, 1.8, 2.4].flatMap((o) => [2.1, -2.1, 3, -3, 3.9, -3.9, 5, -5, 6.5, -6.5].map((q) => [q, o] as const))) {
      const p = { x: d.x + f.x * u0 + s.x * k, z: d.z + f.z * u0 + s.z * k };
      if ([[0, 0], [0.4, 0], [-0.4, 0], [0, 0.95], [0, -0.7]].some(([u, v]) => !city.walkable(p.x + s.x * u! + f.x * v!, p.z + s.z * u! + f.z * v!))) continue;
      if (anchorsNear(city, p)) continue;
      lay(`board.${b.id}`, p, d.facing, true, true, b.place === 'place.tavern_reed_boat'); break;
    }
  }
  return out;
}
function anchorsNear(city: Game['city'], p: { x: number; z: number }) { return (['stall', 'well', 'oven', 'hitch', 'seat', 'prop_cluster', 'tree'] as const).some((k) => city.anchors(k).some((a) => Math.abs(a.x - p.x) < 2 && Math.abs(a.z - p.z) < 2 && flat(a, p) < 1.3)); }
