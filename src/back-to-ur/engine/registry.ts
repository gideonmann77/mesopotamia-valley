// THE REGISTRY — where systems plug into the engine.
//
// Convention (also in engine/CONTRIBUTING.md):
//   1. A system lives in its own file, engine/systems/<system>.ts. At module load it calls
//      registerAction(...) for each action it implements, and optionally registerDawnHook(...),
//      registerWatchHook(...) and registerViewSection(...).
//   2. The system is switched on by ONE line in engine/systems/index.ts: `import "./<system>.ts";`
//      Nothing else in the engine changes.
//   3. Every action type of §17.4 is pre-registered here as a stub that rejects with
//      `not_implemented`; registerAction replaces the stub. Params are validated by the dispatcher
//      (engine/params.ts) before a handler runs, so handlers receive well-formed params.
//
// The registry holds functions only, never state: the game state stays plain JSON.

import type { Ctx } from "./context.ts";
import { ActionRejected } from "./context.ts";
import { ACTION_TYPES, type ActionParams, type ActionType } from "./types/actions.ts";
import type { View } from "./types/view.ts";
import type { GameState } from "./types/state.ts";

export interface ActionDef<T extends ActionType = ActionType> {
  type: T;
  /** Apply the action to ctx.state (a private working copy). Advance time with advance(ctx, moments).
   *  Throw ActionRejected to refuse; nothing is kept. */
  handler: (ctx: Ctx, params: ActionParams[T]) => void;
  /** Whether the action belongs in view.actions_available now (phase gates are applied separately). */
  available?: (ctx: Ctx) => boolean;
}

interface Entry {
  def: ActionDef;
  implemented: boolean;
  system: string;
}

const actions = new Map<ActionType, Entry>();

function stub(type: ActionType): ActionDef {
  return {
    type,
    handler: () => {
      throw new ActionRejected("not_implemented", `${type} is not implemented in this build`);
    },
  };
}

for (const t of ACTION_TYPES) actions.set(t, { def: stub(t), implemented: false, system: "stub" });

/** Register (replace the stub of) an action. One system owns each action type. */
export function registerAction<T extends ActionType>(system: string, def: ActionDef<T>): void {
  const cur = actions.get(def.type);
  if (!cur) throw new Error(`registerAction: ${def.type} is not a §17.4 action type`);
  if (cur.implemented && cur.system !== system) throw new Error(`registerAction: ${def.type} is already registered by ${cur.system}`);
  actions.set(def.type, { def: def as unknown as ActionDef, implemented: true, system });
}

export const actionDef = (type: ActionType): ActionDef => actions.get(type)!.def;
export const isImplemented = (type: ActionType): boolean => actions.get(type)?.implemented ?? false;
export const implementedActions = (): ActionType[] => ACTION_TYPES.filter(isImplemented);

// ---------- boundary hooks (§5.2) ----------

/** The fixed dawn order of §5.2. A hook registers under one slot; within a slot, registration order. */
export const DAWN_SLOTS = {
  rollover: 1, weather: 2, fortune: 3, market: 4, month_start: 5, body: 6, spread: 7, rumours: 8, jobs: 9,
  ending: 10, lessons: 11,
} as const;
export type DawnSlot = keyof typeof DAWN_SLOTS;

export interface Hook {
  name: string;
  run: (ctx: Ctx) => void;
}

const dawnHooks: { slot: number; seq: number; hook: Hook }[] = [];
const watchHooks: Hook[] = [];

export function registerDawnHook(slot: DawnSlot, hook: Hook): void {
  if (dawnHooks.some((h) => h.hook.name === hook.name)) throw new Error(`dawn hook ${hook.name} registered twice`);
  dawnHooks.push({ slot: DAWN_SLOTS[slot], seq: dawnHooks.length, hook });
  dawnHooks.sort((a, b) => a.slot - b.slot || a.seq - b.seq);
}

/** Watch-start hooks (§5.2: needs decay, schedules, places, sessions); they also run at dawn, after the dawn hooks. */
export function registerWatchHook(hook: Hook): void {
  if (watchHooks.some((h) => h.name === hook.name)) throw new Error(`watch hook ${hook.name} registered twice`);
  watchHooks.push(hook);
}

export const dawnHookList = (): Hook[] => dawnHooks.map((h) => h.hook);

// ---------- after an accepted action (stage 2b part 2) ----------

/** Runs after a handler returns (the action is accepted), before seq advances: errand goals, payment at the door. */
export interface AfterActionHook {
  name: string;
  /** `before` is the state the action was applied to (read only) */
  run: (ctx: Ctx, type: ActionType, params: Record<string, unknown>, before: GameState) => void;
}

const afterHooks: AfterActionHook[] = [];

export function registerAfterAction(hook: AfterActionHook): void {
  if (afterHooks.some((h) => h.name === hook.name)) throw new Error(`after-action hook ${hook.name} registered twice`);
  afterHooks.push(hook);
}

export const afterActionList = (): AfterActionHook[] => [...afterHooks];
export const watchHookList = (): Hook[] => [...watchHooks];

// ---------- view sections (§17.2) ----------

export type ViewSectionName = Exclude<keyof View, "actions_available" | "guide">;
export type ViewSection<K extends ViewSectionName> = (ctx: Ctx) => View[K];

const viewSections = new Map<ViewSectionName, (ctx: Ctx) => unknown>();

/** Replace the stage-1 projection of one view section. The section must stay a whitelist projection. */
export function registerViewSection<K extends ViewSectionName>(name: K, fn: ViewSection<K>): void {
  viewSections.set(name, fn);
}

export const viewSectionOverride = (name: ViewSectionName) => viewSections.get(name);
