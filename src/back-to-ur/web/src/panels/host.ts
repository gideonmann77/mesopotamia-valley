// The panel host (§5.0 rule 3, §5.1, §6, §10): one view at a time — opening a view closes the one
// open, and one opened from inside another remembers it for "Back" (Escape) — with shared chrome,
// placement, dimming, focus trap and return, keyboard routing (Escape closes the top panel; Tab
// is trapped; 1-9 and other keys go to the top panel first), the inline error line with Retry,
// and the busy ("scribe is writing") state. See types.ts for how to write a panel.

import { ApiError, type ActionRequest, type GameEvent, type GameReply } from "../api.ts";
import type { Store } from "../store.ts";
import { errorLine, OFFLINE_LINE } from "../ui/errors.ts";
import { focusables, h, trapTab } from "../ui/focus.ts";
import type { PanelContext, PanelInstance, PanelSpec } from "./types.ts";
import { tracer } from "../trace.ts";

interface Open {
  spec: PanelSpec<unknown>;
  el: HTMLElement;
  inst: PanelInstance;
  ctx: PanelContext;
  returnTo: HTMLElement | null;
  errorEl: HTMLElement;
  titleEl: HTMLElement;
  params: unknown;
}

export class PanelHost {
  private specs = new Map<string, PanelSpec<unknown>>();
  private stack: Open[] = [];
  private seq = 0;
  /** §5.0 rule 3: the views a view was opened from, for "Back" */
  private back: { id: string; params: unknown }[] = [];
  private closedAt = new Map<string, number>();
  /** §11 hook `calm`: clicks that only closed something, and views closed and opened again within 300 ms */
  readonly calm = { dismissals: 0, reopens: 0 };
  onChange: () => void = () => {};

  constructor(
    private root: HTMLElement,
    private dimmer: HTMLElement,
    private store: Store,
    private send: (a: ActionRequest) => Promise<GameReply>,
  ) {
    store.on("ui", () => root.toggleAttribute("data-offline", !store.ui.online));
  }

  register<P>(spec: PanelSpec<P>) {
    this.specs.set(spec.id, spec as PanelSpec<unknown>);
  }

  has(id: string) { return this.specs.has(id); }
  isOpen(id: string) { return this.stack.some((o) => o.spec.id === id); }
  get top(): Open | undefined { return this.stack[this.stack.length - 1]; }
  /** Open panel ids, bottom to top. */
  get openIds(): string[] { return this.stack.map((o) => o.spec.id); }
  /** a modal panel is open: the canvas takes no input and the loop slows */
  get modal() { return this.stack.some((o) => this.isModal(o.spec)); }
  get any() { return this.stack.length > 0; }

  private isModal(s: PanelSpec<unknown>) { return s.modal ?? s.placement !== "band"; }

  /** Whether a view can be gone back to (Escape returns there). */
  get canGoBack() { return this.back.length > 0; }

  /**
   * Show `params` in the open view `id` without closing it (a conversation's list changing in place,
   * §5.0 rule 2). False when that view is not open or cannot take them; then open it.
   */
  reshow<P>(id: string, params: P): boolean {
    const o = this.stack.find((s) => s.spec.id === id);
    if (!o?.inst.reshow?.(params)) return false;
    o.params = params;
    return true;
  }

