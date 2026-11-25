// The conversation band (docs/client/README.md §5.0 rule 2, §5.4): portrait at left (96 px, 72 px
// narrow) with the person's appearance as a short caption, name plate with the record mark, role in
// small text, then the transcript — his words from the greeting on, the player's choices in small
// capitals, a tablet shown as a small picture with "Look at it" — scrolling inside the band, the
// newest line at the foot; under it the choices as a numbered list (1-9 select, the arrows move).
// Lists change in place: the band stays open from greeting to leave-taking. Non-modal: the city
// stays live behind it. Nothing in it moves the player or scrolls the page.

import { figureFor, figureSpec } from "../figures/spec.ts";
import { who } from "../townsfolk.ts";
import { portraitSvg } from "../figures/portrait.ts";
import type { Expression } from "../figures/people.ts";
import type { PanelSpec } from "../panels/types.ts";
import { roleWords } from "../text/format.ts";
import { recordMark } from "./record.ts";
import { h } from "./focus.ts";
import { renderTerms } from "./terms-dom.ts";
import { tabletThumbSvg } from "./tablet-render.ts";
import { tracer } from "../trace.ts";

export interface Choice {
  label: string;
  /** a few words on what the choice holds or does, shown beside it and read with it (§5.4) */
  hint?: string;
  /** a stable id for scripts (`data-id`), e.g. "talk-trade" (§11) */
  id?: string;
  run(): void | Promise<void>;
  /** §5.4 a request's card, shown above the choices when the first choice takes a request */
  card?: { what: string; cost: string; reward: string; where: string | null };
}

/** One line of the transcript: his words, the player's choice, a note, or a tablet shown. */
export interface Line { who: "them" | "you" | "note" | "task"; text: string; about?: string[]; tablet?: string }

export interface DialogueParams {
  person: string;
  /** the first words (his greeting, `here.person.says`), or a note shown in place of speech */
  text: string;
  expression?: Expression;
  choices?: Choice[];
  /** shown in place of speech when the person is only seen, not heard */
  description?: boolean;
  /** the main list of choices, worked out again whenever the view changes (a reply can change what is offered) */
  refresh?: () => Choice[];
  /** the transcript so far, kept when the band gives way to another view and comes back (§5.4 "Back") */
  transcript?: Line[];
}

/** What the speech shows when a line arrives (§5.4): the first line after a choice replaces what was
 * said before; a later line of the same reply follows it. Kept for the trace's dialogue words. */
export function speechAfter(current: string, incoming: string, fresh: boolean): string {
  return fresh || !current ? incoming : `${current}\n${incoming}`;
}

/** The appearance as a caption: cut at its first semicolon (§5.4). */
/** §5.4 the short caption under the portrait: the first phrase of his appearance (to the first comma or
 * semicolon), at most 32 characters, cut at a word; the whole appearance is its tooltip and on his card. */
export const captionOf = (appearance: string): string => {
  const first = appearance.split(/[;,.]/)[0].trim();
  // B15: a whole phrase or nothing (never a phrase cut off mid-way)
  return first.length <= 32 ? first : "";
};

/** §5.4 the quiet sub-line under an errand's words. */
export const taskLine = (title: string): string => `New task: ${title}`;

/** Scroll `el` inside its own list so it is wholly in view, never the page (§5.0 rule 2). */
function intoList(list: HTMLElement, el: HTMLElement) {
  const top = el.offsetTop - list.offsetTop, bottom = top + el.offsetHeight;
  if (top < list.scrollTop) list.scrollTop = top;
  else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
}

