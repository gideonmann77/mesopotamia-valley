# People

The named cast. Real people from Ur's tablets appear under their own names. For
each, the **Evidence** row says exactly what the record shows (*attested*) and what
the game adds (*invented*). Invented people are invented throughout. People who are
enslaved or pledged have names, wants and secrets like everyone else.

## Conventions

- **Class** is the overview's three-fold legal status: *awīlum* (free person of
  full standing), *muškēnum* (free person dependent on palace or temple, of lower
  legal standing), *wardum* / *amtum* (enslaved man / woman). Pledged people are
  free (*awīlum* or *muškēnum*) and serving a creditor; that is noted in the Role.
  How these classes applied at Ur in 1740 is **inferred** from the law collections
  (LH passim, King; R1740); no Ur text sorts people this way.
- **Faction** is one of `ward`, `merchants`, `temple`, `garrison`, or `none`.
- **Schedule** gives the place where the person is found in each watch: dawn,
  morning, midday, afternoon, evening, night. "home" means the person's Home.
  Variations by day or month are given after a semicolon.
- **Name meaning**: where a report glosses the name it is cited; otherwise the
  meaning is the conventional etymology of the name type (marked *conv.*), which is
  general knowledge of Akkadian and Sumerian names and not taken from the reports.
- **Age** is given where it matters; it is invented unless cited.
- **Greeting, first meeting** (optional): what the person says the first time the player
  speaks with them, in place of the plain greeting; it is `public.greeting_first`
  (engine §17.4.1 `approach`). Amat-Ninsun's is how she knows him at the homecoming.

## Machine data

Rendered into `people.json` (engine §3.3) together with each person's section below.
All values in this table are **invented** game values. Traits are 0–100 (hidden).
Household figures are grains of silver per 30-day month and sila of barley held
(engine §9.5); a zero household (children, pledges, the enslaved, the absent
Sîn-muštal) means the person has no budget of their own and is fed by the household
they live in. Weapons are goods ids (`goods.md`). `flight` is the person's choice at
the ending. `father` is written on tablets and seals after DUMU; where it is "—" the
seal inscription omits DUMU and the father. **Seal** is the formula; its signs follow
engine §3.3 (the god's signs for "servant of [god]"; `sign.lugal` and the king's name
as an unlisted token for "servant of [king]"); "—" means no seal. **Name written**
follows engine §3.3: DIŠ (`sign.n1`) for men or MUNUS (`sign.sal`) for women, then
the divine element's signs from the table below, then the rest as one unlisted
token. Names whose only divine word is *ilum* ("god": Ili-, Ilšu-, Awīl-ilim) have no
divine element. `class` uses the engine's values: *amtum* is `wardum` with sex `f`; Pirhum is
`mushkenum` (his status is disputed in `job.pestle_boy`, not in his record). Role ids
in this table are the world's role list.

What the player reads of a person comes from three rows of the person's section, written in
the city's voice: **Appearance** (`public.appearance`: what the merchant sees when he meets
him), **Known in the city** (`public.bio`: what anyone in Ur could tell of him on the day the
game starts; never his secret, never what happens later) and **Admits, if pressed** (each
secret's `text`: what the person says, in his own words and manner of speech, when the player
asks him about it; one part per secret, separated by " / ", in the order of the Secret row's
numbered parts). The **Secret** row is the designer's account and its evidence; it goes to
`note`, as do Sex, age, class and Role.

| Divine element | Signs (in order) |
|---|---|
| Sîn | `sign.an`, `sign.en`, `sign.zu` |
| Nanna | `sign.an`, `sign.shesh`, `sign.ki` |
| Šamaš | `sign.an`, `sign.ud` |
| Enki, Ea | `sign.an`, `sign.en`, `sign.ki` |
| Ningal | `sign.an`, `sign.nin`, `sign.gal` |
| Amurrum | `sign.an`, `sign.mar`, `sign.tu` |
| Ištar, Inanna | `sign.an`, `sign.mush3` |
| Ninšubur | `sign.an`, `sign.nin`, `{"unlisted": "šubur"}` |
| Ninazu | `sign.an`, `sign.nin`, `{"unlisted": "a.zu"}` |
| Marduk | `sign.an`, `{"unlisted": "amar.utu"}` |
| Enlil | `sign.an`, `sign.en`, `{"unlisted": "líl"}` |
| Ilabrat | `sign.an`, `{"unlisted": "ilabrat"}` |

| Id | Role | Sex | Class | Leader | Honesty / piety / temper | Income / expenses / savings (grains), barley (sila), harvest income | Weapon | Flight | Rebel associate | Father | Seal |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `person.abisum` | `general` | m | `awilum` | yes | 60 / 50 / 55 | 2700 / 2160 / 9000, 9000, 0 | `item.curved_sword` | `stay` | no | — | "servant of Samsu-iluna" |
| `person.marduk_lamassasu` | `soldier` | m | `awilum` | no | 55 / 40 / 65 | 900 / 720 / 1800, 1500, 0 | `item.curved_sword` | `stay` | no | — | "servant of Samsu-iluna" |
| `person.rish_shamash` | `soldier` | m | `mushkenum` | no | 30 / 40 / 60 | 180 / 170 / 90, 300, 0 | `item.axe` | `stay` | no | — | — |
| `person.shumi_kum` | `scribe` | m | `awilum` | no | 65 / 45 / 35 | 540 / 480 / 1080, 600, 0 | `item.copper_knife` | `kin` | no | — | "servant of Samsu-iluna" |
| `person.ipiq_marduk` | `toll_inspector` | m | `awilum` | no | 55 / 45 / 50 | 900 / 700 / 2700, 900, 0 | `item.club` | `stay` | no | — | "servant of Samsu-iluna" |
| `person.ili_ippalsam` | `lender` | m | `awilum` | yes | 55 / 55 / 40 | 720 / 600 / 3600, 1500, 0 | `item.copper_knife` | `kin` | yes | Enlil-issu | "servant of Nanna" |
| `person.eriba_sin` | `ward_overseer` | m | `awilum` | yes | 45 / 50 / 55 | 600 / 540 / 1800, 1200, 360 | `item.club` | `kin` | yes | — | "servant of Nanna" |
| `person.ibbi_ilabrat` | `mason` | m | `awilum` | yes | 70 / 60 / 45 | 720 / 600 / 2700, 1200, 0 | `item.club` | `stay` | no | — | "servant of Ningal" |
| `person.sin_liwwir` | `labourer` | m | `mushkenum` | no | 40 / 45 / 55 | 150 / 170 / 0, 150, 0 | `item.copper_knife` | `kin` | no | — | — |
| `person.iddin_ningal` | `landlord` | m | `awilum` | no | 45 / 50 / 40 | 450 / 480 / 900, 900, 0 | — | `kin` | no | — | "servant of Nanna" |
| `person.ishtar_ili` | `farmer` | m | `mushkenum` | no | 60 / 55 / 40 | 120 / 150 / 60, 600, 900 | `item.club` | `kin` | no | — | — |
| `person.ubar_ninazu` | `fisherman` | m | `mushkenum` | no | 45 / 45 / 50 | 150 / 160 / 30, 150, 0 | `item.copper_knife` | `stay` | no | — | — |
| `person.alitum` | `widow` | f | `awilum` | no | 55 / 65 / 35 | 150 / 180 / 600, 300, 0 | — | `kin` | yes | — | — |
| `person.e_igidubi_isilim` | `priest` | m | `awilum` | no | 60 / 80 / 30 | 720 / 540 / 3600, 1500, 0 | — | `stay` | no | Nanna-addani | "servant of Enki" |
| `person.enamtisud` | `priest` | m | `awilum` | yes | 70 / 85 / 35 | 900 / 720 / 2700, 1800, 0 | — | `stay` | no | Ku-Ningal | "servant of Enki" |
| `person.shamash_nasir` | `temple_official` | m | `awilum` | no | 40 / 55 / 45 | 1080 / 900 / 5400, 3000, 0 | — | `kin` | yes | — | "servant of Nanna" |
| `person.sin_mudammiq` | `collector` | m | `mushkenum` | no | 45 / 40 / 70 | 240 / 220 / 180, 300, 0 | `item.club` | `stay` | no | — | — |
| `person.annum_pi_sin` | `temple_official` | m | `awilum` | yes | 45 / 60 / 40 | 1440 / 1080 / 7200, 3000, 0 | — | `kin` | yes | — | "servant of Nanna" |
| `person.ilsu_ibbisu` | `temple_official` | m | `awilum` | no | 50 / 65 / 45 | 1080 / 900 / 3600, 2400, 0 | — | `kin` | no | Sîn-iqīšam | "servant of Nanna" |
| `person.sin_ibbisu` | `temple_official` | m | `awilum` | no | 30 / 45 / 40 | 540 / 540 / 900, 900, 0 | — | `kin` | yes | Sîn-iqīšam | "servant of Samsu-iluna" |
| `person.zikir_ilisu` | `temple_official` | m | `awilum` | no | 55 / 60 / 45 | 720 / 600 / 1800, 3000, 1800 | `item.copper_knife` | `stay` | no | Ku-Ningal | "servant of Nanna" |
| `person.sin_semi` | `temple_official` | m | `awilum` | no | 60 / 70 / 30 | 1080 / 900 / 3600, 1800, 0 | — | `stay` | no | — | "servant of Nanna" |
| `person.urdu` | `priest` | m | `awilum` | no | 55 / 70 / 40 | 360 / 330 / 540, 600, 0 | — | `kin` | no | — | "servant of Nanna" |
| `person.apil_ashnan` | `priest` | m | `awilum` | no | 30 / 45 / 50 | 450 / 420 / 1440, 900, 0 | `item.copper_knife` | `kin` | yes | Lu-dingira | "servant of Nanna" |
| `person.sinni` | `priest` | m | `awilum` | no | 60 / 70 / 35 | 270 / 250 / 360, 450, 0 | — | `stay` | no | — | — |
| `person.ba_amu` | `priest` | m | `awilum` | no | 50 / 65 / 40 | 360 / 330 / 720, 600, 0 | — | `stay` | no | — | "servant of Ningal" |
| `person.eridu_liwwir` | `priest` | m | `awilum` | no | 65 / 80 / 30 | 450 / 400 / 1080, 900, 0 | — | `stay` | no | Lu-Enkika | "servant of Enki" |
| `person.balmunamhe` | `merchant` | m | `awilum` | yes | 45 / 45 / 45 | 2160 / 1800 / 14400, 6000, 2700 | `item.curved_sword` | `kin` | no | — | "servant of Samsu-iluna" |
| `person.sin_mustal` | `merchant` | m | `awilum` | yes | 50 / 50 / 45 | 0 / 0 / 0, 0, 0 | — | `stay` | yes | Sîn-magir | "servant of Samsu-iluna" |
| `person.sin_remeni` | `merchant` | m | `awilum` | no | 30 / 40 / 55 | 1440 / 1260 / 5400, 1800, 0 | `item.copper_knife` | `go_with_player_if_asked` | no | Annum-piša | "servant of Samsu-iluna" |
| `person.iddin_amurrum` | `merchant` | m | `awilum` | no | 45 / 50 / 40 | 1080 / 900 / 4500, 9000, 0 | `item.club` | `kin` | no | — | "servant of Amurrum" |
| `person.beltani` | `tavern_keeper` | f | `mushkenum` | no | 45 / 40 / 50 | 360 / 330 / 540, 600, 0 | `item.copper_knife` | `go_with_player_if_asked` | no | — | — |
| `person.ummi_tabat` | `baker` | f | `mushkenum` | no | 55 / 55 / 45 | 300 / 280 / 360, 600, 0 | `item.copper_knife` | `kin` | no | — | — |
| `person.ili_turam` | `smith` | m | `mushkenum` | no | 50 / 45 / 55 | 360 / 330 / 540, 450, 0 | `item.axe` | `kin` | no | — | — |
| `person.awil_ilim` | `scribe` | m | `awilum` | no | 35 / 45 / 40 | 360 / 350 / 360, 450, 0 | — | `go_with_player_if_asked` | no | — | "servant of Nanna" |
| `person.silli_shamash` | `diviner` | m | `awilum` | no | 45 / 75 / 35 | 540 / 450 / 1440, 600, 0 | — | `stay` | no | — | "servant of Šamaš" |
| `person.lu_ninshubura` | `priest` | m | `awilum` | no | 65 / 85 / 25 | 180 / 170 / 180, 300, 0 | — | `stay` | no | — | "servant of Ninšubur" |
| `person.lipit_ea_younger` | `student` | m | `awilum` | no | 40 / 50 / 45 | 0 / 30 / 90, 0, 0 | — | `kin` | no | — | — |
| `person.nergal_hazir` | `gatekeeper` | m | `mushkenum` | no | 60 / 55 / 45 | 180 / 170 / 180, 300, 0 | `item.club` | `stay` | no | — | — |
| `person.yaskur_el` | `labourer` | m | `mushkenum` | no | 35 / 40 / 70 | 120 / 150 / 0, 90, 0 | `item.curved_sword` | `go_with_player_if_asked` | yes | — | — |
| `person.lamassani` | `spinner` | f | `mushkenum` | no | 65 / 60 / 40 | 120 / 140 / 30, 150, 0 | — | `go_with_player_if_asked` | no | — | — |
| `person.pirhum` | `child` | m | `mushkenum` | no | 50 / 50 / 50 | 0 / 0 / 0, 0, 0 | — | `go_with_player_if_asked` | no | — | — |
| `person.ishtar_lamassi` | `refugee` | f | `mushkenum` | yes | 55 / 60 / 55 | 90 / 120 / 60, 120, 0 | `item.copper_knife` | `go_with_player_if_asked` | no | — | — |
| `person.warad_amurrum` | `pledge` | m | `mushkenum` | no | 60 / 50 / 40 | 0 / 0 / 0, 0, 0 | — | `go_with_player_if_asked` | no | Sîn-liwwir | — |
| `person.ahassunu` | `slave` | f | `wardum` | no | 55 / 50 / 45 | 0 / 0 / 0, 0, 0 | — | `go_with_player_if_asked` | no | — | — |
| `person.amat_ninsun` | `slave` | f | `wardum` | no | 75 / 70 / 35 | 0 / 0 / 0, 0, 0 | — | `go_with_player_if_asked` | no | — | — |

