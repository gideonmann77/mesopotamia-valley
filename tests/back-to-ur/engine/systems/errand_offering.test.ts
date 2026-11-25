// job.errand_offering (real content): offered on first_enter:place.hendursag_chapel, its goal is the
// rite remedy.chapel_offering; performing that rite completes the errand.
import { describe, expect, it } from "vitest";
import { act, at, start } from "../../fixtures/systems-c/world.ts";

describe("the offering errand", () => {
  it("is offered on entering the chapel and closes when the chapel offering is made", () => {
    let s = at(start(1, "silent"), { place: null, district: "district.old_quarter", day: 2, watch: "morning" });
    s = act(s, "enter", { place: "place.hendursag_chapel" }).state;
    const inst = Object.values(s.jobs).find((j) => j.job === "job.errand_offering");
    expect(inst?.status).toBe("accepted");
    const r = act(s, "rite", { remedy: "remedy.chapel_offering" });
    const after = r.state.jobs[inst!.id];
    expect(after.status).toBe("closed");
    expect(r.events.some((e) => e.type === "job_closed")).toBe(true);
  });
});
