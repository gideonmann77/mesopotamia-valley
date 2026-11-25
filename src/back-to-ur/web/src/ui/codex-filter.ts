// Codex browsing (docs/client/README.md §5.9): unlocked entries in content order, by topic, with
// a search over titles and bodies that ignores case and diacritics. Spoiler entries from the
// bundle are never listed (engine §3.17 keeps them out before the ending; after it they arrive in
// the view's `codex.extra` and the epilogue). Pure.

import type { Mark } from "../../../engine/types/content.ts";

export const CODEX_TOPICS = ["people", "places", "law", "money", "trade", "writing", "food", "houses", "gods", "calendar", "history", "record"] as const;
export type Topic = (typeof CODEX_TOPICS)[number];

export const TOPIC_TITLES: Record<string, string> = {
  people: "People", places: "Places", law: "Law", money: "Money", trade: "Trade", writing: "Writing",
  food: "Food", houses: "Houses", gods: "Gods", calendar: "Calendar", history: "History", record: "About this game",
};

export interface CodexEntry { id: string; topic?: string; title: string; body: string; mark: Mark; source?: string; unlock?: string; spoiler?: boolean }

/** Lower case without diacritics: "Ṣilli Sîn" → "silli sin". */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();
}

export function codexEntries(all: readonly CodexEntry[], unlocked: readonly string[], extra: readonly CodexEntry[], opts: { topic?: string | null; query?: string }): CodexEntry[] {
  const open = new Set(unlocked);
  const fromBundle = all.filter((e) => open.has(e.id) && !e.spoiler);
  const seen = new Set(fromBundle.map((e) => e.id));
  const list = [...fromBundle, ...extra.filter((e) => !seen.has(e.id))];
  const q = fold((opts.query ?? "").trim());
  return list.filter((e) => {
    if (opts.topic && (e.topic ?? "record") !== opts.topic) return false;
    if (q && !fold(`${e.title} ${e.body}`).includes(q)) return false;
    return true;
  });
}
