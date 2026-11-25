// bin/ur texts [--check] [--json] [--content-dir DIR] (§2, §3.19): every player-visible string of the
// content and the engine with its source id and class, and the designer-note findings.
// Exit 0 no findings; 1 findings.

import { DEFAULT_CONTENT_DIR, loadContent } from "../content/loader.ts";
import { allTexts, checkTexts } from "../content/texts.ts";
import { flag, type Args, type Io } from "./main.ts";

const oneLine = (t: string) => t.replace(/\s+/g, " ");

export function textsCommand(args: Args, io: Io): number {
  const dir = flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR;
  const texts = allTexts(loadContent(dir).content);
  const findings = checkTexts(texts);
  if (args.flags.json) {
    io.out(JSON.stringify({ texts, findings }, null, 1));
    return findings.length ? 1 : 0;
  }
  if (!args.flags.check) for (const t of texts) io.out(`${t.source}\t${t.cls}\t${oneLine(t.text)}`);
  for (const f of findings) io.out(`${f.rule}\t${f.source}\t"${f.match}"\t${oneLine(f.text)}`);
  const engine = texts.filter((t) => t.cls === "engine" || t.cls === "api").length;
  io.out(`${texts.length} texts (${texts.length - engine} content, ${engine} engine): ${findings.length} findings`);
  return findings.length ? 1 : 0;
}
