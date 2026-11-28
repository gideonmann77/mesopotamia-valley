# World: the content of Mesopotamia Valley

This element is the game's content bible: the districts and their maps, the places,
the people, the goods and prices, the calendar, the cuneiform signs, the tablet
templates, the commissions, the codex, the laws, the heavens, the daily events, the
tutorial beats and the protagonist. It is data, written as prose and tables. The
engine (`docs/engine/`) defines the rules and schemas that consume it; the client
(`docs/client/`) defines how it is shown. Nothing here defines a rule. Where a
number appears (a price, an opening watch, a reward), it is the content's value,
and the engine decides what to do with it.

Everything in this directory must be traceable to the four research reports in
`reports/` and the notes in `research_notes/`, or be marked **invented**. The overview
in [`../README.md`](../README.md) governs; where this directory seems to disagree
with it, the overview wins and the problem is listed under
[Open questions for the operator](#open-questions-for-the-operator).

## Files

| File | What it holds | Approximate count |
|---|---|---|
| [`districts.md`](districts.md) | The six districts, the shared map legend, six 40 × 28 tile maps, exits and the street names | 6 districts, 8 exit links |
| [`places.md`](places.md) | Every lettered place on the maps: who is there, opening watches, actions | 55 places |
| [`people.md`](people.md) | The named cast, attested and invented, with schedules, aims, knowledge and secrets | 46 people |
| [`goods.md`](goods.md) | Trade goods, everyday items, prices of people, services and the anchor price table | 18 goods and 7 kinds of livestock, 22 items, 23 services |
| [`calendar.md`](calendar.md) | Month VIII of Samsu-iluna 10 to month III of year 12: weather, work, rites, documented events, rumours, year names | 20 months |
| [`signs.md`](signs.md) | The cuneiform signs the player can learn, in tiers, with exact Unicode names | 75 signs |
| [`tablets.md`](tablets.md) | Templates for every kind of tablet in the game | 16 templates |
| [`jobs.md`](jobs.md) | Commissions with hidden truth variants, plus tutorial errands | 20 commissions, 12 errands (32 jobs) |
| [`codex.md`](codex.md) | The in-game encyclopaedia | 144 entries |
| [`laws.md`](laws.md) | Rules of law the game cites or enforces | 45 rules |
| [`heavens.md`](heavens.md) | Gods, powers, rites, offerings, amulets, divination, dreams, ghosts and monsters, as people speak of them | the engine's 6 domains and 3 beliefs, 14 powers, 12 remedies, 10 ghost and monster reports |
| [`events.md`](events.md) | Small daily events and rumours, each with a pious and a practical reading | 41 events, 10 added fortune texts, 3 scheduled price shocks, 32 rumours |
| [`lessons.md`](lessons.md) | Tutorial beats spoken by people in the city | 28 lessons |
| [`townspeople.md`](townspeople.md) and its district files ([`townspeople-quay-fields.md`](townspeople-quay-fields.md), [`townspeople-old-quarter.md`](townspeople-old-quarter.md), [`townspeople-precinct.md`](townspeople-precinct.md)) | Everyone else drawn in the city: storylines, hours, requests (with their machine forms) and the named spots they stand on | 167 townspeople, 253 spots, 372 requests |
| [`protagonist.md`](protagonist.md) | The returning merchant: name, past, kit, house, dead, ignorance | 1 |
| [`world.validation.md`](world.validation.md) | The manual validation workflow for this content | 9 steps |

## Conventions

### Identifiers

Every entity has an identifier of the form `kind.slug`, where `slug` is lowercase
ASCII letters, digits and underscores. Identifiers are unique across the whole world
and never change once published, because saves refer to them.

| Kind | Prefix | Example |
|---|---|---|
| District | `district.` | `district.karum` |
| Place | `place.` | `place.toll_station` |
| Person | `person.` | `person.ili_ippalsam` |
| Trade good | `good.` | `good.barley` |
| Everyday item | `item.` | `item.bread` |
| Service | `service.` | `service.donkey_hire` |
| Month | `month.` | `month.si10_08` (Samsu-iluna year 10, month VIII) |
| Festival or rite | `rite.` | `rite.akitu_harvest` |
| Year name | `yearname.` | `yearname.si10` |
| Sign | `sign.` | `sign.ku3` |
| Tablet template | `tablet.` | `tablet.silver_loan` |
| Commission or errand | `job.` | `job.lost_sealed_tablet` |
| Codex entry | `codex.` | `codex.city_oval` |
| Law | `law.` | `law.lh_116` |
| Power (god, demon, dead) | `power.` | `power.nanna` |
| Remedy, rite or amulet available to the player | `remedy.` | `remedy.kispum` |
| Daily event | `event.` | `event.roof_leak` |
| Rumour | `rumour.` | `rumour.uruk_empty` |
| Ghost or monster report (a rumour with no stored truth) | `report.` | `report.marsh_lights` |
| Tutorial beat | `lesson.` | `lesson.weigh_silver` |

### Machine data

Each file ends (or, for long files, begins) with a **Machine data** section that
states how its prose and tables become the engine's JSON (engine §3): which column
fills which field, the invented values the engine needs (traits, households, bulk,
spoilage, truth weights, clue rules, consequence keys), and any rule for deriving a
field. Prose that is not mapped goes to the entity's `note` (never sent to the
browser) or, for people, to `public.bio`. A `source` field holds a short citation
(for example "R1740 (UET 5 586)"); the longer evidence text goes to `note`.

