import type { AnimalKind, Game, Interactable, Looks, NpcRole, PropDef, Vec3 } from '../core/api';
import type { Run } from './run';

/** The shape of a job (docs/v2/play.md §7): people, things and a graph of steps. */

/** Where a step leads: another step, success (with what the banner says) or failure (with the reason). */
export type Exit = string | { done: string; pay?: number } | { fail: string };

/** Something with a place: an actor or prop of the job, a v1 place id, or worked out at run time. */
export type Target = string | ((c: Run) => Vec3 | null);

/** Who says what. A leading '!' in the text shouts it. */
export type Line = [who: string, text: string];

/** What a player may do in any step that sends the story elsewhere: choice by action. */
export interface Rule {
  name: string;
  when: (c: Run, dt: number) => boolean;
  to: Exit;
  /** How a scripted player does it, called every step until it happens. */
  auto: (c: Run) => void;
}

export interface Step {
  objective?: string | ((c: Run) => string | null);
  marker?: Target;
  /** Loading a save, or a second try at the opening, begins at the last one of these. */
  checkpoint?: boolean;
  enter?(c: Run): void;
  /** Returns the name of the exit taken, if any. */
  tick(c: Run, dt: number): string | null | undefined | void;
  leave?(c: Run): void;
  outs: Record<string, Exit>;
  /** Play this step toward the named exit (dry run, tools). */
  auto(c: Run, out: string): void;
  /** Seconds until the exit 'late'; no step can hang. */
  timeout: number;
}

export interface CastMember {
  /** A v1 person: the real one is borrowed if he is in the city. */
  person?: string;
  name?: string;
  role?: NpcRole;
  looks?: Partial<Looks>;
  /** Pace on the job's business, m/s. */
  speed?: number;
  at: (c: Run) => Vec3;
  /** Held on the spot (in a court or on a roof, where no street leads). */
  fixed?: boolean;
  /** A man the job sets on him: nobody calls the watch for a blow at this one. */
  foe?: boolean;
  anim?: string;
}

export interface JobDef {
  id: string;
  title: string;
  giver: string;
  source?: string;
  kind: 'opening' | 'chase' | 'tail' | 'carry' | 'retrieve' | 'escort' | 'run' | 'race' | 'brawl' | 'errand';
  blurb: string;
  /** Two or three short spoken lines. */
  brief: string[];
  /** Hours it is offered (default 6–20). May run past midnight. */
  hours?: [number, number];
  /** v1 place where the giver waits when he is not out and about. */
  where?: string;
  needs?: string[];
  /** Offered once this many jobs are done, or after this many days whatever he has done. */
  after?: number;
  /** Anything else that must be so: modules present, places in the plan. */
  when?: (g: Game) => boolean;
  /** Offered again the day after it is done. */
  repeat?: boolean;
  /** Start again at once from the last checkpoint when it goes wrong (the opening). */
  retry?: 'now';
  pay?: number;
  cast: Record<string, CastMember>;
  first: string;
  steps: Record<string, Step>;
  /** Regard won and lost, by exit reached or 'done'. */
  regard?: Record<string, number>;
}

export type UseSpec = Omit<Interactable, 'id'>;
export type PropSpec = PropDef;
export type { AnimalKind };
