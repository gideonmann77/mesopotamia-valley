# Ur 3D city bible, 1740–1738 BCE

**Grades.** **[A]** attested (excavated or in a text). **[I]** inferred from evidence. **[S]** suggestion: invented so the thing can be built. **[gk]** = general knowledge, not in this repo and not checked against a source; it can accompany any grade. Untagged numbers inside a graded paragraph share its grade. Dates are Middle Chronology.

**Sources.** `reports/Ur 1740…md`, `reports/Ur 1738…md`, their `research_notes/`, `docs/world/*.md`. UE7 = Woolley & Mallowan 1976; A4 = ARCHIBAB 4 (Charpin and others); VDM = Van De Mieroop 1992; O&E = Otto & Einwag; LH/LE = Laws of Hammurabi/Eshnunna.

**The look in one line.** A dense, tan, blank-walled mud city on a mound, laced with 2.5–3 m canyons, under one huge red-brick ziggurat, ringed by a freshly broken wall and by water, palms and reeds.

---

## 1. Overall plan

### 1.1 Coordinates

Origin = centre of the ziggurat at ground level. **+x east, +z south, +y up, 1 unit = 1 m.** Positions marked *plan* were measured by eye off the scaled site plan in the repo (`src/back-to-ur/web/artifacts/site_plans/ur-plan.png`, Zunkir, CC BY-SA 3.0; 300 m bar = 209 px, 1.435 m/px). Expect ±10 m. They were cross-checked against the satellite figure `otto_2023/otto2023-006.jpg`: AH lands at (399, 321) and (399, 334) respectively.

**Orientation [A].** Corners point to the cardinal points. The long axis of the monuments runs NW–SE; the ziggurat's stair face looks NE. Plan and satellite give a bearing of 146° and about 140°; use **145°** for every monument. Do *not* apply this grid to houses, which bend with the lanes.

```json
{"rot_note":"rect: c=[x,z] centre, l=length along bearing 145 (NW-SE), w=width along bearing 55 (SW-NE)",
"wall_centreline":[[155,-449],[241,-432],[294,-306],[399,-191],[507,-57],[542,-11],[574,82],[583,218],[585,333],[560,476],[528,606],[456,706],[363,768],[255,735],[155,677],[69,591],[-3,491],[-63,416],[-82,333],[-189,67],[-225,-23],[-224,-69],[-208,-100],[-100,-210],[-102,-251],[-72,-274],[-44,-270]],
"polys":{
"north_harbour":[[152,-410],[221,-416],[270,-277],[162,-237],[52,-281],[30,-301],[69,-342]],
"west_harbour":[[-11,237],[37,313],[-60,385],[-75,347],[-96,280]],
"AH_quarter":[[350,285],[385,260],[430,262],[455,310],[440,385],[395,392],[352,350]],
"EM_quarter":[[52,262],[88,240],[122,275],[112,312],[62,300]],
"south_quarter":[[290,520],[420,470],[500,500],[475,620],[380,700],[270,680],[170,600]],
"karum":[[642,90],[642,270],[760,270],[760,90]]},
"rects":{
"ziggurat":{"c":[0,0],"l":62.5,"w":43},
"ziggurat_terrace":{"c":[20,0],"l":150,"w":112},
"court_of_nanna":{"c":[84,-86],"l":100,"w":72},
"ganunmah":{"c":[130,-6],"l":57,"w":57},
"dublamah":{"c":[112,55],"l":18,"w":20},
"gipar":{"c":[63,118],"l":79,"w":76.5},
"ehursag_ruin":{"c":[189,116],"l":59,"w":59},
"royal_mausolea":{"c":[293,141],"l":50,"w":40},
"enki_temple":{"c":[532,488],"l":40,"w":32}},
"lines":{
"intramural_canal_w8":[[190,-245],[265,-150],[318,-50],[350,60],[352,160],[328,270],[300,380],[235,490],[130,560],[69,591]],
"great_way_w5":[[579,150],[470,190],[390,205],[330,85],[250,30],[180,30],[112,55]]},
"points":{
"great_gate_E":[579,150],"south_bridge":[300,749],"north_water_gate":[19,-396],"west_water_gate":[-96,357],
"abisum_house":[365,280],"carfax":[430,360],"hendursag_chapel_1_church_lane":[420,335],"ea_nasir_1_old_st":[380,310],
"7_quiet_st":[90,280],"area5_sin_nada":[401,628],"kassite_fort_later_ignore":[542,-33],
"breaches":[[450,-125],[585,300],[495,650],[110,633],[-135,200]]}}
```

Evidence for the block. *Plan* [A]: wall, both harbours, ziggurat, Court, Ganunmah, Gipar, Ehursag, mausolea, Enki temple, AH, EM. *Repo text* [A/I]: Area 5, 250 m from AH and 70 m from the wall (my satellite reading puts it nearer 100 m from the wall), Abisum's house on the NW edge of AH. *Mine* [S]: rectangle sizes for the terrace, Dublamah, mausolea, Enki temple and kārum; gates; breaches; great way; canal course; exact points inside AH/EM; quarter outlines, simplified. The great way needs a small bridge over the intramural canal near (351, 125). The Enki temple deliberately straddles the wall line. A script confirmed that no other building footprints overlap.

### 1.2 Size and mound

