import type { System } from '../core/api';
import { AudioSystem } from './system';

export const order = 40;
export function createSystems(): System[] { return [new AudioSystem()]; }
