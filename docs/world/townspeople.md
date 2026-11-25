# Townspeople: everyone is someone

No figure is drawn in the city unless they are a named person. Every person can be
spoken to, has a home, keeps hours, and has a storyline that moves over the months
of the game. This file states the conventions; the people are in three files by
where they are usually found:

| File | Districts | People | Count |
|---|---|---|---|
| [`townspeople-quay-fields.md`](townspeople-quay-fields.md) | The Quay; the Broken Wall and gate; the Fields and Groves | boatmen, porters, fishermen, toll men, soldiers at the wall, masons and brick-robbers, farmers, gardeners, shepherds, villa households | 59 (22 attested, 13 inferred, 24 invented) |
| [`townspeople-old-quarter.md`](townspeople-old-quarter.md) | The Old Quarter | craftsmen, shopkeepers, cooks, weavers, widows, children, scribes and pupils, the tavern, lenders and debtors, households of the lanes | 58 (40 attested, 10 inferred, 8 invented) |
| [`townspeople-precinct.md`](townspeople-precinct.md) | The priests' quarter; the Precinct of Nanna | clergy and their families, temple staff on the duty rotas, brewers, doorkeepers, sweepers, singers, diviners, petitioners, the garrison's officers | 50 (31 attested, 8 inferred, 11 invented) |
| **All three** | | | **167** (93 attested, 31 inferred, 43 invented) |

Each person has **one** full entry, in the file of the district where they live. A
person who works in another file's district appears there only as a one-line
cross-reference (a quoted line giving the id, where they live, the file with the
entry, and the hours they keep in that district). The mark counted is the one on the
person's Evidence line: an attested person whose life is filled in is counted as
attested.

The 46 principal people stay in [`people.md`](people.md). Townspeople may be their
kin, neighbours, servants, debtors and rivals, and should be tied to them.

## Where the lives come from

In order of preference:

1. **Attested at Ur.** A person named in the Ur tablets of about 1765–1738, with what
   the tablets say of them. Source: `research_notes/Ur townspeople and storylines/attested_people_of_ur.md`.
   Mark **attested** for the facts the tablets give and say plainly what is added.
2. **Attested elsewhere, moved to Ur.** A real documented case from another
   Old Babylonian city (a letter, contract or lawsuit), given to a person of Ur.
   Source: `research_notes/Ur townspeople and storylines/ordinary_lives_and_names.md`.
   Mark **inferred**, and name the city and text it comes from.
3. **Invented** from what is known of the period. Mark **invented**.

A name borne by an attested person of Ur is given only to that person. Invented
people take names from the name stock in the research notes; a name marked there as
a "pattern" (not seen in a source) is used only if no attested name fits, and is
marked invented. No two people in the game share a name unless they are attested
homonyms, in which case each is called by name and father ("Sîn-uṣelli son of …").

## What each person has

One section per person, in this shape:

- **Id** `person.<slug>`, **name** with diacritics, **meaning** of the name, **sex**,
  **age**, **class** (awīlum / muškēnum / wardum), **role** in a few words,
  **faction** (ward / merchants / temple / garrison / none).
- **Kin and ties:** father, spouse, children, master, patron, creditor, rival — by
  person id where they are people of the game.
- **Home** and **hours:** where they are at each watch (dawn, morning, midday,
  afternoon, evening, night), as a place id from [`places.md`](places.md) or a
  named **spot** (see below). Days they are elsewhere (court days, festivals, the
  market) are noted.
