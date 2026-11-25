// Favours a townsperson owes the player (docs/engine/README.md §24.5.2): owed when a request
// carrying one is done, used by the action that needs it (price, reading, witness) or called in
// by talk `work` (warning, job, door, goods). Helpers only; the town system owes and calls them in.

import type { Ctx } from "./context.ts";
import { emit } from "./context.ts";
import type { GameState, TownFavour } from "./types/state.ts";

const alive = (state: GameState, person: string) => {
  const n = state.people[person];
  return !n || (n.alive && !n.fled);
};

/** The favours owed now (those of the dead or departed are gone with them). */
export function favoursOwed(state: GameState): TownFavour[] {
  return (state.town?.favours ?? []).filter((f) => alive(state, f.person));
}

/** The first owed favour of a kind that `match` accepts, without using it. */
export function findFavour(state: GameState, kind: TownFavour["kind"], match: (f: TownFavour) => boolean = () => true): TownFavour | undefined {
  return favoursOwed(state).find((f) => f.kind === kind && match(f));
}

/** Use (remove) a favour; returns it, or undefined when none is owed. */
export function useFavour(ctx: Ctx, kind: TownFavour["kind"], match: (f: TownFavour) => boolean = () => true): TownFavour | undefined {
  const f = findFavour(ctx.state, kind, match);
  if (f && ctx.state.town?.favours) ctx.state.town.favours = ctx.state.town.favours.filter((x) => x !== f);
  return f;
}

/** §24.5.2 favour_used: the favour is spent, said in a line of its own. */
export function favourUsed(ctx: Ctx, f: TownFavour, text: string, extra: Record<string, number> = {}): void {
  emit(ctx, "favour_used", text, { favour: f.id, person: f.person, kind: f.kind, ...extra } as never);
}

/** The district a townsperson's favour of `price` works in: his home's district. */
export function favourDistrict(ctx: Ctx, person: string): string | null {
  const p = ctx.idx.townspeople.get(person);
  return p?.district ?? null;
}

/** §24.6 how a favour is called in or used, in words. */
export function favourHow(ctx: Ctx, f: TownFavour): string {
  const him = ctx.idx.townspeople.get(f.person)?.sex === "f" ? "her" : "him";
  switch (f.kind) {
    case "price": {
      const d = favourDistrict(ctx, f.person);
      const name = (d && ctx.idx.districts.get(d)?.name) || "his district";
      return `Used by itself at your next purchase in ${name.replace(/^The /, "the ")}.`;
    }
    case "reading": return "Used by itself the next time you have a tablet read.";
    case "witness": return `Name ${him} as your witness at a hearing.`;
    default: return `Ask ${him} about work to call it in.`;
  }
}

/** §24.5.2 the favour's label as the view shows it. */
export function favourLabel(ctx: Ctx, f: TownFavour): string {
  const p = ctx.idx.townspeople.get(f.person);
  const name = p?.name ?? "Someone";
  const female = p?.sex === "f";
  const he = female ? "she" : "he", his = female ? "her" : "his";
  switch (f.kind) {
    case "price": return `${name} will see you get a better price.`;
    case "reading": return `${name} will have a tablet read for you, free.`;
    case "witness": return `${name} will stand witness for you when you need it.`;
    case "warning": return `${name} will tell you what ${he} hears.`;
    case "job": return `${name} will put work your way.`;
    case "door": return `${name} will speak for you to ${his} people.`;
    case "goods": {
      const g = f.goods ? ctx.idx.goods.get(f.goods.good) : undefined;
      return `${name} owes you ${f.goods ? `${f.goods.qty} ${(g?.name ?? f.goods.good).replace(/^(A|An) /, "").toLowerCase()}` : "something"}.`;
    }
  }
}
