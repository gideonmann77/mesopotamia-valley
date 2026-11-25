// The map marks every open commission and errand with a knotted cord at each of its markers, and
// none for a closed one (client §5.7 Map, §5.3 guide: "all of them are … on the map").
import { describe, expect, it } from "vitest";
import { planSvg } from "../../../src/back-to-ur/web/src/panels/map.ts";
import { BUNDLE, realGame } from "./real.ts";

describe("map cords (§5.7)", () => {
  it("after the toll: a cord for each marker of the three open errands, none for the paid toll", () => {
    const g = realGame(5);
    g.act("talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    g.act("give", { person: "person.ipiq_marduk", silver_grains: 36 });
    const v = g.view();
    const open = v.jobs.filter((j) => !/^closed/.test(j.status)).reduce((n, j) => n + j.markers.length, 0);
    const b = BUNDLE as unknown as { districts: never[]; legend: never };
    const svg = planSvg(v, b.districts, b.legend, null);
    expect((svg.match(/class="cord/g) ?? []).length).toBe(open);
  });
});
