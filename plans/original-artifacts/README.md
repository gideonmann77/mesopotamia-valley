# The originals: artifacts behind the game's citations

## Plan

The operator asked for pointers to the original artifacts behind the game's citations
(photographs and translations where they can be had, otherwise the full text), reached through
the existing "From the record" popovers, which keep their look and place.

Changes:

- **Spec** (docs is the source of truth): new `docs/world/artifacts.md` (kinds, ids, how the notes
  are read, rights classes, statuses, citation keys, wrong citations, translations left out,
  spoilers, further links, real examples, notes per original, group-row descriptions,
  corrections required in other world files); engine §3 table row, §3.17 (bundle `artifacts`,
  `artifact_index`), §3.18 check 12, §3.19 class `transliteration`, §3.22 `artifacts.json`,
  §17.1 `GET /api/games/{id}/originals`, §17.5 leak, §2 `play originals`; client §5.0 rule 3
  and 4, §5.6 real example, §5.9 "The originals", §5.13 ending, new §5.14 artifact view, §11
  modules, §12 shots 59–72; `tools/content/README.md`.
- **Converter** `tools/content/artifacts-convert.ts` + `artifacts-lib.ts`: parses both research
  notes and `var/artifacts-staging/*/rights.txt` by structure, moves texts unchanged, copies only
  allowed-class pictures (sips, ≤1600 px, 160 px thumbs), writes `CREDITS.md`, fails loudly.
- **Content**: schema `artifacts.schema.json`, type `engine/types/artifact.ts`, optional load in
  `loader.ts`, bundle + index (`content/artifact-index.ts`, `content/cite-keys.ts`), check 12
  (`content/artifact-check.ts`), texts class.
- **Server/CLI**: originals route, `bin/ur play originals ID`.
- **Client**: `ui/artifact-model.ts` (pure), `ui/artifact.ts` (popover control, view, codex
  list), small hooks in `record.ts`, `badge.ts`, `main.ts`, `shots.ts`, `panels/codex.ts`,
  `panels/tablet.ts`, and a thing id on the marks of `dialogue.ts`, `people.ts`, `place.ts`,
  `trade.ts`, `codex.ts`; styles appended at the end of `styles/panels.css`.

Verification: unit tests (`tests/back-to-ur/content/artifacts*.test.ts`, `cite-keys.test.ts`,
`server/originals.test.ts`, `web/artifact-model.test.ts`), playtests `41-originals`,
`42-originals-viewports`, screenshots 59–72.

**Validation workflows**: `docs/world/world.validation.md` steps 12–13 and
`docs/client/client.validation.md` step 51 (new), plus the gates (`npm test`, `npm run
typecheck`, `bin/ur check-content`, `bin/ur texts --check`).

## Summary

**Outcome.** Completed. 329 originals (tablet 69, letter 33, law 180 = 6 collections + 174
paragraphs, inscription 13, object 20, excavation record 10, sign 4); 77 pictures copied for 43
originals (30.4 MB), Penn Museum's six staged photographs left as links. Renderings: published
135, working 6, summary 74, none 114 (transliteration only, or links only); 207
transliterations; 10 law correction notes; one spoiler (UET 5 868).

**Issues encountered.**
- Most source lines are a shared summary ("Published studies of Ur in 1740, summarised for the
  game"), so keying the notes' "used by" links by source line spread one thing's originals to
  dozens of others. Fixed by keying them by the thing's id (`#<id>` index entries, `data-thing`
  on the person, place, good and codex marks).
- "The Laws of Hammurabi §265" (capital T) was not read as a citation; fixed in `cite-keys.ts`.
- Many law citations name paragraphs the notes do not give; they now lead to the collection.
- Some moved texts carry the notes' own working words (e.g. "per research notes"), moved
  unchanged by rule; sentences naming project files or game ids are left out of "unknown" and
  "physical" (documented in artifacts.md).

**Gaps found.** Corrections in other world files (wrong AbB 12 citations and disputed dates)
filed as #73 and listed at the end of `docs/world/artifacts.md`.

**Decisions.** The artifact view is an overlay owned by `ui/artifact.ts` (not a host panel), so a
conversation under it stays open; the sign-gloss card inside it shows the sign's source as text
rather than a nested record mark; the law correction note is set between two fine rules with a
small-caps label (no accent border).

**Validation results.** See `validation-results.md`: all steps pass.