- **Walled oval ~1,200 × 800 m, ~60 ha [A]** (VDM). The plan measures 1,217 × 810 m. The brief's 700 m width is too narrow.
- Densely built: magnetometry (2017, 2019) shows few empty patches [A]. Only ~1 ha of housing is dug, so almost every house is yours to generate [A].
- A lower town spread beyond: ≥440 ha in all (Charpin), 120–500 ha (Hammer) [A, disputed]. Woolley's 34,000 people is his guess.
- **Budget [S].** ~53 houses per 7,000 m² in AH = **~130 m² gross per house including lanes**. About 40 ha of housing is therefore ~3,000 houses. Hand-build ~50, give ~200 enterable interiors, use roofs and façades for the rest.
- **Relief.** AH and EM stand several metres above the southern quarter [A]; streets kept rising [A]. Heights [S]: plain/water 0; south quarter +3; AH/EM +7; precinct +8; ziggurat terrace +10; rampart top +8.

### 1.3 Water

| Feature | Build | Grade |
|---|---|---|
| Euphrates | West bank of the city (Woolley, VDM); Charpin prefers a palaeo-meander to the south. **Use west, curling round the south.** Channel 120–150 m wide, east bank at x ≈ −290 | side [A, disputed]; size [S] |
| East canal/moat | Broad waterway outside the wall [A]. 24 m wide, centreline ~45 m outside the wall centreline; joins the river N and S | size [S] |
| North Harbour | Inside the wall at the north tip, ~240 × 180 m, inlet NW ~15 m wide | [A] plan; use in 1740s silent |
| West Harbour | Inside the wall, ~130 × 150 m, inlet SW | [A] plan; same caveat |
| Intramural canal | From the back of the North Harbour, SE past the precinct, out through the wall. A text has a house "on the bank of the canal" | existence [A/I]; untested; course [S] |

Quays: baked brick in bitumen, 1.5–2 m freeboard at low water, 0.3 m in flood; stepped landings [S]. Harbours half-silted, with reeds, stranded hulls and mudbanks; keep one basin working [S].

### 1.4 The wall

- **Rampart [A].** Ur-Nammu's sloping mudbrick bank, **25–34 m wide**, survives; about 8 m high [gk]. Of the wall on top, Woolley found "not a single brick" in place. That absence *is* the slighting.
- **The wall as it was [A].** Warad-Sin's wall of 1825, "Nanna Makes Firm the Foundations of the Land": parapets, heightened main gate, brick-ringed levee, moat. Build remnants 3–4 m thick, up to 5 m high [S].
- **Edges [A].** River side: an open strip 10–16 m wide between the rampart edge and baked-brick walls. East side: houses and temples stand on the rampart, their blank backs forming the edge in places.
- **Slighting [A].** Ordered in Samsu-iluna 10 (1740), commemorated in the name of year 11. He "did not touch the dwellings".
- **Staging [I/S].** Autumn 1740: wall complete, then gangs with baskets, crowbars and donkeys. Winter: upper courses, parapets and gate towers down; baked brick carted off; rain cuts gullies and melt fans. 1739–38: a raw bank with pale scars, brick heaps, breaches used as footpaths, washing and goats on top. The circuit is ~3.1 km of jogging track with a view on both sides.

### 1.5 Gates and quay

- **No gate has been excavated.** The office "keeper of the great gate of Ur" is attested in 1760 [A]. VDM's single eastern gate with bridge is an inference [I].
- **East gate [S]:** two towers 9 × 9 m, passage 4 m, height 10 m, benches for the watch, timber bridge ~26 m over the canal. After the slighting: towers cut to stumps, doors gone, guards still there.
- **South bridge or water gate [A structure, I function].** Two linked structures, ~19 × 16 m against the wall and ~20 × 26 m standing 20 m out in the water. Undated. A good ruin or smugglers' landing.
- **Kārum [A]: outside the walls**, with its own orchard; loans fell due "at the quay of Ur". Its side is unknown; east over the bridge follows v1 [S]. Contents [S]: 180 m brick quay, 6–8 berths, toll station, weigh-house, tavern, warehouses round courts, grain heaps, boatyard with bitumen kettles, bulrush market.

### 1.6 Beyond the walls

| Place | Position from ziggurat | Notes |
|---|---|---|
| Diqdiqqah craft suburb | ~1.5 km NE | Terracottas and seals; possible sea harbour [A] |
| "Treasury of Sin-iddinam" | ~1.6 km NE | 43 m NW wall [A] |
| East suburb | to ~2 km E | [A] |
| al-'Ubaid | 6 km (W by N [gk]) | small old temple mound [A] |
| Eridu | repo: 12 km SSW; modern coordinates give nearer 19 km SW [gk] | ziggurat ruin visible on the horizon [A] |
| Larsa | ~43 km NW [gk] | the province's old capital |
| Kutalla (Tell Sifr) | near Larsa, ~40 km NNW [gk, low confidence] | off-map |
| Tell Khaiber | 19 km NW | later Sealand site [A] |

**Rings outward [I/S].** Canal → palm groves with pomegranate, onions and leeks beneath, against gates and banks (0–300 m) → vegetable plots → long narrow barley strips with ditches and 0.5–1 m bunds (300–2,500 m) → fallow, salt-white patches, camel-thorn, tamarisk → south and west, marsh: reeds 3–5 m tall, open lagoons, buffalo, reed-house villages. Fields named Nirda and Kurhianum, and Ku'ara's fishermen near Eridu, are attested [A]. Playable radius ~2.5 km; skyline cards beyond [S].