- **Looks:** what distinguishes the drawn figure — build, garment and its colour
  (from the client palette's cloth colours), headgear or hair, something carried.
  Enough that two neighbours never look alike.
- **Voice:** how they speak, in a phrase, and one characteristic expression.
- **Wants**, **knows** (two or three things they can tell the player, each useful:
  a price, a person's whereabouts, a custom, a piece of someone else's story),
  **secret** (what they will not say unless trusted, bribed or caught out).
- **Evidence:** the mark, the source, and one line separating what is attested from
  what is added.
- **Storyline:** four to six **beats**, each covering a span of dates from month
  VIII of year 10 to the abandonment, in order. Each beat gives:
  - **When:** from–until, as day/month/year (playable days are 1, 8, 15, 22).
  - **Situation:** one or two sentences on where their life stands.
  - **Says:** three lines in their own voice — a greeting, an answer to "what news?",
    and an answer to "and you?". Lines are what a person of Ur would say: concrete,
    short, in the register of the period's letters. They never state game mechanics
    and never reveal hidden state.
  - **Change**, if any: a move, an absence, a marriage, a birth, a death, a debt
    taken or paid, a sale, a pledge, a quarrel, a lawsuit, an illness, a flight.
  - **Hook**, if any: something the player can do — lend, buy, sell, carry a
    message, witness a tablet, read a letter aloud, find someone, settle a quarrel,
    report or keep silent; give or bring a thing, deliver it to someone, hire a
    service through them, persuade someone for them, tell them a rumour or a point of
    law, keep something for them, speak for them, walk with them, work for them. Name
    existing jobs, goods, laws or people by id where the hook uses them, and add a
    **Form** where the words alone do not say what the player does ("Machine-readable
    forms"). Every person has at least one hook the player can act on.
- **At the end:** what they do when the city empties — who leaves early and why,
  who stays, who hides tablets in the family vault, who is already dead. This is
  never foreshadowed in their own words beyond what such a person could know.

Storylines should cross. A debt in one person's story is a credit in another's; a
marriage joins two households; a rumour one person tells is another person's secret.
Each file ends with a table of these crossings.

## Spots

People who work in the open stand at **spots**: named points on a district map that
are not places. Each file has a table of its spots: `spot.<district>.<slug>`, the
district, the map column and row (from [`districts.md`](districts.md), on a walkable
tile), and what is there (a mooring post, a well, a shade wall, a stall, a corner).

Spot ids are unique across the three files. A spot is never a door tile, and no two
people stand on the same spot at the same watch. Where several people use one
standing place at the same watch (a well, a door, a row of booths), each extra person
has an **overflow** spot next to it (`spot.<district>.<slug>_b`, `_c`, …), described
as an overflow standing place for the first.

## Rules

- Adult subject matter handled plainly; no explicit sexual content, no lingering
  gore. People who are owned or pledged have names, voices and aims of their own.
- Nothing contradicts the reports or the principal people's entries. Where the
  research found a principal entry (or a job, place or report) at odds with the
  attested record, the townspeople follow the record and the change is listed once,
  at the end of this file, under "Changes required in other world files".
- No one knows the city will be abandoned. The calendar's rumours may be repeated by
  people who would have heard them.
- Children are people too: named, with parents, something they want, and things
  they have seen that adults have not.
- **A stranger off the boat.** The protagonist comes home after years away
  ([`protagonist.md`](protagonist.md)). A first beat's greeting is said to a man the
  speaker has never met: someone who knew his father, mother or house (the Old Quarter's
  lanes, his mother's neighbours in the priests' quarter, the people of `protagonist.md`)
  may say so; everyone else treats him as a stranger — curious, wary, selling, begging or
  busy. No greeting calls him "a known face", assumes he can read, knows his trade before
  he says it (a merchant's look, a seal at his neck and a stranger's bundles may be
  remarked on), or speaks of things he has not seen as if he had.
- **Asking.** Requests that rest on trust (stand witness, speak for him, vouch, lend,
  hide someone or something, carry silver) are not made of a stranger; the person
  waits until he has reason (engine §24.5.6). Nobody opens a first meeting with a
  request except a seller, a beggar or someone in visible trouble.

## Machine-readable forms

The three district files are read by `tools/content/townspeople-convert.ts` into
`townspeople.json` and `spots.json` (engine §3.20, §3.21). Entries are written so the
converter can read them without judgement:

- **Hours.** One clause per watch or group of watches, `WATCHES at LOC` or
  `WATCHES LOC`, where LOC is a place id, a spot id, `home` or `away`. Alternatives
  are `A (days 1, 15) or B` (the days in brackets choose A, else B) or `A (months
  IX–XI) else B`. "as morning" (or "the work") repeats that watch. Exceptions follow
  as `From D`, `Until D`, `D – D`, `On D`, `Days N[, and N] [from D to D] [of
  month(s) X–Y]`, `Months X–Y` or `Festival days`, each with its own watches. A
  person whose hours put him in a place that is shut at that watch stands at a spot
  outside it instead (written "(outside X, which is shut)").
- **Dates** are day/month/year with the roman month (`8/IX/10`); a first beat that
  starts after 1/VIII/10 is a person who comes to Ur then.
- **Knows.** Numbered items `1) … 2) …`; a number counts as an item number only when it is
  the next number in order and stands at the start or after whitespace and before `)`, so
  "(from month XI of Si 11)" inside an item stays in it (an item that comes out empty or
  only punctuation is a content error, `texts --check`).
- **Knows, spoken** (engine §17.4.1). An item is written as a note of what the person
  knows; the engine says it in his voice by one rule, so it is never shown as narration:
  (1) a leading "That " is dropped; (2) "The price of X: Y" becomes "X? Y"; "The law: Y"
  becomes "The law says it: Y"; "The custom: Y" becomes "It is the custom: Y"; an item
  that begins with Which, What, Who, Where, How or Whose and holds no colon is a thing he
  can tell, said as "{the item, as a question}? I can tell you that." and one with a colon
  is said as "{what comes before the colon}? {what comes after}"; (3) where the person
  himself is the subject of a clause — his own name, or "He"/"She" (his/her sex) at the
  start of a sentence or after ";" or ":" — it becomes "I" and the verb that follows
  agrees ("has" → "have", "is" → "am", "was" stays, "does" → "do", "says" → "say", other
  verbs lose their "s"/"es"); in the rest of that clause a second verb after "and", "or" or
  "but" agrees too (unless a preposition or the clause's end follows it: "hires and sales
  at" is a list), "his" becomes "my" and "her" before a noun becomes "my"; "His"/"Her" at
  the start of a sentence or after ";" becomes "My"; "like him"/"like her" becomes "like
  me"; any other pronoun ("him", "her" as an object) is left as written (it is about
  someone else). Items are written so the rule reads well; `texts --check` lists
  every spoken item for review and fails on one that still begins with "That".
- **Says.** Three quoted lines. Where a moment has two lines, `"A" (or) "B"`, B is
  said unless the player has taken the beat's (or the latest earlier) request, and
  then A. Bracketed notes after a line are designer notes and are dropped.
- **Hooks.** A hook whose words do not say plainly what the player does carries a
  **form** after them, in the same beat: `*Form:* KIND CLAUSES.` The form changes how
  the hook is played, never the story: the person's situation and lines stay as
  written. A hook with no form is classified by its words into one kind of engine
  §24.5 (lend, a job id, buy or sell a good, carry word, find, witness or read, a
  quarrel before the elders or judges, report or keep silent, redeem, a rite); one that
  fits none, or names something that does not exist, is plain talk. The forms (engine
  §24.5.1; `N` a number; ids in backticks; `him` stands for him or her):

  | Form | Kind |
  |---|---|
  | `give THING [to PERSON] [; as gift\|alms\|bribe\|payment]` | `give` |
  | `bring N GOOD [to PLACE]` | `bring` |
  | `deliver THING to PERSON\|PLACE\|SPOT` — THING may be `word` or `a letter` | `deliver` |
  | `read aloud [, tier N]` · `read write [SERVICE]` | `read` |
  | `hire SERVICE [× N] for him\|for you [from him]` · `hire from him for N grains` | `hire` |
  | `persuade PERSON\|him [; knows ID [or ID]…]` | `persuade` |
  | `cite ID [or ID]…` (a rumour, codex entry or lesson) | `cite` |
  | `shelter N GOOD\|PERSON [; risk N] [; law LAW]` | `shelter` |
  | `vouch before PERSON` · `vouch at the elders\|judges` | `vouch` |
  | `escort to PLACE\|SPOT [; pay N grains]` | `escort` |
  | `work N watches [; pay N grains]` | `work` |
  | `trade sells\|buys N GOOD [for N grains\|at market]` | `trade` |
  | `errand to PERSON` · `find PERSON` · `witness [aloud]` · `quarrel at the elders\|judges` · `report to the ward\|merchants\|temple\|garrison` · `redeem N grains to PERSON` · `rite RITE\|REMEDY` · `loan N grains [to PERSON]` · `job JOB` | the kinds of the same names |
  | `talk: REASON` | `talk`: the hook stays plain talk, for the reason given |

  THING is `N grains`, `N shekels` (or `a shekel`), `N GOOD` or `GOOD` (one). Clauses
  that may follow any form, separated by `;`: `reward N grains`, `reward N GOOD`,
  `favour price|reading|witness|warning|job|door`, `favour goods N GOOD`, `no reward`,
  `label "…"`, `goal "…"` (the player-facing words, engine §24.5.3, when the
  converter's own would read badly), `invented` (a hook added where the written
  life had none, marked as such), and the trust and pacing clauses of engine §24.5.6:
  `needs met N days` (asked only of someone first spoken with N game days before),
  `needs band known|trusted` (or standing at that band with his faction), `needs
  introduced by PERSON` (or a request done for that person), `needs none` (asked of a
  stranger), and `asks first` (raised on approach, as a seller or a beggar would: a
  person in visible trouble). Without them the kind's defaults hold (engine §24.5.6:
  witness, quarrel, vouch, loan, redeem, persuade, silver to deliver and a bribe need
  the player met on an earlier day, shelter two days; trade, hire from him and alms are
  raised on approach). A branch (`if the player …; if not, …`, `"A" (or) "B"`) follows
  the beat's own hook, else the latest hook before it in the storyline (engine
  §24.5.5). A hook whose storyline gives two ways ("either … or
  …") keeps them in its later Change lines as `if the player …; if not, …` (and its
  lines as `"A" (or) "B"`), which the converter ties to the hook's outcome; two ways
  only.
- **Changes** are classified by their verbs (dies; leaves, goes north or upriver,
  flees: a flight; away until D; moves to; marries; …); a change written "if the
  player …" / "if not" becomes two changes that depend on the request.
