// The frame (§5.2): one quiet 40 px strip — date and watch at left, the district at centre,
// silver, barley and need marks at right — plus the corner buttons (desktop) and the bottom bar
// (narrow) for ledger, commissions, map and codex. No clock, countdown or progress bar anywhere.

import type { View } from "../api.ts";
import type { Store } from "../store.ts";
import { formatBarley, formatDateShort, formatSilver, kingName, roman, type DateParts } from "../text/format.ts";
import { renderUnits } from "./terms-dom.ts";
import { h } from "./focus.ts";
import { NEEDS, needLabel, needLow, needSvg, silverBagSvg, watchSvg, type Need } from "./needs.ts";
import { tok, mix } from "../palette.ts";

const MARKET_DAYS = [1, 8, 15, 22];
const NTH = ["first", "second", "third", "fourth"];

/** Which of the month's four market days a written day is (0–3; §5.2). */
export const marketDay = (dateDay: number): number => Math.max(0, MARKET_DAYS.findIndex((d) => d >= dateDay) < 0 ? 3 : MARKET_DAYS.findIndex((d) => d >= dateDay));

export const ordinal = (n: number): string => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;

/** The date's tooltip and accessible name: the market day, and the calendar in a sentence. */
export const MARKET_DAY_TIP = (dateDay: number): string =>
  `The ${NTH[marketDay(dateDay)]} market day of the month. Four days of each month are lived: the 1st, 8th, 15th and 22nd; the days between pass quietly.`;

/** "The 8th · month viii (APIN.DU8.A) · year 10 of Samsu-iluna" (§5.2). */
export function stripDate(t: DateParts, months: readonly { id: string; name: string }[]): string {
  const m = months.find((x) => x.id === t.month_id);
  return `The ${ordinal(t.date_day)} · month ${roman(t.month)}${m?.name ? ` (${m.name})` : ""} · year ${t.year} of ${kingName(t.king)}`;
}

const WATCHES = ["dawn", "morning", "midday", "afternoon", "evening", "night"];
const GONE = ["just begun", "a little gone", "a third gone", "about half gone", "mostly gone", "nearly over"];

/** The sun-path (§5.2): the watch's segment, how far into it (0–1), a moon at night, and the words of its tooltip. */
export function sunPath(watch: string, momentsLeft: number): { index: number; frac: number; moon: boolean; words: string } {
  const index = Math.max(0, WATCHES.indexOf(watch));
  const gone = Math.max(0, Math.min(5, 6 - momentsLeft));
  return { index, frac: gone / 6, moon: watch === "night", words: `${watch.charAt(0).toUpperCase()}${watch.slice(1)}, ${GONE[gone]}. Talking costs little; work, rest and travel take watches.` };
}

const BARLEY_GOODS = new Set(["good.barley", "item.barley", "barley"]);
const SILA_PER_UNIT = 1;

export interface FrameHooks {
  /** a need mark clicked: the food (drink) mark eats (drinks) what is carried, the others open the here view */
  onNeed(n: Need): void;
  openLog(): void;
  openMenu(): void;
  /** §5.2 the strip's silver opens the Pack view */
  openPack?(): void;
  /** today's sentence (the word of the day at dawn), or "" */
  today(): string;
  /** show today's sentence again in the word line */
  showToday(): void;
  /** lines in the log not yet seen */
  unseen(): number;
}

