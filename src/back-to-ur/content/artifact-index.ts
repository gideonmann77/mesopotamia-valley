// Reaching an artifact (docs/engine/README.md §3.22; docs/world/artifacts.md "Citation keys"):
// which originals a source line leads to, the bundle's index of source lines, the popover's control
// (docs/client/README.md §5.14) and the coverage report. Pure: shared by the server and the client.

import { citeKeys } from "./cite-keys.ts";
import type { Artifact } from "../engine/types/artifact.ts";

type Lite = Pick<Artifact, "id" | "cites" | "phrases" | "spoiler"> & Partial<Artifact>;

/** The artifacts a source line names by citation key or named work (spoilers only when asked). */
export function artifactsForSource<T extends Lite>(source: string, arts: readonly T[], opts: { spoilers?: boolean } = {}): T[] {
  if (!source) return [];
  const keys = new Set(citeKeys(source));
  const ok = (a: T) => opts.spoilers || !a.spoiler;
  const found = arts.filter((a) => ok(a) && (a.cites.some((k) => keys.has(k)) || a.phrases.some((p) => source.includes(p))));
  // a law paragraph with no original of its own leads to its collection (world artifacts.md "Citation keys")
  for (const k of keys) {
    const law = /^(LH|LE|LU|LI|AṢ) \d+$/.exec(k)?.[1];
    if (!law || [...keys].some((j) => j.startsWith(`${law} `) && arts.some((a) => a.cites.includes(j)))) continue;
    const part = arts.find((a) => a.part_of && a.cites.some((c) => c.startsWith(`${law} `)))?.part_of;
    const coll = part ? arts.find((a) => a.id === part && ok(a)) : undefined;
    if (coll && !found.includes(coll)) found.push(coll);
  }
  return arts.filter((a) => found.includes(a));
}

/** Every `{id, source}` object in a bundle-like tree. */
function sourced(tree: unknown, out: { id: string; source: string; mark?: string }[] = []) {
  if (Array.isArray(tree)) for (const x of tree) sourced(x, out);
  else if (tree && typeof tree === "object") {
    const o = tree as Record<string, unknown>;
    if (typeof o.id === "string" && typeof o.source === "string") out.push({ id: o.id, source: o.source, mark: typeof o.mark === "string" ? o.mark : undefined });
    for (const [k, v] of Object.entries(o)) if (k !== "artifacts" && v && typeof v === "object") sourced(v, out);
  }
  return out;
}

/** source line → artifact ids, for every sourced thing of `tree` (engine §3.17 `artifact_index`). */
export function buildArtifactIndex(tree: unknown, arts: readonly Artifact[], opts: { spoilers?: boolean } = {}): Record<string, string[]> {
  const idx: Record<string, string[]> = {};
  const things = sourced(tree);
  // what the notes name for one thing (used_by) leads there only from a source line of its own
  const owners = new Map<string, Set<string>>();
  for (const t of things) owners.set(t.source, (owners.get(t.source) ?? new Set()).add(t.id));
  for (const t of things) {
    const ids = new Set(artifactsForSource(t.source, arts, opts).map((a) => a.id));
    const named = arts.filter((a) => (opts.spoilers || !a.spoiler) && a.used_by.includes(t.id)).map((a) => a.id);
    if (owners.get(t.source)!.size === 1) for (const id of named) ids.add(id);
    // "#<thing id>": what the notes name for that thing, reached from its own mark (client §5.14)
    else if (named.length) idx[`#${t.id}`] = named;
    if (!ids.size) continue;
    const prev = idx[t.source] ?? [];
    idx[t.source] = arts.filter((a) => ids.has(a.id) || prev.includes(a.id)).map((a) => a.id);
  }
  return idx;
}

/** The originals behind a source line (and the marked thing's id): the index's entries, and its keys and named works. */
export function originalsOf<T extends Lite>(source: string | null | undefined, arts: readonly T[], index: Record<string, string[]>, thing?: string | null): T[] {
  if (!source) return [];
  const ids = new Set([...(index[source] ?? []), ...(thing ? index[`#${thing}`] ?? [] : [])]);
  for (const a of artifactsForSource(source, arts)) ids.add(a.id);
  return arts.filter((a) => ids.has(a.id));
}

