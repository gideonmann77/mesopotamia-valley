import type { System } from '../core/api';
import { ZooSystem } from './zoo';
export const order = 90;
export function createSystems(): System[] {
  const s: System[] = [];
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('ride_demo') === 'zoo') s.push(new ZooSystem());
  return s;
}
