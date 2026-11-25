// bin/ur check-content [--json] [--content-dir DIR] (§2, §3.18). Exit 0 no errors; 1 errors.

import { checkContent, formatProblem, summaryLine } from "../content/check.ts";
import { DEFAULT_CONTENT_DIR } from "../content/loader.ts";
import { flag, type Args, type Io } from "./main.ts";

export function checkContentCommand(args: Args, io: Io): number {
  const dir = flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR;
  const r = checkContent(dir);
  if (args.flags.json) {
    const strip = ({ check: _c, ...p }: (typeof r.errors)[number]) => p;
    io.out(JSON.stringify({ files: r.files, entities: r.entities, counts: r.counts, errors: r.errors.map(strip), warnings: r.warnings.map(strip), checks: r.checks }, null, 1));
  } else {
    for (const p of [...r.errors, ...r.warnings]) io.out(formatProblem(p));
    io.out(summaryLine(r));
  }
  return r.errors.length ? 1 : 0;
}
