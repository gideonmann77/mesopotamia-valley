// A townsperson's request as a clear choice (docs/client/README.md §5.4, engine §24.5): what he
// asks, in a few words of what it involves, then "Not now". It is answered with `answer_hook`
// (take or refuse); a loan request opens the credit panel filled in instead. Request kinds are an
// open set: a kind this client does not know is still offered, in general words. Pure.

import type { ActionRequest, GameReply } from "../api.ts";
import { formatSilver } from "../text/format.ts";
import type { Choice } from "./dialogue.ts";
import { tracer } from "../trace.ts";

export interface Hook { id: string; kind: string; grains: number | null; good: string | null; target: string | null;
  /** the hook's own words for the choice and the goal (engine §24.5.3), "" when it has none */
  label?: string; goal?: string; place?: string | null; qty?: number | null;
  /** what he gives when it is done (engine §24.6) */
  favour?: string | null; reward_grains?: number | null; reward_goods?: { good: string; qty: number } | null }

/** The favour a request earns, in the person's terms (§5.4 request card). */
export function favourWords(kind: string, sex: "m" | "f"): string {
  const he = sex === "f" ? "she" : "he", his = sex === "f" ? "her" : "his";
  switch (kind) {
    case "price": return `${he} will see you get a better price`;
    case "job": return `${he} will put work your way`;
    case "door": return `${he} will speak for you to ${his} people`;
    case "warning": return `${he} will tell you what ${he} hears`;
    case "witness": return `${he} will stand witness for you`;
    case "reading": return `${he} will have a tablet read for you, free`;
    case "goods": return `${he} will owe you something`;
    default: return `${his} thanks`;
  }
}

const plural = (name: string, n: number) => (n === 1 ? name.toLowerCase() : `${n} ${name.toLowerCase().replace(/(?<![sh])$/, "s")}`);

/** §5.4 the request card: what, what it costs or risks, what is offered in return, and where. */
export function requestCard(h: Hook, person: string, nameOf: (id: string) => string, sex: "m" | "f"): { what: string; cost: string; reward: string; where: string | null } {
  const t = h.target && h.target !== person ? nameOf(h.target) : null;
  const silver = h.grains ? formatSilver(h.grains) : null;
  const goods = h.good ? plural(nameOf(h.good), h.qty ?? 1) : null;
  const his = sex === "f" ? "her" : "his";
  const cost = (() => {
    switch (h.kind) {
      case "loan": return `your silver: ${silver ?? "a sum"}, lent before a scribe and witnesses`;
      case "redeem": return `your silver: ${silver ?? "the sum"}${t ? ` to ${t}` : ""}`;
      case "give": return silver ? `${silver} of your silver` : goods ? `${goods} from what you carry` : "something of yours";
      case "trade": return "goods for silver, at the market's price";
      // engine §24.5.6: an escort without a fee costs the walk; a hire's price comes with the view
      case "hire": return silver ? `${silver} of your silver` : "nothing but your word";
      case "escort": return silver ? `${silver} of your silver` : "the walk there with him; no silver";
      case "work": return `${h.qty && h.qty > 1 ? `${h.qty} watches` : "a watch"} of your time`;
      case "shelter": return t ? "if he is found in your house, you answer for it" : "it stays in your house; if it is found or lost, you answer for it";
      case "deliver": return "you carry it; if you lose it, it is held against you";
      case "bring": return goods ? `${goods}, fetched or bought` : "the thing asked, fetched or bought";
      case "persuade": return "your words; he may not be moved";
      case "report": return "some will thank you for it, some will not";
      default: return "nothing but your word";
    }
  })();
  const reward = h.reward_grains ? formatSilver(h.reward_grains).replace(/^(\d+) grains?$/, "$1 grains of silver")
    : h.reward_goods ? plural(nameOf(h.reward_goods.good), h.reward_goods.qty)
    : h.favour ? favourWords(h.favour, sex) : `${his} thanks`;
  const where = h.place ? nameOf(h.place) : t;
  return { what: h.goal?.trim() || h.label?.trim() || "What he asks.", cost, reward, where };
}

/** The words of the choice that takes the request: the label and what it involves. */
export function requestInvolves(h: Hook, person: string, nameOf: (id: string) => string, sex: "m" | "f", targetSex: "m" | "f" = "m"): { label: string; hint: string; refuse: string } {
  const him = sex === "f" ? "her" : "him";
  const he = sex === "f" ? "she" : "he";
  const t = h.target && h.target !== person ? nameOf(h.target) : null;
  const silver = h.grains ? formatSilver(h.grains) : null;
  const base = involves(h, t, silver, him, he, nameOf, targetSex);
  // the hook's own words, when it has them, are the choice (engine §24.5.3)
  // (a report's two ways are both answers, so it keeps its own pair; a loan opens a form: "…")
  const own = h.label?.trim();
  if (own && h.kind !== "report") {
    const yes = /^yes\b/i.test(own) ? own : `Yes, ${own.charAt(0).toLowerCase()}${own.slice(1)}`;
    return { ...base, label: h.kind === "loan" ? `${yes.replace(/[.…]+$/, "")}…` : yes };
  }
  return base;
}

