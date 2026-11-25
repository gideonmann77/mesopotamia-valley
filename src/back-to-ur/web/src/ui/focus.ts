// Focus handling (§5.1, §6): focusable discovery, a trap within an element, and return.

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest("[hidden]") && el.offsetParent !== null);
}

/** Keep Tab / Shift+Tab inside root. Returns true when the key was handled. */
export function trapTab(root: HTMLElement, e: KeyboardEvent): boolean {
  if (e.key !== "Tab") return false;
  const f = focusables(root);
  if (!f.length) {
    e.preventDefault();
    return true;
  }
  const i = f.indexOf(document.activeElement as HTMLElement);
  const next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : i === -1 || i === f.length - 1 ? 0 : i + 1;
  e.preventDefault();
  f[next].focus();
  return true;
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<Record<string, string>> = {}, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else el.setAttribute(k, v);
  }
  for (const k of kids) if (k) el.append(k);
  return el;
}