- **Text shown to the player** (situation, knows, looks, the "At the end" line is not
  shown): ids become names, bracketed asides are dropped from narration, and "the
  player" becomes "you".

## Reading order for a player

Who a player newly home meets first, district by district, along the dawn and
morning routes (the gate road in, the quay, the lanes, the precinct). Each of these
has a first beat that tells the player something they can use at once.

**The Quay** (`district.karum`), from the gate road to the moorings:

1. `person.erra_qurrad` — Erra-qurrād at the toll bench: goods are stopped here, and
   he wants a letter written.
2. `person.damiq_ea` — Damiq-Ea at the porters' post: hires porters, and his mark is on
   half the quay's tablets.
3. `person.gemetum` — Gemetum in the booth row: the quay's talk of the wall.
4. `person.ilum_malik` — Ilum-mālik at the fish landing: the fish debt (`job.fish_debt`).
5. `person.ipqu_ea` — Ipqu-Ea at the boat landing: passage and news from Larsa.
6. `person.beja` — Bēja at the north mooring: the sunk barley and the bitumen.
7. `person.sin_imnanni` — Sîn-imnanni at the storehouse: day work on the brick barges.
8. `person.ea_sharrum` — Ea-šarrum at the sealed corner: Sîn-muštal's two rumours.

**The Broken Wall** (`district.rampart`), at the gate:

1. `person.gimil_marduk` — Gimil-Marduk at the great gate: the order to pull down the
   parapets.
2. `person.ishum_ibnishu` — Išum-ibnišu at the gate: the king's works and their count.
3. `person.awat_aya` — Awat-Aya at the gate well: the gatekeeper's household.
4. `person.habil_dadu` — Ḫabil-dadu at the tower post: the soldiers' bets.
5. `person.ubaya` — Ubāya in the gate square: labour for hire, and the corvée.
6. `person.shumma_ilum` — Šumma-ilum at the rubble heap: bricks, no questions.
7. `person.taribum` — Tarībum at the masons' yard: the brick trade.
8. `person.erra_bani` — Erra-bāni at the kiln: who boiled the bitumen.

**The Fields and Groves** (`district.fields`), from the sluice outward:

1. `person.enlil_bani` — Enlil-bāni at the sluice: the price of water and the corvée.
2. `person.etellija` — Etellija on the flood field: the levy register.
3. `person.atanah_ili` — Atanah-ilī on the flood field: land sold and farmed back.
4. `person.ishtar_ilum` — Ištar-ilum at the sesame field: the partnership on his field.
5. `person.aplatum` — Aplatum at the sesame field: the oxen and the sowing.
6. `person.gurudum` — Gurudum at the fold: the missing ewes (`job.stolen_sheep`).
7. `person.ea_bel_ili` — Ea-bēl-ilī in the Grove of Nanna: the dates counted twice.
8. `person.sin_asared` — Sîn-ašarēd in the grove: the Baliṭum sale (`law.rebel_date`).

**The Old Quarter** (`district.old_quarter`), from the five ways along the lanes:

1. `person.nabi_shamash` — Nabi-Šamaš at the five ways: the ward's levy, and
   registering the house.
2. `person.ana_sin_emid` — Ana-Sîn-ēmid at the five ways: the protagonist's own
   boundaries.
3. `person.elmesum` — Elmešum at the barbers' wall: a shave buys the week's gossip.
4. `person.lamassi` — Lamassī at the beer house: beer and who owes.
5. `person.ningal_ummi` — Ningal-ummī at the five ways: the protagonist's mother's
   death.
6. `person.sin_iribam_scribe` — Sîn-iribam at the scribe's booth: what letters and
   contracts cost.
7. `person.mattatum` — Mattatum at the family house: the tenant the player inherits.
8. `person.shamash_ili` — Šamaš-ilī at the seal booth: a new seal for the protagonist.

**The Priests' Quarter** (`district.clergy_quarter`), from the well:

1. `person.sha_nanaya` — Ša-Nanaya at the well: the protagonist's mother's neighbour.
2. `person.beltum_remeni` — Bēltum-rēmēni at the well: the administrator's house.
3. `person.zinu` — Zinû at the well: a widow's prebend nobody serves.
4. `person.lu_nesaga` — Lu-nesaga in Oven Lane: cheap bread at the back door.
5. `person.sin_uselli_kn` — Sîn-uṣelli in Oven Lane: the brothers' quarrel.
6. `person.inbi_ilisu` — Inbi-ilišu at his door: a receipt to witness.
7. `person.shamash_kinam_ide` — Šamaš-kīnam-īde at the diviner's house: readings.
8. `person.awiliya` — Awīliya on Enki Street, then the gate of Nanna: how a case is
   brought.

**The Precinct of Nanna** (`district.precinct`), through the Ningal temple to the
Ganunmah:

1. `person.apil_ilisu` — Apil-ilišu at the Ningal temple: the Lady's door, and an
   errand.
2. `person.daqqiya` — Daqqiya at the Ningal temple: the counting of the Ganunmah.
3. `person.namti` — Namti at the Ningal altar: turns of duty for bread.
4. `person.shamash_magir` — Šamaš-māgir on the Dublamah steps: has things cried.
5. `person.shep_sin` — Šēp-Sîn at the Gipar kitchen: temple beer.
6. `person.shamash_muballit` — Šamaš-muballiṭ in the Ganunmah yard: oil at the god's
   price.
7. `person.shulamum` — Šulamum at the Ganunmah door at dawn: the night door.
8. `person.munawwirum` — Munawwirum at the Ganunmah: the garrison and the counting.

## Changes required in other world files

The townspeople files follow the attested record. Where a principal entry, job,
report, place or client rule disagrees with it, or with the rule that every drawn
figure is a named person, the change is listed here. **All 37 items have been applied**
(to `people.md`, `jobs.md`, `places.md`, `heavens.md` and `docs/client/README.md`); the
list is kept as the record of what changed and why. Items 24–26 were decided as recorded
under [Naming decisions](#naming-decisions-items-2426).
These items merge and replace the three "Corrections to people.md" sections that
used to end each district file. Sources: **N** is
`research_notes/Ur townspeople and storylines/attested_people_of_ur.md`; R1738 and
R1740 are the reports cited in `people.md`. Line numbers are as of this writing.
Every replacement is a suggestion; the source is what binds.

### `people.md`

1. **Header prose (lines 170–172).** Current: "46 people. The protagonist is in
   `protagonist.md`. Anonymous people (porters, booth-keepers, boatmen, the
   donkey-man, soldiers) are described in `places.md` and are not named." Replace
   with: "46 people. The protagonist is in `protagonist.md`. Everyone else drawn in
   the city is a named townsperson, in `townspeople.md` and its three district
   files; no figure is anonymous." Source: the rule at the head of this file.
2. **`person.sin_mudammiq`, heading and Role (lines 490, 496).** Current heading:
   "Sîn-mudammiq, collector". Current Role: "Šamaš-nāṣir's man for collecting debts
   owed to the stores". Replace the heading with "Sîn-mudammiq, courier and agent" and
   the Role with "Mounted courier (*rā-gaba*) and agent; acts for Šamaš-nāṣir in
   debts owed to the stores". In Evidence (line 507), replace "**attested** — R1738
   (UET 5 411). **invented**: the rest." with "**attested** — first witness as
   *rā-gaba* (YOS 12 282, 1/I/Si 8); agent (GÌR) in the fish claim (UET 5 411,
   15/XII/RS II). **invented**: the rest." Source: N (`sin_muda`).
3. **`person.ubar_ninazu`, Role and Evidence (lines 397, 408).** Current Role:
   "Fisherman of the marsh edge; owes fish to the chief of the temple stores".
   Replace with "Fisherman of Nanna at the marsh edge; owes fish to the chief of the
   temple stores". In Evidence, after "(UET 5 411, 15/XII/Rim-Sin II, 1741)" add: ":
   1 barig 2 sūtu (about 80 sila) of *zubud-lugal* fish, for months I–XII. His son
   Ilum-mālik (`person.ilum_malik`), fisherman of Nanna, sealed it with a seal
   'servant of Adad' and owned an orchard beside Apil-Ašnan's land (YOS 12 161,
   228)"; and replace "**invented**: his trade (inferred from the debt), home,
   family, secret." with "**inferred**: his trade, from his son's. **invented**: his
   home, his daughter, the secret." Source: N; UET 5 411; YOS 12 161, 228.