  /**
   * Open a view in place of the one open (§5.0 rule 3). `from` set: it was opened from inside the
   * open view, which is remembered for "Back"; otherwise the back list is forgotten.
   */
  open<P>(id: string, params?: P, from?: string): void {
    const spec = this.specs.get(id);
    if (!spec) return;
    const top = this.top;
    if (from && top && top.spec.id !== id) this.back.push({ id: top.spec.id, params: top.params });
    else if (!from) this.back = [];
    for (const o of [...this.stack]) this.close(o, false, true);
    const n0 = this.closedAt.get(id);
    // a view gone back to (Back, Escape) is not a reopen: it is the way the player asked for
    if (n0 !== undefined && from !== "back" && performance.now() - n0 < 300) this.calm.reopens++;
    const n = ++this.seq;
    const titleId = `panel-title-${n}`;
    const titleEl = h("h2", { class: "panel-title", id: titleId, text: spec.title(params, this.store) });
    const errorEl = h("div", { class: "panel-error", role: "alert", hidden: "" });
    const el = h("section", { class: `panel ${spec.placement}${spec.className ? " " + spec.className : ""}`, role: "dialog", "aria-modal": String(this.isModal(spec)), "aria-labelledby": titleId, "data-panel": spec.id });
    const head = h("div", { class: "panel-head" }, titleEl);
    let entry: Open;
    if (!spec.noClose) {
      const close = h("button", { class: "panel-close", type: "button", "aria-label": "Close" });
      close.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3L13 13M13 3L3 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
      close.onclick = () => { this.calm.dismissals++; this.back = []; this.close(entry); };
      head.append(close);
    }
    const ctx: PanelContext = {
      store: this.store,
      act: async (a) => {
        if (!this.store.ui.online) {
          ctx.error(OFFLINE_LINE);
          throw new ApiError(0, "unreachable", "offline");
        }
        if (this.store.ui.busy) throw new ApiError(0, "busy", "an action is in flight");
        el.setAttribute("data-busy", "");
        this.store.setUi({ busy: true });
        document.body.classList.add("scribe-writing");
        try {
          const r = await this.send(a);
          ctx.error(null);
          return r;
        } catch (e) {
          const err = e instanceof ApiError ? e : new ApiError(0, "error", String(e));
          const { line, retry } = errorLine(err, a.type);
          if (!retry && line && entry?.inst.onRefusal?.(line, a)) ctx.error(null);
          else ctx.error(line, retry ? () => void ctx.act(a).catch(() => {}) : undefined);
          throw err;
        } finally {
          el.removeAttribute("data-busy");
          this.store.setUi({ busy: false });
          document.body.classList.remove("scribe-writing");
        }
      },
      close: () => this.close(entry),
      open: (pid, p) => this.open(pid, p, spec.id),
      error: (line, retry) => {
        errorEl.replaceChildren();
        if (!line) {
          errorEl.hidden = true;
          return;
        }
        errorEl.hidden = false;
        errorEl.append(h("span", { text: line }));
        tracer.shown(line, `inline:${spec.id}`);
        if (retry) {
          const b = h("button", { class: "btn", type: "button", text: "Retry" });
          b.onclick = retry;
          errorEl.append(b);
        }
      },
      setTitle: (s) => (titleEl.textContent = s),
    };
    const inst = spec.build(ctx, params);
    el.append(head, errorEl, inst.body);
    if (inst.body.classList.length === 0) inst.body.classList.add("panel-body");
    entry = { spec, el, inst, ctx, returnTo: document.activeElement as HTMLElement | null, errorEl, titleEl, params };
    this.stack.push(entry);
    tracer.panel(spec.id, true);
    const reduced = document.body.hasAttribute("data-reduced-motion") || document.body.dataset.shot !== undefined;
    if (!reduced) el.setAttribute("data-entering", "");
    this.root.append(el);
    if (!reduced) requestAnimationFrame(() => requestAnimationFrame(() => el.removeAttribute("data-entering")));
    this.sync();
    // first focus goes to a control, never to a badge or a glossed word (they are Tab stops for reading)
    const first = inst.initialFocus ?? focusables(inst.body).find((x) => !x.matches(".badge, .term, .unit, .nameplate .person-link")) ?? el.querySelector<HTMLElement>(".panel-close");
    first?.focus({ preventScroll: true });
  }

  close(which?: Open | string, goBack = true, replacing = false) {
    const o = typeof which === "string" ? this.stack.find((s) => s.spec.id === which) : which ?? this.top;
    if (!o) return;
    this.stack = this.stack.filter((s) => s !== o);
    this.closedAt.set(o.spec.id, performance.now());
    tracer.panel(o.spec.id, false);
    o.inst.dispose?.();
    o.el.remove();
    // §5.0 rule 3: a view opened from another goes back to it when it closes
    if (goBack && !replacing && this.back.length) {
      const b = this.back.pop()!;
      const keep = this.back;
      this.open(b.id, b.params, "back");
      this.back = keep;
      return;
    }
    this.sync();
    if (replacing) return;
    if (o.returnTo && document.contains(o.returnTo)) o.returnTo.focus({ preventScroll: true });
    else this.top?.el.querySelector<HTMLElement>(".panel-close, button")?.focus({ preventScroll: true });
  }

  /** Close every view and forget the way back (a click on the city, §5.0 rule 3). */
  dismiss(): boolean {
    if (!this.stack.length) return false;
    this.back = [];
    while (this.stack.length) this.close(undefined, false);
    return true;
  }

  /** Hand an event to an open panel (e.g. a trade result line). True when the panel took it. */
  deliver(id: string, e: GameEvent): boolean {
    const o = this.stack.find((s) => s.spec.id === id);
    return !!o?.inst.onEvent?.(e);
  }

  /** Params a panel was opened with (to reopen it on the same subject). */
  paramsOf(id: string): unknown {
    return this.stack.find((s) => s.spec.id === id)?.params;
  }

  /** Show (or clear with null) the inline error line of an open panel. */
  showError(id: string, line: string | null, retry?: () => void) {
    this.stack.find((o) => o.spec.id === id)?.ctx.error(line, retry);
  }

  closeAll() {
    this.back = [];
    while (this.stack.length) this.close(undefined, false);
  }

  /** A new view: let open panels refresh. */
  update() {
    for (const o of this.stack) o.inst.update?.();
  }

  /** Route a key. Returns true when a panel consumed it. */
  key(e: KeyboardEvent): boolean {
    const top = this.top;
    if (!top) return false;
    // §6: Escape goes back one view; with only one open, it closes it
    if (e.key === "Escape") {
      if (!top.spec.noClose) this.close(top);
      return true;
    }
    if (top.inst.onKey?.(e)) return true;
    if (this.isModal(top.spec) && trapTab(top.el, e)) return true;
    // #57: a band panel (the dialogue) open: Tab from outside it goes into it, and within it moves as the browser
    // moves it, never cycling the targets on the street underneath (§6)
    if (e.key === "Tab") {
      if (!top.el.contains(document.activeElement)) { e.preventDefault(); focusables(top.el)[0]?.focus(); }
      return true;
    }
    // modal panels swallow everything else so the canvas does not walk underneath
    return this.isModal(top.spec);
  }

  private sync() {
    this.dimmer.hidden = !this.modal;
    // #47: the opening thought steps back while anything is open
    if (this.stack.length) document.body.dataset.panelOpen = ""; else delete document.body.dataset.panelOpen;
    this.onChange();
  }
}
