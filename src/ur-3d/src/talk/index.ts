import type { System } from '../core/api';
import { TalkSystem } from './system';
import { TalkView } from './view';

/** Speaking to anybody in the city: layers in source.ts, manners in mood.ts, the exchange in converse.ts. After the jobs, whose offers it hands over to. */
export const order = 122;
export function createSystems(): System[] {
  // The writer's lines, if they are there: a file that is missing or broken leaves the built-in ones.
  const load = Object.values(import.meta.glob('../prose/data/talk.ts'))[0];
  return [new TalkSystem({
    view: () => new TalkView(document.getElementById('ui') ?? document.body),
    file: load ? async () => { const m = (await load()) as Record<string, unknown>; return m['default'] ?? m['TALK'] ?? m['talk'] ?? Object.values(m).find((v) => !!v && typeof v === 'object' && ('byRole' in v || 'byPerson' in v)) ?? m; } : undefined,
    keys: window,
  })];
}
