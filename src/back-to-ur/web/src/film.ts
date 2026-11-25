// The session film (docs/client/README.md §11 "Session film", engine §21.7): what was on the screen,
// frame by frame, so a played session can be seen again exactly. A frame is the canvas as a JPEG at
// the window's CSS size plus the page's overlay as HTML (the panels, prompt, notices and labels, which
// re-render exactly over the picture with the game's own stylesheets at the recorded window size),
// taken after every screen-changing trace record and about once a second while anything moves; the
// raw input (keys by code, pointer, wheel, scroll, focus) is timestamped beside it. Captures run in
// idle time, one at a time, and back off when one costs more than its budget: frames are dropped
// rather than play stuttering. Local only (the game's own server), on unless the server says
// `film: false`, never in shot mode; it never sends an action or touches a view or a save.
// The class is pure apart from the deps it is handed, so vitest runs it; startFilm wires the page.

import { tracer, type TraceRecord } from "./trace.ts";

export interface FilmTexts {
  prompt: string | null; notices: string[]; panels: { id: string; text: string }[]; dialogue: string | null;
  choices: string[]; bubbles: string[]; lessons: string[]; strip: string; guide: string | null;
}

/** What one capture read from the page. `ms` is its main-thread cost (the encoding runs off it). */
export interface Captured {
  image: string | null;
  dom: string;
  texts: FilmTexts;
  w: number; h: number; dpr: number;
  scroll: { x: number; y: number };
  /** scrolled boxes inside the overlay: a path of child indexes from <body>, and the offsets */
  scrolls: { path: number[]; top: number; left: number }[];
  focus: string;
  ms: number;
  /** what the capture's time went on: drawing the picture small, reading the overlay, encoding the JPEG */
  parts?: { draw: number; dom: number; encode: number };
}

export interface FilmFrame {
  n: number; t: number; at: number; gt: { day: number; watch: string } | null; reason: string;
  /** every reason the frame was taken for (records that came together) */
  reasons: string[];
  w: number; h: number; dpr: number; scroll: { x: number; y: number }; scrolls: Captured["scrolls"]; focus: string;
  pointer: { x: number; y: number } | null;
  image: string | null;
  /** the overlay's HTML, or null when it is the same as the last frame's (dom_same) */
  dom: string | null; dom_same?: boolean;
  texts: FilmTexts | null;
  ms: number;
}
export interface FilmInput { k: string; t: number; at: number; [f: string]: unknown }
export interface FilmBatch { session: string; frames: FilmFrame[]; inputs: FilmInput[] }

export interface FilmDeps {
  session: string;
  now(): number;
  wall(): number;
  gameTime(): { day: number; watch: string } | null;
  moving(): boolean;
  schedule(fn: () => void, ms: number): unknown;
  cancel(h: unknown): void;
  post(b: FilmBatch): void;
  capture(): Promise<Captured | null>;
}

/** The least time between two frames taken for screen changes (records that come together make one). */
export const EVENT_GAP_MS = 250;
/** One frame this often while anything moves. */
export const TICK_MS = 1000;
/** How often the film looks whether anything moves. */
export const TICK_POLL_MS = 250;
/** A capture may cost the main thread this much; more, and the intervals double (up to 8×). */
export const BUDGET_MS = 12;
/** A step walked counts as moving for this long. */
export const MOVE_MS = 1500;
/** Pointer moves and wheel turns: at most one record this often (the latest kept). */
export const POINTER_MS = 100;
/** A capture that has not answered in this long is given up. */
export const STALL_MS = 3000;
/** Inputs with no frame to ride on are posted this often. */
export const INPUT_FLUSH_MS = 5000;

/** Trace kinds that change what is on the screen (client §11). */
const SCREEN = new Set(["prompt", "notice", "card", "lesson", "panel", "dialogue", "choice", "reply", "door", "resize", "settings", "tablet", "codex", "start", "error", "click", "key", "blocked"]);