---

## 2. Sacred precinct

The Old Babylonian area was **smaller than the later walled "Temenos"** [A]. The big rectangular enclosure on most plans is Neo-Babylonian. Do not build it. Use a cluster of high-walled buildings linked by lanes and guarded doors.

### 2.1 Ziggurat Etemenniguru, "house whose foundation is clad in terror"

- **Base 62.5 × 43 m [A].** First stage survives to 11 m [A]. Three stages is Woolley's reconstruction, total 21–30 m [I]. Working model [gk/S]: stage 1, 11 m; stage 2, ~36 × 26 × 5.7 m; stage 3, ~20 × 11 × 2.9 m; shrine ~5 m. Top ≈ 25 m above the terrace, **≈ 35 m above the plain**, so visible from every roof. Use it as the player's compass.
- **Skin [A].** Mudbrick core; baked brick set in bitumen, about 2.4 m thick [gk], leaving black joint lines. Shallow buttresses ~2.5 m wide, 0.4 m deep, at ~4.5 m centres [gk, approximate]. Walls lean inward and the long lines bow very slightly [gk]. Rows of weeper slots ~10 × 25 cm; give them dark stain streaks [gk/S].
- **Stairs [gk, widely published].** Three flights of 100 steps on the NE face: one perpendicular, two along the wall, meeting at a gate-tower. Riser ~0.15 m; flight ~2.7 m wide; central flight projects ~30 m.
- **State in 1740.** Essentially Ur-Nammu's, 350 years old, repaired on old lines; terrace refaced and strengthened by the Larsa kings, massive gate on the NW [A]. Height, finish and shrine **unknown**. Suggest stage 1 red-brown and black-jointed, upper stages patched in mud plaster, weeds in joints, doves nesting [S].
- **Trap.** The crisp modern façade is a 20th-century restoration; seven-stage or blue-glazed versions are Nabonidus or fantasy.

### 2.2 Other buildings

| Building | Dimensions and form | c. 1740 |
|---|---|---|
| **Court of Nanna** | Sunken court NE of the ziggurat, built up by Warad-Sin in 1827 [A]; open space ~66 × 44 m [gk], ringed by one or two ranks of rooms, half-column façades [gk] | Standing [I] |
| **Dublamah** | Old monumental terrace gate, walled into a shrine; new gate cut further SE. Oaths and bread offerings here; court of justice [A] | Standing. Surviving walls are Kassite, so don't copy them |
| **Gipar** | **79 × 76.5 m [A]**, split by a NE–SW corridor. SE: Ningal temple. NW: priestess's residence | Temple working; **no en-priestess since after 1802** [A]. Residence dusty, half shut [I] |
| **Ganunmah** | **57 m square, wall 2.7 m thick**, long parallel strong-rooms: silver, oil, butter, cheese, dates, honey [A] | Working [I] |
| **Ehursag** | ~59 m square [gk]; Shulgi's building | Probably a derelict brick mound [I] |
| **Mausolea** | Shulgi ~38 × 26 m, Amar-Sin annexes; vaults ~10 m down [gk] | Plundered for bricks; Larsa-period houses on top [A] |
| **Enki temple** | Partly on the SE rampart, Rim-Sin I, 1815 [A] | Standing [I] |
| **Kitchens, "great oven"** | Old kitchens on the terrace; Nur-Adad's oven "roars" [A] | Permanent smoke plume [S] |
| Ningublaga, Inanna, Gula, Ninlil temples | Texts only [A] | Place freely [S] |

**Gipar set-piece [A].** Court C7: limestone laver stand 0.80 m high; Hammurabi's diorite stela on a platform 2.20 m square, 0.90 m high; bitumen-coated altar 1.55 × 0.95 × 1.05 m; rows of stela bases; bitumen water tank. Off it: Ningal's bed-chamber, treasury, and the black Bau statue on a floor of bitumen printed with matting. Kitchen C32–34: well, knife-scored butcher's table, beehive oven, double range. Corbelled vaults of dead priestesses below; a walled, guarded cemetery beside.

**Dressing.** Copper statues of Kudur-mabuk's dynasty and the silver/gold statues of Sin-iqišam were dedicated; survival to 1740 is silent [A/I]. Processional boat "boat of light" on trestles [A object, S placing]. Rim-Sin II's 1741 foundation work justifies an abandoned building site with brick stacks [I]. Lay access limits are unrecorded; gatekeepers and sweepers held rota shares at the Ningal temple [A].

---

## 3. Residential quarters

### 3.1 AH (south-east of the ziggurat)

~8,000 m² dug, ~50–53 houses, rich beside poor [A]. The street names are Woolley's jokes from Oxford and elsewhere; the only ancient name is **"street of Amurrum" (1741)**, perhaps also "of Belet-biri". Use ancient-sounding names in dialogue.

