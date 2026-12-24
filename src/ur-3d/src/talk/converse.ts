import type { Choice, Mood, Topic } from './types';
import type { Opening } from './mood';

export type EndReason = 'walked' | 'ran' | 'esc' | 'idle' | 'broken' | 'done';
const REACH = 4, IDLE = 40, MOST = 4;

export interface ConversationOptions {
  topics: readonly Topic[];
  mood: Mood;
  kind: Opening['kind'];
  /** Places one may ask the way to. */
  places: readonly Choice[];
  /** How often each of his topics has been asked, from one visit to the next. Written to. */
  told: Record<string, number>;
  /** Work he himself has to give. */
  job?: { id: string; title: string } | null;
  /** A matter of his that is no job: he will only tell of it. */
  lead?: boolean;
}

/** One talk with one person: what may be said now, what has been said, and when it is over. No engine in it. */
export class Conversation {
  ended: EndReason | null = null;
  exchanges = 0;
  private menu: 'top' | 'job' | 'place' = 'top';
  private page = 0;
  private quiet = 0;
  private used = new Map<string, number>();
  private now: Choice[] | null = null;

  constructor(readonly o: ConversationOptions) { if (o.kind === 'refuse') this.ended = 'done'; }

  /** The two to four things the player may say (one, to a man whose house he is in). */
  options(): readonly Choice[] { return this.ended ? [] : (this.now ??= this.list()); }

  private list(): Choice[] {
    if (this.o.kind === 'trespass') return [{ id: 'lost', text: 'I have lost my way.' }];
    if (this.menu === 'job') return [{ id: 'job:yes', text: 'I will do it.' }, { id: 'job:no', text: 'Not today.' }];
    if (this.menu === 'place') {
      const p = this.o.places, per = MOST - 1, last = (this.page + 1) * per >= p.length;
      return [...p.slice(this.page * per, (this.page + 1) * per).map((q) => ({ id: `where:${q.id}`, text: q.text })), last ? { id: 'back', text: 'Never mind.' } : { id: 'more', text: 'Somewhere else…' }];
    }
    const cold = this.o.mood === 'cold' || this.o.mood === 'hostile', all: { id: string; text: string; rank: number }[] = [];
    const add = (id: string, text: string, rank: number) => all.push({ id, text, rank });
    this.o.topics.forEach((t, i) => { if (!cold || t.id === 'who') add(t.id, t.ask, t.id === 'who' ? 1 : t.id === 'trade' ? 3.05 : 3 + i / 100 + (i > 2 ? 0.1 : 0)); });
    if (cold) add('sorry', 'I meant no harm.', 2);
    else {
      if (this.o.job) add('job', `“${this.o.job.title}”: tell me about it.`, 0);
      else { if (this.o.lead) add('lead', 'What is troubling you?', 1.5); add('work', 'Is there work?', 2.7); }
      add('news', 'What is the news?', 2.5);
    }
    // What has been said gives place to what has not; what he told on another day waits a little too.
    const wait = (id: string) => (this.used.get(id) ?? 0) * 100 + (id !== 'who' && (this.o.told[id] ?? 0) >= this.lines(id) ? 5 : 0);
    const three = all.map((a) => ({ a, k: a.rank + wait(a.id) })).sort((x, y) => x.k - y.k).slice(0, MOST - (this.o.places.length ? 1 : 0)).sort((x, y) => +(x.k >= 100) - +(y.k >= 100) || x.a.rank - y.a.rank).map((x) => x.a);
    return [...three.map(({ id, text }) => ({ id, text })), ...(this.o.places.length ? [{ id: 'where', text: 'Where is…?' }] : [])];
  }
  private lines(id: string) { return this.o.topics.find((t) => t.id === id)?.say.length ?? Infinity; }

  /** The player says the n-th. Returns what is to be answered, or null when it only opened a further choice. */
  choose(n: number): string | null {
    const c = this.options()[n];
    if (!c) return null;
    this.quiet = 0; this.now = null;
    if (c.id === 'where') { this.menu = 'place'; this.page = 0; return null; }
    if (c.id === 'more') { this.page++; return null; }
    if (c.id === 'back') { this.menu = 'top'; return null; }
    this.exchanges++;
    this.used.set(c.id, (this.used.get(c.id) ?? 0) + 1);
    this.menu = c.id === 'job' ? 'job' : 'top';
    return c.id;
  }

  topic(id: string): Topic | null { return this.o.topics.find((t) => t.id === id) ?? null; }
  /** His next line on it: each in its turn, and round again. */
  line(t: Topic): string {
    const n = this.o.told[t.id] ?? 0;
    this.o.told[t.id] = n + 1;
    return t.say[n % t.say.length]!;
  }

  /** Time goes on. Returns why it ended, on the step in which it did. */
  tick(dt: number, c: { dist: number; sprinting: boolean; broken: string | null }): EndReason | null {
    if (this.ended) return null;
    this.quiet += dt;
    const why: EndReason | null = c.broken ? 'broken' : c.sprinting ? 'ran' : c.dist > REACH ? 'walked' : this.quiet > IDLE ? 'idle' : null;
    if (why) this.end(why);
    return why;
  }
  end(why: EndReason) { this.ended ??= why; }
}
