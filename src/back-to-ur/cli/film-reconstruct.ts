// bin/ur session GAME_ID --reconstruct (docs/engine/README.md §21.7): for a session played before
// filming existed, rebuild what was on the screen by replaying the session's trace (§21.5) in
// headless Chromium against a server of the build the player used: a new game with the same seed and
// name, the same window, then every walk, key and click of the trace in order, photographing the
// window after every moment that changed it. Every action the page sends is checked against the
// recorded one (and, where they differ, the recorded one is sent so the game's state stays exact);
// every reply is compared with the recorded reply; the final state hash with the save's. The frames
// are reconstructed: the game's state is exact when the actions match, the screen's timing is not.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { SaveFile } from "../server/saves.ts";
import { captionOf, compareReply, filmstripHtml, frameName, momentsOf, type FrameMeta, type Moment, type Pos, type ScreenTexts, type TraceRec } from "./film-lib.ts";
import type { Io } from "./main.ts";
import { dur } from "./session-lib.ts";

type Page = import("playwright").Page;
type Hook = { state(): Record<string, any>; view(): Record<string, any> | null; screenOf(x: number, y: number): { x: number; y: number }; route(t: string): { x: number; y: number }[] | null };

export interface ReconOpts {
  id: string;
  dataDir: string;
  server: string;
  out: string;
  /** the source tree of the build the server runs (for the map modules): default this tree */
  build?: string;
  /** the longest real wait between two moments, ms (nothing in the client is timed, §6) */
  maxGapMs?: number;
  /** stop after this many moments (a quick look) */
  limit?: number;
  io: Io;
}

function readJsonl<T>(file: string): T[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l) as T]; } catch { return []; } });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const hookState = (page: Page) => page.evaluate(() => (window as unknown as { __ur: Hook }).__ur.state()) as Promise<Record<string, any>>;

const PANEL_KEYS: Record<string, string> = { controls: "?", nearby: "n", ledger: "l", commissions: "j", map: "m", codex: "c", people: "p" };
const KEYS_FOR: Record<string, string[]> = { "1,0": ["ArrowRight"], "-1,0": ["ArrowLeft"], "0,1": ["ArrowDown"], "0,-1": ["ArrowUp"] };

async function settle(page: Page, timeout = 10_000) {
  await page.waitForFunction(() => {
    const u = (window as unknown as { __ur?: Hook }).__ur;
    if (!u) return false;
    const s = u.state();
    return s.title === true || (s.busy === false && s.opening === false && (s.idle === true || (s.modal === true && s.moving === false)));
  }, undefined, { timeout, polling: 50 }).catch(() => undefined);
  // two frames drawn after the last change
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))).catch(() => undefined);
  await sleep(120);
}

/** One tap of an arrow key, its key-down and key-up dispatched together (as `bin/ur playtest` does). */
async function tap(page: Page, dx: number, dy: number): Promise<void> {
  const keys = KEYS_FOR[`${dx},${dy}`];
  await page.waitForFunction(() => (window as unknown as { __ur: Hook }).__ur.state().busy === false, undefined, { timeout: 20_000, polling: 16 }).catch(() => undefined);
  await page.evaluate((ks) => new Promise<void>((done) => {
    const at = document.activeElement ?? document.body;
    for (const k of ks) at.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    for (const k of [...ks].reverse()) at.dispatchEvent(new KeyboardEvent("keyup", { key: k, bubbles: true, cancelable: true }));
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
  }), keys);
  await page.waitForFunction(() => { const s = (window as unknown as { __ur: Hook }).__ur.state(); return s.moving === false && s.busy === false; }, undefined, { timeout: 10_000, polling: 16 }).catch(() => undefined);
}

