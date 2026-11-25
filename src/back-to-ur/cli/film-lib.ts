// The session film's pure parts (docs/engine/README.md §21.7 film, §21.8 filmstrip): grouping a
// client trace (§21.5) into moments a replay acts out and photographs, naming and captioning the
// frames, comparing a replayed reply with the recorded one, and the filmstrip page (index.html).
// Nothing here touches the disk, the network or a browser: film-reconstruct.ts and film.ts do.

export interface TraceRec { k: string; t: number; at: number; gt: { day: number; watch: string } | null; [f: string]: unknown }

export interface Pos { district: string; place: string | null; x: number; y: number }

/** One thing that happened in a session: an input and what it brought, a step walked, or something shown unasked. */
export interface Moment {
  i: number;
  kind: "start" | "input" | "walk" | "show";
  /** ms since the first record */
  t_ms: number;
  /** the trace records of the moment, in order (the first is the one the moment follows) */
  records: TraceRec[];
  /** the input that starts it (a key by function, or a click) */
  input?: TraceRec;
  /** a walk moment: the tile the player walked to */
  walkTo?: Pos;
  /** the last recorded position in the moment (where the player stood afterwards) */
  pos?: Pos;
  /** the actions the moment sent, in order */
  actions: { type: string; params: unknown }[];
  /** whether the screen changed, so a frame is taken after it */
  shoot: boolean;
  /** a short name of what happened (for the frame's file name) */
  what: string;
}

/** Records later than this after the last one of a moment start a moment of their own. */
export const ATTACH_MS = 400;
/** While walking, one frame every this many steps (and at the first, the last and at a district or place change). */
export const WALK_EVERY = 3;

const SCREEN_KINDS = new Set(["prompt", "notice", "card", "lesson", "panel", "dialogue", "reply", "door", "resize", "settings", "tablet", "codex", "start", "error"]);

const isInput = (r: TraceRec) => (r.k === "key" && r.fn !== "walk") || r.k === "click";
const posOf = (r: TraceRec): Pos => ({ district: String(r.district), place: (r.place as string | null) ?? null, x: Number(r.x), y: Number(r.y) });

/** Lower-case words joined by hyphens, without diacritics, at most `words` words. */
export function slug(text: string, words = 5): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean).slice(0, words).join("-");
}

/** `NNNN-mmss-what.png`: the frame's number, the real time since the session began, what happened. */
export function frameName(n: number, tMs: number, what: string): string {
  const s = Math.max(0, Math.floor(tMs / 1000));
  const mm = String(Math.floor(s / 60)).padStart(2, "0"), ss = String(s % 60).padStart(2, "0");
  return `${String(n).padStart(4, "0")}-${mm}${ss}-${slug(what, 8) || "frame"}.png`;
}

function whatOf(m: Moment): string {
  const recs = m.records;
  if (m.kind === "start") return "start";
  if (m.kind === "walk") return `walk-${m.walkTo!.x}-${m.walkTo!.y}`;
  const choice = recs.find((r) => r.k === "choice");
  if (m.kind === "input") {
    const r = m.input!;
    if (choice) return `choose-${slug(String(choice.label))}`;
    if (r.k === "key") {
      const fn = String(r.fn);
      if (fn === "interact") return "press-e";
      if (fn.startsWith("panel:")) return `key-${fn.slice(6)}`;
      if (fn.startsWith("choice:")) return `key-${fn.slice(7)}`;
      return fn;
    }
    if (r.label === "×") return "dismiss";
    if (r.label == null && r.id == null && r.act == null) {
      if (Array.isArray(r.tile)) return `click-ground-${(r.tile as number[]).join("-")}`;
      const closed = recs.find((x) => x.k === "panel" && x.open === false);
      return closed ? `close-${slug(String(closed.id))}` : "click";
    }
    return `click-${slug(String(r.label ?? r.id ?? r.act))}`;
  }
  const first = recs.find((r) => SCREEN_KINDS.has(r.k)) ?? recs[0];
  switch (first.k) {
    case "notice": return `notice-${slug(String(first.text))}`;
    case "lesson": return `lesson-${slug(String(first.id).replace(/^lesson\./, ""))}`;
    case "card": return `card-${slug(String(first.id))}`;
    case "panel": return `${first.open ? "panel" : "close"}-${slug(String(first.id))}`;
    case "dialogue": return `dialogue-${slug(String(first.person).replace(/^person\./, ""))}`;
    case "prompt": return first.label ? `prompt-${slug(String(first.label))}` : "prompt-gone";
    default: return first.k;
  }
}