| Address | What | Grade |
|---|---|---|
| **1 Old St** | Ea-nāṣir, copper trader; dead by 1740. Plan below | [A], identification [I] |
| **1 Broad St** | Igmil-Sin's school, ~2,000 tablets; earlier than 1740 | [A] |
| **1 Store St** | Ili-ippalsam, small lender, active 1740; let a rooftop loft for ⅔ shekel a year | [A] |
| **2 Church Lane** | a creditor's archive, 1748 | [A] |
| **15 Church Lane** | Annu, who trapped fishermen in debt, 1802–1800 | [A] |
| **1 Church Lane** | Hendursag chapel | [A] |
| **Carfax** | Three-cornered space where five lanes meet, baked-brick pedestal; Ninšubur chapel. **The quarter's hub** | [A] |
| **14 Paternoster Row** | Cook-shop: window ~1 m above the street with a hatch | [A], use [I] |
| **11/11A/11B Paternoster Row** | "Khan": 19 rooms, stouter walls; 11B is **six steps down** from the street | [A], use [I] |
| 5, 7, 9 Paternoster; 6, 8 Store St; Bazaar Alley | Booths, some with doors locked at night | [A/I] |
| 1B Baker's Square | Coppersmith, furnaces | [A] |
| 5 Store St | Grain merchant, cellars of carbonised grain | [A/I] |
| 3 Straight St | Donkey sheds | [A/I] |
| **Area 3, NW edge** | **General Abisum**: court 5 × 5 m, two staircases, 19 baked courses; attested 1740 | [A] |

Lanes: Paternoster Row, Church Lane, Old, Broad, Store and Straight Streets, Niche Lane, Boundary Street, Bazaar Alley, Closed Lane, Baker's Square. Straight Street and Niche Lane end blind [A]. A "Pa-sag chapel" is the older reading of the Hendursag chapel's god [gk]; make one chapel, not two.

### 3.2 EM (south-west side, by the Gipar)

~2,800 m² dug, ~15 houses of priests: Gay Street, Quiet Street, New Street, Quality Lane [A]. **7 Quiet St**: Ku-Ningal's sons, purification priests and schoolmasters; burned in year 12. **5 Quiet St**: Šamaš-nāṣir, chief of stores, 1741. **3 Gay St**: Woolley's typical house. **14 Gay St**: 170 m². A brick mounting-block stood by the street [A].

### 3.3 South quarter (Area 5)

Laid out 1865–1850: **wide street, rectangular plots, big villas with yards** [A]. Sîn-nādā's house: 16 × 16 m, 236 m², 16 rooms, court 4.5 × 6.5 m, yard ≥14 × 10 m, kitchen with two domed ovens [A]. Streets 5–6 m [S]. Feels like suburbs: chase and cart space. Poorer housing: NW of the precinct and southern AH [A].

### 3.4 Street generator

- Width **2.5–3 m [A]**; alleys 1.2–1.8 m [S]. Unpaved, winding, blind alleys, private passages, encroachments [A].
- **Corners rounded or chipped** to ~2 m height [A]; radius 0.3–0.5 m [S].
- Levels rise unevenly: Paternoster Row climbed **1.30 m** as rubbish built up, so old houses step *down* from the street [A]. Give 30% of doors 1–6 steps down.
- Dished section, wet in winter. No drains into the street, no paving, no awnings, no street lighting, no market square, no public well-head is attested [A as absences].
- Suggested deviations for play, all [S]: reed-mat shades over stall lanes, a few wells, 3 widenings with traders, planks across lanes at roof level.
- No wheeled traffic in lanes [I]: donkeys and porters.

### 3.5 House generator

**Shell.** Party walls ~0.60 m; outer 0.8–1.0 m. Footing of 3–20 baked courses, mudbrick above, mud-and-straw plaster in coats to 15 cm, whitewash usual *inside*; fronts often bare brick low down [A]. Baked brick 27–30 × 17–20 × 8–9 cm [A]. Ground-floor height 3.0 m clear (walls survive to 3.2 m without beam sockets) [A/I]; floor to roof top ~3.4 m.

**Size classes [A averages, S mix].** Floor areas: N AH 72 m², EM 54, S AH 40. Interior is ~55% of footprint, so plots of ~130, 100 and 73 m²; default 10 × 12 m.

| Class | Share | Form |
|---|---|---|
| Linear | 35% | 2–4 rooms in a file, no true court, 40–70 m² plot |
| Standard court | 50% | 6–10 rooms round one court, 90–150 m² |
| Large | 12% | 12–16 rooms, 170–260 m² |
| Commercial | 3% | booths, khan, workshop |

**Room graph [A].** Street → low inward-opening door (0.9 × 1.8 m [S]), raised threshold → brick-paved **lobby** with foot-washing drain → **offset second door**, so nobody sees in → **court** (3 × 3 to 6.5 × 5.5 m), baked-brick paving dished to a central drain. Off the court:

- **reception room**, wide and shallow, ~6 × 2.5 m, bedding and guest rug;
- **kitchen**, brick range with charcoal troughs, beehive oven ~0.60 m;
- **stairs**, first step ~0.40 m high, with the **lavatory** beneath (slot ~25 cm over a shaft);
- **stores**, sometimes a stable;
- at the back, the **main room or "chapel" (papāhum)**: altar 1 m wide × 0.35 m high, pedestal 0.60 m square × 1 m, incense niche with flue. **Family vault beneath the floor**, up to 3.2 × 2 m; babies in bowls.

Drain shafts ~1 m wide, lined with clay rings, to ~10 m deep [A]. Few or no windows on the street, except shops [A].

**Measured template, 1 Old St** (from the repo plan, ±0.3 m): block ~23.5 × 10 m; court 6.9 × 5.5 m; two parallel back rooms 3.4 × 8 m and 1.9 × 8 m; two small lobbies on the N; narrow service strip 1.2–1.5 m deep on the S.

