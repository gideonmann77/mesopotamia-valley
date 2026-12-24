import type { Game, Settings } from '../core/api';
import { QUALITY, storeSettings } from '../core/settings';
import { h, rule } from './dom';

/** play.md §1. */
const CONTROLS: [string, string, string][] = [
  ['W A S D', 'left stick', 'Move'], ['Mouse', 'right stick', 'Look'], ['Shift', 'L3', 'Sprint'],
  ['Space', 'A', 'Jump; at a wall or ledge, climb and vault'], ['C', 'B', 'Crouch; while sprinting, slide'],
  ['E', 'X', 'Use: take, talk, accept, mount, board, open, sleep'], ['T', '', 'Talk, when E would do something else'], ['B', '', 'Writings: what you have read and thought'], ['Left mouse', 'RT', 'Strike'],
  ['Right mouse', 'LT', 'Throw what you hold; empty-handed, shove'], ['G', 'RB', 'Put down'],
  ['Q', 'LB', 'Whistle: your donkey comes, people look'], ['V', 'Y', 'First or third person'],
  ['M', 'Back', 'Map'], ['Tab', '', 'Journal: jobs, people, codex, purse'], ['Esc', 'Start', 'Pause'],
];

export interface MenuActions { resume(): void; begin(continued: boolean): void }

/** The title and the pause menu: words over the living city, never a window in front of it. */
export class Menu {
  readonly title = h('div', 'panel title');
  readonly pause = h('div', 'panel pause');
  private side = h('div', 'side');
  private page: string | null = null;

  constructor(private game: Game, private act: MenuActions) {}

  // ───────────── title ─────────────

  buildTitle() {
    const saved = this.game.save.hasSave(), menu = h('div', 'choices');
    if (saved) {
      const c = h('button', 'main', 'Continue'); c.addEventListener('click', () => this.act.begin(true));
      const n = h('button', '', 'New game');
      n.addEventListener('click', () => {
        if (!n.classList.contains('sure')) { n.classList.add('sure'); n.textContent = 'New game: the saved one will be lost'; return; }
        this.game.save.clear(); this.act.begin(false);
      });
      menu.append(c, n);
    } else {
      const b = h('button', 'main', 'Click to begin');
      menu.append(b);
      this.title.addEventListener('click', () => this.act.begin(false));
    }
    const key = (k: string, t: string) => h('li', '', h('kbd', '', k), t);
    const motes = h('div', 'motes');
    for (let i = 0; i < 26; i++) {
      const m = h('i'), s = 1.5 + Math.random() * 3.5;
      m.style.cssText = `left:${Math.random() * 100}%;top:${20 + Math.random() * 80}%;width:${s}px;height:${s}px;animation-duration:${14 + Math.random() * 22}s;animation-delay:${-Math.random() * 36}s`;
      motes.append(m);
    }
    const cunei = h('div', 'signs', '𒋀𒀕𒆠'); cunei.setAttribute('aria-hidden', 'true');
    this.title.replaceChildren(motes, h('div', 'name', cunei, h('h1', '', 'Streets of Ur'), h('p', '', 'Autumn, 1740 BCE. You have come home.'), menu),
      h('ul', 'keys', key('W A S D', 'run, with Shift'), key('Space', 'jump, climb, vault'), key('E', 'take, talk, ride'), key('Mouse', 'strike and throw')));
  }

  // ───────────── pause ─────────────

  openPause() {
    const item = (name: string, id: string | null, fn?: (b: HTMLButtonElement) => void) => {
      const b = h('button', '', name); if (id) b.dataset.page = id;
      b.addEventListener('click', () => (fn ? fn(b) : this.show(id!)));
      return b;
    };
    const w = this.game.wallet, c = this.game.jobs.active;
    this.side = h('div', 'side');
    this.pause.replaceChildren(
      h('div', 'main', h('h1', '', 'Streets of Ur'), rule(),
        h('nav', '', item('Resume', null, () => this.act.resume()), item('Settings', 'settings'), item('Controls', 'controls'),
          item('Save', null, (b) => { this.game.save.saveNow(); b.textContent = 'Saved'; setTimeout(() => { b.textContent = 'Save'; }, 1600); }),
          item('New game', 'new'), item('Credits', 'credits')),
        h('p', 'state', w.format(w.grains), c ? h('br') : null, c ? c.title : null)),
      this.side);
    this.show(null);
  }

