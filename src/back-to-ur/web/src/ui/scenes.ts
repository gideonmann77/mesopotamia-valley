// The fixed scenes (docs/client/README.md §5.10, §5.12, §8): offering, dream, omen and oath. Each
// is one scene, identical in every game: fixed duration, pose, effects and layout. Their ONLY
// inputs are a content id and the event's text — `sceneInput` is the whitelist every scene goes
// through, so no other event field, no time of day and nothing derived from the game can alter
// what is drawn or how long it holds. Pure.

import type { GameEvent } from "../../../engine/types/events.ts";

export const SCENE_MS = { offering: 4000, dream: 5000, omen: 3000 } as const;
export const OATH_HOLD_MS = 3000;

export type SceneKind = keyof typeof SCENE_MS;
export interface SceneInput { scene: SceneKind; id: string | null; text: string }

/**
 * Content-id fields a scene may read, per scene (engine §17.3): `rite_done` and `divination`
 * carry the remedy; a dream carries nothing. A divination's `valence` never reaches a scene.
 */
const ID_KEYS: Record<SceneKind, readonly string[]> = {
  offering: ["remedy"],
  dream: [],
  omen: ["remedy"],
};

export function sceneInput(scene: SceneKind, e: Pick<GameEvent, "text" | "data"> | null, id: string | null = null): SceneInput {
  let found = id;
  if (!found && e) for (const k of ID_KEYS[scene]) {
    const v = (e.data as Record<string, unknown>)?.[k];
    if (typeof v === "string") { found = v; break; }
  }
  return { scene, id: found, text: typeof e?.text === "string" ? e.text : "" };
}

export interface SceneSpec { scene: SceneKind; durationMs: number; id: string | null; text: string }

export function sceneSpec(i: SceneInput): SceneSpec {
  return { scene: i.scene, durationMs: SCENE_MS[i.scene], id: i.id, text: i.text };
}

export interface OathScene { holdMs: number; pose: "hand_raised"; backdrop: "gate" }

/** The oath scene: the swearer raises a hand toward the gate's emblem; a fixed 3.0 s hold. */
export function oathScene(_c: unknown): OathScene {
  return { holdMs: OATH_HOLD_MS, pose: "hand_raised", backdrop: "gate" };
}
