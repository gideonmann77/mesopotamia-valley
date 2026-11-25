// The session trace (docs/client/README.md §11 "Session trace", engine §21.5): what the player saw
// and did, stamped with a monotonic time, the wall clock and the game time, batched and posted to the
// game's own server. Pure apart from the deps it is handed (main.ts wires fetch, timers and the view),
// so vitest runs it directly. It never changes what is sent to the game; a failed post is dropped.

export interface TraceRecord { k: string; t: number; at: number; gt: { day: number; watch: string } | null; [field: string]: unknown }

export interface TracerDeps {
  session: string;
  /** monotonic ms (performance.now) */
  now(): number;
  /** wall-clock ms (Date.now) */
  wall(): number;
  post(batch: { session: string; records: TraceRecord[] }): void;
  schedule(fn: () => void, ms: number): unknown;
  cancel?(handle: unknown): void;
  gameTime(): { day: number; watch: string } | null;
}

export const BATCH_MS = 5000;
export const BATCH_MAX = 200;
export const POS_MS = 500;
export const IDLE_MS = 10000;
export const UNSHOWN_MS = 1000;

/** The fields of an accepted reply: event types and texts only (client §11). */
export function replyRecordFields<E extends { type: string; text: string }>(type: string, seq: number, events: readonly E[]) {
  return { type, ok: true, seq, events: events.map((e) => ({ type: e.type, text: e.text })) };
}

/** A key's function, or null for keys that are not recorded (client §11 `key`). */
export function keyFunction(key: string, panelKeys: Record<string, string>): string | null {
  const k = key.length === 1 ? key.toLowerCase() : key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(k)) return "walk";
  if (k === "e" || k === "Enter" || k === " ") return "interact";
  if (k === "Escape") return "escape";
  if (k === "Tab") return "tab";
  if (/^[1-9]$/.test(k)) return `choice:${k}`;
  if (k === "t") return "toggle";
  if (k === "f") return "flip";
  if (k === "+" || k === "-" || k === "=" || k === "_") return "zoom";
  if (panelKeys[k]) return `panel:${panelKeys[k]}`;
  return null;
}

/** A clicked control's name in a `click` record: its own words, else its accessible name (an icon-only button), 60 characters at most. */
export function clickLabel(el: { own: string; aria: string | null }): string | null {
  return (el.own.replace(/\s+/g, " ").trim() || (el.aria ?? "").replace(/\s+/g, " ").trim()).slice(0, 60) || null;
}

export class Tracer {
  enabled = true;
  /** Every record as it is made (the session film listens, film.ts); never changes the trace. */
  onRecord: ((r: TraceRecord) => void) | null = null;
  private buf: TraceRecord[] = [];
  private timer: unknown = null;
  private lastPos: { district: string; place: string | null; at: number } | null = null;
  private pendingPos: { district: string; place: string | null; x: number; y: number } | null = null;
  private posTimer: unknown = null;
  private lastInput: number | null = null;
  private pendingRefusal: { rec: Record<string, unknown>; at: number; timer: unknown } | null = null;
  private panels = new Map<string, number>();
  private lastPrompt: string | null | undefined = undefined;
  private lastDialogue = "";

  constructor(private deps: TracerDeps) {}

  rec(k: string, fields: Record<string, unknown> = {}): void {
    if (!this.enabled) return;
    let gt: TraceRecord["gt"] = null;
    try { gt = this.deps.gameTime(); } catch { /* no view yet */ }
    const r: TraceRecord = { k, t: Math.round(this.deps.now()), at: Math.round(this.deps.wall()), gt, ...fields };
    this.buf.push(r);
    try { this.onRecord?.(r); } catch { /* the film never breaks the trace */ }
    if (this.buf.length >= BATCH_MAX) this.flush();
    else if (this.timer === null) this.timer = this.deps.schedule(() => { this.timer = null; this.flush(); }, BATCH_MS);
  }

  flush(): void {
    if (this.pendingRefusal) this.emitRefusal("not shown");
    if (this.timer !== null) { this.deps.cancel?.(this.timer); this.timer = null; }
    if (!this.buf.length) return;
    const records = this.buf;
    this.buf = [];
    try { this.deps.post({ session: this.deps.session, records }); } catch { /* dropped */ }
  }

  /** The game time of the current view (as stamped on records), or null. */
  gameTime(): TraceRecord["gt"] {
    try { return this.deps.gameTime(); } catch { return null; }
  }