### Days

The game plays four days a month and writes them as days **1, 8, 15 and 22**
(game days 1–4); an event dated to another day happens on the next of these (after
day 22: day 22). This is an operator-accepted simplification, told to the player in
`codex.calendar_simplified`, along with the absence of an intercalary month and the
edict's date of 1/III/Si 8.

Map coordinates are written `(x, y)`: `x` is the column from 0 (west, left) to 39,
`y` is the row from 0 (north, top) to 27.

### Evidence marks

Every factual item carries exactly one mark, as the overview requires.

| Mark | Use here |
|---|---|
| **attested** | The record shows it at Ur in or near 1740, or in the Old Babylonian period generally. The item names the report and, where the report gives it, the tablet or publication. If the attestation is from another city or another date, the item says so (for example "attested, Larsa 1752"). |
| **inferred** | Reasoned by the reports or by scholars from other evidence. The item says from what. |
| **invented** | Made for the game. Invented items are written boldly, and never presented as attested. |

When a row mixes kinds (a real person with an invented life), the table splits the
row into an *attested* part and an *invented* part. A person, place or tablet whose
existence is attested but whose game details are invented is marked **attested** in
its evidence column and every invented detail in it is listed under "invented".

Some formulas and phrases are marked **composed for the game**. This means Claude
assembled them from well-known Old Babylonian formula types to fill a template; they
are a kind of invention and are treated as **invented** by the codex.

### Citing sources

Sources are cited by report, then by the underlying publication or tablet as the
report gives it:

| Short form | Report |
|---|---|
| **R1740** | `reports/Ur 1740 law trade city life.md` |
| **R1738** | `reports/Ur 1738 city and final years.md` |
| **RFix** | `reports/Sumerian fixer roles and Old Babylon.md` |
| **RFug** | `reports/Sumerian fugitive slave world.md` |
| **N:file** | a note file in `research_notes/`, for example `N:ur_before_the_revolt`, `N:city_and_people`, `N:material_city`, `N:law_and_disputes`, `N:returning_merchant`, `N:agents_and_underworld`, `N:job_catalogue`, `N:slavery_institution` |

Example: *attested — R1740 (ARCHIBAB 4, p. 82; UET 5 324)*.

### Source lines shown to the player

The short forms above, file names and "machine data" are for this spec only. The player
reads a **source line** in plain words (the trade panel, the codex, place and person
cards, glosses, rites), and the content converters render every evidence cell into one
by these rules (`tools/content/citations.ts`; engine §3.19 checks the result):

1. A file prefix ("goods.md:", "places.md:", "calendar.md festival table:") and "machine
   data" are dropped. A cell that names only a file renders to no source line.
2. The mark word that opens the cell is not repeated (the badge shows it), except where
   it says something the badge does not: "invented estimate" reads "An estimate made for
   the game"; "derived from" reads "Worked out from"; "law only" reads "Known only from
   the law collections"; "attested, earlier" and "attested elsewhere" read "Recorded
   earlier" and "Recorded elsewhere".
3. A short form with the publication in brackets is replaced by that publication:
   "R1740 (Farber, n = 18)" reads "Farber 2021, Old Babylonian prices across Babylonia, n = 18".
4. A short form standing alone is replaced by the topic it covers, all such topics in one
   phrase: "R1740, R1738" reads "Published studies of Ur in 1740 and of Ur's last years,
   summarised for the game".
