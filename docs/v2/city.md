# Streets of Ur: the city

What is built, where, and how big. The evidence, the measurements and the grades are
in **`research_notes/Ur 3D city/city_bible.md`** (cited as *bible §n*). This file states
the decisions the game makes from that evidence. Where they differ, this file governs
the game and the bible records what is known.

## 1. Frame

- Coordinates: metres; origin at the centre of the ziggurat at plain level; +X east,
  +Z south, +Y up. The playable world is the square **±1500 m**.
- The plan data of bible §1.1 (wall centre line, harbour and quarter polygons, monument
  rectangles, canal, great way, gates, breaches, named houses) is used **as given**.
  Monuments stand on the bearing 145°; houses follow their lanes.
- The city is generated from a **seed**; seed 1740 is the game's city. The same seed
  always gives the same city, building for building. Named places are fixed first;
  everything else is grown around them.

## 2. Ground and water

| Thing | Level (m) |
|---|---|
| Plain, fields | 0 to 0.6, gently uneven; bunds 0.5–1 m; ditches −0.6 |
| Water surface (river, moat, canals, harbours, marsh) | −0.8 (autumn low water) |
| South quarter | +3 |
| AH and EM quarters | +7 |
| Precinct | +8; ziggurat terrace +10 |
| Rampart crest | +8 above the plain outside; the city inside stands on its mound so the bank is 1–5 m high from within |

The mound rises smoothly between these; lanes slope but are never steeper than 1 in 6.

- **River** (Euphrates branch): west of the city, 130 m wide, east bank at x ≈ −290,
  curling east round the south of the city at z ≈ +900, flowing south then east at
  0.6 m/s. Deep.
- **Moat/east canal**: 24 m wide, 45 m outside the wall line on the north-east, east and
  south-east, joining the river at both ends. Deep in the middle, wadeable at the edges.
- **North harbour** and **west harbour**: the polygons of the bible, inside the wall,
  each with an inlet through the wall to the river/moat. Half silted: mudbanks, reed
  beds, stranded hulls; the north harbour keeps a working quay on its south-east side.
- **Intramural canal**: 8 m wide, from the north harbour past the precinct and out
  through the wall on the south-west; three footbridges and the great way's bridge.
- **Marsh** to the south-west beyond the river bend: reed beds 3–5 m tall with channels
  and pools, reed-house hamlets on islands.
- **Fields** east and north: long barley strips (stubble and new ploughing in month
  VIII), irrigation ditches, bunds with paths; **palm groves** with gardens under them
  along the moat and the river; threshing floors; a brick kiln field to the north-east
  with clay pits.

## 3. The wall

The rampart is a sloping mudbrick bank 28 m wide and 8 m high along the bible's centre
line (3.1 km round), with Warad-Sîn's wall on its crest: 3.5 m thick, 5 m high, with
parapet, **mostly standing at the start of the game** (autumn 1740) and being pulled
down by gangs at the five breach points, which are already cut to the bank and usable
as ways through. The crest is a continuous path. Gates: the **great gate** (east, two
9 m towers, 4 m passage, timber bridge over the moat to the kārum), the **north water
gate** and **west water gate** (harbour inlets with small posterns), the **south
bridge** structure. Gates are watched.

## 4. Districts

Ids are version 1's where one exists (`docs/world/districts.md`).

| Id | Name | What stands there |
|---|---|---|
| `precinct` | The sacred precinct | ziggurat on its terrace, Court of Nanna, Ganunmah, Dublamah, Giparu, the great oven and kitchens, the derelict Ehursag, the old kings' mausolea with houses on them; high blank walls, guarded doors, broad paved ways |
| `old_quarter` | The old quarter (AH) | the densest lanes; Carfax and its chapel, the Hendursag chapel, Ea-nāṣir's house, the school house, cook-shop, khan, booths, coppersmith; General Abisum's house on its north-west edge; **the player's family house** |
| `clergy_quarter` | The priests' quarter (EM) | between the Giparu and the west harbour: Quiet Street, Gay Street; quieter, better kept |
| `south_quarter` | The new quarter (Area 5) | wide straight streets, big houses with yards, the Enki temple on the rampart |
| `north_quarter` | The harbour quarter | around the north harbour: poorer houses, boatmen, fishers, reed-workers, warehouses, taverns |
| `west_quarter` | The west bank quarter | between the precinct and the river wall: poor housing, potters, the west harbour |
| `east_quarter` | The gate quarter | along the great way from the great gate to the precinct: shops, the main market street, khans, donkey sheds, the garrison's barracks by the gate |
| `rampart` | The wall | bank, wall, gates, breaches and demolition gangs |
| `karum` | The kārum | outside the east gate over the bridge: 180 m brick quay with berths on the moat, toll station, weigh-house, warehouses round courts, grain heaps, boatyard with bitumen kettles, a tavern, its orchard |
| `fields` | The fields | barley strips, ditches, groves, threshing floors, kilns, the hamlet of field workers |
| `marsh` | The marsh | reeds, pools, fishers' and fowlers' reed houses |
| `river` | The river | the Euphrates branch and its banks |

