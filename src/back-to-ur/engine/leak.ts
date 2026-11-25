// The hidden-state leak check (docs/engine/README.md §17.5). Used by tests and `bin/ur play audit`.
// Serialize a view, event list or content bundle and fail on any hidden key, report id, domain id,
// spoiler codex entry (before the ending), the literal end day in day_number form, or a planted
// sentinel string. Pure: no I/O.

import { DOMAIN_IDS } from "./types/content.ts";

export const FORBIDDEN_KEYS = new Set([
  "heaven", "domain", "end_day", "climate", "edict_at_ur", "rebel_dates", "renewals", "crown_review", "truth",
  "authenticity", "tells", "forged", "secrets", "honesty", "piety", "temper", "household", "traits", "legally_void",
  "paid", "pending_omen", "factor", "job_truths", "setup", "truth_weights", "variants",
]);

/** A domain id as a standalone token (not inside an id such as power.family_dead). */
export const DOMAIN_TOKEN_RE = new RegExp(`(?<![.\\w])(${DOMAIN_IDS.join("|")})(?!\\w)`);

export interface AuditOptions {
  /** spoiler codex entries (id and body) that must not appear before the ending */
  spoilerCodex?: { id: string; body: string }[];
  /** the game has reached its ending (spoiler entries may then appear) */
  ending?: boolean;
  /** the game's end day: fails if it appears as a day_number value */
  endDay?: number;
  /** strings planted in hidden state (tests) */
  sentinels?: string[];
}

function walkKeys(v: unknown, path: string, out: string[], opts: AuditOptions, parentKey: string | null): void {
  if (Array.isArray(v)) {
    v.forEach((x, i) => walkKeys(x, `${path}[${i}]`, out, opts, parentKey));
    return;
  }
  if (v === null || typeof v !== "object") return;
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    const p = `${path}.${k}`;
    if (FORBIDDEN_KEYS.has(k) && !(k === "secrets" && parentKey === "discovered")) out.push(`forbidden key "${k}" at ${p}`);
    if (k === "day_number" && opts.endDay !== undefined && x === opts.endDay) out.push(`the end day appears as day_number at ${p}`);
    walkKeys(x, p, out, opts, k);
  }
}

function auditString(text: string, opts: AuditOptions): string[] {
  const out: string[] = [];
  const report = /\breport\.[a-z0-9_]+/.exec(text);
  if (report) out.push(`report id ${report[0]} in the text`);
  const domain = DOMAIN_TOKEN_RE.exec(text);
  if (domain) out.push(`domain id ${domain[1]} in the text`);
  if (!opts.ending) {
    for (const s of opts.spoilerCodex ?? []) {
      if (text.includes(`"${s.id}"`) || new RegExp(`\\b${s.id.replace(/\./g, "\\.")}\\b`).test(text)) out.push(`spoiler codex id ${s.id} before the ending`);
      if (s.body && text.includes(JSON.stringify(s.body).slice(1, -1))) out.push(`spoiler codex body of ${s.id} before the ending`);
    }
  }
  for (const s of opts.sentinels ?? []) if (s && text.includes(s)) out.push(`sentinel "${s}" from hidden state in the text`);
  return out;
}

/** Audit a value (view, events, bundle): keys by structure, everything else by its JSON text. */
export function auditValue(value: unknown, opts: AuditOptions = {}): string[] {
  const out: string[] = [];
  walkKeys(value, "$", out, opts, null);
  out.push(...auditString(JSON.stringify(value), opts));
  return out;
}

/** Audit serialized JSON text. */
export function auditText(text: string, opts: AuditOptions = {}): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return auditString(text, opts);
  }
  return auditValue(parsed, opts);
}
