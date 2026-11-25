// Resume (docs/client/README.md §10 Reload): the panel a saved game reopens on load — a fight,
// an oath the player is ordered to swear, the flight, or the record. Pure.

import type { View } from "./api.ts";

export function resumePanel(v: View): [string, Record<string, unknown>] | null {
  if (v.phase === "flight") return ["ending", { stage: "carry" }];
  if (v.phase === "ended") return ["ending", {}];
  if (v.combat) return ["combat", {}];
  const oath = v.cases.find((c) => c.options.includes("swear"));
  if (oath) return ["court", { case: oath.id }];
  return null;
}