/** The sun-path's drawing: six arc segments, one per watch, and the sun (a moon at night) at its place. */
function sunPathSvg(index: number, frac: number, moon: boolean): string {
  const ink = mix(tok("ink"), tok("bitumen"), 0.2).css();
  const faint = mix(tok("ink"), tok("wool-cream"), 0.55).css();
  const lamp = tok("lamp").css();
  const cx = 30, cy = 22, r = 18;
  const at = (k: number) => { const a = Math.PI * (1 - k); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  let segs = "";
  for (let i = 0; i < 6; i++) {
    const [x1, y1] = at(i / 6 + 0.01), [x2, y2] = at((i + 1) / 6 - 0.01);
    segs += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${i === index ? ink : faint}" stroke-width="${i === index ? 2 : 1.2}"/>`;
  }
  const [sx, sy] = at((index + frac) / 6);
  const body = moon
    ? `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4" fill="${tok("wool-cream").css()}" stroke="${ink}"/><circle cx="${(sx + 1.6).toFixed(1)}" cy="${(sy - 1).toFixed(1)}" r="3.2" fill="${faint}"/>`
    : `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4" fill="${lamp}" stroke="${ink}"/>`;
  return `<svg viewBox="0 0 60 26" width="60" height="26" aria-hidden="true"><path d="M8 22h44" stroke="${faint}" stroke-width="1"/>${segs}<g class="sun" style="transform-origin:${sx.toFixed(1)}px ${sy.toFixed(1)}px">${body}</g></svg>`;
}

export class Frame {
  private hooks: FrameHooks;
  constructor(private el: HTMLElement, private store: Store, hooks: FrameHooks | ((n: Need) => void)) {
    this.hooks = typeof hooks === "function" ? { onNeed: hooks, openLog: () => {}, openMenu: () => {}, today: () => "", showToday: () => {}, unseen: () => 0 } : hooks;
  }

  /** Redraw the log button's new-lines mark only (a line was added or seen). */
  markLog() {
    const b = this.el.querySelector<HTMLElement>('[data-id="open-log"]');
    if (b) b.toggleAttribute("data-new", this.hooks.unseen() > 0);
  }

  render(v: View) {
    const s = this.store;
    const months = s.content?.months ?? [];
    const date = stripDate(v.time, months);
    const district = s.district(v.player.district)?.name ?? "";
    const barley = v.player.inventory.filter((i) => BARLEY_GOODS.has(i.good) && i.where === "carried").reduce((a, i) => a + i.qty * SILA_PER_UNIT, 0);
    const md = marketDay(v.time.date_day);
    const dots = h("span", { class: "md-dots", "aria-hidden": "true" }, ...[0, 1, 2, 3].map((i) => h("span", { class: i <= md ? "md-dot on" : "md-dot", text: i <= md ? "●" : "○" })));
    const tip = MARKET_DAY_TIP(v.time.date_day);
    const dateEl = h("span", { class: "date", title: tip, "aria-label": `${date}. ${tip}`, tabindex: "0", "data-id": "date" }, h("span", { class: "long", text: date }), h("span", { class: "short", "aria-hidden": "true", text: formatDateShort(v.time) }), dots);
    const sp = sunPath(v.time.watch, v.time.moments_left);
    const sun = h("span", { class: "sun-path", "data-id": "sun-path", title: sp.words, "aria-label": sp.words, role: "img", tabindex: "0", "data-watch": v.time.watch, "data-frac": String(sp.frac) });
    sun.innerHTML = `${sunPathSvg(sp.index, sp.frac, sp.moon)}<span class="watch-word">${v.time.watch}</span>`;
    const left = h("div", { class: "strip-left" }, dateEl, sun);
    const placeName = v.player.place ? s.nameOf(v.player.place) : "";
    const centre = h("div", { class: "district", text: placeName ? `${district} · ${placeName}` : district });
    const today = h("button", { class: "today", type: "button", "data-id": "today", "aria-label": "Today", title: this.hooks.today() || "Today" });
    today.innerHTML = `<svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="9" cy="9" r="4" fill="${tok("lamp").css()}" stroke="${mix(tok("ink"), tok("bitumen"), 0.2).css()}"/><path d="M8 17h9a3 3 0 0 0 0-6 4 4 0 0 0-7.5 1A2.5 2.5 0 0 0 8 17Z" fill="${tok("wool-cream").css()}" stroke="${mix(tok("ink"), tok("bitumen"), 0.2).css()}"/></svg>`;
    today.onclick = () => this.hooks.showToday();
    today.onfocus = () => { today.title = this.hooks.today() || "Today"; };
    const log = h("button", { class: "log-btn", type: "button", "data-id": "open-log", "aria-label": "What has happened (key H)", title: "What has happened (H)" });
    log.innerHTML = `<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M5 4h10a2 2 0 0 1 2 2v12H7a2 2 0 0 1-2-2Z" fill="${tok("wool-cream").css()}" stroke="${mix(tok("ink"), tok("bitumen"), 0.2).css()}" stroke-width="1.3"/><path d="M8 8h6M8 11h6M8 14h4" stroke="${mix(tok("ink"), tok("bitumen"), 0.2).css()}" stroke-width="1.2" stroke-linecap="round"/></svg>`;
    log.toggleAttribute("data-new", this.hooks.unseen() > 0);
    log.onclick = () => this.hooks.openLog();
    const silver = h("button", { type: "button", class: "silver", title: "Silver on hand: what you carry (I)", "aria-label": "Silver on hand; what you carry (key I)", "data-id": "open-carry-silver" });
    silver.onclick = () => this.hooks.openPack?.();
    silver.innerHTML = silverBagSvg();
    silver.append(h("span", {}, ...renderUnits(s, formatSilver(v.player.silver_grains))));
    const right = h("div", { class: "strip-right" }, today, log, silver);
    if (barley > 0) right.append(h("span", { class: "barley", title: "Barley carried" }, ...renderUnits(s, formatBarley(barley))));
    const needs = h("span", { class: "needs", role: "group", "aria-label": "Needs" });
    for (const n of NEEDS) {
      const level = v.player.needs[n];
      if (level === null || level === undefined) continue;
      const eats = n === "food" || n === "drink";
      const label = `${needLabel(n, level)}${eats ? ` Click to ${n === "food" ? "eat" : "drink"}.` : ""}`;
      const b = h("button", { class: "need", type: "button", "aria-label": label, "data-need": n, "data-id": `need-${n}` });
      if (level >= 2) b.setAttribute("data-bad", "");
      // §5.0 rule 7: food, drink and rest at their two worst states pulse (still under reduced motion)
      if (level >= 2 && (n === "food" || n === "drink" || n === "rest")) b.setAttribute("data-pulse", "");
      b.innerHTML = needSvg(n, level);
      const low = needLow(level);
      if (low) b.append(h("span", { class: "low-tag", "aria-hidden": "true", text: low }));
      b.append(h("span", { class: "tip", role: "presentation", text: label }));
      b.onclick = () => this.hooks.onNeed(n);
      needs.append(b);
    }
    right.append(needs);
    const menu = h("button", { class: "menu-btn", type: "button", "data-id": "open-pause", "aria-label": "Menu (key Escape)", title: "Menu (Esc)" });
    menu.innerHTML = iconSvg("menu");
    menu.onclick = () => this.hooks.openMenu();
    right.append(menu);
    this.el.replaceChildren(left, centre, right);
    this.el.hidden = false;
  }
}

/** Small drawn icons for the corner and bottom bar buttons. */
export function iconSvg(kind: "ledger" | "commissions" | "map" | "codex" | "menu" | "people" | "pack"): string {
  const ink = mix(tok("ink"), tok("bitumen"), 0.2).css();
  const clay = tok("clay-tablet").css();
  const o = `stroke="${ink}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`;
  switch (kind) {
    case "ledger": return `<svg viewBox="0 0 22 22" aria-hidden="true"><rect x="3" y="5" width="11" height="14" rx="3" fill="${clay}" ${o}/><rect x="8" y="3" width="11" height="14" rx="3" fill="${tok("clay-tablet-light").css()}" ${o}/><path d="M11 7h5M11 10h5M11 13h3" ${o}/></svg>`;
    case "commissions": return `<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M4 4h14v14H4Z" fill="${tok("wool-cream").css()}" ${o}/><path d="M7 8q4-3 8 0t-1 6" fill="none" ${o}/><circle cx="14" cy="14" r="2" fill="${tok("madder").css()}" ${o}/></svg>`;
    case "map": return `<svg viewBox="0 0 22 22" aria-hidden="true"><rect x="3" y="3" width="16" height="16" rx="4" fill="${clay}" ${o}/><ellipse cx="11" cy="11" rx="5.5" ry="4" fill="none" ${o}/><path d="M3 15q6-1 16 2" fill="none" stroke="${tok("canal").css()}" stroke-width="1.6"/></svg>`;
    case "codex": return `<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M3 5q4-2 8 1q4-3 8-1v13q-4-2-8 1q-4-3-8-1Z" fill="${tok("wool-cream").css()}" ${o}/><path d="M11 6v13" ${o}/></svg>`;
    // two heads and shoulders, one before the other
    case "people": return `<svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="14.5" cy="7" r="2.6" fill="${clay}" ${o}/><path d="M10 18q0-6 4.5-6t4.5 6Z" fill="${tok("wool-brown").css()}" ${o}/><circle cx="8" cy="8.5" r="2.8" fill="${clay}" ${o}/><path d="M3 19q0-6.5 5-6.5t5 6.5Z" fill="${tok("wool-cream").css()}" ${o}/></svg>`;
    case "menu": return `<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M4 6h14M4 11h14M4 16h14" ${o}/></svg>`;
    // a tied bundle: a reed-wrapped pack with its cord
    case "pack": return `<svg viewBox="0 0 22 22" aria-hidden="true"><path d="M5 8q6-4 12 0v9q-6 3-12 0Z" fill="${tok("wool-brown").css()}" ${o}/><path d="M5 8q6 3 12 0M11 9.5v9" fill="none" ${o}/><path d="M9 5q2-2 4 0" fill="none" ${o}/></svg>`;
  }
}
