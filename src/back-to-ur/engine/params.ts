// Runtime validation of action params (docs/engine/README.md §17.4). A failure is the
// `bad_params` rejection. Checks shape only (types, ranges, enums, id forms); whether an id
// exists or a precondition holds is the handler's business (unknown_target, not_here, ...).

import type { ActionType } from "./types/actions.ts";

type Check = (v: unknown, path: string) => string | null;

interface Field {
  check: Check;
  optional?: boolean;
}

export interface ParamSpec {
  fields: Record<string, Field>;
  /** cross-field rule, run after the fields pass */
  rule?: (p: Record<string, unknown>) => string | null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const int = (min: number, max = Number.MAX_SAFE_INTEGER): Check => (v, path) => {
  if (typeof v !== "number" || !Number.isSafeInteger(v)) return `${path}: expected an integer`;
  if (v < min) return `${path}: below minimum ${min}`;
  if (v > max) return `${path}: above maximum ${max}`;
  return null;
};
const oneOf = (...xs: (string | number)[]): Check => (v, path) =>
  xs.includes(v as string) ? null : `${path}: not one of ${xs.map((x) => JSON.stringify(x)).join(", ")}`;
const bool: Check = (v, path) => (typeof v === "boolean" ? null : `${path}: expected a boolean`);
/** a content id with one of the given prefixes */
const cid = (...prefixes: string[]): Check => (v, path) =>
  typeof v === "string" && new RegExp(`^(${prefixes.join("|")})\\.[a-z0-9_]{1,47}$`).test(v)
    ? null
    : `${path}: expected a ${prefixes.join(" or ")} id`;
/** an id of a game instance (tablet, lot, job, case, hire) or any content id */
const ref: Check = (v, path) => (typeof v === "string" && /^[a-z0-9_.:-]{1,64}$/.test(v) ? null : `${path}: expected an id`);
const str = (max = 200): Check => (v, path) =>
  typeof v === "string" && v.length > 0 && v.length <= max ? null : `${path}: expected a string of 1–${max} characters`;
const arr = (item: Check, max = 32): Check => (v, path) => {
  if (!Array.isArray(v)) return `${path}: expected an array`;
  if (v.length > max) return `${path}: more than ${max} items`;
  for (let i = 0; i < v.length; i++) {
    const e = item(v[i], `${path}[${i}]`);
    if (e) return e;
  }
  return null;
};
const obj = (spec: ParamSpec): Check => (v, path) => checkObject(spec, v, `${path}.`);
const anyOf = (...checks: Check[]): Check => (v, path) => {
  let first: string | null = null;
  for (const c of checks) {
    const e = c(v, path);
    if (!e) return null;
    first ??= e;
  }
  return first;
};

const req = (check: Check): Field => ({ check });
const opt = (check: Check): Field => ({ check, optional: true });

const PERSON = cid("person");
const GOOD = cid("good", "item");
const PLACE = cid("place");
const HAGGLE = int(0, 2);
const WEIGHTS = oneOf("theirs", "own_true", "own_false");
const DUE: Check = anyOf(oneOf("harvest"), obj({ fields: { month: req(int(1, 12)), year: req(int(1, 99)) } }));
const PLEDGE = obj({ fields: { lot: opt(ref), field: opt(ref), person: opt(PERSON) } });
const credit: ParamSpec = {
  fields: {
    person: req(PERSON), kind: req(oneOf("silver", "barley")), amount: req(int(1)),
    loan_type: req(oneOf("hubullum", "qiptum", "simple", "partnership")), due: req(DUE),
    pledge: opt(PLEDGE), clauses: opt(arr(str(64))), witnesses: opt(arr(PERSON)),
  },
};
const trade: ParamSpec = { fields: { good: req(GOOD), qty: req(int(1)), haggle: req(HAGGLE), weights: req(WEIGHTS) } };
const lotOrTablet: ParamSpec = {
  fields: { lot: opt(ref), tablet: opt(ref), qty: opt(int(1)) },
  rule: (p) => ((p.lot === undefined) === (p.tablet === undefined) ? "needs lot or tablet (one of them)" : null),
};
const FLIGHT_ITEM: Check = (v, path) => {
  if (!isObj(v)) return `${path}: expected an object`;
  if (v.silver !== undefined) return checkObject({ fields: { silver: req(oneOf(true as never)), qty: req(int(1)) } }, v, `${path}.`);
  if (v.lot !== undefined) return checkObject({ fields: { lot: req(ref), qty: opt(int(1)) } }, v, `${path}.`);
  if (v.tablet !== undefined) return checkObject({ fields: { tablet: req(ref) } }, v, `${path}.`);
  if (v.person !== undefined) return checkObject({ fields: { person: req(PERSON) } }, v, `${path}.`);
  return `${path}: expected silver+qty, lot, tablet or person`;
};
const jobOrTablet = (p: Record<string, unknown>) =>
  (p.job === undefined) === (p.tablet === undefined) ? "needs job or tablet (one of them)" : null;
const one = (name: string, check: Check): ParamSpec => ({ fields: { [name]: req(check) } });
const none: ParamSpec = { fields: {} };
const caseOnly = one("case", ref);

export const PARAM_SPECS: Record<ActionType, ParamSpec> = {
  // Time and body
  wait: one("watches", int(1, 5)),
  sleep: none,
  rest: one("watches", int(1, 5)),
  eat: { fields: { good: req(GOOD), lots: req(int(1)) } },
  drink: one("source", anyOf(oneOf("water"), GOOD)),
  wear: one("good", GOOD),
  remove: one("slot", oneOf("garment", "cloak", "amulet")),
  seek_healer: one("place", PLACE),
  repair_house: one("method", oneOf("self", "hire")),
  store: lotOrTablet,
  take: lotOrTablet,
  // Movement and hiring
  travel: { fields: { district: req(cid("district")), mode: opt(oneOf("walk", "boat")) } },
  enter: one("place", PLACE),
  leave: none,
  leave_word: one("place", PLACE),
  approach: one("person", PERSON),
  hire: { fields: { kind: req(str(64)), days: req(int(1, 8)) } },
  dismiss: one("hire", ref),
  rent: { fields: { what: req(oneOf("storage", "room")), months: req(int(1, 3)) } },
  work: one("watches", int(2, 5)),
  // Talk and trade
  talk: {
    fields: {
      person: req(PERSON), topic: req(oneOf("greet", "news", "self", "work", "ask_about", "show_seal", "show_pass")), subject: opt(ref),
    },
    rule: (p) => (p.topic === "ask_about" && p.subject === undefined ? "subject: required for ask_about" : null),
  },
  buy: { fields: { ...trade.fields, eat: opt(bool) } },
  sell: trade,
  check_weights: { fields: { person: opt(PERSON) } },
  give: {
    fields: { person: req(PERSON), silver_grains: opt(int(1)), lot: opt(ref), job: opt(ref) },
    rule: (p) => ([p.silver_grains, p.lot, p.job].filter((x) => x !== undefined).length !== 1 ? "needs silver_grains, lot or job (one of them)" : null),
  },
  // Credit and tablets
  lend: credit,
  borrow: credit,
  collect: one("tablet", ref),
  repay: { fields: { tablet: req(ref), amount: req(int(1)), receipt: opt(bool) } },
  extend: { fields: { tablet: req(ref), months: req(int(1, 6)) } },
  forgive: one("tablet", ref),
  forfeit_pledge: one("tablet", ref),
  set_work: { fields: { person: req(PERSON), level: req(oneOf("none", "light", "hard")) } },
  release: one("person", PERSON),
  read: one("tablet", ref),
  ask_reading: { fields: { tablet: req(ref), person: req(PERSON) } },
  open_envelope: one("tablet", ref),
  break_tablet: one("tablet", ref),
  hide_tablet: one("tablet", ref),
  retrieve_tablet: one("tablet", ref),
  request_certificate: { fields: { tablet_ref: req(ref), witnesses: req(arr(PERSON)) } },
  commission_forgery: {
    fields: {
      person: req(PERSON), template: req(cid("tablet")),
      slots: req((v, path) => {
        if (!isObj(v)) return `${path}: expected an object`;
        for (const [k, x] of Object.entries(v)) {
          if (typeof x !== "string" && !(typeof x === "number" && Number.isSafeInteger(x))) return `${path}.${k}: expected a string or integer`;
        }
        return null;
      }),
    },
  },
  // Literacy
  study: none,
  tutor: { fields: { person: req(PERSON), tablet: req(ref) } },
  // Commissions
  accept_job: one("job", ref),
  decline_job: one("job", ref),
  investigate: {
    fields: {
      job: req(ref), method: req(oneOf("read", "consult_scribe", "ask_witness", "check_date", "visit_debtor", "check_seal", "examine")),
      person: opt(PERSON), target: opt(ref),
    },
    rule: (p) => {
      if ((p.method === "ask_witness" || p.method === "check_seal") && p.person === undefined) return `person: required for ${p.method}`;
      if (p.method === "examine" && p.target === undefined) return "target: required for examine";
      return null;
    },
  },
  demand: one("job", ref),
  seize: { fields: { job: opt(ref), tablet: opt(ref), target: req(oneOf("goods", "person", "field")), item: opt(ref) }, rule: jobOrTablet },
  request_order: { fields: { job: opt(ref), tablet: opt(ref), kind: req(str(64)) }, rule: jobOrTablet },
  search: { fields: { place: req(PLACE), for: req(ref) } },
  return_job: { fields: { job: req(ref), report: req(oneOf("recovered", "void", "false", "failed")) } },
  denounce: { fields: { job: req(ref), person: opt(PERSON) } },
  // Law
  sue: {
    fields: {
      defendant: req(PERSON),
      claim: req(obj({ fields: { kind: req(str(64)), amount: opt(int(1)), tablet: opt(ref) } })),
      venue: req(oneOf("elders", "judges")),
    },
  },
  appear: { fields: { case: req(ref), evidence: req(arr(ref)), witnesses: req(arr(PERSON)) } },
  swear: caseOnly,
  refuse_oath: caseOnly,
  settle: { fields: { case: req(ref), amount_grains: req(int(0)) } },
  accept_offer: caseOnly,
  pay_fine: { fields: { case: req(ref), amount_grains: req(int(1)) } },
  // Rites, combat, ending, meta
  rite: { fields: { remedy: req(cid("remedy")), question: opt(str(400)) } },
  attack: { fields: { person: req(PERSON), weapon: opt(ref) } },
  stance: one("move", oneOf("strike", "guard", "grapple", "flee", "yield", "speak")),
  after_combat: one("choice", oneOf("spare", "kill", "bind", "take_purse")),
  flight_take: one("item", FLIGHT_ITEM),
  flight_leave: one("item", FLIGHT_ITEM),
  flight_hide: one("item", FLIGHT_ITEM),
  flight_ask: one("person", PERSON),
  flight_depart: none,
  ack_lesson: one("lesson", cid("lesson")),
  answer_hook: { fields: { hook: req(cid("hook")), choice: req(oneOf("take", "refuse", "drop")) } },
};

function checkObject(spec: ParamSpec, v: unknown, prefix: string): string | null {
  if (!isObj(v)) return prefix ? `${prefix.slice(0, -1)}: expected an object` : "params must be an object";
  for (const k of Object.keys(v)) if (!(k in spec.fields)) return `${prefix}${k}: unknown param`;
  for (const [k, f] of Object.entries(spec.fields)) {
    if (v[k] === undefined) {
      if (!f.optional) return `${prefix}${k}: required`;
      continue;
    }
    const e = f.check(v[k], `${prefix}${k}`);
    if (e) return e;
  }
  return spec.rule ? spec.rule(v) : null;
}

/** Validate params for an action type; null when valid, else a message for bad_params. */
export function checkParams(type: ActionType, params: unknown): string | null {
  return checkObject(PARAM_SPECS[type], params === undefined ? {} : params, "");
}