4. **`person.ba_amu`, Home, Role and Evidence (lines 667, 669, 678).** Current Home:
   "`place.ningal_temple` (an overseer's room; **invented**)". Replace with
   "`place.inanna_temple` (**inferred** from his office)". Current Role: "Prebend-holder;
   leases out and divides "the journey of a divine symbol"". Replace with "*gudu₄*
   priest of Inanna; leases out and divides "the journey of a divine symbol"". In
   Evidence, replace "(YOS 12 354, 356: a lease and later sharing, with repayment to
   the sons of Ṣilli-Adad)" with "(BIN 2 75: *gudu₄* of Inanna; YOS 12 354, 11/XII/Si
   11: he leased "the journey of Adad of the gate of Ninazu" from Sîn-išmeni for half
   the proceeds; YOS 12 356, 30/XII/Si 11: the emblem's tour shared, with repayment to
   the sons of Ṣilli-Adad; in Si 2 he lent 2 shekels to a Sîn-uṣelli)", and add "His
   seal is not known; the 'servant of Ningal' of the table at line 95 is
   **invented**." Source: N; BIN 2 75; YOS 12 354, 356.
5. **`person.enamtisud`, Evidence (line 469).** Current: "in 1761 Uselli cleared
   himself by oath "before the weapon of Ningublaga" of a theft accusation brought by
   Enamtisud (UET 5 254)" and "**invented**: that Enamtisud lives in 1740". Replace
   with "in 1761 (Ha 32) Uṣelli cleared himself by oath "before the weapon of
   Ningublaga" of a theft accusation brought by Enamtisud (UET 5 254); Enamtisud is
   first witness on 26/VIII/RS II (UET 5 128), so alive in 1741; he leased out a field
   with Ešuluhuru in Si 2 (UET 5 215)" and "**invented**: that he still lives in
   1740". Source: N; UET 5 128, 254, 215.
6. **Spelling of Uṣelli (people.md lines 463, 469, 597, 600, 602; `jobs.md` line
   149).** Current: "Uselli", "Sîn-uselli". Replace with "Uṣelli", "Sîn-uṣelli"
   throughout, as in N and in the townspeople files.
7. **`person.ibbi_ilabrat`, Name and Evidence (lines 319, 332).** Current Name:
   ""Ilabrat has named (him)" (*conv.*)". Replace with ""Ilabrat has named (him)"
   (*conv.*); also written Ibbi-Ninšubur". In Evidence, replace "a letter rebuking
   him: "after tearing off their garments, you made them pay silver ... Do not again
   bring suits against the houses of the masons"" with "Išum-ibnišu's letter rebuking
   him (UET 5 26): he stripped the masons of their garments, made them pay silver,
   harassed their houses, and sent 7 masons (3 of them very young) where 22 were
   owed, so the recruiting was given to Aham-arši and Sîn-šēmi; brothers Appa and
   Nūr-Ištar", and add "No seal of his is known; the 'servant of Ningal' of the
   table at line 77 is **invented**." Source: N; UET 5 26, 149, 268.
8. **`person.ishtar_ili`, Role and Evidence (lines 378, 389).** Current Role:
   "Farmer; holds Balmunamhe's two oxen to grow sesame; one of the partners in the
   sesame field lease of 29/II/Si 11". Replace with "Farmer; holds Balmunamhe's two
   oxen to grow sesame; tenant of the sesame field". In Evidence, replace "a sesame
   field leased "in partnership" (YOS 12 543, 29/II/Si 11)" with "witnesses Sîn-ēriš
   son of Šamaš-mušēzib and Šu-Ea son of Sîn-imguranni (YOS 12 334). The sesame
   partnership of 29/II/Si 11 (YOS 12 543) is of Ilšu-ibbišu, Bal'a and Ištar-ilum
   (`person.ishtar_ilum`), owner of the 10-iku field; Ištar-ili is not named in it",
   and replace "**invented**: his role in the partnership" with "**invented**: his
   tenancy of the field". Source: N (`istar_ili`, `balmunamhe`); YOS 12 334, 543.
9. **`person.ilsu_ibbisu`, Evidence (line 545).** Add before "**invented**": "He is a
   partner with Bal'a and Ištar-ilum in the 10-iku sesame field of Ištar-ilum
   (YOS 12 543, 29/II/Si 11)." Source: YOS 12 543.
10. **`person.balmunamhe`, Evidence (line 720).** Add before "**invented**":
    "Perhaps the 'Bala' who received part of the *zabardabbum*'s arrears in Si 3, and
    the 'Bal'a' of the sesame partnership (YOS 12 543, 29/II/Si 11). A scribe
    Balmunamhe son of Sîn-nūr-mātim sealed YOS 12 67; Charpin links the family to the
    Larsa Balmunamhe (NABU 1987/36)." Source: N (`balmunamhe`).
11. **`person.e_igidubi_isilim`, Evidence (line 450).** Current: "*abriqqum*, son of
    Nanna-addani". Replace with "*abriqqum* of Enki of Eridu (his seal), son of
    Nanna-addani". Source: N.
12. **`person.apil_ashnan`, Schedule and Evidence (lines 632, 640).** Current
    Schedule: "dawn: `place.nanna_great_court` (sweeping, his duty days 1–15 of each
    month)". Replace with "dawn: `place.nanna_great_court` (sweeping in his turn, the
    first twelve days of month V; on other days watching the sweepers)". Current
    Evidence: "bought the prebend from Qišti-Ea and Alitum (23/XI/Rim-Sin II) and bare
    land in an orchard (10/XII)". Replace with "bought the sweeper's turn of twelve
    days a year at the start of month V from Qīšti-Ea and Ālītum for 2 shekels
    (23/XI/Rim-Sin II), and two weeks later 4+ iku from the three sons of Baliṭum for
    9 shekels, sealed by Sîn-līriš (MAH 15899, 10/XII); he had bought a plot from
    Sîn-uṣelli son of Gimil-ilim in Si 5, which that man sold again to Halqilum in
    Si 7". Source: N; MAH 15899.
