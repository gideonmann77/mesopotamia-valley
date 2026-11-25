// Evidence marks on first contact (client §5.9): every badge carries a one-line meaning on hover
// and focus, and the first badge of a game brings a one-time card of two sentences that points to
// the codex legend.
import { describe, expect, it } from "vitest";
import { EVIDENCE_NOTE, markMeaning } from "../../../src/back-to-ur/web/src/text/marks.ts";

describe("evidence marks", () => {
  it("say what each mark means in one line", () => {
    expect(markMeaning("attested")).toBe("Attested: found in the ancient sources.");
    expect(markMeaning("inferred")).toBe("Inferred: reasoned from the sources, not found in them.");
    expect(markMeaning("invented")).toBe("Invented: made up for the game.");
  });
  it("explain all three on first contact in two sentences, pointing to the codex", () => {
    expect(EVIDENCE_NOTE.split(/(?<=\.) /).length).toBe(2);
    for (const w of ["solid", "half", "ring", "codex"]) expect(EVIDENCE_NOTE).toContain(w);
  });
});
