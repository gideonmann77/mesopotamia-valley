// The combat exchange (docs/client/README.md §5.11, §7.1): a small side-view stage (60 % of the
// viewport, centred) with the two parties, the weapon in hand. Each exchange the player chooses
// from the moves the view offers; the engine resolves; the client plays a 600 ms motion (strike,
// block, stagger) and prints one line. Wounds show as posture (a hand pressed to a side, a limp)
// and a single dark madder mark on cloth; no blood. After the fight, the view's after-combat
// choices. There is no timer.

import type { GameEvent } from "../api.ts";
import { goodInfo } from "../ui/content.ts";
import { offered } from "../ui/controls.ts";
import { actBtn, h, note } from "../ui/kit.ts";
import { laneBackdrop, personSpec, playerSpec, tableau } from "../ui/tableau.ts";
import { alpha, tok } from "../palette.ts";
import type { PanelSpec } from "./types.ts";

const MOVE_WORDS: Record<string, [string, string]> = {
  strike: ["Strike", "strike"], guard: ["Guard", "block"], grapple: ["Grapple", "strike"], flee: ["Flee", "flee"], yield: ["Yield", "yield"], speak: ["Speak", "none"],
};
const VIGOUR = ["spent", "hurt", "steady", "fresh"];
/** The choices after a fight, in words for this opponent (him or her). */
export function afterChoices(sex: "m" | "f" | undefined): { value: "spare" | "kill" | "bind" | "take_purse"; text: string; confirm?: string }[] {
  const him = sex === "f" ? "her" : "him", his = sex === "f" ? "her" : "his";
  return [
    { value: "spare", text: `Let ${him} go` }, { value: "bind", text: `Bind ${him}` }, { value: "take_purse", text: `Take ${his} purse` },
    { value: "kill", text: `Kill ${him}`, confirm: `Kill ${him}: press again` },
  ];
}
const W = 200, H = 80, GY = 72;
export const MOTION_MS = 600;

export const combatPanel: PanelSpec<{ event?: GameEvent } | undefined> = {
  id: "combat",
  title: (_p, store) => (store.view?.combat ? `A fight with ${store.nameOf(store.view.combat.opponent)}` : "After the fight"),
  placement: "scene",
  className: "combat-panel",
  noClose: false,
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body combat" });
    const stage = h("figure", { class: "combat-stage" });
    const line = h("p", { class: "combat-line", role: "status", "aria-live": "polite", text: params?.event?.text ?? "" });
    const moves = h("div", { class: "moves", role: "group", "aria-label": "Your move" });
    body.append(stage, line, moves);
    let opponent = store.view?.combat?.opponent ?? null;

    const drawStage = (motion: string | null) => {
      const v = store.view;
      const c = v?.combat;
      const opp = opponent ? store.person(opponent) : null;
      const weapon = v?.player.inventory.find((l) => l.where === "carried" && goodInfo(store, l.good).weapon);
      const wName = weapon ? goodInfo(store, weapon.good).name : null;
      const me = { ...playerSpec(), carry: wName && /axe/i.test(wName) ? "axe" as const : wName && /staff|club/i.test(wName) ? "staff" as const : "none" as const };
      const pv = c?.player_vigour ?? 2, ov = c?.opponent_vigour ?? 2;
      const wound = (x: number, lv: number) => (lv <= 1 ? `<path d="M${x - 1.6} ${GY - 18}l2.4 -1.2l.8 2.2l-2.4 1.2z" fill="${alpha(tok("madder"), 0.9).css()}" stroke="${tok("bitumen").css()}" stroke-width=".3"/>` : "");
      const meX = 78, oppX = 122;
      stage.innerHTML = tableau(W, H, laneBackdrop(W, H, GY, false, false), [
        { spec: personSpec(null, "townsman"), x: 26, y: GY - 5, pose: { contrast: 0.85 }, cls: "onlooker" },
        { spec: personSpec(null, "water_carrier"), x: 178, y: GY - 6, pose: { contrast: 0.85, dir: -1 }, cls: "onlooker" },
        { spec: { ...me, stoop: pv <= 1, gesture: "point" }, x: meX, y: GY + 2, pose: { dir: 1, wounded: pv <= 1, gesture: motion === "strike" ? 1 : motion === "block" ? 0.5 : 0, shift: pv <= 0 ? 1 : 0 }, cls: `player ${motion ? `m-${motion}` : ""}`, label: `You, ${VIGOUR[pv]}${wName ? `, holding a ${wName.toLowerCase()}` : ""}` },
        { spec: { ...personSpec(opp, "labourer"), stoop: ov <= 1 }, x: oppX, y: GY + 2, pose: { dir: -1, wounded: ov <= 1 }, cls: `opponent ${motion === "strike" ? "m-stagger" : motion === "block" ? "m-strike-in" : ""}`, label: `${opp?.name ?? "Your opponent"}, ${VIGOUR[ov]}` },
      ], "The fight in the lane", wound(meX, pv) + wound(oppX, ov));
    };

    const drawMoves = () => {
      moves.replaceChildren();
      const v = store.view;
      if (!v) return;
      const c = v.combat;
      // the moves while the fight goes on; once it is over, what to do with the one at your mercy
      if (c && offered(v.actions_available, "stance")) {
        opponent = c.opponent;
        const st = h("p", { class: "vigour" }, `You: ${VIGOUR[c.player_vigour]} · ${store.nameOf(c.opponent)}: ${VIGOUR[c.opponent_vigour]} · exchange ${c.round}`);
        moves.append(st);
        const row = h("div", { class: "act-row" });
        c.moves.forEach((m, i) => {
          const b = actBtn({ ctx, type: "stance", force: true, label: `${i + 1}. ${MOVE_WORDS[m]?.[0] ?? m}`, params: () => ({ move: m }), primary: m === "strike" });
          if (!b) return;
          b.classList.add("choice-btn");
          const send = b.onclick!;
          b.onclick = (e) => {
            const motion = MOVE_WORDS[m]?.[1] ?? "none";
            if (!store.ui.reducedMotion) drawStage(motion);
            setTimeout(() => drawStage(null), store.ui.reducedMotion ? 0 : MOTION_MS);
            return (send as (e: MouseEvent) => unknown).call(b, e);
          };
          row.append(b);
        });
        moves.append(row);
        return;
      }
      if (offered(v.actions_available, "after_combat")) {
        moves.append(h("p", { class: "vigour", text: "The fight is over. What now?" }), h("div", { class: "act-row" }, ...afterChoices((store.person(opponent ?? "") as { sex?: "m" | "f" } | undefined)?.sex).map((a) => actBtn({ ctx, type: "after_combat", force: true, label: a.text, confirm: a.confirm, params: () => ({ choice: a.value }) })!).filter(Boolean)));
        return;
      }
      moves.append(note("The fight is over. What follows comes before the elders, if anyone brings it."));
    };

    drawStage(null);
    drawMoves();
    return {
      body,
      onKey(e) {
        if (!/^[1-9]$/.test(e.key)) return false;
        const b = moves.querySelectorAll<HTMLButtonElement>("button")[Number(e.key) - 1];
        if (!b) return false;
        b.click();
        return true;
      },
      update() { drawStage(null); drawMoves(); },
      onEvent(e) {
        line.textContent = e.text;
        return true;
      },
    };
  },
};
