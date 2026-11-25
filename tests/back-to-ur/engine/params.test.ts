import { describe, expect, it } from "vitest";
import { ACTION_TYPES } from "../../../src/back-to-ur/engine/types/actions.ts";
import { PARAM_SPECS, checkParams } from "../../../src/back-to-ur/engine/params.ts";
import { SAMPLE_PARAMS } from "./samples.ts";

describe("engine/params: action params of §17.4", () => {
  it("has a params spec for every action type", () => {
    expect(Object.keys(PARAM_SPECS).sort()).toEqual([...ACTION_TYPES].sort());
  });

  it("accepts a valid sample of every action type", () => {
    for (const t of ACTION_TYPES) expect(checkParams(t, SAMPLE_PARAMS[t]), t).toBeNull();
  });

  it("treats missing params as an empty object", () => {
    expect(checkParams("leave", undefined)).toBeNull();
    expect(checkParams("wait", undefined)).toMatch(/watches/);
  });

  it("rejects unknown params, wrong types and out-of-range values", () => {
    expect(checkParams("wait", { watches: 0 })).toBe("watches: below minimum 1");
    expect(checkParams("wait", { watches: 6 })).toBe("watches: above maximum 5");
    expect(checkParams("wait", { watches: 1, extra: true })).toBe("extra: unknown param");
    expect(checkParams("buy", { good: "no_such_good", qty: 1, haggle: 0, weights: "theirs" })).toMatch(/^good: /);
    expect(checkParams("buy", { good: "good.barley", qty: 10, haggle: 3, weights: "theirs" })).toMatch(/^haggle/);
    expect(checkParams("talk", { person: "person.x", topic: "sing" })).toMatch(/^topic/);
    expect(checkParams("talk", { person: "person.x", topic: "ask_about" })).toMatch(/subject/);
    expect(checkParams("give", { person: "person.x" })).toMatch(/silver_grains, lot or job/);
    expect(checkParams("ack_lesson", { lesson: "codex.x" })).toMatch(/^lesson/);
    expect(checkParams("wait", "x")).toBe("params must be an object");
    expect(checkParams("lend", { ...SAMPLE_PARAMS.lend, due: "spring" })).toMatch(/^due/);
  });
});
