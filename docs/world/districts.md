# Districts

Ur in late 1740 is a densely built oval of about 1,200 × 800 m (about 60 ha) inside
a city wall, with a broad waterway outside the wall, fields, groves and suburbs
beyond, and the ziggurat over everything (attested — R1740: Einwag, Otto &
Fassbinder 2023; Van De Mieroop 1992). Only about 1 ha of its housing has ever been
excavated (attested — R1738). The game shows six districts. Each is a
**composite**: its street pattern is modelled on an excavated area where one exists,
and everything else is placement or invention. The codex entry `codex.map_composite`
says so to the player.

## How the districts fit together

| Id | Name shown to the player | What it is | Modelled on | Evidence |
|---|---|---|---|---|
| `district.karum` | **The Quay** | The harbour and merchants' quarter outside the walls, across the canal from the great gate | Texts only: land "of the kārum" contrasted with land "of the inside of the city"; repayments "at the quay of Ur" | attested (kārum outside the upper town) — R1738 (ARCHIBAB 4, pp. 388, 411–413); layout invented |
| `district.rampart` | **The Broken Wall** | The east stretch of the slighted wall, the great gate, the Ningišzida and Enki temples on the defences | Ur-Nammu's rampart (25–34 m wide); a keeper "of the great gate of Ur" (1760); Enki temple on the south-east rampart | attested (rampart, gatekeeper, Enki and Ningišzida temples) — R1740, R1738 (UE VII pp. 1–9; ARCHIBAB 4 p. 460); gate position inferred (Van De Mieroop) |
| `district.old_quarter` | **The Old Quarter** | Crowded lanes south of the precinct: houses rich and poor, corner chapels, booths, a cook-shop, a school, Abisum's house | Woolley's AH site, a composite plan of about 1820–1763 | attested (AH layout and features) — R1740, R1738 (UE VII pp. 13–33); names invented except the street of Amurrum |
| `district.clergy_quarter` | **The Priests' Quarter** | Houses of temple families south-west of the precinct, including the purification priests' house with its school texts | Woolley's EM site (about 15 houses, three streets) | attested — R1738 (Charpin 2017–18 pp. 196–199); names invented |
| `district.precinct` | **The Precinct of Nanna** | The ziggurat terrace, the Dublamah, the gate of Nanna, the Gipar with the Ningal temple, court C7 and the walled en-cemetery, the Ganunmah, the Ningublaga and Inanna temples | Woolley's plans of the Gipar and terrace; temples known only from texts are placed | attested (buildings) — R1740, R1738; placement of text-only temples invented |
| `district.fields` | **The Fields and Groves** | The low southern quarter with its villas, the slighted southern rampart, and outside it the canal, date groves, threshing floor, sesame field, reed marsh and fold | The 2017–19 southern quarter (wide street, villas with yards, the Sîn-nādā house); Woolley's palm groves "not far from the city's gates" | attested (southern quarter, villas, groves) — R1740 (Otto 2023; Otto & Einwag 2024; UE VII pp. 9–10); layout invented |

The city's points of the compass are fixed as follows (all **inferred** or
**invented**, see `README.md` open question 1): the precinct in the north of the
oval; the old quarter south of it; the priests' quarter to its south-west; the
great gate in the east wall, with the quay across the canal beyond it; the southern
quarter and the fields to the south. Walking south means walking downhill into wider
streets (inferred — R1740: the old core stood metres higher than the planned southern
quarter).

### Exit links

Each map marks its exits with digits on its edge. An exit leads to the paired exit
of the neighbouring district; the player arrives on that exit's tile.

| From | Exit | At | To | Exit | At | What the way is |
|---|---|---|---|---|---|---|
| `district.karum` | 1 | (0, 12) | `district.rampart` | 1 | (39, 11) | The bridge over the canal to the great gate |
| `district.karum` | 2 | (6, 27) | `district.fields` | 1 | (39, 20) | The canal-bank path south along the quay |
| `district.rampart` | 2 | (0, 11) | `district.old_quarter` | 1 | (39, 11) | The gate road west, becoming the street of Amurrum |
| `district.rampart` | 3 | (33, 27) | `district.fields` | 2 | (39, 11) | The towpath along the wall foot, round the south-east corner |
| `district.old_quarter` | 2 | (0, 8) | `district.clergy_quarter` | 1 | (39, 8) | The lane west into the priests' quarter |
| `district.old_quarter` | 3 | (18, 0) | `district.precinct` | 2 | (22, 27) | The lane north up to the precinct |
| `district.old_quarter` | 4 | (18, 27) | `district.fields` | 3 | (15, 0) | The lane south, downhill to the southern quarter |
| `district.clergy_quarter` | 2 | (30, 0) | `district.precinct` | 1 | (0, 14) | The street climbing north-east to the processional way |