function involves(h: Hook, t: string | null, silver: string | null, him: string, he: string, nameOf: (id: string) => string, targetSex: "m" | "f"): { label: string; hint: string; refuse: string } {
  const place = h.place ? nameOf(h.place) : null;
  const goods = h.good ? `${h.qty ? `${h.qty} ` : ""}${nameOf(h.good)}` : null;
  switch (h.kind) {
    case "loan": return { label: `Lend ${t ?? him} ${silver ?? "silver"}…`, hint: "opens the loan, filled in; a scribe writes the tablet", refuse: "Not now" };
    case "trade": return { label: "Yes, strike the bargain", hint: silver ? `the goods change hands for ${silver}` : "the goods change hands", refuse: "Not now" };
    case "errand": return { label: `Yes, carry word to ${t ?? "the one he names"}`, hint: `find ${t ?? "them"} and speak with them; ${he} will remember it`, refuse: "Not now" };
    case "find": return { label: `Yes, look for ${t ?? "the one he names"}`, hint: `find ${t ?? "them"} and speak with ${t ? (targetSex === "f" ? "her" : "him") : "them"}, then come back to ${him}`, refuse: "Not now" };
    case "witness": return { label: `Yes, stand witness for ${him}`, hint: "stand witness now, before the others", refuse: "Not now" };
    case "quarrel": return { label: `Yes, speak for ${him}`, hint: `speak for ${him} before the elders or judges when they next sit`, refuse: "Not now" };
    case "report": return { label: "Tell those who should know", hint: "some will thank you for it, some will not", refuse: "Keep it to yourself" };
    case "redeem": return { label: `Yes, pay ${silver ?? "the silver"}${t ? ` to ${t}` : ""}`, hint: `paid now, from your own silver, to set it free`, refuse: "Not now" };
    case "rite": return { label: "Yes, come to the rite", hint: "be there when it is held", refuse: "Not now" };
    case "give": return { label: `Yes, give ${goods ?? silver ?? "what is asked"}${t ? ` to ${t}` : ""}`, hint: "from what you carry, now", refuse: "Not now" };
    case "bring": return { label: `Yes, bring ${goods ?? "what is asked"}${place ? ` to ${place}` : ` to ${him}`}`, hint: "fetch it and bring it; you are thanked when it comes", refuse: "Not now" };
    case "deliver": return { label: `Yes, take it${t ? ` to ${t}` : place ? ` to ${place}` : " where it must go"}`, hint: `carry it for ${him} and hand it over`, refuse: "Not now" };
    case "read": return { label: `Yes, read it for ${him}`, hint: "read the tablet aloud before witnesses (or have it read)", refuse: "Not now" };
    case "hire": return { label: `Yes, hire for ${him}`, hint: "pay for the hands or the service asked", refuse: "Not now" };
    case "persuade": return { label: `Yes, talk ${t ? `to ${t}` : "them round"}`, hint: `speak with ${t ?? "them"} and bring them round; what you know may help`, refuse: "Not now" };
    case "cite": return { label: "Yes, tell what you know", hint: "a thing you have heard or read, told where it counts", refuse: "Not now" };
    case "shelter": return { label: `Yes, keep it safe for ${him}`, hint: "it stays with you a while; there may be risk in it", refuse: "Not now" };
    case "vouch": return { label: `Yes, vouch for ${him}${t ? ` before ${t}` : ""}`, hint: t ? `speak for ${him} to ${t}` : `speak for ${him} when the elders or judges next sit`, refuse: "Not now" };
    case "escort": return { label: `Yes, go with ${him}${place ? ` to ${place}` : ""}`, hint: `walk with ${him} there`, refuse: "Not now" };
    case "work": return { label: `Yes, work for ${him}${h.qty ? ` ${h.qty} watch${h.qty === 1 ? "" : "es"}` : ""}`, hint: silver ? `paid ${silver}` : `${he} will remember it`, refuse: "Not now" };
    default: return { label: `Yes, do what ${he} asks`, hint: `you give ${him} your word; ${he} will remember it`, refuse: "Not now" };
  }
}

export interface RequestEnv {
  send(a: ActionRequest, panel?: string): Promise<GameReply | null>;
  open(panel: string, params?: unknown): void;
}

/** The two choices of an open request: take it (or open the loan) and refuse it. */
export function requestChoices(h: Hook, person: string, nameOf: (id: string) => string, sex: "m" | "f", env: RequestEnv, targetSex: "m" | "f" = "m"): Choice[] {
  const w = requestInvolves(h, person, nameOf, sex, targetSex);
  tracer.person("request_seen", person, { hook: h.id, kind: h.kind });
  const answer = (choice: "take" | "refuse") => async () => {
    tracer.person(choice === "take" ? "request_taken" : "request_refused", person, { hook: h.id });
    try { await env.send({ type: "answer_hook", params: { hook: h.id, choice } }, "dialogue"); } catch { /* shown inline, in plain words (errors.ts) */ }
  };
  const yes: Choice = h.kind === "loan"
    ? { label: w.label, id: "talk-request-yes", hint: w.hint, run: () => { tracer.person("request_taken", person, { hook: h.id, via: "credit" }); env.open("credit", { person: h.target ?? person, mode: "lend", amount: h.grains ?? 180 }); } }
    : { label: w.label, id: "talk-request-yes", hint: w.hint, run: answer("take") };
  yes.card = requestCard(h, person, nameOf, sex);
  return [yes, { label: w.refuse, id: "talk-request-no", hint: h.kind === "report" ? "say nothing of it" : "refuse; it is not held against you", run: answer("refuse") }];
}
