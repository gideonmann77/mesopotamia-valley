// The originals (docs/client/README.md §5.14): the one control the "From the record" popover gains,
// the artifact view it grows into (picture, credit, what it is, the text set like a small scholarly
// page with the player's known signs picked out, what is not known, rights, links out), the codex's
// "The originals" list (§5.9) and the tablet viewer's real example (§5.6). Pictures come from the
// game's own server; the only request to another site is the player's own click on a link.

import type { Artifact } from "../../../engine/types/artifact.ts";
import { controlFor, imagesOf, originalsOf } from "../../../content/artifact-index.ts";
import type { Store } from "../store.ts";
import { closeRecord, setRecordExtra } from "./record.ts";
import { h, trapTab } from "./focus.ts";
import { atfLine, factsOf, firstSentence, groupOriginals, knownValues, kindWord, realExampleLine, statusLine, type AtfPart } from "./artifact-model.ts";
import { tracer } from "../trace.ts";

type Art = Omit<Artifact, "used_by"> & { used_by?: string[] };
const IMG_BASE = "artifacts/";

let theStore: Store | null = null;
/** the spoiler originals the ending opened (engine §17.1 originals) */
let after: { artifacts: Art[]; artifact_index: Record<string, string[]> } | null = null;
let fetching = false;

function allArtifacts(): Art[] {
  const c = theStore?.content as unknown as { artifacts?: Art[] } | null;
  return [...(c?.artifacts ?? []), ...(after?.artifacts ?? [])];
}
function index(): Record<string, string[]> {
  const c = theStore?.content as unknown as { artifact_index?: Record<string, string[]> } | null;
  const base = c?.artifact_index ?? {};
  if (!after) return base;
  const out: Record<string, string[]> = { ...base };
  for (const [k, v] of Object.entries(after.artifact_index)) out[k] = [...(out[k] ?? []), ...v];
  return out;
}
/** The originals a source line leads to (engine §3.22 "Reaching an artifact"). */
export const originalsFor = (source: string | null | undefined, thing?: string | null): Art[] => originalsOf(source, allArtifacts(), index(), thing);

/** Wire the popover's control and fetch the ending's originals once the game has ended. */
export function installOriginals(store: Store): void {
  theStore = store;
  setRecordExtra((src, mark) => {
    const found = originalsFor(src, mark.dataset.thing);
    const ctl = controlFor(found, allArtifacts());
    if (!ctl) return null;
    const b = h("button", { type: "button", class: "rp-original", "data-id": "record-original" });
    if (ctl.thumb) b.append(h("img", { src: IMG_BASE + ctl.thumb, alt: "", width: "40", height: "40", loading: "lazy", decoding: "async" }));
    b.append(h("span", { text: ctl.label }));
    b.addEventListener("click", (e) => { e.stopPropagation(); closeRecord(); openOriginals(found, mark); });
    return b;
  });
  const check = () => {
    const v = store.view;
    if (!v || v.phase !== "ended" || after || fetching || !store.gameId) return;
    fetching = true;
    fetch(`/api/games/${encodeURIComponent(store.gameId)}/originals`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j && Array.isArray(j.artifacts)) after = j; })
      .catch(() => { /* the ending's originals stay closed */ })
      .finally(() => { fetching = false; });
  };
  store.on("view", check);
  check();
}

/** The tablet viewer's line (§5.6): " A real tablet of this kind: UET 5 411." or "". */
export const realExample = (kind: string | null | undefined): string => realExampleLine(allArtifacts(), kind);

// ------------------------------------------------------------------ the artifact view

let open: { overlay: HTMLElement; close: () => void } | null = null;

export function closeOriginals(): boolean {
  if (!open) return false;
  open.close();
  return true;
}