const hasText = (a: Partial<Artifact>) => !!(a.texts?.translit || a.texts?.rendering);
/** The pictures an artifact shows: its own, or its collection's. */
export function imagesOf<T extends Lite>(a: T, arts: readonly T[]): NonNullable<T["images"]> {
  if (a.images?.length) return a.images as NonNullable<T["images"]>;
  const p = a.part_of ? arts.find((x) => x.id === a.part_of) : undefined;
  return (p?.images ?? []) as NonNullable<T["images"]>;
}

/** The popover's one control (client §5.14), or null when nothing leads anywhere. */
export function controlFor<T extends Lite>(found: readonly T[], _arts: readonly T[]): { label: string; thumb: string | null } | null {
  if (!found.length) return null;
  const n = found.length;
  const many = (one: string, more: string) => (n > 1 ? `${more} (${n})` : one);
  const withImage = found.find((a) => a.images?.length);
  if (withImage) return { label: many("See the original", "See the originals"), thumb: withImage.images![0].thumb };
  if (found.every((a) => a.kind === "law")) return { label: many("The law", "The laws"), thumb: null };
  if (found.some(hasText)) return { label: many("Read the text", "Read the texts"), thumb: null };
  return { label: "Where to find it", thumb: null };
}

/**
 * The coverage of the game's citations (world artifacts.md "Machine data"): of the attested and
 * inferred things with a source line, how many name a citation, reach an artifact, an image, a text;
 * and the most-cited keys that reach none.
 */
export function coverageReport(content: { artifacts?: Artifact[] } & object): string[] {
  const arts = content.artifacts ?? [];
  const every = sourced(Object.fromEntries(Object.entries(content).filter(([k]) => k !== "artifacts")));
  const things = every.filter((t) => t.mark === "attested" || t.mark === "inferred");
  let cited = 0, reach = 0, image = 0, text = 0;
  const missing = new Map<string, number>();
  for (const t of things) {
    const keys = citeKeys(t.source);
    const found = new Set(artifactsForSource(t.source, arts, { spoilers: true }));
    // reached from the source line, or from the thing's own mark by its id
    for (const a of arts) if (a.used_by.includes(t.id)) found.add(a);
    if (keys.length) cited++;
    if (found.size) reach++;
    if ([...found].some((a) => imagesOf(a, arts).length)) image++;
    if ([...found].some(hasText)) text++;
    for (const k of keys) if (!arts.some((a) => a.cites.includes(k))) missing.set(k, (missing.get(k) ?? 0) + 1);
  }
  const top = [...missing].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 15);
  return [
    `coverage: ${things.length} attested or inferred things with a source line; ${cited} name a citation key; ${reach} reach an original, ${image} a picture, ${text} a text`,
    `most-cited keys with no original: ${top.map(([k, n]) => `${k} (${n})`).join(", ") || "none"}`,
  ];
}

/**
 * Engine §17.1 `GET /api/games/{id}/originals`: after the ending, the spoiler artifacts and the index
 * entries that lead to them, for the source lines of the spoiler codex entries and of every sent
 * entity; before it, nothing.
 */
export function originalsAfterEnding(
  c: { artifacts?: Artifact[]; codex: { id: string; source?: string; spoiler?: boolean }[] },
  bundle: Record<string, unknown>,
  ended: boolean,
): { artifacts: Omit<Artifact, "used_by">[]; artifact_index: Record<string, string[]> } {
  const spoilers = (c.artifacts ?? []).filter((a) => a.spoiler);
  if (!ended || !spoilers.length) return { artifacts: [], artifact_index: {} };
  const tree = { ...bundle, artifacts: undefined, artifact_index: undefined, spoiler_codex: c.codex.filter((e) => e.spoiler) };
  return {
    artifacts: spoilers.map(({ used_by: _u, ...a }) => a),
    artifact_index: buildArtifactIndex(tree, spoilers, { spoilers: true }),
  };
}