/** The trace as moments: each input with what it brought, each step walked, and whatever was shown unasked. */
export function momentsOf(trace: readonly TraceRec[]): Moment[] {
  const recs = [...trace].sort((a, b) => a.t - b.t);
  const t0 = recs.length ? recs[0].t : 0;
  const out: Moment[] = [];
  let cur: Moment | null = null;
  let last = -Infinity;
  const open = (kind: Moment["kind"], r: TraceRec): Moment => {
    const m: Moment = { i: out.length, kind, t_ms: r.t - t0, records: [], actions: [], shoot: false, what: "" };
    out.push(m);
    return m;
  };
  for (const r of recs) {
    if (r.k === "start") cur = open("start", r);
    else if (isInput(r)) cur = open("input", r), cur.input = r;
    else if (r.k === "pos") {
      // a position close after an input or a start is where that input put him (a door, a held key);
      // any other is a step he walked
      const caused = cur && (cur.kind === "input" || cur.kind === "start") && r.t - last <= ATTACH_MS;
      if (!caused) {
        cur = open("walk", r);
        cur.walkTo = posOf(r);
      }
    } else if (r.k === "key" && r.fn === "walk") {
      // a held run begins: the steps that follow are their own moments
      continue;
    } else if (!cur || r.t - last > ATTACH_MS) cur = open("show", r);
    cur!.records.push(r);
    if (r.k === "pos") cur!.pos = posOf(r);
    if (r.k === "action") cur!.actions.push({ type: String(r.type), params: r.params ?? {} });
    last = r.t;
  }
  // which moments change the screen
  let run = 0;
  for (const [k, m] of out.entries()) {
    m.what = whatOf(m);
    const screen = m.records.some((r) => SCREEN_KINDS.has(r.k));
    if (m.kind === "walk") {
      const prev = out[k - 1], next = out[k + 1];
      run = prev?.kind === "walk" ? run + 1 : 0;
      const moved = prev?.kind === "walk" && prev.walkTo && (prev.walkTo.district !== m.walkTo!.district || prev.walkTo.place !== m.walkTo!.place);
      m.shoot = run % WALK_EVERY === 0 || next?.kind !== "walk" || !!moved || m.records.some((r) => r.k !== "pos" && SCREEN_KINDS.has(r.k));
    } else m.shoot = m.kind !== "show" || screen;
  }
  return out;
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** One line: what the player did in a moment and what the screen answered (ids named by `name`). */
export function captionOf(m: Moment, name: (id: string) => string = (x) => x): string {
  const parts: string[] = [];
  const nm = (v: unknown) => (typeof v === "string" && /^[a-z]+\.[a-z0-9_]+$/.test(v) ? name(v) : typeof v === "string" ? v : JSON.stringify(v));
  let lead = "";
  if (m.kind === "start") lead = `the game starts (window ${m.records[0].w}×${m.records[0].h})`;
  else if (m.kind === "walk") lead = `walked to (${m.walkTo!.x},${m.walkTo!.y})${m.walkTo!.place ? ` in ${name(m.walkTo!.place)}` : ""}`;
  else if (m.input) {
    const r = m.input;
    if (r.k === "key") lead = `pressed ${({ interact: "E", escape: "Esc", tab: "Tab" } as Record<string, string>)[String(r.fn)] ?? String(r.fn).replace(/^choice:/, "key ").replace(/^panel:/, "the key for ")}`;
    else if (r.label === "×") lead = "clicked × (dismiss)";
    else if (r.label == null && r.id == null && r.act == null) lead = Array.isArray(r.tile) ? `clicked the ground at (${(r.tile as number[]).join(",")})` : "clicked a panel's close button";
    else lead = `clicked "${r.label ?? r.id ?? r.act}"`;
  }
  const tail: string[] = [];
  for (const r of m.records) {
    switch (r.k) {
      case "action": {
        const p = (r.params ?? {}) as Record<string, unknown>;
        lead += ` → ${r.type}${Object.keys(p).length ? ` ${Object.values(p).map(nm).join(" ")}` : ""}`;
        break;
      }
      case "reply":
        if (r.ok === false) lead += ` → refused: "${r.shown ?? r.message ?? r.code}"`;
        else if (((r.events as unknown[]) ?? []).length) lead += ` → ${((r.events as { type: string; text: string }[]) ?? []).map((e) => `${e.type}: ${cut(e.text, 140)}`).join(" | ")}`;
        break;
      case "notice": tail.push(`notice "${cut(String(r.text), 120)}"`); break;
      case "lesson": tail.push(r.shown ? `lesson bubble "${cut(String(r.text ?? r.id), 120)}"` : `lesson ${r.id} dismissed`); break;
      case "card": tail.push(`card ${r.id} ${r.shown ? "shown" : "dismissed"}`); break;
      case "panel": tail.push(r.open ? `opened ${r.id}` : `closed ${r.id}`); break;
      case "dialogue": tail.push(`${name(String(r.person))}: "${cut(String(r.text), 120)}"`); break;
      case "prompt": if (r.label) tail.push(`prompt "${r.label}"`); break;
      case "door": tail.push(`door: "${cut(String(r.text), 120)}"`); break;
      case "resize": tail.push(`window ${r.w}×${r.h}`); break;
      case "blocked": tail.push("bumped into something"); break;
      default: break;
    }
  }
  if (lead) parts.push(lead);
  // a dialogue shown several times in one moment (it is rebuilt as the events arrive): the last one
  const seen = new Set<string>();
  const dedup = tail.filter((x) => (seen.has(x) ? false : (seen.add(x), true)));
  return cut([...parts, ...dedup].join(" · "), 900);
}

/** What differs between a recorded reply (trace `reply`) and the replayed one: empty when they agree. */
export function compareReply(recorded: { ok?: unknown; code?: unknown; events?: unknown; [f: string]: unknown }, got: { ok: boolean; code?: string; events: { type: string; text: string }[] }): string[] {
  const out: string[] = [];
  if (recorded.ok !== got.ok) {
    out.push(recorded.ok ? `accepted recorded, refused (${got.code}) replayed` : `refused (${String(recorded.code)}) recorded, accepted replayed`);
    return out;
  }
  if (!got.ok) {
    if (String(recorded.code) !== String(got.code)) out.push(`refused (${String(recorded.code)}) recorded, refused (${got.code}) replayed`);
    return out;
  }
  const a = (recorded.events as { type: string; text: string }[] | undefined) ?? [];
  const b = got.events;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i], y = b[i];
    if (x && y && x.type === y.type && x.text === y.text) continue;
    out.push(`event ${i + 1}: ${x ? `${x.type} "${x.text}"` : "nothing"} recorded, ${y ? `${y.type} "${y.text}"` : "nothing"} replayed`);
  }
  return out;
}

