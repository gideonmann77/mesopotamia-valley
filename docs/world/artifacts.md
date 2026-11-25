# The originals: artifacts behind the game's citations

The game cites its evidence on every record mark (client §5.0 rule 4): "UET 5 411", "the
Laws of Hammurabi §116", "Woolley and Mallowan 1976". This file specifies the **artifacts**:
one entry for each original object, text or record that those citations point to, with
where it is, what can be shown of it (photographs, transliteration, translation) and under
what rights. The player reaches them from the "From the record" popover (client §5.14).

This file holds the conventions, the rules by which the converter reads the evidence, the
tables that link citations to artifacts, and the short descriptions written for the game. It
holds **no source texts**: transliterations, translations and summaries are moved by the
converter, unchanged, from the two research notes. Texts are referred to here by identifier
only ("UET 5 411", "LH 116").

## Sources

| Source | What it gives |
|---|---|
| `research_notes/Original artifacts/tablets.md` | §2 master table (one row per cited tablet: citation, CDLI number, museum and excavation numbers, holder, photo, copy, transliteration and translation availability, rights class, game elements citing it); §3 full entries for the top 60 (labelled fields, transliteration block, labelled summary, working or published translation, rights, local images, a note for the player); §4 not found; §5 rights by institution; §1 the citation errors |
| `research_notes/Original artifacts/laws_objects_sites.md` | six group tables (§1 law collections, §2 inscriptions and monuments, §3 letters and literature, §4 excavation records, §5 objects, §6 sign forms); §1.A–B law paragraphs with transliteration, translation or summary and correction notes; §2.A year names; §3.A letter texts; not found; misattributions; rights; gaps and conflicts |
| `var/artifacts-staging/tablets/*/`, `var/artifacts-staging/other/*/` | staged images, each folder with a `rights.txt` (holder, creator, licence, credit, source page, files) |

The converter is `tools/content/artifacts-convert.ts`; it writes
`src/back-to-ur/content/data/artifacts.json` (engine §3.22), the images under
`src/back-to-ur/web/artifacts/` and `src/back-to-ur/web/artifacts/CREDITS.md`.

## Kinds and identifiers

Every artifact has an identifier `artifact.<slug>` and one kind.

| Kind | What | Shown in "The originals" under |
|---|---|---|
| `tablet` | a clay tablet cited by publication or museum number, or a group of tablets | Tablets |
| `letter` | a letter, or a group of letters | Letters |
| `law` | a law collection, or one paragraph of it | Laws |
| `inscription` | a royal inscription, a monument, a stamped brick, a list of year names | Inscriptions |
| `object` | an object of daily life, cult or trade | Objects |
| `site` | an excavation record, a report, a photograph or plan of the site | Excavation records |
| `sign` | a sign list or sign forms | Sign forms |

Slugs:

- **A tablet entry** (tablets.md §2) takes its slug from its citation, corrected where the
  note corrects it: the series in lower case joined to its volume, then `_` and the number
  (`UET 5 411` → `uet5_411`, `AbB 13 21` → `abb13_21`, `UET 6/2 401` → `uet6_2_401`); a
  one-number series is joined to its number (`TS 58` → `ts58`, `BM 106470` → `bm106470`).
  Its kind is `letter` where CDLI's genre begins "Letter", otherwise `tablet`.
- **A law paragraph** is `<collection>_<n>`: `lh_116`, `le_11`, `li_9`, `lu_28`,
  `as_7` (the Edict of Ammi-ṣaduqa). Its kind is `law`, and it is **part of** its
  collection's artifact (below), whose pictures it shows.
