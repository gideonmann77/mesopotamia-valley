// The content bundle for GET /api/content (docs/engine/README.md §3.17): a whitelist projection of
// the public kinds. Spoiler and hidden fields are stripped; every entity loses `note`; sign glyphs
// are the code points resolved from official Unicode names (§3.7).

import type { ContentSet } from "../engine/types/content.ts";
import { buildArtifactIndex } from "./artifact-index.ts";

type Obj = Record<string, unknown>;

/** Copy only the listed keys that are present. */
function pick(o: Obj, keys: string[]): Obj {
  const out: Obj = {};
  for (const k of keys) if (o[k] !== undefined) out[k] = o[k];
  return out;
}

/** Copy all keys except the listed ones (and `note`). */
function omit(o: Obj, keys: string[]): Obj {
  const out: Obj = {};
  for (const [k, v] of Object.entries(o)) if (k !== "note" && !keys.includes(k)) out[k] = v;
  return out;
}

const all = (o: unknown) => omit(o as Obj, []);

export function buildBundle(c: ContentSet): Record<string, unknown> {
  const b = buildPublic(c);
  // §3.22 the originals: the non-spoiler artifacts and the index of the sent source lines
  if (!c.artifacts?.length) return b;
  const arts = c.artifacts.filter((a) => !a.spoiler);
  return { ...b, artifacts: arts.map((a) => omit(a as unknown as Obj, ["used_by"])), artifact_index: buildArtifactIndex(b, arts) };
}

function buildPublic(c: ContentSet): Record<string, unknown> {
  const services = new Map(c.services.map((s) => [s.id, s]));
  const legend: Obj = {};
  for (const [ch, e] of Object.entries(c.legend)) legend[ch] = all(e);
  return {
    districts: c.districts.map(all),
    legend,
    places: c.places.map((p) => ({
      ...pick(p as unknown as Obj, ["id", "name", "district", "kind", "open"]),
      dress: p.dress ?? 0,
      services: {
        fees: p.terms?.fees ?? {},
        kinds: (p.terms?.hire ?? []).flatMap((id) => {
          const s = services.get(id);
          return s ? [{ id: s.id, kind: s.kind, price_grains: s.price_grains ?? null, price_sila: s.price_sila ?? null, per: s.per }] : [];
        }),
      },
      actions: [...p.actions],
      sign: p.sign ?? null,
      ...pick(p as unknown as Obj, ["mark", "source"]),
    })),
    people: c.people.map((p) => ({
      ...pick(p as unknown as Obj, ["id", "name", "sex", "class", "role", "title", "home", "faction"]),
      seal: p.seal ? { formula: p.seal.formula } : null,
      ...pick(p as unknown as Obj, ["public", "mark", "source"]),
    })),
    // §24.6 the townspeople: who they are and how they look, never their beats, end, voice or secrets
    townspeople: (c.townspeople ?? []).map((p) => ({
      ...pick(p as unknown as Obj, ["id", "name", "meaning", "sex", "class", "role", "title", "home", "district", "faction"]),
      looks: { ...p.looks },
      ...pick(p as unknown as Obj, ["public", "mark", "source"]),
    })),
    spots: (c.spots ?? []).map(all),
    goods: c.goods.map((g) => {
      const o = omit(g as unknown as Obj, ["market_depth"]);
      if (g.amulet) o.amulet = {};
      return o;
    }),
    services: c.services.map(all),
    months: c.months.map((m) => omit(m as unknown as Obj, ["documented"])),
    rites: c.rites.map(all),
    year_names: c.year_names.map((y) => pick(y as unknown as Obj, ["id", "king", "year", "text", "mark", "source"])),
    signs: c.signs.map((s) => ({ id: s.id, glyph: c.glyphs[s.id] ?? "", tier: s.tier, order: s.order })),
    codex: c.codex.filter((e) => !e.spoiler).map(all),
    laws: c.laws.map((l) => omit(l as unknown as Obj, ["consequence"])),
    remedies: c.remedies.map((r) => omit(r as unknown as Obj, ["domain"])),
    powers: c.powers.map(all),
    lessons: c.lessons.map(all),
    glossary: Object.fromEntries((c.glossary ?? []).map((g) => [g.term, g.gloss])),
    templates: c.tablet_templates.map((t) => ({ id: t.id, kind: t.kind, loan_type: t.kind === "loan" ? t.loan_type ?? null : null, slots: { ...t.slots } })),
    scenario: { player: { name: c.scenario.player?.name, names_allowed: c.scenario.player?.names_allowed ?? [], names_allowed_meanings: c.scenario.player?.names_allowed_meanings ?? {} }, household_people: c.scenario.household ?? [] },
  };
}
