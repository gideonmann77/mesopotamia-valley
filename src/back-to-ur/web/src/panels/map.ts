// The map (docs/client/README.md §5.8, `M`): the city plan drawn as a large clay plan tablet
// that slides out of a wrapping cloth. Districts are incised outlines; a visited district shows
// its plan incised from the content grid (walls and house walls as cut lines, water as a double
// line, the rampart hatched, the ziggurat stepped); visited places are labelled in Gentium and
// unvisited ones stay blank. The player's district carries a small figure; each open
// commission's markers a knotted cord on its district (and place when given). Labels are English.

import type { View } from "../api.ts";
import { alpha, mix, tok } from "../palette.ts";
import { rngFor } from "../rng.ts";
import { h, note } from "../ui/kit.ts";
import { PLAN_H, PLAN_W, planBoxes, placeOnPlan, type Box } from "../ui/map-layout.ts";
import { cordSvg, playerMarkSvg } from "../ui/pictures.ts";
import type { PanelSpec } from "./types.ts";

interface District { id: string; name: string; map: string[]; places: Record<string, string> }
type Legend = Record<string, { tile: string }>;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function findLetter(map: string[], ch: string): { x: number; y: number } | null {
  for (let y = 0; y < map.length; y++) {
    const x = map[y].indexOf(ch);
    if (x >= 0) return { x, y };
  }
  return null;
}

/** The incised plan of one visited district, inside its box. */
function districtPlan(d: District, b: Box, legend: Legend): string {
  const gh = d.map.length, gw = Math.max(...d.map.map((r) => r.length));
  const cw = b.w / gw, ch = b.h / gh;
  const cut = alpha(tok("clay-tablet-shadow"), 0.85).css(), lip = alpha(tok("clay-tablet-light"), 0.9).css();
  let walls = "", water = "", ramp = "", zig = "";
  const tileAt = (x: number, y: number) => legend[d.map[y]?.[x] ?? " "]?.tile ?? "";
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const t = tileAt(x, y);
    const px = b.x + x * cw, py = b.y + y * ch;
    if (t === "wall" || t === "house_wall" || t === "temple_wall") {
      // a cut line along the edges facing non-wall tiles
      const isW = (xx: number, yy: number) => ["wall", "house_wall", "temple_wall", "door"].includes(tileAt(xx, yy));
      if (!isW(x, y - 1)) walls += `M${px.toFixed(1)} ${py.toFixed(1)}h${cw.toFixed(1)}`;
      if (!isW(x, y + 1)) walls += `M${px.toFixed(1)} ${(py + ch).toFixed(1)}h${cw.toFixed(1)}`;
      if (!isW(x - 1, y)) walls += `M${px.toFixed(1)} ${py.toFixed(1)}v${ch.toFixed(1)}`;
      if (!isW(x + 1, y)) walls += `M${(px + cw).toFixed(1)} ${py.toFixed(1)}v${ch.toFixed(1)}`;
    } else if (t === "water" || t === "canal" || t === "river" || t === "quay_water") {
      water += `M${px.toFixed(1)} ${py.toFixed(1)}h${cw.toFixed(1)}v${ch.toFixed(1)}h${(-cw).toFixed(1)}z`;
    } else if (t === "rampart") {
      ramp += `M${px.toFixed(1)} ${(py + ch).toFixed(1)}l${cw.toFixed(1)} ${(-ch).toFixed(1)}`;
    } else if (t === "field" && y % 2 === 0) {
      zig += `M${(px + 1).toFixed(1)} ${(py + ch / 2).toFixed(1)}h${(cw - 2).toFixed(1)}`;
    }
  }
  const waterFill = mix(tok("clay-tablet"), tok("clay-tablet-shadow"), 0.22).css();
  return `<g class="dplan">
<path d="${water}" fill="${waterFill}"/>
<path d="${zig}" stroke="${alpha(tok("clay-tablet-shadow"), 0.4).css()}" stroke-width=".8" fill="none"/>
<path d="${ramp}" stroke="${cut}" stroke-width=".9" fill="none"/>
<path d="${walls}" transform="translate(.7 .7)" stroke="${lip}" stroke-width="1" fill="none"/>
<path d="${walls}" stroke="${cut}" stroke-width="1.1" fill="none" stroke-linecap="square"/>
</g>`;
}