**Roof.** Poplar poles, matting, reeds, matting, mud: ~0.25 m thick, draining inward or through projecting poplar gutters [A/I]. Used for sleeping, drying and storage; a rentable *rugbum* loft is attested [A]. Parapet 0.4–0.8 m [S].

**Storeys: disputed.** Woolley: two floors with a wooden gallery round the court. Stone and VDM: one floor, stairs to the roof. O&E: two at Sîn-nādā's house. **Recommended mix [S]:** 65% one storey, 25% one storey plus roof loft (3 × 4 × 2.2 m), 10% two storeys (6.5 m) with gallery. This also makes the roofline climbable.

**Doors.** Wooden leaves on pivot stones outside; reed-panel doors inside [A]. Ordinary doors tan and unpainted; red-ochre doors to avert evil [gk, S use].

### 3.6 Neighbourhood chapels [A]

On corner plots with stepped reveals and steps up from the lane; small paved court with brick altar; stoup carved with men and birds; reed-and-wood screen door; statue in a niche; a water-buffalo skull. Terracotta guardians: bull-man 0.61 m, painted **bright red with black beard and eyes**; goddess with flowing vase 0.73 m; snake-decorated clay box. Footprint ~8 × 10 m [S]. Ideal landmarks: one per ~50 houses.

---

## 4. Materials, colour and light

### 4.1 Base palette (v1 tokens, reusable)

| Material | Hex | Shade |
|---|---|---|
| Mudbrick/mud plaster | `#B9A07A` | `#8F7656`, deep `#6B5640` |
| Trodden earth; dust; wet mud | `#A48B6A`; `#D8C49C`; `#6E5A45` | |
| Baked brick: normal, plum, greenish-yellow | `#B0673F`, `#8C4A3F`, `#C9B47A` | all three attested; mix 65/20/15 [S] |
| Bitumen | `#1F1B19` | grey-brown when dusty |
| Whitewash; smoked | `#EDE6D6`; `#D3CBBB` | |
| Reed dry/green | `#C8B273` / `#7E8A4A` | |
| Palm frond/trunk; poplar | `#4F6B3A` / `#7A5E3E`; `#A68A5E` | |
| Canal; glint; flood water | `#4E7A7C`; `#8FB2AE`; `#8C8A6A` | |
| Barley green/ripe | `#8BA654` / `#D9B861` | |
| Terracotta; tablet clay | `#B97A4E`; `#C7A27C` | |
| Copper; silver; haematite | `#B87333`; `#C9CCD0`; `#3A3436` | |
| Wool cream/brown; madder; ochre | `#EFE3C8` / `#9C8466`; `#9E3B2E`; `#C08A3E` | |

### 4.2 Light grades [S]

| Time | Sun | Sky zenith / horizon | Ambient shade | Fog | Mudbrick reads as |
|---|---|---|---|---|---|
| Dawn | `#FFC58A` | `#6F86A8` / `#F0C9A0` | `#8E98A6` | `#D9C2AC`, 600 m, plus canal mist | `#C99B72` |
| Noon | `#FFF4DC` | `#7FA9CC` / `#DCDCCB` | `#A9A79C` | `#CBD2D3`, 2.5 km | `#D6C19A` |
| Dusk | `#FF9A52` | `#4A5A86` / `#E88F5A` | `#7A6A78` | `#C99A78`, 1 km, hearth smoke | `#C4804F` |
| Night | moon `#9DB2E0` | `#1E2433` / `#2A3A66` | `#161B29` | `#1E2433`, 400 m | `#3E4254` |
| Dust storm | `#D9A05C` | `#B98A55` | `#A98555` | `#BC925E`, 40–80 m | flat ochre |

Art direction [S]: ground and walls are nearly one hue, so contrast must come from **light and shadow, bitumen black, palm green, water, cloth and copper**. Courtyards are light wells; let bounce light do the work.

### 4.3 Surfaces and wear

- **Ground:** trodden earth, ash spills, potsherds, bones, dung, straw, broken brick, date stones; damp round doors [A rubbish, S mix].
- **Walls:** straw glinting in plaster, hand-smoothed swirls, erosion groove at the foot, runnels below gutters, salt bloom to 0.5 m, replastered patches in lighter tan [I/gk].
- **Bitumen** is rare in houses: drains, tanks, boats, altars, quays, ziggurat [A].

### 4.4 The damage timeline

| When | Look | Grade |
|---|---|---|
| Autumn 1740 | Wall standing, then coming down. City **not burned**, houses lived in | [A/I] |
| 1739 | Raw rampart; brick carts; some shut-up houses, fallen roofs (houses changed hands cheaply); soldiers about | [I] |
| Spring 1738 | People leave after the end of year 11, with little time to pack | [A] |
| After | Reed doors ajar, dust drifts, tablets on floors, looters' holes into vaults; *then* fires, 7 Quiet St among them | [A sequence at sites, I citywide] |

No massacre layer or street skeletons are recorded. Do not show a sacked city in 1740. A burnt house = roof poles fallen into rooms, walls baked orange `#B5603A`, soot `#2B2522`.

---

## 5. Street life and props

**Pottery [A unless noted].** Mostly plain buff, cream or red; a few burnished brown-black bowls; crude bitumen lozenges, zigzags and drips on jar necks. Forms [gk for sizes]: tall round-based storage jar 0.6–0.9 m sunk in floor or on a stand; water jar 0.35 m; carinated cup 0.12 m; shallow bowl 0.2 m; strainer; beer vat with bottom hole over a second jar; long reed drinking straws. Box-shaped incense burners with white-filled incisions, one with snakes.

