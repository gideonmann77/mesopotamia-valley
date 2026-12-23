import type { System } from '../core/api';
import { Wallet } from './wallet';
import { Codex } from './codex';
import { Whereabouts } from './whereabouts';
import { createRuleSystems } from './heat-systems';

/** The rules of play (docs/v2/play.md). */
export const order = 110;

/** Boot order within the module. Add a system by adding its constructor here. */
const SYSTEMS: (new () => System)[] = [
  Wallet,
  Codex,
  Whereabouts,
];

/** The heat, trade, judgment, food and home systems know one another, so they are built together. */
export function createSystems(): System[] { return [...SYSTEMS.map((S) => new S()), ...createRuleSystems()]; }
