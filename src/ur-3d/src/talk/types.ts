import type { DistrictId, Looks, Mark, NpcRole, Watch } from '../core/api';

export type Mood = 'warm' | 'neutral' | 'cold' | 'hostile';

export interface Topic {
  id: string;
  /** What the player says. */
  ask: string;
  /** What is answered: the first time, the second time, and so on; then round again. */
  say: string[];
  mark?: Mark;
}

/** One voice. The writer's file (`src/prose/data/talk.ts`) and the sets here have the same shape. */
export interface TalkSet {
  greet: Record<Mood, string[]>;
  topics: Topic[];
  /** Said before the answer to "Is there work?". */
  work: string[];
  /** To a man known to have stolen. */
  thief: string[];
  bye: string[];
}

export interface TalkFile {
  byPerson?: Record<string, Partial<TalkSet>>;
  byRole?: Record<string, Partial<TalkSet>[]>;
  byDistrict?: Record<string, Partial<TalkSet>[]>;
}

/** A person's own talk out of version 1 (`data/people.json`, made by tools/convert-talk.ts). */
export interface OwnTalk {
  /** By game day, oldest first: the lines of that stretch of his life. */
  beats?: { day: number; greet: string; news: string; self: string }[];
  /** Things he can tell, in his own voice. */
  knows?: string[];
  /** "My sister is Ḫuzālatum." */
  kin?: string[];
}

/** Who is being spoken to, as far as words go. */
export interface Speaker {
  /** Stable from one visit to the next: person id, data id or name. */
  key: string;
  person: string | null;
  name: string;
  role: NpcRole;
  sex: Looks['sex'];
  age: Looks['age'];
  district: DistrictId | null;
  title?: string;
  line?: string;
}

/** Everything one person has to say on a day, from all the layers. */
export interface Voice {
  /** Best source first; each list is one layer's. */
  greet: Record<Mood, string[]>;
  topics: Topic[];
  work: string[];
  thief: string[];
  bye: string[];
  /** Whose words his own topics are. */
  source: 'own' | 'writer' | 'generic';
}

export interface Choice { id: string; text: string }

export interface Clock { hour: number; day: number; watch: Watch }
