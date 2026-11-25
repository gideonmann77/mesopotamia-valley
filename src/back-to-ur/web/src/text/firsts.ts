// One-time notes on first contact (docs/client/README.md §5.2, §5.9): the evidence-mark card, the
// need-pip note, the weights line at the scale. Each fires once per game; first contact is
// remembered in storage like a first-use gloss. Without storage it is remembered for the session,
// so a note is not repeated on every redraw. Pure apart from the storage adapter.

import type { KV } from "./terms.ts";

export class FirstTimes {
  private mem = new Set<string>();
  constructor(private store: KV | null, private gameId: string) {}
  private key() { return `ur.firsts.${this.gameId}`; }
  private seen(): Set<string> {
    const s = new Set(this.mem);
    if (this.store) {
      try { for (const k of JSON.parse(this.store.get(this.key()) ?? "[]") as string[]) s.add(k); } catch { /* unreadable: treat as unseen */ }
    }
    return s;
  }
  has(k: string): boolean { return this.seen().has(k); }
  /** True the first time `k` is asked for in this game, false after. */
  take(k: string): boolean {
    const seen = this.seen();
    if (seen.has(k)) return false;
    seen.add(k);
    this.mem.add(k);
    if (this.store) {
      try { this.store.set(this.key(), JSON.stringify([...seen])); } catch { /* storage blocked */ }
    }
    return true;
  }
}
