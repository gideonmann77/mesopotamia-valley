/**
 * The play recorder's memory and post office: lines of JSON, kept for the whole session, sent every few
 * seconds to `./_log` beside the page.
 *
 * PRIVACY: nothing leaves the origin the game was loaded from. The only address ever used is the relative
 * `./_log`. If nobody answers there (a plain static host), it stops asking after three failures and the last
 * 20 minutes stay in this browser's localStorage. No names, no raw keystrokes: counts of game actions only.
 */
export interface Store { get(k: string): string | null; set(k: string, v: string): void; remove(k: string): void; keys(): string[] }
export interface Wires {
  /** Milliseconds since the page was opened, and the wall clock. */
  now(): number;
  epoch(): number;
  /** Resolves to true only when the server says it has it. */
  post(url: string, body: string): Promise<boolean>;
  /** For a page that is closing: true if the browser took it. */
  beacon(url: string, body: string): boolean;
  store: Store;
}

export const PREFIX = 'streets-of-ur:log:', KEEP_MINUTES = 20, MAX_FAILS = 3, BATCH = 60_000, RETRY_FLUSHES = 12;
export const URL_BASE = './_log?s=';

export class Recorder {
  /** The last lines, oldest first; line i has the number `first + i`. */
  private lines: string[] = [];
  private first = 0; private size = 0;
  /** What every piece of the log needs to be understood: the start records, kept for ever. */
  private head: string[] = [];
  /** Every line numbered below this has been delivered / written to the browser's store. */
  private acked = 0; private stored = 0;
  private fails = 0; private answered = false; private busy = false; private waits = 0;
  private minute = -1; private chunk = '';
  /** Nobody is listening: lines go to the store. */
  local = false;

  constructor(readonly id: string, private w: Wires, private cap = 8_000_000) {}

  get count() { return this.first + this.lines.length; }
  get waiting() { return this.count - this.acked; }

  /** Write a line. `kind` and the time come first; `head` lines are never forgotten. */
  add(kind: string, data: object = {}, head = false) {
    const s = JSON.stringify({ n: this.count, t: Math.round(this.w.now() / 10) / 100, k: kind, ...data });
    this.lines.push(s); this.size += s.length + 1;
    if (head) this.head.push(s);
    if (this.size > this.cap) this.forget();
  }
  /** Drops the oldest tenth in one go, so that a very long session does not pay for it at every line. */
  private forget() {
    let n = 0; const want = this.cap * 0.9;
    while (this.size > want && n < this.lines.length - 1) this.size -= this.lines[n++]!.length + 1;
    this.lines.splice(0, n); this.first += n;
    this.acked = Math.max(this.acked, this.first); this.stored = Math.max(this.stored, this.first);
  }

  /** Lines from number `from` on, up to one batch. */
  private batch(from: number): { body: string; next: number } {
    let i = from - this.first, body = '';
    while (i < this.lines.length && (!body || body.length + this.lines[i]!.length < BATCH)) body += this.lines[i++]! + '\n';
    return { body, next: this.first + i };
  }

  /** Every few seconds. */
  async flush(): Promise<void> {
    if (this.local) {
      this.keep();
      // It did answer once: a sleeping laptop or a restarted server, not a static host. Ask now and then.
      if (!this.answered || ++this.waits < RETRY_FLUSHES) return;
      this.waits = 0;
    }
    if (this.busy || this.waiting <= 0) return;
    this.busy = true;
    const { body, next } = this.batch(this.acked);
    let ok = false;
    try { ok = await this.w.post(URL_BASE + this.id, body); } catch { ok = false; }
    this.busy = false;
    if (ok) { this.acked = Math.max(this.acked, next); this.fails = 0; this.answered = true; this.local = false; return; }
    if (++this.fails >= MAX_FAILS && !this.local) { this.local = true; this.stored = Math.max(this.stored, this.acked); this.keep(); }
  }

  /** The page is being hidden or closed. A line sent twice does no harm: the reader goes by its number. */
  leave() {
    if (this.local) { this.keep(); return; }
    while (this.waiting > 0) {
      const { body, next } = this.batch(this.acked);
      if (!this.w.beacon(URL_BASE + this.id, body)) { this.stored = Math.max(this.stored, this.acked); this.keep(); return; }
      this.acked = next;
    }
  }

  /** One key per minute of play, so that a write is small; the newest 20 stay, whichever session they are from. */
  private keep() {
    if (this.stored >= this.count) return;
    const { store } = this.w, minute = Math.floor(this.w.epoch() / 60_000);
    if (minute !== this.minute) { this.minute = minute; this.chunk = this.head.length ? this.head.join('\n') + '\n' : ''; }
    for (let i = this.stored - this.first; i < this.lines.length; i++) this.chunk += this.lines[i]! + '\n';
    this.stored = this.count;
    try {
      store.set(`${PREFIX}${String(minute).padStart(10, '0')}:${this.id}`, this.chunk);
      const old = store.keys().filter((k) => k.startsWith(PREFIX)).sort();
      for (let i = 0; i < old.length - KEEP_MINUTES; i++) store.remove(old[i]!);
    } catch {
      // The store is full: the game's own save matters more than the log.
      try { for (const k of store.keys()) if (k.startsWith(PREFIX)) store.remove(k); } catch { /* no store at all */ }
      this.chunk = this.head.length ? this.head.join('\n') + '\n' : '';
    }
  }

  /** The whole session as text. */
  text() { return [...(this.first > 0 ? this.head : []), ...this.lines].join('\n') + '\n'; }
  /** What the browser still has, of earlier sessions too. */
  savedText() {
    try { return this.w.store.keys().filter((k) => k.startsWith(PREFIX)).sort().map((k) => this.w.store.get(k) ?? '').join(''); } catch { return ''; }
  }
}