**Trade.** Balance scales with two pans; haematite **ovoid weights (64.5%) and ducks (19.3%)**, shekel ≈ 8.4 g; sealed bags of scrap and ring silver, *no coins* [A]. Barley in sacks, baskets and measured *sila* pots (~1 l). Tablets 5–10 cm in clay envelopes, seal-rolled; cylinder seals 2–3 cm worn on the body, worshipper-before-god scene [A].

**House goods.** Beds with cord or reed webbing and short legs, reed-seated chairs (terracotta models) [A]; stools, chests, mats, saddle querns, horizontal ground looms, spindle whorls, saucer lamps, water-skins [gk]. Charcoal troughs and clay braziers; no iron.

**Terracottas [A].** Plaques ~10 cm: harpists, wrestlers with double belts, a man with leashed monkeys, a monkey fluting, mastiff, embracing couples, bull-men, **Humbaba masks**. Model boats, chariot, rattles. Collectibles and stall stock.

**Boats [A capacities].** 10–60 *gur* (~1.9–11 t), crews of 1–6, towed upstream. Suggested models [S, dimensions gk]: reed canoe 4 × 0.9 m; bitumen-coated bundle boat 7 × 2 m; plank cargo boat 12–14 × 3.5 m with arched mat cabin; round coracle 2–4 m. Pole 4 m. Clear water under bridge 2.5 m.

**Transport.** Donkey carries ~75 kg [A]. Ox-cart with driver hired at 180 sila a day [A, law]: solid tripartite wheels ~0.8 m [gk]; quay, fields and south quarter only. Sledge for heavy brick [gk]. Seeder plough with funnel, two oxen [gk].

**Water-lifting.** LH 259–260 fine theft of a "water-wheel" (5 shekels) and "shaduf" (3) in King's old translation; newer ones read ploughs or field tools [gk], so treat the shaduf as [I]. Shaduf: 3 m post, 5 m beam, mud counterweight [gk].