13. **`person.alitum`, Evidence (line 427).** Current: "from Qišti-Ea and his mother
    Alitum". Replace with "from Qīšti-Ea son of Lipit-Ea and his mother Ālītum; the
    witnesses were the sweepers Ah-kalla, Apilša, Lu-Amar-Sîn, Ellu-mušu and
    Sîn-uṣelli son of Ku-Ningal (Haldar 1)", and add "**inferred**: that her husband
    Lipit-Ea is Ku-Ningal's son (possible, unproven)." Source: N; Haldar 1.
14. **`person.annum_pi_sin`, Evidence (line 526).** Current: "Annum-pî-Sîn,
    *šandabakkum*, bought land on 9/XII of the rebel year". Replace with
    "Annum-pî-Sîn son of Lala, *šandabakkum*, bought bare land "in Kummum" by the
    street of Amurrum for 6 shekels from Iddin-Sîn son of Annum-pî-Ningal
    (`person.iddin_sin_annum_pi_ningal`) on 9/XII of the rebel year (SVJAD 21); Daya
    son of Lala is perhaps his brother". Source: N; SVJAD 21.
15. **`person.shumi_kum`, Name and Evidence (line 252).** Current Evidence:
    "Ili-ippalsam leased his house to Šumi-kum on 10/X/Si 10 (R1738; UET 5 202)".
    Replace with "Ili-ippalsam leased his house for a year to Šumi-kum son of Huppum
    for 1⅔ shekels, 1 paid in advance (UET 5 202; dated 10/X/Si 10 in A4's catalogue,
    10/IX in its edition; the game keeps 10/X)". In Name, replace "meaning uncertain"
    with ""my name is yours"? (uncertain)". The Role's "**invented**: a Babylonian
    scribe" stays marked invented: the tablet gives no origin. Source: N (`sumi_kum`).
16. **`person.ili_ippalsam`, Evidence (line 294).** Current: "on 10/X/Si 10 to
    Šumi-kum (UET 5 202)". Replace with "on 10/X/Si 10 (10/IX in A4's edition) to
    Šumi-kum son of Huppum, witnessed by his uncle Imgur-Sîn son of Sîn-ṭāb,
    Luštašim-ilī, Ṣilli-Adad and Iṣi-sarrê (UET 5 202)". Source: N (`imgur_sin_st`).
17. **`person.eriba_sin`, Evidence (line 313).** Current: "leased flood-land from
    Ili-ippalsam (20/VIII/Rim-Sin II, 1741)". Replace with "leased flood-land from
    Ili-ippalsam for ⅔ of the crop to himself and ⅓ to the owner, answering for the
    palace rent (UET 5 214, 20/VIII/Rim-Sin II, 1741)". Source: N; UET 5 214.
18. **`person.sin_semi`, Evidence (line 602).** Current: "bought a *pašīšum*
    (anointer) prebend from Sîn-uselli and Ahum (YOS 12 297, 16/IV/Si 8)". Replace
    with "bought a two-month *pašīšum* (anointer) share of Nin-E-igara for 3⅓ shekels
    from Sîn-uṣelli and Ahum, sons of Waqar-abušu (YOS 12 297, 16/IV/Si 8; witnesses
    Lu-Dumuzida, Namti, Gimillum, Sîn-nābi-ilī, Sîn-erībam)". Add: "The Sîn-šēmi given
    the masons' recruiting in UET 5 26 is probably a homonym and is not tied to
    him." Source: N; YOS 12 297.
19. **`person.sin_ibbisu`, Evidence (line 564).** Add before "**invented**": "He
    received provisions from Ana-pāni-ilim and Eburītum (JCS 24); his 'servant of
    Rim-Sin' seal is on UET 5 536; he is not attested after Si 10." Source: N.
20. **`person.iddin_ningal`, Evidence (line 370).** Current: "leased Iddin-Ningal's
    house in Si 10 (ARCHIBAB 4 pp. 79–83)". Replace with "leased Iddin-Ningal's house
    on 15/VIII/Si 10 (UET 5 243; ARCHIBAB 4 pp. 79–83); an Iddin-Ningal holds Ningal
    turns in months II and V of Si 12 (UET 5 870), perhaps the same man". Source: N.
21. **`person.shamash_nasir`, Secret (line 483).** Current: "**invented**: that it was
    Šamaš-nāṣir, and that the heralds were the rebel's, so the account shows the temple
    fed the rebel's messengers". Replace with "**attested**: the account (UET 5 536,
    10/III/RS II a) records a shekel each collected from the houses of Kunî, Imguya and
    Sîn-iqīšam for the heralds' house. **invented**: that it was Šamaš-nāṣir's, and
    that the heralds were the rebel's, so the account shows the stores levied the
    lanes for the rebel's messengers". Source: N; UET 5 536. (`person.kuni` and
    `person.imguya` tell this from their side.)
22. **`person.sin_liwwir`, Evidence (line 351).** Add before "**invented**": "He had
    promised the broker Ubāya a fattened sheep and silver (UET 5 268). The man who
    hired himself out in Si 5 (YOS 12 162) may be a homonym." Source: N.
23. **`person.sin_mustal`, Evidence (line 739).** Add: "A possible brother,
    Ea-šarrum son of Sîn-māgir (`person.ea_sharrum`), witnessed NBC 6764
    (28/III/Si 4) (**inferred**); the empty plot of Si 4 was bare land on the
    Euphrates bank bought from Waqar-abušu, next to Sîn-rēmēni son of Annum-piša."
    His fate stays unrevealed. Source: N.
24. **`person.sin_remeni`, Evidence (line 758).** Current: "**invented**." The name is
    attested at Ur (Sîn-rēmēni son of Annum-piša, Sîn-muštal's neighbour, NBC 6764,
    Si 4; Sîn-rēmēni son of Sîn-iqīšam, UET 5 255, Ha 36), and a name borne by an
    attested man goes only to him. Suggested: identify the rival merchant with
    Sîn-rēmēni son of Annum-piša, and replace "**invented**." with "**attested** —
    Sîn-rēmēni son of Annum-piša held land next to Sîn-muštal's plot in Si 4 (NBC
    6764). **invented**: his trade and rivalry". Otherwise rename him. Source: N.
