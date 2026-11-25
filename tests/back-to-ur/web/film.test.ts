// The session film (docs/client/README.md §11 "Session film", engine §21.7): frames on every screen
// change and about once a second while anything moves, never two captures at once, backing off when a
// capture costs more than its budget, the overlay sent only when it changed, raw input timestamped and
// throttled, typed text never recorded, nothing when off.
import { describe, expect, it } from "vitest";
import { Film, EVENT_GAP_MS, TICK_MS, BUDGET_MS, MOVE_MS, type Captured, type FilmBatch } from "../../../src/back-to-ur/web/src/film.ts";

function harness(opts: { cost?: number; enabled?: boolean } = {}) {
  let now = 0;
  let moving = false;
  let dom = "<p>a</p>";
  const posted: FilmBatch[] = [];
  const timers: { at: number; fn: () => void }[] = [];
  let captures = 0;
  let resolveCapture: ((c: Captured) => void) | null = null;
  let hold = false;
  const film = new Film({
    session: "s1",
    now: () => now,
    wall: () => 1_700_000_000_000 + now,
    gameTime: () => ({ day: 0, watch: "dawn" }),
    moving: () => moving,
    schedule: (fn, ms) => { const t = { at: now + Math.max(0, ms), fn }; timers.push(t); return t; },
    cancel: (h) => { const i = timers.indexOf(h as never); if (i >= 0) timers.splice(i, 1); },
    post: (b) => posted.push(b),
    capture: () => {
      captures++;
      const c: Captured = { image: `img${captures}`, dom, texts: { prompt: null, notices: [], panels: [], dialogue: null, choices: [], bubbles: [], lessons: [], strip: "", guide: null }, w: 1440, h: 685, dpr: 1, scroll: { x: 0, y: 0 }, scrolls: [], focus: "body", ms: opts.cost ?? 2 };
      if (hold) return new Promise<Captured>((r) => (resolveCapture = r)).then(() => c);
      return Promise.resolve(c);
    },
  });
  film.enabled = opts.enabled ?? true;
  const flushMicro = () => new Promise((r) => setTimeout(r, 0));
  const advance = async (ms: number) => {
    const end = now + ms;
    for (;;) {
      const due = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      now = Math.max(now, due.at);
      timers.splice(timers.indexOf(due), 1);
      due.fn();
      await flushMicro();
      await flushMicro();
    }
    now = end;
    await flushMicro();
  };
  const frames = () => posted.flatMap((b) => b.frames);
  return {
    film, posted, advance, frames,
    setMoving: (v: boolean) => (moving = v), setDom: (d: string) => (dom = d),
    captures: () => captures, hold: (v: boolean) => (hold = v), release: () => resolveCapture?.({} as Captured),
  };
}