**Animals.** Donkeys, sheep, goats, pigs, oxen, dogs including mastiffs, geese, doves, fish [A]; temple buffalo in the marsh (Charpin's reading) [I]; performing monkeys [A plaques]; ducks, kites, egrets, storks, jackals at night [gk]. Horses very rare. **No camels, chickens or cats in packs** [gk].

**Plants.** Date palm (12–20 m, 6–8 m spacing), tamarisk, Euphrates poplar, pomegranate [gk], barley, sesame, onions, leeks, camel-thorn, reeds [A mostly].

**Signage.** None attested in streets. Writing lives on bricks, stelae, door sockets, seals and tablets. Signal trades by goods, smell, a hung pot or a bundle of reeds [S].

**Emblems.** The **lunar crescent**, horns up, on a pole or gate; bull [gk/I]. Stelae in the precinct [A].

**Prices for the economy (docs, goods.md).** Barley 0.40 rising to 0.66 shekel a gur; sheep 1.3; goat 0.75; pig 1.1; ox 12.6; slave 18–25; labour 1 shekel a month; house rent ~1.2 a year.

---

## 6. People

**Bodies and hair.** Dark-haired. Mature men often bearded, workers sometimes clean-shaven [gk]. Women: long curls under a band [A figurines].

| Type | Dress and kit | Grade |
|---|---|---|
| Labourer, porter | Loincloth or knee kilt in undyed wool; bare chest; headpad | [A/gk] |
| Townsman | Wrapped ankle or calf skirt, **fringed shawl over the left shoulder**, belt, round cap or turban | [A] |
| Merchant | Finer fringe, seal on a cord, staff, one lunate gold earring | [A items] |
| Woman | Plain fringed ankle-length wrap, or flounced dress; spotted cloak, chevron bands; choker of beads, granulated discs, bracelets, anklets | [A figurines] |
| Priest | Shaven head and chin, long clean pale linen, bare feet | [gk] |
| Lamentation singer | As above, drum or harp | [gk/I] |
| Soldier (*rēdûm*) | Kilt, broad belt, copper or leather cap, spear ~2 m, socketed axe, net or cloak; big shield for a few. No uniform | weapons [A figurines], kit [gk/S] |
| Officer | Fringed robe, curved sword, attendant with a tablet-box | [S] |
| Slave | The *abbuttum*, a distinctive cut or lock whose shape is unknown; a few fettered. **No branding** | [A] |
| Fisher, marsh man | Loincloth, net, trident, reed bundles | [I/gk] |
| Tavern-keeper | Full wrap, pinned; strainer, jars; a woman of standing | [A role, S look] |
| Child | Naked or short wrap | [gk] |
| Babylonian king (image only) | Cap with a deep upturned brim, long robe | [A] |

**Cloth.** ~75% natural creams, browns and greys; ~15% ochre and dull madder borders; ~5% strong red; ~5% blue-grey or purple on the rich [S]. **Feet.** Mostly bare; leather or palm-fibre sandals for travel and status [gk].

**Carried [S].** Head-baskets of brick, water jars, reed sheaves, fish on a cord, a goat on the shoulders, a baby in a shawl.

---

## 7. Sound, smell and shouts

**Layers by place [S mix; sources as marked].** *Lanes:* querns grinding from dawn, babies, pigeons, dogs, pestles, looms. *Schools:* boys chanting sign lists [A curriculum]. *Precinct:* harps, *balag* laments [A genre], the kettledrum *lilissu* [gk], the "roaring" oven [A], doves. *Quay:* tow-gang chant, poles knocking, caulkers, donkeys, haggling. *Fields:* shaduf creak, ox-calls (a genre of ox-driver songs existed [gk]), frogs, partridge. *Night:* dogs, jackals, frogs, a watchman, snoring from roofs in summer.

**Smells (convey by haze, flies and barks).** Baking bread, hot sesame oil, fish, dung smoke, beer mash, bitumen, wet mud, latrine, cedar and juniper incense.

**Shouts.** The repo records no street cries. The Akkadian below is composed [gk], except where noted; have it checked before voice recording.

| Use | Line | Meaning | Status |
|---|---|---|---|
| Greeting | *lū šalmāta* | "may you be well" | attested letter formula |
| Blessing | *Šamaš u Marduk liballiṭūka* | "May Šamaš and Marduk keep you in good health" | attested; at Ur swap in *Sîn u Ningal* (plausible) |
| Fish | *nūnū! nūnū balṭūtum!* | "Fish! Live fish!" | plausible |
| Dates | *suluppū ṭābūtum!* | "Good dates!" | plausible |
| Bread | *akalum emmum!* | "Hot bread!" | plausible |
| Beer | *šikarum ṭābum!* | "Good beer!" | plausible |
| Haggle | *kī maṣi?* / *kaspam šuqul!* | "How much?" / "Weigh out the silver!" | plausible |
| Guard | *iziz! mannum atta?* | "Stop! Who are you?" | plausible |
| Guard | *kanīkka kullimanni!* | "Show me your sealed tablet!" | plausible; tablet checks at toll [A] |
| Hue and cry | *šarrāqum! ṣabtāšu!* | "Thief! Seize him!" | plausible |
| Fire | *išātum!* | "Fire!" | plausible |
| Come / clear off | *alkam!* / *atlak!* | "Come here!" / "Go away!" | plausible |
| Donkey row | *imērka kīl!* | "Hold your donkey!" | plausible |
| Hymn (Sumerian) | *Nanna zà-mí* | "Praise be to Nanna" | attested doxology type |
| Lament (Sumerian) | *a uru₂-ĝu₁₀* | "Alas, my city" | attested genre phrase |

Barks from real letters and texts [A]: "I am well, do not worry." "Don't you know that I have nobody but you?" "Last year thieves broke into my house and took everything I had." "I weep every day." "This is nice!" (sarcastic). "If you want to take them, take them; if not, go away!" (Ea-nāṣir, as quoted by Nanni). "My partner is blaming me for everything." Schoolmaster: "Why are you late?"

---

## 8. Time, light and season

**Sun** at 30.96° N [computed; obliquity ~23.9°].

| | Noon altitude | Sunrise / sunset bearing | Daylight |
|---|---|---|---|
| Winter solstice | 35° | 118° / 242° | 9.9 h |
| Equinox | 59° | 90° / 270° | 12 h |
| Summer solstice | 83° | 62° / 298° | 14.1 h |

With 3.4 m walls, a 3 m lane running E–W gets no sun on its floor at winter noon (4.9 m shadow) but nearly full sun at summer noon. The ziggurat's stair face looks bearing 55°: it glows after sunrise and falls into shade by mid-morning in winter, about noon in summer. **Stage arrivals at dawn.**

**Calendar (modern Nasiriyah proxy; year starts in spring) [A/I].**

| Month | ≈ | Weather and land |
|---|---|---|
| VIII | Oct–Nov | **Game opens 1740.** Sowing, first rain, river low |
| IX | Nov–Dec | Mud, rain, storms |
| X | Dec–Jan | Coldest (lows ~6 °C), wettest |
| XI | Jan–Feb | Cold wind, green barley |
| XII | Feb–Mar | Shearing, river rising |
| I | Mar–Apr | Harvest starts, **flood** |
| II | Apr–May | Flood peak, gold fields, threshing. **Game ends spring 1738** |
| III | May–Jun | Heat, brick-making |
| IV–V | Jun–Aug | Dust, glare, 43–47 °C, low river |
| VI | Aug–Sep | Date harvest |
| VII | Sep–Oct | Ploughing |

Annual rain ~100 mm, nearly all November–April [A]. Summer *shamal* (NW wind) raises dust [gk].

**Moon.** Months begin at the first visible crescent [A]. Tie phase to date: day 1, thin crescent in the west after sunset, setting within the hour; day 7, half moon, sets ~midnight; day 14–15, full, rises at sunset; day 28–30, dark. At this latitude the spring crescent lies almost flat, like a boat [gk], which is Nanna's image. **Full moon: lanes navigable. Moonless: near-black.** That is a stealth calendar, and in Nanna's own city the moon is a character.

**Festivals [A from receipts c. 1880; observance in 1740 not attested].**

- **I:** harvest *akītu*, first-fruits, procession to Eridu, great lamentation *circling the city*
- **II:** *Elūnum* of Ningal
- **IV:** lamentation; "birds eaten by Nanna"
- **VI:** Ninazu, for dead priestesses
- **VII:** sowing *akītu*; **"boat of light"** procession
- **X:** *Ezem-mah*, the Great Festival

**Night light [I/gk].** Sesame-oil saucer lamps (`#F2B55A`, radius 2–3 m), torches at gates and temples (6–8 m), oven mouths, embers on roofs. No street lighting. The shut door with a lit crack under it is the default night view.

---

## 9. Mischief grounded in evidence

Law-code penalties below are written ideals. Actual enforcement at Ur is mostly unrecorded, so scale freely [I]. An *awīlum* is a free man of standing, a *muškēnum* a commoner. 1 mina = 60 shekels = 5 years' wages.

| Verb | Evidence and build | Consequence |
|---|---|---|
| **Roof-running** | Party walls, flat mud roofs, stairs [A]. Lane gaps of 2.5–3 m are a running jump; alleys a hop; loft walls a climb. Weak roofs give way [S] | Waking sleepers, shouting. A burglar who breaches a house may be **killed at the hole** (LH 21) |
| **Digging through walls** | The law assumes burglars cut mudbrick [A] | same |
| **Snatching from stalls** | Cook-shop hatch at 1 m [A] | Robbery: death (LH 22). In play: chase, beating, restitution |
| **Stealing temple goods** | Ganunmah stores [A] | Death, and for the receiver (LH 6) |
| **Loosing or stealing animals** | Donkey sheds [A] | LH 8: **30-fold** if a god's or the palace's, **10-fold** if a *muškēnum*'s, death if you cannot pay |
| **Riding a donkey** | Mounting-block [A]. Sit well back on the rump; no stirrups [gk] | Trampling claims [S] |
| **Boat theft, racing** | Small boats, towpaths [A] | LH 236–240: whoever wrecks a boat pays for it and the cargo |
| **Swimming, hiding in reeds** | Canals, harbours, marsh [A places]; breathing reed [S] | Boats and dogs search |
| **Dodging the toll** | Officer boards boats and checks for a royal tablet [A]. Smuggling proper is attested at Kaneš, not Ur | Seizure, fine |
| **Breaking pots, dams, dykes** | Neglected dykes: pay for drowned barley (LH 53–55) [gk] | Compensation; sold up if you cannot |
| **Brawling** | Wrestler plaques [A] | LH 202–205: strike a superior, **60 lashes with an ox-whip in public** [A]; between equal *awīlum*, 1 mina; between *muškēnum*, 10 shekels; a slave who strikes an *awīlum* loses an ear [gk]. Bones and eyes: like for like among *awīlum*, 1 mina for a *muškēnum* |
| **Tavern** | *Sābītum* sells on credit [A] | She must **seize outlaws or die** (LH 109), and may not buy from slaves (LE 15): no safe house, no fence. Short measure: thrown in the water (LH 108) |
| **Sneaking into the precinct** | Gatekeeper and sweeper rota [A]; slip in with a broom [S] | Thrown out; thief's death if carrying goods |
| **Bribing guards** | "Gifts" and patronage attested; no document names a bribe [A/I] | A witness, or a rival's lawsuit |
| **Eavesdropping** | Offset lobbies, open courts, roofs [A plan] | Rumour system |
| **False accusation** | LH 1–3, 127 [A/gk] | Flogging, half-shaved head |
| **Looting at a fire** | [A law] | **Thrown into that fire** (LH 25) |
| **Hiding a runaway slave** | [A law]; fettered slaves may not pass the gate (LE 51) | Death (LH 16) |
| **River ordeal** | LH 2, on sorcery [A]: plunge in; the river decides | Set-piece swim |
| **Tomb-robbing** | Vaults under floors; looted after 1738 [A] | Ghosts, oath-breaking [S] |
| **Gaming** | Twenty-squares board is Ur's own but far older, and still played; clay board and knucklebones [A]. No gambling record found | Stakes in barley [S] |
| **Wrestling, footraces** | Wrestlers [A]; Šulgi's boast of running Nippur–Ur and back in a day [A hymn]; race on the rampart [S] | Prestige |
| **Fowling, fishing** | Temple fishermen, "birds eaten by Nanna" [A]; throw-net, trident, clap-net [gk] | Temple fishing rights: rent or a fight |
| **Heckling, monkeys, dogs** | Monkey leaders, mastiffs [A plaques] | Comic chaos |

**Wanted ladder [S on attested roles]:** stallholder and neighbours → ward overseer (*wakil bābtim*, attested 1741) → gate-keeper and watch → Abisum's soldiers → elders at the gate of Nanna, judges, oath at Dublamah. If a robber escapes, the city pays the victim (LH 23–24), so *neighbours have a motive to chase you*. Lose heat by water, reeds, roofs, a household's protection ("he is a member of my household"), or restitution.

---

## 10. Confidence and traps

**Solid:** wall outline and size; ziggurat base; Gipar and Ganunmah plans; street widths and rising levels; house layout; named houses; wall slighted, dwellings spared; departure after year 11.

**Disputed, choose and move on:** river side (use west); storeys (use the mix); "chapel" as shrine or main room (use both); city population; how the final destruction was done, and by whom.

**Silent, freely invent:** ziggurat top; gates; kārum's position; harbour life in the 1740s; street cries; textile colours; soldiers' kit; lay access to temples; market layout.

**Common errors to avoid:** the Neo-Babylonian temenos wall; the restored ziggurat as new; Nabonidus's palace; Kassite fort and Dublamah; Early Dynastic royal-tomb treasures as current goods; Pazuzu; camels, iron, coins; carts in lanes; Ishtar Gate blue; "Abraham's house"; an en-priestess in office; a city already in ashes in 1740.
