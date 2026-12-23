import type { Mark, NpcRole, Watch } from '../core/api';

/** The five ways a piece of writing reaches him (README.md). `aside` is said to or about him. */
export type ProseKind = 'thought' | 'place' | 'reading' | 'overheard' | 'aside' | 'chapter';

export interface Piece {
  /** Kind letter and a hash of the text: stable when others are added or moved. */
  id: string;
  kind: ProseKind;
  mark: Mark;
  /** What it rests on, for anything not wholly made up. */
  source?: string;
  /** What calls it up: `district:old_quarter`, `do:theft`, `day:2-4` … (triggers.ts lists them all). */
  trigger: string;
  text: string;
  title?: string;
  /** Only once / only until this job is done. */
  after?: string; before?: string;
}

/** What it is written on, which is also how it is drawn. */
export type ReadingType = 'brick' | 'socket' | 'notice' | 'scratch' | 'tally' | 'school' | 'potmark' | 'letter' | 'omen' | 'song' | 'boundary' | 'proverb' | 'votive';
export interface Reading extends Piece {
  kind: 'reading';
  type: ReadingType;
  /** A line in the old tongue above the English. */
  line?: string;
}

export interface Overheard extends Piece {
  kind: 'overheard';
  /** The answer, by the one he is talking to. Without it the line is said to nobody. */
  reply?: string;
  where?: string[];
  when?: Watch[];
  who?: NpcRole[];
  sex?: 'm' | 'f';
  months?: number[];
}

/** What an author writes: the text alone (invented), or with what he knows about it. */
export interface Note { t: string; mark?: Mark; source?: string; after?: string; before?: string; title?: string }
export type Entry = string | Note;
