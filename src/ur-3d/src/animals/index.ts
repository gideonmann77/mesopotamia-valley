import type { System } from '../core/api';
import { AnimalsSystem } from './system';
import { RideDemo } from './demo';
import { ZooSystem } from './zoo';

/** The animals of Ur, and riding (docs/v2/play.md §4). */
export const order = 90;
export function createSystems(): System[] {
  const demo = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('ride_demo');
  if (demo === 'zoo') return [new ZooSystem()];
  return demo ? [new RideDemo(), new AnimalsSystem()] : [new AnimalsSystem()];
}