  /** The player's tile: at most one record per POS_MS, the latest kept; a district or place change at once. */
  pos(district: string, place: string | null, x: number, y: number): void {
    if (!this.enabled) return;
    const now = this.deps.now();
    const changed = !this.lastPos || this.lastPos.district !== district || this.lastPos.place !== place;
    if (changed || now - this.lastPos!.at >= POS_MS) {
      this.pendingPos = null;
      if (this.posTimer !== null) { this.deps.cancel?.(this.posTimer); this.posTimer = null; }
      this.lastPos = { district, place, at: now };
      this.rec("pos", { district, place, x, y });
      return;
    }
    this.pendingPos = { district, place, x, y };
    if (this.posTimer === null) {
      this.posTimer = this.deps.schedule(() => {
        this.posTimer = null;
        const p = this.pendingPos;
        if (!p) return;
        this.pendingPos = null;
        this.lastPos = { district: p.district, place: p.place, at: this.deps.now() };
        this.rec("pos", { ...p });
      }, POS_MS - (now - this.lastPos!.at));
    }
  }

  /** Any input: records an idle gap when it resumes after more than IDLE_MS. */
  activity(): void {
    const now = this.deps.now();
    if (this.lastInput !== null && now - this.lastInput > IDLE_MS) this.rec("idle", { ms: Math.round(now - this.lastInput) });
    this.lastInput = now;
  }

  /** A refusal from the engine; the words shown follow through `shown` (else "not shown"). */
  refused(type: string, code: string, message: string, params?: unknown): void {
    if (!this.enabled) return;
    if (this.pendingRefusal) this.emitRefusal("not shown");
    const rec: Record<string, unknown> = { type, ok: false, code, message };
    if (params !== undefined) rec.params = params;
    this.pendingRefusal = { rec, at: this.deps.now(), timer: this.deps.schedule(() => this.emitRefusal("not shown"), UNSHOWN_MS) };
  }

  private emitRefusal(where: string, shown?: string) {
    const p = this.pendingRefusal;
    if (!p) return;
    this.pendingRefusal = null;
    this.deps.cancel?.(p.timer);
    this.rec("reply", { ...p.rec, ...(shown !== undefined ? { shown } : {}), where });
  }

  /** Words shown to the player for a refusal or as a notice (`where`: inline:<panel>, notice, bubble, door). */
  shown(text: string, where: string): void {
    if (!this.enabled) return;
    if (this.pendingRefusal) this.emitRefusal(where, text);
    else if (where === "notice") this.rec("notice", { text });
  }

  panel(id: string, open: boolean): void {
    if (!this.enabled) return;
    const now = this.deps.now();
    if (open) {
      this.panels.set(id, now);
      this.rec("panel", { id, open: true });
    } else {
      const since = this.panels.get(id);
      this.panels.delete(id);
      this.rec("panel", { id, open: false, dwell_ms: since === undefined ? null : Math.round(now - since) });
    }
  }

  prompt(label: string | null, target?: string, kind?: string): void {
    if (label === this.lastPrompt) return;
    this.lastPrompt = label;
    this.rec("prompt", { label, target: target ?? null, kind: kind ?? null });
  }

  dialogue(person: string, text: string, choices: { id?: string; label: string }[]): void {
    const key = `${person}|${text}|${choices.map((c) => c.id ?? c.label).join(",")}`;
    if (key === this.lastDialogue) return;
    this.lastDialogue = key;
    this.rec("dialogue", { person, text, choices: choices.map((c) => ({ id: c.id ?? null, label: c.label })) });
  }

  private requestsSeen = new Set<string>();

  /**
   * What the player did with a person (§11 `person`): `approached`, `self` ("And you?" asked),
   * `request_seen` (once per request), `request_taken`, `request_refused`, `info_card` (opened).
   */
  person(what: "approached" | "self" | "request_seen" | "request_taken" | "request_refused" | "info_card", person: string, extra: Record<string, unknown> = {}): void {
    if (what === "request_seen") {
      const k = String(extra.hook ?? "");
      if (this.requestsSeen.has(k)) return;
      this.requestsSeen.add(k);
    }
    this.rec("person", { what, person, ...extra });
  }

  /** Text typed into a field: its length only, never the text. */
  input(field: string, text: string): void {
    this.rec("input", { field, length: text.length });
  }
}

/** The page's one tracer (main.ts enables and wires it; disabled until then, so tests and shots record nothing). */
export const tracer = new Tracer({
  session: Math.random().toString(36).slice(2, 10),
  now: () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
  wall: () => Date.now(),
  post: () => undefined,
  schedule: (fn, ms) => setTimeout(fn, ms),
  cancel: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  gameTime: () => null,
});
tracer.enabled = false;

/** main.ts installs the real post and game time. */
export function installTracer(deps: Partial<TracerDeps>): void {
  Object.assign((tracer as unknown as { deps: TracerDeps }).deps, deps);
}