The edge of every map is impassable except at its exit digits; streets that run to
the edge are understood to continue into parts of the city the game does not show.

## Shared map legend

One character is one tile, about 2.5–3 m across, the width of a residential lane
(attested — R1740: streets "about 2.5–3 m wide"). Upper-case letters mark places
(listed in `places.md`); digits mark exits.

| Char | Tile id | Meaning | Walk | Evidence for the feature |
|---|---|---|---|---|
| `#` | `wall` | City wall still standing (baked brick on the rampart) or a gate tower | `no` | attested wall; standing parts inferred — R1740 |
| `%` | `rampart` | Rampart earth: the raw bank of Ur-Nammu's mudbrick rampart | `slow` | attested — R1740 (UE VII p. 1) |
| `:` | `rubble` | Rubble: broken brick, breach debris, the demolished wall's line | `slow` | inferred — R1740 ("heaps of broken brick") |
| `.` | `street` | Street of trodden earth (mud in the rains) | `yes` | attested — R1740 (UE VII pp. 15–17) |
| `,` | `alley` | Alley, blind lane or private passage | `yes` | attested — R1740 ("blind alleys and private passages") |
| `=` | `house_wall` | House wall: mudbrick on baked-brick footings, blank to the street | `no` | attested — R1740 (UE VII pp. 17–18) |
| `+` | `door` | Door (wooden door on a pivot, or a reed door inside) | `yes` | attested — R1740 (UE VII pp. 21–22) |
| `_` | `courtyard` | Courtyard or paved yard open to the sky | `yes` | attested — R1740 |
| `-` | `roof` | Roofed room (house interior) | `inside` | attested — R1740 |
| `~` | `water` | Water: canal, moat or river | `no` | attested waterway — R1740 (magnetometry) |
| `&` | `quay` | Quay edge with landing steps | `yes` | inferred — R1738 (kārum, "repaid at the quay") |
| `]` | `bridge` | Bridge or plank crossing | `yes` | inferred — R1738 (Van De Mieroop: "a gate in the eastern wall with a bridge") |
| `"` | `field` | Field, ploughed or sown | `slow` | attested — R1740 (UE VII p. 10) |
| `^` | `palm` | Date palm (grove) | `yes` | attested — R1740 ("palm-groves not far from the city's gates") |
| `;` | `reed` | Reeds, marsh edge | `slow` | attested — R1740 (reed-cutting; marshes) |
| `*` | `shrine` | Shrine, altar or cult niche | `no` | attested — R1740 (wayside chapels; Gipar altar) |
| `$` | `temple_wall` | Temple wall (buttressed baked brick), or the solid mass of the ziggurat | `no` | attested — R1740 (UE VII p. 1) |
| `'` | `temple_court` | Temple court: brick or bitumen-coated pavement | `yes` | attested — R1740 (UE VII pp. 54–55) |
| `!` | `stela` | Stela, stela base or brick pedestal | `no` | attested — R1740 (court C7; the "Carfax" pedestal) |
| `0` | `well` | Well | `beside` | attested — R1740 ("public wells"; Gipar kitchen well) |
| `@` | `oven` | Oven or furnace (bread oven, kiln, smith's furnace) | `no` | attested — R1740 (beehive ovens; coppersmith's furnaces) |
| `[` | `stall` | Market stall or lock-up booth | `beside` | attested — R1740 ("lock-up booths ... closed at night") |
| ` ` | `open` | Open ground, waste or yard | `yes` | invented |
| `A`–`K` | — | A place; see `places.md`. Drawn as the tile it stands on: `courtyard` (or `roof` for a roofed room) inside a building, `street` for an open place | `yes` | — |
| `1`–`4` | — | District exit. Drawn as `street` with a path marker (as `quay` for a boat exit) | `yes` | — |

**Placement rule for places.** A place in a building has its letter on the room or
court tile just inside its door, and that door (`+`) is orthogonally next to the
letter and opens onto a street, alley, court or open ground. An open place (a market,
a landing, a field) has its letter on a walkable tile. Every place has been checked to
be reachable from every exit of its district.

---

## `district.karum` — The Quay

