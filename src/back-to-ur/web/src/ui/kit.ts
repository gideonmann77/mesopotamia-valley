// Shared panel parts (docs/client/README.md §5, §6, §10), so every panel is made by one hand:
// section heads ruled like a tablet line, a stepper, a choice row (radio group), key-value
// lists, action buttons that take their words from the controls registry and are offered only
// when the view offers the action, a two-step confirm, and a small inline note. Every control
// is a real button or input with a visible focus ring and an accessible name.

import type { ActionType } from "../../../engine/types/actions.ts";
import type { Mark } from "../../../engine/types/content.ts";
import type { PanelContext } from "../panels/types.ts";
import { badge } from "./badge.ts";
import { labelOf, offered } from "./controls.ts";
import { h } from "./focus.ts";

export { h };

export function section(title: string, ...kids: (Node | string | null | false | undefined)[]): HTMLElement {
  return h("section", { class: "sect" }, h("h3", { class: "sect-h", text: title }), ...kids);
}

export function kv(rows: [string, Node | string | null | undefined][]): HTMLElement {
  const dl = h("dl", { class: "kv" });
  for (const [k, v] of rows) {
    if (v === null || v === undefined || v === "") continue;
    dl.append(h("dt", { text: k }), h("dd", {}, v));
  }
  return dl;
}

export function named(text: string, mark?: Mark | null, cls = "named"): HTMLElement {
  const el = h("span", { class: cls }, h("span", { text }));
  if (mark) el.append(" ", badge(mark));
  return el;
}

export function note(text: string, cls = "note"): HTMLElement {
  return h("p", { class: cls, text });
}

/** A quantity stepper: − value + with 44 px targets; `fmt` writes the value. */
export function stepper(opts: { label: string; value: number; min: number; max: number; step?: number; fmt?: (n: number) => string; onChange?: (n: number) => void }) {
  let v = opts.value;
  const step = opts.step ?? 1;
  const out = h("output", { class: "stepper-value", "aria-live": "polite" });
  const minus = h("button", { class: "step", type: "button", "aria-label": `${opts.label}: less` }, "−");
  const plus = h("button", { class: "step", type: "button", "data-id": "step-more", "aria-label": `${opts.label}: more` }, "+");
  const el = h("div", { class: "stepper", role: "group", "aria-label": opts.label }, minus, out, plus);
  const draw = () => {
    out.textContent = opts.fmt ? opts.fmt(v) : String(v);
    minus.toggleAttribute("disabled", v - step < opts.min);
    plus.toggleAttribute("disabled", v + step > opts.max);
  };
  const set = (n: number) => {
    v = Math.max(opts.min, Math.min(opts.max, n));
    draw();
    opts.onChange?.(v);
  };
  minus.onclick = () => set(v - step);
  plus.onclick = () => set(v + step);
  el.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") { set(v - step); e.preventDefault(); e.stopPropagation(); }
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { set(v + step); e.preventDefault(); e.stopPropagation(); }
  });
  draw();
  return { el, get value() { return v; }, set, setMax(m: number) { opts.max = m; set(v); } };
}

/** A row of mutually exclusive choices (a labelled radio group, drawn as joined cloth tabs). */
export function choiceRow<T extends string | number>(opts: { label: string; name: string; options: { value: T; text: string; hint?: string }[]; value: T; onChange?: (v: T) => void }) {
  let v = opts.value;
  const el = h("div", { class: "seg", role: "radiogroup", "aria-label": opts.label });
  const inputs: HTMLInputElement[] = [];
  // §5.5: every group always has a selection; a name of its own, so a second group of the same
  // name elsewhere in the page (a panel redrawn, another open) never unchecks this one
  if (!opts.options.some((o) => o.value === v) && opts.options.length) v = opts.options[0].value;
  const group = `${opts.name}-${Math.random().toString(36).slice(2, 8)}`;
  for (const o of opts.options) {
    const id = `${group}-${String(o.value)}`;
    const input = h("input", { type: "radio", name: group, id, value: String(o.value) }) as HTMLInputElement;
    input.checked = o.value === v;
    input.onchange = () => {
      v = o.value;
      opts.onChange?.(v);
    };
    inputs.push(input);
    const lab = h("label", { for: id }, h("span", { class: "seg-mark", "aria-hidden": "true" }), h("span", { text: o.text }));
    if (o.hint) lab.title = o.hint;
    el.append(input, lab);
  }
  return { el, get value() { return v; }, set(nv: T) { v = nv; inputs.forEach((i) => (i.checked = i.value === String(nv))); } };
}

export function select(label: string, options: { value: string; text: string }[], value?: string) {
  const s = h("select", { "aria-label": label }) as HTMLSelectElement;
  for (const o of options) s.append(h("option", { value: o.value, text: o.text }));
  if (value !== undefined) s.value = value;
  return s;
}

export function field(label: string, control: HTMLElement): HTMLElement {
  return h("label", { class: "field" }, h("span", { class: "field-label", text: label }), control);
}

export interface ActBtnOpts {
  ctx: PanelContext;
  type: ActionType;
  params: () => Record<string, unknown>;
  label?: string;
  primary?: boolean;
  /** offer even when the view's actions_available does not list it (only for actions the view lists elsewhere, e.g. case options) */
  force?: boolean;
  confirm?: string;
  after?: (ok: boolean) => void;
}

/**
 * A button that sends one action. It is present only when the view offers the action; the words
 * come from the controls registry. Errors are shown inline in the panel by the host.
 */
export function actBtn(o: ActBtnOpts): HTMLButtonElement | null {
  const v = o.ctx.store.view;
  if (!o.force && !offered(v?.actions_available, o.type)) return null;
  const b = h("button", { class: o.primary ? "btn primary" : "btn", type: "button", "data-act": o.type }) as HTMLButtonElement;
  b.textContent = o.label ?? labelOf(o.type);
  let armed = false;
  b.onclick = async () => {
    if (o.confirm && !armed) {
      armed = true;
      b.textContent = o.confirm;
      b.classList.add("armed");
      return;
    }
    try {
      await o.ctx.act({ type: o.type, params: o.params() });
      o.after?.(true);
    } catch {
      o.after?.(false);
    } finally {
      if (armed) {
        armed = false;
        b.textContent = o.label ?? labelOf(o.type);
        b.classList.remove("armed");
      }
    }
  };
  return b;
}

export function btn(text: string, onClick: () => void, cls = "btn"): HTMLButtonElement {
  const b = h("button", { class: cls, type: "button", text }) as HTMLButtonElement;
  b.onclick = onClick;
  return b;
}

export function actions(...kids: (HTMLElement | null | false | undefined)[]): HTMLElement {
  const el = h("div", { class: "act-row" });
  for (const k of kids) if (k) el.append(k);
  return el;
}

/** A svg string as an element. */
export function svgEl(svg: string, cls = ""): HTMLElement {
  const el = h("span", { class: `pic ${cls}`.trim(), "aria-hidden": "true" });
  el.innerHTML = svg;
  return el;
}

/** Number keys 1-9 press the n-th visible button of a list (§6). */
export function numberKeys(root: HTMLElement, sel = ".choice"): (e: KeyboardEvent) => boolean {
  return (e) => {
    if (!/^[1-9]$/.test(e.key) || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return false;
    const list = [...root.querySelectorAll<HTMLButtonElement>(sel)].filter((b) => !b.disabled && b.offsetParent !== null);
    const b = list[Number(e.key) - 1];
    if (!b) return false;
    b.click();
    return true;
  };
}
