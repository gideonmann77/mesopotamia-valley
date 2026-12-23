import type { System } from '../core/api';
import { HousesSystem } from './system';

/** Houses and every other ordinary building of the city: boots after the plan, before the people. */
export const order = 22;
export function createSystems(): System[] { return [new HousesSystem()]; }
