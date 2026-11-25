// The scripted-setup mechanism (docs/engine/README.md §2.1): `apply(idx, state, setup)` edits a fresh
// state from new_game before any action. Only cli/ tools and tests call it; the server never does.
// The setup is recorded in hidden.setup (and in the save beside the seed) so replay reproduces the game;
// it never appears in a view. Every field is optional:
//   start_day, watch, place, known_signs (ids | "tier:N"), end_day, heaven, climate, job_truths,
//   grant {silver_grains, goods, tablets (§3.16 specs; missing slots, date, holder filled), loans, donkey,
//   conditions}, offer_jobs, cases, standing, weather {rain}.
// Deterministic: it draws nothing (a job's truth override is read when the job is drawn, jobs.ts).

import { absoluteTime, WATCHES, type Watch } from "./calendar.ts";
import type { ContentIndex } from "./content_index.ts";
import type { Ctx } from "./context.ts";
import { writeTablets } from "./newgame.ts";
import { tabletDate, today } from "./systems/common.ts";
import { beginFlight } from "./systems/ending.ts";
import { addGoods } from "./systems/inventory.ts";
import { grantLoan, type LoanGrant } from "./systems/credit.ts";
import { offerJob } from "./systems/jobs.ts";
import { fillSlots, openCase, statementFor } from "./systems/law.ts";
import { moveSilver } from "./systems/ledger.ts";
import { beginCondition } from "./systems/needs.ts";
import { DOMAIN_IDS, type TabletSpec } from "./types/content.ts";
import type { ConditionKind, GameState, Heaven, LegalClimate } from "./types/state.ts";

export class SetupError extends Error {}

export const SETUP_FIELDS = [
  "start_day", "watch", "place", "known_signs", "end_day", "heaven", "climate", "job_truths", "grant", "offer_jobs", "cases", "standing", "weather",
] as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);
const int = (v: unknown, name: string, min = 0): number => {
  if (!Number.isSafeInteger(v) || (v as number) < min) throw new SetupError(`setup.${name} must be an integer ≥ ${min}`);
  return v as number;
};

