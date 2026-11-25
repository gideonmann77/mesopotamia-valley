# Calendar

Twenty months, from month VIII of Samsu-iluna year 10 (about October–November 1740)
to month III of year 12 (about May–June 1738). Each month carries its season,
weather, farm work, river, foods, rites, documented events, rumours and the year
name in use.

## Conventions and what is uncertain

- **Month names.** The Sumerian **Nippur month series** was the standard civil
  calendar of Old Babylonian Babylonia, and the year began with the harvest month
  near the spring equinox (attested in summary — R1740, N:material_city; the source,
  Sallaberger 2021, was seen only as a search summary). At Ur, the festival receipts
  name month I **BÁR.ZÀ.GAR** and month VII **DU₆.KÙ** (attested, earlier — N:city_and_people,
  ARCHIBAB 4 p. 265), and an Ur tablet of Si 11 is dated in **ŠU.NUMUN.A**, which the
  catalogue makes month IV (attested — R1738, N:revolt_and_sack; UET 5 268). **The other
  names, including APIN.DU₈.A for month VIII, are the conventional Nippur names and
  are unverified for Ur in 1740 (inferred).** The client shows the Sumerian name; the
  codex entry `codex.month_names` explains the uncertainty.
- **Julian equivalents** are approximate (a lunar month slides against the solar
  year), Middle Chronology.
- **Intercalary months** are not known for these years (silent — R1738). The game
  has none.
- **Weather** follows modern proxies from Nasiriyah, about 15 km from Ur: summer
  highs about 43–47 °C, January lows about 6 °C, about 100 mm of rain a year mostly
  November to April (attested as modern proxy — R1740). Palaeoclimate is silent. Each
  month's weather line is **inferred** from these proxies; the specific details
  (a dust storm, a cold wind) are **invented**.
- **River state** follows the regime of the lower Euphrates: lowest in autumn, rising
  through winter, highest in spring (months I–II) with snowmelt from the north, falling
  in summer. This is **inferred from general hydrology and is not in the reports**.
  The river's course in 1740 is disputed (R1740).
- **Farm work**: barley sown in months VIII–IX, harvested in months I–III (attested —
  R1740, Farber); dates harvested just before month VIII (inferred — R1740); sesame
  set up in months I–II, sown in month II–III and harvested about months V–VI
  (inferred from the attested oxen for sesame on 9/I and the field lease on 29/II/Si 11);
  temple flocks sheared in month XII (attested — R1738).
- **Festivals** come from Ningal storehouse receipts of about 1880 (attested,
  earlier — R1738, N:city_and_people, ARCHIBAB 4 p. 265). **Their observance in 1740 is
  unattested.** The game holds them on the day listed (invented day).
- **Documented events** happen on the next playable day after their tablet's date
  (days 1, 8, 15 and 22 are the playable days, game days 1–4; operator ruling, stated
  to the player in `codex.calendar_simplified`).
- **Rumours** are listed by id; their text is in `events.md`. The foreshadowing of
  the ending is tied to the months. **The ending's window and its exact day are
  engine-only and never shown.**

## Year names