export function planSvg(v: View, districts: District[], legend: Legend, jobFocus: string | null): string {
  const boxes = planBoxes(districts.map((d) => d.id));
  const visitedD = new Set(v.player.visited_districts);
  const visitedP = new Set(v.player.visited_places);
  const r = rngFor("plan");
  const cut = alpha(tok("clay-tablet-shadow"), 0.8).css(), lip = alpha(tok("clay-tablet-light"), 0.95).css();
  let out = "", labels = "", marks = "";
  // the river along the west and the harbour channel, a double incised line
  const river = "M40 0C70 160 30 300 60 460S30 640 50 700";
  out += `<path d="${river}" stroke="${cut}" stroke-width="1.4" fill="none"/><path d="${river}" transform="translate(16 0)" stroke="${cut}" stroke-width="1.4" fill="none"/>`;
  const canal = "M740 0C760 120 745 300 760 480S740 640 760 700";
  out += `<path d="${canal}" stroke="${cut}" stroke-width="1.4" fill="none"/><path d="${canal}" transform="translate(12 0)" stroke="${cut}" stroke-width="1.4" fill="none"/>`;
  for (const d of districts) {
    const b = boxes.get(d.id);
    if (!b) continue;
    const seen = visitedD.has(d.id);
    // the incised outline, slightly irregular (a stylus line)
    const j = () => (r() - 0.5) * 3;
    const path = `M${b.x + j()} ${b.y + j()}L${b.x + b.w + j()} ${b.y + j()}L${b.x + b.w + j()} ${b.y + b.h + j()}L${b.x + j()} ${b.y + b.h + j()}Z`;
    out += `<path d="${path}" transform="translate(1 1.2)" stroke="${lip}" stroke-width="1.6" fill="none"/><path d="${path}" stroke="${cut}" stroke-width="${seen ? 2 : 1.4}" fill="none"${seen ? "" : ` stroke-dasharray="7 5"`}/>`;
    if (seen) {
      out += districtPlan(d, b, legend);
      labels += `<text x="${b.x + 6}" y="${b.y - 6}" class="dname">${esc(d.name)}</text>`;
      const gh = d.map.length, gw = Math.max(...d.map.map((x) => x.length));
      for (const [ch, pid] of Object.entries(d.places)) {
        if (!visitedP.has(pid)) continue;
        const at = findLetter(d.map, ch);
        if (!at) continue;
        const p = placeOnPlan(b, gw, gh, at);
        labels += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.6" fill="${cut}"/><text x="${(p.x + 5).toFixed(1)}" y="${(p.y + 4).toFixed(1)}" class="pname" data-place="${esc(pid)}"></text>`;
      }
    }
  }
  // the ziggurat of Nanna: a stepped rectangle in the precinct
  const zb = boxes.get("district.precinct");
  if (zb) {
    const cx = zb.x + zb.w * 0.5, cy = zb.y + zb.h * 0.42;
    for (const [w, hh] of [[96, 60], [66, 40], [38, 22]] as const) out += `<rect x="${cx - w / 2}" y="${cy - hh / 2}" width="${w}" height="${hh}" transform="translate(1 1.2)" fill="none" stroke="${lip}" stroke-width="1.4"/><rect x="${cx - w / 2}" y="${cy - hh / 2}" width="${w}" height="${hh}" fill="none" stroke="${cut}" stroke-width="1.6"/>`;
  }
  // the player's figure in his district (at his place when on the plan)
  const pd = boxes.get(v.player.district);
  if (pd) {
    const d = districts.find((x) => x.id === v.player.district)!;
    const ch = Object.entries(d.places).find(([, id]) => id === v.player.place)?.[0];
    const at = ch ? findLetter(d.map, ch) : null;
    const gh = d.map.length, gw = Math.max(...d.map.map((x) => x.length));
    const p = at ? placeOnPlan(pd, gw, gh, at) : { x: pd.x + pd.w / 2, y: pd.y + pd.h / 2 };
    // §5.8: the figure says in words that it is the player
    marks += `<g data-id="you-are-here"><circle class="pulse" cx="${p.x.toFixed(1)}" cy="${(p.y - 3).toFixed(1)}" r="9"/>${playerMarkSvg(p.x, p.y - 3)}<text class="you-here" x="${(p.x + 9).toFixed(1)}" y="${(p.y - 6).toFixed(1)}">You are here</text></g>`;
  }
  // C17: where the guide leads, ringed and pulsing (engine §16 view.guide)
  const gt = v.guide?.primary;
  const gb = gt ? boxes.get(gt.district) : undefined;
  if (gt && gb) {
    const d = districts.find((x) => x.id === gt.district)!;
    const ch = gt.place ? Object.entries(d.places).find(([, id]) => id === gt.place)?.[0] : undefined;
    const at = ch ? findLetter(d.map, ch) : null;
    const gh = d.map.length, gw = Math.max(...d.map.map((x) => x.length));
    const p = at ? placeOnPlan(gb, gw, gh, at) : { x: gb.x + gb.w / 2, y: gb.y + gb.h / 2 };
    marks += `<g data-id="guide-target" data-title="${esc(gt.title)}"><circle class="pulse guide" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="11"/><text class="you-here" x="${(p.x + 13).toFixed(1)}" y="${(p.y + 16).toFixed(1)}">${esc(gt.title)}</text></g>`;
  }
  // knotted cords for the commissions' markers
  for (const job of v.jobs) {
    if (/^closed/.test(job.status) || job.status === "returned") continue;
    job.markers.forEach((m, i) => {
      const b = boxes.get(m.district);
      if (!b) return;
      const d = districts.find((x) => x.id === m.district)!;
      const ch = m.place ? Object.entries(d.places).find(([, id]) => id === m.place)?.[0] : undefined;
      const at = ch ? findLetter(d.map, ch) : null;
      const gh = d.map.length, gw = Math.max(...d.map.map((x) => x.length));
      const p = at ? placeOnPlan(b, gw, gh, at) : { x: b.x + b.w - 18 - i * 14, y: b.y + 26 };
      marks += `<g class="cord${jobFocus === job.id ? " focus" : ""}">${cordSvg(p.x, p.y, jobFocus && jobFocus !== job.id ? 0.8 : 1)}</g>`;
    });
  }
  return `${out}<g class="labels">${labels}</g><g class="marks">${marks}</g>`;
}

