import type { System } from '../core/api';
import { COURSE_ORIGIN, CourseSystem, courseWanted } from './course';
import { Player } from './player';

/** The player's body, camera, hands and the E key (docs/v2/play.md §1–§4). */
export const order = 60;
export function createSystems(): System[] {
  const player = new Player();
  if (!courseWanted()) return [player];
  player.startAt = { x: COURSE_ORIGIN.x, y: COURSE_ORIGIN.y, z: COURSE_ORIGIN.z + 40, yaw: 0 };
  return [new CourseSystem(), player];
}