| Id | Used on tablets | Formula (sense) | Evidence |
|---|---|---|---|
| `yearname.si10` | From the reconquest (15/VIII/Si 10) to the end of month XII of Si 10 | "Year in which Samsu-iluna the king smote with weapons the troops of Idamaraṣ (variant: Eshnunna), Emutbal, Uruk and Isin" | attested — R1740 (CDLI, Samsu-iluna year names) |
| `yearname.si11` | Month I of Si 11 to month XII of Si 11 | "Year in which Samsu-iluna the king destroyed the city walls of Ur and Uruk" (a copy reading "Larsa" is "almost surely a scribal error") | attested — R1740 |
| `yearname.si12` | From month I of Si 12 | "Year in which Samsu-iluna the king [defeated] the lands which had again become hostile ... the troops of Sumer and Akkad" (sense only; wording not given) | attested in sense — R1740 |
| `yearname.rimsin2_lugal` | On old tablets only: 15/III–1/XII of the rebel year (Si 9 = 1741) | "Year of Rim-Sin, king" (written "Rim-Sin LUGAL") | attested — R1738 (ARCHIBAB 4 p. 79) |
| `yearname.rimsin2_ekishnugal` | On old tablets only: 10/III–30/XII of the rebel year | "Year in which Rim-Sin laid the foundations in the Ekišnugal" (the Ekišnugal formula, naming foundation work in Nanna's temple; É.MUD.KUR.RA in the formula as the notes give it) | attested — R1738, R1740 |
| `yearname.iluni_1` | On one old tablet only: 6/XI/Si 8 | "Iluni year 1" | attested — R1740, R1738 |
| `yearname.si8` | Old tablets of Si 8 dated before the revolt (to 13/XI/Si 8) | Samsu-iluna's year 8 name (sense not given in the reports; shown as "Year 8 of Samsu-iluna") | attested existence — R1740 |
| `yearname.si2` | Old tablets of Si 2 | Samsu-iluna's year 2 name (sense not given in the reports; shown as "Year 2 of Samsu-iluna") | attested existence — R1740 |
| `yearname.si4` | Old tablets of Si 4 | Shown as "Year 4 of Samsu-iluna" (sense not given in the reports) | attested existence — R1740 |
| `yearname.si5` | Old tablets of Si 5 | The year Samsu-iluna gave a throne to Nanna at Ur (the king came in person) | attested — R1738 (ARCHIBAB 4 pp. 77–78) |
| `yearname.si6` | Old tablets of Si 6 | Shown as "Year 6 of Samsu-iluna" (sense not given in the reports) | attested existence — R1740 |
| `yearname.si7` | Old tablets of Si 7 | Shown as "Year 7 of Samsu-iluna" (sense not given in the reports) | attested existence — R1740 |
| `yearname.si9` | Babylonian tablets of Si 9 (not used at Ur, which dated by the rebel that year) | The year of the Kassite troops (a defeat of the Kassites) | attested — R1738 (year-9 name) |

Tablets written in-game use the year name current on that day. Tablets in old
archives (the protagonist's, Ili-ippalsam's, Sîn-muštal's) may bear the rebel
formulas, "Iluni year 1", or Samsu-iluna's earlier years.

## Festival table

| Id | Month | Rite | Day in game (invented) | Where | Evidence |
|---|---|---|---|---|---|
| `rite.akitu_harvest` | I | Akītu of the harvest, for Nanna | 8 | `place.ziggurat_terrace`, `place.nanna_great_court` | attested, earlier, in the Sumerian festival records as Á.KI.TI ŠE.KIN.KU₅ |
| `rite.first_fruits` | I | First fruits, when Nanna eats the new barley | 1 | `place.nanna_great_court` | attested, earlier, in the Sumerian festival records as NESAG KÚ, "first fruits eaten by Nanna" |
| `rite.usag_ningal` | I | Ú.SAG of Ningal, the laments in the high grass | 15 | `place.ningal_temple`, `place.temple_date_grove` | attested, earlier |
| `rite.procession_eridu` | I | Procession to Eridu | 15 | leaves by `place.great_gate` | attested, earlier, in the Sumerian festival records as KASKAL ERIDU |
| `rite.great_lamentation_i` | I | Great lamentation, circling the city | 22 | all districts | attested, earlier |
| `rite.elunum_ningal` | II | Elūnum of Ningal | 15 | `place.ningal_temple` | attested, earlier |
| `rite.great_lamentation_iv` | IV | Great lamentation, when birds are given to Nanna | 15 | `place.nanna_great_court` | attested, earlier, in the Sumerian festival records as "birds eaten by Nanna" |
| `rite.ninazu_priestesses` | VI | Festival of Ninazu for the dead en-priestesses | 15 | `place.en_cemetery`, `place.sheepfold` | attested, earlier, in the Sumerian festival records with a sheepfold rite of Ningal |
| `rite.akitu_sowing` | VII | Akītu of the sowing, with the great lamentation | 8 | `place.ziggurat_terrace` | attested, earlier, in the Sumerian festival records as Á.KI.TI ŠU.NUMUN.A |
| `rite.boat_of_light` | VII | Festival of the boat of light, Nanna's boat | 15 | canal, `place.boat_landing` | attested, earlier, in the Sumerian festival records as MÁ NU.RU |
| `rite.shuessa` | IX | Festival of ŠU.EŠ.SA | 15 | `place.nanna_great_court` | attested name, earlier, in the Sumerian festival records; what was done at it is not known |
| `rite.ezem_mah` | X | EZEM MAH, the sublime festival | 15 | `place.ziggurat_terrace`, `place.nanna_great_court` | attested, earlier |
| `rite.new_moon` | every month | New-moon offerings to Nanna | 1 | `place.family_house`, chapels | invented, on the moon god's cult, kept in households and the temple |
| `rite.full_moon` | every month | Full-moon offerings | 15 | chapels | invented |

Because month VII falls before the game starts, the sowing akītu and the boat of
light occur only in month VII of Si 11.

---

## Machine data

Rendered into `months.json`, `rites.json` and `year_names.json` (engine §§3.5–3.6).
Every month row of the game uses the values for its month number below; `rain_bp`
is the chance of rain on a day (engine §5.3; invented, shaped on R1740's "rains in
winter"). Festival days are game days (1 = written day 1, 2 = day 8, 3 = day 15,
4 = day 22). `rite.new_moon` (day 1) and `rite.full_moon` (day 3) apply in every month
and are not repeated in the table. Months VIII–XII occur twice (Si 10 and Si 11) and
I–III twice (Si 11 and Si 12) with the same values; documented events stay with the
dated month in the sections below.

| Month | `season` | `tags` (client §2.7) | `rain_bp` | Flags | Festivals (rite @ game day) |
|---|---|---|---|---|---|
| VIII | autumn | sowing, first-rains | 1500 | — | — |
| IX | winter | rains, mud, cold | 3000 | cold | `rite.shuessa` @ 3 |
| X | winter | rains, mud, cold | 3500 | cold | `rite.ezem_mah` @ 3 |
| XI | winter | rains, green | 3000 | cold | — |
| XII | winter | rains, green | 2500 | — | — |
| I | spring | flood, gold | 1500 | flood | `rite.first_fruits` @ 1, `rite.akitu_harvest` @ 2, `rite.usag_ningal` @ 3, `rite.procession_eridu` @ 3, `rite.great_lamentation_i` @ 4 |
| II | spring | flood, harvest | 800 | flood | `rite.elunum_ningal` @ 3 |
| III | summer | stubble, heat | 200 | hot | — |
| IV | summer | dust, glare | 0 | hot, dust | `rite.great_lamentation_iv` @ 3 |
| V | summer | dust, glare | 0 | hot, dust | — |
| VI | summer | dust, glare | 0 | hot, dust | `rite.ninazu_priestesses` @ 3 |
| VII | autumn | date-harvest | 200 | hot | `rite.akitu_sowing` @ 2, `rite.boat_of_light` @ 3 |

Rites (`rites.json`): `closes` is empty for every rite. `public` is true for every
rite of the festival table and false for `rite.new_moon` and `rite.full_moon`, the
monthly offerings kept at home and in the chapels: on the day of a public festival
the places marked closed on festivals in `places.md` (Machine data) are closed; the
moon offerings close nothing (otherwise the elders, who sit on days 1 and 15, would
never sit). The
lamentations (`rite.great_lamentation_i`, `rite.great_lamentation_iv`) are attended
from any district. A month's `farm_work` and `weather_text` are its section's "Farm
work" and "Weather" rows (`weather` is the object built from the table above); `documented` is its "Documented events" row split into
entries with their day, mark and source; the entries about the abandonment and its
aftermath (months I–III of Si 12) have `spoiler: true`. The player never reads the
"Documented events" row, which is the evidence: each entry's `text` is the matching part of
the month's **"Heard in the city"** row (parts separated by " / ", one per entry, in order),
the line a person in Ur would hear or see on that day. A month with non-spoiler entries must
have that row with exactly as many parts. Spoiler entries keep their documented text, which
only the epilogue's record shows. Evidence marks in parentheses are dropped from the
"Farm work" and "Weather" rows.

## The months

### `month.si10_08` — Month VIII of Samsu-iluna 10

| Field | Value |
|---|---|
| Name | APIN.DU₈.A ("the plough is loosed"; conventional, unverified for Ur); later Babylonian Araḫsamnu |
| Julian | about October–November 1740 |
| Season | Autumn; sowing; the start of the rains |
| Weather | Daytime heat easing; first rains turn the lanes to mud; cold north winds begin at night (inferred — R1740) |
| Farm work | Ploughing and barley sowing; reed-cutting in the marshes; the date harvest just past (inferred — R1740) |
| River | Low; boats ground on bars; the canal at the sluice is shallow |
| Foods | New dates, dried fish, barley bread, onions; beer from the new dates |
| Rites | `rite.new_moon` (1), `rite.full_moon` (15) |
| Documented events | **15/VIII**: first tablet at Ur dated by Samsu-iluna since 13/XI/Si 8, a house rental (attested — R1740, ARCHIBAB 4 p. 79). Month unknown in Si 10: Samsu-iluna orders the walls of Ur and Uruk destroyed, "but did not touch the dwellings" (attested via the year-11 name). |
| Heard in the city | At the scribes' booths a house is let, and the tablet is dated by the name of Samsu-iluna. "The first in two years," the scribe says. / Word has come from the palace: the king has ordered the walls of Ur and Uruk thrown down, but the houses are not to be touched. |
| Game events (invented) | Day 1: the protagonist reaches the toll station (`protagonist.md`). Day 8: soldiers begin pulling down the parapets of the great gate. Day 15: the first Babylonian-dated rental is written in the old quarter; the scribe is Awīl-ilim. Day 22: Abisum's house still shut. |
| Rumours | `rumour.sin_mustal_chains`, `rumour.wall_order`, `rumour.edict_coming`, `rumour.rebel_list` |
| Year name | `yearname.si10` |

### `month.si10_09` — Month IX of Samsu-iluna 10

| Field | Value |
|---|---|
| Name | GAN.GAN.È (conventional, unverified); later Kislīmu |
| Julian | about November–December 1740 |
| Season | Early winter |
| Weather | Rain on two or three days; mud; cold mornings; a sandstorm before the rain (invented detail) |
| Farm work | Sowing finishes; first irrigation of the young barley |
| River | Beginning to rise slowly |
| Foods | Dates, fish (the winter catch begins), lentils (invented), bread, beer |
| Rites | `rite.shuessa` (15) |
| Documented events | None at Ur. |
| Game events (invented) | The gate towers are half down; baked bricks pile up at the mason's yard and go cheap. Roofs leak: houses not re-matted before the rains begin to suffer damage (engine). |
| Rumours | `rumour.uruk_empty`, `rumour.gate_doors`, `rumour.brick_robbers` |
| Year name | `yearname.si10` |

### `month.si10_10` — Month X of Samsu-iluna 10

| Field | Value |
|---|---|
| Name | AB.È (conventional, unverified); later Ṭebētu |
| Julian | about December 1740 – January 1739 |
| Season | Winter |
| Weather | The coldest month; nights near freezing; the wettest stretch (inferred) |
| Farm work | Irrigation; canal clearing by corvée |
| River | Rising |
| Foods | Stored barley, dates, fish, onions; fattened sheep for the festival |
| Rites | `rite.ezem_mah` (15) |
| Documented events | **10/X** (game: day 15): Ili-ippalsam leases his house for a year to Šumi-kum (UET 5 202); Abisum's archive resumes this month (attested — R1740, R1738). |
| Heard in the city | Ili-ippalsam has let his house to Šumi-kum for a year, and the tablet is sealed. Down by the quay, Abisum's scribes are at work again. |
| Game events (invented) | Abisum's house opens to petitioners (day 1). The demolition of the gate is declared finished (day 22). |
| Rumours | `rumour.abisum_list`, `rumour.houses_confiscated`, `rumour.nippur_selling` |
| Year name | `yearname.si10` |

### `month.si10_11` — Month XI of Samsu-iluna 10

| Field | Value |
|---|---|
| Name | ZÍZ.A (conventional, unverified); later Šabāṭu |
| Julian | about January–February 1739 |
| Season | Winter |
| Weather | Cold wind; occasional rain; clear nights |
| Farm work | Irrigation; weeding; lambing begins |
| River | Rising steadily |
| Foods | Stored grain, dried fish, the last dates, milk returning |
| Rites | `rite.new_moon`, `rite.full_moon` |
| Documented events | None at Ur. |
| Game events (invented) | The palace's demand for old arrears reaches the merchants (Ipiq-Marduk announces it at the House of the Quay, day 8). |
| Rumours | `rumour.arrears_babylon`, `rumour.kassites`, `rumour.sin_mustal_eshnunna` |
| Year name | `yearname.si10` |

### `month.si10_12` — Month XII of Samsu-iluna 10

| Field | Value |
|---|---|
| Name | ŠE.KIN.KU₅ ("the barley is cut"; conventional, unverified); later Addaru |
| Julian | about February–March 1739 |
| Season | Late winter |
| Weather | Mild days; spring winds; a late rain |
| Farm work | Shearing of the temple flocks (attested — R1738); barley heading |
| River | High and rising; low fields damp |
| Foods | Lamb, milk, cheese, onions, leeks |
| Rites | `rite.new_moon`, `rite.full_moon` |
| Documented events | **30/XII** (game: day 22): a prebend-rent account closes the year (Sîn-išmeni) (attested — R1740, ARCHIBAB 4 pp. 79–83). |
| Heard in the city | Sîn-išmeni closes his accounts for the year's prebend rents. |
| Game events (invented) | Wool goes cheap after shearing. Prebend-holders settle accounts at the Ganunmah. |
| Rumours | `rumour.prebends_review`, `rumour.wet_nurse_child` |
| Year name | `yearname.si10` |

### `month.si11_01` — Month I of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | BÁR.ZÀ.GAR (attested at Ur in the festival receipts, earlier); later Nisannu |
| Julian | about March–April 1739 |
| Season | Spring; the harvest begins |
| Weather | Warm days; the last rains; flies |
| Farm work | Barley harvest begins; threshing; oxen hired out |
| River | Near its height; the canal full |
| Foods | First fruits; new barley; fresh fish; milk and ghee |
| Rites | `rite.first_fruits` (1), `rite.akitu_harvest` (8), `rite.usag_ningal` (15), `rite.procession_eridu` (15), `rite.great_lamentation_i` (22) |
| Documented events | **1/I**: a hiring contract (attested — R1740). **9/I** (game: day 15): two oxen of Balmunamhe entrusted to Ištar-ili to grow sesame (YOS 12 334; attested — R1738). |
| Heard in the city | The first hiring contract of the new year is sealed at the scribes' booths. / Balmunamhe hands two of his oxen to Ištar-ili, to plough a field for sesame. |
| Game events (invented) | Barley price drops to the harvest level (`goods.md`). The new year name (`yearname.si11`) is proclaimed: from day 1 the walls' destruction is the name of the year. |
| Rumours | `rumour.year_name_walls`, `rumour.harvest_good` |
| Year name | `yearname.si11` |

### `month.si11_02` — Month II of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | GU₄.SI.SÁ (conventional, unverified); later Ayyaru |
| Julian | about April–May 1739 |
| Season | Spring; harvest |
| Weather | Hot afternoons; dust |
| Farm work | Harvest and threshing; sesame sowing prepared |
| River | At its height; a dyke breach is possible (invented event `event.dyke_breach`) |
| Foods | New barley, beer, fresh fish |
| Rites | `rite.elunum_ningal` (15) |
| Documented events | **29/II** (game: day 22): a sesame field leased "in partnership", sealed by E-igidubi-isilim (YOS 12 543); Abisum's archive ends this month (attested — R1740, R1738). |
| Heard in the city | E-igidubi-isilim seals the lease of a sesame field held in partnership. At Abisum's house by the quay the scribes have stopped writing. |
| Game events (invented) | Squatters from Uruk move into the shut villa. |
| Rumours | `rumour.abisum_recalled`, `rumour.uruk_squatters` |
| Year name | `yearname.si11` |

### `month.si11_03` — Month III of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | SIG₄.GA ("brick month"; conventional, unverified); later Simānu |
| Julian | about May–June 1739 |
| Season | Early summer; end of harvest; brick-making |
| Weather | Hot; dry from now to autumn |
| Farm work | Harvest ends; brick-making season; sesame sown |
| River | Falling |
| Foods | Barley plentiful; vegetables from the canal plots |
| Rites | `rite.new_moon`, `rite.full_moon` |
| Documented events | None at Ur. |
| Game events (invented) | The mason's yard hires for rebuilding houses damaged in the winter. |
| Rumours | `rumour.corvee_karra_utu` |
| Year name | `yearname.si11` |

### `month.si11_04` — Month IV of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | ŠU.NUMUN.A (attested at Ur in Si 11, UET 5 268; catalogue month IV, edition month V); later Duʾūzu |
| Julian | about June–July 1739 |
| Season | Summer |
| Weather | Very hot, too hot to work at midday; hot wind |
| Farm work | Sesame tended; fields fallow after harvest; canal maintenance |
| River | Low and falling |
| Foods | Stored barley, onions, fish; beer drunk at night |
| Rites | `rite.great_lamentation_iv` (15) |
| Documented events | **19/IV(V)** (game: day 22): the chief mason Ibbi-Ilabrat sues Sîn-liwwir because nobody does the corvée owed by Sîn-nādin-aplim, Sîn-liwwir and Šumma-ilum at Karra-Utu; a debtor offers to "hire a labourer among the *rēdûm* soldiers" (UET 5 268; attested — R1738). |
| Heard in the city | At the court the chief mason Ibbi-Ilabrat sues Sîn-liwwir: nobody has done the work owed at Karra-Utu by Sîn-nādin-aplim, Sîn-liwwir and Šumma-ilum. One of them offers to hire a soldier to dig in his place. |
| Game events (invented) | Demobilised soldiers start work at the mason's yard. |
| Rumours | `rumour.soldiers_unpaid` |
| Year name | `yearname.si11` |

### `month.si11_05` — Month V of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | NE.NE.GAR (conventional, unverified); later Abu |
| Julian | about July–August 1739 |
| Season | High summer |
| Weather | Hottest month; dust storms |
| Farm work | Sesame harvest begins; dates ripening |
| River | Lowest |
| Foods | Melons and cucumbers from canal plots (invented), dried fish, beer |
| Rites | `rite.new_moon`, `rite.full_moon` |
| Documented events | None at Ur. |
| Game events (invented) | Water at the sluice is short; the canal-keeper takes barley to open it. |
| Rumours | `rumour.water_failing` |
| Year name | `yearname.si11` |

### `month.si11_06` — Month VI of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | KIN.ᵈINANNA (conventional, unverified); later Ulūlu |
| Julian | about August–September 1739 |
| Season | Late summer; date harvest |
| Weather | Hot; nights cooling |
| Farm work | Date harvest; sesame harvest ends; oil pressing |
| River | Low |
| Foods | Fresh dates, new sesame oil |
| Rites | `rite.ninazu_priestesses` (15) |
| Documented events | None at Ur. |
| Game events (invented) | Barley price rises to the winter level from day 1 (`goods.md`). |
| Rumours | `rumour.en_priestess_ghosts` |
| Year name | `yearname.si11` |

### `month.si11_07` — Month VII of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | DU₆.KÙ (attested at Ur in the festival receipts, earlier); later Tašrītu |
| Julian | about September–October 1739 |
| Season | Autumn |
| Weather | Heat breaking |
| Farm work | Ploughing begins |
| River | Low |
| Foods | Dates, new beer, sheep |
| Rites | `rite.akitu_sowing` (8), `rite.boat_of_light` (15) |
| Documented events | None at Ur. |
| Game events (invented) | Nanna's boat goes out on the canal; prebend shares in the procession are sold. |
| Rumours | `rumour.nippur_redemptions` |
| Year name | `yearname.si11` |

### `month.si11_08` — Month VIII of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | APIN.DU₈.A (conventional, unverified) |
| Julian | about October–November 1739 |
| Season | Autumn; sowing |
| Weather | First rains |
| Farm work | Barley sowing; reed-cutting |
| River | Low |
| Foods | Dates, fish, bread |
| Rites | `rite.new_moon`, `rite.full_moon` |
| Documented events | At Nippur, redemptions of property cluster in months VIII–IX of Si 11; Attâ buys prebends "taking advantage of the panic selling" (attested elsewhere — R1740, Moore 2020). |
| Heard in the city | A boatman from Nippur says people there are buying back the fields and houses they sold, and that a man called Attâ is buying up prebends cheap from people in a panic. |
| Game events (invented) | A year since the reconquest; Šumi-kum's lease falls due for renewal (day 15 of month X). |
| Rumours | `rumour.nippur_redemptions`, `rumour.families_moving_north` |
| Year name | `yearname.si11` |

### `month.si11_09` — Month IX of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | GAN.GAN.È (conventional, unverified) |
| Julian | about November–December 1739 |
| Season | Early winter |
| Weather | Rain and mud |
| Farm work | Sowing ends; irrigation |
| River | Beginning to rise |
| Foods | Winter fish, dates, bread |
| Rites | `rite.shuessa` (15) |
| Documented events | None at Ur. |
| Game events (invented) | One of Balmunamhe's oxen dies (Ištar-ili's secret). |
| Rumours | `rumour.vaults_dug`, `rumour.kisurra` |
| Year name | `yearname.si11` |

### `month.si11_10` — Month X of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | AB.È (conventional, unverified) |
| Julian | about December 1739 – January 1738 |
| Season | Winter |
| Weather | Cold, wet |
| Farm work | Irrigation; canal corvée |
| River | Rising |
| Foods | Stored barley, fattened sheep |
| Rites | `rite.ezem_mah` (15) |
| Documented events | None at Ur. |
| Game events (invented) | Fewer people at the festival than last year. |
| Rumours | `rumour.renewed_revolt`, `rumour.babylon_troops` |
| Year name | `yearname.si11` |

### `month.si11_11` — Month XI of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | ZÍZ.A (conventional, unverified) |
| Julian | about January–February 1738 |
| Season | Winter |
| Weather | Cold wind |
| Farm work | Irrigation; lambing |
| River | Rising |
| Foods | Stored grain, dried fish |
| Rites | `rite.new_moon`, `rite.full_moon` |
| Documented events | None at Ur. |
| Game events (invented) | House prices in the old quarter fall; two families sell rooms. |
| Rumours | `rumour.sell_rooms`, `rumour.sealand` |
| Year name | `yearname.si11` |

### `month.si11_12` — Month XII of Samsu-iluna 11

| Field | Value |
|---|---|
| Name | ŠE.KIN.KU₅ (conventional, unverified) |
| Julian | about February–March 1738 |
| Season | Late winter |
| Weather | Spring winds |
| Farm work | Shearing (attested — R1738) |
| River | High |
| Foods | Lamb, milk, cheese |
| Rites | `rite.new_moon`, `rite.full_moon` |
| Documented events | **11/XII and 30/XII** (game: days 15 and 22): lease and later division of "the journey of a divine symbol" among Ba'amu, Sinni, Sîn-išmeni and Lipit-Eštar, with repayment to the sons of Ṣilli-Adad (YOS 12 354, 356; attested — R1738, R1740). |
| Heard in the city | Ba'amu, Sinni, Sîn-išmeni and Lipit-Eštar take a lease on the journey of a divine symbol, the income of carrying the god's emblem in procession, and pay back the sons of Ṣilli-Adad. |
| Game events (invented) | People bury silver in their family vaults. |
| Rumours | `rumour.vaults_dug`, `rumour.families_moving_north`, `rumour.renewed_revolt` |
| Year name | `yearname.si11` |

### `month.si12_01` — Month I of Samsu-iluna 12

| Field | Value |
|---|---|
| Name | BÁR.ZÀ.GAR |
| Julian | about March–April 1738 |
| Season | Spring; harvest |
| Weather | Warm; last rains |
| Farm work | Barley harvest begins; threshing |
| River | High |
| Foods | First fruits |
| Rites | Those of month I (listed above). In the game they happen with fewer people. |
| Documented events | Early Si 12: "a new revolt broke out ... part of the inhabitants chose exile"; houses abandoned "without their having time to take much" (attested — R1740, Charpin). The exact month is not known. |
| Game events | **Engine-only**: the ending window opens. Nothing on the calendar announces it. |
| Rumours | `rumour.renewed_revolt`, `rumour.babylon_troops`, `rumour.road_north_open` |
| Year name | `yearname.si12` |

### `month.si12_02` — Month II of Samsu-iluna 12

| Field | Value |
|---|---|
| Name | GU₄.SI.SÁ (conventional, unverified) |
| Julian | about April–May 1738 |
| Season | Spring |
| Weather | Hot afternoons |
| Farm work | Harvest |
| River | At its height |
| Foods | New barley |
| Rites | `rite.elunum_ningal` (15) |
| Documented events | None. |
| Game events | **Engine-only**: the ending window closes at the end of this month (engine §15: day 68 + 0–7). |
| Rumours | as month I |
| Year name | `yearname.si12` |

### `month.si12_03` — Month III of Samsu-iluna 12

| Field | Value |
|---|---|
| Name | SIG₄.GA (conventional, unverified) |
| Julian | about May–June 1738 |
| Season | Early summer |
| Weather | Hot |
| Farm work | Harvest ends; brick-making season |
| River | Falling |
| Foods | — |
| Rites | — |
| Documented events | After the abandonment, looters rob family vaults; Abisum's vault was "pillaged immediately after the house was abandoned"; No. 7 Quiet Street was "destroyed suddenly by fire, in year 12" (attested — R1740). The last dated Ur text is the Ningal temple's duty rota of 3/VIII/Si 12, months later (attested — R1740). |
| Game events | Normally unreachable: the ending falls before or in month II. Listed so the epilogue can draw on it. |
| Rumours | — |
| Year name | `yearname.si12` |
