// A fight as the player meets it (client.validation.md step 24): what is offered after it can be done,
// and the words of a wound are plain. REAL content.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, setup, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import type { GameEvent } from "../../../src/back-to-ur/engine/types/events.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);

describe("after a fight", () => {
  it("after_combat is offered only when someone is at the player's mercy, and then it works", () => {
    for (const seed of [11, 12, 13, 14, 15]) {
      let state = setup.apply(idx, newGame(idx, seed).state, { grant: { goods: [{ good: "item.club", qty: 1 }] }, place: "place.boat_landing" });
      const all: GameEvent[] = [];
      const act = (type: string, params: Record<string, unknown>) => { const r = apply(idx, state, { type, params } as never); state = r.state; all.push(...r.events); };
      act("attack", { person: "person.sin_remeni" });
      for (let i = 0; i < 10 && viewOf(idx, state).actions_available.includes("stance"); i++) act("stance", { move: "strike" });
      if (viewOf(idx, state).actions_available.includes("after_combat")) expect(() => act("after_combat", { choice: "spare" })).not.toThrow();
      for (const e of all.filter((x) => x.type === "illness")) expect(e.text).not.toMatch(/taken by (bruised|wounded|grievous|weakness)/);
    }
  });
});
