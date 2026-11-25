// Renders docs/world/codex.md into src/back-to-ur/content/data/codex.json (engine §3.10).
// Run from the repository root: npx tsx tools/content/codex-convert.ts
//
// Rules are the "Machine data" section of codex.md:
//   topic   from the group heading (## …), with the listed per-entry exceptions;
//   spoiler true for the five listed entries, whose unlock is "ending";
//   unlock  "start" for the listed entries; first_enter:/first_meet: for the listed
//           place and person entries; the trigger of the first lesson whose Unlocks
//           column (lessons.md) names the entry; otherwise "ask".
//   mark    the first bold mark word of the line under the heading;
//   source  that whole line with the bold markers removed;
//   body    the entry's paragraphs verbatim (lines of a paragraph joined by one space,
//           paragraphs separated by a blank line).
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { playerSource } from "./citations.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const CODEX_MD = resolve(ROOT, "docs/world/codex.md");
const LESSONS_MD = resolve(ROOT, "docs/world/lessons.md");
const OUT = resolve(ROOT, "src/back-to-ur/content/data/codex.json");

type Topic = "people" | "places" | "law" | "money" | "writing" | "food" | "houses" | "gods" | "calendar" | "trade" | "history" | "record";
type Mark = "attested" | "inferred" | "invented";
interface Entry { id: string; topic: Topic; title: string; body: string; unlock: string; spoiler: boolean; mark: Mark; source?: string; note?: string; ask?: { label: string; heard: string } }

const md = readFileSync(CODEX_MD, "utf8");
const machine = md.slice(md.indexOf("## Machine data"), md.indexOf("\n---", md.indexOf("## Machine data")));

// ---- Machine data rules, read from the prose so a docs change is picked up ----
const GROUP_TOPIC: Record<string, Topic> = {
  "The city": "places", "Houses and daily life": "houses", "Money and prices": "money",
  "Trade and merchants": "trade", "Credit": "money", "Law and courts": "law",
  "People and society": "people", "Temples and gods": "gods", "Writing and learning": "writing",
  "Kings and wars": "history", "What nobody knows": "history", "Popular errors": "history",
  "About this game": "record",
};
// Check the group table above against the prose: every "Group → `topic`" pair must agree.
for (const m of machine.matchAll(/([A-Z][A-Za-z ]+?) → `([a-z]+)`/g)) {
  const groups = m[1].split(/ and (?=[A-Z])|; /).map((s) => s.trim());
  for (const g of [m[1].trim(), ...groups]) if (GROUP_TOPIC[g] && GROUP_TOPIC[g] !== m[2]) throw new Error(`topic rule changed for ${g}`);
}
const TOPIC_EXCEPTIONS: Record<string, Topic> = {};
// "except `codex.a`, `codex.b` … → `food`" and "`codex.x` → `calendar`"
const topicSentence = machine.slice(machine.indexOf("**topic**"), machine.indexOf("- **spoiler**"));
for (const m of topicSentence.matchAll(/((?:`codex\.[a-z0-9_]+`(?:,| and| )*\s*)+)→ `([a-z]+)`/g)) {
  for (const id of m[1].matchAll(/`(codex\.[a-z0-9_]+)`/g)) TOPIC_EXCEPTIONS[id[1]] = m[2] as Topic;
}
const spoilerSentence = machine.slice(machine.indexOf("- **spoiler**"), machine.indexOf("- **unlock**"));
const SPOILERS = new Set([...spoilerSentence.matchAll(/`(codex\.[a-z0-9_]+)`/g)].map((m) => m[1]));
const unlockSentence = machine.slice(machine.indexOf("- **unlock**"));
const START = new Set([...unlockSentence.slice(0, unlockSentence.indexOf("An entry named")).matchAll(/`(codex\.[a-z0-9_]+)`/g)].map((m) => m[1]));
const PLACE_UNLOCK: Record<string, string> = {};
// "`codex.a` and `codex.b` (`place.x`)" / "`codex.a` (`place.x`)" / "`codex.abisum` (`person.abisum`)"
for (const m of unlockSentence.matchAll(/((?:`codex\.[a-z0-9_]+`(?: and |, )?)+)\s*\(`((?:place|person)\.[a-z0-9_]+)`\)/g)) {
  const trig = m[2].startsWith("place.") ? `first_enter:${m[2]}` : `first_meet:${m[2]}`;
  for (const id of m[1].matchAll(/`(codex\.[a-z0-9_]+)`/g)) PLACE_UNLOCK[id[1]] = trig;
}
const ASK_EXPLICIT = new Set(["codex.sin_mustal", "codex.sin_mustal_fate"]);
// "Heard in the town": | `codex.x` | ask words | heard line |
const HEARD: Record<string, { label: string; heard: string }> = {};
{
  const at = machine.indexOf("### Heard in the town");
  if (at < 0) throw new Error("codex.md: no Heard in the town table");
  for (const line of machine.slice(at).split("\n")) {
    const m = line.match(/^\| `(codex\.[a-z0-9_]+)` \| (.+?) \| (.+?) \|$/);
    if (!m) continue;
    if (HEARD[m[1]]) throw new Error(`Heard in the town: ${m[1]} twice`);
    HEARD[m[1]] = { label: m[2].trim(), heard: m[3].trim() };
  }
}
if (!/`codex\.sin_mustal` and `codex\.sin_mustal_fate` unlock with `ask`/.test(unlockSentence)) throw new Error("sin_mustal unlock rule changed");

