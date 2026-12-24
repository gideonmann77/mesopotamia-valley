import './style.css';
import type { Choice } from './types';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | string)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };

/** What he may say, drawn over the running game; and the small "T" when E is taken. Touches the page only when something changes. */
export class TalkView {
  private list = el('ol');
  private leave = el('p', 'leave', 'Walk on to end it');
  private box = el('div', 'talk', this.list, this.leave);
  private hintText = el('span');
  private hint = el('div', 'talkhint', el('b', '', 'T'), this.hintText);
  private shown: readonly Choice[] = [];
  private said = '';

  constructor(root: HTMLElement) { root.append(this.box, this.hint); }

  show(choices: readonly Choice[], at: number, teach: boolean) {
    if (choices !== this.shown) {
      this.shown = choices;
      if (choices.length) this.list.replaceChildren(...choices.map((c, i) => el('li', '', el('b', '', String(i + 1)), el('span', '', c.text)))); // an emptied list fades with its words
      this.box.classList.toggle('on', choices.length > 0);
      this.leave.hidden = !teach;
    }
    [...this.list.children].forEach((li, i) => li.classList.toggle('at', i === at));
  }
  setHint(text: string | null) {
    if ((text ?? '') === this.said) return;
    this.said = text ?? '';
    if (text) this.hintText.textContent = text;
    this.hint.classList.toggle('on', !!text);
  }
  dispose() { this.box.remove(); this.hint.remove(); }
}