/** Open the artifact view over the current view for these originals; focus returns to `from`. */
export function openOriginals(found: readonly Art[], from: HTMLElement | null): void {
  closeOriginals();
  if (!found.length) return;
  const arts = allArtifacts();
  const overlay = h("div", { class: "original-overlay", "data-id": "original" });
  const sheet = h("div", { class: "original-sheet", role: "dialog", "aria-modal": "true", "aria-labelledby": "original-title" });
  const closeBtn = h("button", { type: "button", class: "original-close", "data-id": "original-close", text: "Close" });
  const body = h("div", { class: "original-body" });
  sheet.append(h("div", { class: "original-bar" }, closeBtn), body);
  overlay.append(sheet);
  let zoomed: HTMLElement | null = null;

  const showList = () => {
    zoomed = null;
    body.replaceChildren(
      h("h2", { class: "original-title", id: "original-title", text: `${found.length} originals behind this` }),
      h("ul", { class: "original-list" }, ...found.map((a) => {
        const b = rowButton(a, arts, "original-choice");
        b.onclick = () => showOne(a, true);
        return h("li", {}, b);
      })),
    );
    (body.querySelector("button") as HTMLElement | null)?.focus();
  };

  const showOne = (a: Art, fromList: boolean) => {
    zoomed = null;
    tracer.rec("codex", { entry: a.id });
    body.replaceChildren();
    if (fromList) {
      const back = h("button", { type: "button", class: "original-back", text: `All ${found.length}` });
      back.onclick = showList;
      body.append(back);
    }
    body.append(...detail(a, arts, (fig) => { zoomed = fig; }));
    body.scrollTop = 0;
    sheet.scrollTop = 0;
    (body.querySelector<HTMLElement>(".original-title") ?? closeBtn).focus({ preventScroll: true });
  };

  const onKey = (e: KeyboardEvent) => {
    if (!overlay.isConnected) return;
    if (e.key === "Escape") {
      e.preventDefault(); e.stopPropagation();
      const z = zoomed?.querySelector<HTMLElement>(".original-zoom");
      if (zoomed?.classList.contains("zoomed") && z) { z.click(); z.focus(); return; }
      close();
      return;
    }
    if (trapTab(sheet, e)) { e.stopPropagation(); return; }
    // the game's keys stop here; arrows pan a closer look, otherwise they scroll the page
    if (zoomed?.classList.contains("zoomed") && /^Arrow/.test(e.key)) {
      const pane = zoomed.querySelector<HTMLElement>(".original-frame");
      if (pane) {
        const d = 80;
        pane.scrollBy({ left: e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0, top: e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0 });
        e.preventDefault();
      }
    }
    e.stopPropagation();
  };
  const close = () => {
    document.removeEventListener("keydown", onKey, true);
    overlay.remove();
    open = null;
    if (from?.isConnected) from.focus({ preventScroll: true });
  };
  closeBtn.onclick = close;
  overlay.addEventListener("pointerdown", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", onKey, true);
  document.body.append(overlay);
  open = { overlay, close };
  if (found.length > 1) showList();
  else showOne(found[0], false);
}

function thumbOf(a: Art, arts: readonly Art[]): HTMLElement {
  const im = imagesOf(a, arts)[0];
  if (im && a.images.length) return h("img", { class: "or-thumb", src: IMG_BASE + im.thumb, alt: "", width: "40", height: "40", loading: "lazy", decoding: "async" });
  const s = h("span", { class: "or-thumb or-none", "aria-hidden": "true" });
  s.innerHTML = `<svg viewBox="0 0 40 40" width="40" height="40"><rect x="9" y="5" width="22" height="30" rx="5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M14 14h12M14 20h9M14 26h11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>`;
  return s;
}

function rowButton(a: Art, arts: readonly Art[], dataId: string): HTMLButtonElement {
  return h("button", { type: "button", class: "original-row", "data-id": dataId },
    thumbOf(a, arts),
    h("span", { class: "or-text" }, h("span", { class: "or-title", text: a.title }), h("span", { class: "or-about", text: `${kindWord(a.kind)}. ${firstSentence(a.about)}` })));
}

function detail(a: Art, arts: readonly Art[], onFigure: (fig: HTMLElement) => void): Node[] {
  const out: Node[] = [];
  // 2. the picture, its views, the credit directly beneath
  const own = a.images.length > 0;
  const imgs = imagesOf(a, arts);
  const parent = a.part_of ? arts.find((x) => x.id === a.part_of) : undefined;
  if (imgs.length) {
    const fig = h("figure", { class: own ? "original-figure" : "original-figure small" });
    const frame = h("div", { class: "original-frame" });
    const img = h("img", { class: "original-img", loading: "lazy", decoding: "async" }) as HTMLImageElement;
    const cap = h("figcaption", { class: "original-credit" });
    const zoom = h("button", { type: "button", class: "original-zoom", "data-id": "original-zoom", text: "Look closer" });
    const views = h("div", { class: "original-views", role: "group", "aria-label": "Views" });
    const show = (i: number) => {
      const im = imgs[i];
      img.src = IMG_BASE + im.file;
      img.alt = im.alt;
      img.width = im.w;
      img.height = im.h;
      cap.replaceChildren(h("span", { text: own ? im.credit : `From the ${parent?.title ?? "collection"}. ${im.credit}` }));
      views.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-pressed", String(k === i)));
    };
    const toggle = () => {
      fig.classList.toggle("zoomed");
      zoom.textContent = fig.classList.contains("zoomed") ? "Back to the whole" : "Look closer";
    };
    zoom.onclick = toggle;
    img.addEventListener("click", toggle);
    // dragging moves a closer look
    let drag: { x: number; y: number; l: number; t: number } | null = null;
    frame.addEventListener("pointerdown", (e) => { if (fig.classList.contains("zoomed")) { drag = { x: e.clientX, y: e.clientY, l: frame.scrollLeft, t: frame.scrollTop }; frame.setPointerCapture(e.pointerId); } });
    frame.addEventListener("pointermove", (e) => { if (drag) { frame.scrollLeft = drag.l - (e.clientX - drag.x); frame.scrollTop = drag.t - (e.clientY - drag.y); } });
    frame.addEventListener("pointerup", () => { drag = null; });
    if (own && imgs.length > 1) {
      imgs.forEach((im, i) => {
        const b = h("button", { type: "button", class: "original-view", "data-id": "original-view", "aria-pressed": "false", "aria-label": im.view, title: im.view },
          h("img", { src: IMG_BASE + im.thumb, alt: "", width: "40", height: "40", loading: "lazy", decoding: "async" }));
        b.onclick = () => show(i);
        views.append(b);
      });
    }
    frame.append(img);
    fig.append(frame, cap, h("div", { class: "original-tools" }, own ? zoom : null, views.childElementCount ? views : null));
    show(0);
    onFigure(fig);
    out.push(fig);
  } else {
    out.push(h("p", { class: "original-noimage", text: "No open photograph of it can be shown here." }));
  }
  // 3–5. title, kind, the wrong citation; what it is; the facts
  out.push(h("h2", { class: "original-title", id: "original-title", tabindex: "-1", text: a.title }));
  out.push(h("p", { class: "original-kind", text: kindWord(a.kind) + (a.corrected ? `. ${a.corrected}` : "") }));
  out.push(h("p", { class: "original-about", text: a.about }));
  const facts = factsOf(a);
  if (facts.length) {
    const dl = h("dl", { class: "original-facts" });
    for (const [k, v] of facts) dl.append(h("dt", { text: k }), h("dd", { text: v }));
    out.push(dl);
  }
  // 6. the text
  const t = a.texts;
  if (t.translit || t.rendering) {
    const page = h("section", { class: "original-text" + (t.translit && t.rendering ? " two" : ""), "aria-label": "The text" });
    if (t.translit) page.append(translitCol(t.translit));
    if (t.rendering) {
      const col = h("div", { class: "ot-rendering" }, h("h3", { class: "ot-h", text: t.rendering.status === "summary" ? "What it says" : "Translation" }));
      for (const p of t.rendering.text.split(/\n+/)) col.append(h("p", { text: p }));
      col.append(h("p", { class: "ot-status", text: statusLine(t.rendering) }));
      if (t.correction) col.append(h("p", { class: "ot-correction" }, h("span", { class: "ot-correction-label", text: "Note on the translation" }), " ", t.correction));
      page.append(col);
    }
    out.push(page);
  }
  // 7. not known
  if (a.unknown.length) out.push(h("section", { class: "original-unknown" }, h("h3", { class: "ot-h", text: "Not known" }), h("ul", {}, ...a.unknown.map((u) => h("li", { text: u })))));
  // 8. rights and credits
  const rights = h("details", { class: "original-rights" }, h("summary", { text: "Rights and credits" }));
  if (a.rights) rights.append(h("p", { text: a.rights }));
  for (const im of a.images) rights.append(h("p", { class: "or-credit" }, `${im.view}: ${im.credit} (${im.licence}). `, link("Source", im.source_url)));
  if (t.translit) rights.append(h("p", { text: `Transliteration: ${t.translit.source}, ${t.translit.licence}.` }));
  out.push(rights);
  // 9. links out
  if (a.links.length) out.push(h("section", { class: "original-links" }, h("h3", { class: "ot-h", text: "Where to find it" }), h("ul", {}, ...a.links.map((l) => h("li", {}, link(l.label, l.url))))));
  return out;
}

const link = (label: string, url: string) => h("a", { href: url, target: "_blank", rel: "noopener noreferrer", "aria-label": `${label} (opens in a new tab)`, text: label });

/** The transliteration column, the player's known signs picked out with the tablet's gloss card. */
function translitCol(tr: NonNullable<Art["texts"]["translit"]>): HTMLElement {
  const store = theStore;
  const known = store?.view?.literacy.known_signs ?? [];
  const values = knownValues(known);
  const col = h("div", { class: "ot-translit", lang: "akk-Latn" }, h("h3", { class: "ot-h", text: "Transliteration" }));
  const card = h("div", { class: "gloss-card ot-card", role: "tooltip", hidden: "" });
  const glyphs = new Map(((store?.content?.signs ?? []) as { id: string; glyph: string }[]).map((s) => [s.id, s.glyph]));
  const showCard = (el: HTMLElement, id: string) => {
    const k = known.find((s) => s.id === id);
    if (!k) return;
    card.replaceChildren(
      h("div", { class: "gloss-head" }, h("span", { class: "gloss-glyph", text: glyphs.get(id) ?? "", "aria-hidden": "true" }),
        h("div", {}, h("div", { class: "gloss-read" }, h("i", { text: k.translit })), h("div", { class: "gloss-mean", text: k.meaning }))),
      h("p", { class: "gloss-src", text: k.source ? `From the record: ${k.source}` : "" }),
    );
    card.hidden = false;
    const cr = col.getBoundingClientRect(), er = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(cr.width - card.offsetWidth, er.left - cr.left + er.width / 2 - card.offsetWidth / 2));
    const above = er.top - cr.top - card.offsetHeight - 6;
    card.style.left = `${Math.round(x)}px`;
    card.style.top = `${Math.round(above >= 0 ? above : er.bottom - cr.top + 6)}px`;
  };
  const hide = () => { card.hidden = true; };
  const ol = h("ol", { class: tr.lines.some((x) => atfLine(x, values)?.kind === "line" && (atfLine(x, values) as { n: string | null }).n) ? "ot-lines" : "ot-lines no-n" });
  for (const raw of tr.lines) {
    const l = atfLine(raw, values);
    if (!l) continue;
    if (l.kind === "head") { ol.append(h("li", { class: "ot-head", text: l.text })); continue; }
    if (l.kind === "note") { ol.append(h("li", { class: "ot-note", text: l.text })); continue; }
    const li = h("li", { class: "ot-line" }, h("span", { class: "ot-n", text: l.n ?? "" }));
    const words = h("span", { class: "ot-words" });
    l.words.forEach((w, i) => {
      if (i) words.append(" ");
      for (const p of w) words.append(partEl(p, showCard, hide), p.sep);
    });
    li.append(words);
    ol.append(li);
  }
  col.append(ol, card, h("p", { class: "ot-status", text: `After ${tr.source}.` }));
  return col;
}