export class Film {
  enabled = true;
  private n = 0;
  private pending = new Set<string>();
  private timer: unknown = null;
  private tickTimer: unknown = null;
  private flushTimer: unknown = null;
  private inFlight = false;
  private lastCapture = -Infinity;
  private lastDom: string | null = null;
  private backoff = 1;
  private cost: number | null = null;
  private movedAt = -Infinity;
  private inputs: FilmInput[] = [];
  private throttled = new Map<string, { at: number; rec: FilmInput | null; timer: unknown }>();
  private pointer: { x: number; y: number } | null = null;
  private st = { frames: 0, dropped: 0, stalled: 0, total_ms: 0, max_ms: 0, bytes: 0 };

  constructor(private deps: FilmDeps) {}

  start(): void {
    if (!this.enabled || this.tickTimer !== null) return;
    let lastTick = -Infinity;
    const tick = () => {
      this.tickTimer = this.deps.schedule(tick, TICK_POLL_MS);
      if (!this.enabled) return;
      const now = this.deps.now();
      if (now - lastTick < TICK_MS * this.backoff - TICK_POLL_MS / 2) return;
      if (this.deps.moving() || now - this.movedAt < MOVE_MS) {
        lastTick = now;
        if (this.inFlight) this.st.dropped++;
        else this.request("tick");
      }
    };
    this.tickTimer = this.deps.schedule(tick, TICK_POLL_MS);
  }

  stats() {
    return { frames: this.st.frames, dropped: this.st.dropped, stalled: this.st.stalled, mean_ms: this.st.frames ? this.st.total_ms / this.st.frames : 0, max_ms: this.st.max_ms, bytes: this.st.bytes, backoff: this.backoff };
  }

  /** A trace record (trace.ts calls this for every record): screen changes ask for a frame, steps mark movement. */
  onRecord(r: TraceRecord | { k: string; [f: string]: unknown }): void {
    if (!this.enabled) return;
    if (r.k === "pos") { this.movedAt = this.deps.now(); return; }
    if (SCREEN.has(r.k)) this.request(r.k);
  }

  /** Ask for a frame for `reason`; requests that come together are one frame. */
  request(reason: string): void {
    if (!this.enabled) return;
    this.pending.add(reason);
    if (this.timer !== null) return;
    const wait = Math.max(reason === "tick" ? 0 : 30, this.lastCapture + EVENT_GAP_MS * this.backoff - this.deps.now());
    this.timer = this.deps.schedule(() => { this.timer = null; void this.take(); }, wait);
  }

  private async take(): Promise<void> {
    if (!this.pending.size || !this.enabled) return;
    if (this.inFlight) {
      // one at a time: this request waits for the capture under way
      this.st.dropped++;
      return;
    }
    const reasons = [...this.pending];
    this.pending.clear();
    this.inFlight = true;
    const t = this.deps.now();
    this.lastCapture = t;
    let c: Captured | null = null;
    // a capture that never answers (a stalled encoder) is given up, so the film goes on
    try { c = await Promise.race([this.deps.capture(), new Promise<null>((r) => this.deps.schedule(() => r(null), STALL_MS))]); } catch { c = null; }
    if (!c) this.st.stalled++;
    this.inFlight = false;
    if (!c || !c.w) { if (this.pending.size) this.request([...this.pending][0]); return; }
    this.st.frames++;
    this.st.total_ms += c.ms;
    this.st.max_ms = Math.max(this.st.max_ms, c.ms);
    // the running cost (not one dear frame, such as the first of a big panel) sets the pace
    this.cost = this.cost === null ? c.ms : this.cost * 0.6 + c.ms * 0.4;
    this.backoff = this.cost > BUDGET_MS ? Math.min(8, this.backoff * 2) : this.cost < BUDGET_MS / 2 ? Math.max(1, this.backoff / 2) : this.backoff;
    const same = c.dom === this.lastDom;
    this.lastDom = c.dom;
    let gt: FilmFrame["gt"] = null;
    try { gt = this.deps.gameTime(); } catch { /* no view */ }
    const reason = reasons.find((x) => x !== "tick") ?? "tick";
    const frame: FilmFrame = {
      n: this.n++, t: Math.round(t), at: Math.round(this.deps.wall()), gt, reason, reasons,
      w: c.w, h: c.h, dpr: c.dpr, scroll: c.scroll, scrolls: c.scrolls, focus: c.focus, pointer: this.pointer,
      image: c.image, dom: same ? null : c.dom, ...(same ? { dom_same: true } : {}), texts: same ? null : c.texts, ms: Math.round(c.ms * 10) / 10,
      ...(c.parts ? { parts: { draw: Math.round(c.parts.draw * 10) / 10, dom: Math.round(c.parts.dom * 10) / 10, encode: Math.round(c.parts.encode * 10) / 10 } } : {}),
    };
    this.st.bytes += (c.image?.length ?? 0) + (same ? 0 : c.dom.length);
    this.send([frame]);
    if (this.pending.size) this.request([...this.pending][0]);
  }

