import type { CodexEntry, Game, JobInfo } from '../core/api';
import { prettyId, quantity } from './logic';
import { h, markSvg, rule } from './dom';

export interface Met { name: string; day: number; words: string }
type Tab = 'jobs' | 'people' | 'codex' | 'finds' | 'purse';
const TABS: [Tab, string][] = [['jobs', 'To do'], ['people', 'People'], ['codex', 'Codex'], ['finds', 'Finds'], ['purse', 'Purse']];
const MARK_WORD = { attested: 'Attested: the record says so', inferred: 'Inferred from the evidence', invented: 'Invented where the record is silent' };

/** What he is doing, whom he has met, what he has learned, what he carries. */
export class Journal {
  readonly el = h('div', 'panel journal');
  private nav = h('nav', 'tabs');
  private body = h('div', 'page');
  private tab: Tab = 'jobs';
  private entry: string | null = null;

  constructor(private game: Game, private met: Map<string, Met>, private unread: Set<string>, private close: () => void, private todo: () => HTMLElement) {
    this.el.append(h('div', 'tablet', h('header', '', this.nav, h('div', 'hintkey', h('kbd', '', 'Tab'), ' put it away')), this.body));
  }

  show(tab: Tab = this.tab) {
    this.tab = tab;
    this.nav.replaceChildren(...TABS.map(([id, name]) => {
      const b = h('button', id === tab ? 'on' : '', name, id === 'codex' && this.unread.size ? h('i', 'unread') : null);
      b.addEventListener('click', () => this.show(id));
      return b;
    }));
    this.body.className = `page ${tab}`;
    this.body.scrollTop = 0;
    this.body.replaceChildren(...this[tab]());
  }
  /** Step to the next or previous tab (shoulder keys, arrows). */
  turn(by: number) { const i = TABS.findIndex(([t]) => t === this.tab); this.show(TABS[(i + by + TABS.length) % TABS.length]![0]); }

  private who(id: string) { return this.game.content.person(id)?.name ?? prettyId(id); }
  private empty(title: string, text: string) { return [h('div', 'empty', h('h3', '', title), h('p', '', text))]; }

  private jobs(): HTMLElement[] {
    const all = this.game.jobs.all, of = (s: JobInfo['state']) => all.filter((j) => j.state === s);
    const out: HTMLElement[] = [this.todo()], active = this.game.jobs.active ?? of('active')[0] ?? null;
    if (active) {
      const drop = h('button', 'quiet', 'Give it up');
      drop.addEventListener('click', () => {
        if (!drop.classList.contains('sure')) { drop.classList.add('sure'); drop.textContent = 'Give it up: are you sure?'; return; }
        this.game.jobs.abandon(); this.show();
      });
      out.unshift(h('section', 'active', h('h3', '', active.title), h('p', 'by', `for ${this.who(active.giver)}`),
        active.objective ? h('p', 'goal', active.objective) : null, h('p', '', active.blurb), drop));
    }
    const list = (title: string, jobs: JobInfo[], cls: string) => {
      if (jobs.length) out.push(h('section', cls, h('h4', '', title), ...jobs.map((j) => h('div', 'row', h('b', '', j.title), h('span', 'by', this.who(j.giver)), cls === 'done' ? null : h('p', '', j.blurb)))));
    };
    list('Offered', of('available').filter((j) => j !== active), 'open');
    list('Failed; ask again tomorrow', of('failed'), 'open');
    list('Done', of('done'), 'done');
    return out;
  }