25. **`person.sin_nur_matim`, Evidence (line 929).** Current: "**invented** person."
    The name is attested only as the father of the scribe Balmunamhe (seal, YOS 12
    67). Suggested: rename the gatekeeper (an id change touches code; the other
    agent's call), or make him that man and say so: "**attested** name — Sîn-nūr-mātim,
    father of the scribe Balmunamhe (YOS 12 67); **invented**: that he keeps the
    gate". Source: N; YOS 12 67.
26. **`person.iddin_amurrum`, Evidence (line 777).** Current: "**invented**; on the
    attested grain merchant's cellars …". The name is attested in these years only as
    a holder of Ningal turns (UET 5 870). Suggested: identify him with that man and
    add "**attested** — Iddin-Amurrum holds Ningal turns (UET 5 870); **invented**: his
    grain trade". `townspeople-precinct.md` already has him buy `person.zinu`'s
    turns in month VII of Si 11. Source: N; UET 5 870.
27. **`person.marduk_lamassasu`, Evidence (line 214).** Current: "Abisum's colonels are
    attested without names (N:city_and_people)". Replace with "Abisum's colonels are
    attested without names (N:city_and_people), but Munawwirum, UGULA GIDRI (YOS 12
    277, 14/XII/Si 7), is an attested colonel at Ur; the townspeople give him as the
    second colonel (`person.munawwirum`)". Source: N; YOS 12 277.

### `jobs.md`

28. **`job.fish_debt`, Claim (line 269).** Current: "Ubar-Ninazu owes the god's stores
    sixty baskets of fish from the rebel year". Replace with "Ubar-Ninazu owes the
    god's stores a barig and two sūtu of the king's fish, a year's worth from the rebel
    year". Source: UET 5 411.
29. **`job.fish_debt`, ask_witness row (line 488).** Current: "a notch for every fish
    Sîn-mudammiq took "for the temple", more than sixty." Replace with "a notch for
    every basket Sîn-mudammiq took "for the temple", more than the eighty sila
    owed." Source: UET 5 411.
30. **`job.fish_debt`, examine row (line 490).** Current: "An account headed "house of
    heralds", year of Rim-Sin: sixty baskets of fish, delivered." Replace with "An
    account headed "house of heralds", year of Rim-Sin: a shekel each from the houses
    of Kunî, Imguya and Sîn-iqīšam, and the king's fish, delivered." Source: UET 5
    536, 411.
31. **`job.land_rebel_purchase`, Variants (line 318).** Current: "**void** (0.3): the
    seller is dead; a new tablet cannot be sealed honestly." The seller is the living
    Iddin-Sîn son of Annum-pî-Ningal (`person.iddin_sin_annum_pi_ningal`, SVJAD 21),
    who stays in the old quarter until the last weeks and then goes to Larsa. Replace
    with "**void** (0.3): the seller sold under duress to pay a rebel's levy and will
    not seal again; the elders will not let a new tablet be sealed honestly." In
    Investigate (line 319), replace "The seller's family" with "The seller,
    Iddin-Sîn (`person.iddin_sin_annum_pi_ningal`)". Source: SVJAD 21; N.

### `places.md`

32. **`place.sesame_field`, People (line 228).** Current: "`person.ishtar_ili`;
    partners in the lease". Replace with "`person.ishtar_ili` (tenant),
    `person.aplatum`; the owner `person.ishtar_ilum`, whose partners in the lease are
    `person.ilsu_ibbisu` and `person.balmunamhe` (Bal'a)". Source: YOS 12 543.
33. **People cells naming unnamed figures.** Every figure drawn is a named person, so
    each People cell below loses its unnamed figures ("two soldiers of the garrison",
    "boatmen", "a donkey-man (unnamed, invented) and his son", …) and lists instead
    the townspeople who keep hours there (from the three district files). Current
    cells and their townspeople:

| Line | Place | Current text (the People cell) | Townspeople who keep hours there |
|---|---|---|---|
| 136 | `place.toll_station` | `person.ipiq_marduk` (toll officer), two soldiers of the garrison | `person.annum_pi_shamash`, `person.ea_rabi`, `person.erra_qurrad` |
| 137 | `place.merchants_assembly` | merchants gathering from midday; `person.sin_remeni`, `person.iddin_amurrum`, `person.balmunamhe` (sometimes); an old porter | `person.abum_kima_ilim`, `person.abum_waqar`, `person.adad_tillati`, `person.ea_sharrum`, `person.gimil_nanaya`, `person.iddin_nanaya`, `person.kuni`, `person.lustasim_ili`, `person.shamash_kinam_ide`, `person.shamash_liwwir`, `person.silli_amurrum`, `person.sin_iddinam_imgurrum`, `person.sin_imnanni`, `person.sin_ismeni`, `person.watar_shamash`, `person.zimri_hammu` |
| 138 | `place.tavern_reed_boat` | `person.beltani` (keeper), `person.yaskur_el` (often), drinkers | `person.abi_iddinam`, `person.abum_kima_ilim`, `person.abum_waqar`, `person.adad_tillati`, `person.beja`, `person.belanum`, `person.dada`, `person.damiq_ea`, `person.ea_rabi`, `person.erra_bani`, `person.erra_qurrad`, `person.gimil_nanaya`, `person.habil_dadu`, `person.ipqu_ea`, `person.ku_nanna`, `person.shamash_bani`, `person.shamash_kinam_ide`, `person.shumma_ilum`, `person.silli_amurrum`, `person.sin_abushu`, `person.sin_asared`, `person.sin_imgur`, `person.sirum`, `person.ubaya`, `person.warad_marduk`, `person.watar_shamash` |
| 139 | `place.house_of_sin_remeni_rival` | `person.sin_remeni`, his household, `person.warad_amurrum` (some days, fetching grain) | `person.gimil_nanaya` |
| 140 | `place.boat_landing` | boatmen; `person.ipiq_marduk`'s soldiers at boat arrivals; `person.sin_remeni` at dawn and in the morning, meeting the boats (buys tin, textiles and wool) | `person.abum_waqar`, `person.addu_tayyar`, `person.beja`, `person.belanum`, `person.damu_eribam`, `person.ea_rabi`, `person.erra_qurrad`, `person.ipqu_ea`, `person.itti_sin_milki`, `person.shamash_bani`, `person.shamash_liwwir`, `person.sin_imnanni` |
| 141 | `place.quay_market` | stallholders: a salt-seller, a reed-mat maker, a date-seller, an onion-seller (unnamed, invented); `person.beltani` at dawn with bread and beer; `person.sin_remeni` and `person.warad_amurrum` in the afternoon | `person.abi_iddinam`, `person.abum_kima_ilim`, `person.adad_tillati`, `person.addu_tayyar`, `person.akatiya`, `person.amat_tillati`, `person.baya`, `person.belessunu`, `person.damiq_ea`, `person.ea_rabi`, `person.gemetum`, `person.gimil_nanaya`, `person.huzalatum`, `person.iddin_ninsikila`, `person.ipqu_ea`, `person.itti_sin_milki`, `person.ku_nanna`, `person.lummani_ili`, `person.mannashu`, `person.muzuse`, `person.nur_estar`, `person.shamash_magir`, `person.shamash_muballit`, `person.sin_uselli_gimil_ilim`, `person.uri_liser` |
| 142 | `place.house_of_sin_mustal` | nobody; a soldier of the garrison checks the seal on the door at dawn | `person.ea_sharrum` |
| 143 | `place.quay_storehouse` | a storekeeper (unnamed), a watchman at night | `person.abum_kima_ilim`, `person.addu_tayyar`, `person.belanum`, `person.shamash_bani`, `person.sin_imnanni` |
| 144 | `place.donkey_yard` | a donkey-man (unnamed, invented) and his son | `person.ada`, `person.gimil_nanaya`, `person.habil_kinum` |
| 145 | `place.fish_landing` | `person.ubar_ninazu` (some days), marsh fishermen, the temple's fish clerk | `person.abum_kima_ilim`, `person.akatiya`, `person.annum_pi_shamash`, `person.belanum`, `person.damu_eribam`, `person.huzalatum`, `person.ilum_malik`, `person.ipqu_ea`, `person.ku_nanna` |
| 146 | `place.uruk_huts` | `person.ishtar_lamassi` and her family; other people from Uruk | `person.awilatum`, `person.ikrub_el` |
| 154 | `place.great_gate` | passers-by; `person.sin_nur_matim` (gatekeeper) by day; soldiers | `person.ada`, `person.gimil_marduk`, `person.ishum_ibnishu` |
| 155 | `place.gate_tower_post` | `person.marduk_lamassasu` (colonel) some days; `person.rish_shamash` and other soldiers | `person.gimil_marduk`, `person.habil_dadu`, `person.ishum_ibnishu` |
| 156 | `place.masons_yard` | `person.ibbi_ilabrat` (mornings), `person.sin_liwwir`, hired men, `person.yaskur_el` (from month IV of Si 11) | `person.abiisina`, `person.aham_arshi`, `person.erra_bani`, `person.ishum_ibnishu`, `person.shumma_ilum`, `person.taribum`, `person.ubaya` |
| 157 | `place.gatekeepers_house` | `person.sin_nur_matim` and his wife | none (drop the unnamed figure) |
| 158 | `place.ningishzida_temple` | a priest on fixed days (unnamed) | `person.sin_gimlanni` |
| 159 | `place.enki_temple` | `person.eridu_liwwir`; Enki purifiers | `person.ishtar_ilum`, `person.sin_liris` |
| 160 | `place.south_tower_rubble` | brick robbers at dusk; children | `person.abiisina`, `person.aham_arshi`, `person.dumqi_ishtar`, `person.habil_dadu`, `person.lummani_ili`, `person.shumma_ilum` |
| 161 | `place.gate_well` | water-carriers, women at dawn | `person.abiisina`, `person.aham_arshi`, `person.annum_pi_shamash`, `person.awat_aya`, `person.dumqi_ishtar`, `person.gimil_marduk` |
| 169 | `place.family_house` | the protagonist; `person.amat_ninsun` (the old slave woman who stayed) | `person.ahatum`, `person.ikrub_el` |
| 170 | `place.house_of_ili_ippalsam` | `person.ili_ippalsam`; from 10/X/Si 10 the front rooms are leased to `person.shumi_kum` | `person.imgur_sin` |
| 171 | `place.hendursag_chapel` | `person.lu_ninshubura` (chantry priest, days 1 and 15); worshippers | `person.ana_sin_emid`, `person.beli_iddinam`, `person.iddin_sin_annum_pi_ningal`, `person.imguya`, `person.nabi_shamash`, `person.nepeset_sin`, `person.shamash_ili`, `person.sin_iribam_scribe` |
| 173 | `place.cook_shop` | `person.ummi_tabat` (keeper), her nephew | `person.apil_ilisu_sin_ituram`, `person.appa`, `person.baya`, `person.iddin_nanaya`, `person.imguya`, `person.ipqatum`, `person.kuni`, `person.lu_nesaga`, `person.lustasim_ili`, `person.mutum_ilum`, `person.muzuse`, `person.nabi_shamash`, `person.nur_ilabrat`, `person.sin_iribam_scribe`, `person.sin_ismeni`, `person.uri_liser`, `person.uselli_ashgab` |
| 174 | `place.lane_of_booths` | booth-holders: a sandal-maker, a seller of clay plaques and amulets, a seller of copper needles, a dried-fish seller, a scribe who writes short letters (all unnamed, invented) | `person.ahatum`, `person.akatiya`, `person.apil_ilisu_sin_ituram`, `person.halqilum`, `person.iddin_sin_annum_pi_ningal`, `person.iltani`, `person.inanna_dingirmu`, `person.ipqatum`, `person.lustasim_ili`, `person.mattatum`, `person.muhaditum`, `person.nabi_shamash`, `person.nepeset_sin`, `person.nur_estar`, `person.sep_sin_balitum`, `person.sin_uselli_gimil_ilim` |
| 175 | `place.coppersmith` | `person.ili_turam` and an apprentice | `person.nur_ilabrat`, `person.puzur_ishtar` |
| 176 | `place.house_of_abisum` | `person.abisum`; `person.marduk_lamassasu`; `person.shumi_kum` (his scribe, lodging here); a steward; soldiers at the door | `person.awiliya`, `person.munawwirum`, `person.shamash_kinam_ide`, `person.zimri_hammu` |
| 177 | `place.school_house` | `person.awil_ilim` (teacher), two or three boys | `person.iddin_nanaya`, `person.kubbutija`, `person.sin_ibnisu` |
| 187 | `place.purification_priests_house` | `person.enamtisud` (old head of house), his grandson `person.lipit_ea_younger` (student), household | `person.apil_ilisu`, `person.shumum_libshi`, `person.sin_ma_ilum` |
| 189 | `place.house_of_e_igidubi_isilim` | `person.e_igidubi_isilim`, his household | `person.shamash_muballit` |
| 192 | `place.house_of_ibbi_ilabrat` | `person.ibbi_ilabrat`, his great-grandson (invented) | none (drop the unnamed figure) |
| 193 | `place.little_square` | water-carriers; `person.lamassani` at dawn | `person.ah_kalla`, `person.awiliya`, `person.daqqiya`, `person.inbi_ilisu`, `person.lipit_eshtar`, `person.shamash_magir`, `person.shumum_libshi`, `person.simat_sin`, `person.sin_ma_ilum`, `person.uri_liser` |
| 205 | `place.ziggurat_terrace` | priests of Nanna; on festival days crowds | `person.munawwirum`, `person.warad_marduk` |
| 206 | `place.dublamah` | the gudu₄ prebend-holders of the Dublamah who run the oath ritual | `person.sin_magir_dublamah` |
| 207 | `place.gate_of_nanna` | elders on court days (days 1 and 15, morning; engine venue `elders`); litigants; the emblem of Nanna | `person.ah_kalla`, `person.ana_sin_emid`, `person.apil_ilisu_sin_ituram`, `person.awiliya`, `person.halqilum`, `person.ibbi_lisi`, `person.iddin_sin_annum_pi_ningal`, `person.sha_nanaya`, `person.shamash_magir`, `person.shamash_mushallim`, `person.silli_amurrum`, `person.sin_tappe`, `person.sin_uselli_wa` |
| 208 | `place.ningal_temple` | Ningal prebend-holders: porters and sweepers (`person.sinni` among them); `person.ba_amu` | `person.apil_ilisu`, `person.daqqiya`, `person.erishti_aya`, `person.iddin_ninsikila`, `person.lu_amar_sin`, `person.munawwirum`, `person.namti`, `person.nidnat_sin`, `person.ninurta_gamil`, `person.silli_amurrum`, `person.sin_lidish`, `person.sin_ma_ilum`, `person.zinu` |
| 209 | `place.gipar_court_c7` | priests; visitors who come to see the stela | `person.iddin_ninsikila`, `person.namti`, `person.sin_eribam`, `person.sin_tappe`, `person.ur_dukuga` |
| 210 | `place.en_cemetery` | a watchman of the Gipar (unnamed) | `person.simat_sin` |
| 211 | `place.ganunmah` | `person.annum_pi_sin` (finance chief), `person.sin_ibbisu` (receiver), `person.sin_semi` (some days), clerks, porters | `person.ah_kalla`, `person.ana_pani_ilim`, `person.appa`, `person.daya`, `person.ea_rim_ili`, `person.munawwirum`, `person.nidnat_sin`, `person.shamash_muballit`, `person.shep_sin`, `person.warad_ilishu` |
| 212 | `place.ningublaga_temple` | judges or the mayor with elders on court days (days 8 and 22, morning–midday; engine venue `judges`); the god's weapon | `person.sin_bel_dumqi`, `person.sin_uselli_kn` |
| 213 | `place.inanna_temple` | a priestess-doorkeeper (unnamed) | `person.lipit_eshtar`, `person.nepeset_sin`, `person.sin_ismeni`, `person.sin_uselli_wa` |
| 214 | `place.nanna_great_court` | priests, herdsmen bringing flocks for inspection, offering-bearers | `person.ah_kalla`, `person.apilsha`, `person.dada`, `person.ea_rim_ili`, `person.ibbi_lisi`, `person.lu_amar_sin`, `person.shamash_mushallim`, `person.sin_eribam`, `person.sin_imgur`, `person.sin_ismeni`, `person.sin_liris`, `person.sin_tappe`, `person.sin_uselli_wa`, `person.sirum` |
| 222 | `place.villa_of_balmunamhe` | `person.balmunamhe`, `person.ishtar_ili` (his tenant farmer, days), household | `person.abum_kima_ilim` |
| 223 | `place.shut_villa` | nobody (its owners left in Si 9); after month II of Si 11 squatters from Uruk | none (drop the unnamed figure) |
| 224 | `place.temple_date_grove` | gardeners of the temple; at harvest pickers | `person.daqqiya`, `person.ea_bel_ili`, `person.ninurta_gamil`, `person.sep_sin_balitum`, `person.sin_asared` |
| 225 | `place.threshing_floor` | farmers in months I–III; at other times boys and dogs | `person.ea_kuri`, `person.iddin_sin_annum_pi_ningal`, `person.sin_iddinam_imgurrum`, `person.sin_magir_oxen` |
| 226 | `place.canal_sluice` | a canal-keeper (unnamed) | `person.amri_ilishu`, `person.enlil_bani` |
| 227 | `place.fishermans_hut` | `person.ubar_ninazu` and his daughter | `person.huzalatum` |
| 228 | `place.sesame_field` | `person.ishtar_ili`; partners in the lease | `person.apil_adad`, `person.aplatum`, `person.ishtar_ilum` |
| 229 | `place.sheepfold` | a shepherd of the temple flocks (unnamed) and his boy | `person.dingir_mansum`, `person.gurudum` |

### `heavens.md`

34. **`report.priestess_ghosts`, Cause (line 151).** Current: "no en-priestess has
    made their offerings for forty years". Replace with "no en-priestess has made
    their offerings for sixty years". Source: the row's own evidence (no en-priestess
    since 1802), and 1802 to 1740 is about sixty-two years.

### `client/README.md`

35. **Passers (lines 261–264).** Current: "Non-interactive **passers** (wanted,
    operator ruling: porters, water-carriers, children) walk street loops for life;
    they are drawn at 85 % contrast, never carry an interaction prompt. Their number
    per district: …". Replace the passage with "No anonymous passers are drawn:
    every figure in the city is a named person who can be spoken to
    (`docs/world/townspeople.md`). Townspeople walking between their spots at the
    change of watch give the streets their life." Source: the rule at the head of
    this file.
