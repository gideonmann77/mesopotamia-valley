// The panel interface (docs/client/README.md §5.1, §11). Every panel — dialogue, trade, tablet
// viewer, ledger, credit, storage, commissions, map, codex, court, combat, rite, ending, nearby,
// pause, controls, learned — is one module exporting a `PanelSpec`. The host (host.ts) owns the
// shared chrome (cloth surface, chevron band, title, close button, inline error line), placement,
// dimming, focus trap, focus return and keyboard routing; a panel only builds its body.
//
// Writing a panel:
//
//   export const tradePanel: PanelSpec<{ person: string }> = {
//     id: "trade", title: () => "Trade", placement: "scene",
//     build(ctx, params) {
//       const body = document.createElement("div");
//       ...                                     // read ctx.store.view, build controls
//       button.onclick = () => ctx.act({ type: "buy", params: {...} });  // errors shown inline
//       return { body, onKey: (e) => e.key === "1" ? (pick(0), true) : false, update: () => ... };
//     },
//   };
//   host.register(tradePanel);  host.open("trade", { person });
//
// Placement: "scene" centred (trade, tablet, court, combat, rite, map); "sheet" right-hand (ledger,
// commissions, codex, learned, nearby); "band" bottom (dialogue, non-modal). Below 900 px every
// panel but the band is a full-screen sheet (CSS). Modal panels dim the canvas 25 % and stop it
// taking input; the band does not.

import type { ActionRequest, GameEvent, GameReply } from "../api.ts";
import type { Store } from "../store.ts";

export type Placement = "scene" | "sheet" | "band";

export interface PanelContext {
  store: Store;
  /** Send one action; resolves with the reply, or rejects after the error line is shown in the panel. */
  act(a: ActionRequest): Promise<GameReply>;
  /** Close this panel (focus returns to where it came from). */
  close(): void;
  /** Open another panel on top. */
  open(id: string, params?: unknown): void;
  /** Show or clear the inline error line ("The scribe could not record that (error N). Try again."). */
  error(line: string | null, retry?: () => void): void;
  /** Replace the title text. */
  setTitle(s: string): void;
}

export interface PanelInstance {
  body: HTMLElement;
  /** keys not handled by the host (Escape, Tab are the host's); return true when consumed */
  onKey?(e: KeyboardEvent): boolean;
  /** a new view arrived while open */
  update?(): void;
  /** an engine event for this panel (a trade result, a combat round); return true when shown */
  onEvent?(e: GameEvent): boolean;
  /** a refusal of an action this panel sent, in words; return true when the panel shows it itself (§5.5 the trade result line) */
  onRefusal?(line: string, a: { type: string }): boolean;
  /** before removal */
  dispose?(): void;
  /** new params for the open view, shown in place (a conversation's list changing, §5.0 rule 2); true when taken */
  reshow?(params: unknown): boolean;
  /** element to focus first (default: first focusable in the body, else the close button) */
  initialFocus?: HTMLElement;
}

export interface PanelSpec<P = unknown> {
  id: string;
  title(params: P, store: Store): string;
  placement: Placement;
  /** default: band → false, others → true */
  modal?: boolean;
  /** extra class on the panel element */
  className?: string;
  /** hide the close button (opening name choice etc.) */
  noClose?: boolean;
  build(ctx: PanelContext, params: P): PanelInstance;
}
