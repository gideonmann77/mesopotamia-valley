// Everyone is someone (docs/client/README.md §2.8, §5.3): who a person is, from the content
// bundle — the principals (`people`) and the townspeople (`townspeople`, engine §24.6) — and the
// words the interaction prompt shows for him: his name and title once the player has spoken with
// him, only the role noun before. Pure.

import type { ContentBundle, Looks, View } from "./api.ts";
import type { Mark } from "../../engine/types/content.ts";

export interface Who {
  id: string;
  name: string;
  sex: "m" | "f";
  class: string;
  /** the role code (`fisherman`, `temple_official`) */
  role: string;
  /** the role words shown after the name ("the fisherman's daughter"; a principal's role word) */
  title: string;
  meaning: string | null;
  home: string | null;
  district: string | null;
  faction: string;
  /** figure tokens; null for a principal, drawn from his role */
  looks: Looks | null;
  public: { appearance: string; bio: string };
  mark: Mark;
  source?: string;
  principal: boolean;
  /** a principal's place among the principals of his district, by id (figures/spec.ts) */
  variant?: number;
}

export const roleWords = (role: string) => role.replace(/_/g, " ");

const cache = new WeakMap<ContentBundle, Map<string, Who>>();

/** Who a person id names, or null. */
export function who(c: ContentBundle | null | undefined, id: string): Who | null {
  if (!c) return null;
  let m = cache.get(c);
  if (!m) {
    m = new Map();
    const placeDistrict = new Map(c.places.map((p) => [p.id, p.district]));
    for (const p of c.people) m.set(p.id, {
      id: p.id, name: p.name, sex: p.sex, class: p.class, role: p.role, title: (p as { title?: string }).title ?? roleWords(p.role), meaning: null,
      home: p.home ?? null, district: placeDistrict.get(p.home) ?? null, faction: p.faction, looks: null, public: p.public, mark: p.mark, source: p.source, principal: true,
    });
    const seen = new Map<string, number>();
    for (const p of [...c.people].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      const k = placeDistrict.get(p.home) ?? "";
      const n = seen.get(k) ?? 0;
      seen.set(k, n + 1);
      m.get(p.id)!.variant = n;
    }
    for (const t of c.townspeople ?? []) m.set(t.id, {
      id: t.id, name: t.name, sex: t.sex, class: t.class, role: t.role, title: t.title, meaning: t.meaning ?? null,
      home: t.home ?? null, district: t.district ?? null, faction: t.faction, looks: t.looks ?? null, public: t.public, mark: t.mark, source: t.source, principal: false,
    });
    cache.set(c, m);
  }
  return m.get(id) ?? null;
}

/** Titles that are not a noun phrase ("who sold his field", "of a Dilmun family", "perhaps …"): the role stands in. */
const NOT_A_NOUN = /^(who|whose|of|perhaps|back|from|with|at|in)\b/i;

/**
 * How the player names someone he has not met: his title as a noun with the article ("the
 * boat-owner", "the fisherman's daughter", "Balmunamhe's steward"), or his role where the title
 * is not a noun.
 */
export function roleNoun(title: string, role: string): string {
  const t = (title ?? "").trim().replace(/^(the|a|an) /i, "");
  if (!t || NOT_A_NOUN.test(t)) return `the ${roleWords(role)}`;
  // a possessive with a name ("Balmunamhe's steward") takes no article
  if (/^[^ ]+'s /.test(t) && /^\p{Lu}/u.test(t)) return t;
  return `the ${t}`;
}

/** A title short enough to be the one role word (three words at most, a noun, no name): engine §24.6. */
export function shortTitle(title: string | undefined | null): string | null {
  const t = (title ?? "").trim().replace(/^(the|a|an) /i, "");
  if (!t || NOT_A_NOUN.test(t) || /\p{Lu}/u.test(t) || t.split(/\s+/).length > 3) return null;
  return t;
}

/** §5.3 "Speak with {name}, {title}" once met; "Speak with the {role}" before. */
export function speakLabel(w: { name: string; title: string; role: string }, met: boolean, verb = "Speak with"): string {
  return met ? `${verb} ${w.name}, ${w.title}` : `${verb} ${roleNoun(w.title, w.role)}`;
}

/**
 * §5.3 prompt words: the player's own household by name alone ("Speak with Amat-Ninsun"); a principal
 * by his short role ("Speak with Ipiq-Marduk, the toll inspector", "Speak with the toll inspector"
 * before he is met); a townsperson by his title ("Speak with Ilum-mālik, fisherman of Nanna").
 */
export function promptLabel(c: ContentBundle | null | undefined, v: View, id: string, verb: string, met: boolean): string {
  const w = who(c, id);
  if (!w) return `${verb} ${id}`;
  if ((c?.scenario as { household_people?: string[] } | undefined)?.household_people?.includes(id)) return `${verb} ${w.name}`;
  const live = v.district.people.find((x) => x.id === id);
  if (w.principal) {
    // B15 one role word per person: his title when it is a short noun ("the cook-shop keeper"), else his role
    const role = shortTitle(w.title) ? `the ${shortTitle(w.title)}` : `the ${roleWords(w.role)}`;
    return met ? `${verb} ${w.name}, ${role}` : `${verb} ${role}`;
  }
  return speakLabel({ name: w.name, title: live?.title || w.title, role: w.role }, met, verb);
}

/** What the player calls the person in running words: his name once met, else his role noun. */
export function callName(w: { name: string; title: string; role: string }, met: boolean): string {
  return met ? w.name : roleNoun(w.title, w.role);
}

/**
 * §5.3, §7 step 3: before the toll is paid nothing but the toll inspector's prompt is lit. The toll
 * is pending while the player is at the place the game starts in and the inspector's toll errand
 * has not been closed (before he shows the king's tablet no errand is open at all).
 */
export function tollPending(v: View, c: ContentBundle): boolean {
  const start = (c.scenario as { start?: { place?: string } }).start?.place ?? "place.toll_station";
  if (v.player.place !== start) return false;
  const inspector = c.people.find((p) => p.role === "toll_inspector")?.id;
  if (!inspector) return false;
  return !v.jobs.some((j) => j.giver === inspector && j.status.startsWith("closed"));
}

/** The toll inspector's id (the one person lit before the toll is paid). */
export const tollInspector = (c: ContentBundle | null | undefined) => c?.people.find((p) => p.role === "toll_inspector")?.id ?? null;
