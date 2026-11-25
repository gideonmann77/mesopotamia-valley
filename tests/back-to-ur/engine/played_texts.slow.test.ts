// Whole played games (engine §22: a test that plays a whole game is in the slow suite): no event, job,
// dossier or spoken line a played game shows reads as a designer's note (§3.19), and every tablet a
// played game writes keeps its two readings apart (§3.8). The fast suite checks the first 250 actions.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { checkTexts, type PlayerText } from "../../../src/back-to-ur/content/texts.ts";
import { buildIndex } from "../../../src/back-to-ur/engine/content_index.ts";
import { playGame } from "../../../src/back-to-ur/engine/simulate.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";
import { tabletFindings } from "./tablet_findings.ts";

const content = loadContent(REAL_CONTENT_DIR).content;
const idx = buildIndex(content);

describe("whole played games on the real content", () => {
  it("no text a whole played game shows reads as a designer's note", () => {
    const seen: PlayerText[] = [];
    playGame(idx, 1, {
      onStep(_s, v, events) {
        // a sign learned says its meaning as the sign list gives it: reference text (content/texts.ts), glosses in brackets and all
        for (const e of events) seen.push({ source: `played:${e.type}`, cls: e.type === "sign_learned" ? "reference" : "scene", text: e.text });
        for (const j of v.jobs) {
          seen.push({ source: `played:job ${j.id}`, cls: "scene", text: `${j.title}. ${j.claim_text} ${j.reward}` });
          for (const d of j.dossier) seen.push({ source: `played:dossier ${j.id}`, cls: "scene", text: d.text });
        }
        if (v.here.person?.says) seen.push({ source: "played:says", cls: "scene", text: v.here.person.says });
        for (const t of v.tablets) for (const l of t.lines) if (l.translation) seen.push({ source: `played:tablet ${t.id}`, cls: "tablet", text: l.translation });
      },
    });
    expect(seen.length).toBeGreaterThan(500);
    const findings = checkTexts(seen.filter((t, i, a) => a.findIndex((u) => u.text === t.text) === i));
    expect(findings.map((f) => `${f.rule}: ${f.text}`)).toEqual([]);
  });

  it("every tablet a whole played game writes", () => {
    const findings = tabletFindings(content);
    const all = new Map<string, string>();
    playGame(idx, 3, {
      onStep(s) {
        for (const t of Object.values(s.tablets)) for (const f of findings(`played ${t.id} (${t.template})`, t.lines)) all.set(f, f);
      },
    });
    expect([...all.values()]).toEqual([]);
  });
});