**What it is.** The harbour quarter outside the walls where boats tie up, goods are
landed and weighed, tolls are taken and merchants meet. Loans at Ur were made
repayable "at the quay of Ur", four of them "at the market rate" (attested — R1738,
ARCHIBAB 4 p. 388). Land "of the kārum" is contrasted with land "of the inside of
the city", a "house of the kārum" is leased, and the en-priestess Enanedu once gave
land "inside the orchard of the kārum" (attested — R1738, ARCHIBAB 4 pp. 411–413).
Oppenheim and Barrelet saw it as the residence of foreign traders; that is
interpretation (attested as a view — R1740). It lay beyond the wall that came down
in 1740 (inferred — R1738). Its layout, buildings and position east of the canal are
**invented**.

**Look and sound (invented, from attested materials).** A brick quay with steps
down to brown water; reed-bundle boats and plank boats of 10–60 *kurru* (attested
boat sizes — R1740, Weszeli); porters with tumplines; a booth row; the smell of fish
and bitumen; a toll officer's table under a reed awning; reed huts of people from
Uruk to the north-east; palms behind.

**Streets.** The **Quay Road** (invented) runs north–south along the landing; the
**Gate Road** (invented) runs east from the bridge; the **Lane of the Assembly**
(invented) runs north between the assembly house and Sîn-muštal's sealed house; a
**Bank Path** (invented) runs south through the palms.

```
~~~~;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;
~~~~;...=========== .==========,;;;;;;;;
~~~~&...=---------= .=--------=,===;===;
~~~~&...+B--____--= .=---____-=,=-=;=-=;
~~~~&...=---____--= .+G--____-=,=+=;=+=;
~~~~&...=---------= .=--------=,,,K,,,,,
~~~~&...=========== .==========,===;===;
~~~~&...            .          ,=-=;=-=;
~~~~&...============.==========,=+=;=+=;
~~~~&...=----==@---=.+D-------=,        
~~~~&...+A---==--C-=.=--------=,        
~~~~&...=========+==.==========,        
1]]]&...............................    
~~~~&...............................0   
~~~~&...[..[^^==+===^^===+=====^^^^^^^^^
~~~~&...[..[^^=-H--=^^=--I----=^^^^^^^^^
~~~~E...[..[^^=----=^^=-______=^^^^^^^^^
~~~~&...[..[^^=----=^^=-______=^^^^^^^^^
~~~~&...[F.[^^=----=^^=-______=^^^^^^^^^
~~~~&...[..[^^======^^=========^^^^^^^^^
~~~~&...[..[^^^^^^^^^^^^^^^^^^^^^^^^^^^^
~~~~&...[..[^^^^^^^^^^^^^^^^^^^^^^^^^^^^
~~~~&,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,;;;
~~~~&...^^^^"""""""""""^^^^^^^^^^^^^^;;;
~~~~J...^^^^"""""""""""^^^^^^^^^^^^^^;;;
~~~~&...^^^^"""""""""""^^^^^^^^^^^^^^;;;
~~~~;...^^^^"""""""""""^^^^^^^^^^^^^^;;;
~~~~;.2.^^^^^^^^^^^^^^^^^^^^^^^^^^^^^;;;
```

| Letter | Place | Letter at | Door at |
|---|---|---|---|
| A | `place.toll_station` | (9, 10) | (8, 10) |
| B | `place.merchants_assembly` | (9, 3) | (8, 3) |
| C | `place.tavern_reed_boat` | (17, 10) | (17, 11) |
| D | `place.house_of_sin_remeni_rival` | (22, 9) | (21, 9) |
| E | `place.boat_landing` | (4, 16) | open |
| F | `place.quay_market` | (9, 18) | open |
| G | `place.house_of_sin_mustal` | (22, 4) | (21, 4) |
| H | `place.quay_storehouse` | (16, 15) | (16, 14) |
| I | `place.donkey_yard` | (25, 15) | (25, 14) |
| J | `place.fish_landing` | (4, 24) | open |
| K | `place.uruk_huts` | (34, 5) | open |

Unlettered features: the public well on the Gate Road at (36, 13); the oven in the
tavern at (15, 9); four reed huts of the Uruk people round K; a sown plot behind the
palms. Exits: 1 (0, 12) over the bridge to the great gate; 2 (6, 27) south along the
bank to the fields.

---

## `district.rampart` — The Broken Wall

