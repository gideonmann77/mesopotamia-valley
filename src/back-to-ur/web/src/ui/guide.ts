// The guide (client §5.3 "Guide"): the engine computes where the one primary label leads (engine
// §16 "The guide", `view.guide`); the client draws it and says why once when the lead changes.
import type { View } from "../api.ts";

export type GuideTarget = View["guide"]["primary"] & object;

/** The primary target and the other open errands, as the engine ranks them. */
export function guideTargets(v: View): { primary: GuideTarget | null; others: GuideTarget[] } {
  return { primary: v.guide?.primary ?? null, others: v.guide?.others ?? [] };
}

/** A key for the lead; when it changes, the engine's `why` (if any) is said once as a thought. */
export function guideChange(prevKey: string | null, g: View["guide"]): { key: string; say: string | null } {
  const p = g?.primary;
  const key = p ? `${p.job ?? "house"}|${p.place ?? ""}|${p.person ?? ""}` : "none";
  return { key, say: key !== prevKey && prevKey !== undefined ? g?.why ?? null : null };
}

/**
 * §5.3 the buyer calls out: an open errand's `call` is said above its person when the player is
 * within four tiles of him, once per watch (`said` holds what has been said, keyed by the watch).
 */
export function callsDue(v: View, player: { x: number; y: number }, at: Map<string, { x: number; y: number }>, said: Set<string>): { person: string; text: string }[] {
  const out: { person: string; text: string }[] = [];
  for (const j of v.jobs) {
    const c = j.call;
    if (!c || j.status.startsWith("closed")) continue;
    const p = at.get(c.person);
    if (!p || Math.max(Math.abs(p.x - player.x), Math.abs(p.y - player.y)) > 4) continue;
    const key = `${c.person}|${v.time.day}|${v.time.watch}`;
    if (said.has(key)) continue;
    said.add(key);
    out.push({ person: c.person, text: c.text });
  }
  return out;
}

/**
 * §6 walking into an edge: the third refused step against the same edge within four seconds is
 * said once as a thought, "No way through here." and where the guide leads; then not again for
 * that edge (analysis C18: thirteen silent bumps).
 */
export class BumpCounter {
  private runs = new Map<string, number[]>();
  private said = new Set<string>();
  bump(key: string, t: number, lead: GuideTarget | null, districtName: string): string | null {
    if (this.said.has(key)) return null;
    const ts = (this.runs.get(key) ?? []).filter((x) => t - x < 4);
    ts.push(t);
    this.runs.set(key, ts);
    if (ts.length < 3) return null;
    this.said.add(key);
    return lead ? `No way through here. ${lead.title}: in ${districtName}.` : "No way through here.";
  }
}