export const dialoguePanel: PanelSpec<DialogueParams> = {
  id: "dialogue",
  placement: "band",
  modal: false,
  title: (p, store) => store.nameOf(p.person),
  build(ctx, params) {
    const store = ctx.store;
    const person = store.person(params.person);
    // the same figure as on the map (§5.4): from his looks, or his role for a principal
    const w = who(store.content, params.person);
    const live = store.view?.district.people.find((x) => x.id === params.person);
    const spec = w ? figureFor({ ...w, title: live?.title || w.title }, live?.activity ?? w.role) : figureSpec({ id: params.person, role: person?.role ?? "", sex: person?.sex ?? "m", class: person?.class ?? "mushkenum" });
    const portrait = h("div", { class: "portrait" });
    portrait.innerHTML = portraitSvg(spec, params.expression ?? "neutral", `Portrait of ${person?.name ?? params.person}`);
    const appearance = person?.public.appearance ?? w?.public?.appearance ?? "";
    const caption = appearance ? h("p", { class: "portrait-caption", title: appearance, text: captionOf(appearance) }) : null;
    const left = h("div", { class: "portrait-col" }, portrait, caption);
    // the name opens his info card (§5.4)
    const nameBtn = h("button", { type: "button", class: "name person-link", "data-id": `info-${params.person}`, title: "Who is this?", text: person?.name ?? store.nameOf(params.person) });
    nameBtn.onclick = () => { tracer.person("info_card", params.person, { from: "nameplate" }); ctx.open("person", { person: params.person }); };
    const plate = h("div", { class: "nameplate" }, nameBtn);
    // the only record mark of a conversation (§5.0 rule 4)
    const mark = person?.mark ?? w?.mark;
    if (mark) plate.append(recordMark(mark, person?.source ?? w?.source ?? null, "play", false, params.person));
    const role = h("div", { class: "role", text: live?.title || w?.title || (person ? roleWords(person.role) : "") });
    const transcript = h("div", { class: "transcript", "data-id": "transcript", role: "log", "aria-live": "polite" });
    const choices = h("ol", { class: "choices" });
    const right = h("div", { class: "dialogue-main" }, plate, role, transcript, choices);
    const body = h("div", { class: "panel-body dialogue" }, left, right);
    const lines: Line[] = params.transcript ?? (params.transcript = []);
    if (!lines.length && params.text) lines.push({ who: params.description ? "note" : "them", text: params.text });

    const lineEl = (l: Line): HTMLElement => {
      if (l.tablet) {
        const tab = store.view?.tablets.find((t) => t.id === l.tablet);
        const pic = h("span", { class: "tt-pic", "aria-hidden": "true" });
        if (tab) pic.innerHTML = tabletThumbSvg(tab.id, { envelope: tab.physical.envelope.present && tab.physical.envelope.intact, condition: tab.physical.condition, state: tab.state_word });
        const look = h("button", { type: "button", class: "btn small", "data-id": "transcript-tablet", text: "Look at it" });
        const id = l.tablet;
        look.onclick = () => ctx.open("tablet", { tablet: id });
        return h("div", { class: "line tablet-line" }, pic, h("span", { text: l.text }), look);
      }
      if (l.who === "you") return h("p", { class: "line you", text: `You: ${l.text}` });
      // §5.4 an errand given: a quiet sub-line under his words, naming the task
      if (l.who === "task") return h("p", { class: "line task", "data-id": "task-line", text: l.text });
      const p = h("p", { class: l.who === "note" ? "line note" : "line them" });
      p.append(...linkNames(renderTerms(store, l.text), (l.about ?? []).map((id) => [id, store.nameOf(id)] as const), (id) => { tracer.person("info_card", id, { from: "about" }); ctx.open("person", { person: id }); }));
      return p;
    };
    const drawLines = () => {
      // a "Look at it" holding the focus keeps it when a line is added (§6: focus never jumps)
      const held = transcript.contains(document.activeElement) ? [...transcript.querySelectorAll("[data-id=transcript-tablet]")].indexOf(document.activeElement as Element) : -1;
      transcript.replaceChildren(...lines.map(lineEl));
      if (held >= 0) (transcript.querySelectorAll<HTMLElement>("[data-id=transcript-tablet]")[held])?.focus();
      transcript.scrollTop = transcript.scrollHeight;
    };
    const take = (c: Choice) => {
      tracer.rec("choice", { person: params.person, id: c.id ?? null, label: c.label });
      // the player's own words go in the transcript (not the lists' Back, More…, Other things…)
      if (!/…$|^Back$/.test(c.label) && c.id !== "talk-leave") { lines.push({ who: "you", text: c.label }); drawLines(); }
      void c.run();
    };
    const drawChoices = () => {
      const had = choices.contains(document.activeElement) || document.activeElement === document.body;
      choices.replaceChildren();
      right.querySelector(".request-card")?.remove();
      const list = (params.choices ?? []).slice(0, 9);
      tracer.dialogue(params.person, lines.filter((l) => l.who !== "you").map((l) => l.text).slice(-3).join(" "), list);
      list.forEach((c, i) => {
        const b = h("button", { class: "choice", type: "button" }, h("span", { class: "num", text: String(i + 1) }), h("span", { text: c.label }));
        if (c.id) b.dataset.id = c.id;
        if (c.hint) b.append(h("span", { class: "choice-hint", text: ` (${c.hint})` }));
        b.onclick = () => take(c);
        b.onfocus = () => intoList(choices, b);
        choices.append(h("li", {}, b));
      });
      // §5.4 the request card: what, what it costs or risks, what is offered, where
      const card = list[0]?.card;
      if (card) {
        choices.before(h("div", { class: "request-card", "data-id": "request-card" },
          h("p", { class: "rc-what", text: card.what }),
          h("p", { class: "rc-line" }, h("span", { class: "rc-k", text: "It costs or risks: " }), card.cost),
          h("p", { class: "rc-line" }, h("span", { class: "rc-k", text: "In return: " }), card.reward),
          card.where ? h("p", { class: "rc-line" }, h("span", { class: "rc-k", text: "Where: " }), card.where) : null,
        ));
      }
      choices.scrollTop = 0;
      if (had && body.isConnected) (choices.querySelector("button") as HTMLElement | null)?.focus({ preventScroll: true });
      requestAnimationFrame(moreBelow);
    };
    // #57: the choice list scrolls inside the band; a faint fade at its lower edge while more lies below
    const moreBelow = () => {
      choices.classList.toggle("has-more", choices.scrollHeight - choices.scrollTop - choices.clientHeight > 2);
    };
    choices.addEventListener("scroll", moreBelow, { passive: true });
    drawLines();
    drawChoices();
    return {
      body,
      // the first choice, not the name (which opens the info card)
      get initialFocus() { return (choices.querySelector("button") as HTMLElement | null) ?? undefined; },
      update() {
        if (!params.refresh) return;
        params.choices = params.refresh();
        drawChoices();
      },
      // §5.0 rule 2: another list (or a confirm with its words) in place; the transcript stays
      reshow(next) {
        const n = next as DialogueParams;
        if (n.person !== params.person) return false;
        if (n.text && n.text !== params.text && (n.choices ?? []).length) { lines.push({ who: "note", text: n.text }); drawLines(); }
        params.choices = n.choices;
        if (n.refresh) params.refresh = n.refresh;
        n.transcript = lines;
        drawChoices();
        return true;
      },
      // his own words (a `said` from him, a lesson he speaks, his request's course) go in the transcript
      onEvent(e) {
        const d = (e.data ?? {}) as { person?: string; about?: string; tablet?: string; speaker?: string; task?: string };
        // a request carried out by this talk (word given to him for someone else, engine §24.5) is a line of it
        if (e.type === "hook_done" && e.text && (d.person ?? d.speaker) !== params.person) { lines.push({ who: "note", text: e.text }); drawLines(); return true; }
        if ((d.person ?? d.speaker) !== params.person || !e.text) return false;
        const last = lines[lines.length - 1];
        if (!(last && last.text === e.text)) lines.push({ who: "them", text: e.text, ...(d.about ? { about: [d.about] } : {}) });
        if (typeof d.task === "string" && d.task) lines.push({ who: "task", text: taskLine(d.task) });
        if (typeof d.tablet === "string" && store.view?.tablets.some((t) => t.id === d.tablet)) lines.push({ who: "note", text: "The tablet of the king.", tablet: d.tablet });
        drawLines();
        return true;
      },
      onKey(e) {
        const list = (params.choices ?? []).slice(0, 9);
        if ((e.key === "e" || e.key === "E" || ((e.key === "Enter" || e.key === " ") && !(e.target instanceof HTMLButtonElement))) && !list.length) {
          ctx.close();
          e.preventDefault();
          return true;
        }
        if (/^[1-9]$/.test(e.key)) {
          const c = list[Number(e.key) - 1];
          if (c) { take(c); return true; }
        }
        // the arrows move between the choices (§6); walking keys never walk while the band is open
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          const bs = [...choices.querySelectorAll("button")] as HTMLElement[];
          if (!bs.length) return true;
          const i = bs.indexOf(document.activeElement as HTMLElement);
          const j = i < 0 ? 0 : (i + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length;
          bs[j].focus({ preventScroll: true });
          e.preventDefault();
          return true;
        }
        if (/^(ArrowLeft|ArrowRight|w|a|s|d|W|A|S|D)$/.test(e.key)) { e.preventDefault(); return true; }
        return false;
      },
    };
  },
};

/**
 * In the speech's nodes, each mention of a name of `names` becomes a link (§5.4 `about`): a button
 * that opens that person's info card. Other text is left as it is.
 */
export function linkNames(nodes: Node[], names: readonly (readonly [string, string])[], open: (id: string) => void): Node[] {
  if (!names.length) return nodes;
  const out: Node[] = [];
  for (const n of nodes) {
    if (n.nodeType !== 3) { out.push(n); continue; }
    let text = n.textContent ?? "";
    while (text) {
      let best: { i: number; id: string; name: string } | null = null;
      for (const [id, name] of names) {
        const i = text.indexOf(name);
        if (i >= 0 && (!best || i < best.i)) best = { i, id, name };
      }
      if (!best) { out.push(document.createTextNode(text)); break; }
      if (best.i) out.push(document.createTextNode(text.slice(0, best.i)));
      const b = h("button", { type: "button", class: "person-link", "data-id": `info-${best.id}`, text: best.name });
      const id = best.id;
      b.onclick = () => open(id);
      out.push(b);
      text = text.slice(best.i + best.name.length);
    }
  }
  return out;
}