/** What is on the screen, read from the page (texts, panels, prompt, scroll, focus). */
async function screenOf(page: Page): Promise<{ texts: ScreenTexts; scroll: { x: number; y: number }; focus: string; player_screen: { x: number; y: number } | null; window: { w: number; h: number }; state: Record<string, any>; offscreen: string[] }> {
  return page.evaluate(() => {
    const u = (window as unknown as { __ur: Hook }).__ur;
    const st = u.state();
    const txt = (el: Element | null) => (el ? ((el as HTMLElement).innerText ?? el.textContent ?? "").replace(/\s+/g, " ").trim() : "");
    const vis = (el: Element) => { const r = (el as HTMLElement).getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
    const panels = [...document.querySelectorAll("#panels [data-panel]")].filter(vis).map((p) => ({ id: (p as HTMLElement).dataset.panel ?? "?", text: txt(p).slice(0, 1500) }));
    const dlg = document.querySelector('#panels [data-panel="dialogue"]');
    const choices = dlg ? [...dlg.querySelectorAll(".choice")].map((c) => txt(c)) : [];
    const a = document.activeElement as HTMLElement | null;
    const focus = a ? `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ""}${a.dataset?.id ? `[data-id=${a.dataset.id}]` : ""}${a.getAttribute("aria-label") ? `[${a.getAttribute("aria-label")}]` : ""}` : "none";
    const W = window.innerWidth, H = window.innerHeight;
    // anything of the interface that is cut off by the window's edge
    const offscreen = [...document.querySelectorAll("#panels [data-panel], #notices .notice, .bubble, [data-lesson], button")].filter(vis).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.bottom > H + 1 || r.right > W + 1 || r.top < -1 || r.left < -1;
    }).map((el) => { const r = el.getBoundingClientRect(); return `${(el as HTMLElement).dataset.panel ? `panel ${(el as HTMLElement).dataset.panel}` : el.tagName.toLowerCase()} "${txt(el).slice(0, 40)}" at ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`; });
    let ps: { x: number; y: number } | null = null;
    try { if (typeof st.x === "number") ps = u.screenOf(st.x, st.y); } catch { /* no grid */ }
    return {
      texts: {
        prompt: st.prompt?.label ?? null,
        notices: [...document.querySelectorAll("#notices .notice")].map((n) => `${n.classList.contains("first-contact") ? "[card] " : ""}${txt(n.querySelector("p"))}`),
        panels,
        dialogue: dlg ? txt(dlg.querySelector(".dialogue-text, .says, p")) || null : null,
        choices,
        bubbles: (st.bubbles as string[]) ?? [],
        lessons: [...document.querySelectorAll("[data-lesson]")].filter(vis).map((l) => txt(l)),
        strip: txt(document.getElementById("strip")),
        guide: txt(document.querySelector('[data-id="guide"]:not([hidden])')) || null,
      },
      scroll: { x: Math.round(window.scrollX + (document.scrollingElement?.scrollLeft ?? 0) * 0), y: Math.round(Math.max(window.scrollY, document.scrollingElement?.scrollTop ?? 0, document.body.scrollTop)) },
      focus, player_screen: ps, window: { w: W, h: H }, state: st, offscreen,
    };
  });
}

