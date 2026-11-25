# World content — Validation Workflow

This workflow confirms that the world content in this directory renders into valid
game content and reads correctly in the running game: every reference resolves,
every sign name is real Unicode, nothing hidden reaches the browser, and a sample of
entries says what its sources say. It uses only commands that ship with the project
(`bin/ur …`) and a browser. The end-to-end workflow is
[`../client/client.validation.md`](../client/client.validation.md).

## Preconditions

- Run from the repository root with Node.js 22; `npm install` has been run once (the
  setup in `src/README.md`).
- Port 8742 is free; `/tmp/ur-world` does not exist yet.
- Steps 4–9 need two terminals: A runs the server, B the other commands.

## Steps

1. **Content checks.** Run `bin/ur check-content`.
   - *Expected:* exit 0; the last line reads
     `checked <F> files, <N> entities: 0 errors, <W> warnings` with F ≥ 15. Read each
     `WARN` line: the only acceptable warnings are engine triggers with no lesson
     (silent by operator ruling). A barley-anchor warning is a failure.

2. **Per-check counts.** Run `bin/ur check-content --json`.
   - *Expected:* exit 0. In `checks`, every entry has `errors` 0, and `checked` is
     greater than 0 for `references`, `unicode` (at least 75), `maps` (6),
     `schedules` (at least 46), `templates` (at least 15), `jobs` (equal to
     `counts.jobs`, 32) and `coverage`.

3. **Counts match this directory.** In the same JSON, compare the entity counts per
   kind (`counts`) with the Files table in [`README.md`](README.md). The JSON is the
   source: when a world file gains or loses entries, the table and this list are
   updated from `bin/ur check-content --json`, never the other way round.
   - *Expected:* 6 districts, 55 places, 46 people, 20 months, 75 signs, 16 tablet
     templates, 32 jobs (20 commissions and 12 errands), 144 codex entries, 45 laws,
     12 remedies, 28 lessons, 167 townspeople and 253 spots. A different number in the
     JSON from this list means a table was not rendered, an id was dropped, or the
     list is stale (then update it and the Files table from the JSON).

4. **Start a server (terminal A).** Run
   `bin/ur serve --port 8742 --data-dir /tmp/ur-world`.
   - *Expected:* `listening on http://127.0.0.1:8742`.

5. **Nothing hidden in the bundle (terminal B).** Run
   `bin/ur play --url http://127.0.0.1:8742 content --raw` and read the output.
   - *Expected:* no person carries `traits`, `household`, `secrets` or `schedule`; no
     job, rumour, report or event appears; tablet templates appear only under
     `templates` as `id`, `kind`, `loan_type` and `slots` (no lines, no text; engine §4); no remedy carries
     `domain`; no month carries `documented`; there is no codex entry
     `codex.who_ended_city`, `codex.why_abandoned`, `codex.ningal_rota`,
     `codex.burned_chapel` or `codex.coda`, and no codex text mentions the city being
     abandoned. Sign entries carry only `id`, `glyph`, `tier`, `order`. Townspeople
     carry only their public fields (`id`, `name`, `meaning`, `sex`, `class`, `role`,
     `title`, `home`, `district`, `faction`, `looks`, `public`, `mark`, `source`):
     no `beats`, `says`, `at_end`, `voice`, `ties`, `knows`, `schedule` or `secrets`.

6. **The opening reads right (browser).** Open `http://127.0.0.1:8742`, start a New
   game with the default name, and play the opening of client §7 to the first sale.
   - *Expected:* `lesson.kings_tablet` and `lesson.weigh_silver` are spoken by
     Ipiq-Marduk, `lesson.buy_bread_beer` by Bēltāni at the quay booths,
     `lesson.first_sale` by Sîn-rēmēni at the landing steps; the top strip shows
     5,760 grains of silver less the toll (36 grains) before the purchase.

