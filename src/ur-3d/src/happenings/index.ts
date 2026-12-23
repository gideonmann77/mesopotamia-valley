import type { System } from '../core/api';
import { HappeningsSystem } from './system';

export const order = 118;
export function createSystems(): System[] { return [new HappeningsSystem()]; }
