import type { System } from '../core/api';
import { HeatSystem } from './heat';
import { HomeSystem } from './home';
import { JudgmentSystem } from './judgment';
import { NeedsSystem } from './needs';
import { TradeSystem } from './trade';
import { ZonesSystem } from './zones';

/** Heat, trespass, judgment, trade, food and home, in boot order. */
export function createRuleSystems(): System[] {
  const heat = new HeatSystem(), trade = new TradeSystem();
  return [heat, new ZonesSystem(), trade, new JudgmentSystem(heat, trade), new NeedsSystem(), new HomeSystem(heat)];
}
