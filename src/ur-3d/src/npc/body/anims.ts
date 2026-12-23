import type { AnimName } from './api';

/** What the hands do on top of a clip (pose.ts `layer`). */
export type LayerName = 'shout' | 'pray' | 'wave' | 'cower' | 'pole' | 'ride' | 'search' | 'point' | 'stagger';

export interface AnimDef {
  clip: string;
  /** Another clip for some people (picked by their seed). */
  alt?: string;
  /** Part of the clip to use, as fractions. */
  from?: number;
  to?: number;
  loop: boolean;
  /** Not looping: stay on the last frame instead of going back to what came before. */
  hold?: boolean;
  /** Spine, head and arms from this clip instead. */
  upper?: string;
  layer?: LayerName;
  /** Playback rate at speed 1. */
  rate?: number;
  /** Ground speed in m/s that matches the clip at rate 1, for a person 1.75 m tall. */
  gait?: number;
  /** Hands are free to carry the thing they carry; otherwise it stays in the fist or is put away. */
  carry: 'carry' | 'fist' | 'away';
  /** At ease: open hands, feet closer together than the clip's fighting stance. */
  ease?: number;
  /** Seconds to cross-fade in, unless the caller says. */
  fade?: number;
}

export const ANIMS: Record<AnimName, AnimDef> = {
  idle: { ease: 1, clip: 'Idle_Loop', alt: 'Idle_FoldArms_Loop', loop: true, carry: 'carry' },
  walk: { ease: 0.6, clip: 'Walk_Loop', alt: 'Walk_Formal_Loop', loop: true, gait: 1.35, carry: 'carry' },
  run: { clip: 'Jog_Fwd_Loop', loop: true, gait: 3.6, carry: 'carry', fade: 0.18 },
  sprint: { clip: 'Sprint_Loop', loop: true, gait: 5.8, carry: 'fist', fade: 0.18 },
  talk: { ease: 1, clip: 'Idle_Talking_Loop', loop: true, carry: 'carry' },
  shout: { ease: 0.8, clip: 'Idle_Loop', layer: 'shout', loop: true, rate: 1.6, carry: 'away', fade: 0.15 },
  point: { ease: 1, clip: 'Idle_Loop', layer: 'point', loop: true, carry: 'away', fade: 0.15 },
  work: { clip: 'Fixing_Kneeling', alt: 'Farm_Harvest', from: 0.3, to: 0.7, loop: true, carry: 'away', fade: 0.4 },
  carry_walk: { ease: 0.5, clip: 'Walk_Carry_Loop', loop: true, gait: 0.95, carry: 'carry' },
  carry_idle: { ease: 1, clip: 'Idle_Loop', upper: 'Walk_Carry_Loop', rate: 0.35, loop: true, carry: 'carry' },
  sit: { ease: 1, clip: 'Sitting_Idle_Loop', loop: true, carry: 'away', fade: 0.4 },
  sleep: { clip: 'LayToIdle', from: 0, to: 0.02, loop: true, rate: 0.02, carry: 'away', fade: 0.5 },
  cower: { clip: 'Crouch_Idle_Loop', layer: 'cower', loop: true, rate: 1.8, carry: 'away', fade: 0.2 },
  stumble: { clip: 'Hit_Head', layer: 'stagger', loop: false, rate: 0.55, carry: 'fist', fade: 0.12 },
  down: { clip: 'Hit_Knockback', loop: false, hold: true, carry: 'away', fade: 0.08 },
  getup: { clip: 'LayToIdle', loop: false, carry: 'away', fade: 0.15 },
  punch: { clip: 'Punch_Cross', alt: 'Punch_Jab', loop: false, rate: 1.35, carry: 'away', fade: 0.08 },
  strike: { clip: 'Sword_Attack', loop: false, rate: 1.4, carry: 'fist', fade: 0.1 },
  hit: { clip: 'Hit_Chest', alt: 'Hit_Head', loop: false, carry: 'fist', fade: 0.05 },
  climb: { clip: 'ClimbUp_1m_RM', loop: true, carry: 'away', fade: 0.1 },
  swim: { clip: 'Swim_Fwd_Loop', loop: true, carry: 'away', fade: 0.3 },
  ride: { ease: 0.6, clip: 'Driving_Loop', layer: 'ride', loop: true, carry: 'away' },
  pole: { ease: 0.6, clip: 'Idle_Loop', layer: 'pole', loop: true, rate: 0.9, carry: 'carry' },
  pray: { ease: 1, clip: 'Idle_Loop', layer: 'pray', loop: true, rate: 0.8, carry: 'away', fade: 0.4 },
  drink: { ease: 1, clip: 'Consume', loop: true, rate: 0.7, carry: 'away' },
  wave: { ease: 1, clip: 'Idle_Loop', layer: 'wave', loop: true, rate: 1.4, carry: 'away' },
  search: { ease: 1, clip: 'Idle_Loop', layer: 'search', loop: true, carry: 'carry' },
  grab: { clip: 'PickUp_Table', loop: false, rate: 1.1, carry: 'fist', fade: 0.1 },
};

/** Clips that always play once and return, whatever the caller says. */
export const isOnce = (d: AnimDef) => !d.loop && !d.hold;
/** Seconds of the part of the clip in use, at rate 1. */
export const span = (d: AnimDef, dur: number) => dur * ((d.to ?? 1) - (d.from ?? 0));
export const GAITS: ReadonlySet<AnimName> = new Set<AnimName>(['walk', 'run', 'sprint', 'carry_walk']);
