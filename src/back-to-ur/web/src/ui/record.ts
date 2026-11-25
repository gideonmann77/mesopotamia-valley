// The record mark (docs/client/README.md §5.0 rule 4): a tiny clay tablet beside a thing the game
// shows about the past — solid for attested in the record, half for inferred, outline for made for
// the game — and the small "From the record" popover with the meaning in a sentence and the full
// citation, on hover, focus or click. Shape alone tells the three apart; the evidence words are
// never drawn on the play surface. The setting "Show the record" (marks / with sources / hidden)
// hides the marks of the play surface only.

import type { Mark } from "../../../engine/types/content.ts";
import { tok, mix } from "../palette.ts";

export const RECORD_MEANING: Record<Mark, string> = {
  attested: "In the record: found in the tablets and excavations of Ur or of its age.",
  inferred: "Inferred: reasoned from evidence elsewhere or from another date.",
  invented: "Made for the game: invented to fill a gap.",
};

const SHAPE: Record<Mark, "solid" | "half" | "outline"> = { attested: "solid", inferred: "half", invented: "outline" };

/** The mark as SVG (12 px): a rounded clay tablet, filled, half filled or in outline, with two wedge lines. */
export function recordSvg(mark: Mark): string {
  const ink = mix(tok("ink"), tok("bitumen"), 0.2).css();
  const clay = tok("clay-tablet").css();
  const shape = SHAPE[mark];
  const body = `M2.5 1.5h7a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 1 9V3a1.5 1.5 0 0 1 1.5-1.5Z`;
  const fill = shape === "solid" ? `<path d="${body}" fill="${clay}"/>` : shape === "half" ? `<path d="M2.5 1.5H6v9H2.5A1.5 1.5 0 0 1 1 9V3a1.5 1.5 0 0 1 1.5-1.5Z" fill="${clay}"/>` : "";
  // the wedge lines on all three keep it a tablet; the fill alone tells them apart
  const wedges = `<path d="M3 4.2h5.5M3 7h4" stroke="${ink}" stroke-width=".9" stroke-linecap="round"${shape === "outline" ? ' stroke-opacity=".6"' : ""}/>`;
  return `<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" data-shape="${shape}">${fill}<path d="${body}" fill="none" stroke="${ink}" stroke-width="1.1"/>${wedges}</svg>`;
}

/** The popover, one for the page; `data-id="record-popover"`. */
let pop: HTMLElement | null = null;
let owner: HTMLElement | null = null;

/**
 * §5.14 the originals: one control the popover gains under its source line (ui/artifact.ts sets
 * it). It returns null when the source leads to no original.
 */
type RecordExtra = (source: string, mark: HTMLElement) => HTMLElement | null;
let recordExtra: RecordExtra | null = null;
export function setRecordExtra(fn: RecordExtra | null): void { recordExtra = fn; }
/** The mark whose popover is open (the artifact view returns focus to it). */
export const recordOwner = (): HTMLElement | null => owner;
const focusInPop = (n: EventTarget | null) => !!(pop && n instanceof Node && pop.contains(n));

export function closeRecord(): boolean {
  if (!pop || pop.hidden) return false;
  pop.hidden = true;
  owner = null;
  return true;
}

export function openRecord(el: HTMLElement): void {
  if (!pop) {
    pop = document.createElement("div");
    pop.className = "record-popover";
    pop.dataset.id = "record-popover";
    pop.setAttribute("role", "tooltip");
    pop.hidden = true;
    document.body.append(pop);
    document.addEventListener("pointerdown", (e) => { if (pop && !pop.contains(e.target as Node) && !(e.target as HTMLElement)?.closest?.(".record-mark")) closeRecord(); }, true);
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      // Escape from the popover's control returns to the mark (§5.14); from the mark it closes
      if (owner && focusInPop(document.activeElement)) { e.stopPropagation(); e.preventDefault(); owner.focus(); return; }
      if (closeRecord()) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    pop.addEventListener("pointerleave", () => { const o = owner; setTimeout(() => { if (o && owner === o && !o.matches(":focus") && !o.matches(":hover") && !focusInPop(document.activeElement)) closeRecord(); }, 250); });
    pop.addEventListener("focusout", (e) => { const o = owner; if (o && e.relatedTarget !== o && !focusInPop(e.relatedTarget)) closeRecord(); });
    pop.addEventListener("keydown", (e) => { if (e.key === "Tab" && owner) { e.preventDefault(); owner.focus(); } });
  }
  const mark = el.dataset.mark as Mark;
  const src = el.dataset.source ?? "";
  pop.replaceChildren();
  const head = document.createElement("p");
  head.className = "rp-head";
  head.textContent = "From the record";
  const meaning = document.createElement("p");
  meaning.className = "rp-meaning";
  meaning.textContent = RECORD_MEANING[mark];
  pop.append(head, meaning);
  if (src) {
    const s = document.createElement("p");
    s.className = "rp-source";
    s.textContent = src;
    pop.append(s);
  }
  const extra = src && recordExtra ? recordExtra(src, el) : null;
  if (extra) {
    pop.append(extra);
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "From the record");
  } else {
    pop.setAttribute("role", "tooltip");
    pop.removeAttribute("aria-label");
  }
  pop.hidden = false;
  owner = el;
  const r = el.getBoundingClientRect();
  const w = Math.min(320, window.innerWidth - 16);
  pop.style.width = `${w}px`;
  const at = placeRecord(r, w, pop.offsetHeight || 140, window.innerWidth, window.innerHeight);
  pop.style.left = `${Math.round(at.left)}px`;
  pop.style.top = `${Math.round(at.top)}px`;
}

