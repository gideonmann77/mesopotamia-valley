// Dialogue choices (docs/client/README.md §5.0 rules 2, 5, 6; §5.4, §7.1). At most nine numbered
// choices a box, so some open a second list in place with Back (the greeting is the opening, sent
// by `approach`; there is no Greet): And you?, News, Work, Ask about… (what this person can speak
// of, engine §17.4), Show… (my seal, the tablet of the king), Trade (when this
// person keeps the market here), Credit… (Lend, Borrow, Collect, Repay), More… (Give…, Attack…
// with a confirm, Declare a lost tablet void, Commission a forgery — each only when the view
// offers it), Go on your way.

import type { ActionRequest, GameReply, View } from "../api.ts";
import type { Store } from "../store.ts";
import { offered } from "./controls.ts";
import { errandAsk, errandTrade } from "./offers.ts";
import { formatSilver } from "../text/format.ts";
import type { Choice } from "./dialogue.ts";
import { requestChoices } from "./requests.ts";
import { tracer } from "../trace.ts";

export interface TalkEnv {
  store: Store;
  send(a: ActionRequest, panel?: string): Promise<GameReply | null>;
  /** reopen the dialogue band with these choices (text optional) */
  show(choices: Choice[], text?: string): void;
  open(panel: string, params?: unknown): void;
  close(): void;
}

const TOPICS: [string, string][] = [["self", "And you?"], ["news", "Ask for news"], ["work", "Ask about work"]];
const PAGE = 7;
const PASS_CHECKERS = new Set(["toll_inspector", "gatekeeper", "soldier"]);

/**
 * The subjects this person can speak of (engine §17.4, `here.person.subjects`), in the engine's
 * order, with the words the list shows: his commissions, himself, people, places, codex entries.
 */
export function knownSubjects(store: Store, person: string): { id: string; label: string }[] {
  const v = store.view;
  if (!v || v.here.person?.id !== person) return [];
  // engine §17.4.1: the topics in the world's words, as the engine gives them
  const topics = (v.here.person as { topics?: { subject: string; label: string }[] }).topics;
  if (topics) return topics.map((t) => ({ id: t.subject, label: t.label }));
  const self = store.person(person)?.sex === "f" ? "herself" : "himself";
  return (v.here.person.subjects ?? []).map((id) => {
    const job = v.jobs.find((j) => j.id === id);
    if (job) return { id, label: `${job.goal ? "your errand" : "the commission"}: ${job.title}` };
    if (id === person) return { id, label: self };
    const entry = id.startsWith("codex.") ? store.codexEntry(id) : undefined;
    return { id, label: entry ? entry.title : store.nameOf(id) };
  });
}

/** "a, b or c" */
const listWords = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);

/** Whether the person can be spoken with where the player stands (engine §5.4 presence). */
export function presentHere(store: Store, person: string): boolean {
  return !!store.view && presentIn(store.view, person);
}

/** `presentHere` of a view. */
export function presentIn(v: View, person: string): boolean {
  const w = v.district.people.find((x) => x.id === person);
  if (!w) return false;
  // in the street: one waiting at a door, or a townsperson at his spot in the street
  return v.player.place ? w.place === v.player.place && !w.at_door : !!w.spot || w.at_door;
}

/**
 * What it takes to bring a person into reach without moving the player (client §5.3, §5.0 rule 2):
 * nothing when he is present; stepping into or out of an open place (no door), which keeps the
 * player's tile; otherwise he is out of reach and the player only thinks where he is.
 */
export function reachToTalk(v: View, person: string, doorless: (place: string) => boolean, nameOf: (id: string) => string, sex: "m" | "f"):
  { ok: true; steps: ActionRequest[] } | { ok: false; line: string } {
  if (v.player.with_person === person || presentIn(v, person)) return { ok: true, steps: [] };
  const w = v.district.people.find((x) => x.id === person);
  const him = sex === "f" ? "her" : "him";
  if (!w) return { ok: false, line: `${nameOf(person)} is not here.` };
  const here = v.player.place;
  const steps: ActionRequest[] = [];
  const there = w.place && !w.at_door ? w.place : null;
  if (here && here !== there) {
    if (!doorless(here)) return { ok: false, line: `${nameOf(person)} is outside; I would have to go out to ${him}.` };
    steps.push({ type: "leave", params: {} });
  }
  if (there && there !== here) {
    if (!doorless(there)) return { ok: false, line: `${nameOf(person)} is in ${nameOf(there)}; I would have to go in to ${him}.` };
    steps.push({ type: "enter", params: { place: there } });
  }
  return { ok: true, steps };
}

