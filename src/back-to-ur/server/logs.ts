// Logging (docs/engine/README.md §21.4): one JSON object per line to stderr and to
// <data-dir>/logs/ur.log, rotating at 5 MB, three files kept (ur.log, ur.log.1, ur.log.2).
// Callers pass only the whitelisted fields below; hidden state never reaches a log.

import { appendFileSync, existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

export type LogEvent = "request" | "action" | "rejected" | "saved" | "loaded" | "error" | "listening";

export interface LogFields {
  level?: "info" | "warn" | "error";
  event: LogEvent;
  game_id?: string;
  seq?: number;
  action_type?: string;
  status?: number | string;
  ms?: number;
  method?: string;
  path?: string;
  message?: string;
  /** a rejected action's params as sent (§21.4) */
  params?: unknown;
}

const ALLOWED = ["ts", "level", "event", "game_id", "seq", "action_type", "status", "ms", "method", "path", "message", "params"] as const;

export const MAX_LOG_BYTES = 5 * 1024 * 1024;
export const LOG_FILES = 3;

export interface Logger {
  log(fields: LogFields): void;
  file: string | null;
}

export function createLogger(opts: { dataDir?: string; stderr?: boolean; maxBytes?: number }): Logger {
  const dir = opts.dataDir ? join(opts.dataDir, "logs") : null;
  if (dir) mkdirSync(dir, { recursive: true });
  const file = dir ? join(dir, "ur.log") : null;
  const max = opts.maxBytes ?? MAX_LOG_BYTES;
  const rotate = () => {
    if (!file || !existsSync(file) || statSync(file).size < max) return;
    const oldest = `${file}.${LOG_FILES - 1}`;
    if (existsSync(oldest)) rmSync(oldest);
    for (let i = LOG_FILES - 2; i >= 1; i--) if (existsSync(`${file}.${i}`)) renameSync(`${file}.${i}`, `${file}.${i + 1}`);
    renameSync(file, `${file}.1`);
  };
  return {
    file,
    log(fields) {
      const rec: Record<string, unknown> = { ts: new Date().toISOString(), level: fields.level ?? "info" };
      for (const k of ALLOWED) if (k !== "ts" && k !== "level" && fields[k as keyof LogFields] !== undefined) rec[k] = fields[k as keyof LogFields];
      const line = JSON.stringify(rec) + "\n";
      if (opts.stderr) process.stderr.write(line);
      if (file) {
        try {
          rotate();
          appendFileSync(file, line);
        } catch {
          /* logging never breaks the server */
        }
      }
    },
  };
}