**What it is.** The east stretch of the city's defences after Samsu-iluna's order.
Ur-Nammu's mudbrick rampart, 25–34 m wide, still stands; of the wall on top "not a
single brick" survives in place for archaeologists (attested — R1740, UE VII p. 1).
Warad-Sin built "the great city wall of Ur" in 1825, raised "the top of its main
gate", strengthened its levee and dug its moat, and named it **"Nanna Makes Firm
the Foundations of the Land"** (attested — R1740, CDLI P448412). Samsu-iluna
"destroyed the city walls of Ur and Uruk" in year 10 but "did not touch the
dwellings" (attested — R1740, R1738 via the year-11 name and ARCHIBAB 4 p. 116).
A keeper "of the great gate of Ur" is named in 1760, but no gate name or location is
known (attested — R1740, ARCHIBAB 4 p. 460). The physical result here — upper wall
and parapets pulled down, gate towers demolished or half-demolished, breaches, raw
banks, heaps of broken brick, baked brick carried off, people using breaches as paths
— follows the report's inference (inferred — R1740). The month of the demolition is
not recorded; the game starts it in month VIII and finishes it by month X
(invented, see `calendar.md`). Rim-Sin I's **Enki temple** stood on the south-east
rampart, where the Eridu ziggurat is visible (attested — R1740, UE VII p. 9), and a
**Ningišzida temple** was built into the defences (attested — R1738, UE VII p. 9).

**Look and sound (inferred and invented).** A bank of grey earth higher than the
houses; pale fresh scars where facing was torn off; a gate passage open to the sky
with one tower still standing and the other a slope of rubble; masons' crews and
hired men with baskets; donkeys loaded with baked bricks going out to the quay; a
squad of soldiers using the surviving tower as a post.

**Streets.** The **Gate Road** (invented) runs from the bridge through the gate into
a small **Gate Square** (invented) and on west to the old quarter, where it becomes
the street of Amurrum. The **Wall Street** (invented) runs north–south inside the
rampart. A **towpath** (invented) runs along the canal outside the wall.

```
===========.==         %%%%#%%%% .;;~~~~
=---------=.==$$$$$$$$$%%%%#%%%% .;;~~~~
=---------=.==$'''''*'$%%%%#%%%% .;;~~~~
=---------=.==$''E''''$%%%%:%%%% .;;~~~~
====+======.==$$$+$$$$$%%%%:%%%% .;;~~~~
,,,,,,,,,,,.,,,,,,,,,,,%%%%#%%%% .;;~~~~
===========.===========%%%%#%%%% .;;~~~~
=----=----=.=-------===%######%% .;;~~~~
=----=----=.=---D---===%#----#%% .;;~~~~
=----=----=.====+======%#-B--#%% .;;~~~~
===+===+===..........0.%##+###%% .;;~~~~
2.....................H.............]]]1
...........................A........]]]~
==+=====+==............%::::::%% .;;~~~~
=----=____=............%::::::%% .;;~~~~
=----=____=.=========::%::G:::%% .;;~~~~
=----=____=.=_____@_=::%::::::%% .;;~~~~
===========.+C______=::%::::::%% .;;~~~~
,,,,,,,,,,,.=_____@_=::%%%%#%%%% .;;~~~~
====+======.=========::%%%%#%%%% .;;~~~~
=---------=.,,,,,,,,,,,%%%%#%%%% .;;~~~~
=---------=.====+=====$$$$+$$$$$ .;;~~~~
=---------=.=--------=$'''F''''$ .;;~~~~
===========.=--------=$''''''*'$ .;;~~~~
,,,,,,,,,,,.=--------=$''''''''$ .;;~~~~
=====+=====.=--------=$$$$$$$$$$ .;;~~~~
=---------=.=--------=%%%%%:%%%% .;;~~~~
===========.==========%%%%%:%%%% 3;;~~~~
```

| Letter | Place | Letter at | Door at |
|---|---|---|---|
| A | `place.great_gate` | (27, 12) | open |
| B | `place.gate_tower_post` | (26, 9) | (26, 10) |
| C | `place.masons_yard` | (13, 17) | (12, 17) |
| D | `place.gatekeepers_house` | (16, 8) | (16, 9) |
| E | `place.ningishzida_temple` | (17, 3) | (17, 4) |
| F | `place.enki_temple` | (26, 22) | (26, 21) |
| G | `place.south_tower_rubble` | (26, 15) | open |
| H | `place.gate_well` | (22, 11) | open |

