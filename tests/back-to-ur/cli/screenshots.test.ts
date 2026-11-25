// bin/ur screenshots report entries (engine §2.1 report.json)
import { describe, expect, it } from "vitest";
import { newResult } from "../../../src/back-to-ur/cli/screenshots.ts";

describe("report.json entries", () => {
  it("a game-only entry (capture false) opens no page: png and fonts_loaded are null", () => {
    expect(newResult({ name: "26b", capture: false } as never)).toMatchObject({ png: null, fonts_loaded: null });
  });
  it("a captured entry starts with fonts not yet loaded", () => {
    expect(newResult({ name: "01" } as never)).toMatchObject({ png: null, fonts_loaded: false, overflow: [], failed_actions: 0, console_errors: 0 });
  });
});

import { DEFAULT_MANIFEST, loadManifest, missingMarks } from "../../../src/back-to-ur/cli/screenshots.ts";

describe("what each shot must show (engine §2.1 `expect`)", () => {
  it("every captured entry declares at least one mark that must be on screen at capture", () => {
    const m = loadManifest(DEFAULT_MANIFEST);
    const bare = m.shots.filter((s) => s.capture !== false && !(s.expect?.length));
    expect(bare.map((s) => s.name)).toEqual([]);
  });
  it("names each declared mark the page lacks", () => {
    const found = [{ selector: ".t-translit", texts: ["Ṣilli"] }, { selector: ".rite-scene", texts: ["(no text)"] }];
    expect(missingMarks([{ selector: ".t-translit" }, { selector: ".rite-scene" }, { selector: ".epilogue", text: "What the record says" }], found as never))
      .toEqual([".epilogue /What the record says/"]);
    expect(missingMarks([{ selector: ".t-translit", text: "^x+$" }], found as never)).toEqual([".t-translit /^x+$/"]);
  });
});
