// The session film's store (docs/engine/README.md §21.7): each frame's picture (JPEG) and overlay
// (HTML, gzipped; an unchanged overlay points at the last one stored) as files under
// <data-dir>/film/<game_id>/<session>/, and one JSON line per frame and per input in
// <data-dir>/film/<game_id>/film.jsonl. Over the per-game size cap the oldest walking ("tick")
// frames' pictures are removed first, and a `thinned` line says which. Never touches a game.

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/** A film batch may be this large (a frame's picture does not fit the API's 64 KiB). */
export const MAX_FILM_BODY = 8 * 1024 * 1024;
/** Per game, the film may take this much disk before walking frames are thinned. */
export const DEFAULT_FILM_CAP = 400 * 1024 * 1024;

export class FilmError extends Error {}

interface GameFilm { bytes: number; ticks: string[]; lastDom: Map<string, string> }

function dirSize(dir: string): number {
  let n = 0;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    const s = statSync(p);
    n += s.isDirectory() ? dirSize(p) : s.size;
  }
  return n;
}

export class FilmStore {
  private games = new Map<string, GameFilm>();
  constructor(private root: string, private cap = DEFAULT_FILM_CAP) {}

  private gameOf(id: string): GameFilm {
    let g = this.games.get(id);
    if (g) return g;
    const dir = join(this.root, id);
    g = { bytes: 0, ticks: [], lastDom: new Map() };
    if (existsSync(dir)) {
      g.bytes = dirSize(dir);
      const log = join(dir, "film.jsonl");
      if (existsSync(log)) {
        const gone = new Set<string>();
        for (const l of readFileSync(log, "utf8").split("\n")) {
          if (!l.trim()) continue;
          try {
            const r = JSON.parse(l) as { kind: string; reason?: string; image?: string; dom?: string; session?: string; files?: string[] };
            if (r.kind === "frame" && r.reason === "tick" && r.image) g.ticks.push(r.image);
            if (r.kind === "frame" && r.dom && r.session) g.lastDom.set(r.session, r.dom);
            if (r.kind === "thinned") for (const f of r.files ?? []) gone.add(f);
          } catch { /* a torn line */ }
        }
        g.ticks = g.ticks.filter((f) => !gone.has(f));
      }
    }
    this.games.set(id, g);
    return g;
  }

  /** Check a batch's shape; throws FilmError with the reason. */
  static check(body: unknown): { session: string; frames: Record<string, unknown>[]; inputs: Record<string, unknown>[] } {
    const b = body as { session?: unknown; frames?: unknown; inputs?: unknown };
    if (typeof b !== "object" || b === null || typeof b.session !== "string" || !/^[a-z0-9]{1,32}$/.test(b.session)) throw new FilmError("a film batch is {session (letters and digits), frames: [...], inputs: [...]}");
    if (!Array.isArray(b.frames) || !Array.isArray(b.inputs ?? [])) throw new FilmError("frames and inputs are lists");
    const obj = (x: unknown) => typeof x === "object" && x !== null && !Array.isArray(x);
    if (!b.frames.every(obj) || !((b.inputs ?? []) as unknown[]).every(obj)) throw new FilmError("each frame and input is an object");
    for (const f of b.frames as Record<string, unknown>[]) {
      if (!Number.isInteger(f.n) || (f.n as number) < 0) throw new FilmError("a frame has its number n");
      if (f.image !== null && f.image !== undefined) {
        if (typeof f.image !== "string") throw new FilmError("a frame's image is base64 JPEG");
        const head = Buffer.from(f.image.slice(0, 8), "base64");
        if (head[0] !== 0xff || head[1] !== 0xd8) throw new FilmError("a frame's image is a JPEG");
      }
      if (f.dom !== null && f.dom !== undefined && typeof f.dom !== "string") throw new FilmError("a frame's dom is HTML text");
    }
    return { session: b.session, frames: b.frames as Record<string, unknown>[], inputs: (b.inputs ?? []) as Record<string, unknown>[] };
  }

  write(id: string, batch: { session: string; frames: Record<string, unknown>[]; inputs: Record<string, unknown>[] }): void {
    const g = this.gameOf(id);
    const dir = join(this.root, id);
    const sdir = join(dir, batch.session);
    mkdirSync(sdir, { recursive: true });
    const recv = new Date().toISOString();
    const lines: string[] = [];
    for (const f of batch.frames) {
      const n = String(f.n).padStart(5, "0");
      const meta: Record<string, unknown> = { kind: "frame", session: batch.session, ...f, recv };
      if (typeof f.image === "string") {
        const buf = Buffer.from(f.image, "base64");
        const file = `${batch.session}/f${n}.jpg`;
        writeFileSync(join(dir, file), buf);
        g.bytes += buf.length;
        meta.image = file;
        if (f.reason === "tick") g.ticks.push(file);
      } else meta.image = null;
      if (typeof f.dom === "string") {
        const gz = gzipSync(f.dom);
        const file = `${batch.session}/d${n}.html.gz`;
        writeFileSync(join(dir, file), gz);
        g.bytes += gz.length;
        meta.dom = file;
        g.lastDom.set(batch.session, file);
      } else {
        meta.dom = g.lastDom.get(batch.session) ?? null;
        meta.dom_same = true;
      }
      lines.push(JSON.stringify(meta));
    }
    for (const i of batch.inputs) lines.push(JSON.stringify({ kind: "input", session: batch.session, ...i, recv }));
    if (lines.length) {
      const text = lines.join("\n") + "\n";
      appendFileSync(join(dir, "film.jsonl"), text);
      g.bytes += Buffer.byteLength(text);
    }
    if (g.bytes > this.cap) this.thin(id, g);
  }

  /** Remove the oldest walking frames' pictures until the film is under nine tenths of the cap. */
  private thin(id: string, g: GameFilm) {
    const dir = join(this.root, id);
    const gone: string[] = [];
    // keep the newest walking frame: it may be what the screen shows now
    while (g.bytes > this.cap * 0.9 && g.ticks.length > 1) {
      const f = g.ticks.shift()!;
      const p = join(dir, f);
      try {
        g.bytes -= statSync(p).size;
        rmSync(p);
        gone.push(f);
      } catch { /* already gone */ }
    }
    if (gone.length) {
      const text = JSON.stringify({ kind: "thinned", files: gone, recv: new Date().toISOString() }) + "\n";
      appendFileSync(join(dir, "film.jsonl"), text);
      g.bytes += Buffer.byteLength(text);
    }
  }
}