Schedule rule (engine §5.4): a person scheduled at a place is inside it if they are listed in that place's people (`places.md`) or it is their home; otherwise they wait at its door. "away" means out of the six districts and unmeetable. Ubar-Ninazu's afternoon ("out in the marsh") is `away`; Sîn-muštal is `away` at every watch.

## Summary table

| Id | Name | Class | Faction | Evidence |
|---|---|---|---|---|
| `person.abisum` | Abisum | awīlum | garrison | attested (life invented) |
| `person.marduk_lamassasu` | Marduk-lamassašu | awīlum | garrison | invented |
| `person.rish_shamash` | Rīš-Šamaš | muškēnum | garrison | invented |
| `person.shumi_kum` | Šumi-kum | awīlum | garrison | attested name (life invented) |
| `person.ipiq_marduk` | Ipiq-Marduk | awīlum | garrison | invented |
| `person.ili_ippalsam` | Ili-ippalsam | awīlum | ward | attested (life invented) |
| `person.eriba_sin` | Erība-Sîn | awīlum | ward | attested (life invented) |
| `person.ibbi_ilabrat` | Ibbi-Ilabrat | awīlum | ward | attested (life invented) |
| `person.sin_liwwir` | Sîn-liwwir | muškēnum | ward | attested (life invented) |
| `person.iddin_ningal` | Iddin-Ningal | awīlum | ward | attested (life invented) |
| `person.ishtar_ili` | Ištar-ili | muškēnum | ward | attested (life invented) |
| `person.ubar_ninazu` | Ubar-Ninazu | muškēnum | none | attested (life invented) |
| `person.alitum` | Ālītum | awīlum | ward | attested (life invented) |
| `person.e_igidubi_isilim` | E-igidubi-isilim | awīlum | temple | attested (life invented) |
| `person.enamtisud` | Enamtisud | awīlum | temple | attested (life invented) |
| `person.shamash_nasir` | Šamaš-nāṣir | awīlum | temple | attested (life invented) |
| `person.sin_mudammiq` | Sîn-mudammiq | muškēnum | temple | attested (life invented) |
| `person.annum_pi_sin` | Annum-pî-Sîn | awīlum | temple | attested (life invented) |
| `person.ilsu_ibbisu` | Ilšu-ibbišu | awīlum | temple | attested (life invented) |
| `person.sin_ibbisu` | Sîn-ibbišu | awīlum | temple | attested (life invented) |
| `person.zikir_ilisu` | Zikir-ilišu | awīlum | temple | attested (life invented) |
| `person.sin_semi` | Sîn-šēmi | awīlum | temple | attested (life invented) |
| `person.urdu` | Urdu | awīlum | temple | attested (life invented) |
| `person.apil_ashnan` | Apil-Ašnan | awīlum | temple | attested (life invented) |
| `person.sinni` | Sinni | awīlum | temple | attested (life invented) |
| `person.ba_amu` | Ba'amu | awīlum | temple | attested (life invented) |
| `person.eridu_liwwir` | Eridu-liwwir | awīlum | temple | attested (life invented) |
| `person.balmunamhe` | Balmunamhe | awīlum | merchants | attested (life invented) |
| `person.sin_mustal` | Sîn-muštal (absent) | awīlum | merchants | attested (fate invented as unknown) |
| `person.sin_remeni` | Sîn-rēmēni | awīlum | merchants | attested (life invented) |
| `person.iddin_amurrum` | Iddin-Amurrum | awīlum | merchants | attested (life invented) |
| `person.beltani` | Bēltāni | muškēnum | none | invented |
| `person.ummi_tabat` | Ummī-ṭābat | muškēnum | ward | invented |
| `person.ili_turam` | Ilī-tūram | muškēnum | ward | invented |
| `person.awil_ilim` | Awīl-ilim | awīlum | ward | invented |
| `person.silli_shamash` | Ṣilli-Šamaš | awīlum | temple | invented |
| `person.lu_ninshubura` | Lu-Ninšubura | awīlum | temple | invented |
| `person.lipit_ea_younger` | Lipit-Ea the younger | awīlum | temple | invented |
| `person.nergal_hazir` | Nergal-ḫāzir | muškēnum | garrison | invented |
| `person.yaskur_el` | Yaškur-El | muškēnum | none | invented |
| `person.lamassani` | Lamassāni | muškēnum | ward | invented |
| `person.pirhum` | Pirhum | (disputed) | none | invented |
| `person.ishtar_lamassi` | Ištar-lamassī | muškēnum | none | invented |
| `person.warad_amurrum` | Warad-Amurrum | muškēnum (pledged) | none | invented |
| `person.ahassunu` | Ahassunu | amtum | none | invented |
| `person.amat_ninsun` | Amat-Ninsun | amtum | ward | invented |

46 people. The protagonist is in `protagonist.md`. Everyone else drawn in the city
is a named townsperson, in `townspeople.md` and its three district files; no figure is
anonymous.

---

## The garrison

### `person.abisum` — Abisum, the general

