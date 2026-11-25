// What the player knows of people (docs/client/README.md §5.4 info card, §5.9 People, §5.7
// requests): read from the view only (engine §24.6 `people_met`, `requests`), so a reload or another
// device knows the same and nothing is kept in browser storage (#55). Pure.

import type { View } from "./api.ts";

export type Fate = "dead" | "departed";
export type RequestStatus = "asked" | "taken" | "done" | "refused" | "lapsed" | "failed";

export interface JournalPerson {
  id: string;
  /** spoken with */
  met: boolean;
  /** where and when the player last spoke with or went up to him (never where he is now) */
  seen: { district: string; place: string | null; day: number; watch: string } | null;
  /** his last words to the player */
  words: string | null;
  /** the public line of his situation, once heard in this beat */
  situation: string | null;
  /** the people he has spoken of */
  ties: string[];
  /** told of his death or departure */
  fate: Fate | null;
}

export interface JournalRequest {
  hook: string;
  person: string;
  kind: string;
  /** his words when he asked */
  words: string;
  status: RequestStatus;
  /** why a lapsed or failed one closed */
  reason: "lapsed" | "failed" | "dropped" | null;
  /** game day he asked */
  day: number;
  /** the last day of its window, written ("22/X/Si 10") */
  until: string;
  target: string | null;
  place: string | null;
  goal?: string;
  label?: string;
}

export interface JournalData {
  people: Record<string, JournalPerson>;
  requests: Record<string, JournalRequest>;
}

export const emptyJournal = (): JournalData => ({ people: {}, requests: {} });

/** `Name: "words"` → `words` (the engine prefixes a person's line with his name). */
export function spokenWords(text: string): string {
  const m = text.match(/^[^:"]{1,60}: "([\s\S]*)"$/);
  return (m ? m[1] : text).trim();
}

/** The view's people_met and requests as the panels read them. */
export function journalOf(v: View | null): JournalData {
  const j = emptyJournal();
  if (!v) return j;
  for (const m of v.people_met ?? []) {
    j.people[m.id] = { id: m.id, met: true, seen: { district: m.last.district, place: m.last.place, day: m.last.day, watch: m.last.watch }, words: m.said, situation: m.situation, ties: [...m.spoke_of], fate: m.fate };
  }
  for (const r of v.requests ?? []) {
    j.requests[r.id] = { hook: r.id, person: r.person, kind: r.kind, words: r.words, status: r.status, reason: r.reason, day: r.asked_day, until: r.until_label, target: r.target, place: r.place, goal: r.goal, label: r.label };
  }
  return j;
}

/** The requests still open (asked or taken), latest asked first. */
export function requestsOpen(j: JournalData): JournalRequest[] {
  return Object.values(j.requests).filter((r) => r.status === "asked" || r.status === "taken").sort((a, b) => b.day - a.day || (a.hook < b.hook ? -1 : 1));
}

/** Everyone met, by district of last sighting (never-seen last), each list by name order given. */
export function metByDistrict(j: JournalData, nameOf: (id: string) => string): [string, JournalPerson[]][] {
  const groups = new Map<string, JournalPerson[]>();
  for (const p of Object.values(j.people)) {
    if (!p.met) continue;
    const k = p.seen?.district ?? "";
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  for (const xs of groups.values()) xs.sort((a, b) => nameOf(a.id).localeCompare(nameOf(b.id)));
  return [...groups.entries()].sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));
}
