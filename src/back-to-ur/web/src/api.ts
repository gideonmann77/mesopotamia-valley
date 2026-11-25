// The API layer (docs/client/README.md §1, §10): one fetch wrapper for the four endpoints, typed
// with the engine's own view, event, action and content types (type-only imports, so nothing of
// the engine reaches the bundle). Errors are values the UI can show: an action rejection keeps
// state unchanged and becomes "The scribe could not record that (error N)"; an unreachable server
// raises the connection banner and retries with backoff 1, 2, 4, 8 s.

import type { GameEvent } from "../../engine/types/events.ts";
import type { ActionType } from "../../engine/types/actions.ts";
import type { View } from "../../engine/types/view.ts";
import type { District, Legend, Mark } from "../../engine/types/content.ts";
import { replyRecordFields, tracer } from "./trace.ts";

export type { GameEvent, View, ActionType };

/** The public content bundle (engine §3.17), as far as the client reads it. */
export interface ContentBundle {
  districts: District[];
  legend: Legend;
  places: { id: string; name: string; district: string; kind: string; open: string[]; dress?: number; services?: unknown;
    /** the world's verbs (engine §3.2); the client maps them to actions with ui/offers.ts */
    actions: string[];
    /** the sign at its door (client §3.1), null for an open place with no door */
    sign: string | null;
    mark: Mark; source?: string }[];
  people: { id: string; name: string; sex: "m" | "f"; class: string; role: string; home: string; faction: string; seal?: { formula: string } | null; public: { appearance: string; bio: string }; mark: Mark; source?: string }[];
  /** engine §24.6: the townspeople's public fields (everyone is someone, client §2.8) */
  townspeople?: TownspersonPublic[];
  /** engine §3.21: named standing places on the district maps */
  spots?: { id: string; district: string; x: number; y: number; what: string; mark?: Mark; source?: string }[];
  goods: { id: string; name: string; mark: Mark; [k: string]: unknown }[];
  services: { id: string; name?: string; [k: string]: unknown }[];
  months: { id: string; number: number; name: string; season: string; tags: string[]; weather_text?: string; [k: string]: unknown }[];
  rites: { id: string; name: string; [k: string]: unknown }[];
  year_names: { id: string; king: string; year: number; text: string; mark: Mark; source?: string }[];
  signs: { id: string; glyph: string; tier: number; order: number }[];
  codex: { id: string; topic: string; title: string; body: string; unlock: string; mark: Mark; source?: string }[];
  lessons: { id: string; trigger: string; speaker: string; text: string; reminder: string; codex: string[]; mark: Mark; source?: string }[];
  scenario: { player: { name: string; names_allowed: string[]; names_allowed_meanings: Record<string, string> }; household_people?: string[] };
  /** term → plain-English gloss (engine §3 glossary, client §9) */
  glossary: Record<string, string>;
  /** tablet templates for commission_forgery: id, kind and declared slots only (engine §3.17) */
  templates: { id: string; kind: string; slots: Record<string, string> }[];
  powers?: unknown[];
  remedies?: unknown[];
  laws?: unknown[];
  engine_version?: string;
  content_digest?: string;
}

/** The figure tokens of a townsperson (engine §3.20, client §2.8). */
export interface Looks { build: string; age: string; sex: "m" | "f"; garment: string; colour: string; trim: string | null; head: string; beard: boolean; carried: string }

export interface TownspersonPublic {
  id: string; name: string; meaning: string; sex: "m" | "f"; class: string; role: string; title: string;
  home: string; district: string; faction: string; looks: Looks; public: { appearance: string; bio: string }; mark: Mark; source?: string;
}

export interface GameReply {
  game_id: string;
  seq: number;
  view: View;
  events?: GameEvent[];
}

export interface ActionRequest {
  type: ActionType | string;
  params: Record<string, unknown>;
  expect_seq?: number;
}

/** A failure the UI shows. `status` 0 means the server could not be reached. */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
  get unreachable() { return this.status === 0; }
  get notImplemented() { return this.code === "not_implemented"; }
  /** The inline line shown in the panel (§10). */
  /** A refusal by the engine (§10): a 4xx with its reason, not a fault worth retrying. */
  get refusal() { return this.status >= 400 && this.status < 500 && this.code !== "stale" && !!this.message; }
  get line() {
    if (this.unreachable) return "Connection lost; retrying.";
    // §10, §5.0 rule 7: a refusal is said plainly in the engine's words, never with a prefix
    if (this.refusal) { const m = this.message.trim().replace(/[.\s]+$/, ""); return `${m.charAt(0).toUpperCase()}${m.slice(1)}.`; }
    return `The scribe could not record that (error ${this.status}). Try again.`;
  }
}

/** Backoff delays in seconds after the n-th consecutive failure (§10): 1, 2, 4, 8, 8, ... */
export const backoffSeconds = (n: number) => Math.min(8, 2 ** Math.max(0, n));

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export class Api {
  private failures = 0;
  online = true;
  onOnline: (online: boolean) => void = () => {};

  constructor(private base = "", private fetcher: Fetch = (i, init) => fetch(i, init)) {}

  private async call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await this.fetcher(this.base + path, {
        method,
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (e) {
      this.setOnline(false);
      throw new ApiError(0, "unreachable", e instanceof Error ? e.message : String(e));
    }
    this.setOnline(true);
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      throw new ApiError(res.status, "bad_json", "the server sent something that is not JSON");
    }
    if (!res.ok) {
      const err = (json as { error?: { code?: string; message?: string } } | null)?.error;
      throw new ApiError(res.status, err?.code ?? "error", err?.message ?? res.statusText);
    }
    return json as T;
  }

  private setOnline(v: boolean) {
    if (v) this.failures = 0;
    else this.failures++;
    if (v !== this.online) {
      this.online = v;
      this.onOnline(v);
    }
  }

  /** Delay before the next reconnect attempt. */
  nextRetryMs() { return backoffSeconds(this.failures - 1) * 1000; }

  content() { return this.call<ContentBundle>("GET", "/api/content"); }
  health() { return this.call<{ ok: boolean; trace?: boolean }>("GET", "/api/health"); }
  newGame(name?: string, seed?: number) { return this.call<GameReply>("POST", "/api/games", { ...(name ? { name } : {}), ...(seed !== undefined ? { seed } : {}) }); }
  game(id: string) { return this.call<GameReply>("GET", `/api/games/${encodeURIComponent(id)}`); }
  /** Send an action; the session trace records it and the reply (client §11). */
  async act(id: string, a: ActionRequest) {
    tracer.rec("action", { type: a.type, params: a.params });
    try {
      const r = await this.call<GameReply>("POST", `/api/games/${encodeURIComponent(id)}/actions`, a);
      tracer.rec("reply", replyRecordFields(String(a.type), r.seq, r.events ?? []));
      return r;
    } catch (e) {
      if (e instanceof ApiError) tracer.refused(String(a.type), e.code, e.message, a.params);
      throw e;
    }
  }
  /** Post a batch of the session trace (engine §21.5); failures are dropped. */
  trace(id: string, batch: { session: string; records: unknown[] }, beacon = false) {
    const url = `${this.base}/api/games/${encodeURIComponent(id)}/trace`;
    const body = JSON.stringify(batch);
    if (beacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
      return;
    }
    void this.fetcher(url, { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => undefined);
  }
}
