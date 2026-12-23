import type { CrimeEvent, Game, Npc, NpcId, System } from '../core/api';
import type { HeatSystem } from './heat';
import { classify, type HeatRecord } from './heat-rules';
import { judge, summarise, type Charge, type JudgmentData } from './judgment-rules';
import { dublamahGate, flat } from './heat-util';
import type { TradeSystem } from './trade';

const HOLD = 0.6, REACH = 1.2;
/** If the screen never fades (no ui), the judgment goes ahead after this long. */
const FADE_LIMIT = 8;
const HIGH_OFFICE = /\b(general|governor|judge|mayor|colonel|overseer of the ward|officer)\b/i;
const CODEX: Partial<Record<string, string>> = {
  theft: 'codex.stolen_goods', strike: 'codex.eye_for_an_eye', strike_watch: 'codex.classes', evading: 'codex.ward',
};

/** Hands laid on him, the judges at the Dublamah, and waking up robbed (docs/v2/play.md §5 "Caught"). */
export class JudgmentSystem implements System {
  readonly name = 'judgment';
  private game!: Game;
  private held = 0;
  private downFor = -1;
  private pending: { run: () => void; t: number } | null = null;

  constructor(private heat: HeatSystem, private trade: TradeSystem) {}

  init(game: Game) {
    this.game = game;
    game.events.on('player-seized', () => this.seize());
    game.events.on('player-down', () => { if (!this.pending && this.downFor < 0) this.downFor = 1.5; });
  }

  fixedUpdate(dt: number) {
    if (this.pending) {
      this.pending.t += dt;
      if (this.pending.t > FADE_LIMIT) this.pending.run();
      return;
    }
    if (this.downFor >= 0) {
      this.downFor -= dt;
      if (this.downFor < 0) this.wakeOrJudge();
      return;
    }
    if (this.heat.level < 2 || this.heat.truce) { this.held = 0; this.heat.seizing = null; return; }
    const by = this.holder();
    this.held = by === null ? 0 : this.held + dt;
    this.heat.seizing = by !== null && this.held > HOLD / 2 ? by : null;
    if (this.held >= HOLD) this.seize();
  }

  private holder(): NpcId | null {
    const p = this.game.player.position;
    for (const n of this.heat.chasers()) {
      // Soldiers do not hold a man, they knock him down: that comes in as 'player-down'.
      if (n.role === 'watch' && flat(n.position, p) <= REACH && Math.abs(n.position.y - p.y) < 1.6) return n.id;
    }
    return null;
  }

  private seize() {
    if (this.pending || this.heat.truce || (this.heat.points <= 0 && !this.heat.record.length)) return;
    this.held = 0; this.downFor = -1;
    this.heat.frozen = true;
    this.game.player.setMode('seized');
    this.behindTheDark(1.4, () => this.sitInJudgment());
  }

  /** Run `act` once, with the screen black, whatever the ui does about it. */
  private behindTheDark(seconds: number, act: () => void) {
    const p = { t: 0, run: () => { if (this.pending !== p) return; this.pending = null; act(); } };
    this.pending = p;
    void this.game.ui.fade(seconds, () => p.run());
  }

  // ── before the judges ──
  private classOf(n: Npc | null): Charge['victimClass'] {
    const data = n?.person ? this.game.content.person(n.person) : null;
    if (data) return data.class;
    if (n?.role === 'slave') return 'wardum';
    return n && ['priest', 'merchant', 'scribe'].includes(n.role) ? 'awilum' : 'muskenum';
  }

  private charge(r: HeatRecord): Charge {
    const g = this.game, victim = r.victim !== undefined ? g.npcs.get(r.victim) : null;
    const data = victim?.person ? g.content.person(victim.person) : null;
    const b = g.city.plan.buildings[g.city.buildingAt(r.at.x, r.at.z)];
    return {
      offence: r.offence ?? classify(r, { victimRole: victim?.role }),
      value: r.value ?? 0, what: r.what,
      victimClass: this.classOf(victim),
      superior: victim?.role === 'priest' || HIGH_OFFICE.test(data?.title ?? ''),
      institution: victim?.role === 'priest' || b?.access === 'sacred' || b?.kind === 'palace',
    };
  }

