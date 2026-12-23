# content

Version 1's people, goods, places, codex, laws, calendar and jobs, reduced for the 3D game.

- `data/*.json` is **generated**: `npm run content` (`tools/convert-content.ts`) reads
  `src/back-to-ur/content/data/` and writes it. Do not edit it by hand; `tests/content.test.ts`
  fails if it is stale. The hand-written parts are in `tools/content/*.json`: the principals' looks
  and lines, one-line place blurbs, job briefs, codex triggers and the judges' tariff.
- `index.ts` puts it on `game.content` (`ContentApi` in `core/api.ts`).

| File | Records |
|---|---|
| `people.json` | 213 people: 46 principals, 167 townspeople |
| `goods.json` | 49 goods (version 1's 48, and `tools/content/goods-v2.json`: fresh fish) |
| `codex.json` | 147 entries: 139 of version 1 (its 144 less the 5 about the city's end) and 8 of version 2's own, in `tools/content/codex-v2.json` |
| `places.json` | 55 places and 253 spots |
| `jobs.json` | 20 commissions, 13 errands, 77 requests |
| `laws.json` | 14 penalties, 45 citations |
| `calendar.json` | 6 watches, 12 months with festivals and weather |

## Things to know when using it

- **Hidden things stay hidden.** Notes, secrets, aims, hidden truths, fates and the ending are never
  copied. The test scans for the field names and for any run of seven words from those texts.
- **Time.** Version 2 day 1 is 1/VIII of Samsu-iluna 10; months have 30 days. Watches: dawn 5–8,
  morning 8–11, midday 11–14, afternoon 14–17, evening 17–21, night 21–5.
- **What people say changes.** `barks` and `gossip` hold on day 1; `later` replaces them from a day
  on. Use `content.talk(person, day)`. Lines of the city's last months (from day 361) are left out.
  Principals' barks were written for version 2; their gossip is version 1's rumours, which may be
  false: the game never says which.
- **Where people are.** `schedule` is the truth, `content.whereAt(person, hour)` reads it. `work` and
  `hours` are the first long stretch at one place (`from` > `to` runs past midnight). `awayUntil` is
  the first day a person is in the city: Abisum comes back on day 61, Sîn-muštal never.
- **Districts.** Version 1's ids, except that its big southern houses (the top of its fields map) and
  the Enki temple are in `south_quarter`, as `docs/v2/city.md` §4 has it.
- **Prices** are grains of silver per `unit`, before the season: `content.priceOf(good, month)`. One
  prop holds `lot` units, so a sack of barley costs 60 × the price. Live animals stand in the world
  as animals (`animal`); their `prop` is the sale tablet.
- **Positions** (`x`, `z`) are metres from the middle of version 1's map of the district, one tile
  taken as 2.75 m. They say how things lie to one another, not where they are in version 2.
- **Laws.** `multiple`, `grains`, `lashes` are what the game charges; `lawMultiple`, `lawGrains` and
  `law` are what the law text says. For a value-based penalty the fine is multiple × the loss.

## How a codex entry is found

`trigger.kind` and `trigger.ref`; `play/codex.ts` carries it out.

| Kind | Found when | Ref |
|---|---|---|
| `enter_place` | he goes in | place id |
| `enter_district` | he comes into the district | district id |
| `meet` | that person speaks within 6 m of him | person id |
| `see` | he stays within 12 m for 4 s | place id, person id, `anchor:<kind>` or `role:<role>` |
| `overhear` | the same, with somebody there | place id, person id or `role:<role>` |
| `do` | he does it | an occasion |
| `start` | he has always known it, and the occasion brings it to mind | an occasion |

Occasions: `roof`, `roof_other` (not his own), `enter_house`, `pay`, `purchase`, `sale`, `job_done`,
`boat`, `ride`, `swim`, `sleep`, `arrest`, `trespass`, `theft`, `strike`, `heat`, `night`, `dawn`,
`spoken`, and `passing` (one entry at noon and one at dusk, until there are none left).

Version 1's unlock rules became:

- `first_enter:` → `enter_place`, `first_meet:` → `meet`, unchanged.
- Other `first_…` rules → the nearest thing one does here (`first_sale` → `do sale`), or the place or
  person whose business it is (`first_loan_made` → overheard at the lender's house).
- `ask` (heard from someone, on asking) → `overhear` or `see` where the subject lives: fish at the
  fish steps, the revolt in the tavern, the corvée at the mason's yard.
- `start` → `start` with an occasion, or `see`/`meet` where there is something to look at.

Several finds at once are told five seconds apart. If the city has no such place, the entry is found
on entering the place's district, or comes to mind in passing: nothing is unfindable.

Texts are version 1's, except for the few sentences that described version 1's own workings
(`text` and `replace` in `tools/content/codex.json`).