describe("Film (client §11 session film)", () => {
  it("captures after a screen-changing trace record, coalescing records that come together", async () => {
    const h = harness();
    h.film.start();
    h.film.onRecord({ k: "notice", t: 0, at: 0, gt: null, text: "The sky is clouded." });
    h.film.onRecord({ k: "notice", t: 1, at: 1, gt: null, text: "Morning." });
    await h.advance(EVENT_GAP_MS + 10);
    expect(h.frames().length).toBe(1);
    expect(h.frames()[0]).toMatchObject({ n: 0, reason: "notice", w: 1440, h: 685, image: "img1", gt: { day: 0, watch: "dawn" } });
    // idle (no record, nothing moving): nothing more
    await h.advance(5000);
    expect(h.frames().length).toBe(1);
  });

  it("takes about one frame a second while anything moves, none while still", async () => {
    const h = harness();
    h.film.start();
    h.setMoving(true);
    await h.advance(TICK_MS * 5 + 10);
    const ticks = h.frames().filter((f) => f.reason === "tick").length;
    expect(ticks).toBeGreaterThanOrEqual(4);
    expect(ticks).toBeLessThanOrEqual(6);
    h.setMoving(false);
    const n = h.frames().length;
    await h.advance(TICK_MS * 5);
    expect(h.frames().length).toBe(n);
  });

  it("counts a walk as moving for a while after the last step", async () => {
    const h = harness();
    h.film.start();
    h.film.onRecord({ k: "pos", t: 0, at: 0, gt: null, x: 1, y: 1 });
    await h.advance(TICK_MS + 10);
    expect(h.frames().some((f) => f.reason === "tick")).toBe(true);
    await h.advance(MOVE_MS + TICK_MS * 2);
    const n = h.frames().length;
    await h.advance(TICK_MS * 4);
    expect(h.frames().length).toBe(n);
  });

  it("sends the overlay only when it changed", async () => {
    const h = harness();
    h.film.start();
    h.film.onRecord({ k: "notice", t: 0, at: 0, gt: null, text: "a" });
    await h.advance(EVENT_GAP_MS + 10);
    h.film.onRecord({ k: "notice", t: 0, at: 0, gt: null, text: "a" });
    await h.advance(EVENT_GAP_MS + 10);
    h.setDom("<p>b</p>");
    h.film.onRecord({ k: "panel", t: 0, at: 0, gt: null, id: "map", open: true });
    await h.advance(EVENT_GAP_MS + 10);
    const f = h.frames();
    expect(f.map((x) => x.dom)).toEqual(["<p>a</p>", null, "<p>b</p>"]);
    expect(f[1].dom_same).toBe(true);
  });

  it("never captures twice at once: a tick while one is in flight is dropped", async () => {
    const h = harness();
    h.film.start();
    h.hold(true);
    h.setMoving(true);
    await h.advance(TICK_MS * 3 + 10);
    expect(h.captures()).toBe(1);
    expect(h.film.stats().dropped).toBeGreaterThanOrEqual(1);
  });

  it("backs off when a capture costs more than its budget, and records what it cost", async () => {
    const h = harness({ cost: BUDGET_MS * 3 });
    h.film.start();
    h.setMoving(true);
    await h.advance(TICK_MS * 10);
    // the interval doubles after each over-budget capture: far fewer than ten frames
    expect(h.frames().length).toBeLessThanOrEqual(5);
    expect(h.film.stats().max_ms).toBe(BUDGET_MS * 3);
  });

  it("records raw input timestamped: keys by code, pointer moves throttled, never the characters typed into a field", async () => {
    const h = harness();
    h.film.start();
    h.film.input("keydown", { code: "KeyE", key: "e", repeat: false });
    h.film.input("keydown", { code: "KeyA", key: "a", repeat: false, field: true });
    for (let i = 0; i < 10; i++) { h.film.input("pointermove", { x: i, y: i }); await h.advance(10); }
    h.film.input("wheel", { dx: 0, dy: 3 });
    h.film.flush();
    const ins = h.posted.flatMap((b) => b.inputs);
    expect(ins[0]).toMatchObject({ k: "keydown", code: "KeyE", key: "e" });
    expect(typeof ins[0].t).toBe("number");
    expect(ins[1]).toMatchObject({ k: "keydown", field: true, code: null, key: null });
    const moves = ins.filter((i) => i.k === "pointermove");
    expect(moves.length).toBeGreaterThanOrEqual(1);
    expect(moves.length).toBeLessThanOrEqual(2);
    expect(moves[moves.length - 1]).toMatchObject({ x: 9, y: 9 });
    expect(ins.some((i) => i.k === "wheel")).toBe(true);
  });

  it("records and sends nothing when off", async () => {
    const h = harness({ enabled: false });
    h.film.start();
    h.setMoving(true);
    h.film.onRecord({ k: "notice", t: 0, at: 0, gt: null, text: "a" });
    h.film.input("keydown", { code: "KeyE", key: "e" });
    await h.advance(TICK_MS * 3);
    h.film.flush();
    expect(h.posted).toEqual([]);
  });
});