7. **Tablets render from the templates.** Open the tablet of the king in the viewer
   (ledger `L`, "Open in the tablet viewer") and turn on the reading toggle (`T`).
   - *Expected:* only its envelope line shows, and no sign on it is known yet: the
     toggle shows "You cannot read this yet"; KIŠIB and the other words without a
     learnable sign (the deferred signs, `tablets.md`) are drawn as plain wedge groups,
     never as a font glyph, and focus on one says "signs this game does not draw";
     the one learnable sign, ÌR, is drawn from the cuneiform font and focus says "a
     sign you cannot read"; no character renders as a missing-glyph box.
   Then at the school in the morning, take a lesson from Awīl-ilim on that tablet
   (place card "Take a lesson", action `tutor`), and open it again with `T` on.
   - *Expected:* the event "You learn the sign arad / ìr ..."; the envelope line now
     shows its transliteration with KIŠIB in the transliteration only (still wedge
     groups on the clay), "ÌR Sa-am-su-i-lu-na", and the translation "Seal of a royal
     official, servant of Samsu-iluna."; Codex → Learned lists the sign. (Played by
     `bin/ur playtest learning-signs`.)

8. **Evidence on panels.** Open the codex (`C`) and read `codex.weighing_silver`,
   `codex.evidence_marks` and `codex.calendar_simplified` (both unlocked at the start); open the person card of
   Ipiq-Marduk and the place info of the Hendursag chapel.
   - *Expected:* each shows exactly one record mark (client §5.0: a small tablet glyph, solid,
    half or outline, its meaning on hover or focus) and a "From the record" source line; the
     calendar entry states the days 1, 8, 15 and 22, no intercalary month, the edict
     on 1/III/Si 8 and about twenty months; Ipiq-Marduk is marked invented; the chapel
     is marked attested.

9. **A sample agrees with the reports.** For three of the entries read in step 8,
   open the report section their source line names (`reports/…`) and find the
   claim.
   - *Expected:* each claim marked attested is found in the named report with the
     same figure or wording (for example the shekel of about 8.4 g in R1740). Stop the server in terminal A.

10. **The townspeople convert and read right.** Run
    `npx tsx tools/content/townspeople-convert.ts`, then `bin/ur check-content` and
    `bin/ur texts --check`.
    - *Expected:* the converter prints `townspeople.json: 167 people, <B> beats;
      spots.json: <S> spots` with B ≥ 4 × 167 and its hooks and changes by kind, and
      stops on nothing; `check-content` still has 0 errors (the `townspeople` check
      included); `texts --check` reports 0 findings.

11. **A sample of the town agrees with its file.** Run
    `bin/ur people --person person.ilum_malik` and open his entry in
    `docs/world/townspeople-quay-fields.md`.
    - *Expected:* his hours, ties, every beat's dates, situation and three lines, his
      request and his end match the entry (ids as names, bracketed asides gone). His
      source line names the people of Ur known from their tablets, in plain words (no
      `N:` short form, no "research notes"). Repeat for one person of
      `townspeople-old-quarter.md` and one of `townspeople-precinct.md`.

12. **The originals convert and check.** Run
    `npx tsx tools/content/artifacts-convert.ts --coverage`, then `bin/ur check-content`
    and `bin/ur texts --check`.
    - *Expected:* the converter stops on nothing and prints the artifacts by kind (every
      kind of `artifacts.md` "Kinds and identifiers" present), the images copied and the
      staged folders left as links (Penn Museum among them), the renderings by status
      (published, working, summary), the spoilers (`artifact.uet5_868` only), and the
      coverage line; `src/back-to-ur/web/artifacts/` is under about 40 MB and its
      `CREDITS.md` lists every picture with its holder, creator, licence, source page and
      credit line. `check-content` has 0 errors, the `artifacts` check included;
      `texts --check` reports 0 findings.

13. **A sample of the originals agrees with the notes.** Run
    `node -e 'const a=require("./src/back-to-ur/content/data/artifacts.json");for(const id of ["artifact.uet5_411","artifact.uet5_81","artifact.lh_116","artifact.abb13_21"])console.log(JSON.stringify(a.find(x=>x.id===id),null,1))'`
    and open the same entries in the two research notes of `research_notes/Original artifacts/`.
    - *Expected:* UET 5 411's transliteration lines and working translation are the
      note's, unchanged, with the status "working"; UET 5 81 has the note's summary
      (status "summary"), no published translation, and a line saying the sources
      disagree about its licence; LH §116 carries King's translation (status "published")
      and the note's correction; AbB 13 21 answers to "AbB 12 21" and carries the visible
      note of `artifacts.md` "Wrong citations". No text is in `docs/world/artifacts.md`
      but identifiers and short descriptions.

## Pass criteria

All thirteen steps pass with no command other than those above and no hand-edited data.
A content problem found in step 9 is filed as an issue against `docs/world/`, not
fixed in `src/`.