function partEl(p: AtfPart, showCard: (el: HTMLElement, id: string) => void, hide: () => void): HTMLElement {
  const tag = p.det ? "sup" : "span";
  const el = h(tag, { class: `${p.sum ? "ot-sum" : "ot-akk"}${p.sign ? " sign known" : ""}`, text: p.text });
  if (p.sign) {
    const id = p.sign;
    el.tabIndex = 0;
    el.setAttribute("aria-label", `${p.text}, a sign you know`);
    el.addEventListener("pointerenter", () => showCard(el, id));
    el.addEventListener("focus", () => showCard(el, id));
    el.addEventListener("pointerleave", hide);
    el.addEventListener("blur", hide);
  }
  return el;
}

// ------------------------------------------------------------------ the codex's "The originals" (§5.9)

/** The originals grouped by kind; each row opens the artifact view. */
export function originalsList(opts: { spoilers: boolean; only?: readonly Art[] }): HTMLElement {
  const arts = allArtifacts();
  const wrap = h("div", { class: "originals", "data-id": "originals" });
  const groups = groupOriginals(opts.only ?? arts, { spoilers: opts.spoilers });
  if (!groups.length) { wrap.append(h("p", { class: "note", text: "No originals to show." })); return wrap; }
  for (const g of groups) {
    wrap.append(h("h3", { class: "sect-h", text: g.heading }));
    const ul = h("ul", { class: "originals-list" });
    for (const { a, children } of g.items) {
      const b = rowButton(a, arts, "original-row");
      b.onclick = () => openOriginals([a], b);
      const li = h("li", {}, b);
      if (children.length) {
        const sub = h("ul", { class: "originals-sub" });
        for (const c of children) {
          const cb = h("button", { type: "button", class: "original-row sub", "data-id": "original-row", text: c.title });
          cb.onclick = () => openOriginals([c], cb);
          sub.append(h("li", {}, cb));
        }
        li.append(sub);
      }
      ul.append(li);
    }
    wrap.append(ul);
  }
  return wrap;
}

/** How many originals the codex lists. */
export const originalsCount = (spoilers: boolean) => allArtifacts().filter((a) => spoilers || !a.spoiler).length;
export const allOriginals = () => allArtifacts();
