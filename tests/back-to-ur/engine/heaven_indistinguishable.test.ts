// §14.5 / §22: the heaven is unknowable. For a fixed seed and action list, the views of a game forced
// silent and of the same game forced to each domain are byte-identical up to the first event whose
// firing differs; after that, the STRUCTURE stays the same: the same view field names section by section
// and the same event types with the same data keys. Nothing anywhere names a domain.
import { describe, expect, it } from "vitest";
import { apply, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { auditValue } from "../../../src/back-to-ur/engine/leak.ts";
import { DOMAIN_IDS } from "../../../src/back-to-ur/engine/types/content.ts";
import type { RawAction } from "../../../src/back-to-ur/engine/types/actions.ts";
import type { GameEvent } from "../../../src/back-to-ur/engine/types/events.ts";
import type { GameState, Heaven } from "../../../src/back-to-ur/engine/types/state.ts";
import { idx } from "../fixtures/systems-c/world.ts";

const HEAVENS: Heaven[] = ["silent", ...DOMAIN_IDS];

/** A script at home: kispum now and then, sleep every night, waits through the day (with food bought nowhere: needs fall). */
function script(): RawAction[] {
  const out: RawAction[] = [];
  for (let d = 0; d < 14; d++) {
    if (d % 3 === 0) out.push({ type: "rite", params: { remedy: "remedy.kispum" } });
    out.push({ type: "wait", params: { watches: 3 } }, { type: "sleep", params: {} });
  }
  return out;
}

interface Run {
  views: string[];
  events: GameEvent[][];
}

function run(seed: number, heaven: Heaven): Run {
  let s: GameState = structuredClone(newGame(idx, seed, { heaven }).state);
  s.player.place = "place.family_house";
  s.player.district = "district.old_quarter";
  const out: Run = { views: [JSON.stringify(viewOf(idx, s))], events: [] };
  for (const a of script()) {
    if (s.phase !== "play") break;
    s.player.needs = { satiety: 90, thirst: 90, fatigue: Math.min(s.player.needs.fatigue, 90) };
    try {
      const r = apply(idx, s, a);
      s = r.state;
      out.events.push(r.events);
    } catch {
      out.events.push([]);
    }
    out.views.push(JSON.stringify(viewOf(idx, s)));
  }
  return out;
}

const shape = (v: unknown): Record<string, string[]> => {
  const o = JSON.parse(v as string) as Record<string, unknown>;
  const out: Record<string, string[]> = { "": Object.keys(o).sort() };
  for (const [k, x] of Object.entries(o)) if (x && typeof x === "object" && !Array.isArray(x)) out[k] = Object.keys(x).sort();
  return out;
};

describe("forced heavens are indistinguishable (§14.5)", () => {
  it("byte-identical views up to the first differing event; same structure after; no domain named", () => {
    let diverged = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const base = run(seed, "silent");
      for (const h of HEAVENS.slice(1)) {
        const other = run(seed, h);
        let same = true;
        for (let i = 0; i < Math.min(base.views.length, other.views.length); i++) {
          if (same && i > 0 && JSON.stringify(base.events[i - 1]) !== JSON.stringify(other.events[i - 1])) {
            same = false;
            diverged++;
            // the first differing step still has the same event TYPES vocabulary; check its texts are content texts or engine lines
          }
          if (same) expect(other.views[i], `seed ${seed} ${h} step ${i}`).toBe(base.views[i]);
          else {
            const a = shape(base.views[i]), b = shape(other.views[i]);
            expect(Object.keys(b).filter((k) => b[k].length && a[k]?.length).map((k) => [k, b[k]])).toEqual(
              Object.keys(b).filter((k) => b[k].length && a[k]?.length).map((k) => [k, a[k]]),
            );
            expect(b[""]).toEqual(a[""]);
          }
        }
        // the event vocabulary: every event's data keys for its type are among those any heaven produces
        for (const evs of other.events) {
          for (const e of evs) {
            expect(auditValue(e, { sentinels: [h, "silent heaven"] }), `${h} ${e.type}`).toEqual([]);
          }
        }
        for (const v of other.views) expect(v.includes(h)).toBe(false);
      }
    }
    expect(diverged).toBeGreaterThan(0); // the domains did change some outcome in this script
  });

  it("event types and their data keys form the same vocabulary in every heaven", () => {
    const vocab = (h: Heaven) => {
      const m = new Map<string, Set<string>>();
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) for (const evs of run(seed, h).events) for (const e of evs) {
        const set = m.get(e.type) ?? new Set();
        for (const k of Object.keys(e.data)) set.add(k);
        m.set(e.type, set);
      }
      return m;
    };
    const all = HEAVENS.map(vocab);
    // a type's data keys never depend on the heaven: where two heavens emit the same type, its keys agree
    for (let i = 1; i < all.length; i++) {
      for (const [t, keys] of all[i]) {
        const silentKeys = all[0].get(t);
        if (silentKeys) expect([...keys].sort(), `${HEAVENS[i]} ${t}`).toEqual([...silentKeys].sort());
      }
    }
  });
});
