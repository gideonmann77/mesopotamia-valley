// The cast sheet (client §11 dev route `/#cast`, shot names `cast:…`): every person drawn side by
// side with his name and title, by district, or a chosen few; and the sample sheet of one child,
// one old person, one soldier, one slave woman and one priest.
import { describe, expect, it } from "vitest";
import { castGroups, castSample, parseCast } from "../../../src/back-to-ur/web/src/cast.ts";
import { who } from "../../../src/back-to-ur/web/src/townsfolk.ts";
import { BUNDLE } from "./real.ts";

describe("cast sheet", () => {
  it("parses the route and the shot name", () => {
    expect(parseCast("cast", null)).toEqual({ kind: "all" });
    expect(parseCast("cast=district.karum", null)).toEqual({ kind: "district", district: "district.karum" });
    expect(parseCast("g=x&shot=cast:district.precinct", "cast:district.precinct")).toEqual({ kind: "district", district: "district.precinct" });
    expect(parseCast("g=x&shot=cast:sample", "cast:sample")).toEqual({ kind: "sample" });
    expect(parseCast("g=x&shot=cast:person.a,person.b", "cast:person.a,person.b")).toEqual({ kind: "people", ids: ["person.a", "person.b"] });
    expect(parseCast("g=x&shot=street", "street")).toBeNull();
  });
  it("groups everyone by district, principals by their home's district, each once", () => {
    const groups = castGroups(BUNDLE, { kind: "all" });
    const ids = groups.flatMap((g) => g.people.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(BUNDLE.people.length + (BUNDLE.townspeople ?? []).length);
    const karum = castGroups(BUNDLE, { kind: "district", district: "district.karum" });
    expect(karum).toHaveLength(1);
    expect(karum[0].people.some((p) => p.id === "person.ipiq_marduk")).toBe(true);
  });
  it("samples a child, an old person, a soldier, a slave woman and a priest", () => {
    const s = castSample(BUNDLE).map((id) => who(BUNDLE, id)!);
    expect(s).toHaveLength(5);
    expect(s[0].looks?.age).toBe("child");
    expect(s[1].looks?.age).toBe("old");
    expect(s[2].role).toBe("soldier");
    expect(s[3]).toMatchObject({ sex: "f" });
    expect(s[3].class).toBe("wardum");
    expect(s[4].role).toMatch(/priest/);
  });
});