/** Apply a setup to a fresh state (a copy is returned; the input is not changed). */
export function apply(idx: ContentIndex, input: GameState, setup: Obj): GameState {
  if (!isObj(setup)) throw new SetupError("setup must be an object");
  for (const k of Object.keys(setup)) if (!(SETUP_FIELDS as readonly string[]).includes(k)) throw new SetupError(`unknown setup field ${k}`);
  const state = structuredClone(input);
  const ctx: Ctx = { idx, state, events: [] };
  const s = state;

  // hidden facts first (they decide what follows)
  if (setup.heaven !== undefined) {
    if (setup.heaven !== "silent" && !DOMAIN_IDS.includes(setup.heaven as never)) throw new SetupError(`unknown heaven ${String(setup.heaven)}`);
    s.hidden.heaven = setup.heaven as Heaven;
  }
  if (setup.end_day !== undefined) s.hidden.end_day = int(setup.end_day, "end_day");
  if (setup.climate !== undefined) {
    const c = setup.climate as Partial<LegalClimate>;
    if (!isObj(c)) throw new SetupError("setup.climate must be an object");
    const ok = (k: keyof LegalClimate, vals: unknown[]) => {
      if (c[k] !== undefined && !vals.includes(c[k])) throw new SetupError(`setup.climate.${k}: bad value`);
    };
    ok("edict_at_ur", [true, false]);
    ok("rebel_dates", ["accepted", "doubted"]);
    ok("renewals", ["new_debt", "look_through"]);
    ok("crown_review", ["reviewed", "left"]);
    s.hidden.climate = { ...s.hidden.climate, ...c };
  }
  if (setup.job_truths !== undefined) {
    if (!isObj(setup.job_truths)) throw new SetupError("setup.job_truths must be an object");
    for (const [j, t] of Object.entries(setup.job_truths)) {
      if (!idx.set.jobs.some((x) => x.id === j)) throw new SetupError(`unknown job ${j}`);
      const truth = typeof t === "string" ? t : isObj(t) ? t.truth : undefined;
      if (!["sound", "void", "false"].includes(String(truth))) throw new SetupError(`setup.job_truths.${j}: sound, void or false`);
    }
  }
  s.hidden.setup = structuredClone(setup);

  // time and place
  const day = setup.start_day !== undefined ? int(setup.start_day, "start_day") : today(s);
  let watch: Watch = WATCHES[Math.floor((s.t % 36) / 6)];
  if (setup.watch !== undefined) {
    if (!WATCHES.includes(setup.watch as Watch)) throw new SetupError(`unknown watch ${String(setup.watch)}`);
    watch = setup.watch as Watch;
  }
  if (setup.start_day !== undefined || setup.watch !== undefined) s.t = absoluteTime(day, watch, 0);
  if (setup.place !== undefined) {
    const p = idx.places.get(String(setup.place));
    if (!p) throw new SetupError(`unknown place ${String(setup.place)}`);
    s.player.place = p.id;
    s.player.district = p.district;
    if (!s.player.visited_places.includes(p.id)) s.player.visited_places.push(p.id);
    if (!s.player.visited_districts.includes(p.district)) s.player.visited_districts.push(p.district);
  }
  // #48: a game set up away from the start place, or on a later day, begins past the toll
  if ((setup.place !== undefined && setup.place !== idx.set.scenario.start.place) || (setup.start_day !== undefined && day > 0)) {
    for (const t of ["arrival", "royal_pass_shown", "first_silver_weighed"]) if (!s.lessons.fired.includes(t)) s.lessons.fired.push(t);
    s.lessons.pending = s.lessons.pending.filter((l) => l.trigger !== "arrival");
    s.player.past_toll = true;
  }
  if (setup.weather !== undefined || setup.start_day !== undefined) {
    const w = setup.weather;
    if (w !== undefined && (!isObj(w) || (w.rain !== undefined && typeof w.rain !== "boolean"))) throw new SetupError("setup.weather must be {rain: bool}");
    const rain = (w as { rain?: boolean } | undefined)?.rain ?? false;
    s.weather = { day, rain, kind: rain ? "rain" : "clear" };
  }
  if (setup.known_signs !== undefined) {
    const ks = setup.known_signs;
    if (typeof ks === "string") {
      const m = /^tier:(\d+)$/.exec(ks);
      if (!m) throw new SetupError('setup.known_signs must be a list of sign ids or "tier:N"');
      s.literacy.known_signs = idx.set.signs.filter((x) => x.tier <= Number(m[1])).map((x) => x.id);
    } else if (Array.isArray(ks) && ks.every((x) => typeof x === "string" && idx.signs.has(x))) s.literacy.known_signs = [...(ks as string[])];
    else throw new SetupError("setup.known_signs: unknown sign");
  }
  if (setup.standing !== undefined) {
    if (!isObj(setup.standing)) throw new SetupError("setup.standing must be an object");
    for (const [f, v] of Object.entries(setup.standing)) {
      if (!(f in s.player.standing)) throw new SetupError(`unknown faction ${f}`);
      (s.player.standing as Record<string, number>)[f] = Math.max(-100, Math.min(100, int(v, `standing.${f}`, -100)));
    }
  }

  if (setup.grant !== undefined) grant(ctx, setup.grant);
  if (setup.offer_jobs !== undefined) {
    if (!Array.isArray(setup.offer_jobs)) throw new SetupError("setup.offer_jobs must be a list of job ids");
    for (const id of setup.offer_jobs) {
      const job = idx.set.jobs.find((j) => j.id === id);
      if (!job) throw new SetupError(`unknown job ${String(id)}`);
      offerJob(ctx, job);
    }
  }
  if (setup.cases !== undefined) {
    if (!Array.isArray(setup.cases)) throw new SetupError("setup.cases must be a list");
    for (const c of setup.cases) addCase(ctx, c);
  }
  if (setup.end_day !== undefined && today(s) >= s.hidden.end_day && s.phase === "play") beginFlight(ctx);
  return s;
}