Unlettered features: the well at (21, 10); two brick kilns in the mason's yard at
(18, 16) and (18, 18); the altar of Ningišzida at (20, 2) and of Enki at (29, 23);
breaches in the wall line at (27, 3)–(27, 4) and (27, 26)–(27, 27); private houses
west of Wall Street. Exits: 1 (39, 11) over the bridge to the quay; 2 (0, 11) west to
the old quarter; 3 (33, 27) along the towpath to the fields.

---

## `district.old_quarter` — The Old Quarter

**What it is.** The crowded core south of the precinct, modelled on Woolley's AH
site: about fifty houses, rich and poor side by side, the "financial district" of
the Larsa period (attested — R1738, Charpin 2017–18). Lanes 2.5–3 m wide wind
"according to the accidents of ownership", with blind alleys, rounded corners,
trodden-earth surfaces that turn to quagmire in the rain and rise with thrown-out
refuse (attested — R1740, UE VII pp. 15–17). Corner sites hold small wayside chapels
with painted terracotta guardians (attested — R1740, UE VII pp. 30–32). There are
shop booths with long storerooms behind, a cook-shop with a serving hatch about 1 m
above the street, a coppersmith's workshop, a grain merchant's cellars and a lane of
lock-up booths closed at night (attested — R1740, UE VII pp. 15–16, 32–33). Where five
lanes met stood a brick pedestal of unknown purpose (attested — R1740, UE VII p. 17).
**Woolley's plan is a composite of about 1820–1763**, so these layouts may be decades
older than 1740 (attested caveat — R1738). Abisum's house lay on the north-west edge
of AH (attested — R1738, ARCHIBAB 4 p. 77).

**Street names.** Woolley's English names (Paternoster Row, Church Lane, Store
Street, Carfax and the rest) are modern and never shown. The game uses:

| Street | Course on the map | Evidence |
|---|---|---|
| **The street of Amurrum** (*E.SÍR ᵈMAR.TU*) | Row 11 from the Lane of Hendursag east to exit 1 | attested name — R1738 (SVJAD 21:4, 1741); its location is invented |
| **The Lane of Hendursag** | Column 18, north to the precinct and south to the fields | invented, on the attested pattern "street of [deity]" |
| **The Five Ways** | The open triangle at (12–17, 12–14) with the pedestal | invented name for Woolley's "Carfax" |
| **The Lane of Ninšubur** | Row 13, a blind alley west of the Five Ways | invented |
| **The Lane of the Ovens** | Row 18, east–west | invented |
| **The Lane of the Booths** | Row 24, between the lock-up booths | invented name for Woolley's "Bazaar Alley" |
| **The Lane of Abisum** | Row 8, west to the priests' quarter | invented |
| **The Smiths' Alley** | Row 6, north-east blind alley | invented |

```
==================3=====================
===============--=.================----=
===----------==--=.==----==----@-==----=
===--______--==--=.==----==------==----=
===--______--==--=.==-I--==--G---==----=
===----------==--=.===+======+======+===
===---H------==--=.,,,,,,,,,,,,,,,,,,,==
======+========+==.================+====
2..................=----==-----==------=
====+====+========.=C-*-==-----==------=
=------==--=======.=+=======+===========
=------==--=======.....................1
============.!.....====+========+=====+=
==,,,,,,,,,,.......==--B---===--J---==-=
====+====+==...0...==-____-===------==-=
=------==--===+===.==-____-===------==-=
=------==--===D*==.==------===------==-=
==================.=====================
=,,,,...................................
===+========+=====.====+=====,===+====+=
=------===--E--===.==--A----=,=--K--==-=
=------===@----===.==-_____-=,=-----==-=
==================.==-_____-=,=-----==-=
=====[[[[[[[[[[[[=.==-_____-=,==========
=====,,,,,F,,,,,,,.==-------=,==========
=====[[[[[[[[[[[[=.==========,+--------=
==================.==========,=--------=
==================4=====================
```

| Letter | Place | Letter at | Door at |
|---|---|---|---|
| A | `place.family_house` | (23, 20) | (23, 19) |
| B | `place.house_of_ili_ippalsam` | (23, 13) | (23, 12) |
| C | `place.hendursag_chapel` | (20, 9) | (20, 10) |
| D | `place.ninshubur_chapel` | (14, 16) | (14, 15) |
| E | `place.cook_shop` | (12, 20) | (12, 19) |
| F | `place.lane_of_booths` | (10, 24) | open |
| G | `place.coppersmith` | (29, 4) | (29, 5) |
| H | `place.house_of_abisum` | (6, 6) | (6, 7) |
| I | `place.school_house` | (22, 4) | (22, 5) |
| J | `place.grain_merchant` | (32, 13) | (32, 12) |
| K | `place.widows_house` | (33, 20) | (33, 19) |

