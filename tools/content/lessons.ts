// Renders docs/world/lessons.md into src/back-to-ur/content/data/lessons.json (engine §3.15).
// Columns: Trigger → trigger (the backticked §16 trigger; the gloss after the dash → note);
// Speaker → speaker (person id, the role after "role", or `self`: his own thought); What they say → text (quotes removed);
// What is learned → reminder; Unlocks → codex. Spoken lines are invented (lessons.md).
// Run: npx tsx tools/content/lessons.ts

import { assertNoDomain, idOf, idsIn, prose, readWorld, rowObj, tableWithHeader, unquote, writeData } from "./goods-signs-lib.ts";

const md = readWorld("lessons.md");
const t = tableWithHeader(md, "Id", "Trigger (engine §16)", "Speaker");

const out: Record<string, unknown>[] = [];
const long: string[] = [];
for (const r of t.rows) {
  const o = rowObj(t, r);
  const id = idOf(o["Id"]);
  const trig = /^`([^`]+)`\s*(?:—\s*(.*))?$/.exec(o["Trigger (engine §16)"].trim());
  if (!trig) throw new Error(`${id}: trigger not understood`);
  const sp = o["Speaker"].trim();
  const role = /^role `([a-z_]+)`$/.exec(sp);
  const speaker = role ? role[1] : sp === "`self`" ? "self" : idOf(sp);
  const text = unquote(o["What they say"]);
  if (text.length > 180) long.push(`${id} (${text.length})`);
  const lesson = {
    id,
    trigger: trig[1],
    speaker,
    text,
    reminder: prose(o["What is learned"]),
    codex: idsIn(o["Unlocks"], "codex"),
    mark: "invented",
    source: "Spoken lines made for the game; what each teaches carries the evidence of its codex entry",
    ...(trig[2] ? { note: `Trigger in play: ${prose(trig[2])}` } : {}),
  };
  assertNoDomain(id, lesson);
  out.push(lesson);
}

writeData("lessons.json", out);
console.log(`lessons.json: ${out.length} lessons`);
if (long.length) console.log(`text over 180 characters (engine §3.15): ${long.join(", ")}`);
