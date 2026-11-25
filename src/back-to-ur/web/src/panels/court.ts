// Court and oath (docs/client/README.md §5.10, §7.1, §8): a side-view frieze over the dimmed
// city — the temple gate (elders and oaths) or the judges' bench at the centre, the parties left
// and right, witnesses behind — with the case in at most three lines and its tablets clickable.
// Ordered to swear, the player sees the statement from `cases[].statement` in full, quoted, and
// one Swear button, Refuse and Settle: no "swear truly" or "swear falsely". Swearing plays the
// oath scene: the swearer raises a hand toward the gate's emblem, a fixed 3.0 s hold, then the
// engine's events. The scene's timing, pose and effects are the same whatever is sworn.

import type { GameEvent, View } from "../api.ts";
import { formatSilver } from "../text/format.ts";
import { offered } from "../ui/controls.ts";
import { actBtn, actions, choiceRow, h, kv, note, section, select, stepper } from "../ui/kit.ts";
import { CLAIM_KINDS, claimWords } from "../ui/offers.ts";
import { dateLabel } from "../ui/content.ts";
import { oathScene } from "../ui/scenes.ts";
import { benchBackdrop, gateBackdrop, personSpec, playerSpec, tableau, type Fig } from "../ui/tableau.ts";
import { presentPeople, KIND_WORDS } from "./tablet.ts";
import type { PanelSpec } from "./types.ts";

type Case = View["cases"][number];
export interface CourtParams { case?: string; event?: GameEvent }

const STAGE_WORDS: Record<string, string> = {
  filed: "The claim is filed", summoned: "You are summoned", hearing: "The hearing", oath_ordered: "An oath is ordered",
  decided: "The case is decided", settled: "Settled",
};
const VENUE_WORDS: Record<string, string> = { elders: "before the elders", judges: "before the judges", oath: "at the gate of the god" };
const W = 240, H = 92, GY = 84;

function frieze(store: { person(id: string): { id: string; role: string; sex: "m" | "f"; class: string } | null }, c: Case | null, swearing: boolean): string {
  const venue = c?.venue ?? "elders";
  const back = venue === "judges" ? benchBackdrop(W, H, GY) : gateBackdrop(W, H, GY);
  const scene = oathScene(c);
  const figs: Fig[] = [];
  // witnesses behind (smaller contrast), judges or elders at the centre, parties left and right
  figs.push({ spec: personSpec(null, "elder"), x: 64, y: GY - 4, pose: { contrast: 0.85 }, cls: "witness" });
  figs.push({ spec: personSpec(null, "townsman"), x: 176, y: GY - 4, pose: { contrast: 0.85, dir: -1 }, cls: "witness" });
  if (venue === "judges") {
    figs.push({ spec: personSpec(null, "judge"), x: 108, y: GY - 2, pose: { dir: 1 }, cls: "judge" });
    figs.push({ spec: personSpec(null, "judge"), x: 132, y: GY - 2, pose: { dir: -1 }, cls: "judge" });
  } else {
    figs.push({ spec: personSpec(null, "elder"), x: 98, y: GY - 1, pose: { dir: 1 }, cls: "elder" });
    figs.push({ spec: personSpec(null, "elder"), x: 142, y: GY - 1, pose: { dir: -1 }, cls: "elder" });
  }
  const me = playerSpec();
  figs.push({ spec: swearing ? { ...me, gesture: "point" } : me, x: 40, y: GY + 4, pose: { dir: 1, gesture: swearing ? 1 : 0 }, cls: swearing ? "player swearing" : "player", label: swearing ? `You raise your hand toward the gate (${scene.pose})` : "You" });
  const other = c ? store.person(c.counterparty) : null;
  figs.push({ spec: personSpec(other, "merchant"), x: 200, y: GY + 4, pose: { dir: -1 }, cls: "party", label: other ? (other as { name?: string }).name ?? "The other party" : "The other party" });
  return tableau(W, H, back, figs, `${venue === "judges" ? "The judges' bench" : "The temple gate"}, with the parties and witnesses`);
}