  show(page: string | null) {
    this.page = page;
    for (const b of this.pause.querySelectorAll<HTMLButtonElement>('nav button')) b.classList.toggle('on', !!page && b.dataset.page === page);
    this.side.className = `side ${page ?? ''}`;
    if (page === 'settings') this.settings();
    else if (page === 'controls') this.side.replaceChildren(h('table', '', h('tbody', '', ...CONTROLS.map(([k, pad, what]) =>
      h('tr', '', h('td', '', ...k.split(' ').length > 1 && k.length > 6 && !k.includes('mouse') ? k.split(' ').map((x) => h('kbd', '', x)) : [h('kbd', '', k)]), h('td', '', what), h('td', 'pad', pad))))));
    else if (page === 'new') {
      const yes = h('button', 'act', 'Begin again'), no = h('button', 'act', 'Keep playing');
      yes.addEventListener('click', () => { this.game.save.clear(); location.reload(); });
      no.addEventListener('click', () => this.show(null));
      this.side.replaceChildren(h('p', 'ask', 'Begin again from the first dawn? The saved game will be lost.'), h('div', 'acts', yes, no));
    } else if (page === 'credits') void this.credits();
    else this.side.replaceChildren();
  }
  /** One step back: true if there was a page to leave. */
  back(): boolean { if (!this.page) return false; this.show(null); return true; }

  private settings() {
    const s = this.game.settings, rows: HTMLElement[] = [];
    const changed = () => { storeSettings(s); this.game.events.emit('settings-changed', {}); };
    const row = (name: string, control: HTMLElement) => rows.push(h('div', 'row', h('label', '', name), control));
    const seg = <T extends string>(value: T, opts: [T, string][], set: (v: T) => void) => h('div', 'seg', ...opts.map(([v, name]) => {
      const b = h('button', v === value ? 'on' : '', name);
      b.addEventListener('click', () => { set(v); changed(); this.settings(); });
      return b;
    }));
    const toggle = (name: string, k: 'shadows' | 'post' | 'invertY' | 'headBob') => row(name, seg(s[k] ? 'on' : 'off', [['on', 'On'], ['off', 'Off']], (v) => { s[k] = v === 'on'; }));
    const slide = (name: string, k: 'resolution' | 'fov' | 'sensitivity' | 'volume', min: number, max: number, step: number, fmt: (v: number) => string, live = true) => {
      const i = h('input'), out = h('output', '', fmt(s[k]));
      Object.assign(i, { type: 'range', min: String(min), max: String(max), step: String(step), value: String(s[k]) });
      i.setAttribute('aria-label', name);
      const fill = () => i.style.setProperty('--f', `${((Number(i.value) - min) / (max - min)) * 100}%`);
      fill();
      i.addEventListener('input', () => { s[k] = Number(i.value); out.textContent = fmt(s[k]); fill(); if (live) changed(); });
      i.addEventListener('change', changed);
      row(name, h('div', 'slide', i, out));
    };
    const pct = (v: number) => `${Math.round(v * 100)}%`;
    row('Quality', seg<Settings['quality']>(s.quality, [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], (v) => { Object.assign(s, { quality: v }, QUALITY[v]); }));
    slide('Resolution', 'resolution', 0.5, 1, 0.05, pct, false);
    toggle('Shadows', 'shadows'); toggle('Light and air effects', 'post');
    slide('Field of view', 'fov', 60, 105, 1, (v) => `${v}°`);
    slide('Mouse speed', 'sensitivity', 0.2, 3, 0.05, (v) => v.toFixed(2));
    toggle('Invert up and down', 'invertY'); toggle('Head bob', 'headBob');
    slide('Volume', 'volume', 0, 1, 0.05, pct);
    this.side.replaceChildren(...rows);
  }

  private async credits() {
    this.side.replaceChildren(h('p', '', 'The city of Ur, its people and its laws come from the published excavations and tablets.'));
    try {
      const r = await fetch('./CREDITS.md'), t = r.ok ? await r.text() : '';
      if (this.page === 'credits' && t && !/^\s*<!doctype/i.test(t)) this.side.replaceChildren(...plainMarkdown(t));
    } catch { /* offline: the line above stands */ }
  }
}

/** Headings, lists, tables and paragraphs; everything else as it is written. */
function plainMarkdown(t: string): HTMLElement[] {
  const clean = (s: string) => s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1').replace(/\*\*|`/g, '').trim();
  const out: HTMLElement[] = [];
  for (const block of t.split(/\n\s*\n/)) {
    let para = '';
    for (const line of block.split('\n')) {
      const head = /^(#+)\s+(.*)/.exec(line);
      if (head) out.push(h(head[1]!.length > 1 ? 'h4' : 'h3', '', clean(head[2]!)));
      else if (/^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes('-')) continue;
      else if (line.trim().startsWith('|')) out.push(h('p', 'item', line.split('|').map(clean).filter(Boolean).join(' · ')));
      else if (/^\s*[-*]\s/.test(line)) out.push(h('p', 'item', clean(line.replace(/^\s*[-*]\s/, ''))));
      else if (/^\s{2,}\S/.test(line) && out.at(-1)?.className === 'item') out.at(-1)!.append(' ' + clean(line));
      else para += line + ' ';
    }
    if (para.trim()) out.push(h('p', '', clean(para)));
  }
  return out;
}
