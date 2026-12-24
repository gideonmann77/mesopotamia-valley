import type { System } from '../core/api';
import { Prose } from './system';

/** The writing over the city: thoughts, places, things to read, street talk, his own account. */
export const order = 125;
export function createSystems(): System[] { return [new Prose()]; }
