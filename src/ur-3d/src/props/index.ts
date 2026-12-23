import type { System } from '../core/api';
import { PropsSystem } from './system';

export const order = 70;
export function createSystems(): System[] { return [new PropsSystem()]; }