Unlettered features: the pedestal at the Five Ways (13, 12); a public well at
(15, 14) (invented — no public well-head is attested at Ur, R1740 "silent"); the
altars of the two chapels at (22, 9) and (15, 16); the cook-shop oven at (10, 21);
the smith's furnace at (31, 2); private houses with unlettered doors. Exits: 1 (39, 11)
east along the street of Amurrum to the gate; 2 (0, 8) west to the priests' quarter;
3 (18, 0) north to the precinct; 4 (18, 27) south to the fields.

---

## `district.clergy_quarter` — The Priests' Quarter

**What it is.** A quieter quarter beside the precinct where temple families live,
modelled on Woolley's EM site: about 2,800 m², "three axes of circulation and some
fifteen houses" (attested — R1738, Charpin 2017–18 pp. 196–197). Here stood No. 7
Quiet Street, home of the Nanna finance chiefs and then of the purification priest
Ku-Ningal and his sons, whose household school copied royal inscriptions, Sumerian
letters, mathematics and hymns of the Enki purifiers, and which burned suddenly in
year 12 (attested — R1740, R1738). No. 5 Quiet Street was the house of Šamaš-naṣir,
chief of the temple stores, active in 1741 (attested — R1738). Clerical sons carried
learned Sumerian names praising their temple (attested — R1738). The chief mason
Ibbi-Ilabrat's house is known from a vault in the nearby EH area (attested — R1738);
the game places it here (invented placement).

**Street names (all invented on the attested pattern).**

| Street | Course |
|---|---|
| **The street of Enki** | Row 8, east–west, from the little square to exit 1 |
| **The street of Ningal** | Column 30, north to the precinct |
| **The Lane of the Oven-men** | Row 18, east–west, named for the NAM.GIR₄ prebend-holders (attested title — R1738) |
| **The Little Square** | The open space round the well at (2–8, 7–10) |

```
==============================2=========
=----------===================.=-------=
=-________-==---------==-----=.=-_____-=
=-________-==-_______-==-----=.=-_____-=
=-________-==-_______-==-----=.=-_____-=
=----------==---------==-----=.=-_____-=
=====+=======---A-----==--B--=.=-------=
==.......=======+=========+===.====+====
.......................................1
==..0....======+=========+====.===+=====
==.....G.====--C----==-------=.=--D--===
=====+=======-_____-==-_____-=.=-----===
=--------====-_____-==-_____-=.=-----===
=-______-====-------==-------=.=========
=-______-=====================.=========
=-______-=====================.=========
=--------====----------------=.=------==
========================+=====.+F-----==
=====,,,,,,,,,,,,,,,,,,,,,,,,,,=------==
=====+=======+=======+=====+==.=-____-==
=--------==------==--E---==--=.=-____-==
=-______-==------==------==--=.=========
=-______-==------==------==--=.=========
=-______-=====================.=-------=
=-______-=====================.+-_____-=
=-______-==------------------+.=-_____-=
=--------==------------------=.=-------=
==============================.=========
```

| Letter | Place | Letter at | Door at |
|---|---|---|---|
| A | `place.purification_priests_house` | (16, 6) | (16, 7) |
| B | `place.house_of_shamash_nasir` | (26, 6) | (26, 7) |
| C | `place.house_of_e_igidubi_isilim` | (15, 10) | (15, 9) |
| D | `place.diviners_house` | (34, 10) | (34, 9) |
| E | `place.house_of_iddin_ningal` | (21, 20) | (21, 19) |
| F | `place.house_of_ibbi_ilabrat` | (32, 17) | (31, 17) |
| G | `place.little_square` | (7, 10) | open |

Unlettered features: the well of the Little Square at (4, 9); other clergy houses
with unlettered doors. Exits: 1 (39, 8) east to the old quarter; 2 (30, 0) north-east
to the precinct.

---

## `district.precinct` — The Precinct of Nanna

