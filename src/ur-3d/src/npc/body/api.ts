import type { Game, Looks, Vec3 } from '../../core/api';

/**
 * The seam inside the npc module between what people DO (npc/mind) and how they LOOK
 * (npc/body). The mind owns positions and states; the body draws and animates.
 * Also used for the player's own body in third person and for riders.
 */
export type AnimName =
  | 'idle' | 'walk' | 'run' | 'sprint' | 'talk' | 'shout' | 'point' | 'work' | 'carry_walk' | 'carry_idle'
  | 'sit' | 'sleep' | 'cower' | 'stumble' | 'down' | 'getup' | 'punch' | 'strike' | 'hit'
  | 'climb' | 'swim' | 'ride' | 'pole' | 'pray' | 'drink' | 'wave' | 'search' | 'grab';

export interface BodyHandle {
  /** Feet position and facing (yaw as PlayerApi: 0 looks north/-Z). */
  setTransform(x: number, y: number, z: number, yaw: number): void;
  /** Cross-fades to the animation. `speed` scales playback (walk cycles match ground speed). */
  setAnim(name: AnimName, opts?: { speed?: number; fade?: number; once?: boolean }): void;
  setVisible(v: boolean): void;
  /** Change what the hands carry without rebuilding. */
  setCarry(what: Looks['carries']): void;
  /** World position of the head, for subtitles and markers. */
  head(out: Vec3): Vec3;
  dispose(): void;
}

export interface Bodies {
  /** Make a body. `seed` varies the details the looks leave open. */
  create(looks: Looks, seed: number): BodyHandle;
  /** Per frame: advance animation, choose levels of detail by distance to the camera. */
  update(dt: number): void;
  /** Number of bodies drawn in full this frame (for the debug overlay). */
  readonly drawn: number;
}

export type CreateBodies = (game: Game) => Bodies | Promise<Bodies>;
