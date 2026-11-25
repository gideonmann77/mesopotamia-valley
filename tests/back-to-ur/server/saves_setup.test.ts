// §2.1 / §21.1: a scripted setup is recorded in the save beside the seed (never served), and loading
// a save that must replay (snapshot unusable) applies the setup before the actions: same state hash.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GameStore, replay } from "../../../src/back-to-ur/server/saves.ts";
import { apply, stateHash } from "../../../src/back-to-ur/engine/index.ts";
import { idx } from "../fixtures/systems-c/world.ts";

const SETUP = { start_day: 5, place: "place.quay_market", heaven: "personal_god", grant: { silver_grains: 400, goods: [{ good: "good.textile", qty: 3 }] } };

describe("setup in saves", () => {
  it("create with a setup records it; replay reproduces the hash", () => {
    const dir = mkdtempSync(join(tmpdir(), "ur-setup-"));
    const store = new GameStore(idx, dir);
    const { game } = store.create("00000000000000aa", 9, undefined, SETUP);
    expect(game.state.hidden.heaven).toBe("personal_god");
    expect(game.state.player.place).toBe("place.quay_market");
    let g = { ...game, actions: [{ type: "wait" as const, params: { watches: 2 } }] };
    g = { ...g, state: apply(idx, g.state, g.actions[0]).state };
    store.save(g);
    const file = join(dir, "saves", "00000000000000aa.json");
    const save = JSON.parse(readFileSync(file, "utf8"));
    expect(save.setup).toEqual(SETUP);
    // spoil the snapshot so loading must replay from the seed and the setup
    save.snapshot.state_hash = "0".repeat(64);
    writeFileSync(file, JSON.stringify(save));
    const fresh = new GameStore(idx, dir);
    const loaded = fresh.get("00000000000000aa");
    expect(stateHash(loaded.state)).toBe(stateHash(g.state));
    expect(stateHash(replay(idx, 9, g.actions, undefined, SETUP))).toBe(stateHash(g.state));
  });
});
