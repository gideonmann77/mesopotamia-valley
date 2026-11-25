// Shot mode (§11, §12): `/#g={id}&shot={name}` opens what the shot names, freezes the animation
// clock at t = 10.0 s, hides the cursor and caret, holds full quality, and sets
// `document.body.dataset.shotReady = "1"` when fonts, view and first frame are done. The shot
// names here are the `shot` values of web/shots.json.

import type { Game } from "./game.ts";
import type { PanelHost } from "./panels/host.ts";
import type { Store } from "./store.ts";
import { openRecord } from "./ui/record.ts";
import { allOriginals, openOriginals } from "./ui/artifact.ts";

export const SHOT_T = 10.0;

export interface ShotEnv { game: Game; host: PanelHost; store: Store; setTextSize(v: 100 | 125 | 150): void; openPause(): void }

/** A shot name and its optional content id: "trade:item.bread" (§11 shot mode). */
export function parseShot(shot: string): { name: string; param: string | null } {
  const i = shot.indexOf(":");
  return i < 0 ? { name: shot, param: null } : { name: shot.slice(0, i), param: shot.slice(i + 1) || null };
}

export interface ShotPlan { panel: string; params: Record<string, unknown> | undefined; focus?: string }

const tabNum = (id: string) => Number(id.replace(/^\D+/, "")) || 0;

/** What a panel shot opens (§11 shot mode): `tablet` the newest tablet held, its reading on and a
 * known sign's gloss shown; `envelope` the newest tablet as it is; `trade:{good}`; `rite:{remedy}` that offering's scene, not performed;
 * `codex:{entry}` the codex open on that entry; `dream` the dream scene; `ending:record` the epilogue's last page; any other name that panel. */
export function shotPlan(shot: string, view: { tablets: { id: string }[] } | null): ShotPlan {
  const { name, param } = parseShot(shot);
  switch (name) {
    case "tablet": {
      const newest = [...(view?.tablets ?? [])].sort((a, b) => tabNum(b.id) - tabNum(a.id))[0]?.id;
      return { panel: "tablet", params: { ...(param || newest ? { tablet: param ?? newest } : {}), reading: true }, focus: ".tablet .sign.known" };
    }
    case "envelope": {
      const newest = [...(view?.tablets ?? [])].sort((a, b) => tabNum(b.id) - tabNum(a.id))[0]?.id;
      return { panel: "tablet", params: newest ? { tablet: newest } : undefined };
    }
    case "trade": return { panel: "trade", params: param ? { good: param } : undefined };
    case "person": return { panel: "person", params: param ? { person: param } : undefined };
    case "codex": return { panel: "codex", params: param ? { entry: param } : undefined };
    case "codex-tab": return { panel: "codex", params: param ? { tab: param } : undefined };
    case "rite": return { panel: "rite", params: param ? { scene: "offering", remedy: param } : undefined };
    case "dream": return { panel: "rite", params: { scene: "dream" } };
    case "ending": return { panel: "ending", params: param === "record" ? { stage: "epilogue", page: 999 } : undefined };
    default: return { panel: name, params: undefined };
  }
}

/** Load every face the page declares, so a shot never captures a fallback font (§11). */
export async function loadAllFonts(): Promise<void> {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (!fonts) return;
  await Promise.all([...(fonts as unknown as Iterable<FontFace>)].map((f) => f.load().catch(() => undefined)));
  await fonts.ready;
}

/** Open what a shot names. Unknown names show the street. */
export function openShot(shot: string, env: ShotEnv) {
  const { game, host, store } = env;
  const { name, param } = parseShot(shot);
  const nearestPerson = () => {
    const p = game.player;
    let best: string | null = null, bd = Infinity;
    for (const id of game.peopleIds) {
      const t = game.personTile(id);
      if (!t) continue;
      const d = Math.hypot(t.x - p.tx, t.y - p.ty);
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  };
  const talkTo = () => {
    const id = param ?? store.view?.player.with_person ?? nearestPerson();
    if (id) void game.openDialogue(id);
  };
  switch (name) {
    case "street":
    case "":
      return;
    case "dialogue":
      return talkTo();
    case "dialogue-150":
      env.setTextSize(150);
      return talkTo();
    case "dialogue-record": {
      // §12 `57-record-popover`: the conversation, then the popover of its first record mark
      talkTo();
      const t0 = performance.now();
      const tick = () => {
        const el = document.querySelector<HTMLElement>('.panel[data-panel="dialogue"] button[data-id="record-mark"]');
        if (el) openRecord(el);
        else if (performance.now() - t0 < 4000) requestAnimationFrame(tick);
      };
      return void requestAnimationFrame(tick);
    }
    case "original": {
      // §12 the artifact view (§5.14) over the street, on the named original
      const a = allOriginals().find((x) => x.id === param);
      if (a) openOriginals([a], null);
      return;
    }
    case "learned":
    case "nearby":
    case "pause":
    case "controls":
      if (name === "nearby") return host.open("nearby", { items: () => game.nearbyItems() });
      if (name === "pause") return env.openPause();
      return host.open(name, undefined);
    // the log of what has happened: its book is the game's (§5.0 rule 1)
    case "log": host.open("log", { book: game.log } as never); return;
    default: {
      const plan = shotPlan(shot, store.view);
      if (!host.has(plan.panel)) return;
      host.open(plan.panel, plan.params as never);
      // a gloss card on a known sign, as hover or focus shows it (§12 `20-tablet-read`)
      if (plan.focus) requestAnimationFrame(() => (document.querySelector(plan.focus!) as HTMLElement | null)?.focus());
    }
  }
}
