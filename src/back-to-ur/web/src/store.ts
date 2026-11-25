// The store (docs/client/README.md §11): content, the current view and UI state; emits changes.
// No game rules live here; the view replaces itself wholesale on every reply.

import type { ContentBundle, GameEvent, View } from "./api.ts";
import { journalOf, type JournalData } from "./journal.ts";

export interface UiState {
  /** the action in flight: the scribe is writing */
  busy: boolean;
  online: boolean;
  reducedMotion: boolean;
  textSize: 100 | 125 | 150;
  /** learned reminders, newest first */
  learned: { id: string; text: string; fresh: boolean }[];
  shot: string | null;
}

export type StoreKey = "view" | "ui" | "content";

export class Store {
  content: ContentBundle | null = null;
  gameId: string | null = null;
  seq = 0;
  view: View | null = null;
  /** previous view, for change detection (district change, watch change) */
  prev: View | null = null;
  ui: UiState = { busy: false, online: true, reducedMotion: false, textSize: 100, learned: [], shot: null };
  private subs = new Map<StoreKey, Set<() => void>>();

  on(key: StoreKey, fn: () => void) {
    let s = this.subs.get(key);
    if (!s) this.subs.set(key, (s = new Set()));
    s.add(fn);
    return () => s!.delete(fn);
  }

  emit(key: StoreKey) {
    for (const fn of this.subs.get(key) ?? []) fn();
  }

  setContent(c: ContentBundle) {
    this.content = c;
    this.peopleById = null;
    this.emit("content");
  }

  /** what the player knows of people, from the view (journal.ts; engine §24.6, #55) */
  get journal(): JournalData { return journalOf(this.view); }

  setView(gameId: string, seq: number, view: View) {
    this.prev = this.view;
    this.gameId = gameId;
    this.seq = seq;
    this.view = view;
    this.emit("view");
  }

  /** A reply's events (people are known from the view; kept for callers). */
  noteEvents(_events: readonly GameEvent[]) { /* nothing kept: engine §24.6 people_met */ }

  setUi(patch: Partial<UiState>) {
    this.ui = { ...this.ui, ...patch };
    this.emit("ui");
  }

  private peopleById: Map<string, ContentBundle["people"][number]> | null = null;
  /** Lookups by id into the content bundle. A townsperson reads as a person (engine §24.6). */
  person(id: string) {
    if (!this.content) return null;
    if (!this.peopleById) {
      this.peopleById = new Map(this.content.people.map((p) => [p.id, p]));
      for (const t of this.content.townspeople ?? []) this.peopleById.set(t.id, t);
    }
    return this.peopleById.get(id) ?? null;
  }
  place(id: string) { return this.content?.places.find((p) => p.id === id) ?? null; }
  district(id: string) { return this.content?.districts.find((d) => d.id === id) ?? null; }
  lesson(id: string) { return this.content?.lessons.find((l) => l.id === id) ?? null; }
  codexEntry(id: string) { return this.content?.codex.find((c) => c.id === id) ?? null; }
  nameOf(id: string): string {
    return this.person(id)?.name ?? this.place(id)?.name ?? this.district(id)?.name ?? this.content?.goods.find((g) => g.id === id)?.name ?? id;
  }
}

export type { GameEvent };