  /** A raw input: key down/up (by code; inside a text field neither code nor key), pointer, wheel, scroll, focus. */
  input(k: string, fields: Record<string, unknown> = {}): void {
    if (!this.enabled) return;
    const now = this.deps.now();
    const rec: FilmInput = { k, t: Math.round(now), at: Math.round(this.deps.wall()), ...fields };
    if (fields.field === true) { rec.code = null; rec.key = null; }
    if (typeof fields.x === "number" && typeof fields.y === "number" && k.startsWith("pointer")) this.pointer = { x: fields.x, y: fields.y };
    if (k === "pointermove" || k === "wheel" || k === "scroll") {
      const th = this.throttled.get(k) ?? { at: -Infinity, rec: null, timer: null };
      this.throttled.set(k, th);
      if (now - th.at >= POINTER_MS) { th.at = now; this.push(rec); return; }
      th.rec = rec;
      if (th.timer === null) th.timer = this.deps.schedule(() => { th.timer = null; if (th.rec) { th.at = this.deps.now(); this.push(th.rec); th.rec = null; } }, POINTER_MS - (now - th.at));
      return;
    }
    this.push(rec);
  }

  private push(rec: FilmInput) {
    this.inputs.push(rec);
    if (this.flushTimer === null) this.flushTimer = this.deps.schedule(() => { this.flushTimer = null; this.flush(); }, INPUT_FLUSH_MS);
  }

  private send(frames: FilmFrame[]) {
    const inputs = this.inputs;
    this.inputs = [];
    if (!frames.length && !inputs.length) return;
    try { this.deps.post({ session: this.deps.session, frames, inputs }); } catch { /* dropped */ }
  }

  /** Post what is waiting (the page is going away). */
  flush(): void {
    if (!this.enabled) return;
    for (const th of this.throttled.values()) if (th.rec) { this.inputs.push(th.rec); th.rec = null; }
    if (this.flushTimer !== null) { this.deps.cancel(this.flushTimer); this.flushTimer = null; }
    this.send([]);
  }
}

// ------------------------------------------------------------------ the page

const OVERLAY_SKIP = new Set(["SCRIPT", "CANVAS"]);

/** The page's overlay as HTML: <body>'s children but the canvas's pixels and the scripts, with the attributes of <html> and <body>. */
function overlayHtml(): string {
  const b = document.body;
  const attrs = (el: Element) => [...el.attributes].map((a) => `${a.name}="${a.value.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`).join(" ");
  const parts: string[] = [];
  for (const c of [...b.children]) {
    if (OVERLAY_SKIP.has(c.tagName)) continue;
    if (c.id === "live") continue;
    parts.push(c.outerHTML);
  }
  return `<!--html ${attrs(document.documentElement)}--><!--body ${attrs(b)}-->${parts.join("")}`;
}

