import type { System } from '../core/api';
import { GrappleSystem } from './grapple';
import { HeatSystem } from './heat';
import { HomeSystem } from './home';
import { JudgmentSystem } from './judgment';
import { NeedsSystem } from './needs';
import { TradeSystem } from './trade';
import { ZonesSystem } from './zones';

/** Heat, trespass, the grapple, judgment, trade, food and home, in boot order. */
export function createRuleSystems(): System[] {
  const heat = new HeatSystem(), trade = new TradeSystem();
  return [heat, new ZonesSystem(), trade, new GrappleSystem(heat), new JudgmentSystem(heat, trade), new NeedsSystem(), new HomeSystem(heat)];
}
