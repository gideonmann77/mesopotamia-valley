// §12.1 standing band effects added in stage 2b part 3: merchants trusted — chief merchants offer
// partnership work (talk, topic work); below trusted they do not.
import { describe, expect, it } from "vitest";
import { act, at, start } from "../../fixtures/systems-c/world.ts";

const MERCHANT = "person.iddin_amurrum"; // at the grain merchant's in the morning

describe("merchants trusted: partnership offers", () => {
  it("a merchant offers a partnership when the player is trusted by merchants; not otherwise", () => {
    const s = at(start(1, "silent"), { place: "place.grain_merchant", day: 6, watch: "morning" });
    s.player.standing.merchants = 55;
    const r = act(s, "talk", { person: MERCHANT, topic: "work" });
    const offer = r.events.find((e) => e.type === "said" && /partnership/i.test(e.text));
    expect(offer).toBeDefined();
    expect(offer!.data).toMatchObject({ person: MERCHANT, loan_type: "partnership" });
    const t = at(start(1, "silent"), { place: "place.grain_merchant", day: 6, watch: "morning" });
    t.player.standing.merchants = 30;
    expect(act(t, "talk", { person: MERCHANT, topic: "work" }).events.some((e) => /partnership/i.test(e.text))).toBe(false);
  });

  it("the offer names a sum the merchant can put up", () => {
    const s = at(start(1, "silent"), { place: "place.grain_merchant", day: 6, watch: "morning" });
    s.player.standing.merchants = 55;
    const r = act(s, "talk", { person: MERCHANT, topic: "work" });
    const amount = Number(r.events.find((e) => /partnership/i.test(e.text))!.data.amount);
    expect(amount).toBeGreaterThan(0);
  });
});