// ---- lessons.md: Unlocks column ----
const LESSON_UNLOCK: Record<string, string> = {};
for (const line of readFileSync(LESSONS_MD, "utf8").split("\n")) {
  if (!line.startsWith("| `lesson.")) continue;
  const cells = line.split("|").slice(1, -1).map((c) => c.trim());
  const trigger = cells[1].match(/^`([a-z0-9_]+(?::[a-z0-9_.]+)?)`/)?.[1];
  if (!trigger) throw new Error(`lesson without trigger: ${cells[0]}`);
  for (const m of cells[cells.length - 1].matchAll(/`(codex\.[a-z0-9_]+)`/g)) LESSON_UNLOCK[m[1]] ??= trigger;
}

// ---- entries ----
const entries: Entry[] = [];
let group = "";
const lines = md.slice(md.indexOf("\n---\n", md.indexOf("## Machine data"))).split("\n");
for (let i = 0; i < lines.length; i++) {
  const l = lines[i];
  const g = l.match(/^## (.+)$/);
  if (g) { group = g[1].trim(); continue; }
  const h = l.match(/^### `(codex\.[a-z0-9_]+)` — (.+)$/);
  if (!h) continue;
  const [, id, title] = h;
  let j = i + 1;
  while (lines[j].trim() === "") j++;
  const markLine = lines[j].trim();
  const mark = markLine.match(/^\*\*(attested|inferred|invented)\*\*/)?.[1] as Mark | undefined;
  if (!mark) throw new Error(`${id}: no mark line`);
  const body: string[] = [];
  let para: string[] = [];
  for (j = j + 1; j < lines.length && !/^#{2,3} /.test(lines[j]); j++) {
    const t = lines[j].trim();
    if (t === "" || t === "---") { if (para.length) body.push(para.join(" ")); para = []; continue; }
    para.push(t);
  }
  if (para.length) body.push(para.join(" "));
  const topic = TOPIC_EXCEPTIONS[id] ?? GROUP_TOPIC[group];
  if (!topic) throw new Error(`${id}: unknown group ${group}`);
  const spoiler = SPOILERS.has(id);
  const unlock = spoiler ? "ending"
    : START.has(id) ? "start"
    : PLACE_UNLOCK[id] ?? (ASK_EXPLICIT.has(id) ? "ask" : LESSON_UNLOCK[id] ?? (HEARD[id] ? "ask" : "start"));
  const e: Entry = { id, topic, title: title.trim(), body: body.join("\n\n"), unlock, spoiler, mark, source: playerSource(markLine.replace(/\*\*/g, "")) };
  if (HEARD[id]) e.ask = HEARD[id];
  const lessonTrig = LESSON_UNLOCK[id];
  if (lessonTrig && lessonTrig !== unlock) e.note = `Also unlocks with the lesson on ${lessonTrig} (lessons.md Unlocks column).`;
  entries.push(e);
}

for (const id of Object.keys(HEARD)) if (!entries.some((e) => e.id === id && !e.spoiler)) throw new Error(`Heard in the town names ${id}, which has no entry`);
for (const e of entries) if (e.unlock === "ask" && !e.ask) throw new Error(`${e.id} unlocks by asking but has no Heard in the town row`);
for (const id of [...SPOILERS, ...START, ...Object.keys(PLACE_UNLOCK), ...Object.keys(TOPIC_EXCEPTIONS)])
  if (!entries.some((e) => e.id === id)) throw new Error(`machine data names ${id}, which has no entry`);
for (const id of Object.keys(LESSON_UNLOCK)) if (!entries.some((e) => e.id === id)) console.warn(`lessons.md names ${id}, which has no codex entry`);

writeFileSync(OUT, JSON.stringify(entries, null, 1) + "\n");
const by = (k: keyof Entry) => entries.reduce<Record<string, number>>((a, e) => ((a[String(e[k]).split(":")[0]] = (a[String(e[k]).split(":")[0]] ?? 0) + 1), a), {});
console.log(`codex.json: ${entries.length} entries`, by("topic"), by("unlock"));