- **A group row** (laws_objects_sites.md) takes the id, kind and description given in
  [Group rows](#group-rows). A row that is the same object as a tablet entry is merged into
  that tablet (the tablet keeps its id; the row adds its pictures, links and kind).

## What an artifact holds

Engine §3.22 is the schema. In words, each artifact has:

- **title**: plain words. A tablet's title is its citation; a group row's is its Item, without
  bracketed numbers and markup; a law paragraph's is "Laws of Hammurabi §116".
- **cites**: the citation keys it answers to ([Citation keys](#citation-keys)).
- **about**: two or three short sentences on what it is, written for the game: the
  [Group rows](#group-rows) and [Descriptions](#descriptions) tables, otherwise the
  [generated description](#generated-descriptions).
- **date**, **findspot**, **holder**, **museum number**, **physical notes**: from the note's
  fields (below); absent when the note gives none.
- **images**: each copied picture with its file, alt text, view, creator, licence, credit
  line and source page ([Rights](#rights)).
- **texts**: the transliteration (lines, with its source and licence) and a rendering with
  an explicit **status**:

  | Status | When | Shown as |
  |---|---|---|
  | `published` | a published translation the notes give whole and under terms that allow it: CDLI's line translations, King's translations of the Laws of Hammurabi (1910/1915) and of the letters of Hammurabi (1898–1900), CDLI's year-name translations | "Published translation: {source}." |
  | `working` | a "Working translation" of tablets.md (made from the CDLI transliteration) | "Working translation made for the game; not a scholarly edition." |
  | `summary` | a labelled summary ("What it says (summary, not a translation)", "Plain summary", "Summary only") | "Summary, not a translation." |

  Where a note gives a published translation and a summary, the translation is used, except
  for the letters in [Translations left out](#translations-left-out). A law paragraph keeps
  the note's correction note, if any, as **correction** (shown under the translation), and
  where King and Harper are both given, King is the translation and Harper is not shown;
  Harper is used where King is not given. A paragraph the notes give no rendering of says so
  in **unknown** ("No open translation or summary of this paragraph was found, so only the
  transliteration is shown.").
- **links**: each external record, labelled ("CDLI record P415289", "British Museum
  collection", "Penn Museum collection", "ARCHIBAB edition (French)", "Electronic
  Babylonian Library", "Yale Peabody record", "hand-copy on CDLI", the publication). Links
  the note reports as dead (Penn `object.php`, Ur Online) are left out.
- **rights**: the note's rights paragraph or rights cell, moved unchanged.
- **unknown**: what is not known or is disputed: the note's sentences that say so, the
  bullets of [Notes that belong to an original](#notes-that-belong-to-an-original), and,
  where the two notes disagree, a line naming the disagreement.
- **corrected**: for an artifact a game file cites wrongly, the visible note of
  [Wrong citations](#wrong-citations).
- **spoiler**: see [Spoilers](#spoilers).
- **used_by**: the game element ids the notes say cite it (the master table's "Game elements
  citing it", the group tables' "What the game uses it for"), kept only where the id exists.
- **examples**: the tablet kinds it is the real example of ([Real examples](#real-examples)).

## How the notes are read

The converter reads by structure and stops with an error naming the identifier it could not
read; it never guesses.

**tablets.md.** §2 is a table with exactly the columns Rank, Citation, CDLI, Museum no. /
excavation no., Holder, Photo, Copy, ATF, Transl., Rights class, Game elements citing it. A
citation "AbB 12 21 (= AbB 13 21)" is the game's citation and the corrected one. §3 entries
are headed `### n. CITATION` (or `CITATION (correctly CITATION)`); within an entry:

- `- **Label:** value` bullets are fields (several `**a:** x; **b:** y` on one line give
  each): Museum no., excavation no., holder, Provenience, period, genre, dates referenced
  (CDLI), and the record links (CDLI, CDLI photo, CDLI lineart, British Museum, Penn Museum,
  Yale Babylonian Collection, Electronic Babylonian Library, ARCHIBAB).
- `**What it says (summary, not a translation):**` is the summary.
- `**Transliteration (…)**` is followed by a fenced block of ATF lines; the header lines
  `&P…` and `#atf:` are dropped, all others kept as written.
- `**Translation (…)**` is followed by a quotation (`> …`), the published translation.
- `**Working translation** (…):` is the working translation.
- `**Rights:**`, `**Local images:**` and `**For the player:**` are the rights paragraph, the
  staged folder, and the physical notes.

**date**: the first CDLI date with a day ("Samsu-iluna.12.08.03" is written "3/VIII/Si 12",
Rīm-Sîn II "15/XII/Rīm-Sîn II 2", Hammurabi "Ha"), else the first date, else the period.
**findspot**: the provenience, with the sentence of the physical notes that begins
"Findspot:" or "Found in" when there is one. **holder**: the holder field; **museum number**:
the museum and excavation numbers. A master-table row with no full entry gives its holder,
numbers, CDLI link and rights class only.

**laws_objects_sites.md.** Every table headed Item, What the game uses it for, Holder and
number, Record URL, Image URL(s), Licence and rights class, Text and translation
availability, Local path is a group table; its group is the number of the `## n.` section
above it. A row's holder is its Holder and number cell; its links are the links of the
Record URL and Holder cells; its rights are its licence cell; its staged folders are the
`var/artifacts-staging/other/<folder>/` paths of its Local path cell; its `cites` are the
citation keys of its Item and Holder cells (keys that a tablet entry already holds stay with
the tablet).

- `#### LH §n`, `#### LE §n`, `#### LI §n` sections: `*Transliteration (…)*:` (one line, line
  breaks of the original written " / "), `*King (…)*:`, `*Harper (…)*:`, `*Plain summary
  (…)*:`, and `*CORRECTION NOTE. …*` or `*NOTE. …*`. The transliteration is split at " / "
  into lines.
- The Laws of Ur-Namma paragraph after §1.B gives "Plain summaries (not translations):"
  split at ";" into paragraph summaries (`§§6–7` gives both paragraphs).
- The Edict of Ammi-ṣaduqa row's text cell gives "Summary only:" split the same way.
- §2.A: `- **Si 10**: transliteration — "translation" (reference)`; Samsu-iluna's year names
  go to the artifact of the row "Samsu-iluna year names 10–12", Rīm-Sîn II's to "Rīm-Sîn II
  year names". The translation is CDLI's (status `published`).
- §3.A: each bold lead (`**LIH 33 = …**`, `**Nanni to Ea-nāṣir — UET 5 81 …**`) begins a
  letter; its fenced block is the transliteration, its quotation the published translation,
  its `*Plain summary …*` the summary. LIH 33 belongs to the "AbB 2 letters" row; the Nanni
  letter to UET 5 81.

A sentence of a note that names a project file (`….md`, the research notes) or a game id
(`person.…`, `item.…`) is about the game, not the original, and is left out of what the
artifact shows.

**rights.txt** is `key: value` lines; indented lines continue the previous value; under
`Files:` each indented line is a file with its size. When a record lists no files, the
folder's image files are its files.

## Rights

An image is copied into the repository **only** when its `rights.txt` puts it in one of these
classes; every other image is link only (its source page is one of the artifact's links).

| Class | Recognised by | Credit line used |
|---|---|---|
| Wikimedia Commons | a `file page` on commons.wikimedia.org and a licence that is Public domain, CC0, CC BY or CC BY-SA (any version) | the record's required attribution line |
| Met Open Access | licence "Open Access, CC0" | the record's suggested line |
| Yale Babylonian Collection | licence CC0 and holder Yale, served by CDLI | the record's courtesy credit |
| British Museum | holder British Museum and licence CC BY-NC-SA 4.0, from the Museum's own page | the Museum's required credit |
| The 2023 open-access paper | licence CC BY-SA 4.0 stated in the 12th ICAANE volume (Otto 2023, figures 1–7) | the record's required attribution line |

Link only in this pass: Penn Museum photographs (their terms are not an open licence), CDLI
hand-copies, the Louvre's and Geneva's own photographs, the plates of UE VII (1976), the
literature corpus (ETCSL), and anything else.

Each copied image is resized to at most **1600 px** on its long side (and a thumbnail of at
most 160 px is made beside it), stored under `src/back-to-ur/web/artifacts/<slug>/`, and
listed in `src/back-to-ur/web/artifacts/CREDITS.md` (file, holder, creator, licence, source
page, credit line). The whole set stays under about 40 MB. Alt text is "{title}: {view}",
where the view is the record's own description of the picture (its `item` line, or "photograph
1 of 9" for a museum's numbered set). `bin/ur check-content` (engine §3.18 check 12) verifies
that every image an artifact names exists, has complete rights metadata from an allowed
class, and that no other file is in `web/artifacts/` but `CREDITS.md`.

### Translations left out

The two notes disagree about the licence of the published translation of these letters
(tablets.md gives it as open; laws_objects_sites.md as link only). The translation is not
included: the artifact shows the notes' labelled summary, links to the publication, and says
in **unknown** that the two notes disagree about the translation's licence.

| Citation |
|---|
| UET 5 81 |
| UET 5 9 |
| BIN 7 41 |

## Citation keys

A citation key is an identifier in its standard spelling (`src/back-to-ur/content/cite-keys.ts`):

| Form in a source line | Key |
|---|---|
| a series cited by volume and number: UET, YOS, AbB, BIN, CT, TCL, CUSAS, OECT (`UET 5 411`, `UET 5, 0868`, `UET 6/2 401`) | `UET 5 411` |
| a list after one: `YOS 12 354, 356`; `AbB 12 5 = BM 97128; 12 6` | `YOS 12 356`, `AbB 12 6` |
| a one-number series or museum prefix: TS, SCT, SVJAD, MAH, NBC, BM, YBC, CBS, IM, LIH, AO, VA (`SVJAD 21:4` → `SVJAD 21`) | `TS 58` |
| a Penn number `UM 52-30-275` | `UM 52-30-275` |
| a CDLI number `P415289` (also "the Cuneiform Digital Library Initiative P415289") | `P415289` |
| `LH §116`, `LH §§114–116`, `the Laws of Hammurabi §§100–107`; LE, LU, LI, `AṢ §7`, `the Laws of Eshnunna §11` | `LH 116` (one key per paragraph) |

Leading zeros are dropped. A number followed by "/" (a date), "pp." or "BCE" is never read as
a tablet. An artifact answers to its citation and corrected citation, its museum and
excavation numbers, its CDLI number, the keys of its row, and its [named works](#named-works).

A law citation none of whose paragraphs has an artifact of its own (the notes give only some
paragraphs) leads to its collection's artifact.

A record mark leads to an artifact when the thing's source line names one of its keys or one
of its named works, or when the notes name the thing among the artifact's users, or by the
[Further links](#further-links) table. A spoiler artifact is never reached before the ending.

### Named works

A source line that contains the phrase leads to the artifact.

| Phrase | Artifact |
|---|---|
| Ur Excavations VII | `artifact.ue_vii` |
| Otto 2023 | `artifact.otto_2023` |
| Hafford, Einwag and Otto 2023 | `artifact.maao_9` |
| MAAO 9 | `artifact.maao_9` |

### Wrong citations

A game file that cites the wrong reference still leads to the right artifact, which shows the
note in the last column.

| Cited in the game as | Artifact | Note shown |
|---|---|---|
| AbB 12 21 | `artifact.abb13_21` | Cited in the game as AbB 12 21; this letter is AbB 13 21. |
| AbB 12 46 | `artifact.abb13_46` | Cited in the game as AbB 12 46; this letter is AbB 13 46. |
| AbB 12 6 | `artifact.abb13_6` | Cited in the game as AbB 12 6; this letter is AbB 13 6. |
| AbB 12 65 | `artifact.abb13_65` | Cited in the game as AbB 12 65; this letter is AbB 13 65. |
| AbB 12 4 | `artifact.abb13_4` | Cited in the game as AbB 12 4; this letter is AbB 13 4. |
| AbB 12 12 | `artifact.abb13_12` | Cited in the game as AbB 12 12; this letter is AbB 13 12. |

### Further links

For things whose source line names no key but whose subject is the artifact.

| Game element | Artifact |
|---|---|
| `codex.coda` | `artifact.uet5_868` |
| `codex.ningal_rota` | `artifact.uet5_868` |
| `codex.weighing_silver` | `artifact.duck_weights` |
| `item.scale_weights` | `artifact.duck_weights` |

### Real examples

The tablet viewer (client §5.6) offers, for a tablet whose kind is known, a real tablet of
that kind.

| Tablet kind | Artifact |
|---|---|
| loan | `artifact.uet5_411` |
| receipt | `artifact.yos12_329` |
| sale | `artifact.yos12_42` |
| lease | `artifact.uet5_202` |
| partnership | `artifact.yos12_543` |
| pledge | `artifact.bm106470` |
| verdict | `artifact.uet5_254` |
| no_claim | `artifact.ts58` |
| lost_certificate | `artifact.uet5_586` |
| royal_pass | `artifact.abb2_84` |
| letter | `artifact.uet5_81` |
| exercise | `artifact.school_tablets` |

## Spoilers

An artifact dated after the game's last month that records the end of the city is a spoiler:
it carries `spoiler: true`, never reaches the content bundle, and is shown only where the
spec already shows spoilers (after the ending: the record pages of the epilogue and "What the
record says", client §5.13).

| Artifact | Why |
|---|---|
| `artifact.uet5_868` | the last dated tablet from Ur (3/VIII/Si 12), the Ningal rota |

## Notes that belong to an original

The bullets of laws_objects_sites.md "Misattributions to avoid" and "Gaps and conflicts", and
of tablets.md §4, become **unknown** lines of the artifacts below (a bullet whose citation keys
name an artifact goes to that artifact too).

| Bullet begins | Artifacts |
|---|---|
| "House of Abraham" | `artifact.house_of_abraham` |
| The ziggurat facade | `artifact.modern_photographs`, `artifact.matson_photographs` |
| Pazuzu | `artifact.humbaba_faces` |
| Ur III objects | `artifact.ur_namma_brick`, `artifact.duck_weights` |
| Objects from elsewhere | `artifact.liver_models`, `artifact.plaque_harpists`, `artifact.bull_man`, `artifact.samsu_iluna_kish`, `artifact.sin_iddinam_barrel`, `artifact.cylinder_seals`, `artifact.dilmun_stamp_seal` |
| LH translation errors | `artifact.laws_of_hammurabi` |
| The UE VII catalogue columns | `artifact.ue_vii`, `artifact.uet1_146` |
| The Commons Warad-Sîn cylinder | `artifact.warad_sin_wall` |
| The Nanni ATF | `artifact.uet5_81` |
| Sîn-iddinam's clay barrel at Ur | `artifact.sin_iddinam_barrel` |
| Edict of Ammi-ṣaduqa | `artifact.edict_ammi_saduqa` |
| Enanedu foundation nail image | `artifact.enanedu_nail` |
| Lentil-shaped school tablet | `artifact.school_tablets` |
| "Road to Emar" itinerary | `artifact.road_to_emar` |
| Ur Online | `artifact.ur_online` |

## Group rows

One line per row of the group tables, by the beginning of its Item cell. "= citation" merges
the row into that tablet entry.

| Item begins | Id | Kind | What it is |
|---|---|---|---|
| Laws of Hammurabi stele | `laws_of_hammurabi` | law | The stone stele on which Hammurabi of Babylon had his laws carved, with the king standing before the sun god at its top. It is now in the Louvre; its paragraphs are cited throughout the game. |
| Copy of LH found at Ur | `lh_copy_ur` | law | A clay fragment of the Laws of Hammurabi found on the city wall of Ur: the laws were copied in the city. |
| Hammurabi stela at Ur | = UET 1 146 | inscription | Fragments of a stone monument of Hammurabi that stood in a court of the Gipar at Ur. Its text is a dedication; it is not known to be the law collection. |
| Laws of Eshnunna | `laws_of_eshnunna` | law | Laws of the kingdom of Eshnunna, older than Hammurabi's, known from tablets found at Tell Harmal. Their tariff of prices and wages is often cited. |
| Laws of Ur-Namma | `laws_of_ur_namma` | law | The oldest known law collection, in Sumerian, from the reign of Ur-Namma of Ur, known from later copies, one of them found at Ur. |
| Laws of Lipit-Ištar | `laws_of_lipit_ishtar` | law | The Sumerian laws of Lipit-Ištar, king of Isin, known from school copies. |
| Edict of Ammi-ṣaduqa | `edict_ammi_saduqa` | law | A later Babylonian king's decree cancelling debts: the best-kept example of the kind of edict that voided debts at Ur in Samsu-iluna's year 8. |
| Warad-Sîn's Ur-wall inscription | `warad_sin_wall` | inscription | A building inscription of Warad-Sîn, king of Larsa, on his work on the wall of Ur, known from a clay cylinder found at Babylon and from copies at Ur. |
| Enanedu's foundation nail | `enanedu_nail` | inscription | A clay foundation nail of Enanedu, high priestess of Ur and sister of Warad-Sîn and Rīm-Sîn, on her rebuilding of the Gipar. |
| Enanedu's stone tablet in Gipar C7 | = UET 1 137 | inscription | A stone tablet of Enanedu found in the Gipar, on her care for the burial place of the earlier high priestesses. |
| Sîn-iddinam's clay barrel at Ur | `sin_iddinam_barrel` | inscription | A clay barrel of Sîn-iddinam of Larsa reported from Ur but not found in the online catalogues. The picture is another of his inscriptions, a prism on canal works, for comparison. |
| Hammurabi's letter to Sîn-iddinam | `hammurabi_letter_ao5420` | letter | A letter of Hammurabi to Sîn-iddinam, his governor in the south, now in the Louvre: one of the letters that show how Babylon ruled Larsa and Ur. |
| Samsu-iluna's Kiš inscription | `samsu_iluna_kish` | inscription | A building inscription in Sumerian and Akkadian of Samsu-iluna, the king who ruled Ur in 1740, written on clay cones. The cone pictured is in Chicago. |
| Samsu-iluna year names 10–12 | `yearnames_samsu_iluna` | inscription | The formulas by which years 10 to 12 of Samsu-iluna were named on contracts. Year 11 is known in two versions, one saying the wall of Ur was pulled down and one that it was built. |
| Rīm-Sîn II year names | `yearnames_rim_sin_ii` | inscription | The year formulas of the rebel king Rīm-Sîn II, written on tablets at Ur during the revolt. |
| Warad-Sîn and Rīm-Sîn I year names | `yearnames_larsa` | inscription | The year formulas of the two kings of Larsa who ruled Ur before Hammurabi took it. |
| Ur-Namma bricks / ziggurat | `ur_namma_brick` | inscription | A baked brick stamped with the name of Ur-Namma, who built the ziggurat of Ur three centuries before 1740. This one carries an animal's paw prints. |
| Išme-Dagan brick from Ur | `ishme_dagan_brick` | inscription | A brick stamped with the name of Išme-Dagan, king of Isin, from his building at Ur. |
| Nabonidus cylinder from the Ur ziggurat | `nabonidus_cylinder` | inscription | A clay cylinder of Nabonidus from the ziggurat of Ur, written more than a thousand years after 1740, when the ziggurat was rebuilt. |
| Disk of Enheduanna | `enheduanna_disk` | object | A stone disk showing Enheduanna, the first high priestess of Ur, at an offering. It was found in the Gipar and is far older than 1740. |
| Inscribed brick (Met) | `inscribed_brick_met` | inscription | An inscribed royal brick of the Isin-Larsa kings, of the kind built into the temples of Ur. |
| Nanni's complaint to Ea-nāṣir | = UET 5 81 | letter | Nanni's letter to Ea-nāṣir complaining of poor copper and of how his messengers were treated, found in a house at Ur. |
| List of gifts to Ningal | `gifts_to_ningal` | tablet | A tablet listing offerings to the goddess Ningal, tied to the voyages to Dilmun. |
| AbB 2 letters | `abb2_letters` | letter | Letters of Hammurabi to Sîn-iddinam at Larsa on taxes, canals and lawsuits. King translated several of them in 1898–1900. |
| AbB 12 and 13 letters | `abb12_13_letters` | letter | Old Babylonian letters in the British Museum, edited in volumes 12 and 13 of the series of Old Babylonian letters. |
| AbB 9 letters | `abb9_letters` | letter | Old Babylonian letters at Yale, edited in volume 9 of the series of Old Babylonian letters. |
| ETCSL compositions | `etcsl` | tablet | Sumerian literary works the game draws on, among them the laments for Ur, as translated by the Oxford corpus of Sumerian literature. The picture is a tablet of the Lament for Ur. |
| Yale culinary tablets | `yale_culinary` | tablet | Three Old Babylonian tablets of recipes at Yale, the oldest known cookery texts. |
| "Road to Emar" itinerary | `road_to_emar` | tablet | An Old Babylonian itinerary of the road up the Euphrates, not yet found in an open record. |
| School tablets | `school_tablets` | tablet | Exercises from Old Babylonian schools: a teacher's model with a pupil's copy beneath it, and a drawing of a syllabary exercise from Nippur. |
| UE VII | `ue_vii` | site | Woolley and Mallowan's report on the Old Babylonian houses, streets and temples of Ur, published in 1976. Nearly every place in the game is drawn from it. |
| Ur Online | `ur_online` | site | The joint online record of the Ur excavations by the Penn Museum and the British Museum, with a location for each house and street. |
| Penn Museum and BM archive photographs | `ur_field_photographs` | site | Photographs taken during Woolley's excavations of the 1920s and 1930s, kept in Philadelphia and London. |
| LMU / Ur Region excavations | `otto_2023` | site | The excavations at Ur in 2017–2019, which found an Isin-Larsa house with its kitchen, cult furniture and vaulted tomb, and asked when the city recovered after 1739. |
| MAAO 9 | `maao_9` | site | The 2023 volume on the newer excavations at Ur, among them its weights. |
| 1930s photographs | `matson_photographs` | site | Photographs of Ur taken in the 1930s, after Woolley's digging and before the ziggurat was restored. |
| RAF aerial photograph | `raf_aerial` | site | An air photograph of Ur by the Royal Air Force, published in 1929. |
| Modern photographs | `modern_photographs` | site | Ur today. The face of the ziggurat seen now is a restoration of the 1960s to 1980s, not its look in 1740. |
| "House of Abraham" | `house_of_abraham` | site | A modern reconstruction at Ur of an Isin-Larsa courtyard house, named by tradition after Abraham; nothing ties it to him. |
| Site plans | `site_plans` | site | Plans of Ur and of No. 1 Old Street, redrawn after Woolley. |
| Duck weights | `duck_weights` | object | Stone weights shaped like a sleeping duck, against which silver was weighed. Šulgi's two-mina weight from Ur is three centuries older than 1740. |
| Cylinder seals | `cylinder_seals` | object | Old Babylonian cylinder seals, rolled across wet clay to seal a document; one shows a worshipper led before a god. Neither is from Ur. |
| Dilmun stamp seal | `dilmun_stamp_seal` | object | A stamp seal of the Dilmun kind, used by the Gulf merchants Ur traded with. It is not from Ur. |
| Indus-type weight / Dilmun-type copper ingot | `indus_weight_copper_ingot` | object | Cube-shaped stone weights of the Indus kind and copper ingots from Dilmun, goods of the Gulf trade. No open picture was found. |
| Terracotta plaques: couple | `plaque_couple` | object | Moulded clay plaques of an embracing couple, kept in houses: one from Ur in London, one in New York. |
| Terracotta plaques: harpists | `plaque_harpists` | object | Clay plaques of harpists from the houses of Ur. The picture is a related plaque of boxers and musicians from Larsa. |
| Terracotta plaques: wrestlers/boxers | `plaque_wrestlers` | object | Clay plaques of wrestlers or boxers from the houses of Ur, whose museum numbers were not found. |
| Terracotta plaques: man with monkeys | `plaque_monkeys` | object | Clay plaques of a man with monkeys, a street entertainer. The picture shows a man shooting at a monkey. |
| Bull-man | `bull_man` | object | The red-painted guardian bull-man of the Hendursag chapel at Ur. The picture is a related plaque from Nippur. |
| Goddess with flowing vase | `protective_spirits` | object | Clay plaques of protective goddesses and spirits from the houses and chapels of Ur. |
| Humbaba faces | `humbaba_faces` | object | Clay masks of the face of the monster Humbaba, hung against evil; not the much later demon Pazuzu. |
| King/god with mace plaque | `plaque_king_mace` | object | A moulded clay plaque of a king or a god carrying a mace. |
| Mother and child plaque | `plaque_mother_child` | object | A clay plaque of a mother nursing her child, from Ur. |
| Bed and chair models | `bed_chair_models` | object | Clay models of a bed and a chair, the furniture of an Old Babylonian house. |
| Jewellery | `beads_ur` | object | Beads of gold, lapis lazuli and carnelian from Old Babylonian Ur. |
| Liver models | `liver_models` | object | Clay models of a sheep's liver, used to teach the reading of omens. None has been found at Ur. |
| Incense burner with snakes | `incense_burner` | object | A clay incense burner with snakes on it, found in an Isin-Larsa house at Ur in 2017–2019. |
| Rattle, model boats | `daily_objects` | object | A child's rattle, model boats, game boards and other small things of daily life from the houses of Ur. No open picture was found. |
| Mastiff plaque | `plaque_mastiff` | object | A clay plaque of a mastiff, the big dog of Mesopotamian towns. |
| Oracc Sign List | `osl` | sign | The Oracc list of cuneiform signs, their names and values, against which the game's sign readings are checked. |
| Oracc cuneiform fonts | `oracc_fonts` | sign | Cuneiform fonts whose signs follow Old Babylonian forms, closer to the writing of 1740 than the font the game draws with. |
| Santakku | `santakku` | sign | A font of Old Babylonian cursive sign forms. |
| Labat | `sign_lists_print` | sign | The standard printed sign lists, cited for reference. |

## Descriptions

The "about" of these tablet entries, written for the game.

| Citation | What it is |
|---|---|
| UET 5 868 | The last dated tablet from Ur: a duty rota for the temple of Ningal, written in month VIII of Samsu-iluna's year 12. |
| UET 5 870 | A timetable dividing the months of a year between the men who held turns of service in the temple of Ningal. |
| UET 5 871 | A second timetable of the same kind as UET 5 870. |
| UET 5 411 | A note of a debt in fish owed to the keeper of the stores, written under the rebel king Rīm-Sîn II; its envelope is sealed by the debtor's son. |
| UET 5 202 | A contract renting a house, from the papers of Ili-ippalsam. |
| UET 5 268 | A record of a quarrel over work owed on the king's corvée, written in Samsu-iluna's year 11. |
| UET 5 420 | A contract putting a man in charge of another's field, with a penalty that refers to the stela. |
| UET 5 586 | A certificate made when a sealed document was lost: the replacement says the old one is void if it is ever found. |
| UET 5 81 | Nanni's letter to Ea-nāṣir complaining of poor copper and of how his messengers were treated, found in a house at Ur. |
| UET 5 9 | A model letter from the schools about a wife and daughter held for a debt. |
| UET 5 254 | A lawsuit between brothers settled by an oath on the weapon of the god Ningublaga. |
| UET 5 26 | A letter complaining about the chief mason Ibbi-Ilabrat. |
| UET 5 191 | A long record of a slave buying his freedom from the family of Ku-Ningal. |
| UET 5 536 | An account of silver collected house by house during the revolt, sealed by three men. |
| TS 58 | A lawsuit from Kutalla near Larsa in which a man claimed under the king's edict and lost. |
| AbB 2 84 | A letter about an inspector who boards merchant boats and asks for the king's tablet. |
| BM 106470 | A record from Umma, three centuries older than 1740, of a son seized for his father's debt. |
| YOS 12 543 | A lease of a sesame field to three partners, written in Samsu-iluna's year 11. |
| YOS 12 212 | A statement of two witnesses, made in the temple of Inanna, about sums owed. |
| BIN 7 41 | A woman's letter about a boy she is raising and the merchant who claims him. |
| AbB 9 41 | A letter of a date-yield assessor who held a debtor's wife until the debt was paid. |
| AbB 9 9 | A letter of a father who cannot pay for his daughter's marriage. |
| AbB 13 21 | A letter of Hammurabi to Sîn-iddinam about a man whose son had disappeared. |
| AbB 13 46 | A letter of Hammurabi to Sîn-iddinam about a substitute wrongly taken for service. |
| UET 5 87 | A marriage contract from Ur, the year of which is lost. |
| BIN 2 75 | An adoption of a grown man by a couple at Ur, who is to support them. |

### Generated descriptions

A tablet entry with no line above is described from its fields: "A clay tablet[ from
{provenience}][, dated {date}]. CDLI files it as {genre, in lower case}." A law paragraph is
"Paragraph {n} of the {collection}." with, for the Laws of Hammurabi, "as carved on the stele".

## Corrections required in other world files

Found by the research notes; to be made in a later pass. Until then the game's citation leads
to the right artifact with a visible note ([Wrong citations](#wrong-citations)).

| Where | Cited as | Should be | Note |
|---|---|---|---|
| `townspeople-quay-fields.md` (person.abum_waqar, person.beja), `townspeople-old-quarter.md` | AbB 12 6 (BM 93751) | AbB 13 6 | tablets.md §1, entry 40 |
| `townspeople-quay-fields.md`, `townspeople-old-quarter.md` | AbB 12 21 (BM 93766) | AbB 13 21 | tablets.md §1, entry 36 |
| `townspeople-quay-fields.md` (person.abiisina, person.etellija) | AbB 12 46 (BM 23589) | AbB 13 46 | tablets.md §1, entry 37 |
| `townspeople-quay-fields.md` | AbB 12 65 (BM 79491) | AbB 13 65 | tablets.md §1, entry 54 |
| `townspeople-quay-fields.md` | AbB 12 4 (BM 93749) | AbB 13 4 | tablets.md §1 |
| `townspeople-old-quarter.md` | AbB 12 12 (BM 93757) | AbB 13 12 | tablets.md §1 |
| research notes cited by the world files | AbB 9 42 = YBC 4366 | YBC 4566 | tablets.md §1 (a museum number off by a digit) |
| research notes cited by the world files | AbB 9 39 = YBC 5501 | YBC 5591 | laws_objects_sites.md, Gaps and conflicts (a museum number off by a digit) |
| `people.md` (person.ili_ippalsam), `calendar.md` (month.si10_10) | UET 5 202 dated 10/X/Si 10 | 10/IX/Si 10 (ARCHIBAB) | tablets.md entry 5: the sources differ |
| `people.md`, `jobs.md` (job.corvee_karra_utu) | UET 5 268 dated 19/IV(V)/Si 11 | 19/IV/Si 11 | tablets.md entry 6: the BM's regnal year differs |
| `people.md` (person.ahu_waqar), `calendar.md` | UET 5 485 dated 29/I/Si 11 | 2/I/Si 11 (A4, ARCHIBAB) | tablets.md entry 29 |
| `calendar.md` (month.si11_01) | YOS 12 543 dated 29/II/Si 11 | 10/II/Si 11 (ARCHIBAB) | tablets.md entry 19: dates disagree |
| `people.md` (person.zikir_ilisu) | UET 5 536 findspot No. 5 Quiet Street | No. 7 Quiet Street (excavation lot U.7836) | tablets.md entry 15: findspot needs checking |
| `people.md` | YOS 12 354, seal reading | Charpin's reading of the seal | tablets.md entry 30 |
| `tablets.md`, `codex.md` | round "lentil" school tablets | not shown in an open image; an invented detail | laws_objects_sites.md, Misattributions |

## Machine data

- `artifacts.json` is an array of artifacts (engine §3.22) in this order: tablet entries in the
  master table's order, then group rows in the notes' order, then law paragraphs (LH, LE, LI,
  LU, AṢ) in number order.
- A **law paragraph** artifact's `part_of` is its collection's artifact
  (`laws_of_hammurabi`, `laws_of_eshnunna`, `laws_of_lipit_ishtar`, `laws_of_ur_namma`,
  `edict_ammi_saduqa`); its `cites` is its key (`LH 116`).
- `used_by` keeps only ids that exist in the content; the converter prints the others.
- Every staged folder must be claimed by a tablet entry's Local images or a row's Local path;
  an unclaimed folder, a row with no line in [Group rows](#group-rows), two artifacts with one
  id, or a field the converter cannot read stops it with the identifier.
- The converter prints the counts (artifacts by kind; images copied, link only, none;
  translation statuses) and, with `--coverage`, the coverage of the game's citations:
  of the attested and inferred things with a source line, how many reach an artifact, an
  image and a text, and the most-cited keys that reach none.
