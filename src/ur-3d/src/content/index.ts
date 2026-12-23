import type {
  CalendarData, CodexEntry, ContentApi, Game, GoodData, JobData, LawsData, PersonData, PlaceData, System, Watch,
} from '../core/api';
import peopleJson from './data/people.json';
import goodsJson from './data/goods.json';
import codexJson from './data/codex.json';
import placesJson from './data/places.json';
import jobsJson from './data/jobs.json';
import lawsJson from './data/laws.json';
import calendarJson from './data/calendar.json';

/**
 * Who and what is in Ur: version 1's content as `npm run content` reduced it (README.md here).
 * Pure data and lookups; nothing in it changes while the game runs.
 */
export const order = 10;

const byId = <T extends { id: string }>(xs: readonly T[]) => new Map(xs.map((x) => [x.id, x]));

export class Content implements System, ContentApi {
  readonly name = 'content';
  readonly people = peopleJson as unknown as readonly PersonData[];
  readonly goods = goodsJson as unknown as readonly GoodData[];
  readonly codex = codexJson as unknown as readonly CodexEntry[];
  readonly places = placesJson as unknown as readonly PlaceData[];
  readonly jobs = jobsJson as unknown as readonly JobData[];
  readonly laws = lawsJson as unknown as LawsData;
  readonly calendar = calendarJson as unknown as CalendarData;

  private readonly peopleById = byId(this.people);
  private readonly goodsById = byId(this.goods);
  private readonly placesById = byId(this.places);
  private readonly jobsById = byId(this.jobs);

  init(game: Game) { game.content = this; }

  person(id: string) { return this.peopleById.get(id) ?? null; }
  good(id: string) { return this.goodsById.get(id) ?? null; }
  place(id: string) { return this.placesById.get(id) ?? null; }
  job(id: string) { return this.jobsById.get(id) ?? null; }

  priceOf(good: string, month?: number) {
    const g = this.goodsById.get(good);
    return g ? g.price * (month ? g.season?.[month - 1] ?? 1 : 1) : 0;
  }

  talk(person: string, day: number) {
    const p = this.peopleById.get(person);
    if (!p) return { barks: [], gossip: [] };
    let now: { barks: string[]; gossip: string[] } = p;
    for (const l of p.later ?? []) if (l.day <= day) now = l;
    return now;
  }

  whereAt(person: string, hour: number) {
    const p = this.peopleById.get(person);
    const at = p?.schedule?.find((s) => s.watch === watchAt(hour))?.at;
    return at === 'home' ? p!.home ?? null : at ?? null;
  }
}

export function watchAt(hour: number): Watch {
  return hour < 5 || hour >= 21 ? 'night' : hour < 8 ? 'dawn' : hour < 11 ? 'morning' : hour < 14 ? 'midday' : hour < 17 ? 'afternoon' : 'evening';
}

export function createSystems(): System[] { return [new Content()]; }
