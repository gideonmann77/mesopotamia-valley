// Things that float over the canvas as DOM (§5.0 rule 1, §5.3, §7): the interaction prompt and the
// lines above heads (lessons, words heard in passing, a door's answer, the player's own thought:
// non-modal, they fade by themselves and never stop walking). No notice cards. Positions are world px converted
// by the caller's projection.

import { h } from "./focus.ts";

export type Project = (wx: number, wy: number) => { x: number; y: number };

/** The centre x for a label `w` wide, centred on `x`, kept 8 px inside a window `vw` wide. */
export function keepInside(x: number, w: number, vw: number, margin = 8): number {
  return Math.min(Math.max(x, margin + w / 2), vw - margin - w / 2);
}

/**
 * Where the prompt goes (§5.3): centred over the target and above the higher of the target's top
 * and the player's head, so it never covers him; `pointer` is the x of its pointer inside the
 * label, at the target even when the label is moved inside the window.
 */
export function promptPlace(target: { x: number; y: number }, playerHead: { x: number; y: number }, w: number, vw: number): { x: number; y: number; pointer: number } {
  const x = Math.round(keepInside(target.x, w, vw));
  const y = Math.round(Math.min(target.y, playerHead.y) - 6);
  const pointer = Math.round(Math.max(12, Math.min(w - 12, target.x - (x - w / 2))));
  return { x, y, pointer };
}

/** How long the "You" label stays over the player, the last second fading (§3). */
export const YOU_SECONDS = 4;
export function youOpacity(age: number): number {
  if (age >= YOU_SECONDS) return 0;
  return Math.max(0, Math.min(1, YOU_SECONDS - age));
}

export class Prompt {
  readonly el = h("div", { class: "prompt", role: "status", hidden: "" });
  constructor(overlay: HTMLElement, private btn: HTMLButtonElement) {
    overlay.append(this.el);
  }
  show(text: string, at: { x: number; y: number }, touch: boolean, playerHead?: { x: number; y: number }) {
    if (this.el.dataset.text !== text) {
      this.el.replaceChildren(h("span", { class: "key", text: "E" }), document.createTextNode(" " + text));
      this.el.dataset.text = text;
    }
    this.el.hidden = false;
    const p = promptPlace(at, playerHead ?? at, this.el.offsetWidth, window.innerWidth);
    this.el.style.left = `${p.x}px`;
    this.el.style.top = `${p.y}px`;
    this.el.style.setProperty("--ptr", `${p.pointer}px`);
    this.btn.toggleAttribute("data-on", touch);
    this.btn.hidden = false;
    // the round touch button carries the verb alone ("Enter", "Talk"); the full prompt is its label
    this.btn.textContent = text.split(" ")[0];
    this.btn.setAttribute("aria-label", text);
  }
  dim(on: boolean) { this.el.toggleAttribute("data-dim", on); }
  hide() {
    this.el.hidden = true;
    this.btn.removeAttribute("data-on");
  }
}

/**
 * Place names (§3.1): a DOM label over the door of each place within two tiles, positioned from
 * the renderer's `placesNear` anchor (`nameLabels` in tiles/signs.ts). No text is drawn in the
 * canvas. Elements are cached by place id; all are hidden while a modal panel is open.
 */
export class NameLabels {
  private els = new Map<string, HTMLElement>();
  constructor(private overlay: HTMLElement) {}
  update(labels: readonly { id: string; text: string; x: number; y: number }[], hidden: boolean, avoid?: HTMLElement | null) {
    const keep = new Set(hidden ? [] : labels.map((l) => l.id));
    for (const [id, el] of this.els) if (!keep.has(id)) { el.remove(); this.els.delete(id); }
    if (hidden) return;
    for (const l of labels) {
      let el = this.els.get(l.id);
      if (!el) {
        el = h("div", { class: "place-name", "aria-hidden": "true", "data-place": l.id });
        this.overlay.prepend(el);
        this.els.set(l.id, el);
      }
      if (el.textContent !== l.text) el.textContent = l.text;
      el.style.left = `${Math.round(l.x)}px`;
      el.style.top = `${Math.round(l.y)}px`;
    }
    // a name never sits under the prompt (§5.3 and §3.1 at 360 px): the prompt wins
    const a = avoid && !avoid.hidden ? avoid.getBoundingClientRect() : null;
    for (const el of this.els.values()) {
      el.style.visibility = "";
      if (!a || !a.width) continue;
      const r = el.getBoundingClientRect();
      if (r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top) el.style.visibility = "hidden";
    }
  }
}