36. **Slow-machine steps (line 935).** Current: "… smoke reduced to one puff →
    passers off → lamp glows flat …". Replace with "… smoke reduced to one puff →
    lamp glows flat …". Follows from item 35.
37. **Open questions (line 1197).** Current: "The operator's rulings on weather,
    cuneiform forms, badges, sound, the ziggurat and passers-by are applied above".
    Replace "and passers-by" with "and the townspeople (no anonymous passers)".
    Follows from item 35.

### Naming decisions (items 24–26)

A name borne by an attested man of Ur goes only to him. For each principal whose
invented name is attested:

- **Sîn-rēmēni** (`person.sin_remeni`), the rival merchant: **identified** with
  Sîn-rēmēni son of Annum-piša, who held land next to Sîn-muštal's plot in Si 4 (NBC
  6764). Nothing the tablets say of him conflicts with the written life (a merchant
  of the quay, once a chief-of-five under Sîn-muštal): his neighbourhood to Sîn-muštal
  fits it. `people.md` now marks the land and the father attested and the trade and
  rivalry invented; his father's name is on his seal. Sîn-rēmēni son of Sîn-iqīšam
  (UET 5 255, Ha 36) is an older homonym and is not tied to him.
- **Sîn-nūr-mātim** (`person.sin_nur_matim`), the keeper of the great gate:
  **renamed** Nergal-ḫāzir (`person.nergal_hazir`), "Nergal helps", a name of the
  Nippur name stock (Stone; N:ordinary_lives_and_names) that no attested person of
  Ur bears. The only attested Sîn-nūr-mātim of Ur is the father of the scribe
  Balmunamhe (YOS 12 67); the gatekeeper is a poor muškēnum with a wife and no son
  (Awat-Aya's entry) who sells the gate's doors to Balmunamhe, so making him that
  scribe's father conflicts with both lives. The id change is carried through
  `people.md`, `places.md`, `jobs.md`, `lessons.md`, `events.md`, the townspeople
  files, the content converters, the content files and the tests.
- **Iddin-Amurrum** (`person.iddin_amurrum`), the grain merchant: **identified**
  with the Iddin-Amurrum who holds Ningal turns in Si 12 (UET 5 870). A grain merchant
  buying temple turns fits the record (merchants bought prebend shares at Ur), and
  `townspeople-precinct.md` already has him buy Zinû's turns in month VII of Si 11.
  `people.md` marks the turns attested and the grain trade invented.

### Notes kept for the record (no change asked)

- **UET 5 268** is dated 19/IV/Si 11 in A4's catalogue and CDLI, 19/V in A4's
  edition; `people.md` already writes "19/IV(V)".
- **UET 5 485** (the barber Elmešum's barley) is 2/I/Si 11 in A4, day 29 in CDLI's
  transliteration; `townspeople-old-quarter.md` follows CDLI (29/I/Si 11).
- **YOS 12 334** is dated 9/I/Si 11; `calendar.md` plays it on day 15, and the
  townspeople follow the calendar.
- **`person.sin_mustal`'s secret** ("His fate. The game never reveals it.") stands;
  no townsperson reveals it.
- **Zinû** (`person.zinu`, invented, precinct) shares a name with an attested Zinu
  of Larsa, not of Ur; the naming rule is about men and women of Ur, so it stands.
