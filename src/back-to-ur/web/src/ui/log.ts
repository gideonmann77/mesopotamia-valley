// What has happened and the word of the day (docs/client/README.md §5.0 rule 1, §5.2, §7.2): the
// log keeps every event line not shown in an open view, newest first, grouped by day and watch,
// an identical line of one watch once; the word line is one quiet line under the strip that fades
// after its reading time. The log book is pure; the panel and the word line are DOM.

import type { PanelSpec } from "../panels/types.ts";
import { h } from "./focus.ts";
import { tracer } from "../trace.ts";

/** The trace's record of a line shown outside a view (§11 `notice`, `where`: log, word, line); a refusal waiting for its words takes them. */
export function noteShown(text: string, where: "log" | "word" | "line"): void {
  tracer.shown(text, where);
  tracer.rec("notice", { text, where });
}

/** How long a line stays to be read: 4 s plus 50 ms a character, at most 12 s (§5.0 rule 1). */
export const readingMs = (text: string): number => Math.min(12000, 4000 + 50 * text.length);

interface Entry { text: string; key: string; label: string }

export class LogBook {
  private entries: Entry[] = [];
  private seenCount = 0;
  private listeners: (() => void)[] = [];

  /** Add a line said in a watch (`key` "day/watch", `label` its words). False when the watch already holds it. */
  add(text: string, when: { key: string; label: string }): boolean {
    const t = text.trim();
    if (!t) return false;
    if (this.entries.some((e) => e.key === when.key && e.text === t)) return false;
    this.entries.push({ text: t, key: when.key, label: when.label });
    for (const f of this.listeners) f();
    return true;
  }

  /** Newest first, grouped by day and watch (newest group first). */
  groups(): { label: string; lines: string[] }[] {
    const out: { key: string; label: string; lines: string[] }[] = [];
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      let g = out.find((x) => x.key === e.key);
      if (!g) { g = { key: e.key, label: e.label, lines: [] }; out.push(g); }
      g.lines.push(e.text);
    }
    return out.map(({ label, lines }) => ({ label, lines }));
  }

  get size() { return this.entries.length; }
  get unseen() { return this.entries.length - this.seenCount; }
  seen() { this.seenCount = this.entries.length; for (const f of this.listeners) f(); }
  on(f: () => void) { this.listeners.push(f); }
  clear() { this.entries = []; this.seenCount = 0; for (const f of this.listeners) f(); }
}

/** The log panel ("What has happened", key H). */
export const logPanel: PanelSpec<{ book: LogBook }> = {
  id: "log",
  title: () => "What has happened",
  placement: "sheet",
  modal: false,
  className: "log-panel",
  build(_ctx, params) {
    const body = h("div", { class: "panel-body log", "data-id": "log" });
    const draw = () => {
      const groups = params.book.groups();
      body.replaceChildren(...(groups.length ? groups.map((g) => h("section", { class: "log-group" }, h("h3", { class: "log-when", text: g.label }), h("ul", {}, ...g.lines.map((l) => h("li", { text: l }))))) : [h("p", { class: "note", text: "Nothing has happened yet today." })]));
      params.book.seen();
    };
    draw();
    return { body, update: draw };
  },
};

/**
 * The word line (`data-id="word-line"`): one line under the strip, centred, that fades by itself
 * after its reading time and stays while the pointer is over it. Pointer events pass through it
 * except on its text.
 */
export class WordLine {
  readonly el = h("div", { class: "word-line", "data-id": "word-line", role: "status", hidden: "" });
  private span = h("span", { class: "word-text" });
  private timer = 0;
  private hovered = false;
  constructor(root: HTMLElement) {
    this.el.append(this.span);
    root.append(this.el);
    this.span.addEventListener("pointerenter", () => { this.hovered = true; });
    this.span.addEventListener("pointerleave", () => { this.hovered = false; this.arm(1500); });
  }
  show(text: string, frozen = false) {
    this.span.textContent = text;
    this.el.hidden = false;
    this.el.removeAttribute("data-fading");
    noteShown(text, "word");
    if (!frozen) this.arm(readingMs(text));
  }
  private arm(ms: number) {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (this.hovered) return;
      this.el.setAttribute("data-fading", "");
      this.timer = window.setTimeout(() => { if (!this.hovered) this.el.hidden = true; }, 400);
    }, ms);
  }
  get text() { return this.el.hidden ? "" : this.span.textContent ?? ""; }
}

const ORD = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;

/**
 * The word of the day (§5.0 rule 1, §5.2): the date — with the calendar told once, the first dawn
 * of a game — then the first festival, the day's news (`scheduled`) and the weather, in one line.
 */
export function wordOfDay(dateDay: number, events: readonly { type: string; text: string }[], first: boolean): string {
  const date = first
    ? `The ${ORD(dateDay)} of the month: the market days come round on the 1st, the 8th, the 15th and the 22nd, and the days between pass quietly.`
    : `The ${ORD(dateDay)} of the month.`;
  const of = (t: string) => events.filter((e) => e.type === t && e.text).map((e) => e.text.trim());
  return [date, ...of("festival").slice(0, 1), ...of("scheduled"), ...of("weather").slice(0, 1)].join(" ");
}

/**
 * Whose line a lesson or a said line is (§7 lessons and speakers): its speaker (a person id or a
 * role) among the people near, else nobody — a thought above the player, never a stranger's words.
 */
export function speakerAmong(speaker: string | null, near: readonly { id: string; role: string; d: number }[]): string | null {
  if (!speaker || speaker === "self") return null;
  const named = near.filter((p) => p.id === speaker || p.role === speaker).sort((a, b) => a.d - b.d);
  return named[0]?.id ?? null;
}

/**
 * §7 lessons and speakers: a lesson line above someone is not talked over. True while the line
 * `b` (if any) is a lesson still being read at `now`; his next plain line then goes to the log only.
 */
export function lessonHolds(b: { lesson?: string; until: number | null } | null | undefined, now: number): boolean {
  return !!b?.lesson && (b.until === null || now < b.until);
}