function grant(ctx: Ctx, g: unknown): void {
  const s = ctx.state;
  if (!isObj(g)) throw new SetupError("setup.grant must be an object");
  if (g.silver_grains !== undefined) {
    const n = int(g.silver_grains, "grant.silver_grains");
    if (n > 0) moveSilver(ctx, "world", "player", n);
  }
  for (const x of (g.goods as unknown[] | undefined) ?? []) {
    if (!isObj(x) || !ctx.idx.goods.has(String(x.good))) throw new SetupError(`setup.grant.goods: unknown good ${isObj(x) ? String(x.good) : ""}`);
    addGoods(ctx, String(x.good), int(x.qty, "grant.goods.qty", 1), "carried", "world");
  }
  if (g.donkey === true) s.player.donkey = { owned: true, unfed_days: 0, lame_days: 0 };
  for (const c of (g.conditions as unknown[] | undefined) ?? []) {
    if (!isObj(c) || !["fever", "flux", "weakness", "bruised", "wounded", "grievous"].includes(String(c.kind))) throw new SetupError("setup.grant.conditions: unknown kind");
    beginCondition(ctx, c.kind as ConditionKind, c.days === undefined ? undefined : int(c.days, "grant.conditions.days", 1));
  }
  const people = ctx.idx.set.people.filter((p) => p.class !== "wardum" && !ctx.idx.set.scenario.household.includes(p.id)).map((p) => p.id).sort();
  grantLoans(ctx, g.loans);
  (g.tablets as unknown[] | undefined ?? []).forEach((raw, i) => {
    if (!isObj(raw) || !ctx.idx.templates.has(String(raw.template))) throw new SetupError(`setup.grant.tablets: unknown template ${isObj(raw) ? String(raw.template) : ""}`);
    const TABLET_KEYS = ["template", "slots", "date", "holder", "kept", "at", "envelope", "condition", "count", "sealed_by", "witnesses", "parties"];
    for (const k of Object.keys(raw)) if (!TABLET_KEYS.includes(k)) throw new SetupError(`setup.grant.tablets[${i}]: unknown field ${k} (tablet specs as in §3.16)`);
    const tpl = String(raw.template);
    const b = people[i % people.length];
    const w = [people[(i + 1) % people.length], people[(i + 2) % people.length]];
    const env = raw.envelope;
    if (env !== undefined && !isObj(env)) throw new SetupError(`setup.grant.tablets[${i}].envelope: {present, intact}`);
    const envelope = isObj(env) ? { present: !!env.present, intact: !!env.present && env.intact !== false } : { present: false, intact: false };
    const condition = (["intact", "damaged", "broken"].includes(String(raw.condition)) ? raw.condition : "intact") as TabletSpec["condition"];
    const spec: TabletSpec = {
      template: tpl,
      slots: fillSlots(ctx, tpl, (raw.slots as TabletSpec["slots"]) ?? {}, { a: "player", b, witnesses: w, amount: 180 }),
      date: (raw.date as TabletSpec["date"]) ?? tabletDate(ctx),
      holder: String(raw.holder ?? "player"),
      kept: (["carried", "house", "chapel", "person"].includes(String(raw.kept)) ? raw.kept : "carried") as TabletSpec["kept"],
      ...(raw.at !== undefined ? { at: String(raw.at) } : {}),
      envelope, condition,
      ...(raw.count !== undefined ? { count: int(raw.count, "grant.tablets.count", 1) } : {}),
      sealed_by: (raw.sealed_by as TabletSpec["sealed_by"]) ?? [b],
      witnesses: (raw.witnesses as string[]) ?? w,
    };
    try {
      writeTablets(ctx.idx, s, spec, { name: s.player.name, name_signs: s.player.name_signs });
    } catch (e) {
      throw new SetupError(`setup.grant.tablets[${i}]: ${(e as Error).message}`);
    }
  });
}

/** grant.loans (§2.1): loans the player has already made this month, in a given status. */
function grantLoans(ctx: Ctx, list: unknown): void {
  if (list === undefined) return;
  if (!Array.isArray(list)) throw new SetupError("setup.grant.loans must be a list");
  list.forEach((raw, i) => {
    if (!isObj(raw)) throw new SetupError(`setup.grant.loans[${i}]: an object`);
    const debtor = String(raw.debtor);
    if (!ctx.idx.people.has(debtor)) throw new SetupError(`setup.grant.loans[${i}]: unknown person ${debtor}`);
    const kind = String(raw.kind ?? "silver");
    if (kind !== "silver" && kind !== "barley") throw new SetupError(`setup.grant.loans[${i}].kind: silver or barley`);
    const status = String(raw.status ?? "open");
    if (!["open", "due", "defaulted"].includes(status)) throw new SetupError(`setup.grant.loans[${i}].status: open, due or defaulted`);
    const loan_type = String(raw.loan_type ?? (kind === "silver" ? "hubullum" : "qiptum"));
    try {
      grantLoan(ctx, { debtor, kind, amount: int(raw.amount, `grant.loans[${i}].amount`, 1), loan_type, status, pledge: raw.pledge } as LoanGrant);
    } catch (e) {
      throw new SetupError(`setup.grant.loans[${i}]: ${(e as Error).message}`);
    }
  });
}

function addCase(ctx: Ctx, raw: unknown): void {
  if (!isObj(raw)) throw new SetupError("setup.cases[]: an object");
  const against = String(raw.against);
  if (!ctx.idx.people.has(against)) throw new SetupError(`setup.cases[]: unknown person ${against}`);
  const claim = isObj(raw.claim) ? raw.claim : {};
  const kind = String(claim.kind ?? "silver");
  const grains = claim.grains === undefined ? null : int(claim.grains, "cases.claim.grains");
  const stage = String(raw.stage ?? "filed");
  if (stage !== "filed" && stage !== "oath_ordered") throw new SetupError("setup.cases[].stage: filed or oath_ordered");
  const swearer = String(raw.swearer ?? "player");
  const statementTrue = raw.statement_true !== false;
  // the player is the claimant against `against`; the swearer's statement is true or false as given
  const swearsClaim = swearer === "player";
  const c = openCase(ctx, { claimant: "player", defendant: against, kind, grains, statement_true: swearsClaim ? statementTrue : !statementTrue });
  if (stage === "oath_ordered") {
    c.stage = "oath_ordered";
    c.oath_to = swearsClaim ? "player" : against;
    c.statement = statementFor(c, swearsClaim ? "claimant" : "defendant");
  }
}
