import './style.css';
import type { Level } from './queue';
import type { Piece, Reading } from './types';
import { KEPT, type Book } from './book';
import { TYPE_NAMES } from './data/readings';

export const KEY = 'KeyB', KEY_NAME = 'B';
const el = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const foot = (...parts: string[]) => { const f = el('div', 'p-foot'); const k = el('kbd', '', KEY_NAME); f.append(k, el('span', '', parts.join(' · '))); return f; };
type Tab = keyof typeof KEPT;
const TABS: [Tab, string][] = [['reading', 'Read'], ['place', 'Places'], ['thought', 'Thoughts'], ['chapter', 'Days']];
const MARK = { attested: 'From the record', inferred: 'Built on the record', invented: 'Invented' } as const;

/** What is on the glass. Its own small layer inside #ui, so that it takes the game's type and colours. */
export class ProseView {
  readonly el = el('div', 'prose');
  private thought = el('p', 'p-thought'); private card = el('div', 'p-card'); private read = el('div', 'p-read');
  private panel = el('div', 'writings');
  private tab = 0; private scroll = 0; private list = el('div', 'w-in');
  private shown: HTMLElement | null = null;
  open = false;

  constructor(private book: Book, private level: () => Level, private setLevel: (l: Level) => void) {
    this.panel.hidden = true;
    for (const e of [this.thought, this.card, this.read]) e.setAttribute('aria-live', 'polite');
    this.el.append(this.thought, this.card, this.read, this.panel);
    (document.querySelector('#ui') ?? document.body).append(this.el);
  }

  show(p: Piece) {
    this.hide();
    if (p.kind === 'thought') { this.thought.textContent = p.text; this.shown = this.thought; }
    else if (p.kind === 'reading') {
      const r = p as Reading;
      this.read.replaceChildren(el('div', 'what', cap(TYPE_NAMES[r.type][0])), ...(r.line ? [el('div', 'line', r.line)] : []), el('div', 'words', r.text), foot(`Writings: ${this.book.count('reading')} of ${KEPT.reading.length} read`));
      this.shown = this.read;
    } else if (p.kind === 'place' || p.kind === 'chapter') {
      const page = p.kind === 'chapter';
      this.card.classList.toggle('page', page);
      this.card.replaceChildren(el('h3', '', p.title ?? ''), el('p', '', p.text), foot(page ? 'Writings: your own account' : `Writings: ${this.book.count('place')} of ${KEPT.place.length} places`));
      this.shown = this.card;
    } // street talk hangs over the speaker's head (src/ui)
    void this.shown?.offsetWidth;
    this.shown?.classList.add('on');
  }
  hide() { this.shown?.classList.remove('on'); this.shown = null; }
  /** Something else is speaking at the bottom of the glass, or a banner has the middle. */
  busy() { const u = document.querySelector('#ui'); return !!u?.querySelector('.subs .sub:not(.out), .banner.on'); }

  toggle(on = !this.open) {
    this.open = on; this.panel.hidden = !on;
    if (on) { this.scroll = 0; this.draw(); }
  }
  private draw() {
    const [kind] = TABS[this.tab]!, page = el('div', 'w-page'), tabs = el('div', 'w-tabs'), list = el('div', 'w-list'), f = el('div', 'w-foot');
    TABS.forEach(([k, name], i) => tabs.append(el('span', i === this.tab ? 'on' : '', `${name} ${this.book.count(k)} of ${KEPT[k].length}`)));
    this.list = el('div', 'w-in');
    const got = [...this.book.found].reverse().map((id) => KEPT[kind].find((p) => p.id === id)).filter((p): p is Piece => !!p);
    if (!got.length) this.list.append(el('p', '', EMPTY[kind]));
    let head = '';
    if (kind === 'reading') got.sort((a, b) => Object.keys(TYPE_NAMES).indexOf((a as Reading).type) - Object.keys(TYPE_NAMES).indexOf((b as Reading).type));
    for (const p of got) {
      const r = p as Reading, box = el('div');
      if (kind === 'reading' && r.type !== head) {
        head = r.type;
        const all = KEPT.reading.filter((x) => (x as Reading).type === head), h = el('h4', '', TYPE_NAMES[r.type][1]);
        h.append(el('small', '', `${all.filter((x) => this.book.found.has(x.id)).length} of ${all.length}`)); this.list.append(h);
      }
      if (p.title) box.append(el('h4', '', p.title));
      if (r.line) box.append(el('div', 'line', r.line));
      box.append(el('p', '', p.text));
      if (p.mark !== 'invented') box.append(el('div', 'mark', `${MARK[p.mark]}.`));
      this.list.append(box);
    }
    const lv = this.level();
    for (const [k, t] of [['A D', 'Turn the page'], ['W S', 'Up and down'], ['F', `Writing in the city: ${lv}`], [KEY_NAME, 'Close']] as const) { const s = el('span'); s.append(el('kbd', '', k), el('span', '', t)); f.append(s); }
    list.append(this.list); page.append(el('h2', '', 'Writings'), tabs, list, f);
    this.panel.replaceChildren(page);
    this.list.style.transform = `translateY(${-this.scroll}px)`;
  }
  /** Keys while the collection is open. True if it was ours. */
  key(code: string): boolean {
    if (!this.open) return false;
    if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyD' || code === 'ArrowRight' || code === 'Tab') {
      this.tab = (this.tab + (code === 'KeyA' || code === 'ArrowLeft' ? TABS.length - 1 : 1)) % TABS.length; this.scroll = 0; this.draw();
    } else if (code === 'KeyW' || code === 'ArrowUp') this.move(-120); else if (code === 'KeyS' || code === 'ArrowDown' || code === 'Space') this.move(120);
    else if (code === 'KeyF') { const o: Level[] = ['full', 'light', 'off']; this.setLevel(o[(o.indexOf(this.level()) + 1) % 3]!); this.draw(); }
    else return false;
    return true;
  }
  move(dy: number) {
    const box = this.list.parentElement; if (!box) return;
    this.scroll = Math.max(0, Math.min(this.scroll + dy, this.list.scrollHeight - box.clientHeight));
    this.list.style.transform = `translateY(${-this.scroll}px)`;
  }
}
const EMPTY: Record<Tab, string> = {
  reading: 'Nothing yet. Ur is written on: look at bricks, doorposts, roofs, and what lies in the dust.',
  place: 'Nowhere yet. Walk, and stop at a door.', thought: 'Nothing yet that was worth keeping.', chapter: 'No page yet. Sleep on it.',
};