  private sitInJudgment() {
    const g = this.game, w = g.wallet;
    const record = this.heat.record.map((r) => ({ ...r }));
    // What he stole goes back first; it does not count toward what he owes.
    this.trade.surrenderStolen();
    const goods = [...w.items].map(([id, qty]) => ({ id, qty, price: g.content.good(id)?.price ?? 0 }));
    const j = judge(record.map((r) => this.charge(r)), { grains: w.grains, goods }, g.content.laws?.penalties ?? []);

    if (j.fromPurse > 0) w.pay(j.fromPurse, 'the judgment');
    for (const c of j.confiscated) w.take(c.id, c.qty);
    if (j.change > 0) w.add(j.change, 'weighed back');
    this.serve(j);
    if (g.player.health < 50) g.player.health = 50;
    if (j.lashes) g.player.health = Math.min(g.player.health, 30);

    const wronged = new Set(record.map((r) => r.victim).filter((v): v is NpcId => v !== undefined));
    for (const id of wronged) { const n = g.npcs.get(id); if (n && n.regard < 0) n.regard = Math.round(n.regard / 2); }

    const at = dublamahGate(g);
    g.player.teleport(at);
    this.heat.clear();
    this.heat.frozen = false;
    g.player.setMode('foot');
    for (const o of new Set(record.map((r) => r.offence))) this.learn(CODEX[o ?? '']);
    this.learn('codex.courts');
    const crimes: CrimeEvent[] = record;
    const name = (id: string) => g.content.good(id)?.name.toLowerCase() ?? id.split('.').pop()!.replace(/_/g, ' ');
    const taken = [
      j.fromPurse ? `${w.format(j.fromPurse)} from the purse` : '',
      ...j.confiscated.map((c) => `${+c.qty.toFixed(1)} ${name(c.id)}`),
    ].filter(Boolean).join(', ');
    g.events.emit('player-arrested', {
      fines: j.total, crimes,
      judgment: {
        lines: summarise(j.lines).map((l) => ({ text: `${l.crime} — ${l.law}`, grains: l.due })),
        taken: taken || undefined, days: j.labourDays || undefined, beaten: j.lashes > 0 || undefined,
      },
    });
  }

  private learn(id: string | undefined) { if (id && this.game.codex.entry(id)) this.game.codex.discover(id); }

  /** Days of forced work pass; without them the judges still take their time, and do not sit at night. */
  private serve(j: JudgmentData) {
    const c = this.game.clock;
    // One jump, so that a month's work is one new day to the rest of the game and not thirty.
    if (j.labourDays) { const h = c.hour; if (j.labourDays > 1) c.set(c.day + j.labourDays - 1, h); c.skipTo((h + 23.99) % 24); }
    if (c.isNight()) c.skipTo(8);
    else if (!j.labourDays) c.skipTo((c.hour + 1) % 24);
  }

  // ── knocked down ──
  private wakeOrJudge() {
    const g = this.game, p = g.player.position;
    if (this.heat.level > 0 && this.heat.chasers().some((n) => flat(n.position, p) < 30)) { this.seize(); return; }
    this.heat.frozen = true;
    this.behindTheDark(1.4, () => {
      const lost = Math.floor(g.wallet.grains / 3);
      if (lost > 0) g.wallet.pay(lost, 'robbed');
      this.heat.clear();
      this.heat.frozen = false;
      g.clock.skipTo(5.5);
      const s = g.city.plan.start;
      g.player.teleport(s, s.yaw);
      g.player.health = 60;
      g.player.setMode('foot');
      g.events.emit('player-respawned', { at: { x: s.x, y: s.y, z: s.z } });
      g.ui.banner('Carried home', lost > 0 ? `While you lay there someone went through your purse: ${g.wallet.format(lost)} gone` : 'Nobody troubled to rob you', 6);
    });
  }
}
