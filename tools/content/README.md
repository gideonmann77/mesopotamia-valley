# Content converters

Scripts that render the world spec (`docs/world/*.md`, the source of truth) into the engine's
content files (`src/back-to-ur/content/data/*.json`). Run them from the repository root with
`npx tsx`, then validate with `bin/ur check-content`. Never edit the JSON by hand where a script
covers it: change `docs/world/` and re-run.

## Districts, places, people, services, months, year names, scenario

```sh
npx tsx tools/content/places-people-convert.ts            # all seven files
npx tsx tools/content/places-people-convert.ts places     # only the named kinds
bin/ur check-content
```

Reads `districts.md`, `places.md`, `people.md`, `protagonist.md`, `calendar.md`, the services
tables of `goods.md` and the tier-1 table of `signs.md`; writes `districts.json`, `places.json`,
`people.json`, `services.json`, `months.json`, `year_names.json` and `scenario.json`. Helpers are
in `places-people-lib.ts`. The script prints a `NOTE` line for every world value the schema cannot
hold (it is kept in the entity's `note`) and a `WARN` line if a map letter or exit digit is not
where `districts.md` says.

It also renders: each place's door `sign` from places.md's "Door signs" paragraph (it stops on a
kind with no sign); goods limited by "(months VI–VII)" or "at dawn" as `months`/`watches` on the
goods entry; year-bound schedule sentences ("Months VIII–IX of Si 10: absent", "Before 10/X/Si 10:
lodges at …", "Days 8, 22 from month IV of Si 11: … in the morning") as overrides with `from` /
`until`; each month's "Weather" row as `weather_text` (evidence marks removed); and
`player.names_allowed_meanings` from protagonist.md's name table.

## Townspeople and spots

```sh
npx tsx tools/content/townspeople-convert.ts            # writes townspeople.json and spots.json
npx tsx tools/content/townspeople-convert.ts --plain    # also lists the hooks reduced to plain talk
bin/ur check-content && bin/ur texts --check
```

Reads the three district files `townspeople-*.md` (their entries, crossings and spot tables; the
grammar is in `docs/world/townspeople.md` "Machine-readable forms") and writes `townspeople.json`
(engine §3.20) and `spots.json` (§3.21). Parsing helpers are in `townspeople-lib.ts` (tested in
`tests/back-to-ur/content/townspeople_convert.test.ts`). It prints the people, beats and spots
written, the hooks and changes by kind, and stops on an entry, an hours clause or a date it
cannot read. Run `places-people-convert.ts` first when `places.md` or `people.md` change: it
keeps the townspeople out of places' `who` lists.

## Jobs and codex

```sh
npx tsx tools/content/jobs-convert.ts     # jobs.json: 20 commissions + 6 errands
npx tsx tools/content/codex-convert.ts    # codex.json: 144 entries
bin/ur check-content
```

- **`jobs-convert.ts`** reads `jobs.md` (commission sections, the Machine data tables, the
  tutorial errands table), `places.md` (the district of each place, for `available.district`) and
  `laws.md` (law ids: a job's `laws` are the paragraphs its Historical basis and Consequences cite,
  plus the laws whose Game use column names the job). Columns with no schema field (resolutions,
  consequences, extra reward text, where-and-when detail) go to the job's `note`.
  Clue rows come from jobs.md's **Clues** table (method, target, and the all / sound / void /
  false texts; "—" is no text) and the job's tablet slot values and dates from its **Job
  tablets** table (`tablet`, `tablet_date`); "recurs once in Si N" becomes `available.again`.
  The success beat is "{giver} gives you what was promised: " plus the Reward text. The
  script stops if a scripted job has no Clues row, or if the Machine data weights disagree
  with the Variants text.
- **`codex-convert.ts`** reads `codex.md` and the Unlocks column of `lessons.md`. Topic, spoiler
  and unlock follow the Machine data of `codex.md` (read from its prose); an entry named in a
  lesson's Unlocks column unlocks on that lesson's trigger (the first such lesson), otherwise
  `ask`. Bodies are copied verbatim; `source` is the mark line without its bold markers, as `playerSource` renders it.

## Goods, signs, tablet templates, laws, lessons, powers, remedies, rites, events, rumours

```sh
npx tsx tools/content/goods-signs-all.ts      # all eleven files below
npx tsx tools/content/goods.ts                # goods.json      (goods.md: goods, livestock, items)
npx tsx tools/content/signs.ts                # signs.json      (signs.md: 75 signs)
npx tsx tools/content/tablet_templates.ts     # tablet_templates.json (tablets.md + signs.md readings)
npx tsx tools/content/laws.ts                 # laws.json       (laws.md)
npx tsx tools/content/lessons.ts              # lessons.json    (lessons.md)
npx tsx tools/content/heavens.ts              # powers.json, remedies.json (heavens.md)
npx tsx tools/content/rites.ts                # rites.json      (calendar.md festival table)
npx tsx tools/content/events.ts               # events.json, rumours.json (events.md + heavens.md)
bin/ur check-content
```

Helpers are in `goods-signs-lib.ts` (table parsing, months, marks, the domain-id guard). Each
script states its column mapping in its header comment, stops with an error when a table or a
sentence it relies on has changed, and prints what it could not render. Every script is
idempotent. Prose columns with no schema field go to `note`; evidence goes to `source`.

Every evidence cell becomes the player's source line through `citations.ts` (`playerSource`),
which applies the rules and tables of world `README.md`, "Source lines shown to the player": no
file names, no report codes, works written out. It stops on a code it cannot expand.

Rules the scripts apply where the world files leave a choice (GitHub issues #7, #11, #12):

- **goods.** Names are the English (or Animal) column verbatim; the items added in "Further
  fields" take their name from the bullet's phrase without its article. Mark from the Price
  source column. The prices of people table has no content file (data README) and is not
  rendered; services are rendered by `places-people-convert.ts`.
- **signs.** `order` is the position within the tier, as `signs.md` Machine data says (engine
  §3.7 calls it unique; issue). Compounds have no field: each member sign's `note` lists them. A
  sign whose name does not resolve in `@unicode/unicode-16.0.0`, or resolves to a code point other
  than the table's, is left out and printed (none at present). Deferred signs are never rendered.
- **tablet templates.** See the header of `tablet_templates.ts`: one line per layout row;
  "rev. witnesses; date" expands to `tablet.silver_loan`'s witness and date lines; `signs` places
  the Learnable signs column in writing order and makes every other word an unlisted token;
  "(optional)" rows are kept in `note`, not rendered; empty envelope translations are built from
  the same words' translations elsewhere in `tablets.md`. Two small tables in the script carry
  judgment: `KIND` (the `kind` bullet, which contradicts itself on `barley_loan`; guarded against
  the text) and `FACT_OVERRIDE` (four rows where the `fact` rule's categories overlap).
  `tablet.barley_loan_interest` and `tablet.simple_loan` are derived as `tablets.md` describes
  (simple: the barley layout without its penalty line). `tablet.school_exercise` has no layout
  and is not rendered.
- **laws.** `translation_basis` is the first of Roth, King, Westbrook, Yaron in the basis
  column, else `edict`; the column itself is kept in `citation`.
- **remedies.** `name` is the "What it is" text up to its first parenthesis or semicolon and
  `words` the whole text (heavens.md gives neither). `remedy.temple_sleep` takes "the night":
  `moments` 0 with a note (issue #7).
- **rites.** `deity` is the first power named in the rite's name, else null; "chapels" means the
  places of kind `chapel` in `places.md`; the two lamentations are `"all"` (calendar.md).
- **events.** The Domain column is not rendered (belief only, and its values include domain ids
  that §17.5 forbids outside `remedy.domain`/`good.amulet.domain`). Readings are left out when
  either is "—" (§3.12 needs both) and the other is kept in `note`. Dream text ids are
  `event.dream_good_<n>` / `event.dream_bad_<n>`. "to the end" price shocks last to the end of
  month III of Si 12.
- **rumours and reports.** `true` is left out for statuses the rule does not decide (inferred,
  invented, silent). `about` is the person or place whose name the text gives. For the ten
  reports, `REPORTS` in `events.ts` names the place each report is set and the reporter's usual
  places (checked against the Who column of `places.md`); `heard_at` is those places' kinds.

## Glossary

```sh
npx tsx tools/content/glossary.ts
bin/ur check-content
```

Writes `glossary.json` (term → plain-English gloss, client §9) from glosses the world spec already
writes: the units table of `README.md`, the compounds of `signs.md`, prose of the forms
"*term* (gloss)" and "the gloss (*term*)", the Akkadian column of the goods and items tables of
`goods.md`, and the reading column of the sign tables. The first source that glosses a term wins.
It prints a `WARN` line for each term marked in the content that the world spec never glosses;
those terms are shown in italic without a gloss.

## The originals (artifacts)

```sh
npx tsx tools/content/artifacts-convert.ts              # data, CREDITS.md, any missing images
npx tsx tools/content/artifacts-convert.ts --images     # also re-make every image
npx tsx tools/content/artifacts-convert.ts --coverage   # also print the coverage of the citations
npx tsx tools/content/artifacts-convert.ts --dry-run    # parse and report only
bin/ur check-content
```

Writes `artifacts.json` (engine §3.22), the pictures under `src/back-to-ur/web/artifacts/<slug>/`
(at most 1600 px, with a 160 px `.thumb` beside each, made with macOS `sips`) and
`src/back-to-ur/web/artifacts/CREDITS.md`, by the rules and tables of `docs/world/artifacts.md`. It
reads the two research notes of `research_notes/Original artifacts/` and the staged folders of
`var/artifacts-staging/` by their structure (`artifacts-lib.ts`) and moves every text unchanged;
it copies a picture only when its `rights.txt` is of an allowed class and removes any other file
from `web/artifacts/`. It stops with the identifier of anything it cannot read: a field, a table
whose columns differ, a group row with no line in `artifacts.md`, a staged folder nothing claims.