function textsOf(): FilmTexts {
  // textContent, not innerText: reading the words never forces a layout
  const txt = (el: Element | null) => (el ? (el.textContent ?? "").replace(/\s+/g, " ").trim() : "");
  const shown = (el: Element) => !(el as HTMLElement).closest("[hidden]");
  const dlg = document.querySelector('#panels [data-panel="dialogue"]');
  return {
    prompt: (() => { const p = document.querySelector<HTMLElement>("#overlay .prompt"); return p && !p.hidden ? txt(p) : null; })(),
    notices: [...document.querySelectorAll("#notices .notice")].map((n) => `${n.classList.contains("first-contact") ? "[card] " : ""}${txt(n.querySelector("p"))}`),
    panels: [...document.querySelectorAll<HTMLElement>("#panels [data-panel]")].filter(shown).map((p) => ({ id: p.dataset.panel ?? "?", text: txt(p).slice(0, 2000) })),
    dialogue: dlg ? txt(dlg.querySelector(".says, .dialogue-text, p")) || null : null,
    choices: dlg ? [...dlg.querySelectorAll(".choice")].map((c) => txt(c)) : [],
    bubbles: [...document.querySelectorAll("#overlay .bubble")].filter(shown).map((b) => txt(b)),
    lessons: [...document.querySelectorAll("[data-lesson]")].filter(shown).map((l) => txt(l)),
    strip: txt(document.getElementById("strip")),
    guide: (() => { const g = document.querySelector<HTMLElement>('[data-id="guide"]'); return g && !g.hidden ? txt(g) : null; })(),
  };
}

function pathOf(el: Element): number[] {
  const p: number[] = [];
  for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) p.unshift([...(e.parentElement?.children ?? [])].indexOf(e));
  return p;
}

function focusOf(): string {
  const a = document.activeElement as HTMLElement | null;
  if (!a || a === document.body) return "body";
  return `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ""}${a.dataset?.id ? `[data-id=${a.dataset.id}]` : ""}${a.getAttribute("aria-label") ? `[${a.getAttribute("aria-label")}]` : ""}`;
}

function blobToBase64(b: Blob): Promise<string> {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(b);
  });
}

export interface StartFilmOptions {
  canvas: HTMLCanvasElement;
  gameId: () => string | null;
  moving: () => boolean;
  shot: boolean;
  /** the canvas picture's scale against the window's CSS size, and its JPEG quality */
  scale?: number;
  quality?: number;
}

/** The page's one film (main.ts starts it). */
export let film: Film | null = null;