**What it is.** The sacred heart of Ur, smaller than Woolley's Neo-Babylonian
"Temenos" (attested — R1738). The ziggurat **Etemenniguru**, "essentially that of
Ur-Nammu", restored on its old lines in the Larsa period, stands on a terrace that was
"refaced and greatly strengthened" (attested — R1740, UE VII pp. 1, 4). **Its height,
finish and summit shrine in 1740 are unknown**; the map shows its footprint (about
62.5 × 43 m) as a solid mass and the client should show the crowning shrine as
present but of uncertain form (inferred — R1740). The **Dublamah**, the old
monumental gate of the terrace, had been walled up and a new gate cut further
south-east; oaths required by judges were sworn there, and it still received bread
offerings and hosted judicial and religious activity (attested — R1740, Charpin
2017–18 p. 194; ARCHIBAB 4 p. 312 n. 9). The **Gipar** (about 79 × 76 m) held the
Ningal temple and the vacant en-priestess residence; its court C7 held a limestone
stand for a basin, **Hammurabi's diorite stela** on a platform 2.20 m square and
0.90 m high, a bitumen-coated altar and rows of stela bases (attested — R1740, UE VII
pp. 54–55). Enanedu walled and set a watch over the burial ground of the
en-priestesses (attested — R1740, CDLI P448444). The **Ganunmah**, a storehouse about
57 m square, held Nanna's silver and offerings and oil, butter, cheese, dates and
honey (attested — R1738). Trials sat in the courtyard of the **Ningublaga** temple
(attested 1761 — R1740) and a debt was confirmed by witnesses in the temple of
**Inanna** (attested 1743 — R1740); both temples are known only from texts and are
placed here (invented placement). The great courtyard of Nanna's temple was built by
Warad-Sin (attested — N:ur_before_the_revolt, year name WS 8).

The **gate of Nanna** as a place of oath is attested near Larsa, where the city
assembly and elders sat "at the gate of Nanna" with the emblems of the gods (attested
elsewhere — R1740, TS 58, 1752). At Ur the game makes the new terrace gate the gate of
Nanna where parties swear and settle "at the gate of the oath", and keeps the old
Dublamah for oaths ordered by judges (inferred).

**Ways (invented).** The **Processional Way** runs east–west along row 14 below the
terrace wall. **The Lane of the Oath** runs south from the Processional Way between
the Ningublaga temple and the Gipar wall to the old quarter.

```
''$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$
''$'''''''''''''''''''''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$'''!''!''!''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''*'''''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''J'''''$
''$'''''''''''''''''''''''$''''''''''''$
''$'''''''''''''''''''''''$''''''''''''$
''$'''''''''''''A'''''''''$''''''''''''$
''$$$$$$$$$$$$$$+$$$$$$$$$$''''''''''''$
1...............C.....B.................
'''''''''''''''''''''..$$$$+$$$$$$$$$$$$
'$$$$$$+$$$$$''''''''..$'''E''''''''''$$
'$'''''G''''$$$$+$$$$..$'''''''!''*'''$$
'$''''''''''$$''H'''$..$'''''''''0''''$$
'$''''''''''$$''''''$..$''''''''''''''$$
'$''''''''''$$''''*'$..$$$$+$$$$$$$+$$$$
'$''''''''''$$''''''$..$$''D'''$$__F__$$
'$''''''''''$$$$$$$$$..$$''''''$$_____$$
'$$$$$$$$$$$$''''''''..$$''''''$$_____$$
'''''''''''''$$$$$$$$..$$''''*'$$_____$$
'''''''''''''$'''''I+..$$''''''$$_____$$
'''''''''''''$$$$$$$$..$$$$$$$$$$$$$$$$$
'''''''''''''''''''''.2''''''''''''''''$
```

| Letter | Place | Letter at | Door at |
|---|---|---|---|
| A | `place.ziggurat_terrace` | (16, 12) | (16, 13) |
| B | `place.dublamah` | (22, 14) | open (before the walled-up gate at (22, 13)) |
| C | `place.gate_of_nanna` | (16, 14) | open (before the terrace gate at (16, 13)) |
| D | `place.ningal_temple` | (27, 21) | (27, 20) |
| E | `place.gipar_court_c7` | (27, 16) | (27, 15) |
| F | `place.en_cemetery` | (35, 21) | (35, 20) |
| G | `place.ganunmah` | (7, 17) | (7, 16) |
| H | `place.ningublaga_temple` | (16, 18) | (16, 17) |
| I | `place.inanna_temple` | (19, 25) | (20, 25) |
| J | `place.nanna_great_court` | (33, 9) | open |