/**
 * Where a record popover goes (client §5.4): beside the mark, never over what it describes (the
 * name to its left, the meaning line and the portrait below it): to its right, top aligned; else to
 * its left; only where neither side fits (a narrow window), below it, or above when below would
 * leave the window. Always inside the window by 8 px.
 */
export function placeRecord(r: { left: number; right: number; top: number; bottom: number }, w: number, h: number, vw: number, vh: number): { left: number; top: number } {
  const clampTop = (t: number) => Math.max(8, Math.min(vh - h - 8, t));
  if (r.right + 6 + w <= vw - 8) return { left: r.right + 6, top: clampTop(r.top) };
  if (r.left - 6 - w >= 8) return { left: r.left - 6 - w, top: clampTop(r.top) };
  const left = Math.max(8, Math.min(vw - w - 8, (r.left + r.right) / 2 - w / 2));
  const below = r.bottom + 6;
  return { left, top: below + h > vh - 8 ? Math.max(8, r.top - 6 - h) : below };
}

/**
 * A record mark element (`data-id="record-mark"`). `surface` "play" marks one on the play surface
 * (conversation, here view, trade, tablet), which the setting "hidden" hides; "reader" marks one in
 * the codex, a card or the epilogue, which always shows.
 */
export function recordMark(mark: Mark, source?: string | null, surface: "play" | "reader" = "play", inControl = false, thing?: string | null): HTMLElement {
  // inside another control (a trade row, a name choice) the mark is a picture with its words in a tooltip
  if (inControl) {
    const sp = document.createElement("span");
    sp.className = "record-mark in-control";
    sp.dataset.id = "record-mark";
    sp.dataset.mark = mark;
    sp.dataset.surface = surface;
    sp.setAttribute("role", "img");
    sp.setAttribute("aria-label", RECORD_MEANING[mark]);
    sp.title = RECORD_MEANING[mark];
    sp.innerHTML = recordSvg(mark);
    return sp;
  }
  const el = document.createElement("button");
  el.type = "button";
  el.className = "record-mark";
  el.dataset.id = "record-mark";
  el.dataset.mark = mark;
  el.dataset.surface = surface;
  if (source) el.dataset.source = source;
  // §5.14: the marked thing's id, by which the popover finds the originals the notes name for it
  if (thing) el.dataset.thing = thing;
  el.setAttribute("aria-label", `From the record: ${RECORD_MEANING[mark]}${source ? ` ${source}` : ""}`);
  el.innerHTML = recordSvg(mark);
  el.addEventListener("pointerenter", () => openRecord(el));
  el.addEventListener("pointerleave", () => { if (owner === el) setTimeout(() => { if (owner === el && !el.matches(":focus") && !pop?.matches(":hover") && !focusInPop(document.activeElement)) closeRecord(); }, 250); });
  el.addEventListener("focus", () => { if (owner !== el || !pop || pop.hidden) openRecord(el); });
  el.addEventListener("blur", (e) => { if (owner === el && !focusInPop(e.relatedTarget)) closeRecord(); });
  // §5.14: Tab from the mark moves into the popover's control
  el.addEventListener("keydown", (e) => {
    const ctl = owner === el && pop && !pop.hidden ? pop.querySelector<HTMLElement>("button, a[href]") : null;
    if (e.key === "Tab" && !e.shiftKey && ctl) { e.preventDefault(); e.stopPropagation(); ctl.focus(); }
  });
  el.addEventListener("click", (e) => { e.stopPropagation(); if (owner === el && pop && !pop.hidden) closeRecord(); else openRecord(el); });
  return el;
}

/** The legend at the head of the codex's first page and in Help ("About the record"). */
export function recordLegend(): HTMLElement {
  const el = document.createElement("div");
  el.className = "record-legend";
  el.dataset.id = "about-record";
  const h = document.createElement("h3");
  h.textContent = "About the record";
  el.append(h);
  for (const m of ["attested", "inferred", "invented"] as const) {
    const p = document.createElement("p");
    const i = document.createElement("span");
    i.className = "record-icon";
    i.innerHTML = recordSvg(m);
    p.append(i, ` ${RECORD_MEANING[m]}`);
    el.append(p);
  }
  return el;
}