/** Start filming unless the server says `film: false` or the page is in shot mode (engine §21.7). */
export async function startFilm(o: StartFilmOptions): Promise<void> {
  if (o.shot || typeof window === "undefined") return;
  let on = false;
  try { on = ((await (await fetch("/api/health")).json()) as { film?: boolean }).film === true; } catch { on = false; }
  if (!on) return;
  const scale = o.scale ?? 0.5, quality = o.quality ?? 0.65;
  const scratch = document.createElement("canvas");
  let lastError: string | null = null;
  let stage = "";
  let beacon = false;
  const f = new Film({
    session: Math.random().toString(36).slice(2, 10),
    now: () => performance.now(),
    wall: () => Date.now(),
    gameTime: () => tracer.gameTime(),
    moving: o.moving,
    schedule: (fn, ms) => setTimeout(fn, ms),
    cancel: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
    post: (b) => {
      const id = o.gameId();
      if (!id) return;
      const body = JSON.stringify(b);
      if (beacon && navigator.sendBeacon) { navigator.sendBeacon(`/api/games/${id}/film`, new Blob([body], { type: "application/json" })); return; }
      void fetch(`/api/games/${id}/film`, { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: body.length < 60_000 }).catch(() => undefined);
    },
    capture: () => new Promise<Captured | null>((done) => {
      // in idle time after a frame is drawn, so a capture never lands in the middle of one
      const run = () => { try { runCapture(); } catch (e) { lastError = String((e as Error)?.message ?? e); done(null); } };
      const runCapture = () => {
        stage = "draw";
        const t0 = performance.now();
        const w = window.innerWidth, h = window.innerHeight;
        const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
        if (scratch.width !== cw || scratch.height !== ch) { scratch.width = cw; scratch.height = ch; }
        const g = scratch.getContext("2d");
        if (!g || !o.canvas.width) return done(null);
        g.drawImage(o.canvas, 0, 0, cw, ch);
        const t1 = performance.now();
        const dom = overlayHtml();
        const texts = textsOf();
        const scrolls = [...document.querySelectorAll("#panels *, #notices *")].filter((e) => e.scrollTop > 0 || e.scrollLeft > 0).map((e) => ({ path: pathOf(e), top: e.scrollTop, left: e.scrollLeft }));
        const scroll = { x: Math.round(window.scrollX || document.scrollingElement?.scrollLeft || 0), y: Math.round(window.scrollY || document.scrollingElement?.scrollTop || 0) };
        const focus = focusOf();
        const t2 = performance.now();
        // encoded here, small: the asynchronous encoders stall in some browsers (headless Chromium)
        stage = "encode";
        const image = scratch.toDataURL("image/jpeg", quality).replace(/^data:[^,]*,/, "");
        stage = "done";
        const t3 = performance.now();
        done({ image, dom, texts, w, h, dpr: window.devicePixelRatio || 1, scroll, scrolls, focus, ms: t3 - t0, parts: { draw: t1 - t0, dom: t2 - t1, encode: t3 - t2 } });
      };
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
      stage = "wait";
      requestAnimationFrame(() => (ric ? ric(run, { timeout: 300 }) : setTimeout(run, 0)));
    }),
  });
  film = f;
  tracer.onRecord = (r) => f.onRecord(r);
  const field = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || (t instanceof HTMLElement && t.isContentEditable);
  const opt = { capture: true, passive: true } as const;
  window.addEventListener("keydown", (e) => f.input("keydown", { code: e.code, key: e.key.length === 1 || /^[A-Z][a-zA-Z]+$/.test(e.key) ? e.key : null, repeat: e.repeat, field: field(e.target) || undefined }), opt);
  window.addEventListener("keyup", (e) => f.input("keyup", { code: e.code, key: e.key.length === 1 || /^[A-Z][a-zA-Z]+$/.test(e.key) ? e.key : null, field: field(e.target) || undefined }), opt);
  const tgt = (e: Event) => { const el = e.target as HTMLElement | null; return el?.closest?.("[data-id]")?.getAttribute("data-id") ?? el?.id ?? el?.tagName?.toLowerCase() ?? null; };
  window.addEventListener("pointerdown", (e) => { f.input("pointerdown", { x: Math.round(e.clientX), y: Math.round(e.clientY), button: e.button, pointer: e.pointerType, target: tgt(e) }); f.request("pointer"); }, opt);
  window.addEventListener("pointerup", (e) => f.input("pointerup", { x: Math.round(e.clientX), y: Math.round(e.clientY), button: e.button, target: tgt(e) }), opt);
  window.addEventListener("pointermove", (e) => f.input("pointermove", { x: Math.round(e.clientX), y: Math.round(e.clientY) }), opt);
  window.addEventListener("wheel", (e) => f.input("wheel", { dx: Math.round(e.deltaX), dy: Math.round(e.deltaY), x: Math.round(e.clientX), y: Math.round(e.clientY) }), opt);
  window.addEventListener("scroll", (e) => { f.input("scroll", { target: tgt(e), x: Math.round(window.scrollX), y: Math.round(window.scrollY), top: (e.target as HTMLElement)?.scrollTop ?? null }); f.request("scroll"); }, opt);
  window.addEventListener("focusin", (e) => f.input("focus", { target: tgt(e) }), opt);
  window.addEventListener("resize", () => { f.input("resize", { w: window.innerWidth, h: window.innerHeight }); f.request("resize"); }, opt);
  window.addEventListener("pagehide", () => { beacon = true; f.flush(); beacon = false; });
  (window as unknown as { __urFilm?: { stats: () => unknown; flush: () => void; pause: (on: boolean) => void } }).__urFilm = { stats: () => ({ ...f.stats(), error: lastError, stage }), flush: () => f.flush(), pause: (on: boolean) => { f.enabled = !on; } };
  f.start();
  f.request("start");
}