/** The only choice left when the person has gone (engine §17.4 leave-taking). */
export function leaveOnly(env: TalkEnv, person: string): Choice[] {
  return [{ label: "Go on your way", id: "talk-leave", hint: `${env.store.nameOf(person)} has gone`, run: () => env.close() }];
}

export function talkChoices(env: TalkEnv, person: string): Choice[] {
  const { store } = env;
  const v = store.view;
  if (v && !presentHere(store, person)) return leaveOnly(env, person);
  const av = v?.actions_available ?? [];
  const talk = (topic: string, subject?: string) => async () => {
    let r: GameReply | null = null;
    try { r = await env.send({ type: "talk", params: { person, topic, ...(subject ? { subject } : {}) } }, "dialogue"); } catch { /* shown inline */ }
    // §5.4: a request he makes is answered from here, the panel already filled in
    // (a townsperson's request is a hook in the view and comes first in the list itself)
    const d = r?.events?.map((e) => (e.data as { person?: string; request?: string; request_grains?: number; hook?: string } | undefined)).find((x) => x?.person === person && x.request && !x.hook);
    const req = d?.request === "lend" && d.request_grains ? { amount: d.request_grains } : null;
    if (req && presentHere(store, person)) {
      const pr = store.person(person)?.sex === "f" ? "her" : "him";
      env.show([{ label: `Lend ${pr} ${formatSilver(req.amount)}…`, id: "talk-request", hint: "opens the loan, filled in", run: () => env.open("credit", { person, mode: "lend", amount: req.amount }) }, ...talkChoices(env, person)]);
      return;
    }
    // engine §17.4: the watch turned and he took his leave; nothing more can be asked of him here
    if (store.view && !presentHere(store, person)) env.show(leaveOnly(env, person));
  };
  const back: Choice = { label: "Back", id: "talk-back", run: () => env.show(talkChoices(env, person)) };
  // §5.0 rule 6: once this person's free questions of the watch are spent, a question takes a moment, and says so
  const free = v?.here.person?.id === person ? (v.here.person as { free?: number }).free : undefined;
  const costs = free === 0 ? "a while" : undefined;
  const main: Choice[] = TOPICS.map(([t, label]) => ({ label, id: `talk-${t}`, ...(costs ? { hint: costs } : {}), run: t === "self" ? () => { tracer.person("self", person); return talk(t)(); } : talk(t) }));
  // §7.1: an official who checks passes is shown the king's tablet first
  // (a principal official: a townsman who is a soldier checks nobody's pass)
  const checksPasses = PASS_CHECKERS.has(store.person(person)?.role ?? "") && store.content?.people.some((p) => p.id === person) === true;
  const passShown = v?.player.pass_shown === true;
  if (checksPasses && !passShown) main.unshift({ label: `Show ${store.person(person)?.sex === "f" ? "her" : "him"} the tablet of the king — ${store.person(person)?.sex === "f" ? "she" : "he"} asked for it`, id: "talk-show_pass", run: talk("show_pass") });
  // §5.4 what an errand asks to be handed to him, carried, comes first ("Give Amat-Ninsun the bread and beer")
  const hand = (v?.here.verbs ?? []).find((x) => x.verb === "give_errand" && x.ok && x.action?.params.person === person);
  if (hand) main.unshift({ label: hand.label, id: "talk-give_errand", run: async () => { try { await env.send(hand.action as never, "dialogue"); } catch { /* inline */ } env.show(talkChoices(env, person)); } });
  // §5.4 an open errand's sale, with the person who buys it here, comes first ("Sell your tin")
  const sale = v && v.here.person?.id === person && offered(av, "sell") ? errandTrade(v) : null;
  if (sale?.mode === "sell" && v!.jobs.some((j) => !j.status.startsWith("closed") && j.goal?.action === "sell" && j.markers.some((m) => m.person === person && m.now))) {
    main.unshift({ label: `Sell your ${store.nameOf(sale.good).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`, id: "talk-sell_errand", run: () => env.open("trade", { person, mode: "sell", good: sale.good }) });
  }
  // §7.1: what an open errand asks of this person comes first
  const ask = v && offered(av, "give") ? errandAsk(v, person) : null;
  if (ask) main.unshift({ id: "talk-give_ask", label: `Give what ${store.person(person)?.sex === "f" ? "she" : "he"} asks: ${askWords(ask.silver_grains)}`, run: () => env.open("give", { person }) });

  const askPage = (page: number): Choice[] => {
    const subj = knownSubjects(store, person);
    const slice = subj.slice(page * PAGE, page * PAGE + PAGE);
    const out: Choice[] = slice.map((s) => ({ label: s.label, id: `about-${s.id}`, ...(costs ? { hint: costs } : {}), run: talk("ask_about", s.id) }));
    if ((page + 1) * PAGE < subj.length) out.push({ label: "Other things…", id: "talk-ask_more", run: () => env.show(askPage(page + 1)) });
    out.push(back);
    return out;
  };
  // §5.4: a request he has made and the player has not answered comes first, as a clear choice
  const hook = v?.here.person?.id === person ? v.here.person.hook : null;
  if (hook) {
    const sexOf = (id: string) => store.person(id)?.sex ?? "m";
    main.unshift(...requestChoices(hook, person, (id) => store.nameOf(id), sexOf(person), env, hook.target ? sexOf(hook.target) : "m"));
  }
  main.push({ label: "Ask about…", id: "talk-ask_about", run: () => env.show(askPage(0)) });
  main.push({
    label: "Show…",
    id: "talk-show",
    hint: checksPasses || passShown ? "your seal" : "your seal or the tablet of the king",
    run: () => env.show([{ label: "Show my seal", id: "talk-show_seal", run: talk("show_seal") }, ...(checksPasses || passShown ? [] : [{ label: "Show the tablet of the king", id: "talk-show_pass", run: talk("show_pass") }]), back]),
  });
  if (v && v.here.person?.id === person && v.here.market.length && (offered(av, "buy") || offered(av, "sell"))) {
    main.push({ label: "Trade", id: "talk-trade", run: () => env.open("trade", { person }) });
  }
  const creditVerbs = ["lend", "borrow", "collect", "repay"].filter((t) => offered(av, t as never));
  if (creditVerbs.length || v?.credit.some((c) => c.counterparty === person)) {
    main.push({ label: "Credit…", id: "talk-credit", hint: listWords(creditVerbs.length ? creditVerbs : ["collect", "repay"]), run: () => env.open("credit", { person }) });
  }
  const more: Choice[] = [];
  if (offered(av, "give")) more.push({ label: "Give…", id: "talk-give", hint: "give", run: () => env.open("give", { person }) });
  // B15: "More…" holds only what can be done with him here: a certificate where the elders sit,
  // a tablet to order from a man who writes them
  const court = (store.place(v?.player.place ?? "") as { terms?: { court?: { venue?: string } } } | undefined)?.terms?.court;
  if (offered(av, "request_certificate") && court?.venue === "elders") more.push({ label: "Declare a lost tablet void", id: "talk-certificate", hint: "void a lost tablet", run: () => env.open("certificate", { person }) });
  if (offered(av, "commission_forgery") && store.person(person)?.role === "forger") more.push({ label: "Have a tablet written to order", id: "talk-forgery", hint: "order a tablet", run: () => env.open("forgery", { person }) });
  if (offered(av, "attack")) {
    more.push({
      label: "Attack…",
      id: "talk-attack",
      hint: "attack",
      run: () => env.show([
        { label: `Attack ${store.nameOf(person)}: yes`, run: async () => { try { await env.send({ type: "attack", params: { person } }, "dialogue"); } catch { /* inline */ } } },
        { label: "No", run: () => env.show(talkChoices(env, person)) },
      ], `Attack ${store.nameOf(person)}? The fight cannot be taken back.`),
    });
  }
  // never more than nine: the plain topics fold into More… before anything is lost
  for (const label of ["Ask about work", "Ask for news", "Show…"]) {
    if (main.length + (more.length ? 1 : 0) + 1 <= 9) break;
    const i = main.findIndex((c) => c.label === label);
    if (i >= 0) more.unshift(...main.splice(i, 1));
  }
  if (more.length) main.push({ label: "More…", id: "talk-more", hint: listWords(more.slice(0, 2).map((c) => c.hint ?? c.label.replace(/…$/, "").toLowerCase())) + (more.length > 2 ? ", and more" : ""), run: () => env.show([...more.map(({ hint: _h, ...c }) => c), back]) });
  main.push({ label: "Go on your way", id: "talk-leave", hint: ask ? `leave without giving it; ${store.person(person)?.sex === "f" ? "she" : "he"} will still ask` : "end the talk", run: () => env.close() });
  return main;
}

const FIFTHS: Record<number, string> = { 36: "a fifth of a shekel", 72: "two fifths of a shekel", 216: "a shekel and a fifth" };
/** A5: a sum asked, in grains and as the giver says it ("36 grains, a fifth of a shekel"). */
export function askWords(grains: number): string {
  return FIFTHS[grains] ? `${grains} grains, ${FIFTHS[grains]}` : formatSilver(grains);
}