/** Pick the control a click record names, as the trace named it (main.ts: the closest data-id/data-act/button/a/summary, its own words). */
async function pickControl(page: Page, r: TraceRec, prefer: "card" | "notice" | "panel-close" | "top"): Promise<{ x: number; y: number; inView: boolean; desc: string } | null> {
  return page.evaluate(([rec, pref]) => {
    const vis = (el: Element) => { const b = (el as HTMLElement).getBoundingClientRect(); const cs = getComputedStyle(el); return b.width > 0 && b.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !(el as HTMLElement).closest("[hidden]"); };
    const labelOf = (el: HTMLElement) => {
      const own = el.matches(".choice") ? el.querySelector(".num + span")?.textContent ?? "" : el.textContent ?? "";
      return own.replace(/\s+/g, " ").trim().slice(0, 60) || null;
    };
    const all = [...document.querySelectorAll<HTMLElement>("[data-id], [data-act], button, a, summary")].filter(vis);
    let hits = all.filter((el) => (el.dataset.id ?? null) === rec.id && (el.dataset.act ?? null) === rec.act && labelOf(el) === rec.label);
    if (!hits.length && rec.label) hits = all.filter((el) => labelOf(el) === rec.label);
    if (!hits.length && rec.id) hits = all.filter((el) => el.dataset.id === rec.id);
    if (!hits.length) return null;
    let el: HTMLElement;
    if (pref === "card") el = hits.find((h) => h.closest(".first-contact")) ?? hits[0];
    else if (pref === "notice") el = [...hits].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).find((h) => !h.closest(".first-contact")) ?? hits[0];
    else if (pref === "panel-close") el = [...hits].reverse().find((h) => h.classList.contains("panel-close")) ?? hits[hits.length - 1];
    else el = hits[hits.length - 1];
    (window as unknown as { __filmPick: HTMLElement }).__filmPick = el;
    const b = el.getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const inView = x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight && (el.contains(document.elementFromPoint(x, y)) || el === document.elementFromPoint(x, y));
    return { x, y, inView, desc: `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(" ")[0]}` : ""}` };
  }, [{ id: r.id ?? null, act: r.act ?? null, label: r.label ?? null }, prefer] as const);
}

export async function reconstructSession(o: ReconOpts): Promise<number> {
  const { io } = o;
  const save = JSON.parse(readFileSync(join(o.dataDir, "saves", `${o.id}.json`), "utf8")) as SaveFile & { name?: string };
  const trace = readJsonl<TraceRec>(join(o.dataDir, "traces", `${o.id}.jsonl`)).sort((a, b) => a.t - b.t);
  if (!trace.length) {
    io.err(`session: no client trace for ${o.id}: nothing to reconstruct (positions, keys and clicks are unknown)`);
    return 1;
  }
  const moments = momentsOf(trace).slice(0, o.limit ?? Infinity);
  const startRec = trace.find((r) => r.k === "start")!;
  const t0 = trace[0].t;
  const server = o.server.replace(/\/$/, "");
  const health = (await (await fetch(`${server}/api/health`)).json()) as { content_digest: string; engine_version: string; data_dir?: string };
  const notes: string[] = [];
  if (health.content_digest !== save.content_digest || health.engine_version !== save.engine_version) notes.push(`the server runs another build (content ${health.content_digest.slice(7, 19)} vs the save's ${save.content_digest.slice(7, 19)}): the replay may diverge`);
  const bundle = (await (await fetch(`${server}/api/content`)).json()) as Record<string, any>;
  const names = new Map<string, string>();
  for (const k of ["districts", "places", "people", "townspeople", "codex", "lessons"]) for (const e of (bundle[k] ?? []) as { id: string; name?: string; title?: string }[]) names.set(e.id, e.name ?? e.title ?? e.id);
  const name = (id: string) => names.get(id) ?? id;
  const build = resolve(o.build ?? join(import.meta.dirname, "..", "..", ".."));
  const gridMod = await import(join(build, "src/back-to-ur/web/src/map/grid.ts")) as typeof import("../web/src/map/grid.ts");
  const grids = new Map<string, ReturnType<typeof gridMod.parseDistrict>>();
  const gridOf = (id: string) => {
    if (!grids.has(id)) grids.set(id, gridMod.parseDistrict((bundle.districts as { id: string }[]).find((d) => d.id === id) as never, bundle.legend));
    return grids.get(id)!;
  };

  mkdirSync(o.out, { recursive: true });
  for (const f of readdirSync(o.out)) if (/^\d{4}-\d{4}-.*\.png$/.test(f)) rmSync(join(o.out, f));

  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: Number(startRec.w), height: Number(startRec.h) }, deviceScaleFactor: 1 });
  // tsx names arrow functions with a helper the page does not have (functions passed to evaluate)
  await ctx.addInitScript("window.__name = (f) => f;");
  const page = await ctx.newPage();
  const consoleErrors: string[] = [];
  page.on("pageerror", (e) => consoleErrors.push(String(e)));

  // the recorded actions in order; each one the page sends is checked against the next
  const recordedActions = trace.filter((r) => r.k === "action");
  const replyAfter = (a: TraceRec) => trace.find((r) => r.k === "reply" && r.t >= a.t && r.type === a.type);
  let ai = 0;
  // the page may send actions up to the end of the current moment's recorded ones; more are not sent,
  // so one missed or extra action never shifts every later one (§21.8 reconstruction)
  let allow = 0;
  const pending: string[] = [];
  const actionLog: { i: number; type: string; params: unknown; sent_by_page: unknown; ok: boolean; diffs: string[] }[] = [];
  let gameId: string | null = null;
  await page.route(/\/api\/games$/, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const body = JSON.parse(route.request().postData() ?? "{}");
    return route.continue({ postData: JSON.stringify({ ...body, seed: save.seed, ...(save.name ? { name: save.name } : {}) }) });
  });
  await page.route(/\/api\/games\/[0-9a-f]{16}\/actions$/, async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { type: string; params?: unknown; expect_seq?: number };
    const k = ai++;
    const exp = recordedActions[k];
    let send = body;
    const diffs: string[] = [];
    if (!exp || k >= allow) {
      ai--;
      pending.push(`the page sent ${body.type} ${JSON.stringify(body.params)} where the operator's page sent no action; not sent`);
      return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: { code: "film_not_recorded", message: "not in the recording" } }) });
    }
    if (exp.type !== body.type || !same(exp.params ?? {}, body.params ?? {})) {
      diffs.push(`the page sent ${body.type} ${JSON.stringify(body.params)} where the operator's page sent ${exp.type} ${JSON.stringify(exp.params)}; the recorded action was sent`);
      send = { ...body, type: String(exp.type), params: exp.params ?? {} };
    }
    const res = await route.fetch({ postData: JSON.stringify(send) });
    const text = await res.text();
    let json: Record<string, any> = {};
    try { json = JSON.parse(text); } catch { /* not json */ }
    const got = res.status() === 200 ? { ok: true, events: ((json.events ?? []) as { type: string; text: string }[]).map((e) => ({ type: e.type, text: e.text })) } : { ok: false, code: String(json.error?.code ?? res.status()), events: [] };
    const rec = replyAfter(exp);
    if (rec) diffs.push(...compareReply(rec, got));
    actionLog.push({ i: k + 1, type: String(exp.type), params: exp.params, sent_by_page: body.type === exp.type && same(exp.params ?? {}, body.params ?? {}) ? true : { type: body.type, params: body.params }, ok: got.ok, diffs });
    pending.push(...diffs.map((d) => `action ${k + 1} (${exp.type}): ${d}`));
    await route.fulfill({ status: res.status(), headers: res.headers(), body: text });
  });

  const frames: FrameMeta[] = [];
  const dbg = (s: string) => { if (process.env.FILM_DEBUG) io.out(`[${dur(Date.now() - (globalThis as { __w0?: number }).__w0!)}] ${s}`); };
  (globalThis as { __w0?: number }).__w0 = Date.now();
  const shoot = async (m: Moment, divergences: string[]) => {
    dbg(`shoot ${m.i} read screen`);
    const sc = await screenOf(page);
    dbg(`shoot ${m.i} screenshot`);
    const st = sc.state;
    const v = await page.evaluate(() => (window as unknown as { __ur: Hook }).__ur.view()) as Record<string, any> | null;
    const tm = v?.time;
    const file = frameName(frames.length, m.t_ms, m.what);
    await page.screenshot({ path: join(o.out, file) });
    const lastGt = [...m.records].reverse().find((r) => r.gt)?.gt ?? null;
    frames.push({
      index: frames.length, file, t_ms: m.t_ms, clock: dur(m.t_ms), at: new Date(m.records[0].at).toISOString(),
      game_time: tm ? `${tm.watch} ${[1, 8, 15, 22][tm.day - 1] ?? tm.day}/${["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"][tm.month] ?? tm.month}` : lastGt ? `${lastGt.watch} (day ${lastGt.day})` : "",
      district: name(String(st.district ?? "")), place: st.place ? name(String(st.place)) : null, tile: typeof st.x === "number" ? [st.x, st.y] : null,
      follows: { k: m.records[0].k, t_ms: m.records[0].t - t0, ...(m.input ? { fn: m.input.fn, label: m.input.label, id: m.input.id } : {}) },
      caption: captionOf(m, name), texts: sc.texts, reconstructed: true, window: sc.window, scroll: sc.scroll, focus: sc.focus,
      player_screen: sc.player_screen, divergences, recorded_pos: m.pos ?? null, panels_open: st.panels, offscreen: sc.offscreen, moment: m.i,
    });
  };

  /** Walk with arrow-key taps to a recorded tile in the district the player is in. */
  const walkTo = async (to: Pos): Promise<string | null> => {
    const blocked = new Set<string>();
    for (let attempt = 0; attempt < 6; attempt++) {
      const st = await hookState(page);
      if (st.district !== to.district) return `the player is in ${name(st.district)}, the recording in ${name(to.district)}`;
      if (st.x === to.x && st.y === to.y) return null;
      const g = gridOf(st.district);
      // breadth-first over orthogonal taps; stepping out of a door only when the recorded tile is outside
      const startK = `${st.x},${st.y},${st.inside ?? ""}`;
      const prev = new Map<string, string | null>([[startK, null]]);
      const q = [{ x: st.x as number, y: st.y as number, inside: (st.inside ?? null) as string | null }];
      let goal: string | null = null;
      while (q.length && !goal) {
        const c = q.shift()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const n = { x: c.x + dx, y: c.y + dy };
          if (blocked.has(`${n.x},${n.y}`)) continue;
          const kind = gridMod.stepKind(g, c.inside, c, n);
          if (kind === "blocked") continue;
          if (kind === "leave" && to.place && c.inside === to.place) continue;
          const ni = kind === "leave" ? null : c.inside;
          const key = `${n.x},${n.y},${ni ?? ""}`;
          if (prev.has(key)) continue;
          prev.set(key, `${c.x},${c.y},${c.inside ?? ""}`);
          if (n.x === to.x && n.y === to.y) { goal = key; break; }
          q.push({ ...n, inside: ni });
        }
      }
      if (!goal) return `no way from (${st.x},${st.y}) to (${to.x},${to.y})`;
      const path: { x: number; y: number }[] = [];
      for (let k: string | null = goal; k && k !== startK; k = prev.get(k) ?? null) { const [x, y] = k.split(",").map(Number); path.unshift({ x, y }); }
      let from = { x: st.x as number, y: st.y as number };
      let replan = false;
      for (const step of path) {
        await tap(page, step.x - from.x, step.y - from.y);
        const now = await hookState(page);
        if (now.x === step.x && now.y === step.y) { from = step; continue; }
        if (now.district !== to.district || (now.place ?? null) !== (st.place ?? null)) return null;
        blocked.add(`${step.x},${step.y}`);
        replan = true;
        break;
      }
      if (!replan) return null;
    }
    const st = await hookState(page);
    return `could not walk to (${to.x},${to.y}); stopped at (${st.x},${st.y})`;
  };

  /** Bring the prompt to the target the recorded action names (Tab cycles what is in reach, §6). */
  const alignPrompt = async (m: Moment): Promise<string | null> => {
    // talking to someone at an open place sends leave/enter first, then approach (game.openDialogue)
    const a = m.actions.find((x) => x.type === "approach") ?? m.actions[0];
    if (!a) return null;
    const p = (a.params ?? {}) as Record<string, string>;
    const want = a.type === "approach" ? p.person : a.type === "enter" ? p.place : a.type === "travel" ? p.district : null;
    if (!want) return null;
    const cycle = async (): Promise<number | null> => {
      for (let k = 0; k < 8; k++) {
        const st = await hookState(page);
        if (st.prompt?.target === want) return k;
        if (st.panels?.length || k > ((st.in_reach as string[] | undefined)?.length ?? 0)) return null;
        await page.keyboard.press("Tab");
        await sleep(60);
      }
      return null;
    };
    const first = await cycle();
    if (first === 0) return null;
    if (first !== null) return `the prompt offered ${name(want)} only after ${first} Tab presses (the operator's offered it at once)`;
    // people stand where the client's clock has walked them: go and stand next to the one he spoke to
    const route = await page.evaluate((t) => (window as unknown as { __ur: Hook }).__ur.route(t), want);
    if (route && route.length > 1) {
      for (let k = 1; k < route.length; k++) {
        const a0 = route[k - 1], b = route[k];
        if (a0.x !== b.x && a0.y !== b.y) { await tap(page, b.x - a0.x, 0); await tap(page, 0, b.y - a0.y); }
        else await tap(page, b.x - a0.x, b.y - a0.y);
      }
      const again = await cycle();
      const st = await hookState(page);
      if (again !== null) return `${name(want)} was not in reach where the operator stood (figures stand where the client's clock has walked them): walked ${route.length - 1} steps to (${st.x},${st.y}) to speak`;
    }
    return `the prompt never offered ${name(want)}`;
  };

  // ---- the title screen: New game, the name, Begin (the seed is put in the request)
  await page.goto(`${server}/`);
  await page.waitForFunction(() => !!(window as unknown as { __ur?: Hook }).__ur, undefined, { timeout: 20_000 });
  await page.getByRole("button", { name: /new game/i }).first().click();
  await page.getByText("What is your name?").waitFor({ timeout: 5000 });
  if (save.name) await page.locator("#title label").filter({ hasText: save.name }).first().click();
  await page.getByRole("button", { name: /^\s*begin\s*$/i }).first().click();
  await page.waitForFunction(() => { const s = (window as unknown as { __ur: Hook }).__ur.state(); return !!s.game_id && s.title === false; }, undefined, { timeout: 20_000 });
  gameId = String((await hookState(page)).game_id);
  io.out(`reconstructing ${o.id} as game ${gameId} on ${server}: ${moments.length} moments`);

  let lastT = 0;
  const wall0 = Date.now();
  for (const m of moments) {
    // pace: the recorded gap, at most maxGapMs (nothing in the client is timed; animations settle)
    const gap = Math.min(Math.max(m.t_ms - lastT, 0), o.maxGapMs ?? 1200);
    lastT = m.t_ms;
    if (m.kind !== "walk") await sleep(gap);
    const div: string[] = [];
    dbg(`moment ${m.i} ${m.kind} ${m.what}`);
    pending.length = 0;
    for (const r of m.records) if (r.k === "action") allow = Math.max(allow, recordedActions.indexOf(r) + 1);
    const rs = m.records;
    try {
      if (m.kind === "start") {
        await page.waitForFunction(() => (window as unknown as { __ur: Hook }).__ur.state().opening === false, undefined, { timeout: 30_000 }).catch(() => undefined);
      } else if (m.kind === "walk") {
        const w = await walkTo(m.walkTo!);
        if (w) div.push(w);
      } else if (m.kind === "show" && rs.some((r) => r.k === "person" && r.what === "approached")) {
        // a dialogue opened with no key or click in the trace: the guide label (or a place label) was
        // pressed — its pointerdown walks and talks, and the click that follows lands elsewhere, so the
        // trace never names it. Replayed as a press of the guide label, else as E.
        const who = String(rs.find((r) => r.k === "person")!.person);
        const g = await page.evaluate(() => { const el = document.querySelector<HTMLElement>('[data-id="guide"]'); if (!el || el.hidden) return null; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, text: el.textContent ?? "" }; });
        const st = await hookState(page);
        if (st.prompt?.target === who || !g) {
          div.push(`inferred input: the trace records no key or click before this dialogue with ${name(who)} opened (a label pressed); replayed as E`);
          await page.keyboard.press("e");
        } else {
          div.push(`inferred input: the trace records no key or click before this dialogue with ${name(who)} opened; replayed as a press of the guide label "${g.text}"`);
          await page.mouse.click(g.x, g.y);
        }
        await settle(page, 20_000);
      } else if (m.kind === "input") {
        const r = m.input!;
        if (r.k === "key") {
          const fn = String(r.fn);
          if (fn === "interact") { const a = await alignPrompt(m); if (a) div.push(a); await page.keyboard.press("e"); }
          else if (fn === "escape") await page.keyboard.press("Escape");
          else if (fn === "tab") await page.keyboard.press("Tab");
          else if (fn.startsWith("choice:")) await page.keyboard.press(fn.slice(7));
          else if (fn.startsWith("panel:")) await page.keyboard.press(PANEL_KEYS[fn.slice(6)] ?? "?");
          else if (fn === "toggle") await page.keyboard.press("t");
          else if (fn === "flip") await page.keyboard.press("f");
          else if (fn === "zoom") await page.keyboard.press("+");
        } else if (Array.isArray(r.tile)) {
          const [x, y] = r.tile as number[];
          const p = await page.evaluate(([tx, ty]) => (window as unknown as { __ur: Hook }).__ur.screenOf(tx, ty), [x, y] as const);
          await page.mouse.click(p.x, p.y);
        } else {
          const prefer = r.label === "×" ? (rs.some((x) => x.k === "card" && x.shown === false) ? "card" : "notice") : r.label == null && r.id == null && r.act == null ? "panel-close" : "top";
          const c = await pickControl(page, r, prefer);
          if (!c) div.push(`no control on screen matches the click on ${r.label ?? r.id ?? r.act ?? "an unlabelled button"}`);
          else if (c.inView) await page.mouse.click(c.x, c.y);
          else {
            div.push(`the control "${r.label ?? r.id ?? r.act ?? "close"}" (${c.desc}) is not wholly in the window at ${c.x | 0},${c.y | 0}: clicked it in the page`);
            await page.evaluate(() => (window as unknown as { __filmPick: HTMLElement }).__filmPick.click());
          }
        }
      }
      await settle(page);
      // where the recording says he stood afterwards (a door, a held key)
      if (m.kind !== "walk" && m.pos) {
        const st = await hookState(page);
        if (st.district === m.pos.district && (st.place ?? null) === m.pos.place && (st.x !== m.pos.x || st.y !== m.pos.y)) {
          const w = await walkTo(m.pos);
          div.push(`the operator's player was moved to (${m.pos.x},${m.pos.y}) here (by the game or a key held on), the replay's stood at (${st.x},${st.y})${w ? `: ${w}` : "; walked there"}`);
          await settle(page);
        }
      }
    } catch (e) {
      div.push(`replay error: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    }
    // re-sync: the recorded actions the page did not send go to the server as recorded, and the page
    // is reloaded from the game (as a reload resumes, client §11), so the game stays the operator's
    if (ai < allow) {
      const sent: string[] = [];
      try {
        while (ai < allow) {
          const a = recordedActions[ai];
          const cur = (await (await fetch(`${server}/api/games/${gameId}`)).json()) as { seq: number };
          const res = await fetch(`${server}/api/games/${gameId}/actions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: a.type, params: a.params ?? {}, expect_seq: cur.seq }) });
          const json = (await res.json().catch(() => ({}))) as Record<string, any>;
          const got = res.status === 200 ? { ok: true, events: ((json.events ?? []) as { type: string; text: string }[]).map((e) => ({ type: e.type, text: e.text })) } : { ok: false, code: String(json.error?.code ?? res.status), events: [] };
          const rec = replyAfter(a);
          const diffs = rec ? compareReply(rec, got) : [];
          actionLog.push({ i: ai + 1, type: String(a.type), params: a.params, sent_by_page: false, ok: got.ok, diffs });
          pending.push(...diffs.map((d) => `action ${ai + 1} (${a.type}): ${d}`));
          sent.push(`${ai + 1} ${a.type}`);
          ai++;
        }
        await page.reload();
        await page.waitForFunction(() => !!(window as unknown as { __ur?: Hook }).__ur?.state().district, undefined, { timeout: 20_000 });
        await page.waitForFunction(() => (window as unknown as { __ur: Hook }).__ur.state().opening === false, undefined, { timeout: 20_000 }).catch(() => undefined);
        await settle(page);
        if (m.pos) { const w = await walkTo(m.pos); if (w) pending.push(w); }
      } catch (e) {
        pending.push(`re-sync error: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
      }
      div.push(`re-synced: the page did not send recorded action${sent.length > 1 ? "s" : ""} ${sent.join(", ")}; sent as recorded and the page reloaded from the game (panels and dialogue the operator had open are not shown)`);
    }
    div.push(...pending);
    const st = await hookState(page).catch(() => ({} as Record<string, any>));
    if (m.pos && (st.district !== m.pos.district || st.x !== m.pos.x || st.y !== m.pos.y)) div.push(`position: recorded ${name(m.pos.district)} (${m.pos.x},${m.pos.y}), replayed ${name(String(st.district))} (${st.x},${st.y})`);
    const resize = rs.find((r) => r.k === "resize");
    if (resize) { await page.setViewportSize({ width: Number(resize.w), height: Number(resize.h) }); await settle(page); }
    if (m.shoot || div.length) await shoot(m, div);
    if (div.length) io.out(`  moment ${m.i} ${m.what}: ${div.join(" | ")}`);
    if (m.i % 25 === 0) io.out(`  ${m.i}/${moments.length} moments, ${frames.length} frames, ${dur(Date.now() - wall0)}`);
  }
  await settle(page);
  await page.evaluate(() => (window as unknown as { __ur?: { flushTrace?: () => void } }).__ur?.flushTrace?.()).catch(() => undefined);

  // ---- fidelity: the actions sent, and the reconstructed game's state hash against the operator's save
  const missing = recordedActions.length - ai;
  const finalState = (await (await fetch(`${server}/api/games/${gameId}`)).json()) as { seq: number };
  // the server names its data dir (§17.1): the reconstructed game's save holds its state hash
  const reSave = health.data_dir ? join(health.data_dir, "saves", `${gameId}.json`) : null;
  let reHash: string | null = null;
  let reActions: unknown[] = [];
  for (let k = 0; k < 20 && reSave; k++) {
    try {
      const j = JSON.parse(readFileSync(reSave, "utf8")) as SaveFile;
      if (j.actions.length === finalState.seq) { reHash = j.snapshot.state_hash; reActions = j.actions; break; }
    } catch { /* not yet written */ }
    await sleep(250);
  }
  const firstDiff = save.actions.findIndex((a, k) => !same(a, reActions[k]));
  const recon = {
    game_id: gameId, seq: finalState.seq, recorded_actions: recordedActions.length, sent: ai, missing: Math.max(0, missing),
    save_actions: save.actions.length, save_hash: save.snapshot.state_hash, reconstructed_hash: reHash, hash_match: reHash === save.snapshot.state_hash,
    actions_match: firstDiff < 0 && reActions.length === save.actions.length, first_action_difference: firstDiff < 0 ? null : firstDiff + 1,
  };
  await browser.close();
  const fm = { version: 1, game_id: o.id, reconstructed: true, server, build, seed: save.seed, name: save.name ?? null, notes, recon, console_errors: consoleErrors, actions: actionLog, frames };
  writeFileSync(join(o.out, "frames.json"), JSON.stringify(fm, null, 1) + "\n");
  writeFileSync(join(o.out, "index.html"), filmstripHtml({
    title: `Session ${o.id}${save.name ? ` (${save.name})` : ""}`,
    subtitle: `reconstructed by replaying the trace on the build that was played: game state exact where the actions match, screen timing approximate; ${actionLog.filter((a) => a.diffs.length).length} actions differ`,
    frames,
  }));
  io.out(`${frames.length} frames, ${actionLog.length} actions replayed (${actionLog.filter((a) => a.diffs.length).length} with differences), ${Math.max(0, missing)} recorded actions never sent; filmstrip: ${join(o.out, "index.html")}`);
  io.out(`reconstructed game ${gameId} at seq ${finalState.seq}: state hash ${reHash ?? "unknown"} ${recon.hash_match ? "matches" : "DOES NOT match"} the operator's save (${save.snapshot.state_hash}); actions ${recon.actions_match ? "identical" : `differ from action ${recon.first_action_difference}`}`);
  return 0;
}