export interface Bubble { el: HTMLElement; wx: number; wy: number; until: number | null }

/**
 * Lines above heads (§5.0 rule 1, `data-id="line"`): one at a time per speaker, faded after its
 * reading time (or kept, `until` null, as the opening thought until the first act); never a button,
 * never taking a click (pointer events pass through), hidden while a view is open.
 */
export class Bubbles {
  private list: Bubble[] = [];
  constructor(private overlay: HTMLElement) {}

  /** A line from a person at world position (wx, wy); `ms` its reading time (null: it stays). */
  say(who: string, text: string, wx: number, wy: number, thought = false, ms: number | null = null): Bubble {
    // one line per speaker position: a new one replaces any near it
    this.list = this.list.filter((b) => {
      if (Math.hypot(b.wx - wx, b.wy - wy) < 40) {
        b.el.remove();
        return false;
      }
      return true;
    });
    const el = h("div", { class: thought ? "bubble thought" : "bubble", role: "note" });
    if (who) el.append(h("span", { class: "who", text: who }));
    el.append(document.createTextNode(text));
    const b: Bubble = { el, wx, wy, until: ms === null ? null : performance.now() + ms };
    this.overlay.append(el);
    this.list.push(b);
    return b;
  }

  /** Fade and remove the lines whose reading time is over. */
  expire(now: number) {
    for (const b of [...this.list]) {
      if (b.until === null) continue;
      if (now >= b.until + 400) this.remove(b);
      else if (now >= b.until) b.el.setAttribute("data-fading", "");
    }
  }

  remove(b: Bubble) {
    b.el.remove();
    this.list = this.list.filter((x) => x !== b);
  }

  clear() {
    for (const b of this.list) b.el.remove();
    this.list = [];
  }

  get count() { return this.list.length; }

  /** Position lines over their speakers, kept on screen and clear of the prompt and each other; hidden while a view is open. */
  place(project: Project, avoid: HTMLElement[] = [], hidden = false) {
    const W = this.overlay.clientWidth, top = 48;
    const taken: DOMRect[] = avoid.filter((a) => !a.hidden).map((a) => a.getBoundingClientRect());
    for (const b of this.list) {
      b.el.hidden = hidden;
      if (hidden) continue;
      const p = project(b.wx, b.wy);
      const w = b.el.offsetWidth, hgt = b.el.offsetHeight;
      let x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, p.x));
      let y = Math.max(top + hgt, p.y);
      for (let k = 0; k < 4; k++) {
        const hit = taken.find((r) => x + w / 2 > r.left && x - w / 2 < r.right && y > r.top && y - hgt < r.bottom);
        if (!hit) break;
        if (hit.top - 6 - hgt >= top) { y = hit.top - 6; continue; }
        if (hit.right + 8 + w <= W - 8) { x = hit.right + 8 + w / 2; continue; }
        // a view along the side (the log, the codex): the line moves left of it
        if (hit.left - 8 - w >= 8) { x = hit.left - 8 - w / 2; continue; }
        y = hit.bottom + hgt + 6;
        break;
      }
      b.el.style.left = `${Math.round(x)}px`;
      b.el.style.top = `${Math.round(y)}px`;
      taken.push(new DOMRect(x - w / 2, y - hgt, w, hgt));
    }
  }
}