const tabletName = (v: View, id: string) => {
  const t = v.tablets.find((x) => x.id === id);
  return t?.kind_known ? KIND_WORDS[t.kind_known] ?? t.kind_known : "a tablet";
};

/**
 * §5.10: Swear is pressed only where and when the engine will take the oath (the Dublamah in a
 * morning, or the judges' court in session). Elsewhere the button waits and says so.
 */
export function oathHint(v: Pick<View, "actions_available">, when: string | null): string | null {
  if (offered(v.actions_available, "swear")) return null;
  return `You swear when the court sits${when ? ` (${when})` : ""}, at the Dublamah or the court that hears the case. Go there then.`;
}

export const courtPanel: PanelSpec<CourtParams | undefined> = {
  id: "court",
  title: (p, store) => {
    const c = store.view?.cases.find((x) => x.id === p?.case) ?? store.view?.cases[0];
    return c ? `${c.role === "claimant" ? "Your claim" : "A claim against you"} ${VENUE_WORDS[c.venue] ?? ""}`.trim() : "The court";
  },
  placement: "scene",
  className: "court-panel",
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body court" });
    let caseId = params?.case ?? store.view?.cases[0]?.id ?? null;
    let swearing = false;
    const held: GameEvent[] = [];
    const lines: string[] = params?.event ? [params.event.text] : [];
    let settleAmt = 0, fineAmt = 0;
    const evidence = new Set<string>(), witnesses = new Set<string>();
    // §5.10 the player's witnesses, by name; one standing by a favour is marked "as he promised"
    const named = new Set<string>(), promised = new Set<string>();

    const draw = () => {
      body.replaceChildren();
      const v = store.view;
      if (!v) return;
      const c = v.cases.find((x) => x.id === caseId) ?? null;
      const stage = h("figure", { class: "frieze" });
      stage.innerHTML = frieze(store as never, c, swearing);
      body.append(stage);
      if (v.cases.length > 1) {
        const s = select("Case", v.cases.map((x) => ({ value: x.id, text: `${x.role === "claimant" ? "Your claim" : "Against you"}: ${STAGE_WORDS[x.stage] ?? x.stage}` })), caseId ?? undefined);
        s.onchange = () => { caseId = s.value; draw(); };
        body.append(h("label", { class: "field inline" }, h("span", { class: "field-label", text: "Case" }), s));
      }
      const log = h("div", { class: "court-log", role: "status", "aria-live": "polite" }, ...lines.slice(-3).map((t) => h("p", { text: t })));
      if (!c) {
        body.append(log, note("You have no case before the elders or the judges."));
        sueForm(v);
        return;
      }
      // the case in at most three lines: who and what, where it stands, and what is shown
      const other = store.nameOf(c.counterparty);
      const what = claimWords(c.claim.kind, c.role, (store.person(c.counterparty) as { sex?: "m" | "f" } | undefined)?.sex);
      const sum = c.claim.amount_grains ? ` (${formatSilver(c.claim.amount_grains)})` : "";
      const when = c.session_day !== null ? `${dateLabel(store, c.session_day)}${c.session_watch ? `, ${c.session_watch}` : ""}` : c.session;
      const tabBtn = (id: string, text: string) => { const b = h("button", { class: "linkish", type: "button", text }); b.onclick = () => ctx.open("tablet", { tablet: id }); return b; };
      const shown = [...new Set([...(c.claim.tablet ? [c.claim.tablet] : []), ...c.evidence])];
      body.append(h("div", { class: "case-sum" },
        h("p", { text: `${c.role === "claimant" ? `You claim against ${other}` : `${other} claims against you`} ${VENUE_WORDS[c.venue] ?? c.venue}: ${what}${sum}.` }),
        h("p", { text: `${STAGE_WORDS[c.stage] ?? c.stage}${when && c.stage !== "decided" && c.stage !== "settled" ? `: the court sits ${when}` : ""}.${c.offer !== undefined ? ` An offer to settle stands at ${formatSilver(c.offer)}.` : ""}${c.fine_due_grains ? ` You owe a fine of ${formatSilver(c.fine_due_grains)}.` : ""}` }),
        shown.length ? h("p", {}, "Tablets in evidence: ", ...shown.flatMap((id, i) => [i ? ", " : "", tabBtn(id, tabletName(v, id))])) : null as unknown as Node,
      ), log);
      if (named.size) body.append(h("p", { class: "court-witnesses", "data-id": "court-witnesses", text: `Your witnesses: ${[...named].map((id) => `${store.nameOf(id)}${promised.has(id) ? `, as ${(store.person(id) as { sex?: string } | undefined)?.sex === "f" ? "she" : "he"} promised` : ""}`).join("; ")}.` }));
      const has = (t: string) => c.options.includes(t as never);
      // the oath
      if (has("swear") && c.statement) {
        const scene = oathScene(c);
        const swear = actBtn({ ctx, type: "swear", force: true, primary: true, label: "Swear", params: () => ({ case: c.id }) });
        if (swear) swear.onclick = () => void doSwear(c.id, scene.holdMs);
        const hint = oathHint(v, when);
        if (swear && hint) swear.disabled = true;
        body.append(section("The oath",
          h("blockquote", { class: "statement" }, h("p", { text: `“${c.statement}”` })),
          note("You will raise your hand toward the god's emblem and speak these words. Whether they are true is for you to know."),
          hint ? note(hint) : null,
          actions(swear, has("refuse_oath") ? actBtn({ ctx, type: "refuse_oath", force: true, label: "Refuse", params: () => ({ case: c.id }) }) : null),
        ));
      }
      // appearing, with tablets in evidence and witnesses
      if (has("appear")) {
        const evs = h("fieldset", { class: "checks" }, h("legend", { class: "field-label", text: "Tablets in evidence" }));
        for (const t of v.tablets.filter((x) => x.physical.where === "carried")) {
          const cb = h("input", { type: "checkbox" }) as HTMLInputElement;
          cb.checked = evidence.has(t.id);
          cb.onchange = () => (cb.checked ? evidence.add(t.id) : evidence.delete(t.id));
          const view = h("button", { class: "linkish", type: "button", text: "look" });
          view.onclick = () => ctx.open("tablet", { tablet: t.id });
          evs.append(h("label", { class: "check" }, cb, ` ${t.kind_known ? KIND_WORDS[t.kind_known] ?? t.kind_known : "a tablet"} (${t.state_word}) `, view));
        }
        const wit = h("fieldset", { class: "checks" }, h("legend", { class: "field-label", text: "Witnesses" }));
        for (const id of presentPeople(v)) {
          const cb = h("input", { type: "checkbox" }) as HTMLInputElement;
          cb.checked = witnesses.has(id);
          cb.onchange = () => (cb.checked ? witnesses.add(id) : witnesses.delete(id));
          wit.append(h("label", { class: "check" }, cb, ` ${store.nameOf(id)}`));
        }
        body.append(section("Appear", h("div", { class: "row top" }, evs, wit), actions(actBtn({ ctx, type: "appear", force: true, primary: !has("swear"), params: () => { for (const w of witnesses) named.add(w); return { case: c.id, evidence: [...evidence], witnesses: [...witnesses] }; } }))));
      }
      // settling, an offer, a fine
      if (has("settle") || has("accept_offer") || has("pay_fine")) {
        if (!settleAmt) settleAmt = c.offer ?? c.claim.amount_grains ?? 180;
        // the fine is the view's fine_due_grains; the player may weigh it out in parts
        fineAmt = Math.min(fineAmt || c.fine_due_grains, c.fine_due_grains) || c.fine_due_grains;
        const st = stepper({ label: "Settle for", value: settleAmt, min: 0, max: Math.max(180, v.player.silver_grains), step: 30, fmt: formatSilver, onChange: (n) => (settleAmt = n) });
        const ft = stepper({ label: "Fine", value: fineAmt, min: 1, max: Math.max(1, c.fine_due_grains), step: 1, fmt: formatSilver, onChange: (n) => (fineAmt = n) });
        body.append(section("Settle",
          has("settle") ? h("div", { class: "row" }, h("span", { class: "field-label", text: "Offer" }), st.el, actBtn({ ctx, type: "settle", force: true, params: () => ({ case: c.id, amount_grains: settleAmt }) })) : null,
          has("accept_offer") ? actions(actBtn({ ctx, type: "accept_offer", force: true, label: c.offer !== undefined ? `Accept ${formatSilver(c.offer)}` : undefined, params: () => ({ case: c.id }) })) : null,
          has("pay_fine") ? h("div", { class: "row" }, h("span", { class: "field-label", text: "Weigh out" }), ft.el, actBtn({ ctx, type: "pay_fine", force: true, params: () => ({ case: c.id, amount_grains: fineAmt }) })) : null,
        ));
      }
      if (!c.options.length) body.append(note("Nothing is asked of you now. The court sits on its days; you will be summoned."));
      sueForm(v);
    };

    /** Sue at the elders' or the judges' place (§7.1), when the view offers it here. */
    const sueForm = (v: View) => {
      if (!offered(v.actions_available, "sue")) return;
      const people = [...new Set([...v.credit.map((c) => c.counterparty), ...presentPeople(v)])];
      if (!people.length) return;
      const who = select("Against", people.map((id) => ({ value: id, text: store.nameOf(id) })));
      const kind = select("Claim", CLAIM_KINDS.map((k) => ({ value: k.value, text: k.text })));
      const tab = select("Tablet", [{ value: "", text: "no tablet" }, ...v.tablets.filter((t) => t.physical.where === "carried").map((t) => ({ value: t.id, text: t.kind_known ? KIND_WORDS[t.kind_known] ?? t.kind_known : "a tablet" }))]);
      let amt = 180, venue: "elders" | "judges" = "elders";
      const am = stepper({ label: "Amount", value: amt, min: 0, max: 18000, step: 30, fmt: formatSilver, onChange: (n) => (amt = n) });
      const vc = choiceRow({ label: "Before", name: "sue-venue", value: venue, options: [{ value: "elders", text: "The elders" }, { value: "judges", text: "The judges" }], onChange: (x) => (venue = x) });
      body.append(section("Bring a claim",
        kv([["Against", who], ["Claim", kind], ["Amount", am.el], ["Tablet", tab]]),
        h("div", { class: "field-block" }, h("span", { class: "field-label", text: "Before" }), vc.el),
        actions(actBtn({ ctx, type: "sue", params: () => ({ defendant: who.value, claim: { kind: kind.value, ...(amt && CLAIM_KINDS.find((k) => k.value === kind.value)?.amount ? { amount: amt } : {}), ...(tab.value ? { tablet: tab.value } : {}) }, venue: kind.value === "kill" ? "judges" : venue }) })),
      ));
    };

    /** The oath scene: a fixed hold, run alongside the request; the result shows only after both. */
    const doSwear = async (id: string, holdMs: number) => {
      if (swearing) return;
      swearing = true;
      draw();
      body.querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.disabled = true));
      const hold = new Promise((r) => setTimeout(r, store.ui.shot ? 0 : holdMs));
      const req = ctx.act({ type: "swear", params: { case: id } }).then(() => true, () => false);
      await Promise.all([hold, req]);
      swearing = false;
      for (const e of held.splice(0)) lines.push(e.text);
      draw();
    };

    draw();
    return {
      body,
      update: () => { if (!swearing) draw(); },
      onEvent(e) {
        if (e.type === "favour_used" && typeof (e.data as { person?: unknown }).person === "string") { promised.add((e.data as { person: string }).person); named.add((e.data as { person: string }).person); }
        if (swearing) { held.push(e); return true; }
        lines.push(e.text);
        draw();
        return true;
      },
    };
  },
};