5. Works cited by a short name are written as the table below gives them, the first time
   in a line in full.
6. The words "not in the reports" read "not found in the published record".

| Short form | Topic (rule 4) |
|---|---|
| R1740 | Ur in 1740 |
| R1738 | Ur's last years |
| RFix | Old Babylonian agents and their law |
| RFug | runaways and slavery in Sumer |
| N:ur_before_the_revolt | Ur before the revolt |
| N:city_and_people | Ur's people |
| N:material_city | the houses and streets of Ur |
| N:law_and_disputes | law and disputes at Ur |
| N:returning_merchant | a merchant's return |
| N:revolt_and_sack | the revolt and the sack of Ur |
| N:agents_and_underworld | agents and the underworld |
| N:job_catalogue | the work of agents |
| N:old_babylonian_settings | Old Babylonian towns |
| N:slavery_institution | slavery |
| N:moral_world | Sumerian moral life |
| N:flight_and_recovery | runaways and their recovery |
| N:state_and_world | the Sumerian state |
| N:attested_people_of_ur | the people of Ur known from their tablets |
| N:ordinary_lives_and_names | ordinary lives and names in Old Babylonian Babylonia |

| Work (as cited) | Written in full | Written after |
|---|---|---|
| Farber | Farber 2021, Old Babylonian prices across Babylonia | Farber 2021 |
| Farber 2021 | Farber 2021, Old Babylonian prices across Babylonia | Farber 2021 |
| UE VII | Woolley and Mallowan 1976, Ur Excavations VII: The Old Babylonian Period | UE VII |
| Van De Mieroop | Van De Mieroop 1992, Society and Enterprise in Old Babylonian Ur | Van De Mieroop 1992 |
| Van De Mieroop 1992 | Van De Mieroop 1992, Society and Enterprise in Old Babylonian Ur | Van De Mieroop 1992 |
| MAAO 9 | Hafford, Einwag and Otto 2023, in Münchener Abhandlungen zum Alten Orient 9 | MAAO 9 |
| LH | the Laws of Hammurabi | LH |
| LE | the Laws of Eshnunna | LE |
| CDLI | the Cuneiform Digital Library Initiative | CDLI |

The reports' own corrections are binding here. In particular:

- UET 5 9 (the wife and daughter grinding barley in detention) is a **school model
  letter**, not an event at Ur (R1740, Moore 2020).
- UET 5 868 (3/viii/Si 12) is a **duty rota** of prebend-holders for porter and
  sweeper duty in the Ningal temple, overseen by three men, not "twelve guards".
- **No en-priestess** held office in 1740; Enanedu is last attested in 1802.
- Ea-nāṣir, Dumuzi-gamil, Annu and Imlikum belong to the grandparents' generation
  (about 1830–1787) and never appear alive.
- Samsu-iluna's rule that a slave sale must state "house-born" or the city of origin
  came **later** in his reign and is not in force.
- All prices are **Old Babylonian averages for all Babylonia** (Farber 2021), not an
  Ur series. No price survives from Ur for 1741–1738.
- The Gipar stela is a Hammurabi inscription **not known to be the law collection**.
- Woolley's English street names have no historical value and are never shown as
  ancient names. Only "the street of Amurrum" is attested (1741).
- Woolley's "Pazuzu masks" and "house omens" are first-millennium and are kept out;
  Humbaba-type demon faces are used instead.
- Sîn-muštal was the rebel's governor of Larsa in 1741 and then vanishes; his fate is
  unknown.

### Names, spelling and diacritics

- **Display names** use the scholarly spelling with diacritics: Sîn-muštal,
  Ili-ippalsam, Ibbi-Ilabrat, E-igidubi-isilim, Šamaš, Ningal, kārum, mīšarum.
  `š` is "sh", `ṣ` an emphatic s, `ṭ` an emphatic t, `ḫ`/`h` a rough h (the reports
  write both; this directory writes `h` except in quoted transliteration).
  Long vowels carry a macron or circumflex only where the reports write them.
- **Identifiers** use ASCII: `sin_mustal`, `ili_ippalsam`, `e_igidubi_isilim`.
- The moon god is **Nanna** in Sumerian contexts and **Sîn** in Akkadian ones; both
  are used and are the same god. Ur is **Ur** (Sumerian Urim). The god's temple is
  the **Ekišnugal**; the ziggurat the **Etemenniguru**.