  private people(): HTMLElement[] {
    if (!this.met.size) return this.empty('Nobody yet', 'You have been away for years. Go near people; they will speak.');
    const districts = new Map(this.game.city.plan.districts.map((d) => [d.id, d.name]));
    return [h('div', 'grid', ...[...this.met].sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([id, m]) => {
      const p = this.game.content.person(id), r = this.game.npcs.byPerson(id)?.regard;
      const feel = r === undefined ? '' : r <= -50 ? 'wants you flogged' : r <= -15 ? 'is wary of you' : r >= 50 ? 'counts you a friend' : r >= 15 ? 'is glad to see you' : '';
      return h('div', 'person', h('b', '', p?.name ?? m.name), p ? markSvg(p.mark) : null,
        h('p', '', p?.line ?? ''), h('p', 'by', [p && districts.get(p.district), feel].filter(Boolean).join(' · ')), m.words ? h('q', '', m.words) : null);
    }))];
  }

  private codex(): HTMLElement[] {
    const found = this.game.codex.found, total = this.game.codex.total, about = this.game.codex.about ?? [];
    if (!found.length && !about.length) return this.empty('Nothing learned yet', 'What you see done, overhear and find out the hard way is kept here.');
    // Opened afresh, it opens at what is new.
    const cur = [...found, ...about].find((e) => e.id === this.entry) ?? found[found.length - 1] ?? about[0]!;
    this.entry = cur.id; this.unread.delete(cur.id);
    const topics = new Map<string, CodexEntry[]>();
    for (const e of found) { const l = topics.get(e.topic); if (l) l.push(e); else topics.set(e.topic, [e]); }
    const list = h('div', 'list', h('p', 'count', `${found.length} of ${total}`));
    if (about.length) topics.set('about', [...about]);
    for (const [topic, es] of topics) {
      list.append(h('h4', '', topic === 'about' ? 'About the game' : prettyId(topic)));
      for (const e of es) {
        const b = h('button', e === cur ? 'on' : '', markSvg(e.mark), h('span', '', e.title), this.unread.has(e.id) ? h('i', 'unread') : null);
        b.addEventListener('click', () => {
          this.entry = e.id; const at = list.scrollTop;
          this.show(); this.body.querySelector('.list')!.scrollTop = at;
        });
        list.append(b);
      }
    }
    return [list, h('article', '', h('h3', '', cur.title), rule(), ...cur.text.split(/\n\s*\n/).map((t) => h('p', '', t)),
      h('footer', '', h('p', 'evidence', markSvg(cur.mark), MARK_WORD[cur.mark]), cur.source ? h('p', 'source', cur.source) : null))];
  }

  /** The lost things he has picked up: what, where, and how sure we are of its like. */
  private finds(): HTMLElement[] {
    const kept = this.game.codex.kept ?? [], of = this.game.codex.keptOf ?? 0, count = `${kept.length}${of ? `/${of}` : ''}`;
    if (!kept.length) return this.empty(`Finds ${count}`, 'A city loses things: on roofs, in the mud, under bridges. Go near one and you will hear it.');
    return [h('p', 'tally', h('b', '', `Finds ${count}`)), h('div', 'grid', ...[...kept].reverse().map((e) => {
      const mark = h('p', 'evidence', markSvg(e.mark), MARK_WORD[e.mark]);
      if (e.source) mark.title = e.source;
      return h('div', 'find', h('b', '', e.title), h('p', '', e.text), h('p', 'by', [e.where, e.day ? `day ${e.day}` : ''].filter(Boolean).join(' · ')), mark);
    }))];
  }

  private purse(): HTMLElement[] {
    const w = this.game.wallet, goods = [...w.items].filter(([, n]) => n > 0);
    return [h('div', 'silver', h('span', '', 'Silver by weight'), h('b', '', w.format(w.grains)), h('p', 'by', '180 grains to the shekel, 60 shekels to the mina')),
      h('section', 'goods', h('h4', '', 'Carried'), ...(goods.length ? goods.map(([id, n]) => {
        const g = this.game.content.good(id);
        return h('div', 'row', h('b', '', g?.name ?? prettyId(id)), h('span', '', quantity(n, g?.unit)), h('em', '', g ? w.format(Math.round(g.price * n)) : ''));
      }) : [h('p', 'by', 'Nothing but what you stand in.')]))];
  }

  key(code: string) { if (code === 'Escape') this.close(); }
}