Unlettered features: the ziggurat mass (8–20, 2–9); Hammurabi's stela at (31, 17) and
the bitumen altar at (34, 17) in court C7; the Gipar kitchen well at (33, 18)
(attested: the Ningal block's kitchen had a well, R1738); Ningal's altar at (29, 24);
the Ningublaga altar at (18, 20); stela bases at (30, 4), (33, 4), (36, 4) and the
great altar at (33, 7) in Nanna's court. Exits: 1 (0, 14) to the priests' quarter;
2 (22, 27) down the Lane of the Oath to the old quarter.

---

## `district.fields` — The Fields and Groves

**What it is.** The southern edge of the city and the land beyond it. Inside the
line of the wall lies the planned southern quarter, settled about 1865–1850 under
Sîn-iddinam, with "a fairly rectangular layout ... with large compounds", a "broad
street" and villas with yards (attested — R1740, Otto 2023; Otto & Einwag 2024). The
Sîn-nādā house there had 236 m², 16 rooms, a kitchen with two domed ovens, a grill in
the court with fish remains and a yard of at least 14 × 10 m perhaps for fattening
sheep (attested — R1740). Its owners after about 1835 are unknown (attested — R1738).
Below the rampart, texts speak "of palm-groves not far from the city's gates, of
vegetable-plots along the canal banks ... and of the wide corn-fields" (attested —
R1740, UE VII p. 10). A sesame field was leased "in partnership" on 29/II/Si 11, and
two oxen of a Balmunamhe were entrusted for sesame on 9/I/Si 11 (attested — R1738).
The layout, the canal's course and every building outside the wall are **invented**.

**Ways (invented).** The **Broad Street** of the southern quarter (row 6–7); the
**Lane of Hendursag** continuing south from the old quarter (column 14–15); the
**Wall Foot**, a track below the slighted bank (row 11); the **Canal Bank** path
(row 20); the **Field Path** crossing the canal by a plank bridge (column 16).

```
 ============  3 ============ ========= 
 =----------= .. =----------= =-------= 
 =--______--= .. =--______--= =-_____-= 
 =--______--= .. =--______--= =-_____-= 
 =----A-----= .. =----B-----= =-------= 
 =====+====== .. =====+====== ====+==== 
........................................
........................................
%%%%%%%%%%%%%%:::%%%%%%%%%%%%%%%%%%%%%%%
::::::::::::::::::::::::::::::::::::::::
%%%%%%%%%%%%%%:::%%%%%%%%%%%%%%%%%%%%%%%
.......................................2
^^^^^^^^^^^^^""","""""_______"^^^^^^^^^^
^^^^^^^^^^^^^""","""""___D___"^^^^^^^^^^
^^^^^^C^^^^^^""","""""_______"^^^^^^^^^^
^^^^^^^^^^^^^""","""""_______"^^^^^^^^^^
^^^^^^^^^^^^^""","....."""""""^^^^^^^^^^
^^^^^^^^^^^^^""","..E.."""""""^^^^^^^^^^
~~~~~~~~~~~~~~~~]~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~]~~~~~~~~~~~~~~~~~~~~~~~
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,1
"""""""""""""""",;;;;;;;;;;;;;===+====^^
"""""""""""""""",;;;;;;;,;;;;;=__H___=^^
"""""""G"""""""",;;;;;==+==;;;=______=^^
"""""""""""""""",;;;;;=-F-=;;;=______=^^
"""""""""""""""",;;;;;=====;;;========^^
"""""""""""""""",;;;;;;;;;;;;;^^^^^^^^^^
"""""""""""""""",;;;;;;;;;;;;;^^^^^^^^^^
```

| Letter | Place | Letter at | Door at |
|---|---|---|---|
| A | `place.villa_of_balmunamhe` | (6, 4) | (6, 5) |
| B | `place.shut_villa` | (22, 4) | (22, 5) |
| C | `place.temple_date_grove` | (6, 14) | open |
| D | `place.threshing_floor` | (25, 13) | open |
| E | `place.canal_sluice` | (20, 17) | open |
| F | `place.fishermans_hut` | (24, 24) | (24, 23) |
| G | `place.sesame_field` | (7, 23) | open |
| H | `place.sheepfold` | (33, 22) | (33, 21) |

Unlettered features: a third villa with a door at (34, 5); the slighted rampart and
the demolished wall line (rows 8–10) with the main breach at (14–16, 8–10); the plank
bridge at (16, 18)–(16, 19); reed marsh south-east of the canal. Exits: 1 (39, 20)
along the bank to the quay; 2 (39, 11) along the wall foot to the gate; 3 (15, 0)
north up the Lane of Hendursag to the old quarter.
