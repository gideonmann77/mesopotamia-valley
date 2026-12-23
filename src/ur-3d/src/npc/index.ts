import type { System } from '../core/api';
import { createBodies } from './body';
import { NpcSystem } from './mind/system';

/** The people of the city: what they do (mind/) and how they look (body/). */
export const order = 80;
export function createSystems(): System[] {
  return [new NpcSystem({ bodies: createBodies })];
}
