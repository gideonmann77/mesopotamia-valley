import type { Game, Lead, Npc, Vec3 } from '../core/api';
import type { JobDef } from './types';
import { flat, yawTo } from './where';

/** A job somebody has to give, and where he stands. */
export interface Going { def: JobDef; at: () => Vec3 }

/** What kind of man each kind of job wants, as a neighbour would put it. */
const WANT: Record<JobDef['kind'], string> = {
  opening: 'a favour', chase: 'a quick pair of legs', tail: 'a quiet pair of feet', carry: 'a strong back', retrieve: 'someone who can find a thing', escort: 'an honest man to walk beside',
  run: 'someone fast', race: 'a man who can stay on a donkey', brawl: 'a man who does not mind a bruise', errand: 'a small favour',
};
/** Seconds of free roaming before the first lead, and between one and the next. */
const FIRST = 3, AGAIN = 180, RETRY = 4, PATIENCE = 40;

/** Free in the city with no work, he is always told of some: at once, and again whenever he has had none for three minutes. */
export class Guide {
  private left = FIRST; private waited = 0; private last = ''; private speaker: { id: number; until: number } | null = null; private t = 0;
  constructor(private game: Game, private open: () => Going[]) {}

  /** Work is under way, or a game was loaded: count afresh. */
  reset(soon = false) { this.left = soon ? FIRST : AGAIN; this.waited = 0; }

  leads(): Lead[] {
    const g = this.game;
    return this.open().map(({ def, at }) => ({ id: `job:${def.id}`, kind: 'giver', title: def.title, note: g.content.person(def.giver)?.name ?? '', at }));
  }

  step(dt: number) {
    const g = this.game, me = g.player.position;
    this.t += dt;
    if (this.speaker && this.t > this.speaker.until) { const o = g.npcs.orderOf?.(this.speaker.id); if (o?.kind === 'stay') g.npcs.order(this.speaker.id, { kind: 'default' }); this.speaker = null; }
    if (g.heat.level > 0 || g.ui.modal || !['foot', 'riding'].includes(g.player.mode)) return;
    if ((this.left -= dt) > 0) return;
    this.left = RETRY;
    // Nobody breaks into a conversation (src/talk, when it is there): `with` is an id, which may be 0.
    if ((g.system?.('talk') as { state?: { with?: number | null } } | null | undefined)?.state?.with != null) return;
    const open = this.open().map((o) => ({ ...o, d: flat(o.at(), me) })).sort((a, b) => a.d - b.d), pick = open.find((o) => o.def.id !== this.last) ?? open[0];
    if (!pick) return;
    // Beside the man himself: he will speak for himself.
    const who = pick.d < 12 ? null : this.passer();
    if (!who && pick.d >= 12 && this.last && (this.waited += RETRY) < PATIENCE) return;
    const name = g.content.person(pick.def.giver)?.name ?? 'Someone', place = pick.def.where ? g.content.place?.(pick.def.where)?.name : undefined;
    const d = g.city.plan.districts.find((q) => q.id === g.city.districtAt(pick.at().x, pick.at().z))?.name, where = place ? ` at ${low(place)}` : d ? ` in ${low(d)}` : '';
    if (who) {
      g.npcs.order(who.id, { kind: 'stay', face: yawTo(who.position, me) }); this.speaker = { id: who.id, until: this.t + 6 };
      g.npcs.say(who.id, `${name} is looking for ${WANT[pick.def.kind]}${where}.`, { seconds: 6 });
    } else if (pick.d < 12) g.ui.subtitle('You', `${name} has something to ask of me. I had better hear it.`, 5);
    else g.ui.subtitle('You', `${name} wants ${WANT[pick.def.kind]}${where}, they say. I could go and ask.`, 6);
    g.ui.waypoint?.({ id: `job:${pick.def.id}`, kind: 'giver', title: name, note: pick.def.title, at: pick.at });
    this.last = pick.def.id; this.left = AGAIN; this.waited = 0;
  }

  /** Somebody near, about his own business, who can turn and speak. */
  private passer(): Npc | null {
    const g = this.game;
    return g.npcs.near(g.player.position, 9, (n) => !n.indoors && n.role !== 'watch' && n.role !== 'soldier' && ['idle', 'walking', 'talking', 'gawking'].includes(n.state) && g.npcs.orderOf?.(n.id)?.kind === 'default' && Math.abs(n.position.y - g.player.position.y) < 2)[0] ?? null;
  }
}
const low = (s: string) => s.replace(/^The /, 'the ');