| Field | Value |
|---|---|
| Name and meaning | Abisum; an Amorite name, meaning uncertain (*conv.*: built on *abum*, "father") |
| Sex, age, class | Man, about 55; awīlum |
| Role | UGULA MAR.TU, "overseer of the Amorites", a Babylonian general resident at Ur, commanding soldiers and fisher-soldiers in the marshes |
| Faction | garrison |
| Home | `place.house_of_abisum` |
| Schedule | dawn: home; morning: home (receives petitioners); midday: `place.gate_tower_post`; afternoon: home; evening: home; night: home. Months VIII–IX of Si 10: absent in the marshes (the house is shut). Days 15: rides out to the marshes, absent all day. |
| Wants | Order without expense; fish and barley delivered on time; the wall finished down before the king asks; no rebel left in an office he could be blamed for |
| Knows | Who sealed "servant of Rim-Sin" (from Šumi-kum's list); that the king's order on rebels' property has not come and may never come; the size of his own force (small) |
| Secret | **invented**: during the revolt his steward stayed in the house and did business under the rebel dating, so one tablet in his own archive bears a Rim-Sin II date. He has not destroyed it. |
| Appearance | A heavy man of about fifty-five in a long fringed robe, a Babylonian seal on his wrist and two soldiers at his back. |
| Known in the city | The general, *UGULA MAR.TU*, "overseer of the Amorites": the king's commander at Ur, with soldiers in the city and fisher-soldiers out in the marshes. |
| Admits, if pressed | Merchant, you have sharp ears. While I was away my steward stayed in this house and did business under the rebel's dates. One of those tablets is still in my archive. I have not broken it. Neither will you mention it. |
| Speech | Short, Akkadian of Babylon, no Sumerian; calls everyone by their father's name; never says "please" |
| Evidence | **attested** — R1738, R1740, N:city_and_people: general (UGULA MAR.TU) at Ur from Hammurabi year 36 to Si 11; 45 tablets in his house in Area 3 on AH's north-west edge, 26 dated, one possibly by Rim-Sin II, four dated x/Si 10 – ii/Si 11; his command of fisher-soldiers in the marsh zone; two colonels; the king came to Ur in 1745 (Abisum archive); his family vault was looted at the abandonment. **invented**: his age, character, schedule, absence in months VIII–IX, the steward's secret. |

### `person.marduk_lamassasu` — Marduk-lamassašu, colonel

| Field | Value |
|---|---|
| Name and meaning | "Marduk is his protective spirit" (*conv.*) |
| Sex, age, class | Man, about 40; awīlum |
| Role | One of Abisum's two colonels; commands the post in the surviving gate tower and the demolition crews |
| Faction | garrison |
| Home | `place.house_of_abisum` (quartered) |
| Schedule | dawn: `place.gate_tower_post`; morning: `place.great_gate`; midday: `place.gate_tower_post`; afternoon: `place.house_of_abisum`; evening: `place.tavern_reed_boat` (days 8, 22); night: `place.house_of_abisum` |
| Wants | A house and a field at Ur to retire to; specifically the shut villa in the fields |
| Knows | Which soldiers take bribes; that the demolition is behind; that the south tower's baked bricks are being stolen by night |
| Secret | **invented**: he has already given a family field in the fields district to one of his soldiers, as Babylonian officers did at Kutalla, and has told no one at the Ganunmah whose field it was |
| Appearance | A broad, sunburnt man of about forty with a soldier's belt and a loud laugh. |
| Known in the city | One of the general's two colonels. He keeps the post in the gate tower and drives the gangs pulling down the wall. |
| Admits, if pressed | A field nobody was farming, and a soldier who needed one. I gave it to him. Is a field that feeds a soldier of the king ever taken away? The clerks at the Ganunmah need not know whose it was. |
| Speech | Bluff, joking, Babylonian; mocks the Ur accent; quotes "is a permanent field ever taken away?" when it suits him |
| Evidence | **invented**; the pattern of an official giving a family field to a *rēdûm* soldier is **attested elsewhere** — R1740 (Kutalla, 1763–1750, ordered returned). Abisum's colonels are attested without names (N:city_and_people), but Munawwirum, UGULA GIDRI (YOS 12 277, 14/XII/Si 7), is an attested colonel at Ur; the townspeople give him as the second colonel (`person.munawwirum`). |

### `person.rish_shamash` — Rīš-Šamaš, soldier

| Field | Value |
|---|---|
| Name and meaning | "Rejoice, Šamaš!" (*conv.*) |
| Sex, age, class | Man, about 22; muškēnum |
| Role | A *rēdûm* soldier of the garrison; checks the seal on Sîn-muštal's door at dawn; escorts the toll officer |
| Faction | garrison |
| Home | `place.gate_tower_post` |
| Schedule | dawn: `place.house_of_sin_mustal`; morning: `place.toll_station`; midday: `place.toll_station`; afternoon: `place.boat_landing`; evening: `place.tavern_reed_boat`; night: `place.gate_tower_post` |
| Wants | Pay that is late; a wife; to go home to Kiš |
| Knows | That the seal on Sîn-muštal's door was broken once and re-rolled with a similar seal |
| Secret | **invented**: Sîn-rēmēni paid him 2 shekels to look away while the door was opened; he re-rolled the seal with a cylinder Sîn-rēmēni lent him |
| Appearance | A young soldier of about twenty-two with a spear, a hide shield and a cough. |
| Known in the city | A soldier of the garrison. Every dawn he checks the seal on Sîn-muštal's shut door, and he walks behind the toll officer. |
| Admits, if pressed | By the life of the king, it was two shekels. Sîn-rēmēni gave me two shekels to look at the canal while the door was open, and lent me a seal to roll the clay again. I have a mother to feed. |
| Speech | Polite to awīlum, rough with porters; says "by the life of the king" often |
| Evidence | **invented**. *Rēdûm* soldiers as witnesses and enforcers are **attested** — R1740 (seven *rēdûm* witnessed an Ur land purchase in 1762). |

### `person.shumi_kum` — Šumi-kum, the Babylonian tenant

| Field | Value |
|---|---|
| Name and meaning | Šumi-kum; "my name is yours"? (uncertain) (*conv.*: perhaps "your name", a short form) |
| Sex, age, class | Man, about 35; awīlum |
| Role | **invented**: a Babylonian scribe in Abisum's service, who keeps the general's lists |
| Faction | garrison |
| Home | `place.house_of_ili_ippalsam` (front rooms, leased from 10/X/Si 10) |
| Schedule | dawn: home; morning: `place.house_of_abisum`; midday: `place.house_of_abisum`; afternoon: `place.ganunmah` (days 1, 15) or `place.house_of_abisum`; evening: home; night: home. Before 10/X/Si 10: lodges at `place.house_of_abisum`. |
| Wants | To finish his list and go home to Babylon; a quiet landlord |
| Knows | A list of 31 men at Ur who sealed as "servant of Rim-Sin" or "servant of Iluni"; it includes Sîn-ibbišu, Annum-pî-Sîn, Sîn-rēmēni and (if the player's father's old seal is ever shown) nobody in the protagonist's family |
| Secret | **invented**: the list exists only because Abisum ordered it, not the king; nobody has said what it is for, and Šumi-kum has added two names of men who owe him money |
| Appearance | A neat Babylonian of about thirty-five with ink-black fingernails and a tablet always in his hand. |
| Known in the city | A Babylonian scribe in the general's service, who keeps the general's lists. He rents Ili-ippalsam's house. |
| Admits, if pressed | The list? The general ordered it, not the king. Nobody has told me what it is for. And yes, two of the names on it are men who owe me silver. A list is a list. |
| Speech | Careful, precise, writes things down while you talk; pronounces Sumerian logograms as a schoolboy would |
| Evidence | **attested** — UET 5 202: Ili-ippalsam leased his house for a year to Šumi-kum son of Huppum for 1⅔ shekels, 1 paid in advance (dated 10/X/Si 10 in A4's catalogue, 10/IX in its edition; the game keeps 10/X). **invented**: everything else, including his office and the list. Men recutting seals as "servant of Rim-Sin" is **attested** (R1740, Charpin 2018–19). |

### `person.ipiq_marduk` — Ipiq-Marduk, toll officer and tax collector

| Field | Value |
|---|---|
| Name and meaning | "Embrace of Marduk" (*conv.*) |
| Sex, age, class | Man, about 45; awīlum |
| Role | Royal toll officer at the quay; collects the *miksum* on boats, checks the "tablet of the king", and from month X also collects palace arrears from the merchants |
| Faction | garrison |
| Home | `place.toll_station` (sleeps in its back room) |
| Schedule | dawn: `place.toll_station` (checking the tablets of men off the dawn boats; his soldiers stand at the landing steps); morning: `place.toll_station`; midday: `place.toll_station`; afternoon: `place.merchants_assembly`; evening: `place.tavern_reed_boat`; night: `place.toll_station` |
| Wants | To send to Babylon what the palace expects and keep a little; to find Sîn-muštal's accounts, because the palace holds his arrears against the kārum |
| Knows | Every boat that has landed since month VIII; which merchants carry a tablet of the king; that the palace reckons Sîn-muštal owed old arrears in minas |
| Secret | **invented**: he takes a "gift" of a few grains per shekel on top of the toll and records less than he collects; he owes Bēltāni for a month of beer and has promised her a toll pass for her cousin's boat |
| Appearance | A careful man of about forty-five in a clean robe, a balance and a bag of weight stones at his belt. |
| Known in the city | The king's toll officer at the quay. He takes the toll on every boat, checks each man's tablet of the king, and collects the palace's arrears from the merchants. |
| Admits, if pressed | Every officer takes a little gift: a few grains in the shekel, for the trouble. What goes on the tablet is what the palace needs to know. And I owe Bēltāni for a month of beer; I have promised her cousin a pass for his boat. Is that a crime, my friend? |
| Speech | Formal, Babylonian, full of "the palace", "the king's tablet", "by the word of the king"; never raises his voice |
| Evidence | **invented** person. The toll officer, the *miksum* as "the only known tax on boats", and the "tablet of the king" checked on boats are **attested elsewhere** — R1740 (AbB 2 84, Basum; Weszeli pp. 97–98). Palace arrears collected through Ur's chiefs of merchants are **attested** (R1740, ARCHIBAB 4 p. 453). The toll rate is **silent**. |

---

## The ward

### `person.ili_ippalsam` — Ili-ippalsam, the small lender

| Field | Value |
|---|---|
| Name and meaning | "My god has looked on me" (*conv.*) |
| Sex, age, class | Man, about 50; awīlum |
| Role | Son of Enlil-issu; landlord and lender of small sums, often of temple silver |
| Faction | ward |
| Home | `place.house_of_ili_ippalsam` (back rooms; front rooms let to Šumi-kum from 10/X/Si 10) |
| Schedule | dawn: home; morning: `place.lane_of_booths`; midday: `place.cook_shop`; afternoon: home; evening: `place.hendursag_chapel` (days 1, 15) or home; night: home |
| Wants | To be repaid the shekel loans he made in the rebel year before anyone asks whether such tablets hold; to keep on good terms with whoever rules |
| Knows | Every small debtor in the old quarter; that he owes Nanna 5 shekels borrowed jointly from the god and Sîn-išmeanni; which neighbours' vaults hold silver |
| Secret | **invented**: he lent the god's silver on to his own debtors at a higher rate and has not paid the god back; he keeps a reed basket packed in the vault "in case" |
| Appearance | A soft, smiling man of about fifty who counts on his fingers while he talks. |
| Known in the city | Son of Enlil-issu. He lets houses and lends small sums, often of the temple's silver. |
| Admits, if pressed | My brother, between us: I borrowed the god's silver and lent it on at a better rate, and the god has not been paid back yet. He will be. And there is a basket packed in my vault, in case. Only in case. |
| Speech | Warm, wheedling, always "my brother"; counts on his fingers while he talks |
| Evidence | **attested** — R1740, R1738, N:law_and_disputes: No. 1 Store Street, bought by his father Enlil-issu in 1818; leased in Si 1 and on 10/X/Si 10 (10/IX in A4's edition) to Šumi-kum son of Huppum, witnessed by his uncle Imgur-Sîn son of Sîn-ṭāb, Luštašim-ilī, Ṣilli-Adad and Iṣi-sarrê (UET 5 202); under Rim-Sin II borrowed 5 shekels "jointly from the god Nanna and Sin-išmeanni", lent 1 shekel on, and 1 shekel "belonging to the temple of Sin" (UET 5 324, 302); leased flood-land to Erība-Sîn; held short-term loans and leases of the last 3–4 years when he fled in 1738. **invented**: age, character, schedule, the secret, the packed basket. |

### `person.eriba_sin` — Erība-Sîn, overseer of the ward

| Field | Value |
|---|---|
| Name and meaning | "Sîn has replaced (a lost child) for me" (*conv.*) |
| Sex, age, class | Man, about 50; awīlum |
| Role | *wakil bābtim*, overseer of the ward of the old quarter; organises corvée and speaks for the ward to the mayor |
| Faction | ward |
| Home | `place.lane_of_booths` (a house at its north end; **invented** placement, shown by the booth lane) |
| Schedule | dawn: `place.ninshubur_chapel`; morning: `place.lane_of_booths`; midday: `place.cook_shop`; afternoon: `place.masons_yard` (corvée days 8, 22) or `place.lane_of_booths`; evening: `place.ninshubur_chapel`; night: home |
| Wants | The ward's corvée quota met without trouble; to know who has come back and who has not, so the ward's obligations are shared |
| Knows | Who in the ward fled during the revolt and who died; that the protagonist's mother died in month VI of Si 9 |
| Secret | **invented**: he leased flood-land from Ili-ippalsam under the rebel date and has sublet it at a profit; he has also listed two absent men's houses as abandoned to the general's colonel |
| Appearance | A slow, grey-bearded man of about fifty with a staff and the patience of a man who settles quarrels. |
| Known in the city | The *wakil bābtim*, overseer of the ward of the old quarter. He calls out the corvée and speaks for the ward to the mayor. |
| Admits, if pressed | The ward leased flood-land from Ili-ippalsam under the rebel's date, and the ward lets it again at a profit. And the ward gave the colonel the names of two houses whose men are away. The ward has to live. |
| Speech | Slow, careful, speaks for "the ward" not himself; uses the Sumerian word *bābtum* |
| Evidence | **attested** — R1738: Erība-Sîn, *wakil bābtim*, leased flood-land from Ili-ippalsam for ⅔ of the crop to himself and ⅓ to the owner, answering for the palace rent (UET 5 214, 20/VIII/Rim-Sin II, 1741). The ward (*bābtum*) under a *wakil bābtim* is attested as an institution. **invented**: everything else. Re-registration of returning men with their ward is **silent** (R1740). |

### `person.ibbi_ilabrat` — Ibbi-Ilabrat, the chief mason

| Field | Value |
|---|---|
| Name and meaning | "Ilabrat has named (him)" (*conv.*); also written Ibbi-Ninšubur |
| Sex, age, class | Man, about 80; awīlum |
| Role | UGULA ŠITIM, chief mason; runs the demolition of the wall and the city's repairs, and the corvée of building labour |
| Faction | ward |
| Home | `place.house_of_ibbi_ilabrat` |
| Schedule | dawn: home; morning: `place.masons_yard`; midday: `place.masons_yard`; afternoon: home; evening: home; night: home. Days 8, 22 from month IV of Si 11: `place.ningublaga_temple` in the morning (his corvée suit). |
| Wants | Labour he is owed; respect from younger men; that the city remember his mother sold a room so he could learn the trade |
| Knows | Every wall in Ur, which are sound and which hide vaults; that the gate's demolition is being done badly on purpose to keep the bricks for himself |
| Secret | **invented**: he still makes defaulting masons pay silver and keeps their cloaks as pledges, though he was ordered in writing never to "bring suits against the houses of the masons" again; he keeps that letter in his house and rereads it with contempt |
| Appearance | A bent old man of eighty with a mason's cubit-rod for a staff and brick dust in his beard. |
| Known in the city | *UGULA ŠITIM*, the chief mason. He runs the pulling-down of the wall, the city's repairs and the building corvée. |
| Admits, if pressed | A mason who does not come to work pays, and I keep his cloak until he does. There is a letter in my house that says I must not. I read it now and then. It makes me laugh. |
| Speech | Sumerian proverbs, then plain Akkadian; repeats himself; speaks of Rim-Sin I as "the king" |
| Evidence | **attested** — R1740, R1738, N:ur_before_the_revolt: child in RS 12 (1811) when his widowed mother Nuṭṭuptum sold a room with her children (UET 5 149); chief mason; mathematical exercises done in his house (UET 5 121); his vault in the EH area; Išum-ibnišu's letter rebuking him (UET 5 26): he stripped the masons of their garments, made them pay silver, harassed their houses, and sent 7 masons (3 of them very young) where 22 were owed, so the recruiting was given to Aham-arši and Sîn-šēmi; brothers Appa and Nūr-Ištar; on 19/IV(V)/Si 11 sued Sîn-liwwir over corvée at Karra-Utu (UET 5 268). No seal of his is known; the 'servant of Ningal' of the table above is **invented**. **invented**: the bricks, the cloaks, his views of kings. |

### `person.sin_liwwir` — Sîn-liwwir, corvée debtor

| Field | Value |
|---|---|
| Name and meaning | "May Sîn shine" (*conv.*) |
| Sex, age, class | Man, about 45; muškēnum |
| Role | A carrier and casual labourer; owes, with Sîn-nādin-aplim and Šumma-ilum, a corvée at Karra-Utu that nobody has performed |
| Faction | ward |
| Home | `place.masons_yard` (sleeps in a shed there; **invented**) |
| Schedule | dawn: `place.gate_well`; morning: `place.masons_yard`; midday: `place.masons_yard`; afternoon: `place.south_tower_rubble`; evening: `place.tavern_reed_boat`; night: `place.masons_yard` |
| Wants | His son back from pledge; not to be sent to Karra-Utu |
| Knows | Who robs the south tower by night (he does, sometimes); that Yaškur-El fought for the rebel |
| Secret | **invented**: he is the father of Warad-Amurrum, pledged to Iddin-Amurrum for a debt contracted in Si 7; he has told his son the debt "was broken by the king" because he heard so in the tavern, and does not know if it is true |
| Appearance | A thin carrier of about forty-five with a tumpline scar across his forehead. |
| Known in the city | A carrier and day labourer. He and two other men owe a stretch of corvée at Karra-Utu that nobody has done. |
| Admits, if pressed | My son is with Iddin-Amurrum, for my debt from three years ago. I told him the king broke the debt. They said so in the tavern. I do not know if it is true. |
| Speech | Few words; says "hire a labourer among the soldiers" as if it settled anything |
| Evidence | **attested** — R1738, N:revolt_and_sack: UET 5 268 (19/IV(V)/Si 11): the chief mason sued Sîn-liwwir because no labourer was doing the *tupšikkum* corvée owed by Sîn-nādin-aplim, Sîn-liwwir and Šumma-ilum at Karra-Utu; Sîn-liwwir told Ubaya to "hire a labourer among the *rēdûm* soldiers". He had promised the broker Ubāya a fattened sheep and silver (UET 5 268). The man who hired himself out in Si 5 (YOS 12 162) may be a homonym. **invented**: his trade, son, debt, schedule. |

### `person.iddin_ningal` — Iddin-Ningal, the landlord

| Field | Value |
|---|---|
| Name and meaning | "Ningal has given" (*conv.*) |
| Sex, age, class | Man, about 60; awīlum |
| Role | Owner of a house in the priests' quarter, leased to the priest Urdu |
| Faction | ward |
| Home | **invented**: lodges with his married daughter in the old quarter (shown at `place.lane_of_booths`) |
| Schedule | dawn: home; morning: `place.house_of_iddin_ningal` (days 1, 15: rent) or `place.lane_of_booths`; midday: `place.cook_shop`; afternoon: `place.gate_of_nanna`; evening: home; night: home |
| Wants | His rent; to sell the house before prices fall |
| Knows | That houses in the south are selling for less every month (he has heard of the panic sales at Nippur) |
| Secret | **invented**: the house was pledged to Sîn-muštal in Si 9 for a loan he never repaid; the pledge tablet is in the sealed house |
| Appearance | A fussy man of about sixty who straightens his robe whenever money is mentioned. |
| Known in the city | Owner of a house in the priests' quarter, which he lets to the priest Urdu. |
| Admits, if pressed | The house was pledged to Sîn-muštal before the revolt, for a loan. I never paid it. The tablet is in his house, behind the general's seal. So, whose house is it? Mine, as long as nobody opens that door. |
| Speech | Querulous, exact about money, inexact about everything else |
| Evidence | **attested** — R1738: the *gudapsûm* priest Urdu (Urdubšenna) leased Iddin-Ningal's house on 15/VIII/Si 10 (UET 5 243; ARCHIBAB 4 pp. 79–83); an Iddin-Ningal holds Ningal turns in months II and V of Si 12 (UET 5 870), perhaps the same man. **invented**: the rest. |

### `person.ishtar_ili` — Ištar-ili, tenant farmer

| Field | Value |
|---|---|
| Name and meaning | "Ištar is my god" (*conv.*) |
| Sex, age, class | Man, about 35; muškēnum |
| Role | Farmer; holds Balmunamhe's two oxen to grow sesame; tenant of the sesame field |
| Faction | ward |
| Home | `place.villa_of_balmunamhe` (a room by the yard) |
| Schedule | dawn: `place.sesame_field`; morning: `place.sesame_field`; midday: `place.temple_date_grove`; afternoon: `place.sesame_field`; evening: `place.villa_of_balmunamhe`; night: home. Months I–III: `place.threshing_floor` from morning to afternoon. |
| Wants | His share of the sesame; a plough-ox of his own |
| Knows | The canal water is lower this year than last; the sluice-keeper takes barley to open the gate |
| Secret | **invented**: one of Balmunamhe's oxen died in month IX of Si 11 and he hid the hide instead of delivering it as proof of death, because he sold the meat |
| Appearance | A sunburnt farmer of about thirty-five with mud to the knee. |
| Known in the city | A tenant farmer who works Balmunamhe's two oxen on a field of sesame. |
| Admits, if pressed | The ox died. The weather killed it, not me. The meat would have rotted, so I sold it, and the hide... the hide I could not show without saying where the meat went. |
| Speech | Country Akkadian; talks about the weather as if it were a person |
| Evidence | **attested** — R1738: two oxen "belonging to Balmunamhe" entrusted to Ištar-ili to grow sesame (YOS 12 334, 9/I/Si 11); witnesses Sîn-ēriš son of Šamaš-mušēzib and Šu-Ea son of Sîn-imguranni (YOS 12 334). The sesame partnership of 29/II/Si 11 (YOS 12 543) is of Ilšu-ibbišu, Bal'a and Ištar-ilum (`person.ishtar_ilum`), owner of the 10-iku field; Ištar-ili is not named in it. Hides delivered as proof of an animal's death are **attested** for temple herds (R1738). **invented**: his tenancy of the field, the ox's death, the rest. |

### `person.ubar_ninazu` — Ubar-Ninazu, marsh fisherman

| Field | Value |
|---|---|
| Name and meaning | "Protégé of Ninazu" (*conv.*: *ubārum* is a foreign resident under protection) |
| Sex, age, class | Man, about 40; muškēnum |
| Role | Fisherman of Nanna at the marsh edge; owes fish to the chief of the temple stores |
| Faction | none |
| Home | `place.fishermans_hut` |
| Schedule | dawn: `place.fish_landing`; morning: `place.fish_landing`; midday: `place.fishermans_hut`; afternoon: out in the marsh (unreachable); evening: `place.fishermans_hut`; night: home |
| Wants | To be left alone; the fish debt forgotten; his daughter married to someone in the city |
| Knows | The marsh channels, where Abisum's fisher-soldiers camp, where Uruk people hide, who lands goods at night |
| Secret | **invented**: he sells to Bēltāni the fish he owes the temple, and has a second boat hidden in the reeds that he rents to people who do not want to pass the toll |
| Appearance | A wiry fisherman of about forty, smelling of the marsh, with a net over his shoulder. |
| Known in the city | A fisherman from the edge of the marsh. He owes the temple stores fish. |
| Admits, if pressed | The Big House wants fish I do not have. Bēltāni pays for it today. And there is a second boat in the reeds, if a man does not want to pass the toll. You did not hear that from me. |
| Speech | Marsh dialect, Sumerian words for fish and birds; calls the temple "the Big House" |
| Evidence | **attested** — R1738: Šamaš-nāṣir pursued a fish debt against Ubar-Ninazu through Sîn-mudammiq (UET 5 411, 15/XII/Rim-Sin II, 1741): 1 barig 2 sūtu (about 80 sila) of *zubud-lugal* fish, for months I–XII. His son Ilum-mālik (`person.ilum_malik`), fisherman of Nanna, sealed it with a seal 'servant of Adad' and owned an orchard beside Apil-Ašnan's land (YOS 12 161, 228). **inferred**: his trade, from his son's. **invented**: his home, his daughter, the secret. |

### `person.alitum` — Ālītum, mother who sold a prebend

| Field | Value |
|---|---|
| Name and meaning | Ālītum; *conv.*: "she who goes up/high one", meaning uncertain |
| Sex, age, class | Woman, about 55; awīlum |
| Role | Widow of a sweeper of Nanna's temple; with her son Qišti-Ea she sold the family's sweeper prebend under the rebel |
| Faction | ward |
| Home | `place.little_square` (a small house beside it; **invented** placement) |
| Schedule | dawn: `place.little_square`; morning: `place.gate_of_nanna`; midday: home; afternoon: `place.house_of_shamash_nasir`; evening: home; night: home |
| Wants | The prebend back "according to the king's decree" |
| Knows | The price she was paid, and that her son signed while she wept |
| Secret | **invented**: her son Qišti-Ea left for Larsa to study as a scribe with the price of the prebend; she claims hardship, but the silver went on his schooling |
| Appearance | A sharp-eyed widow of about fifty-five who wears her dead husband's temple cloth on feast days. |
| Known in the city | Widow of a sweeper of Nanna's temple. Under the rebel, she and her son sold the family's sweeper's share of the temple's bread. |
| Admits, if pressed | Hardship, I said. My son went to Larsa to learn to be a scribe, and the price of the prebend paid his teacher. Is that not hardship, to send away your only son? |
| Speech | Sharp, quotes the king, names her dead husband's office at every turn |
| Evidence | **attested** — R1738, N:law_and_disputes: Apil-Ašnan, son of Lu-dingira, bought the Nanna temple's sweeper prebend from Qīšti-Ea son of Lipit-Ea and his mother Ālītum; the witnesses were the sweepers Ah-kalla, Apilša, Lu-Amar-Sîn, Ellu-mušu and Sîn-uṣelli son of Ku-Ningal (Haldar 1) (23/XI/Rim-Sin II). A Larsa apprentice Qišti-Ea copied texts in Si 11 (N:old_babylonian_settings); **whether he is the same man is invented**. **inferred**: that her husband Lipit-Ea is Ku-Ningal's son (possible, unproven). **invented**: her life and secret. |

---

## The temple

### `person.e_igidubi_isilim` — E-igidubi-isilim, purification priest

| Field | Value |
|---|---|
| Name and meaning | "Temple whose sight gives health" (attested gloss — R1740, R1738; UET 6 117) |
| Sex, age, class | Man, about 70; awīlum |
| Role | *abriqqum*, purification priest; lender; witness |
| Faction | temple |
| Home | `place.house_of_e_igidubi_isilim` |
| Schedule | dawn: `place.enki_temple`; morning: `place.ningal_temple`; midday: home; afternoon: `place.gate_of_nanna` (days 8, 22) or home; evening: home; night: home |
| Wants | To be repaid by Abisum's man; to die with the purification rites properly done by his sons |
| Knows | The rites of purification; who in the priests' quarter is in debt; that Abisum's man borrowed against his pay |
| Secret | **invented**: he wrote the purification incantation for Sîn-muštal's household when the rebel governor's son was sick, and was paid with a silver ring from the rebel treasury |
| Appearance | A frail, upright old man of about seventy, head shaven, smelling of cedar and water. |
| Known in the city | An *abriqqum*, a purification priest. He lends a little, and is often called as a witness. |
| Admits, if pressed | When the rebel governor's son was sick, I wrote the incantation for Sîn-muštal's house. They paid me with a silver ring from the rebel's treasury. A sick child is a sick child. |
| Speech | Learned, slow, Sumerian phrases; refers to everything by its ritual name |
| Evidence | **attested** — R1740, N:city_and_people: *abriqqum* of Enki of Eridu (his seal), son of Nanna-addani; witness in 1769; creditor of Abisum's subordinate; his seal on YOS 12 543 (29/II/Si 11), so alive in 1739. **invented**: age, schedule, secret. |

### `person.enamtisud` — Enamtisud, head of the purifiers' house

| Field | Value |
|---|---|
| Name and meaning | "House of long life" (*conv.*, Sumerian é-nam-ti-sù-ud) |
| Sex, age, class | Man, about 72; awīlum |
| Role | Eldest surviving son of the purification priest Ku-Ningal; head of No. 7 Quiet Street, a house of priests and scribes |
| Faction | temple |
| Home | `place.purification_priests_house` |
| Schedule | dawn: home; morning: home (teaching); midday: home; afternoon: `place.ningublaga_temple` (days 8, 22) or home; evening: home; night: home |
| Wants | His grandson trained, the house's tablets kept, the house's name kept clean of the rebel |
| Knows | The old trials (he once accused Uṣelli of theft and lost to Uṣelli's oath); the Rim-Sin hymns in the house; that his father received an orchard from the last en-priestess |
| Secret | **invented**: the house still holds copies of hymns ending "O Rim-Sin, my king!"; he will not destroy them because they are his father's work, though they are about the old king, not the rebel |
| Appearance | An old man of about seventy-two in a fine fringed robe, who greets you in Sumerian and waits for the right answer. |
| Known in the city | Eldest living son of the purification priest Ku-Ningal, and head of the house of priests and scribes in Quiet Street. |
| Admits, if pressed | The house keeps my father's hymns, and some end "O Rim-Sin, my king!" That was the old king, not the rebel. They are my father's work. I will not break them for anyone's list. |
| Speech | Formal Sumerian greetings; corrects other people's Sumerian |
| Evidence | **attested** — R1740, R1738, N:ur_before_the_revolt: Ku-Ningal's sons (Enamtisud, Ešuluhuru, Apil-ilišu, Sîn-uṣelli, Lipit-Ea) active in Si 2 (UET 5 215) and Si 6 (UET 5 834); in 1761 (Ha 32) Uṣelli cleared himself by oath "before the weapon of Ningublaga" of a theft accusation brought by Enamtisud (UET 5 254); Enamtisud is first witness on 26/VIII/RS II (UET 5 128), so alive in 1741; he leased out a field with Ešuluhuru in Si 2 (UET 5 215); Rim-Sin hymns found in the house; Ku-Ningal received an orchard from Enanedu; the house "destroyed suddenly by fire in year 12". **invented**: that he still lives in 1740, his age, the secret. |

### `person.shamash_nasir` — Šamaš-nāṣir, chief of the temple stores

| Field | Value |
|---|---|
| Name and meaning | "Šamaš is protector" (*conv.*) |
| Sex, age, class | Man, about 55; awīlum |
| Role | *kišibgallum*, chief of the temple stores of Nanna; issues and receives goods; pursues the temple's small debts |
| Faction | temple |
| Home | `place.house_of_shamash_nasir` |
| Schedule | dawn: home; morning: home; midday: `place.ganunmah`; afternoon: `place.ganunmah`; evening: home; night: home |
| Wants | The fish Ubar-Ninazu owes; his books to look clean when the Babylonians audit them |
| Knows | Every debt to the temple's stores; which stewards issued dairy under the rebel; the baker's lost-tablet certificate kept in his house |
| Secret | **attested**: the account (UET 5 536, 10/III/RS II a) records a shekel each collected from the houses of Kunî, Imguya and Sîn-iqīšam for the heralds' house. **invented**: that it was Šamaš-nāṣir's, and that the heralds were the rebel's, so the account shows the stores levied the lanes for the rebel's messengers |
| Appearance | A measured man of about fifty-five who speaks in sila and gur and keeps a clay tally at his belt. |
| Known in the city | The *kišibgallum*, chief of Nanna's temple stores. He gives out and takes in the god's goods, and chases the temple's small debts. |
| Admits, if pressed | Under the rebel the stores kept an account for "the house of heralds". The heralds were the rebel's. Yes, the god's stores fed the rebel's messengers. What else could I do? The account is still on my shelf. |
| Speech | Measured; numbers in sila and gur; never names a god in vain |
| Evidence | **attested** — R1738: No. 5 Quiet Street; *kišibgallum*; active to 1741 (UET 5 536, 411); fish debt against Ubar-Ninazu via Sîn-mudammiq (UET 5 411, 15/XII/Rim-Sin II); the lot held a certificate for a lost sealed document of a baker (UET 5 586, about Si 8). **invented**: age, schedule, the identification above. |

### `person.sin_mudammiq` — Sîn-mudammiq, courier and agent

| Field | Value |
|---|---|
| Name and meaning | "Sîn is the one who does good" (*conv.*) |
| Sex, age, class | Man, about 30; muškēnum |
| Role | Mounted courier (*rā-gaba*) and agent; acts for Šamaš-nāṣir in debts owed to the stores |
| Faction | temple |
| Home | `place.house_of_shamash_nasir` |
| Schedule | dawn: `place.fish_landing`; morning: `place.fishermans_hut`; midday: `place.ganunmah`; afternoon: `place.quay_market`; evening: `place.tavern_reed_boat`; night: home |
| Wants | A share of what he collects; to be made a clerk |
| Knows | Ubar-Ninazu's habits; that the fish he is owed is being sold at the Reed Boat |
| Secret | **invented**: he has been taking a fish a day from Ubar-Ninazu for himself and calling it "the temple's portion"; Ubar-Ninazu thinks this is the debt being paid |
| Appearance | A thickset man of about thirty with a collector's staff, who bows low to priests and not at all to fishermen. |
| Known in the city | Šamaš-nāṣir's man, who collects what is owed to the temple stores. |
| Admits, if pressed | A fish a day from Ubar-Ninazu, the temple's portion, I tell him. The temple's portion goes into my pot. He thinks it comes off his debt. Perhaps one day it will. |
| Speech | Officious with the poor, humble with priests |
| Evidence | **attested** — first witness as *rā-gaba* (YOS 12 282, 1/I/Si 8); agent (GÌR) in the fish claim (UET 5 411, 15/XII/RS II). **invented**: the rest. |

### `person.annum_pi_sin` — Annum-pî-Sîn, finance chief of Nanna

| Field | Value |
|---|---|
| Name and meaning | "'Yes' is the word of Sîn" (*conv.*) |
| Sex, age, class | Man, about 50; awīlum |
| Role | *šandabakkum*, finance chief of the Nanna temple |
| Faction | temple |
| Home | `place.ganunmah` (he has rooms beside it; **invented**) |
| Schedule | dawn: `place.nanna_great_court`; morning: `place.ganunmah`; midday: `place.ganunmah`; afternoon: `place.gate_of_nanna`; evening: `place.ganunmah`; night: `place.ganunmah` |
| Wants | To keep the land he bought on 9/XII of the rebel year; to keep his office |
| Knows | The temple's silver to the shekel; which prebends were sold under hardship |
| Secret | **invented**: he will pay well for a new tablet of the same sale, dated by Samsu-iluna and adding "after the decree of the king"; he has already asked Awīl-ilim to write one |
| Appearance | A smooth, well-fed man of about fifty with rings on his fingers. |
| Known in the city | The *šandabakkum*, who keeps the accounts of Nanna's temple. |
| Admits, if pressed | We are all servants of Nanna. My land was bought under the rebel's date, and that date is a danger now. A new tablet of the same sale, dated by Samsu-iluna, "after the decree of the king": I have asked Awīl-ilim to write it. I would pay well for help. |
| Speech | Smooth, conciliatory; "we are all servants of Nanna" |
| Evidence | **attested** — R1740, R1738: Annum-pî-Sîn son of Lala, *šandabakkum*, bought bare land "in Kummum" by the street of Amurrum for 6 shekels from Iddin-Sîn son of Annum-pî-Ningal (`person.iddin_sin_annum_pi_ningal`) on 9/XII of the rebel year (SVJAD 21); Daya son of Lala is perhaps his brother; such purchases are the likeliest targets for Babylonian review (inference). The clause "after the decree of the king" is **attested** elsewhere (R1740, Moore 2020). **invented**: the rest. |

### `person.ilsu_ibbisu` — Ilšu-ibbišu, steward of Nanna

| Field | Value |
|---|---|
| Name and meaning | "His god named him" (*conv.*) |
| Sex, age, class | Man, about 50; awīlum |
| Role | *šandabakkum* and *gudapsûm* of Nanna, holding his father Sîn-iqīšam's two titles |
| Faction | temple |
| Home | `place.purification_priests_house` (lodges with relatives; **invented**) |
| Schedule | dawn: `place.ziggurat_terrace`; morning: `place.ganunmah`; midday: `place.ganunmah`; afternoon: `place.dublamah` (days 8, 22) or `place.ganunmah`; evening: home; night: home |
| Wants | His brother Sîn-ibbišu kept out of trouble; the Babylonians to see the temple as loyal |
| Knows | That his brother sealed for Iluni and for Rim-Sin; that the Babylonians have a list |
| Secret | **invented**: he quietly swore at the Dublamah, in month IX of Si 10, a promissory oath to Abisum to report rebels in the temple, and has reported nobody |
| Appearance | A grave man of about fifty with a shaven head and a heavy seal on a cord. |
| Known in the city | Steward and *gudapsûm* priest of Nanna, holding both of his father's offices. |
| Admits, if pressed | I swore at the Dublamah to the general that I would report any rebel in the house of Nanna. I have reported nobody. There is nobody to report, or there is everybody. |
| Speech | Grave; speaks for "the house of Nanna" |
| Evidence | **attested** — N:ur_before_the_revolt: Sîn-iqīšam was *gudapsûm* in 1787 and under Hammurabi "šandabakkum and gudapsûm of Nanna"; under Samsu-iluna his son Ilšu-ibbišu held the same two titles (HEO 22 pp. 120–122). That Sîn-ibbišu son of Sîn-iqīšam is his brother is **inferred** from the shared father's name. He is a partner with Bal'a and Ištar-ilum in the 10-iku sesame field of Ištar-ilum (YOS 12 543, 29/II/Si 11). **invented**: the rest. |

### `person.sin_ibbisu` — Sîn-ibbišu, the man of three seals

| Field | Value |
|---|---|
| Name and meaning | "Sîn named him" (*conv.*) |
| Sex, age, class | Man, about 40; awīlum |
| Role | Receiver at Nanna's storehouse; seals receipts for issues from the Ganunmah |
| Faction | temple |
| Home | `place.ganunmah` (clerks' rooms) |
| Schedule | dawn: home; morning: `place.ganunmah`; midday: `place.ganunmah`; afternoon: `place.ganunmah`; evening: `place.cook_shop`; night: home |
| Wants | A new seal reading "servant of Samsu-iluna", cut before anyone asks for his old one |
| Knows | Which receipts he sealed in which king's name |
| Secret | **attested in part**: he sealed as "servant of king Iluni" on 28/IX/Si 8 and then recut his seal for Rim-Sin. **invented**: he kept both old cylinders and has offered them for sale to Sîn-rēmēni, who wants to make "old" receipts |
| Appearance | A nervous man of about forty who laughs too soon and keeps touching the seal on his wrist. |
| Known in the city | Receiver at Nanna's storehouse; he seals the receipts for what goes out of the Ganunmah. |
| Admits, if pressed | Three seals in three years: Iluni's servant, Rim-Sin's servant, Samsu-iluna's servant. I kept the old cylinders. Sîn-rēmēni wants to buy them, to make old receipts. I have not said no. |
| Speech | Nervous; laughs too soon; touches the seal on his wrist |
| Evidence | **attested** — R1738: Sîn-ibbišu son of Sîn-iqīšam sealed a ghee receipt from the Ganunmah as "servant of king Iluni" on 28/IX/Si 8 and recut his seal from Iluni to Rim-Sin. He received provisions from Ana-pāni-ilim and Eburītum (JCS 24); his 'servant of Rim-Sin' seal is on UET 5 536; he is not attested after Si 10. **invented**: the rest. |

### `person.zikir_ilisu` — Zikir-ilišu, field manager

| Field | Value |
|---|---|
| Name and meaning | "The utterance of his god" (*conv.*) |
| Sex, age, class | Man, about 45; awīlum |
| Role | *gudapsûm* of Nanna who farms the temple's fields |
| Faction | temple |
| Home | `place.house_of_e_igidubi_isilim` (a neighbour's house; **invented**, shown there) |
| Schedule | dawn: `place.temple_date_grove`; morning: `place.threshing_floor`; midday: `place.temple_date_grove`; afternoon: `place.ganunmah`; evening: home; night: home |
| Wants | Hands for the date harvest and the barley harvest; oxen |
| Knows | Which temple fields lie fallow because their tenants fled |
| Secret | **invented**: he reports two fled tenants' fields as sown and pockets the seed barley |
| Appearance | A hurried man of about forty-five with dirt under his nails, always counting the days to harvest. |
| Known in the city | A *gudapsûm* of Nanna who farms the temple's fields. |
| Admits, if pressed | Two tenants ran away in the revolt. I write their fields down as sown. The seed barley... feeds my house. The god's fields will be sown when the tenants come back. |
| Speech | Practical, hurried, always counting days to the harvest |
| Evidence | **attested** — N:ur_before_the_revolt: Zikir-ilišu, *gudapsûm* of Nanna, "son of Ku-Ningal the šandabakkum", sealed UET 5 536 on 10/III/Rim-Sin II and farmed Nanna-temple fields. **invented**: the rest. |

### `person.sin_semi` — Sîn-šēmi, the zabardabbum

| Field | Value |
|---|---|
| Name and meaning | "Sîn is the one who hears" (*conv.*) |
| Sex, age, class | Man, about 60; awīlum |
| Role | *zabardabbum*, a senior temple official; summoned to Babylon over arrears |
| Faction | temple |
| Home | `place.ganunmah` (official rooms; **invented**) |
| Schedule | dawn: `place.nanna_great_court`; morning: `place.ganunmah` (days 1, 8) or `place.ziggurat_terrace`; midday: `place.ganunmah`; afternoon: `place.ningal_temple`; evening: `place.ganunmah`; night: `place.ganunmah` |
| Wants | Not to go to Babylon; to keep the anointer's prebend he bought |
| Knows | The arrears of the temple for years 2–7; that the king's edicts remitted some of them |
| Secret | **invented**: the anointer's prebend he bought in month IV of Si 8 was a hardship sale by Sîn-uṣelli and Ahum, two months after the edict, and he paid half the price in barley he never delivered |
| Appearance | A dry old official of about sixty who cites receipts by their date. |
| Known in the city | The *zabardabbum*, a senior temple official, called to Babylon over the temple's arrears. |
| Admits, if pressed | The anointer's share I bought two months after the decree: Sîn-uṣelli and Ahum needed silver. Half the price was to be barley. The barley has not been delivered. The receipt is dated; read it yourself. |
| Speech | Bureaucratic; cites receipts by date |
| Evidence | **attested** — R1738, N:law_and_disputes: the *zabardabbum* bought a two-month *pašīšum* (anointer) share of Nin-E-igara for 3⅓ shekels from Sîn-uṣelli and Ahum, sons of Waqar-abušu (YOS 12 297, 16/IV/Si 8; witnesses Lu-Dumuzida, Namti, Gimillum, Sîn-nābi-ilī, Sîn-erībam); Sîn-šēmi, *zabardabbum*, last seen 16/IV/Si 8, summoned to Babylon, arrears; a receipt on a temple official's arrears and an oath to go to Babylon (1748–49). The Sîn-šēmi given the masons' recruiting in UET 5 26 is probably a homonym and is not tied to him. **invented**: that he lives in 1740, the secret. |

### `person.urdu` — Urdu, priest and tenant

| Field | Value |
|---|---|
| Name and meaning | Urdu, short for Urdubšenna; meaning uncertain (*conv.*: "servant") |
| Sex, age, class | Man, about 40; awīlum |
| Role | *gudapsûm* priest of Nanna; tenant of Iddin-Ningal's house |
| Faction | temple |
| Home | `place.house_of_iddin_ningal` |
| Schedule | dawn: `place.ziggurat_terrace`; morning: `place.nanna_great_court`; midday: home; afternoon: `place.dublamah`; evening: home; night: home |
| Wants | A lower rent; to rent the spare rooms to Uruk people for silver |
| Knows | Who of the temple people has applied for rooms |
| Secret | **invented**: he already sublets the back room to Ištar-lamassī's cousin without telling Iddin-Ningal |
| Appearance | An easy, talkative priest of about forty with his head shaven and gossip on his lips. |
| Known in the city | A *gudapsûm* priest of Nanna, who rents Iddin-Ningal's house. |
| Admits, if pressed | The back room? Ištar-lamassī's cousin sleeps there, and pays me. Iddin-Ningal does not know. The god knows, and the god has said nothing. |
| Speech | Easy, gossiping, quick to say "the god knows" |
| Evidence | **attested** — R1738 (ARCHIBAB 4 pp. 79–83). **invented**: the rest. |

### `person.apil_ashnan` — Apil-Ašnan, buyer of a prebend

| Field | Value |
|---|---|
| Name and meaning | "Heir of Ašnan (the grain goddess)" (*conv.*) |
| Sex, age, class | Man, about 35; awīlum |
| Role | Son of Lu-dingira; holder of a sweeper prebend of Nanna, bought under the rebel; also bought bare land in an orchard two weeks later |
| Faction | temple |
| Home | `place.house_of_iddin_ningal` (neighbour; **invented**, shown there) |
| Schedule | dawn: `place.nanna_great_court` (sweeping in his turn, the first twelve days of month V; on other days watching the sweepers); morning: `place.nanna_great_court`; midday: `place.cook_shop`; afternoon: `place.gate_of_nanna`; evening: home; night: home |
| Wants | Title confirmed by a Babylonian judge; Ālītum to stop telling people he cheated her |
| Knows | That he paid the price in full, witnessed |
| Secret | **invented**: the price was low because he told Ālītum the rebel would confiscate prebends of families loyal to Babylon, which was not true |
| Appearance | A proud man of about thirty-five who names his witnesses before you ask. |
| Known in the city | Son of Lu-dingira. Under the rebel he bought a sweeper's share of Nanna's bread, and a piece of bare orchard land soon after. |
| Admits, if pressed | I told Ālītum the rebel would take the shares of families loyal to Babylon. It was not true, but she believed it, and she sold cheap. Everyone was saying such things then. |
| Speech | Defensive, proud, quotes his witnesses by name |
| Evidence | **attested** — R1738, N:revolt_and_sack: bought the sweeper's turn of twelve days a year at the start of month V from Qīšti-Ea and Ālītum for 2 shekels (23/XI/Rim-Sin II), and two weeks later 4+ iku from the three sons of Baliṭum for 9 shekels, sealed by Sîn-līriš (MAH 15899, 10/XII); he had bought a plot from Sîn-uṣelli son of Gimil-ilim in Si 5, which that man sold again to Halqilum in Si 7. **invented**: the rest. |

### `person.sinni` — Sinni, sharer in the god's journey

| Field | Value |
|---|---|
| Name and meaning | A short form of a name built on Sîn (*conv.*) |
| Sex, age, class | Man, about 45; awīlum |
| Role | Prebend-holder in the Ningal temple (porter's duty); from month XII of Si 11 shares the revenue of "the journey of a divine symbol" |
| Faction | temple |
| Home | `place.ningal_temple` (porter's room; **invented**) |
| Schedule | dawn: `place.ningal_temple`; morning: `place.ningal_temple`; midday: `place.cook_shop`; afternoon: `place.ningal_temple`; evening: `place.tavern_reed_boat`; night: `place.ningal_temple` |
| Wants | A bigger share of the journey; a wife from a priestly family |
| Knows | The Ningal temple's rooms, doors and stores; who holds which duty month |
| Secret | **invented**: he has a key-pin to the Ningal treasury and has once already taken a bead from it to pay a tavern debt |
| Appearance | A cheerful man of about forty-five with a porter's shoulders and a ribald tongue. |
| Known in the city | Holds a porter's share of the duties in Ningal's temple. |
| Admits, if pressed | I have a key-pin to the Lady's treasury. Once, only once, a bead for a tavern debt. I will put it back. Ningal knows I will put it back. |
| Speech | Cheerful, ribald, irreverent about everything except Ningal |
| Evidence | **attested** — R1738: Ba'amu, Sinni, Sîn-išmeni and Lipit-Eštar shared "the journey of a divine symbol" (YOS 12 354, 356, XII/Si 11). That he serves in the Ningal temple is **invented**, consistent with the Ningal rota of 3/VIII/Si 12. |

### `person.ba_amu` — Ba'amu, partner in the god's journey

| Field | Value |
|---|---|
| Name and meaning | Ba'amu; meaning uncertain |
| Sex, age, class | Man, about 55; awīlum |
| Role | *gudu₄* priest of Inanna; leases out and divides "the journey of a divine symbol" |
| Faction | temple |
| Home | `place.inanna_temple` (**inferred** from his office) |
| Schedule | dawn: `place.ningal_temple`; morning: `place.gipar_court_c7`; midday: `place.ningal_temple`; afternoon: `place.ganunmah`; evening: home; night: home |
| Wants | Silver for his share; a merchant to finance the journey |
| Knows | The route and the offerings the symbol receives on its journey; the duty rota |
| Secret | **invented**: he leased the same share twice, once to the sons of Ṣilli-Adad and once to Sinni, and must repay one of them |
| Appearance | A trader-priest of about fifty-five who talks in halves and thirds. |
| Known in the city | Holds a share in the temple's duties, and leases out the income of "the journey of a divine symbol". |
| Admits, if pressed | I leased the same share twice: to the sons of Ṣilli-Adad, and to Sinni. One of them will have to be paid back. A third of a share is still a share. |
| Speech | A trader's priest: talks in shares and fractions |
| Evidence | **attested** — R1738, N:law_and_disputes (BIN 2 75: *gudu₄* of Inanna; YOS 12 354, 11/XII/Si 11: he leased "the journey of Adad of the gate of Ninazu" from Sîn-išmeni for half the proceeds; YOS 12 356, 30/XII/Si 11: the emblem's tour shared, with repayment to the sons of Ṣilli-Adad; in Si 2 he lent 2 shekels to a Sîn-uṣelli). His seal is not known; the 'servant of Ningal' of the table above is **invented**. **invented**: the double lease. |

### `person.eridu_liwwir` — Eridu-liwwir, priest of Enki

| Field | Value |
|---|---|
| Name and meaning | "May Eridu shine!" (attested gloss — N:ur_before_the_revolt) |
| Sex, age, class | Man, about 60; awīlum |
| Role | *išippum*, purification priest of Enki in the Enki temple on the rampart; keeper of the Eridu tradition |
| Faction | temple |
| Home | `place.enki_temple` |
| Schedule | dawn: `place.enki_temple`; morning: `place.enki_temple`; midday: `place.enki_temple`; afternoon: `place.purification_priests_house`; evening: `place.enki_temple`; night: `place.enki_temple` |
| Wants | The Enki temple spared from the demolition; the rites of Eridu kept |
| Knows | The incantations of Enki; the view to Eridu; old stories of Eridu priests coming to Ur in waves |
| Secret | **invented**: he believes Ur will be abandoned as Eridu was, and has buried a jar of Enki's tablets in the rampart |
| Appearance | A gentle old priest of about sixty who looks past you, toward the south, and sometimes sings. |
| Known in the city | An *išippum*, purification priest of Enki in the temple on the rampart, and keeper of the songs of Eridu. |
| Admits, if pressed | Eridu was the first city, and it is empty. Ur will be empty too, one day. I have buried a jar of Enki's tablets in the rampart, so that something of him stays in the ground when we go. |
| Speech | Gentle, looks past you toward Eridu; sings when he forgets you are there |
| Evidence | **attested** — N:ur_before_the_revolt: Eridu-liwwir son of Lu-Enkika, *išippum* of Enki, a witness in Si 1 (YOS 12 42, 57); the Eridu clergy and the Enki temple of Rim-Sin I. **invented**: that he lives in 1740, the secret. Other men named Eridu-liwwir (sons of Lugal-mansum, of Balmunamhe, of Iddin-Ea) are attested; this one is the *išippum*. |

---

## The merchants

### `person.balmunamhe` — Balmunamhe, ox-owner

| Field | Value |
|---|---|
| Name and meaning | Balmunamhe; a Sumerian name, meaning uncertain |
| Sex, age, class | Man, about 50; awīlum |
| Role | Landowner, livestock owner and merchant; the richest man left in the southern quarter |
| Faction | merchants |
| Home | `place.villa_of_balmunamhe` |
| Schedule | dawn: home; morning: `place.sesame_field`; midday: home; afternoon: `place.merchants_assembly`; evening: home; night: home |
| Wants | To be named chief of merchants by the Babylonians; Sîn-rēmēni to fail |
| Knows | Prices at Larsa; who borrowed from Sîn-muštal |
| Secret | **invented**: his grandfather's name opens doors in Larsa, but he is not of that family; he has let people believe it |
| Appearance | A big, beringed man of about fifty, generous with words and slow to open his purse. |
| Known in the city | Landowner, owner of oxen and sheep, and merchant: the richest man left in the southern quarter. |
| Admits, if pressed | My grandfather's name opens doors in Larsa. It is not quite my grandfather's name. People believed it, and I let them. |
| Speech | Grand, generous in words, mean in silver |
| Evidence | **attested** — R1738: oxen "belonging to Balmunamhe" entrusted to Ištar-ili (YOS 12 334, 9/I/Si 11); a link to the Larsa Balmunamhe's family is "unproven" (N:ur_before_the_revolt cites "the descendants of Balmunamhe"). Perhaps the 'Bala' who received part of the *zabardabbum*'s arrears in Si 3, and the 'Bal'a' of the sesame partnership (YOS 12 543, 29/II/Si 11). A scribe Balmunamhe son of Sîn-nūr-mātim sealed YOS 12 67; Charpin links the family to the Larsa Balmunamhe (NABU 1987/36). **invented**: the rest. |

### `person.sin_mustal` — Sîn-muštal, the chief of merchants who is not there

| Field | Value |
|---|---|
| Name and meaning | "Sîn is the deliberate one" (*conv.*) |
| Sex, age, class | Man, about 60 if alive; awīlum |
| Role | Formerly chief of the merchants of Ur; then the rebel's governor of Larsa; now gone |
| Faction | merchants (absent) |
| Home | `place.house_of_sin_mustal` (sealed) |
| Schedule | Never present. He never appears in the game. |
| Wants | — |
| Knows | — |
| Secret | His fate. The game never reveals it. People say he is in Babylon in chains, in Eshnunna, in the marsh, dead at Larsa, or living in the Sealand. All are rumours (`events.md`). |
| Appearance | A man of about sixty, if he lives; no one in Ur has seen him since the revolt. |
| Known in the city | Once chief of the merchants of Ur, then the rebel's governor of Larsa. Now he is gone, and his house stands sealed. |
| Admits, if pressed | Whatever they say of me, I am not here to deny it. |
| Speech | Known only from what others quote: "Since it is now harvest, we would like to go after the harvest!" |
| Evidence | **attested** — R1740: son of Sîn-magir; one of several chiefs of merchants; marketed crown produce, held palace concessions, collected tax silver, commanded "chiefs-of-five" such as Watar-Šamaš; summoned to Babylon with 1,800 gur of barley and 7 minas of silver "old arrears"; sealed "servant of Samsu-iluna" (Si 4, 6), bought an empty plot (Si 4), rented a house (Si 5); under Rim-Sin II cut a seal "servant of Rim-Sin" and became governor of Larsa; "then disappears from our texts". His **fate is silent**. **invented**: that his house is at the quay and sealed. A possible brother, Ea-šarrum son of Sîn-māgir (`person.ea_sharrum`), witnessed NBC 6764 (28/III/Si 4) (**inferred**); the empty plot of Si 4 was bare land on the Euphrates bank bought from Waqar-abušu, next to Sîn-rēmēni son of Annum-piša. |

### `person.sin_remeni` — Sîn-rēmēni, the rival merchant

| Field | Value |
|---|---|
| Name and meaning | "Sîn, have mercy on me" (*conv.*) |
| Sex, age, class | Man, about 45; awīlum |
| Role | Merchant and creditor at the quay; formerly a chief-of-five under Sîn-muštal; the protagonist's old partner |
| Faction | merchants |
| Home | `place.house_of_sin_remeni_rival` |
| Schedule | dawn: `place.boat_landing` (meeting the boats); morning: `place.boat_landing`; midday: `place.merchants_assembly`; afternoon: `place.merchants_assembly` (buying for the House of the Quay, as the inspector tells the player); evening: home (days 1, 15: `place.tavern_reed_boat`); night: home |
| Wants | To be chief of merchants; Sîn-muštal's debtors as his own; the protagonist's partnership capital never repaid |
| Knows | Sîn-muštal's accounts (he has some of the tablets); the price of everything; which loans the edict broke |
| Secret | **invented**: (1) he entered the sealed house by bribing Rīš-Šamaš and took a basket of Sîn-muštal's debt tablets; (2) he holds the protagonist's capital under a partnership tablet of Si 7 and will deny receiving it, though a copy exists in the family house; (3) he keeps an enslaved woman, Ahassunu, whom he bought from her brothers in Si 9 |
| Appearance | A quick, smiling merchant of about forty-five with good sandals and a seal on a silver cord. |
| Known in the city | Merchant and lender at the quay; once a chief-of-five under Sîn-muštal, and your father's partner. |
| Admits, if pressed | Between merchants: I went into the sealed house. Rīš-Šamaš was paid. I took a basket of Sîn-muštal's tablets; debts are debts, whoever holds them. / Your father's twenty shekels? I had them, under a partnership tablet. The revolt took everything, I said. There is a copy of the tablet somewhere, I suppose. / Ahassunu? Her brothers sold her to me, and swore to be slaves if she ran. She will not run. She knows what it would cost them. |
| Speech | Smiling, quick, flatters, never answers the question asked; "between merchants" |
| Evidence | **attested** — Sîn-rēmēni son of Annum-piša held land next to Sîn-muštal's plot in Si 4 (NBC 6764; N:attested_people_of_ur). A Sîn-rēmēni son of Sîn-iqīšam (UET 5 255, Ha 36) is an older homonym and is not tied to him. **invented**: his trade and rivalry. The chief-of-five rank under Sîn-muštal is **attested** (R1740, Watar-Šamaš). Partnership capital surviving edicts is **law only, later** (Ammi-ṣaduqa; R1740). Sixfold penalty for a merchant who denies receipt is **law only, King** (LH §§100–107; R1740). |

### `person.iddin_amurrum` — Iddin-Amurrum, grain merchant

| Field | Value |
|---|---|
| Name and meaning | "Amurrum has given" (*conv.*) |
| Sex, age, class | Man, about 50; awīlum |
| Role | Grain merchant of the old quarter; lends barley; holds a pledged boy |
| Faction | merchants |
| Home | `place.grain_merchant` |
| Schedule | dawn: `place.grain_merchant`; morning: `place.grain_merchant`; midday: `place.merchants_assembly`; afternoon: `place.grain_merchant`; evening: `place.hendursag_chapel`; night: home |
| Wants | Barley bought cheap at harvest and sold dear in winter; the pledge to keep working |
| Knows | Barley prices by month; which households are close to selling a child |
| Secret | **invented**: he knows that Warad-Amurrum's father's loan was a *qīptum* loan dated before the year-8 edict, which the edict probably broke; he keeps the boy anyway, and the tablet is in his cellar |
| Appearance | A pious grain merchant of about fifty who prices everything in barley. |
| Known in the city | A grain merchant of the old quarter who lends barley. He holds a boy as a pledge for his father's debt. |
| Admits, if pressed | The boy's father borrowed before the king's decree. The decree may have broken that loan; I do not ask. The tablet is in my cellar, and the boy is useful. Amurrum sees all, and Amurrum has said nothing. |
| Speech | Pious, devout to Amurrum; prices everything in barley, never silver |
| Evidence | **attested** — Iddin-Amurrum holds Ningal turns (UET 5 870; N:attested_people_of_ur); his purchase of Zinû's turns in Si 11 is in `townspeople-precinct.md`. **invented**: his grain trade, on the attested grain merchant's cellars (R1740, UE VII pp. 15–16) and the attested edict typology (R1740, Jacquet). |

### `person.beltani` — Bēltāni, tavern-keeper

| Field | Value |
|---|---|
| Name and meaning | "Our lady" (*conv.*) |
| Sex, age, class | Woman, about 40; muškēnum |
| Role | *sābītum*, keeper of the Reed Boat tavern at the quay |
| Faction | none |
| Home | `place.tavern_reed_boat` |
| Schedule | dawn: `place.quay_market`; morning: `place.tavern_reed_boat` (brewing); midday: `place.fish_landing`; afternoon: `place.tavern_reed_boat`; evening: `place.tavern_reed_boat`; night: `place.tavern_reed_boat` |
| Wants | Debts paid in barley at harvest; no soldiers making trouble; her cousin's boat past the toll |
| Knows | Everything said in her tavern: who is out of money, who is selling, who came back, who is planning to leave |
| Secret | **invented**: men who robbed bricks from the south tower meet in her back room and pay in brick, which she sells to the mason's yard; the law says a tavern-keeper who does not seize outlaws meeting in her house dies, and she knows it |
| Appearance | A loud, broad woman of about forty with a beer ladle in her hand and a laugh you hear from the quay. |
| Known in the city | The *sābītum* who keeps the Reed Boat tavern at the quay. |
| Admits, if pressed | Boatman, the men who take bricks from the south tower drink in my back room and pay me in brick, and I sell the brick to the masons. The law says a tavern-keeper who does not hand over such men dies for it. So you will keep your mouth shut, won't you? |
| Speech | Loud, bawdy, sharp; calls every man "boatman" |
| Evidence | **invented**. The *sābītum* and her legal duties (short measure, credit to harvest, outlaws in her house) are **law only, King** (LH §§108–111; RFix). Taverns at the port are uncited interpretation (RFix, Pino Cano), used here as **invented** placement. |

### `person.ummi_tabat` — Ummī-ṭābat, cook-shop keeper

| Field | Value |
|---|---|
| Name and meaning | "My mother is good" (*conv.*) |
| Sex, age, class | Woman, about 50; muškēnum |
| Role | Keeper of the cook-shop with the serving hatch |
| Faction | ward |
| Home | `place.cook_shop` |
| Schedule | dawn: `place.cook_shop` (ovens); morning: `place.cook_shop`; midday: `place.cook_shop`; afternoon: `place.cook_shop`; evening: `place.cook_shop`; night: home |
| Wants | Customers who pay; her nephew kept out of the soldiers' sight |
| Knows | Who eats alone, who eats with whom, who has stopped buying meat |
| Secret | **invented**: her nephew carries bricks at night from the rampart; she waters the beer on days 22 |
| Appearance | A round, motherly woman of about fifty with flour on her arms, feeding someone's child. |
| Known in the city | Keeps the cook-shop with the serving hatch. |
| Admits, if pressed | My nephew carries bricks at night from the rampart; everyone's nephew does. And on the last day of the month the beer is a little thinner. Only a little. |
| Speech | Motherly, nosy; gives food to children and a lecture to everyone |
| Evidence | **invented** person on the **attested** cook-shop (R1740). |

### `person.ili_turam` — Ilī-tūram, coppersmith

| Field | Value |
|---|---|
| Name and meaning | "My god, turn back (to me)" (*conv.*) |
| Sex, age, class | Man, about 40; muškēnum |
| Role | Coppersmith; makes and mends tools, pins, blades, and adjusts weights |
| Faction | ward |
| Home | `place.coppersmith` |
| Schedule | dawn: home; morning: `place.coppersmith`; midday: `place.coppersmith`; afternoon: `place.coppersmith`; evening: `place.ninshubur_chapel`; night: home |
| Wants | Tin; payment in silver, not promises |
| Knows | Who has bought weapons since the reconquest; who has had weights made |
| Secret | **invented**: he has made "light" weights for two merchants, shaved by about a twentieth, within what a hand scale can tell |
| Appearance | A coppersmith of about forty with burnt forearms, who shouts because the hammer has taken his hearing. |
| Known in the city | Coppersmith: he makes and mends tools, pins and blades, and adjusts weights. |
| Admits, if pressed | Light weights? I made two sets for two merchants, a twentieth light, no more. No hand scale can tell. What they do with them is between them and Šamaš. |
| Speech | Short, hard of hearing from the hammer; shouts |
| Evidence | **invented** person on the **attested** coppersmith's workshop (R1740). Hand scales accurate to about 5% are **attested** (R1740, Hafford 2023). |

### `person.awil_ilim` — Awīl-ilim, scribe-teacher

| Field | Value |
|---|---|
| Name and meaning | "Man of the god" (*conv.*) |
| Sex, age, class | Man, about 45; awīlum |
| Role | Teacher of a small school in his house; writes letters and contracts for a fee |
| Faction | ward |
| Home | `place.school_house` |
| Schedule | dawn: home; morning: `place.school_house` (teaching); midday: `place.school_house`; afternoon: `place.lane_of_booths` (writing for hire); evening: `place.cook_shop`; night: home |
| Wants | Pupils who pay; to be scribe to the Babylonians |
| Knows | What every tablet in the quarter says, because he wrote half of them; how to make an envelope look old |
| Secret | **invented**: he wrote Annum-pî-Sîn's new, back-dated land tablet and a forged "tablet of the king" (toll pass) for Yaškur-El |
| Appearance | A thin teacher of about forty-five with clay on his sleeves and a proverb for everything. |
| Known in the city | Keeps a small school in his house, and writes letters and contracts for a fee. |
| Admits, if pressed | A scribe writes what he is paid to write. I wrote Annum-pî-Sîn a new tablet for old land, with a new date. And I wrote Yaškur-El a tablet of the king. The clay does not ask questions; why should I? |
| Speech | Pedantic, witty; teaches by proverb; drops Sumerian in every sentence |
| Evidence | **invented**. Schools in houses are **attested** (R1738; UE VII p. 11). Forgery cases, scribes' fees and duplicate tablets are **silent** (R1740). |

### `person.silli_shamash` — Ṣilli-Šamaš, diviner

| Field | Value |
|---|---|
| Name and meaning | "My shade is Šamaš" (*conv.*) |
| Sex, age, class | Man, about 55; awīlum |
| Role | Diviner (*bārûm*) by the liver of a lamb, by oil on water and by dreams |
| Faction | temple |
| Home | `place.diviners_house` |
| Schedule | dawn: `place.diviners_house`; morning: `place.diviners_house`; midday: `place.house_of_abisum` (days 1); afternoon: `place.diviners_house`; evening: `place.gate_well` (watching the sky); night: home (watching the moon) |
| Wants | Clients who pay in lambs; to be the general's diviner |
| Knows | Who has asked what of the gods (whether to travel, whether a debtor will pay, whether a child will live) |
| Secret | **invented**: he reports to Abisum who asked whether to leave the city |
| Appearance | A composed man of about fifty-five who speaks in "if... then..." and never says "I". |
| Known in the city | A *bārûm*, diviner: he reads a lamb's liver, oil on water, and dreams. |
| Admits, if pressed | If a man asks the diviner whether to leave the city, then the general hears of it before evening. So it is written; so it is done. |
| Speech | Measured, formulaic: "If ... then ..."; never says "I" |
| Evidence | **invented**. A divination tablet was found at No. 7 Quiet Street (**attested** — R1738, NABU 2019/20). Diviners, healers and their fees are **silent** in the reports (R1740). Liver divination is **inferred** from the general Old Babylonian record, not from the reports. |

### `person.lu_ninshubura` — Lu-Ninšubura, chantry priest

| Field | Value |
|---|---|
| Name and meaning | "Man of Ninšubur" (*conv.*) |
| Sex, age, class | Man, about 65; awīlum |
| Role | Priest of the corner chapels of Hendursag and Ninšubur, paid from the chapels' house rents |
| Faction | temple |
| Home | `place.hendursag_chapel` (a room behind) |
| Schedule | dawn: `place.hendursag_chapel`; morning: `place.hendursag_chapel` (days 1, 15) or `place.ninshubur_chapel` (days 8, 22); midday: `place.cook_shop`; afternoon: home; evening: `place.hendursag_chapel`; night: home |
| Wants | The chapels' rents paid; the bull-man repainted |
| Knows | What families have deposited in the chapels; who prays for what |
| Secret | **invented**: among the deposited tablets is the protagonist's father's sealed list of the family's credits, deposited by his mother in Si 9; the priest has read it |
| Appearance | A kind old priest of about sixty-five, deaf in one ear, who talks to the painted bull-man at his door. |
| Known in the city | Priest of the corner chapels of Hendursag and Ninšubur, paid from the chapels' house rents. Families leave tablets with him for safe keeping. |
| Admits, if pressed | Your mother left your father's sealed list here, two years ago: everyone the house was owed by. I have read it. Forgive an old man; he wanted to know who would come asking. |
| Speech | Kind, slow, deaf in one ear; talks to the bull-man |
| Evidence | **invented**. Chapel priests attending "at fixed hours on various days", paid from house rents, and families depositing documents in chapels, are **attested** (R1740, R1738). |

### `person.lipit_ea_younger` — Lipit-Ea the younger, student

| Field | Value |
|---|---|
| Name and meaning | "Work of Ea" (*conv.*); named for his great-uncle |
| Sex, age, class | Boy, 15; awīlum |
| Role | Grandson of Enamtisud; advanced student at No. 7 Quiet Street |
| Faction | temple |
| Home | `place.purification_priests_house` |
| Schedule | dawn: home; morning: home (lessons); midday: `place.gipar_court_c7` (copying inscriptions); afternoon: `place.lane_of_booths`; evening: home; night: home |
| Wants | To go to Babylon and be a royal scribe; to read the stela |
| Knows | Many signs; Sumerian; the school letters (including the letter about a wife and daughter grinding barley in detention, which he copies as an exercise) |
| Secret | **invented**: he is copying the "O Rim-Sin, my king!" hymn for a Babylonian collector who will pay in silver |
| Appearance | A quick boy of fifteen with ink-dark fingers who corrects his elders. |
| Known in the city | Grandson of Enamtisud and the best student of the house of scribes in Quiet Street. |
| Admits, if pressed | A Babylonian pays silver for a copy of the hymn to Rim-Sin, the old king. I am copying it. My grandfather thinks I am copying the Instructions of Šuruppak. |
| Speech | Eager, show-off, corrects adults |
| Evidence | **invented**; the school texts of No. 7 Quiet Street are **attested** (R1740, R1738). UET 5 9 as a school letter is **attested** (R1740, Moore 2020). |

### `person.nergal_hazir` — Nergal-ḫāzir, keeper of the great gate

| Field | Value |
|---|---|
| Name and meaning | "Nergal helps" (*conv.*; name stock, Nippur, Stone) |
| Sex, age, class | Man, about 55; muškēnum |
| Role | Keeper of the great gate (*awīl abullim*) — of a gate that is being pulled down |
| Faction | garrison |
| Home | `place.gatekeepers_house` |
| Schedule | dawn: `place.great_gate`; morning: `place.great_gate`; midday: `place.gate_well`; afternoon: `place.great_gate`; evening: home; night: home |
| Wants | To keep his office and ration when there is no gate |
| Knows | Who came in and out in every month of the revolt; who left at night |
| Secret | **invented**: he sold the gate's old wooden door-leaves to Balmunamhe for his villa, saying they burned |
| Appearance | A bitter, funny man of about fifty-five with a keeper's staff and no gate left to keep. |
| Known in the city | Keeper of the great gate, *awīl abullim*, of a gate that is being pulled down. He calls himself the keeper of the hole. |
| Admits, if pressed | The doors did not burn. Cedar doors, old as the city; I sold them to Balmunamhe for his villa. Who else would have kept them? |
| Speech | Bitter, funny, calls himself "the keeper of the hole" |
| Evidence | **invented** person. "A keeper of the great gate of Ur" is **attested** in 1760 (R1740, ARCHIBAB 4 p. 460). His name is from the Nippur name stock (Stone; N:ordinary_lives_and_names) and is borne by no attested man of Ur; the gatekeeper was called Sîn-nūr-mātim until that name was found to be attested at Ur, as the father of the scribe Balmunamhe (YOS 12 67), whose household the gatekeeper's story does not fit. |

### `person.yaskur_el` — Yaškur-El, demobilised soldier

| Field | Value |
|---|---|
| Name and meaning | "El remembered" (*conv.*, Amorite) |
| Sex, age, class | Man, about 28; muškēnum |
| Role | Former *rēdûm* soldier, out of pay; day labourer; from month IV of Si 11 hired at the mason's yard |
| Faction | none |
| Home | `place.tavern_reed_boat` (sleeps on a mat for barley) |
| Schedule | dawn: `place.masons_yard`; morning: `place.masons_yard` or `place.boat_landing`; midday: `place.cook_shop`; afternoon: `place.south_tower_rubble`; evening: `place.tavern_reed_boat`; night: `place.tavern_reed_boat` |
| Wants | Work; a field; never to be asked whose army he was in |
| Knows | How to fight; the roads to Larsa; who fought on which side |
| Secret | **invented**: he served the rebel, not Babylon, and carries a forged "tablet of the king" that Awīl-ilim wrote |
| Appearance | A lean young man of about twenty-eight with a soldier's bearing and no soldier's pay. |
| Known in the city | A soldier out of pay, working as a day labourer, who swears by Amurrum and sings soldiers' songs. |
| Admits, if pressed | By Amurrum, I fought for the rebel, not for Babylon. The tablet of the king I carry, Awīl-ilim wrote for me. A man has to eat. |
| Speech | Amorite turns of phrase; swears by Amurrum; sings soldiers' songs |
| Evidence | **invented**. "Demobilised soldiers were hired for the reconstruction works" and "hire a labourer among the *rēdûm* soldiers" are **attested** (R1738, UET 5 268). |

### `person.lamassani` — Lamassāni, the widow

| Field | Value |
|---|---|
| Name and meaning | "Our protective spirit" (*conv.*) |
| Sex, age, class | Woman, about 45; muškēnum |
| Role | Widow; spinner and mender; raising a foundling boy as her own |
| Faction | ward |
| Home | `place.widows_house` |
| Schedule | dawn: `place.little_square` (water); morning: home (spinning); midday: home; afternoon: `place.lane_of_booths`; evening: `place.ninshubur_chapel`; night: home |
| Wants | Pirhum to grow up and make her funerary offerings; nobody to take him |
| Knows | Every family's mending; who has new clothes and who is selling theirs |
| Secret | **invented**: she found Pirhum at the city gate in month XI of Si 8 and never registered him with anyone; she does not know whose he is, and she has told the ward he is her dead sister's son |
| Appearance | A tired, fierce woman of about forty-five with a spindle in her hand and a boy at her heels. |
| Known in the city | A widow who spins and mends, raising a foundling boy as her own. |
| Admits, if pressed | I found him at the city gate in the revolt, alone. I told the ward he is my dead sister's son. I do not know whose he is, and I do not want to. |
| Speech | Plain, tired, fierce when Pirhum is mentioned |
| Evidence | **invented**. The fear of dying without anyone to make funerary offerings is **attested** in Old Babylonian copies of *Gilgamesh, Enkidu and the Netherworld* (N:moral_world, ETCSL 1.8.1.4). A boy raised to perform funerary care and then claimed by a merchant is **attested** elsewhere (BIN 7 41; RFix). |

### `person.pirhum` — Pirhum, the foundling

| Field | Value |
|---|---|
| Name and meaning | "Offspring, sprout" (*conv.*) |
| Sex, age, class | Boy, about 6; status disputed (free foundling, or a slave woman's child) |
| Role | Lamassāni's foundling; runs errands |
| Faction | none |
| Home | `place.widows_house` |
| Schedule | dawn: home; morning: `place.lane_of_booths`; midday: `place.cook_shop`; afternoon: `place.ninshubur_chapel` (playing at the Five Ways); evening: home; night: home |
| Wants | A dog; to be a soldier; that Lamassāni stop crying at night |
| Knows | Every alley in the old quarter; where the brick robbers hide their bricks |
| Secret | **invented**: he has a small clay "pestle" token on a cord round his neck that was on him when he was found; he thinks it is a toy |
| Appearance | A small boy of about six with a clay pestle on a cord round his neck, always running. |
| Known in the city | Lamassāni's boy, who runs errands in the lanes. |
| Admits, if pressed | This? It is my pestle. I had it when I was little. You can't have it. |
| Speech | Chatter; repeats adult phrases wrongly |
| Evidence | **invented**. The pestle as a token of ownership in child sales is **attested** (RFix; Culbertson, OIS 7). |

### `person.ishtar_lamassi` — Ištar-lamassī, from Uruk

| Field | Value |
|---|---|
| Name and meaning | "Ištar is my protective spirit" (*conv.*) |
| Sex, age, class | Woman, about 30; muškēnum |
| Role | Refugee from Uruk; leads the families in the reed huts at the quay; weaves reed mats |
| Faction | none |
| Home | `place.uruk_huts` |
| Schedule | dawn: `place.uruk_huts`; morning: `place.quay_market`; midday: `place.uruk_huts`; afternoon: `place.toll_station` (asking for news); evening: `place.uruk_huts`; night: `place.uruk_huts` |
| Wants | News of her husband, a soldier of the rebel taken prisoner; a roof before the rains; to know whether she is still married |
| Knows | That Uruk is empty; what the Babylonians did there; that Ahassunu is her cousin |
| Secret | **invented**: she has a second man in the huts now, and if her husband returns from captivity the law of the absent husband will decide her fate and her children's |
| Appearance | A proud woman of about thirty with an Uruk accent, weaving reed mats as she talks. |
| Known in the city | A refugee from Uruk who leads the families in the reed huts at the quay and weaves mats to sell. |
| Admits, if pressed | My husband is a prisoner of the Babylonians, and there is another man in my hut now. If my husband comes back, the law decides what happens to me and my children. In the city of the moon, the law decides everything. |
| Speech | Uruk accent, proud, ironic; calls Ur "the city of the moon" |
| Evidence | **invented**. Uruk's wall destroyed with Ur's (year-11 name) and Uruk "not reoccupied" in year 11 are **attested** (R1740, Charpin 2018–19); Uruk's "house of prisoners" is **attested** for 1742–1740 (R1738). The law on wives of captured men is **law only, King** (LH §§133–136). |

### `person.warad_amurrum` — Warad-Amurrum, the pledged son

| Field | Value |
|---|---|
| Name and meaning | "Servant of Amurrum" (*conv.*) |
| Sex, age, class | Youth, 14; muškēnum, pledged to a creditor |
| Role | Serves Iddin-Amurrum as a pledge for his father Sîn-liwwir's debt: carries grain, guards the cellar |
| Faction | none |
| Home | `place.grain_merchant` |
| Schedule | dawn: `place.grain_merchant`; morning: `place.grain_merchant`; midday: `place.house_of_sin_remeni_rival` (fetching grain, days 8, 22) or `place.grain_merchant`; afternoon: `place.grain_merchant`; evening: `place.masons_yard` (visits his father); night: `place.grain_merchant` |
| Wants | To go home; to learn whether the king's decree freed him; to learn to write numbers |
| Knows | What is in the cellar, including a basket of old tablets he cannot read |
| Secret | **invented**: he has been learning number signs from the tablets in the cellar and can already read the date on his father's loan, which is "year 7"; he does not know what that means |
| Appearance | A guarded boy of fourteen with a grain sack on his shoulder, who answers a question with a question. |
| Known in the city | Serves Iddin-Amurrum as a pledge for his father's debt; he carries grain and guards the cellar. |
| Admits, if pressed | I have learned some numbers from the tablets in the cellar. My father's tablet has a seven by the year. Is that good or bad? |
| Speech | Polite, guarded; asks questions back |
| Evidence | **invented**. A son handed over for a father's debt is **attested** (Ur III Umma, Lu-digira; RFug). Pledges of persons and their limits are **law only** (LH §§114–117; R1740). |

### `person.ahassunu` — Ahassunu, enslaved woman

| Field | Value |
|---|---|
| Name and meaning | "Their sister" (*conv.*) |
| Sex, age, class | Woman, about 20; amtum |
| Role | Enslaved in Sîn-rēmēni's house; grinds grain, fetches water, keeps the storeroom |
| Faction | none |
| Home | `place.house_of_sin_remeni_rival` |
| Schedule | dawn: `place.gate_well` (water); morning: `place.house_of_sin_remeni_rival`; midday: `place.house_of_sin_remeni_rival`; afternoon: `place.quay_market`; evening: `place.uruk_huts` (secretly, days 15, 22); night: `place.house_of_sin_remeni_rival` |
| Wants | To reach her cousin in the Uruk huts; to get home to Uruk; to be free |
| Knows | Sîn-rēmēni's storeroom, including where he hid the basket from the sealed house |
| Secret | **invented**: her brothers sold her to Sîn-rēmēni in Si 9 for 5 shekels and swore to become slaves themselves if she ran away; she plans to run anyway, and knows that her running will enslave them |
| Appearance | A young woman of about twenty with a grindstone's calluses, quiet among free men. |
| Known in the city | Enslaved in Sîn-rēmēni's house: she grinds grain, fetches water and keeps the storeroom. |
| Admits, if pressed | My brothers sold me for five shekels and swore to be slaves if I ran. I am going to run. I know what it will do to them. |
| Speech | Few words with free men; fluent and funny in the Uruk huts |
| Evidence | **invented** person. Brothers selling a sister for 5 shekels and swearing to become slaves if she ran is **attested** (Ur III, 2026 BCE; RFix, Reid thesis). |

### `person.amat_ninsun` — Amat-Ninsun, your father's housekeeper

| Field | Value |
|---|---|
| Name and meaning | "Maidservant of Ninsun" (*conv.*) |
| Sex, age, class | Woman, about 65; amtum |
| Role | Enslaved in the protagonist's family since she was a girl; kept the house alone through the revolt |
| Faction | ward |
| Home | `place.family_house` |
| Schedule | dawn: `place.gate_well` (water); morning: `place.family_house`; midday: `place.family_house` (she keeps out of the heat, and waits for him); afternoon: `place.family_house`; evening: `place.family_house`; night: `place.family_house` |
| Wants | Her freedom, which the protagonist's mother promised her before witnesses; to be buried in the family's vault, not outside |
| Knows | That his mother died in month VI of Si 9 and how; who came to the house during the revolt; where the family tablets are |
| Secret | **invented**: to pay for his mother's funeral beer and the mourners she pledged the family's copper bowl and two of the father's tablets to Ili-ippalsam |
| Appearance | An old woman of about sixty-five who calls you "little master" and hums Sumerian lullabies. |
| Greeting, first meeting | Little master? Nanna-mansum's son — you have your father's face! Three years, and not a word. Come in, come in out of the lane. |
| Known in the city | Has served your family since she was a girl, and kept the house alone through the revolt. |
| Admits, if pressed | Little master, I had to bury your mother. The funeral beer, the mourners... I pledged the copper bowl and two of your father's tablets to Ili-ippalsam. Do not be angry. |
| Speech | Calls the protagonist "little master" as if he were still ten; Sumerian lullabies |
| Evidence | **invented**. Domestic slavery (grinding, water, childcare) is **attested** (RFug); self-redemption at Ur is **attested** (1769, Ea-ṣilli; R1738). |
