// The codex (docs/client/README.md §5.9, `C`): a right-hand sheet with tabs — Learned (the
// one-line reminders from lessons, newest first), then one tab per codex topic in content order
// (people … record, "About this game"). A legend at the top explains the evidence badges. Each
// entry: title, badge, text (terms glossed on first use), and a source line in small italic.
// A search box searches every unlocked entry. Spoiler entries never reach the client before the
// ending; after it they appear under "What the record says".

import type { Mark } from "../../../engine/types/content.ts";
import { badge, badgeLegend } from "../ui/badge.ts";
import { CODEX_TOPICS, TOPIC_TITLES, codexEntries, fold, type CodexEntry } from "../ui/codex-filter.ts";
import { h, note } from "../ui/kit.ts";
import { renderTerms } from "../ui/terms-dom.ts";
import type { PanelSpec } from "./types.ts";
import { tracer } from "../trace.ts";
import { originalsCount, originalsList, allOriginals } from "../ui/artifact.ts";
import { searchOriginals } from "../ui/artifact-model.ts";

export interface CodexParams { tab?: string; entry?: string }

export const codexPanel: PanelSpec<CodexParams | undefined> = {
  id: "codex",
  title: () => "Codex",
  placement: "sheet",
  className: "codex-panel",
  build(ctx, params) {
    const store = ctx.store;
    const all = (): CodexEntry[] => (store.content?.codex ?? []) as unknown as CodexEntry[];
    let openEntry = params?.entry ?? null;
    let tab: string = params?.tab ?? (openEntry ? all().find((e) => e.id === openEntry)?.topic ?? "record" : "learned");
    let query = "";
    const body = h("div", { class: "panel-body codex" });
    // §5.0 rule 4: the three marks explained once, at the head of the codex's first page
    const legend = badgeLegend();
    const search = h("input", { type: "search", placeholder: "Search the codex", "aria-label": "Search the codex" }) as HTMLInputElement;
    const tabs = h("div", { class: "codex-tabs", role: "tablist", "aria-label": "Codex topics" });
    const list = h("div", { class: "codex-list", role: "tabpanel" });
    body.append(legend, search, tabs, list);
    search.oninput = () => { query = search.value; drawList(); };

    const entries = (topic: string | null) => {
      const v = store.view;
      if (!v) return [];
      const extra = v.codex.extra.map((e) => ({ ...e, topic: "record" }));
      if (topic === "after") {
        const open = new Set(v.codex.unlocked);
        return all().filter((e) => e.spoiler && open.has(e.id));
      }
      return codexEntries(all(), v.codex.unlocked, extra, { topic, query });
    };

    const drawTabs = () => {
      tabs.replaceChildren();
      const v = store.view;
      const ended = v?.phase === "ended";
      // §5.9 "The originals" (§5.14) after the topics, before "What the record says"
      const ids = ["learned", ...CODEX_TOPICS, ...(originalsCount(ended) ? ["originals"] : []), ...(ended ? ["after"] : [])];
      for (const id of ids) {
        const n = id === "learned" ? store.ui.learned.length : id === "originals" ? originalsCount(ended) : entries(id).length;
        const b = h("button", { class: "tab", type: "button", role: "tab", "aria-selected": String(tab === id && !query), id: `ctab-${id}` },
          h("span", { text: id === "learned" ? "Learned" : id === "after" ? "What the record says" : id === "originals" ? "The originals" : TOPIC_TITLES[id] ?? id }), h("span", { class: "count", text: String(n) }));
        b.onclick = () => { tab = id; query = ""; search.value = ""; drawTabs(); drawList(); };
        tabs.append(b);
      }
    };

    const entryEl = (e: CodexEntry & { mark: Mark }) => {
      const d = h("details", { class: "centry", id: `entry-${e.id.replace(/\W/g, "_")}` }) as HTMLDetailsElement;
      d.open = e.id === openEntry;
      d.append(
        h("summary", {}, h("span", { class: "ce-title", text: e.title }), " ", badge(e.mark, false, false, e.source, "reader", e.id)),
        h("div", { class: "ce-body" }, ...e.body.split(/\n\n+/).map((p) => h("p", {}, ...renderTerms(store, p)))),
        e.source ? h("p", { class: "source", text: `From the record: ${e.source}` }) : null as unknown as Node,
      );
      d.ontoggle = () => { if (d.open) { openEntry = e.id; tracer.rec("codex", { entry: e.id }); } };
      return d;
    };

    const drawList = () => {
      list.replaceChildren();
      if (query.trim()) {
        const found = entries(null);
        const q = fold(query.trim());
        const learned = store.ui.learned.filter((l) => fold(l.text).includes(q));
        list.append(h("p", { class: "help-line", text: `${found.length + learned.length} found for “${query.trim()}”` }));
        for (const l of learned) list.append(h("p", { class: "learned-line" }, ...renderTerms(store, l.text)));
        for (const e of found) list.append(entryEl(e));
        const ended = store.view?.phase === "ended";
        const originals = searchOriginals(allOriginals().filter((a) => ended || !a.spoiler), query);
        if (originals.length) list.append(originalsList({ spoilers: ended, only: originals }));
        return;
      }
      if (tab === "originals") { list.append(originalsList({ spoilers: store.view?.phase === "ended" })); return; }
      if (tab === "learned") {
        const ls = store.ui.learned;
        if (!ls.length) { list.append(note("Nothing yet. People will tell you how things are done here.")); return; }
        const ul = h("ul", { class: "plain-list learned" });
        for (const l of ls) ul.append(h("li", { class: l.fresh ? "learned-new" : "" }, ...renderTerms(store, l.text)));
        list.append(ul);
        for (const l of ls) l.fresh = false;
        return;
      }
      const es = entries(tab);
      if (tab === "after") list.append(h("h3", { class: "sect-h", text: "What the record says" }));
      if (!es.length) list.append(note("Nothing in this part of the codex yet. Entries open as you learn."));
      for (const e of es) list.append(entryEl(e));
      const opened = list.querySelector<HTMLElement>("details[open]");
      if (opened) requestAnimationFrame(() => opened.scrollIntoView({ block: "nearest" }));
    };

    drawTabs();
    drawList();
    return {
      body,
      initialFocus: (tabs.querySelector('[aria-selected="true"]') as HTMLElement | null) ?? undefined,
      update() { drawTabs(); drawList(); },
      onKey(e) {
        if (e.target instanceof HTMLInputElement) return false;
        if (e.key === "/") { search.focus(); return true; }
        const t = (e.target as HTMLElement).closest(".codex-tabs .tab");
        if (t && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "ArrowRight" || e.key === "ArrowLeft")) {
          const bs = [...tabs.querySelectorAll<HTMLElement>(".tab")];
          const i = bs.indexOf(t as HTMLElement) + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1);
          bs[(i + bs.length) % bs.length].focus();
          return true;
        }
        return false;
      },
    };
  },
};
