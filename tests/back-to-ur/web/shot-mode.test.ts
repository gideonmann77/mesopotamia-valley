// Shot mode (client §11): what each shot name opens. The screenshot manifest (§12) names these.
import { describe, expect, it } from "vitest";
import { shotPlan } from "../../../src/back-to-ur/web/src/shots.ts";

const view = (tablets: string[], extra: Record<string, unknown> = {}) => ({ tablets: tablets.map((id) => ({ id })), ...extra }) as never;

describe("shotPlan", () => {
  it("tablet: the newest tablet the player holds, reading on, a known sign's gloss shown", () => {
    expect(shotPlan("tablet", view(["tab_1", "tab_12", "tab_3"]))).toEqual({ panel: "tablet", params: { tablet: "tab_12", reading: true }, focus: ".tablet .sign.known" });
  });
  it("envelope: the newest tablet as it is, reading off and no gloss, so its seals and corner show", () => {
    expect(shotPlan("envelope", view(["tab_1", "tab_2"]))).toEqual({ panel: "tablet", params: { tablet: "tab_2" } });
  });
  it("trade:{good} opens the trade panel with that good chosen", () => {
    expect(shotPlan("trade:good.textile", view([]))).toEqual({ panel: "trade", params: { good: "good.textile" } });
    expect(shotPlan("codex:codex.ziggurat", view([]))).toEqual({ panel: "codex", params: { entry: "codex.ziggurat" } });
  });
  it("rite:{remedy} opens that remedy's offering scene without performing it", () => {
    expect(shotPlan("rite:remedy.chapel_offering", view([]))).toEqual({ panel: "rite", params: { scene: "offering", remedy: "remedy.chapel_offering" } });
  });
  it("dream opens the dream scene", () => {
    expect(shotPlan("dream", view([]))).toEqual({ panel: "rite", params: { scene: "dream" } });
  });
  it("ending:record opens the epilogue at its last page, What the record says", () => {
    expect(shotPlan("ending:record", view([]))).toEqual({ panel: "ending", params: { stage: "epilogue", page: 999 } });
  });
  it("any other panel name opens that panel", () => {
    expect(shotPlan("ledger", view([]))).toEqual({ panel: "ledger", params: undefined });
  });
});