Housing fills every part inside the wall that is not precinct, water, the 10–16 m open
strip inside the river-side rampart, or street: about **3,000 houses**.

## 5. Streets

- **The great way**: the bible's line from the great gate to the Dublamah, 5–8 m wide,
  the one street with stalls along it and room for a crowd. A second broad way runs
  from the north harbour quay to the Court of Nanna, and a third from the precinct to
  the south quarter.
- **Streets** between quarters: 3.5–5 m. **Lanes**: 2.5–3 m, winding, with blind
  ends, the occasional covered passage and three or four small open places per quarter
  (a well, a tree, a chapel corner, traders). **Alleys**: 1.2–1.8 m.
- Corners are rounded. A third of doors are stepped down from the street. No paving
  outside the precinct. Reed-mat shades span the market stretches.
- In the south quarter streets are straight and 5–6 m wide.
- The street graph is connected: every door can be reached from every gate on foot at
  ground level.

## 6. Houses

As bible §3.5: mostly blank mud-plastered walls on a few courses of baked brick, one
door, no street windows, a court open to the sky, a flat roof with a parapet.

| Class | Share | Plot | Form |
|---|---|---|---|
| Linear | 35% | 5–7 × 8–11 m | 2–4 rooms in a file, a light well or back yard |
| Court | 50% | 9–12 × 10–14 m | rooms round one court of 3–5 m |
| Large | 12% | 13–18 × 14–18 m | bigger court, second yard, stair |
| Commercial | 3% | varies | booths with street hatches, khan, workshop with yard |

Storeys: 65% one (roof at 3.4 m, parapet to 3.9–4.2), 25% one with a roof loft (a
3 × 4 × 2.2 m room on the roof), 10% two (roof at 6.5 m). Houses share party walls in
blocks, so roofs join. Every block has at least one easy way up from the street
(ladder, outside stair, low annex, stacked jars, a palm) and many courts have a stair
or ladder to the roof.

**Every court is real**: seen from the roofs and able to be dropped into. Courts hold
the house's life (oven, jars, loom, bedding, a tethered goat). Rooms round the court
are closed volumes with dark doorways, except in **entered houses**: all named places
and about 150 others have their ground-floor rooms open, furnished and walkable (lobby
with offset door, court, reception room, kitchen, store, chapel with altar).
About one house in forty stands empty or fallen in (people left in the war), roofless,
with rubble and weeds: these are open to anyone.

Named places (`docs/world/places.md`) keep their ids and stand where the bible puts
them or, where it gives no position, in the district version 1 gives them.

## 7. Monuments

Built by hand from the bible's dimensions (§2): the **ziggurat** (62.5 × 43 m base;
stages 11 m, 5.7 m, 2.9 m and a shrine; baked brick with black joints, buttresses,
weeper holes, battered walls; three stairs of 100 steps on the north-east face meeting
at a gate tower; upper stages mud-plastered and patched), the **terrace** with its
gates, the **Court of Nanna** (sunken court ringed by rooms), the **Ganunmah** (57 m
square of long strong-rooms), the **Dublamah** (the old gate where the judges sit and
oaths are sworn), the **Giparu** (79 × 76.5 m: Ningal's temple working, the priestess's
residence shut and dusty; court C7 with Hammurabi's stela, laver and altar), the **great
oven** with its smoke, the **Ehursag** (a derelict brick mound), the **mausolea**
(plundered, houses on top), the **Enki temple** on the south-east rampart, and
**neighbourhood chapels**, one per fifty houses or so, with red-painted guardian
figures at their doors.

The ziggurat must be visible from every roof in the city and from the fields.

## 8. What is in the streets

Stalls and booths (pottery, fish, bread, dates and onions, wool and cloth, reed mats,
copper, oil), ovens, wells with troughs, hitching posts with donkeys, ladders, stacked
bricks and reed bundles, drying racks, looms in courts, storage jars, rubbish heaps
with dogs and pigs, fig and pomegranate trees in yards, palms. On the water: coracles,
reed boats, cargo boats moored, nets drying. On the rampart: demolition gangs with
baskets and donkeys. In the fields: ploughs and oxen, shadufs, threshing sledges.
Details and sizes in bible §5.

## 9. Light and air

Latitude 30.96° N. The sun and the moon move as they did (bible §8); the moon's phase
follows the day of the month. Colour grades for dawn, noon, dusk, night and dust storm
in bible §4. Dust haze always; the far bank and Eridu's mound as silhouettes. Smoke
from ovens and the great oven. At night: lamps at some doors and in courts, torches at
gates and in the precinct, fires on the rampart, otherwise dark.
