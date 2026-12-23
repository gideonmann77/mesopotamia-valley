import type { System } from '../core/api';
import { ScenerySystem } from './system';

export const order = 26;
export function createSystems(): System[] { return [new ScenerySystem()]; }
