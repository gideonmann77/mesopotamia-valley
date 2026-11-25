// The playtest's check of "And you?" answers (client §11 `speak_around`): no empty answer, no id,
// no two people with the same words.
import { describe, expect, it } from "vitest";
import { answerProblems } from "../../../src/back-to-ur/cli/playtest.ts";

describe("answerProblems", () => {
  it("passes distinct answers in words", () => {
    expect(answerProblems([{ person: "person.a", text: "I boil black." }, { person: "person.b", text: "Onions!" }])).toEqual([]);
  });
  it("finds an empty answer, an id and a repeated answer", () => {
    const p = answerProblems([
      { person: "person.a", text: "" },
      { person: "person.b", text: 'Bēja: ""' },
      { person: "person.c", text: "Ask person.erra_bani." },
      { person: "person.d", text: "Smoke and stink." },
      { person: "person.e", text: "Smoke and stink." },
    ]);
    expect(p).toEqual([
      "person.a: no answer",
      "person.b: no answer",
      'person.c: an id in "Ask person.erra_bani."',
      'person.e: the same answer as person.d ("Smoke and stink.")',
    ]);
  });
});