export const mapPanel: PanelSpec<{ job?: string } | undefined> = {
  id: "map",
  title: () => "The plan of the city",
  placement: "scene",
  className: "map-panel",
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body map" });
    const draw = () => {
      body.replaceChildren();
      const v = store.view, c = store.content;
      if (!v || !c) return;
      const districts = c.districts as unknown as District[];
      const legend = c.legend as unknown as Legend;
      const wrap = h("div", { class: "plan-wrap" });
      const cloth = h("div", { class: "plan-cloth", "aria-hidden": "true" });
      const fig = h("figure", { class: "plan" });
      const n = Math.floor(rngFor("plan-n")() * 1e6);
      fig.innerHTML = `<svg viewBox="-20 -30 ${PLAN_W + 40} ${PLAN_H + 50}" role="img" aria-label="The plan of the city, with the districts you have walked">
<defs><filter id="pgrain${n}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 ${(tok("clay-tablet-shadow").r / 255).toFixed(3)} 0 0 0 0 ${(tok("clay-tablet-shadow").g / 255).toFixed(3)} 0 0 0 0 ${(tok("clay-tablet-shadow").b / 255).toFixed(3)} 0 0 0 .14 -.03"/><feComposite in2="SourceGraphic" operator="in"/></filter>
<radialGradient id="ppill${n}" cx="45%" cy="40%" r="75%"><stop offset="0" stop-color="${tok("clay-tablet-light").css()}"/><stop offset=".7" stop-color="${tok("clay-tablet").css()}"/><stop offset="1" stop-color="${mix(tok("clay-tablet"), tok("clay-tablet-shadow"), 0.3).css()}"/></radialGradient></defs>
<rect x="-14" y="-22" width="${PLAN_W + 28}" height="${PLAN_H + 36}" rx="34" transform="translate(2 5)" fill="${alpha(tok("bitumen"), 0.3).css()}"/>
<rect x="-14" y="-22" width="${PLAN_W + 28}" height="${PLAN_H + 36}" rx="34" fill="url(#ppill${n})" stroke="${mix(tok("clay-tablet"), tok("clay-tablet-shadow"), 0.5).css()}" stroke-width="3"/>
<rect x="-14" y="-22" width="${PLAN_W + 28}" height="${PLAN_H + 36}" rx="34" fill="${tok("clay-tablet").css()}" filter="url(#pgrain${n})"/>
${planSvg(v, districts, legend, params?.job ?? null)}
</svg>`;
      // fill place labels with names from content (kept out of the string builder for escaping)
      for (const t of fig.querySelectorAll<SVGTextElement>("text.pname")) t.textContent = store.nameOf(t.dataset.place!);
      wrap.append(fig, cloth);
      // the cloth only ever slides away: it is gone when its animation ends (or would have), so a
      // paused or skipped animation never leaves it over the plan
      if (!store.ui.reducedMotion && !store.ui.shot) {
        wrap.classList.add("unroll");
        cloth.addEventListener("animationend", () => cloth.remove());
        setTimeout(() => cloth.remove(), 260);
      } else cloth.remove();
      body.append(wrap);
      // the legend and a text list (the plan is also given in words, §10)
      const visited = v.player.visited_districts.map((id) => {
        const places = v.player.visited_places.filter((p) => store.place(p)?.district === id).map((p) => store.nameOf(p));
        return h("li", {}, h("strong", { text: store.nameOf(id) }), places.length ? `: ${places.join(", ")}` : "");
      });
      const markers = v.jobs.filter((j) => !/^closed/.test(j.status) && j.status !== "returned").flatMap((j) => j.markers.map((m) => h("li", { text: `${j.title}: ${[m.person ? store.nameOf(m.person) : null, m.place ? store.nameOf(m.place) : null, store.nameOf(m.district)].filter(Boolean).join(", ")}` })));
      body.append(h("div", { class: "plan-key" },
        h("div", {}, h("h3", { class: "sect-h", text: "Walked" }), h("ul", { class: "plain-list compact" }, ...visited)),
        h("div", {}, h("h3", { class: "sect-h", text: "Key" }), h("ul", { class: "plain-list compact key" },
          h("li", {}, h("span", { class: "k-fig", "aria-hidden": "true" }), `You are in ${store.nameOf(v.player.district)}${v.player.place ? `, at ${store.nameOf(v.player.place)}` : ""}`),
          h("li", {}, h("span", { class: "k-cord", "aria-hidden": "true" }), markers.length ? "A knotted cord: a commission's mark" : "Knotted cords mark commissions (none open)"),
          h("li", { text: "Dashed outlines: districts you have not walked." }))),
        markers.length ? h("div", {}, h("h3", { class: "sect-h", text: "Commissions" }), h("ul", { class: "plain-list compact" }, ...markers)) : null,
      ));
      body.append(note("Plan tablets are known from later Babylonia (the Nippur plan is centuries later); the form here is inferred, and the labels are in English."));
    };
    draw();
    return { body, update: draw };
  },
};