export interface ScreenTexts {
  prompt: string | null;
  notices: string[];
  panels: { id: string; text: string }[];
  dialogue: string | null;
  choices: string[];
  bubbles: string[];
  lessons: string[];
  strip: string;
  guide: string | null;
}

export interface FrameMeta {
  index: number;
  file: string;
  /** real time since the session began */
  t_ms: number;
  clock: string;
  at: string;
  game_time: string;
  district: string;
  place: string | null;
  tile: [number, number] | null;
  /** the trace record (or, in a recorded film, the event) the frame follows */
  follows: { k: string; t_ms: number; [f: string]: unknown };
  caption: string;
  texts: ScreenTexts;
  /** true when the frame was made by replaying the session, not captured while it was played */
  reconstructed: boolean;
  window: { w: number; h: number };
  scroll: { x: number; y: number };
  focus: string;
  player_screen: { x: number; y: number } | null;
  divergences: string[];
  [f: string]: unknown;
}

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** The filmstrip: thumbnails in order with time, game time, place and caption; click for full size; left/right to step. */
export function filmstripHtml(opts: { title: string; subtitle: string; frames: readonly FrameMeta[] }): string {
  const cards = opts.frames.map((f, k) => `<figure class="f${f.divergences.length ? " div" : ""}" data-k="${k}" tabindex="0">
<img loading="lazy" src="${esc(f.file)}" alt="frame ${f.index}">
<figcaption><b>#${f.index}</b> <span class="t">${esc(f.clock)}</span> <span class="g">${esc(f.game_time)}</span><br><span class="p">${esc(f.place ?? f.district)}${f.tile ? ` (${f.tile.join(",")})` : ""}</span><br>${esc(f.caption)}</figcaption></figure>`).join("\n");
  // the details shown under the full-size frame, escaped here so the page script only inserts text
  const detail = opts.frames.map((f) => ({
    file: f.file, head: `#${f.index} · ${f.clock} · ${f.game_time} · ${f.place ?? f.district}${f.tile ? ` (${f.tile.join(",")})` : ""}`, caption: f.caption,
    lines: [
      f.texts.prompt ? `prompt: ${f.texts.prompt}` : "",
      ...f.texts.panels.map((p) => `panel ${p.id}: ${p.text.slice(0, 400)}`),
      ...f.texts.notices.map((n) => `notice: ${n}`),
      ...f.texts.lessons.map((n) => `lesson: ${n}`),
      ...f.texts.bubbles.map((n) => `bubble: ${n}`),
      f.texts.guide ? `guide: ${f.texts.guide}` : "",
      `window ${f.window.w}×${f.window.h}, page scroll ${f.scroll.x},${f.scroll.y}, focus ${f.focus}${f.player_screen ? `, player on screen at ${Math.round(f.player_screen.x)},${Math.round(f.player_screen.y)}` : ""}`,
      ...f.divergences.map((d) => `DIVERGENCE: ${d}`),
    ].filter(Boolean),
  }));
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(opts.title)}</title>
<style>
:root { --bg: #f4efe4; --ink: #2b2118; --muted: #6d5d4b; --card: #fffaf0; --line: #d8cbb4; --warn: #a33b20; }
@media (prefers-color-scheme: dark) { :root { --bg: #1d1915; --ink: #eee4d3; --muted: #b3a48e; --card: #29231d; --line: #4a3f33; --warn: #f08a6a; } }
body { margin: 0; background: var(--bg); color: var(--ink); font: 14px/1.4 Georgia, serif; }
header { padding: 16px; border-bottom: 1px solid var(--line); }
h1 { margin: 0 0 4px; font-size: 20px; } header p { margin: 0; color: var(--muted); }
main { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; padding: 16px; }
figure { margin: 0; background: var(--card); border: 1px solid var(--line); border-radius: 6px; overflow: hidden; cursor: pointer; }
figure.div { border-color: var(--warn); border-width: 2px; }
figure img { width: 100%; display: block; aspect-ratio: 16 / 8; object-fit: cover; background: #000; }
figcaption { padding: 6px 8px; font-size: 12px; } .t, .g, .p { color: var(--muted); }
#lb { position: fixed; inset: 0; background: rgba(0,0,0,.88); color: #eee; display: none; flex-direction: column; align-items: center; overflow: auto; z-index: 9; }
#lb.on { display: flex; } #lb img { max-width: 100vw; max-height: 78vh; margin-top: 8px; }
#lb .bar { padding: 8px 16px; max-width: 1200px; width: 100%; box-sizing: border-box; }
#lb pre { white-space: pre-wrap; font: 12px/1.45 ui-monospace, Menlo, monospace; margin: 4px 0 16px; }
#lb button { font: inherit; margin-right: 8px; }
</style></head><body>
<header><h1>${esc(opts.title)}</h1><p>${esc(opts.subtitle)} · ${opts.frames.length} frames · click a frame for full size; ← and → step, Esc closes</p></header>
<main>
${cards}
</main>
<div id="lb" role="dialog" aria-label="Frame"><div class="bar"><button id="prev">← prev</button><button id="next">next →</button><button id="close">close (Esc)</button> <span id="head"></span><div id="cap"></div></div><img id="big" alt=""><div class="bar"><pre id="lines"></pre></div></div>
<script>
const D = ${JSON.stringify(detail).replace(/</g, "\\u003c")};
let cur = -1;
const lb = document.getElementById("lb");
function show(k) {
  if (k < 0 || k >= D.length) return;
  cur = k; const d = D[k];
  document.getElementById("big").src = d.file;
  document.getElementById("head").textContent = d.head;
  document.getElementById("cap").textContent = d.caption;
  document.getElementById("lines").textContent = d.lines.join("\\n");
  lb.classList.add("on");
  history.replaceState(null, "", "#" + k);
}
function hide() { lb.classList.remove("on"); cur = -1; }
document.querySelectorAll("figure").forEach((f) => { f.onclick = () => show(Number(f.dataset.k)); f.onkeydown = (e) => { if (e.key === "Enter") show(Number(f.dataset.k)); }; });
document.getElementById("prev").onclick = () => show(cur - 1);
document.getElementById("next").onclick = () => show(cur + 1);
document.getElementById("close").onclick = hide;
document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") { show(cur < 0 ? 0 : cur + 1); e.preventDefault(); }
  else if (e.key === "ArrowLeft") { show(cur < 0 ? 0 : cur - 1); e.preventDefault(); }
  else if (e.key === "Escape") hide();
});
if (/^#\\d+$/.test(location.hash)) show(Number(location.hash.slice(1)));
</script></body></html>
`;
}