- **Sumerian logograms** are written in capitals joined by dots (KÙ.BABBAR), with
  subscript index digits (U₄, KU₆). **Akkadian** words are italic in prose (*kaspum*).
  Transliteration of syllabic Akkadian is lowercase with hyphens (*i-ša-qal*).
- **Personal-name meanings** are given in quotation marks. Where a report glosses the
  name (E-igidubi-isilim, Eridu-liwwir, E-namtisud), it is cited; otherwise the
  meaning is the conventional etymology of the name type, marked "conventional
  etymology", and is not claimed from the reports.
- Dates are written day/month/year with Roman month numbers and Samsu-iluna's year:
  `15/VIII/Si 10`. Absolute years are Middle Chronology BCE: Si *n* = 1750 − *n*.
  The Babylonian year began in spring, so Si 10 runs from spring 1740 to spring 1739.

### Units and money

| Unit | Akkadian / Sumerian | Value used in the game | Evidence |
|---|---|---|---|
| grain (of silver) | *uṭṭetum* / ŠE | 1/180 shekel, about 0.047 g | inferred — N:material_city (shekel = 180 barleycorns, search snippet only) |
| shekel | *šiqlum* / GÍN | 180 grains, about 8.4 g of silver | attested — R1740 (Hafford, Einwag & Otto 2023: Ur weights) |
| mina | *manûm* / MA.NA | 60 shekels, about 504 g | attested — R1740 (minas of arrears; 60 shekels by definition) |
| sila | *qûm* / SILA₃ | about 1 litre | inferred — R1740 (1,800 gur ≈ 540,000 litres, so 1 gur ≈ 300 litres) |
| bán (seah) | *sūtum* / BÁN | 10 sila | invented convention — standard Old Babylonian ratio, not stated in the reports |
| gur | *kurrum* / GUR | 300 sila, about 300 litres | attested — R1740 ("about 300 l") |
| bur (field) | *būrum* / BÙR | about 6.5 ha; used only in texts | invented convention — the reports name bur of field without a size |

**Prices in data are integers in grains of silver** (180 grains = 1 shekel), so
that the engine never works with fractions. A shekel is never a coin: silver is
weighed on a hand scale against stone weights, which the reports put at about 5%
tolerance (R1740, Hafford 2023).

### Watches

A day has five watches and a night: **dawn, morning, midday, afternoon, evening,
night**. The watches are the overview's; how the Babylonians divided the day is
**silent** in the reports (R1740: "watches of the day ... are [silent]"). Opening
watches in `places.md` list the watches in which a place can be used, for example
`morning–afternoon`.

### Factions

The four standings named in the overview are written **ward**, **merchants**,
**temple** and **garrison**. A person belongs to at most one faction; people with
none are listed as "none".

## Open questions for the operator

The operator has ruled on the number of months (twenty, to month III of Si 12, with
the end day early in Si 12), the playable days, intercalary months, the seal and
price signs (deferred, never guessed), the heaven domains (the engine's six), the
protagonist's sex and names, and fighting (weapon values are in `goods.md`). The
engine decides rebel-dated tablets through its hidden legal climate (engine §9.6).
What remains open:

1. **Where the kārum and the gate were.** The overview places the quay outside the
   walls; the reports place the kārum outside the upper town but do not say on which
   side, and the river's course is disputed (west, or a southern meander). The maps
   put the kārum east of the city across the canal, following Van De Mieroop's
   single east gate with a bridge (an inference R1738 marks as such) and Woolley's
   suburb beyond the eastern canal (`codex.river_course` says the course is unknown).
2. **Two house quarters.** The overview lists "two house quarters"; the districts are
   the old quarter (AH) and the priests' quarter (EM), with the southern villas inside
   the fields district. Confirm this reading.
3. **Deferred signs and GÍN, ITI.** KIŠIB, ŠÁM, KAM, DI.KU₅ and NA₄ have no confirmed
   Unicode name and stay unlisted on tablets. GÍN is listed as CUNEIFORM SIGN DUN3
   and ITI as UD TIMES U PLUS U PLUS U, following the standard sign lists; a
   cuneiformist should confirm both.
4. **Month names.** The reports confirm only that the Nippur month series was
   standard, that Ur used BÁR.ZÀ.GAR (I) and DU₆.KÙ (VII) in its festival receipts,
   and that an Ur tablet of Si 11 is dated in ŠU.NUMUN.A. The other names are
   given from the standard series and marked inferred.
