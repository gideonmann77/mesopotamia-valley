// The cast sheet (docs/client/README.md §11): a dev page that draws everyone side by side with his
// name and title — by district (`/#cast`, `/#cast=district.karum`), or in shot mode by the shot
// names `cast:{district}`, `cast:sample` (a child, an old person, a soldier, a slave woman and a
// priest) and `cast:{id},{id},…`. It is how the figures are checked for likeness and difference:
// the same renderer and specs as the map, larger. `castGroups`/`castSample`/`parseCast` are pure.

import type { ContentBundle } from "./api.ts";
import { figureFor } from "./figures/spec.ts";
import { drawFigure } from "./figures/people.ts";
import { Pen } from "./tiles/pen.ts";
import { tok } from "./palette.ts";
import { who, type Who } from "./townsfolk.ts";
import { h } from "./ui/focus.ts";

export type CastSel = { kind: "all" } | { kind: "district"; district: string } | { kind: "sample" } | { kind: "people"; ids: string[] };

/** The cast sheet a hash asks for: `cast` or `cast=district.x`, or a `cast:…` shot name; else null. */
export function parseCast(hash: string, shot: string | null): CastSel | null {
  const sel = (s: string): CastSel => (s === "" ? { kind: "all" } : s === "sample" ? { kind: "sample" } : s.startsWith("district.") ? { kind: "district", district: s } : { kind: "people", ids: s.split(",").filter(Boolean) });
  if (shot?.startsWith("cast:")) return sel(shot.slice(5));
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  return q.has("cast") ? sel(q.get("cast") ?? "") : null;
}

/** A child, an old person, a soldier, a slave woman and a priest from the townspeople, in that order. */
export function castSample(c: ContentBundle): string[] {
  const t = c.townspeople ?? [];
  const first = (f: (x: (typeof t)[number]) => boolean) => t.find(f)?.id;
  return [
    first((x) => x.looks?.age === "child"),
    first((x) => x.looks?.age === "old" && x.role !== "soldier"),
    first((x) => x.role === "soldier"),
    first((x) => x.class === "wardum" && x.sex === "f" && x.role === "slave") ?? first((x) => x.class === "wardum" && x.sex === "f"),
    first((x) => /priest/.test(x.role)),
  ].filter((x): x is string => !!x);
}

/** Who goes on the sheet, by district (principals by their home's district), in name order. */
export function castGroups(c: ContentBundle, sel: CastSel): { district: string; people: Who[] }[] {
  if (sel.kind === "sample" || sel.kind === "people") {
    const ids = sel.kind === "sample" ? castSample(c) : sel.ids;
    return [{ district: sel.kind === "sample" ? "Sample" : "Chosen", people: ids.map((id) => who(c, id)).filter((x): x is Who => !!x) }];
  }
  const all = [...c.people.map((p) => p.id), ...(c.townspeople ?? []).map((p) => p.id)].map((id) => who(c, id)!).filter(Boolean);
  const by = new Map<string, Who[]>();
  for (const w of all) {
    const d = w.district ?? "";
    if (sel.kind === "district" && d !== sel.district) continue;
    by.set(d, [...(by.get(d) ?? []), w]);
  }
  for (const xs of by.values()) xs.sort((a, b) => Number(b.principal) - Number(a.principal) || a.name.localeCompare(b.name));
  return [...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([district, people]) => ({ district, people }));
}

/** Draw the sheet into `root`. */
export function renderCast(root: HTMLElement, c: ContentBundle, sel: CastSel) {
  const groups = castGroups(c, sel);
  const big = sel.kind === "sample" || sel.kind === "people";
  const scale = big ? 4 : 2;
  const W = big ? 200 : 92, H = big ? 260 : 112;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const districtName = (id: string) => c.districts.find((d) => d.id === id)?.name ?? (id || "Elsewhere");
  root.replaceChildren(h("h1", { class: "cast-title", text: big ? "The cast: side by side" : sel.kind === "district" ? `The cast: ${districtName(sel.district)}` : "The cast" }));
  root.className = `cast-sheet${big ? " big" : ""}`;
  for (const g of groups) {
    const grid = h("div", { class: "cast-grid" });
    root.append(h("section", { class: "cast-group" }, h("h2", { text: `${big ? g.district : districtName(g.district)} (${g.people.length})` }), grid));
    for (const w of g.people) {
      const cv = h("canvas", { width: String(W * dpr), height: String(H * dpr), "aria-hidden": "true" });
      cv.style.width = `${W}px`;
      cv.style.height = `${H}px`;
      const ctx = cv.getContext("2d")!;
      ctx.scale(dpr, dpr);
      const pen = new Pen(ctx, dpr * scale);
      ctx.save();
      ctx.scale(scale, scale);
      // the ground he stands on
      pen.begin().ellipse(W / scale / 2, H / scale - 6, 9, 2.4).fill(tok("dust"));
      drawFigure(pen, figureFor(w), W / scale / 2, H / scale - 6, { dir: 1, back: false, walk: null, gesture: 0, shift: 0, contrast: 1, work: 0.4 });
      ctx.restore();
      const k = w.looks;
      grid.append(h("figure", { class: `cast-card${w.principal ? " principal" : ""}`, "data-id": `cast-${w.id}` }, cv,
        h("figcaption", {}, h("span", { class: "cast-name", text: w.name }), h("span", { class: "cast-role", text: w.title }),
          big && k ? h("span", { class: "cast-tokens", text: [k.age, k.build, k.garment, k.colour, k.trim, k.head, k.carried].filter(Boolean).join(" · ") }) : null)));
    }
  }
}
