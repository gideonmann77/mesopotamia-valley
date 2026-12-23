import type { System } from '../core/api';
import { BoatsSystem } from './system';

/** The boats of Ur, and poling them (docs/v2/play.md §4). */
export const order = 100;
export function createSystems(): System[] { return [new BoatsSystem()]; }
