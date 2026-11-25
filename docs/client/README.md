# Client

The client is what the player sees and touches: the drawn city, the panels laid over
it, the tablets, and the first minutes that teach the game. It conforms to
[`../README.md`](../README.md). It holds no rules. The engine
([`../engine/README.md`](../engine/README.md)) decides everything; the world
([`../world/README.md`](../world/README.md)) supplies maps, people, signs and text.
`docs/reference/web-style-guide.md` does **not** apply here.

Validation: [`client.validation.md`](client.validation.md).

## 1. Contract with the server

| Rule | Detail |
|---|---|
| Technology | TypeScript modules (strict), no framework and no runtime npm dependencies in the page. One bundling step: `npm run build:web` runs esbuild on `web/src/main.ts` into `src/back-to-ur/web/dist/main.js` (with a source map). The Node server serves `web/index.html`, `web/styles/`, `web/fonts/` and `web/dist/` as static files. |
| Sound | None. The client is silent (operator ruling): no audio element, no Web Audio. |
| Drawing | The city is drawn on one HTML `<canvas>`. Panels (dialogue, trade, tablets, ledger, commissions, map, codex, court, combat, rite, ending) are HTML/CSS over it. Pictures inside panels (portraits, scale, tablets, badges) are inline SVG or small canvases. |
| Assets | No bitmap art. Every picture is drawn in code, deterministically. The only binary files are the vendored fonts and their licences. |
| Network | `GET /api/content` once at boot; `GET /api/games/{id}` for the player-visible view; `POST /api/games/{id}/actions` with one action; the response carries the new view and an ordered list of events. No other host is ever contacted. |
| Free vs. action | Walking inside a district is client-side and free. Interacting with a place or person, and moving between districts, are actions. |
| Randomness | The client never reads the game seed or game id as a source of variation. All visual variation is seeded from content identifiers (district id, tile coordinates, person id) and from the date and watch in the view. Given the same view, the drawn city (ground, buildings, ambient motion) is therefore identical in every game. |

The client never optimistically changes state. After an action it shows a short
"the scribe is writing" state (the cursor becomes a stylus; the interaction prompt
dims) until the response arrives, then presents the events in order.

## 2. Art direction

Evidence references in this section: **R1740** = `reports/Ur 1740 law trade city life.md`,
section "Month viii shows a walled oval losing its wall" and its named subsections;
**MC** = `research_notes/Ur 1740 law trade city life/material_city.md`, numbered
sections. "Attested", "inferred" and "invented" carry their meaning from the
overview's evidence marks.

### 2.1 The idea

Ur is seen from a little above, like a clay model of itself, drawn the way the
city's own terracotta plaques are made: flat warm shapes, soft dark outlines, a few
tones per surface. Almost everything is mud, baked brick, reed, palm and water, so
the colour of the city is the colour of earth under changing light; strong colour is
rare and therefore meaningful: madder-dyed cloth, the red of a shrine guardian, a
lamp in a doorway, green barley. The slighted wall is always somewhere in view, raw
and pale, and the ziggurat's dark mass stands over the skyline.

### 2.2 Palette

Every colour drawn by the client comes from this table (tokens in
`src/palette.ts`, mirrored as CSS custom properties). Shading variants are made by
mixing two tokens or by the light grade (§2.6), never by introducing new hues.

| Token | Hex | Material and use | Evidence |
|---|---|---|---|
| `mudbrick` | `#B9A07A` | Sun-dried mudbrick and mud plaster, wall tops, dry ground in quarters | Attested: mudbrick above baked footings (R1740 Houses) |
| `mudbrick-shade` | `#8F7656` | Wall faces in shade | — |
| `mudbrick-deep` | `#6B5640` | Wall bases, doorway reveals | — |
| `mud-wet` | `#6E5A45` | Lanes and banks in the rains | Attested: lanes become "a quagmire" (R1740 Streets) |
| `earth-trodden` | `#A48B6A` | Street and alley surfaces | Attested: trodden earth (R1740 Streets) |
| `dust` | `#D8C49C` | Summer ground, haze, dust storms | Inferred: Woolley's sandstorms (R1740 Seasons) |
| `whitewash` | `#EDE6D6` | Courtyard faces of rich houses, temple surfaces | Attested: interiors "often, but not invariably, whitewashed" |
| `whitewash-smoked` | `#D3CBBB` | Whitewash greyed by smoke | Inferred (MC §4) |
| `baked-brick` | `#B0673F` | Footings, quay, temple walls | Attested: baked-brick footings and fronts |
| `baked-brick-plum` | `#8C4A3F` | Kiln-flared bricks ("plum red") | Attested (R1740 Houses) |
| `baked-brick-pale` | `#C9B47A` | Hard light bricks, "greenish yellow" | Attested (R1740 Houses) |
| `bitumen` | `#1F1B19` | Boat hulls, temple floors, stela bases, darkest outline | Attested: bitumen courts and bases (R1740 Temples) |
| `reed-dry` | `#C8B273` | Reed mats, doors, cut reed bundles | Attested: reed doors and mats |
| `reed-green` | `#7E8A4A` | Living reed beds | Inferred |
| `palm-green` | `#4F6B3A` | Date-palm fronds | Attested: palm groves near the gates (R1740 Approach) |
| `palm-trunk` | `#7A5E3E` | Palm trunks, palm-log posts | Attested: palm logs as posts |
| `poplar` | `#A68A5E` | Poplar roof poles, door leaves, stall benches | Attested: poplar poles |
| `canal` | `#4E7A7C` | Canal and river water | Attested: broad waterway outside the wall |
| `canal-light` | `#8FB2AE` | Ripples, reflections | — |
| `flood-silt` | `#8C8A6A` | Flood water over fields | Inferred |
| `barley-green` | `#8BA654` | Young barley | Attested: sowing in month viii, harvest i–iii |
| `barley-gold` | `#D9B861` | Ripe barley, straw, threshing floors | — |
| `wool-cream` | `#EFE3C8` | Undyed wool cloth; panel ground | Inferred: wool everyday (R1740 People, general) |
| `wool-brown` | `#9C8466` | Undyed dark wool, cloaks | Invented |
| `madder` | `#9E3B2E` | Dyed cloth, fringes, the shrine guardian's red | Guardian red attested; dye colours not sourced, so madder cloth is invented |
| `ochre` | `#C08A3E` | Secondary dyed cloth, terracotta figures | Invented |
| `terracotta` | `#B97A4E` | Ovens, pots, plaques, coffins | Attested: plain buff/red pottery |
| `clay-tablet` | `#C7A27C` | Tablets | Attested (tablet clay colour varies; chosen middle value) |
| `clay-tablet-shadow` | `#7A5A3E` | Wedge impressions, tablet edges | — |
| `clay-tablet-light` | `#E2C9A2` | Lit wedge walls, fresh clay | — |
| `haematite` | `#3A3436` | Weight stones | Attested: haematite weights |
| `copper` | `#B87333` | Tools, axes, vessels | Attested: wrought copper |
| `silver` | `#C9CCD0` | Silver pieces on the scale | Attested: weighed silver |
| `dawn` | `#8E98A6` | Dawn grade, mist | — |
| `lamp` | `#F2B55A` | Lamp and oven light, focus ring | — |
| `night` | `#1E2433` | Night grade | — |
| `moon` | `#2A3A66` | Night hue (the `color` pass of the night grade) | — |
| `ink` | `#2B231C` | All UI text and line work on light grounds | — |
| `sky-haze` | `#CBD2D3` | Vignette skies only | — |

There is **no blue other than water and sky**, and no saturated green other than
barley and palms. Nothing is pure black or pure white.

### 2.3 Viewing angle and tile size

- Top-down with a slight oblique: the ground plane is seen straight on; anything
  with height (walls, palms, people, ovens, stelae, the ziggurat) is drawn with its
  **south face visible** and its top shifted up the screen.
- Logical tile `T = 32` px. Wall face height `H = 16` px (half a tile); city-wall
  remnants and temple walls `H = 24`; the ziggurat's stages `H = 32` each.
- A wall tile at grid (x, y) draws its cap over `[x·T, y·T − H, T, T]` and its south
  face over `[x·T, (y+1)·T − H, T, H]` only when the tile to the south is not also a
  wall of the same kind.
- Draw order is row by row from north to south; within a row, ground first, then
  objects and figures sorted by their foot y. When the player is hidden by a wall
  cap, a 40 % outline of the player is drawn over it so the player is never lost.
- Zoom levels are 1, 1.25, 1.5, 2 and 2.5. The client picks the largest zoom at
  which at least 18 tiles fit across a desktop viewport and at least 11 across a
  phone viewport; the player can step it with `+` and `-`. Outlines snap to whole
  device pixels at every zoom.
- Line weight: every outline is 1.5 px × zoom, drawn in the local fill darkened by
  mixing 55 % toward `bitumen`. Only bitumen objects use `bitumen` itself.

### 2.4 Seeded variation

Every drawn element that repeats takes its variation from
`variant(districtId, x, y, kind)`: a 32-bit FNV-1a hash of the string
`"{districtId}:{x}:{y}:{kind}"` seeding a mulberry32 generator (integer maths with
`Math.imul`, so all browsers agree). Each tile kind exposes a **variant signature**,
a short tuple of the choices made (for a house wall: baked-course count, brick bond
offset, crack pattern index, stain index). If a tile's signature equals that of its
west or north neighbour of the same kind, the next variant in sequence is taken, so
**no two orthogonally adjacent tiles of the same kind are identical**. Edges of
walls, fields and banks are jittered by up to 2 px per segment so no straight edge
reads as ruled.

### 2.5 How each tile type is drawn

The world's legend (`docs/world/districts.md`, column "Tile id") maps characters to
tile ids; the client maps **ids**, not characters. The table below has exactly one
row per legend id. Place letters are drawn as the tile the world legend names for
them (`courtyard`, `roof` or `street`), except that a letter standing inside an open
court (at least three of its four neighbours `temple_court` or `courtyard`) is drawn
as that court's ground tile: the place is marked by its door and sign, never by a
lone roof block in the open (the Ningal temple in the precinct). A place's floor
(walkable only by a player inside it, §6) is the roof and court ground behind its door;
a floor that would run out onto open ground other than through that door, or that holds
another place's door, is not behind it. Its letter is then an open place at the door,
with no floor of its own, and is drawn as the street it stands on (the Gate of Nanna
before the ziggurat's door; the Gipar court, crossed to reach Ningal's temple). Exit digits as `street` (or `quay` for a
boat exit) with a worn path marker. An unknown id is drawn as `earth-trodden` and
fails the content-coverage test (§11). Evidence column refers to
the source used for the look.

| Tile | Drawing | Variation | Season and time | Evidence |
|---|---|---|---|---|
| `wall` (city wall remnant) | Thick block, `H = 24`. Cap is broken mudbrick with a jagged top edge; the face shows courses of `mudbrick` with patches of `baked-brick`. Where the wall is slighted, fresh broken faces are `baked-brick-pale` mixed with `dust` ("scars"). | Break profile, scar positions, brick bond | Scars are bright in month viii/Si 10 and darken one step per two months toward `mudbrick-shade`. Rain gullies appear after the first rains. | Inferred: demolition of upper wall and gates, breaches, pale scars (R1740 "Destroying the wall") |
| `rampart` | Broad bank drawn as contour hatching in `mudbrick` and `mudbrick-shade`; worn footpaths cross it; brick heaps scattered. | Hatch angle, heap placement | Gullies deepen through the rains; mud fans at the foot; dust in summer. | Attested rampart 25–34 m wide; its weathering inferred |
| `rubble` | Heaps of broken brick, mixed pale fresh breaks and old dark pieces; occasional basket left on top. | Heap shape, count 2–4 | People quarry bricks by day (ambient). | Attested brick robbing (R1740 "Destroying the wall") |
| `street` | `earth-trodden` with 3–6 small seeded marks: sherds (`terracotta`), straw (`reed-dry`), dung (`mud-wet`). No ruts, no paving. One tile in 25 has a refuse heap against a wall. | Marks, heap | Rains: swap to `mud-wet`, puddles that reflect the sky grade. Summer: lighter, `dust` drifts at wall bases. | Attested: unpaved, refuse thrown in street, no wheeled traffic in lanes |
| `alley` | As street but 20 % darker, more refuse, and in shade from walls on both sides at all watches except midday. | As street | As street; puddles linger one day longer. | Attested blind alleys |
| `house_wall` | Cap of mud plaster. South face: a lower band of baked-brick courses (3 to 20 courses, drawn as 2 to 10 px of alternating header/stretcher brick with 1 px joints), mudbrick plastered above with straw flecks and vertical rain streaks. **Corners are rounded** (a 4 px radius where a wall turns). **No windows** on street faces. | Course count (richer districts use the upper range), streaks, cracks | Rain streaks darken in the rains; a whitewashed inner face only where it faces a courtyard. | Attested: footings by wealth, rounded corners, blank fronts (R1740 Houses, Streets) |
| `door` | Arched opening in a south face; solid wooden leaf in `poplar` turning on a visible pivot side; raised threshold line. Inner doors are reed panels in a frame. | Arch height, leaf open/closed | Evening and night: lamplight spill from inside (`lamp`, 30 %) when the house is occupied. | Attested arched doors, pivot stones, reed doors |
| `courtyard` | Square baked bricks, 3 × 3 per tile, joints in `mudbrick-deep`; a drain hole at the court's centre tile; pot stands. | Missing or cracked bricks, pots | Wet sheen in rains; washing on lines (ambient). | Attested brick-paved court with central drain |
| `water` (canal, moat, river) | `canal` water with a bank line of `mud-wet`; two-tone ripple strokes; reeds at bank corners. | Ripple phase, bank reeds | Level: low in summer (bank exposed), brimming in months i–ii. Sky tint follows the watch. | Attested waterway; seasonal levels inferred |
| `quay` | Baked-brick revetment with a `bitumen` coping line; palm-log mooring posts; bales, jars and baskets. | Post spacing, cargo | Wet in rains. | Attested quay wall (resistivity); details inferred |
| `field` | Plot with furrow lines at a per-plot angle; small irrigation channel ticks along one edge. | Furrow angle by plot, edge jitter | viii ploughed earth; ix sprouts; x–xii `barley-green` rising; i–ii `barley-gold`; ii–iii stubble and sheaves; iv–vii fallow, cracked, dusty. Flood water over low plots in i–ii. | Attested sowing viii, harvest i–iii; flood timing inferred |
| `palm` | Trunk with diamond leaf scars; crown of 7–11 fronds; shadow ellipse. | Height, lean, frond count | Fruit clusters green in v, yellow-red in vi–vii, gone after vii. | Attested groves; fruiting calendar inferred |
| `reed` | Clumps of vertical strokes with plumes. | Clump size | Green in rains and spring, `reed-dry` in summer, cut stubble in viii (reed-cutting). | Inferred |
| `shrine` (wayside chapel, altar, niche) | Corner building with steps **up** to its door, door reveals, a small red terracotta bull-man guardian beside the door painted `madder` with black beard and eyes. | Guardian present on one or both sides | Lamp in the door at night. | Attested Hendursag chapel and guardian (R1740 Streets) |
| `temple_wall` (and the ziggurat mass, §2.11) | `H = 24`, baked brick below and plaster above, with a rhythm of shallow buttresses and recesses every half tile. | Recess depth | Whitewashed upper face. | Buttress-and-recess rhythm inferred from Mesopotamian temples generally (not in the reports) |
| `temple_court` | Square baked bricks set in `bitumen`, in batches of older plum-dark and paler re-laid brick, worn paler along the ways between doors; bitumen-coated bases along the walls. In the Gipar's court C7 (the court round `place.gipar_court_c7`), a row of bitumen-coated stela bases along the north wall and a bitumen-coated bench along the west and east walls. A bitumen floor with reed-mat impressions is attested only for a room (Gipar room C20) and is not drawn on the map. | Brick batch, cracked bricks, worn way | Shines at midday. | C7 bases, bench and the platform set in bitumen: attested (UE VII pp. 54–55); C20 mat impressions: attested (UE VII p. 55); brick paving of temple courts: inferred from courts paved in burnt brick (UE VII pp. 20–21) — research_notes/Ur 1740 law trade city life/material_city.md §5, §4 |
| `stela` | Dark diorite slab (`haematite` mixed 30 % with `canal`) on a `bitumen` base, a tiny relief panel at its top. | Slab height | — | Attested Hammurabi stela in the Gipar court |
| `well` | Round brick-lined opening, rope over a post, a jar beside it. | Jar position | Queue of water-carriers at dawn (ambient). | Public wells attested; well-head form invented |
| `oven` | Terracotta beehive oven, open at the top. | Size | Glow and smoke at dawn and morning (bread). | Attested beehive oven |
| `roof` | Seen from above at 3/4: flat roof of reed matting under trodden mud (`mud-wet` edges, `mudbrick` top), a parapet line, a stair head at one corner; when the player is inside the place, roofs of that place fade to 30 % so the room below shows, drawn as `courtyard` floor in `mudbrick` | Mat pattern, stair corner | Puddles and sag after rain; drying grain or dates on roofs in summer and vii | Attested flat roofs and stairs to the roof (R1740 Houses) |
| `bridge` | Plank deck of palm logs on brick piers over `water`, rope rail on one side | Plank count | Wet sheen in rains | Inferred (R1738 bridge at the eastern gate) |
| `open` | Patchy `earth-trodden` and `dust` with scattered sherds, tufts of dry grass, a tethered goat one tile in 30 | Patches, goat | Green tufts in xi–ii; cracked in summer | Invented |
| `stall` | Narrow booth with a shutter hinged up as a sunshade and a raised wooden bench; goods on the bench (jars, fish, onions, bundles). | Goods | Shutters down at evening and night. | Booths attested; hinged shutter is Woolley's guess, so inferred |

### 2.6 Light by watch

The engine's view gives the watch. The client draws the scene, then applies a grade
(a full-screen fill with the given blend) and casts wall shadows as offset
polygons in `bitumen` at 25 % opacity. Transitions between watches cross-fade over
1.5 s (instant in reduced motion).

| Watch | Grade colour, blend, strength | Shadow offset (at zoom 1) | Extras |
|---|---|---|---|
| dawn | `dawn`, multiply, 35 % | 12 px toward west | Mist bands over canals and fields; oven glow begins; a pearly veil (`sky-haze` mixed 40 % with `whitewash`, screen 16 %, 6 % in rain) under a faint warm light from the east |
| morning | `wool-cream`, soft-light, 10 % | 8 px west | Smoke from ovens |
| midday | `wool-cream`, screen, 12 %; saturation −15 % | 2 px south | Glare: temple courts shine |
| afternoon | `ochre`, soft-light, 15 % | 8 px east | Long warm shadows in courts |
| evening | `madder` mixed 50 % with `night`, multiply, 30 % | 14 px east | Doorway lamps, stall shutters close |
| night | Three passes so the scene reads as blue moonlight, never brown: first `moon` with the `color` blend at 90 % (shifts hue to blue and drains warmth; `night` alone is too grey to carry the hue), then `moon`, multiply, 45 % (a multiply by the near-neutral `night` left the scene slate grey in `12-night-lamps`; `moon` darkens as much and keeps the blue), then a radial vignette of `night`, multiply, 30 % at the centre rising to 70 % at the frame edges. Lamp glows are drawn after all three passes so they stay warm. | none | Lamp glows: radial `lamp` additive, radius 3 tiles, 50 %; carried lamps on walking people; canal reflects lamps |

### 2.7 Season and weather

Seasonal appearance is keyed by the **tags** of the current month, which the view
sends as `time.tags` (taken from the month's `tags` in world `calendar.md`). This table
is the client's drawing of each tag; the month column only shows where the world puts
each tag.

| Month (approx.) | Tags | What changes on screen |
|---|---|---|
| viii (Oct–Nov) | sowing, first-rains | Ploughed fields with ox teams; reed stubble; first puddles; fresh pale wall scars; demolition gangs on the wall in the first month |
| ix–x (Nov–Jan) | rains, mud, cold | Mud lanes, puddles, wet sheen, people in cloaks, smoke lies low |
| xi–xii (Jan–Mar) | rains, green | Tall green barley, showers, palms flowering |
| i (Mar–Apr) | flood, gold | Standing gold barley; the river rising: flood water over the low plots, brimming canals |
| ii (Apr–May) | flood, harvest | Barley cut: sheaves, stubble and threshing floors at work; flood water still over the low plots |
| iii (May–Jun) | stubble, heat | Stubble, threshing floors, first dust |
| iv–vi (Jun–Sep) | dust, glare | Pale ground, haze, short shadows, low canals, dates ripening |
| vii (Sep–Oct) | date-harvest | Dates being cut, palm climbers |

Rains, harvest months and the summer climate are attested or modern-proxy
(R1740 Seasons); the flood and date timing is inferred from general Mesopotamian
agronomy and is not in the reports.

Weather is engine state (operator ruling): the view's `time.weather.kind` is one of
`clear`, `cloud`, `rain`, `heavy_rain`, `wind`, `dust` (engine §5.3). The client draws
it and never decides it. **Mist** is not an engine kind: the client derives it, drawn
at dawn only, in months whose tags include `rains` or `flood`, when the kind is
`clear` or `cloud`. Drawing: **clear**; **cloud** (moving soft shadow patches);
**rain** (diagonal 1 px streaks in `canal-light` at 40 %, ripple rings on water and
puddles, a cool overcast cast of `canal` mixed 30 % with `sky-haze`, multiply 30 % —
12 % under cloud — and a pale `sky-haze` veil toward the top of the frame); **heavy rain** (double density, grade darkened 10 %); **wind** (palms and
reeds sway at double amplitude, washing flaps); **dust** (`dust` haze screen 25 %,
drifting particles, distant tiles fade); **mist** (dawn only, bands over water).

### 2.8 People

People are built from a **figure spec** (pure data) and drawn by one renderer at
about 1 tile wide and 1.5 tiles tall for adults. The style is the terracotta plaque:
flat body shapes, one shadow tone, an outline, a large almond eye as a dot from
three-quarter views. Silhouette, not colour, carries class, sex, age and role, so
figures read in greyscale.

**The player** is found at a glance: his shawl band is `moon` blue, a colour no other
figure wears, and he stands on a lamp-coloured ring edged in `ink`. When he first
appears and after each district change a small "You" label stands beside him at
shoulder height, pointing at him, for 4 seconds, the last second fading; it is hidden
while a panel or the dialogue band is open. The camera keeps him at the centre except
where the district's edge stops it; at the top and bottom edges it may pass the edge by the
chrome laid over the play surface (48 px for the strip, 72 px for the corner buttons), so the
player at an exit is never under the strip or the buttons.

| Part | Options | Evidence |
|---|---|---|
| Man's dress | Fringed tunic with a shawl over the left shoulder, belted; pleated skirt with tunic over one shoulder; loincloth (labourers, porters, boatmen) | Attested terracottas (R1740 People) |
| Woman's dress | Ankle-length fringed robe; flounced robe; cloak over it in the cold months | Attested terracottas |
| Head | Turban; bare with long hair; long curls or headband (women); shaven (priests) | Turbans, curls attested; shaven priests not sourced, so invented |
| Beard | Full beard (most adult men); none for boys and shaven priests | Bearded king and figures attested; general beard use inferred |
| Jewellery | Multi-row choker, disc earrings, bracelets, anklets (drawn as 1–3 dots or lines) | Attested |
| Feet | Bare by default; simple sandals for officials and merchants | Footwear not sourced; invented |
| Carried | Staff (elders, officials), basket on head, load on back with tumpline, jar on shoulder, cylinder seal on a cord at the neck (merchants, scribes) | Staffs attested; loads and seal cord inferred |
| Soldier | Fringed kilt with double belt, copper axe over the shoulder, a tall shield of reed or hide, no helmet | Axe over shoulder attested on a male figure; soldiers' kit not sourced, so the shield and the role marking are invented |
| Official of the king | Long fringed robe, staff, seal at the neck, attendants | Invented |
| Child | 0.65 scale, short tunic or naked if very young, a toy (rattle, knucklebones) | Rattles and knucklebones attested in houses |
| Elder | Stooped, staff, slower walk | Invented |
| Slave hair-lock | Only if the world content marks a person with it: a single lock at the back of an otherwise shorn head | The *abbuttum* is attested in OB law; its form is unknown, so the drawing is invented |

Cloth colour: most clothing is `wool-cream`, `wool-brown` or `reed-dry`; wealthier
people have one `madder` or `ochre` fringe or border. Colour is seeded per person
from their id within the limits their role allows.

Behaviour: people **idle** (weight shift, head turn, a gesture from their role every
2–6 s, seeded), **turn to face the player** within 2 tiles, and **keep to their
schedules**: the view gives each person's current place; when the watch changes,
those in the same district walk to their new place along a path, others leave by
the nearest district edge. No anonymous passers are drawn: every figure in the city
is a named person who can be spoken to (`docs/world/townspeople.md`). Townspeople
walking between their spots at the change of watch give the streets their life. A person whose
view entry has `at_door: true` (engine §5.4: the place is closed to them, or they
are waiting) is drawn standing on the street tile in front of that place's door,
and can be spoken to there.

**Everyone is someone** (overview pillar; engine §17.2 `district.people`). Every figure
the client draws is an entry of the view's `district.people`: the principal people and
the townspeople present in the district this watch. The client invents no figure and
draws nobody the view does not send. Each entry gives `id`, `name`, `met` (until the
player has spoken with him the client shows the role words only), `title` (the role
words), `spot` with its tile (`x`, `y`) or `place` (with `at_door`), `looks`, and
`situation` once known; the client places a person at his spot's tile, else at a free
walkable tile inside or before his place as today. A principal's `looks` is null: he
is drawn from his role as before.

*Figure from `looks`.* The engine sends `looks` as tokens, one per part, from this
vocabulary (world entries give them in words; the content converter reduces them to
tokens): `build` (`lean`, `stout`, `small`, `tall`, `broad`, `stooped`, `heavy`, `medium`), `age`
(`child`, `youth`, `adult`, `old`), `sex` (`m`, `f`), `garment` (`loincloth`, `tunic`,
`fringed_tunic`, `robe`, `flounced_robe`, `kilt`, `cloak`), `colour` (a palette cloth
token: `wool-cream`, `wool-brown`, `reed-dry`, `madder`, `ochre`), `trim` (a second
cloth token or null: a fringe, border or sash), `head` (`shaven`, `turban`, `bare_hair`,
`long_hair`, `headband`, `cloth`, `hair_lock` for the slave lock), `beard` (bool), and
`carried` (one of `staff`, `basket`, `jar`, `seal`, `net`, `pole`, `rope`, `tablet`,
`tools`, `bread`, `spear`, `axe`, `toy`, `none`). The renderer builds the figure spec from
these exactly (§2.8 parts table), seeding only what the tokens leave open (pose, the
idle gesture). Two neighbours never look alike: the world gives them different looks.
A principal (no `looks`) is drawn from his role, varied by his index among the principals
of his district in id order (cloth, build, height, and for the rich the trim), so that two
principals of one role in one district differ. A tool, run by the tests on the whole cast,
compares every pair's coarse likeness (sex, scale, build, dress, head, beard, cloth, trim,
what is carried, stoop, cloak, lock); a pair that matches is a content defect, listed in
the test as a known twin until the world gives them different looks.

*Idle acts.* Each person does something of his trade where he stands, from his role and
activity: mending a net, carrying, grinding, hauling a rope, leaning on a staff, writing,
playing (children hop), sweeping, praying, weighing, calling wares, digging, poling,
stirring a pot or a vat, begging, playing music, resting. The act is a loop of two or
three poses at a seeded pace, never in step with a neighbour's; under reduced motion it
holds one pose. Where the old drawing had nameless workers (ploughmen, shaduf men, boat
crews, threshers), the tool stands idle or is worked by a named person the view puts
there; a boat's crew is drawn only from named people (the opening's boatman is
`person.beja`).

*Crowding.* No two figures stand on one tile: the engine never puts two people on one
spot at one watch, and people at a place take its free tiles in id order; a spot whose
tile is taken, or lies on a place's floor or on a door's front, gives way to the nearest
free street tile (the door's front is kept for whoever waits at that door). Figures
yield to the player: a figure on the tile the player walks into steps aside to a free
neighbouring tile and back when he has passed. Walking into an edge is never silent for
long: the third refused step against the same edge within four seconds is said once as his
thought, "No way through here." and, when the guide leads somewhere, "Your house: in The Old
Quarter."; not again for that edge. *Density by watch* is not set by the
client: it is whoever the view sends, which follows the people's hours (many at the
quay at dawn and in the morning, few at midday, most at home at night).

*Talk.* Every drawn person carries the interaction prompt "Speak with {name}, {title}"
(§5.3); a person not yet met shows the role only: "Speak with the net-mender". The
dialogue (§5.4) offers "And you?" with every person. Presence follows the engine
(§5.4): in the street, a person at his spot or waiting at a door is present; inside a
place, those in it. A person at an open place (a market, a landing) is met inside it, so
the player steps in first; one at his spot is met from the street, so a player standing
on an open place's floor steps out first.

### 2.9 Animals, boats, smoke, birds

| Thing | Drawing | Evidence |
|---|---|---|
| Donkey | Grey-brown, long ears, panniers or a rider's cloth; tail flick idle | Attested donkey stalls and donkey transport |
| Sheep | Woolly oval, small dark head; in yards and herded on fields | Attested |
| Pig | Low dark body; in alleys and refuse heaps | Attested pork in diet, boar figurines |
| Dog | Lean pariah dogs in lanes; a collared mastiff at rich doors | Attested dog and mastiff figurines |
| Goose | White-grey, in courtyards and by canals | Geese on Ningal plaques and chair-backs (attested); live geese inferred |
| Water buffalo | Only on marsh and canal edges, wallowing | Attested skull; marsh herds in the earlier report |
| Ox team | Pair with yoke and plough in month viii fields | Inferred (oxen attested in texts) |
| Boat | Dark `bitumen` hull with upcurved ends, a reed cabin with an arched roof, a pole or oars; 1–6 crew; tow-men on the bank pulling a rope | Arched-cabin boats on terracotta chair-backs attested; crews attested |
| Smoke | Soft rising puffs, 4–8 overlapping circles drifting with the wind, from ovens, ranges and kilns | — |
| Birds | Doves on roofs, egrets on canal edges, a kite circling over fields; three-stroke shapes with wingbeat | Doves attested in figurines; others inferred |

### 2.10 Ambient motion

Every district has **at least three kinds of animated ambient element** visible
from its entry point in daylight: chosen from water ripples, palm and reed sway,
oven smoke, washing on lines, birds, quarrying at the wall, porters, animals,
boats. On a festival day (from the world calendar) a **procession** walks a looped
route in the precinct and old quarter in the morning. It is made of named people only:
the priests, temple officials and diviners the view puts in the district that watch, in
id order, take the parts in turn — a standard with a ram's head on a staff, a drum, a
lyre, two bearers with the god's crescent emblem in a small boat-shrine carried on poles
between them, a priest, offering bearers with a lamb and baskets — and walk about a tile
apart; with fewer than four such people there is no procession. In the precinct it walks
from the Gate of Nanna to the great court and back, starting a few steps on from the
point of the loop nearest the player, so it is in view. All festival day the temple doors there are garlanded, lamps
stand lit at the gates, the altars smoke and townspeople line the way. The
procession's route and form are invented; the ram's-head staff is attested; festival observance in 1740 is
unattested.

**Reduced motion** (on when `prefers-reduced-motion: reduce` or set in Settings):
water, sway, smoke and birds freeze on a single pose chosen by the seed; weather
particles become a static overlay; watch cross-fades and district vignettes are
instant; people still change position but without walk cycles; the camera snaps
instead of easing. No information is carried only by motion.

### 2.11 The wall and the ziggurat

- **The slighted wall.** The rampart is a wide earth bank with stretches of broken
  wall and gaps through which paths run. In month viii/Si 10 demolition gangs pull
  bricks from the top (ambient; the year-11 name records the destruction; the gangs
  are inferred). Through the game the scars weather, gullies deepen and brick heaps
  shrink as people carry bricks away.
- **The ziggurat.** In the precinct district it is drawn as a massive stepped block,
  three stages of `H = 32`, cased in dark baked brick set in bitumen (inferred from
  Ur-Nammu's casing; its 1740 finish is unknown), the upper stages redder, with Ur-Nammu's
  three stairs (a central flight and two side flights along the face of the lowest stage,
  meeting at a gatehouse) and low sun raking along the stage faces at dawn and evening. The summit
  shrine is a small, plain, low block, slightly hazed, with no detail: its form is
  unknown. This drawing is accepted by the operator and marked **inferred** on the
  precinct's place info and in `codex.ziggurat` and `codex.ziggurat_top`. Elsewhere, the ziggurat appears in **district vignettes**: when the player
  moves between districts, a skyline strip (side view, 1.2 s, silhouette in grade
  colours, under the current watch's sky: dawn grey-blue, morning pale blue, midday
  dust-white glare, afternoon haze, evening ochre under dusk, night `night` over `moon`; clouds
  only when the weather is cloud or rain; the warm first light only at dawn) shows the view from the new district (the small drawn picture at the head of a place card follows the watch in the same way: dawn sky at dawn, day sky from morning to afternoon, dusk sky with the evening grade at evening, night sky with a `moon` multiply at night): the rampart, palms, rooftops and the
  ziggurat. The map shows its plan. In districts next to the precinct, its long
  shadow crosses the ground in the afternoon and evening.
- The ziggurat is never drawn with the 1980s reconstructed façade, a blue top, a
  temple with columns, or more than three stages.

### 2.12 What must never appear

| Never | Why |
|---|---|
| Camels | Anachronism (reports flag the camel figurine as doubtful) |
| Coins, minted money, counted pieces | Silver was weighed |
| Iron, iron braziers | Anachronism (Woolley's braziers flagged) |
| Horses ridden in town, chariots in lanes | Wheels "confined to country roads" |
| Glazed blue bricks, Ištar-gate dragons, glazed pottery, glass | Later periods |
| Assyrian winged bulls, lamassu, Neo-Babylonian or Persian imagery | Later periods |
| Pazuzu heads or masks | First-millennium; use Humbaba-type faces if a demon face is needed |
| Paved streets, street lamps, drains into streets, windows on street fronts, awnings, a market square | Not attested or contradicted |
| Papyrus, scrolls, ink, paper | Writing is on clay |
| Chickens, cats | Presence not checked in the reports; leave out |
| Gore, blood pools, explicit sexual imagery | Tone rule in the overview |
| Placeholder art: grey boxes, letters standing for tiles, debug outlines, coordinates, FPS counters (outside a debug flag) | Quality |

## 3. Charm requirements

Each statement is checkable by a unit test (U) or a screenshot judgment (S).

| # | Statement | Check |
|---|---|---|
| C1 | No two orthogonally adjacent tiles of the same kind have the same variant signature, in any district. | U |
| C2 | No straight drawn edge (wall cap, field edge, bank) runs more than 6 tiles without jitter. | U |
| C3 | Every district has at least three kinds of ambient emitter within 12 tiles of its entry point. | U, S |
| C4 | Every person idles at least every 6 s, turns to face the player within 2 tiles, and stands at the place the view assigns for the watch. | U (behaviour tables), S |
| C5 | The arrival screen reads as a place: a reviewer can name at least three things in it (boat, water, palms, wall, people) without labels. | S |
| C6 | Every daytime street screenshot shows at least one person or animal in motion pose. | S |
| C7 | All outlines share one weight at a given zoom. | S |
| C8 | No colour outside the palette appears in any screenshot (checked by sampling against tokens and their grade mixes). | U (palette-only drawing API), S |
| C9 | Two games given identical views draw identical pixels. | S (rite pair), U |

### 3.1 The city must read as buildings

Seen from the street, a first-time player must be able to tell at a glance what is a
house, what is a street, where the doors are, and which doors can be entered.

- **Street against building.** Trodden street earth and roof tops differ clearly in
  value: roofs are the lighter, drier tone, streets the darker, and every building
  edge that faces south or east shows its wall face with a cast shadow on the street.
- **One house, one shape.** Each place's roof is drawn as a single outlined mass with
  its own parapet line; neighbours differ in tone (plain mud plaster, fresh
  whitewash, weathered whitewash, patched), in parapet height and in what lies on the
  roof (mats, drying dates, jars, a ladder head, washing, a sleeping platform).
  No two adjoining houses share tone and roof furniture.
- **Doors are visible and marked.** Every door is drawn as a dark arched opening in a
  wall face with a threshold. Doors of places the player can enter carry a small
  sign of what the place is, drawn in the world's own terms (a beer jar and straw
  for the tavern, a balance for a merchant, a tablet for the school, a painted
  guardian for a chapel; the sign is the place's `sign` in the content bundle, and
  a place whose `sign` is null has no door sign), and the place's name appears when
  the player is within two tiles. The name is a DOM label owned by the UI layer,
  positioned over the door from the renderer's `placesNear` anchor; no text is drawn
  in the canvas.
- **Courtyards are open.** A courtyard shows as an open well in the roof mass with
  its floor, a hearth or oven, jars and people in it.
- **Baked brick shows wealth.** Footing courses are visible on wall faces, taller on
  richer houses.
- **Night is blue.** At night the scene reads as moonlit blue with warm lamps, and
  buildings stay distinguishable from streets.

## 4. Typography

| Face | Use | Licence | Why |
|---|---|---|---|
| **Noto Sans Cuneiform** | Cuneiform signs on tablets and sign glosses | SIL OFL 1.1 | Shared contract; full Unicode cuneiform coverage. Accepted by the operator although its glyphs follow a modern standard sign list, not Old Babylonian cursive of Ur in 1740; the game says so in `codex.sign_shapes`, linked from the tablet viewer's help line |
| **Gentium Plus** (Regular, Italic, Bold) | All reading text: dialogue, panels, names, transliteration, glosses | SIL OFL 1.1 | Designed for linguistic transcription: covers every diacritic needed (š ṣ ṭ ḫ ā ē ī ū â ê î û, subscript digits ₂ ₃ ₄, half brackets ⸢ ⸣); warm humanist serif that suits clay and reed without pastiche |
| **Gentium Book Plus** (Regular, Bold) | UI labels, top strip, buttons, small sizes | SIL OFL 1.1 | Heavier version of the same design for small sizes and darker grounds; same coverage, so a name never falls back to another font |

Files are vendored as WOFF2 in `src/back-to-ur/web/fonts/` with each `OFL.txt`.
`font-display: block` for at most 1 s, then fallback `serif`; screenshots wait for
`document.fonts.ready`.

Type scale (rem, root 16 px; the Settings text size multiplies the root by 1, 1.25
or 1.5):

| Role | Size | Line height | Face |
|---|---|---|---|
| Small label, badge text | 0.875 rem (14 px) — never smaller | 1.3 | Book Plus |
| UI text, top strip | 1 rem | 1.35 | Book Plus |
| Body, dialogue | 1.125 rem | 1.5 | Gentium Plus |
| Panel title | 1.4 rem | 1.25 | Book Plus Bold |
| Scene title, epilogue heading | 1.75 rem | 1.2 | Gentium Plus Bold |
| Cuneiform on tablet | 2 rem desktop, 1.5 rem narrow, scaled with tablet zoom | 1.6 | Noto Sans Cuneiform |

Prose measures at most 38 rem wide. Spacing scale: 4, 8, 12, 16, 24, 32, 48 px. The scale
gives rhythm, not one value everywhere: tight (4) inside a group (a choice and its hint, a
label and its value, the need marks), the items of a list 8 apart, and clearly more (16; 12
where the band must fit a window under 820 px high or a phone) between sections — the
conversation's transcript and its choices, the here view's people (a list of their own) and
what can be done there. Gaps between items and sections come from the scale.

## 5. UI design

### 5.0 One calm screen (the interaction model)

These rules govern every section below; where an older rule in this spec disagrees, this
section wins. They come from the operator's second play session (17 minutes: 60 notices, 2
cards and 5 lesson bubbles; 20 clicks on "×" and 23 on the ground to close things; a
conversation that closed and reopened at every sub-choice; the player moved when he pressed
`E`; "attested" everywhere).

**What the screen shows in play.** The city; the top strip (§5.2); one prompt (§5.3); the
corner buttons; and nothing else until the player acts. At 1440×685 the city fills the
window under the strip.

**1. One thing at a time, and nothing uninvited.**

- There are **no notice cards, no one-time cards and no lesson bubbles**, and nothing the
  player must dismiss. Nothing opens by itself, except the one view that answers what the
  player just did (entering a place shows its here view; a received tablet opens in the
  viewer; a summons, a fight, a dream and the ending open their scene).
- **The word of the day** (`data-id="word-line"`): one quiet line under the strip, centred,
  that fades by itself after its reading time (4 s plus 50 ms a character, at most 12 s; it
  stays while the pointer is over it) and is never in the way of a control (pointer
  events pass through it except on its text). At dawn it says the day in one sentence: the
  date, the festival if any, the day's news (`scheduled`, the first `festival` and
  `weather`), folded together ("The 8th of the month. Full-moon offerings today; the sky is
  clouded."). At a watch's turn it shows the watch's line (engine §5.1). Today's sentence
  stays in the strip's **today** spot (§5.2), where a click or focus shows it again.
- **What has happened** (the log, panel `log`, key `H`, the strip's scroll button): every
  event that has words and is not shown in an open view, newest first, grouped by day
  and watch, kept in the store for the game session (rebuilt from nothing on reload: the
  view carries the lasting record: requests, tablets, tasks, people). The log button carries
  a small mark (`data-new`) while there are lines the player has not seen; opening the log
  clears it. Identical lines of the same watch are kept once.
- **Lessons are spoken in the world.** A lesson is said by its speaker (engine §3.15): as a
  line of the open conversation or here view when the speaker is in it; else as **one line
  above the speaker's head** (a thought above the player for `self`, or when the speaker is
  not near — never put in a stranger's mouth),
  which fades after its reading time like the word line. It has no button. The client
  acknowledges it at once (`ack_lesson`) and adds its reminder to "What I have learned"
  (codex, Learned tab) silently. The opening thought (`lesson.arrival`) stays above the
  player until he first acts (a step, a key, a click), then fades.
- **Explanations** of the need marks, the record marks, the sun-path and the date are on
  hover and focus (a tooltip with the words) and in the menu's **Help**; never on a card.
- **A line above someone's head** (`data-id="line"`) is how the world speaks outside a
  view: a lesson, a person's words heard in passing, a door's answer, the player's own
  thought on a need or a refusal. One at a time per speaker; it fades after its reading
  time; it never takes a click (pointer events pass through) and never covers the prompt.
- Budget, checked by the session-shape playtest (§12): in the first minute of a new game
  the player dismisses nothing, and in a 15-minute session the number of things he must
  dismiss is zero. A "dismissal" is a click on a close control (×) or on the ground made
  only to close something.

**2. Conversation is one continuous thing** (§5.4).

- Pressing `E` (or clicking a person) to talk **never moves the player or the camera and
  never scrolls the page**. The player stays on his tile; held walking keys are released
  when a conversation or the here view opens, and walking keys do nothing while either is
  open (the arrows move between choices). No element is focused without `preventScroll`.
  The page never scrolls in play: `html` and `body` are fixed to the window
  (`overflow: hidden`), and every panel scrolls inside itself. This holds at 1440×685,
  1280×720, 1024×640 and 360×740 (`window.scrollY` stays 0).
- The conversation stays open from greeting to leave-taking. "Ask about…", "Show…",
  "More…" and "Other things…" change the list in place (with "Back"); the band is never
  closed and reopened within a conversation.
- The first thing shown is the person's **greeting, in his voice** (engine: `approach`
  greets). His appearance is a short caption under the portrait, never speech: its first
  phrase (to the first comma), at most 32 characters, cut at a word and never clipped; the
  whole appearance is its tooltip and on his card.
- The words of the conversation build a **transcript** that scrolls inside the band, the
  newest at the foot and in view; the player's own choices appear in it in small capitals
  ("You ask about the rent.").
- "Greet" is not a choice: the greeting is the opening.
- Showing the king's tablet shows it **inline**, as a small picture in the transcript
  with "Look at it" (opens the tablet viewer, whose "Back" returns to the conversation);
  no second window opens by itself.
- A request appears in the flow of talk: his words, then the request card above the
  choices (§5.4).

**3. Fewer, clearer verbs.** One interaction model, the same everywhere:

- `E` (or `Enter`, `Space`, a click or tap) on a **person** talks.
- `E` on a **door** enters; a door that cannot be entered now answers with one line above
  the door (its `line`), and at a private house where word can be left the prompt then
  reads "`E` Leave word with the servant" (a second `E` sends `leave_word`).
- `E` on a **way out** of the district travels.
- `E` **inside a place** on its own tile, or `E` with **nothing in reach** anywhere,
  opens the **here view** of where the player stands.
- **A hand-over is said in the conversation.** The here verb `give_errand` ("Give
  Amat-Ninsun the bread and beer") opens the conversation with the one it names and sends
  the `give` there, so "You give Amat-Ninsun…" and what follows (her supper, her thanks) are
  the first lines of its transcript; in a conversation with her the same words are the
  first choice. A hand-over is never a click with nothing said.
- **The here view** (panel `place`, §7.1) is the one view of a place: the things one can
  do here as plain verbs in the world's terms first — Eat, Drink, Sleep until dawn, Rest a
  watch, Trade with X, Store and take, Repair the roof, Work here, Study, Rites, Hire, Rent,
  Leave — each with its cost in time and silver, then who is here (each a choice: "Talk
  with Ummī-ṭābat, the cook"; two alike carry the name, "Talk with Urdu, the priest"), so
  what can be done is never cut off below a crowd at 655 px. Every item is numbered (the
  keys `1`–`9` choose the first nine). A verb that cannot be done now is shown greyed with the
  reason and what would make it possible ("Repair the roof — needs straw and clay; the
  quay booths sell them"), never failing on a click; a verb this place does not have is not
  shown at all (no "Drink water" where there is no water). The engine gives the verbs, their
  costs and reasons (engine §17.2 `here.verbs`); the client adds only the openers of other
  views (trade, storage, rites, court, hire, rent) that the view's actions allow.
- **Eating is obvious**: food carried can be eaten from the strip's food mark (one click
  eats the best food carried) or from the here view anywhere; buying a meal at a cook-shop
  or tavern ("Eat a meal here") eats it (engine `buy` with `eat`).
- **Sleep is obvious**: at home (or a lodging) in the evening and at night, "Sleep until
  dawn" is the first and primary verb; "Rest a watch" says that it is not sleep ("rest
  without sleeping"). Sleep is the one verb never shown greyed: it appears only when it
  can be done (labelled "until dawn"), so it is never offered in the morning.
- **The view fits.** At every viewport of rule 2 every choice of the here view and of the
  conversation is in view at once, never below the window or scrolled to (on a wide window
  under 820 px high they sit in three compact columns). The camera always frames the player
  at 40 % of the window's height (not the middle), so the band, at most 55 % of the window's
  height, never covers him; nothing re-frames when a view opens. At a larger text size
  (125 %, 150 %) the band may take up to 75 % of the height, in two columns, so every choice
  is still in view.
- The same keys everywhere: number keys choose in lists; `Escape` goes back one view and
  closes the last; clicking outside a view (on the city) closes it. The full map is §6 and
  is shown in the menu's Help.
- **One view at a time.** The corner buttons are **Tablets & debts** (`L`), **Tasks**
  (`J`), **People** (`P`), **Map** (`M`) and **Codex** (`C`); the log and the menu are in
  the strip. Opening a view closes the one open; a view opened from inside another (a
  tablet from Tablets & debts, a person's card from People or a conversation, trade from a
  conversation or the here view) replaces it and offers "Back" (`Escape`) to it. No view
  opens over another, except the small "From the record" popover (rule 4) and the artifact
  view it grows into (§5.14).

**4. Evidence without clutter: the record mark.** The words attested / inferred / invented
and source lines are gone from the play surface. Every thing the game shows about the past
still carries its mark and its source, one gesture away:

- **The record mark** (`data-id="record-mark"`, component `recordMark`): a tiny clay
  tablet, 12 px, in the world's own visual language: **solid** (filled clay with two
  wedge lines) for attested in the record; **half** (the left half filled) for inferred
  from evidence elsewhere; **outline** for made for the game. Shape alone tells them apart.
- Hovering, focusing or clicking it opens a small **"From the record" popover**: the
  meaning in a sentence ("In the record: found in the tablets and excavations of Ur or of
  its age." / "Inferred: reasoned from evidence elsewhere or from another date." / "Made
  for the game: invented to fill a gap.") and the full citation (the thing's source line).
  `Escape`, moving the pointer away or a click elsewhere closes it.
- **The originals.** When the thing leads to originals (engine §3.22, world `artifacts.md`),
  the popover gains one control under its source line that opens the artifact view (§5.14):
  "See the original" with a small thumbnail, "Read the text" or "The law". Nothing else is
  added to the play surface.
- **Placement, once per thing**: beside a person's name on his card and in the
  conversation's name plate (the only mark in a conversation); beside a codex entry's
  title; beside a place's name in the here view; on a good's row in the trade list only on
  hover or focus of that row; on a tablet's title in the viewer; on a sign's gloss card; in
  the epilogue record. Never on the drawn city, never in a choice or a line of speech. In a
  conversation and in trade at most one mark is visible, on the subject's name.
- **Where a reader goes looking** the source is written out: under a codex entry and on a
  person's card ("From the record: …"), in small italic.
- **Setting "Show the record"**: *marks only* (default) as above; *with sources*: the
  citation is also written under the place in the here view and under a good in trade;
  *hidden*: no marks on the play surface (conversation, here view, trade, tablet); the
  codex and the cards keep theirs. Remembered per browser.
- The three marks are explained once, at the head of the codex's first page ("About the
  record") and in the menu's Help.

**5. "Ask about…" is what this person can speak of** (engine §17.4). The list is the
engine's `here.person.topics`, in the world's terms: people they are tied to or know of
("Naramtani, her daughter"), places they keep or know, their work, what things cost, how
something is done, a custom they live by ("the roof before the rains"). Never a scholarly
heading. The answer is what they say, in their voice; when it matches a codex entry, the
entry is added quietly (a mark on the Codex button, a line in the log). Asked again, they
say "As I said: …" with the same substance. A choice whose answer will take time says so
before it is chosen ("(a while)", rule 6).

**6. Time made visible and fair.** The strip's **sun-path** (§5.2) shows the watch and how
far into it the day is, and moves visibly as moments pass. Any choice that will use up
noticeable time says so in its hint before it is chosen: "(a while)" for a moment, "(a
watch)", "(two watches)", "(until dawn)". Idle chat costs little (engine §17.4: the first
three topics put to one person in a watch take no time). The calendar is explained once in
the world's voice and the strip says which market day it is (§5.2).

**7. Needs guide rather than punish.** Before any need fails, the player has been told
plainly, by his own thought above his head and in the log, that he is hungry (thirsty,
weary) and where to eat (engine §7.1 `need_low` text); the food mark pulses (static under
reduced motion) and a click on it eats food carried. A refusal is said plainly, as the
player's own thought or in the view that asked, with what would make it possible: never
"The scribe could not record that". Prompts name the people of his own household by name
("Speak with Amat-Ninsun") and principals by their short role ("Speak with Ipiq-Marduk, the
toll inspector").

**8. A calm picture.** Checked by screenshot (§12 `56-calm-arrival`): at 1440×685 a new
game, ten seconds after control is handed over, shows the city, the opening thought, one
prompt, the strip and the corner buttons, and nothing else.

### 5.1 Panels over the canvas

- **Panel surface**: `wool-cream` with a faint woven texture (generated SVG pattern of
  1 px threads at 6 % contrast), a 2 px `ink` border at 70 %, 6 px radius, and a
  single border band of small chevrons in `madder` at the top edge (chevron-banded
  cloth is attested on terracottas). Text is `ink`.
- **Desktop (≥ 900 px wide)**: list panels (Tablets & debts, Tasks, People, codex, the
  log, the menu) open as a right-hand sheet 30 rem wide; scene panels (trade, tablet,
  court, combat, rite, map) open centred, at most 64 rem × 90 % height; the conversation
  and the here view share one band at the bottom, at most 52 rem wide, centred, at most
  48 % of the window's height. The canvas behind scene panels is dimmed 25 % and does not
  take input; behind a sheet or the band it is not dimmed, and a click on it closes the view
  (§5.0 rule 3) without walking.
- **One view at a time** (§5.0 rule 3): the host keeps at most one view open; opening
  another closes it, and one opened from inside another remembers it for "Back".
- **Narrow (< 900 px)**: every panel except the band becomes a full-screen sheet with a
  header row (title, close button). The band is a bottom sheet the full width.
- Opening and closing slide 12 px and fade over 160 ms (none in reduced motion).
- Every panel is `role="dialog"` with `aria-modal="true"` (dialogue band is
  `aria-modal="false"`), labelled by its title, traps focus while open, and returns
  focus to where it came from on close.

### 5.2 The frame (top strip)

A single quiet strip, 40 px tall, `wool-cream` at 92 % over the canvas:

| Left | Centre | Right |
|---|---|---|
| The **date** as a market day: the written day `time.date_day` as an ordinal ("the 8th"), the month's Roman numeral and the world's month name, the year from `time.yearname` in short form, e.g. "The 8th · month viii (APIN.DU8.A) · year 10 of Samsu-iluna", with four small dots under the day showing which of the month's four market days it is (●●○○); its tooltip and accessible name say "The second market day of the month. Four days of each month are lived: the 1st, 8th, 15th and 22nd; the days between pass quietly." Then the **sun-path** (`data-id="sun-path"`): a small arc of six segments, one per watch, the sun (a moon at night) placed at the watch plus the moments gone of it (`6 − time.moments_left` of 6), moving over 400 ms when it changes (at once under reduced motion), the watch word beside it, tooltip "Morning, about half gone. Talking costs little; work, rest and travel take watches." | The district name, and the place when inside one | The **today** spot (a small sun-and-cloud icon, `data-id="today"`): today's sentence on hover, focus or click (§5.0 rule 1); the **log** button (a scroll, `data-id="open-log"`, key `H`) with its new-lines mark; silver on hand drawn as a sealed bag icon with text ("4⅔ shekels 15 grains"); barley if held ("1 gur 30 sila"); need marks; the **menu** button (`data-id="open-pause"`) |

**The calendar, once.** The first time a new day dawns in a game (game day 2, written the
8th), the word of the day begins with the calendar in the world's voice: "The 8th of the
month: the market days come round on the 1st, the 8th, the 15th and the 22nd, and the days
between pass quietly." Afterwards it begins "The 15th of the month." and so on.

Silver and barley strings come from the formatter (§10): shekels with OB fractions
⅙ ⅓ ½ ⅔ ⅚ and grains (180 to the shekel), minas above 60 shekels. Wherever a sum or a
measure is written (frame, trade, ledger, place card, dialogue, lessons), the measure
words grain, shekel, mina, sila, bán and gur carry a dotted underline with their value
on hover (and on focus outside a control), from the bundle's glossary ("shekel: 180
grains, about 8.4 g of silver"). In the trade panel, the ledger and the place card a
sum also carries a small conversion in brackets: in full the first time a game shows
that measure ("2 grains (of 180 to the shekel)", "(of 60 to the mina)", "(of 300 to the
gur)"), compact after ("(180 = 1 shekel)"). First sight is remembered per game like a
first-use gloss (§9); a panel redrawn while open keeps the note it first showed. Whole shekels and their fractions need no note.

**Need marks** are small pictures, one per need in the view, each with four drawn
states, not bars or numbers: food = round flat loaf (whole, bitten, half, crumbs);
drink = beer jar (full, two-thirds, low, tipped empty); rest = sleeping mat (rolled,
unrolled, rumpled, a figure slumped on it); clothing = folded shawl
(new, worn, frayed, rags); house = roof (sound, patched, sagging, holed); donkey =
donkey head (fed, fine, thin, lying down), shown only when owned. The mat is drawn
from the side, large enough to read at 28 px. Each mark has a text label on hover and
focus and in its accessible name: the need, its state and what it means, e.g. "Food:
fed. You have eaten.", "Roof: sagging. It needs replastering before the rains." (the
house need is named for its roof). Three pips under each picture show what is left
(solid) and what is gone (open). At the two worst states the mark gains a thin `madder`
underline and the word "low" or "very low" under it, so the state does not rest on
colour. The pips are explained by the mark's tooltip and in the menu's Help, never on a
card. At the two worst states of food, drink and rest the mark pulses gently (a 2 s
breathing of its underline; still under reduced motion). **A click on the food mark eats**:
when food is carried it sends `eat` for the carried food that the engine lists first among
the here view's eat verbs (`here.verbs`, the most filling that is not kept for trade);
with none carried it opens the here view, whose Eat verb says where food is to be had now.
The drink mark does the same with drink; the others open the here view.
On narrow screens the strip wraps to two rows: date and watch, then silver and needs; the date is
short, still a market day: "The 8th · month viii · year 10".

There is **no clock, countdown, month total, progress bar or "days left"** anywhere (the
sun-path shows only where in the day it is).

The six corner buttons (bottom right on desktop, the bottom bar on narrow screens) are
Pack (`I`, panel `carry`, "What you carry"), Tablets & debts (`L`, panel `ledger`), Tasks
(`J`, panel `commissions`), People (`P`), Map (`M`) and Codex (`C`); `data-id` stays
`open-{panel}`. The silver in the strip is a button too (`data-id="open-carry-silver"`):
a click opens the same Pack view. Each shows its icon and its name;
on desktop the key as a small key cap beside it; its accessible name says both ("Tablets
& debts (key L)").

**The Pack view** (panel `carry`, title "What you carry"; opened by `I`, the Pack corner
button, a click on the strip's silver, or the clothing mark) is the one place that says what
the player has. It is a sheet like the other list views, in this order:

1. **Silver**: the silver on hand in shekels and grains with the gloss "180 grains make a
   shekel".
2. **Carried**: each good and item carried, one row each: its picture (the good's icon),
   its name with the record mark (popover as elsewhere), its quantity in its own unit
   ("10 minas", "2 flat breads"), its load ("½ load"), and one plain line of what it is,
   generated from the goods data — food ("Food; keeps 2 days"), drink, a garment or cloak
   ("Worn as a cloak"), the scale ("Your own scale and weights: you can weigh silver
   yourself"), else "A trade good, bought and sold by the {unit}". Under a good the player
   could sell, where it is bought, as far as he has been told it: an open sell errand's `usually`
   line, under the good its goal names (or, when the goal names none, the good the line
   names: "buys tin") (engine §16: "Sîn-rēmēni buys tin at the Landing Steps at dawn and in
   the morning, …"); with no such errand, nothing (the bundle does not carry who buys what,
   and the view does not guess). Actions in place, each only when the engine
   offers it: Eat, Drink, Wear. There is no Drop (the engine has no such action).
3. **Your load**: "Carrying 2½ of 5 loads", the pack picture, the carriers hired or owned
   ("with a hired porter"), and what carries more: "A porter is hired at the Landing Steps,
   a donkey at the Donkey Yard" (the first bundle place whose `services.kinds` has a
   `porter`, a `donkey`).
4. **Worn**: each slot worn with Take off, and the clothing need in words ("Your clothes:
   worn").
5. **Tablets carried**: their count, with a link "Tablets & debts" that opens the ledger;
   the seal ("Your seal: …") when the player has one, and the scale and weights he owns.
6. **At your house**: goods stored at home (`where: "house"`), read-only, with "Go home to
   store or take".

The view uses only fields the view and the bundle already carry (`player.inventory`,
`player.carry`, `player.worn`, `player.needs`, `player.seal`,
`player.weights_owned`, `tablets`, `jobs[].usually`, `jobs[].goal`, goods and places from the
bundle); no engine field is added for it. It works by keyboard (Tab through its actions,
Escape closes) and at 1212×655, 1440×754 and 360×740 with nothing clipped (it scrolls inside
its sheet). The needs and Rest stay where they are (the here view, the strip's marks).

### 5.3 Interaction prompt

When the player faces an interactable within one tile, a small label floats above it,
or above the player's head when that is higher, so it never covers him; its pointer
points at the interactable. It is hidden while any panel or the dialogue band is open:
the key glyph and a verb phrase from the view, e.g. "`E` Speak with Ṣilli-Amurrum,
baker". On touch, a round interact button (56 px) appears bottom-right with the same
verb. District exits show "`E` Go to the Old Quarter". If several interactables are
in range, the nearest faced one wins, a person before anything else; `Tab` from the canvas cycles them,
nearest first (ties by id), so in a crowd it steps from person to person outward. A person's
prompt is "`E` Speak with {name}, {title}" once met and "`E` Speak with the {title}" before.
Clicking or tapping a person walks the player to him and opens the talk.
Inside a place, only the people in it are in reach: someone waiting at its door
(`at_door`, engine §5.4) stands in the street and is met from there, not from the doorway.
Speaking with someone at an open place (no door: a market, a landing) that the player has
not entered sends `enter` for that place first, then `approach`, since the engine meets
people there only inside it; likewise a player standing in an open place steps out of it
(`leave`) to speak with someone in the street. Both keep the player on his tile (an open
place has no door to be set at). Nothing else is ever sent to bring someone into reach: a
person whom the player could reach only through a door (he is inside a place with a door,
or the person is) is not offered — no prompt, no "Talk with" in the here view — and if
asked for all the same (a click on him, a stale list) the player only thinks where that
person is ("Bēltāni is at the Quay Booths; I would have to go out to her.") and nothing is
sent. The here view lists under "Talk with" only the people the engine has present
(`here.people`), never someone the district lists at the place but who is at its door or gone.
Inside a place (or standing in an open one), the place's own letter tile, where the player comes
in, prompts "`E` Look around {place}" and opens its here view again (§5.0 rule 3), so its actions are
never only behind a closed panel.
**Guide.** (An off-screen label pinned to the window's edge is never under the word line or a speech bubble: it steps down below what it meets.) One small label at a time shows the way to the engine's lead, `view.guide.primary`
(engine §16 "The guide": only what can be done here and now and is wanted, the district he
is in first; at evening and night his house; with nothing doable, his house once named;
before the toll nothing); `guide.others` are the other open errands. When the lead changes
the client says `guide.why`, if any, once as the player's thought ("You have eaten; there is
no need of it now."). An open errand's `call` (engine §16 "The buyer calls out") is said as
one line above its person (`data-id="call"`) when the player passes within four tiles of
him, once per watch. It reads the errand's title: over the target when it is on screen ("▼ Something
to eat"; none over a place he is in, but over a person there); otherwise at the screen edge with an arrow pointing to it and where it is, the
target's name when it is in this district ("← Something to eat — The Quay Booths") or the
district it is in when it is in another, pointing to the exit on the road there ("→ Your
father's house — in the Old Quarter"). Every other open errand whose marker is on screen
shows a smaller label over it with its title and no arrow, so the others are seen where
they are; all of them are in the Commissions and on the map. Clicking or tapping a guide label
walks the player there as a click on its target does (§6), stepping out of the place he is in
first; when the target is in another district, to the exit on the road there, which takes him
through it. The guide carries `data-id="guide"`,
`data-onscreen` ("yes"/"no") and the errand title in `data-title`, for playtests. It is
hidden while a modal panel is open, and before the toll is paid nothing but the toll
inspector's prompt is lit (no errand is open, and the house is not yet named).
A place that cannot be entered now (engine §17.2 `district.doors`) shows the door's
`label` as its prompt ("`E` The Reed Boat — shut until the afternoon"); `E` shows the
door's `line` as one line above the door (§5.0 rule 1: who keeps it and when it opens; a
servant's answer at a private house, where the master is now and when the house receives;
the palace seal on the sealed house) and in the log, and sends nothing. At a private house
whose word can be left (`leave_word` in the view's actions), the prompt then reads "`E`
Leave word with the servant" until the player steps away; that second `E` sends
`leave_word`, whose answer (a `said` event naming the house and no person) is a line above
the door and in the log. Only a private house that an open commission (not an errand)
marks is tried with `enter` (the house-search lesson).

**Prompt words.** A principal is named with his short role: "`E` Speak with Ipiq-Marduk,
the toll inspector" (the role in words, engine `roleTitle`), "`E` Speak with the toll
inspector" before he is met. One person has one role word everywhere — prompts, the here
view, and what other people say of him (engine talk: "Ask Ummī-ṭābat, the cook-shop
keeper"): his title from people.md when it is a short noun (three words at most, no name in
it: "cook-shop keeper", "courier and agent"), else his role in words; a townsperson with his title as before. The people of the
player's own household (the view marks them `met` from the start, engine §24.6) are named
alone: "`E` Speak with Amat-Ninsun". With nothing in reach the prompt is hidden, and `E`
opens the here view (§5.0 rule 3).

### 5.4 Conversation

Bottom band (`data-panel="dialogue"`, the band of §5.1): portrait at left (96 px square,
72 px narrow) with the person's appearance as a short caption under it (the first phrase of
`public.appearance`, to its first comma or semicolon, when it is 32 characters or fewer;
else no caption, never a phrase cut off; italic, small; the whole on hover), name plate with the record
mark (§5.0 rule 4), role in small text; at right the **transcript** (`data-id="transcript"`)
and under it the choices. The transcript holds the conversation from the greeting on: each
line of the person (his `said` events, the lessons he speaks, his request's words, his
leave-taking), each choice the player took ("You: And you?", small capitals), and inline
pictures (a tablet shown). It scrolls inside the band, the newest line at the foot and
scrolled into view; nothing is paged. Choices appear as a
numbered list of buttons (`1`–`9` select; the arrows move between them). **Every choice is
reachable and visible** (#57): the band is at most 48 % of the window's height; the
transcript takes what the choices leave, at least three lines; the choice list beyond its
room scrolls inside the band; on a narrow screen the band is a bottom sheet up to 70 % of
the height; moving the focus to a choice (by `Tab`, arrows or its number) scrolls it into
view inside its list without scrolling the page, and a faint fade at the list's lower edge
shows there is more. This holds at 1440×685, 1280×720, 1024×640, 360×740 and at 150 % text.
**Lists change in place**: a choice that opens a list ("Ask about…", "Show…", "Credit…" when
it is a list, "More…", "Other things…") replaces the choices with that list and "Back"; the
band stays open, its transcript intact. A choice that
opens a list says in a few words beside it what the list holds: "Show… (your seal or
the tablet of the king)", "More… (give, attack, and more)". A choice whose answer will take
noticeable time says it (§5.0 rule 6). "Go on your way" says "(end the talk)", or, when the
person has asked for something, "(leave without giving it; he will still ask)". Opening a
view from the conversation (trade, credit, give, the tablet viewer, his card) replaces the
band; "Back" returns to it with its transcript, and so does talking to him again after
closing that view: the transcript is the conversation's, kept until he talks to someone
else or approaches him anew. An errand said in the conversation (engine §16 "Errands are
spoken") is his line, with a quiet sub-line under it, "New task: {title}" (`data-id="task-line"`).
A lesson that arrives while the conversation is open is a line of it, said by the person
talked to; a lesson that arrives under a view over the city (a rite, a scene) is held and
said when that view closes. The matter comes first: to an official who checks passes, before
it is shown, "Show him the tablet of the king — he asked for it" (not offered once shown,
`view.player.pass_shown`); with the person an open sale errand names, where he buys what the
player carries, "Sell your tin" (`talk-sell_errand`, the trade view on Sell and that good);
what an errand asks him to give, "Give what he asks: 36 grains, a fifth of a shekel" (the sum
as the giver says it). Portraits are drawn from the same figure
spec as the person on the map at 6× scale, bust in three-quarter view, with five
expressions drawn by brow and mouth lines: neutral, pleased, wary, angry, grieving.
When the person is no longer present after a reply (the watch turned and he took his
leave, engine §17.4), his last words stay and the only choice is "Go on your way"; the
client never offers a topic the engine would refuse with `not_here`. A request the person
makes (a loan asked for in `work`, a `said` event with `request: "lend"`) adds a choice that opens
the matching panel already filled in ("Lend him a shekel…" opens the credit panel on
Lend, with him and the amount set).

**And you?** A choice offered with every person (engine `talk` topic `self`): his
answer is his own line for the current beat of his storyline. **Requests of the
townspeople** (engine §17.4 `answer_hook`): the person's open request (below) adds two
choices, which send `answer_hook` with `take` or `refuse`; a loan request opens the credit
panel as above. The
**info card** of a person (opened from the name plate) shows his name, the meaning of his
name (`meaning`), his role, the record mark and his source written out, and, once heard,
the public line of his current situation (`situation`). With nothing heard yet it says
so in the terms of the meeting: "You have met; they have told you nothing of themselves
yet." once the engine has him met (in `people_met`, or met in the district), and "Nothing
yet: you have not spoken with them." only before any word, never in the middle of a
conversation.

*And you?* is among the first choices (after a request's two, before Show…), so it is
never folded under More…; the choices that fold first are "Ask about work", "Ask for news"
and "Show…", in that order. There is no "Greet": opening the conversation sends
`approach`, which greets (engine §17.4), and the greeting (`here.person.says`) is the first
line of the transcript. A `said` event's `about` names
the people it mentions: each mention of such a name in the transcript becomes a link (a
dotted-underlined button) that opens that person's info card; the name plate is such a
link too. The info card replaces the band and "Back" returns there; neither
takes the first focus, which goes to the first choice.

*The tablet shown in talk.* A `said` event with a `tablet` the player holds adds, after its
line, a small drawn thumbnail of that tablet in the transcript with the button "Look at it"
(`data-id="transcript-tablet"`); the viewer opens only when he chooses it.

*A request as a clear choice.* The view's `here.person.hook` (`id`, `kind`, `grains`,
`good`, `target`, `label`, `goal`, `place`, `qty`, `favour`) is the person's open request.
Before the player commits, the dialogue shows, under the person's words, a small
**request card** (`data-id="request-card"`) in short lines built from the hook:
*what* — its `goal` (e.g. "Bring her a jar of sesame oil — the oil-sellers on the Lane of
the Ovens have it", "Read the tablet aloud to him", "Hide him in your house until the boat
leaves"); *it costs or risks* — what the player gives or stakes, from the kind and fields
("2 shekels of your silver", "a watch of your time", "your silver: 1 shekel to Kuni",
"if he is found in your house, you answer for it", "you carry it; if you lose it, it is
held against you", "nothing but your word"); *in return* — the reward in the person's own
terms ("6 grains of silver", "3 onions", or the favour kind's words: "she will see you
get a better price", "he will put work your way", "he will speak for you to his people",
"he will tell you what he hears", "he will stand witness for you", "he will have a tablet
read for you, free", "his thanks"); and *where* — where the thing or person needed is
found (the `goal`'s own words when it says it; else the `place`, or the `target`'s name),
never more than the view sends. Its two
choices come first: the hook's own `label` as "Yes, {label}" (a label already starting
"Yes" is kept), or, with no label, words by kind ("Yes, stand witness for him", "Yes, look
for {target}", "Yes, carry word to {target}", "Yes, speak for him", "Yes, go with him to
{place}", "Yes, vouch for him", …); a kind the client does not know reads "Yes, do what he
asks". A hint beside it says in a few words what it involves. The other is "Not now". A
report keeps its own pair whatever its label: "Tell those who should know" / "Keep it to
yourself". A loan ("Yes, lend {target} a shekel…") opens the credit panel on Lend, filled
in for the one it is for. A refusal of `answer_hook` is said plainly in the dialogue, never
as a code: `cannot_read` "You cannot yet read well enough to read a tablet aloud before
witnesses.", `not_enough_silver`, `not_enough_goods`, `already_decided`, `not_here` and
`unknown_target` each in one sentence of what to do instead.

*The four hook events* (`hook_taken`, `hook_done`, `hook_refused`, `hook_lapsed`) share one
quiet presenter: while the talk with that person is open, the event's text is a line of the
transcript; otherwise it is a line of the log (and a line above him when he is in view).
None is modal and none interrupts walking.

*Info card* (panel `person`, "Who they are"): the name with its record mark and the meaning
of the name, the source written out ("From the record: …"), his title and home (a spot named by its description,
never an id), what he looks like (`public.appearance`), then what the player has learned:
the public line of his situation once heard, the last words he said to the player, where
he was last seen (place or district, date and watch), the people he is tied to among those
the player has met (each a link to their card), and, if a neighbour has told of it, that
he is dead or gone from the city. Nothing the player has not been shown.

*What the player knows of people* comes from the view (engine §24.6): `people_met` (who
was met, where and when last spoken with, the last words, the situation once heard, a
fate told), `requests` and `favours`. The client keeps none of it in browser storage, so
the People view, the info cards and the requests are the same after a reload, on another
device and in shot mode. A card's "Tied to" lists the people met whom he spoke of, or
who spoke of him (`people_met[].spoke_of`).

### 5.5 Trade

The panel is built around a **pictured balance scale**: a beam on a post with two
pans. The good on offer sits in the left pan, drawn by kind (jar, bundle of cloth,
sack, fish, loaf); the price sits in the right pan as **weight stones**: haematite
ovoids (sphendonoids) and duck weights, composed from the quote by the weight-set
layout function (§10): 1 mina, 10, 5, 2, 1, ⅔, ½, ⅓, ¼ shekel stones, then a few
silver pieces for grains. When a deal is struck the beam settles level over 600 ms.
Barley prices use a measuring vessel and heaped grain (vessel form invented).

Beside the scale: the good's name (its record mark beside it only while the good's row or
name is hovered or focused, §5.0 rule 4), quantity stepper (in the good's `lot`),
the counterpart's quote as text ("2⅓ shekels"), what the player holds, and buttons
for the trade verbs the view offers (buy, sell, leave). **Haggle** is a three-step
control under the quote: "their price" (`haggle: 0`), "offer a little less" (1),
"offer much less" (2); when selling the words read "ask a little more" / "ask much
more". **Weights** is a choice of whose stones go in the pan: "their weights"
(`theirs`, always), "my weights" (`own_true`) and "my other weights" (`own_false`),
each of the last two shown only when `player.weights_owned` includes that set; the
false set is drawn exactly like the true one. A **Check the weights** button sends
`check_weights` when the view offers it; the first time a game opens a scale, a line in
the world's voice under the weights says whose stones are in the pan and what checking
does ("These are the seller's own stones. Doubt them? Weigh them against true stones
where the standard weights are kept, or against your own set; it takes a watch."). The
client shows the quote the engine sends; it never computes a price or a refusal.

**Every Buy and Sell ends in a result line** under the scale (`data-id="trade-result"`,
`role="status"`): the engine's `bought` or `sold` line ("You buy flat bread for 2 grains of
silver."), a refused haggle or a caught weight, or, when the engine refuses the action, the
reason in the world's words with what to do instead ("Not bought: you cannot carry straw and
clay as well as what you carry (2½ of 5 loads); a donkey carries more: the Donkey Yard hires
them, or store goods at home."). A refusal is shown there and nowhere else in the panel; the
line stays until the next Buy or Sell or another good is chosen. **The trade view opens on
what an open errand asks**: on Sell with the good when an errand asks the player to sell
here (the tin), on Buy with the good an errand asks him to buy (bread). **Every radio group
always has a selection** (haggle starts on "their price", weights on "their weights"; the
settings' text size and record setting on their current value), drawn as selected.

The goods list highlights the selected good, which takes the focus and is scrolled
into view. The goods' pan shows the quantity: one picture per piece (per lot for
measured goods) up to three, and above the pan a small "×N" mark (or the measure,
"30 sila") when there is more than one. A line under the scale says the beam's lean in
words: "The beam leans to the goods until you put in their price." while quoting at
their price, "The beam leans further: you offer less than they ask." (or "you ask more
than they offer.") while haggling, "The beam is level: the silver balances the goods."
when struck. Beside "Carrying 2½ of 5 loads" the panel lists what is carried (four
goods at most, then "and N more").
**A price favour.** When the view's `favours` hold a `price` favour of a person whose
home district is this district, a line under the quote says "{Name}'s word goes before
you here: a tenth comes off your next purchase." (`data-id="favour-line"`), and the quote
and the stones in the pan are the price less that tenth (rounded down to a grain, as the
engine takes it, engine §24.5.2) (#60); after the
purchase the `favour_used` event's text is the panel's result line, before the `bought`
line. **A meal at a cook-shop or tavern**: when the view offers the eat verb for a good of
the market (`here.verbs` `eat_meal`), the buy button reads "Buy and eat" for that good and
sends `buy` with `eat: true`.

### 5.6 Tablet viewer

- "Ask … to read it" lists only the people present who can read (a scribe or a priest,
  engine §17.4 `ask_reading`), each with the fee (a scribe's reading; a priest's free
  when the temple trusts the player). With no reader present, the toolbar says who here
  cannot read and where a scribe or priest reads one. While the tablet is not fully
  readable, a line says where the signs are taught, by whom and at what cost a session
  (Awīl-ilim, the House of Tablets in the Old Quarter, `service.school`).

- A clay tablet rendered as a pillow-shaped body: rounded corners, a slight bulge
  shown by a soft radial shade from `clay-tablet-light` to `clay-tablet`, edges in
  `clay-tablet-shadow`, fine fingerprint and straw texture at 5 % contrast, faint
  ruling lines. Obverse and reverse flip with `F` or a button (a 300 ms turn).
- Signs are set in Noto Sans Cuneiform and stamped into the clay: each glyph drawn in
  `clay-tablet-shadow` mixed 32 % toward `ink` (plain `clay-tablet-shadow` is about
  2.6:1 on `clay-tablet`, under the 3:1 of §10), with a copy offset 1 px down-right in
  `clay-tablet-light` beneath, so wedges read as impressions lit from the top-left. Glyph edges are never
  blurred.
- **Known signs** take a thin dotted underline and on hover or focus show a gloss card:
  sign, reading(s) in italic transliteration, meaning in plain English, and record mark.
  **Unknown signs** show no gloss and no underline; focus on them says "a sign you
  cannot read".
- **Unlisted signs.** A line may contain `{"unlisted": n}` tokens: words whose signs
  the game does not draw (signs without a confirmed Unicode name are never guessed,
  world `signs.md`). Each is drawn as n small wedge groups made in code (not a font
  glyph), lighter than real glyphs, never glossed; focus says "signs this game does
  not draw". The codex entry `codex.sign_shapes` explains them and that the drawn
  signs come from a modern standard font, not 1740 handwriting.
- A toggle (`T`) shows two lines under each tablet line: transliteration and
  translation. Only what the character can read is shown: when the view sends the
  line's `translit` (the line is readable or was heard) it is shown whole; otherwise
  known signs show their reading, unknown signs and unlisted tokens appear as `x`, and translation appears only for the segments the view
  supplies as readable; the rest is "…". When nothing is readable the toggle shows
  "You cannot read this yet" and nothing else.
- **Seal impressions** are rolled bands across the surface: a low-relief presentation
  scene (a worshipper led by a personal god before a seated deity) generated from the
  seal's id, with an inscription panel drawn from the seal's `signs` in the view,
  following the same known/unknown/unlisted rule; `owner_known` names the owner only
  when the view sends it. Seal images are drawn as raised relief (the opposite light of wedges).
- **Envelope**: a second, thicker clay case drawn around a hidden inner tablet, with
  its own seals and a short text; opening it is an action, shown as cracks spreading
  and pieces falling away (instant in reduced motion).
- **Damage** from the view: broken corners (the outline cut and the break face drawn
  rough), flaking (patches where glyphs are erased), and cracks; signs lost to damage
  are shown in transliteration as `[...]`.
- Below the tablet: its ledger data in plain text that the view supplies (date line,
  parties, witnesses, seals present), each with the readable/unreadable rule.
- **A real tablet of the kind.** When the tablet's kind is known, the "Its wording" line's
  record mark carries a source line that ends "A real tablet of this kind: {citation}." (world
  `artifacts.md`, Real examples), so its popover leads to that original (§5.14).

### 5.7 Ledger and commissions

**Ledger** (`L`): the tablets held, as a list of small tablet thumbnails (same
renderer, low detail) with the readable summary the view gives, date, counterparty,
and state words from the view (held, settled, broken, voided, lost, uncollectable).
Filters by state. Selecting one opens the tablet viewer.

**Commissions** (`J`): each commission as a card: who asked, what for, reward,
for an errand its goal line ("To do: Buy bread.") and where it can be done now (the first
`markers` entry that is `now`: "Now: The Cook-Shop, in the Old Quarter"; else "Not now: …"),
with `data-id="goal-{job}"` on the goal line, and under it the errand's stable usual places
and hours (engine §16 `jobs[].usually`, `data-id="usual-{job}"`: "Sîn-rēmēni buys tin at the
Landing Steps at dawn and in the morning, and at the House of the Quay at midday and in the
afternoon."), the same whenever it is read; a goal of goods to hand over reads "Give
Amat-Ninsun 2 flat bread and a bowl of beer."; a `have` goal "Buy flat bread, or bring some
you carry." While an errand with `concerns: "tablets"` is open the Tablets & debts button
carries a mark. Then
the tablet it rests on (`jobs[].tablet`, opens the viewer), the dossier of clues
with their sources, the deadline as a date (never "days left"), and state. Its
`markers` are drawn on the map (§5.8). The client never says whether a
claim is sound; it shows only what the player knows.

**Asked of you in the town.** Below the jobs (first when opened from a request's notice),
each request of the view's `requests` (engine §24.6): the person (a link
to his card), the state ("asked", "your word given", "done", "refused", "lapsed",
"came to nothing" for a failed one, "let go" for a dropped one), his
words when he asked, the deadline as a date ("By 22/X/Si 10", from `until_label`, never
"days left"), what is offered in return (as in the request card), and a goal line with `data-id="goal-{hook}"`: the hook's own `goal`
as "Now: {goal}." when it has one, else by kind ("Now: find Erra-bāni and speak with them,
then go back to Bēja.", "Now: carry Bēja's word to Erra-bāni.", "Now: speak for Bēja when
the elders or judges next sit.", "Now: be at the rite when it is held.", "Now: lend
Ahu-waqar the silver…", else "Now: what you promised Bēja."); "Asked of you; not yet
answered. Speak with Bēja to answer.", "Done.", "You said no.", "Past doing now." for the
other states. Each card carries `data-id="request-{hook}"`. A taken request whose
target or place is in the district gets a smaller guide label over it ("Bēja asks for
them", "for Ilum-mālik"), `data-id="guide-minor"`, like the other errands'
labels; one elsewhere names its district on the card. A taken request has a **Let it
go** button (`data-id="drop-{hook}"`, with a confirm: "Let it go? {Name} will know you
did not do it.") that sends `answer_hook` `drop`. While three are taken, the section's
head says "You have promises enough to keep: three." (engine §24.5.6).

**Owed to you.** A section after the requests lists the view's `favours`: who (a link to
the card), the favour's `label`, and its `how` ("Ask him about work to call it in.",
"Used by itself at your next purchase in the Quay.", "Name her as your witness at a
hearing.", "Used by itself the next time you have a tablet read."). Each carries
`data-id="favour-{id}"`. With none owed the section is not shown.

### 5.8 Map

`M` opens the city plan drawn as a large clay **plan tablet** that slides out of a
wrapping cloth (the "unrolling"). Districts are incised outlines, the waterway is a
double line, the rampart a hatched band, the precinct's ziggurat a stepped
rectangle. Visited places are labelled in Gentium; unvisited ones are blank outlines.
Visited places and districts come from `player.visited_places` and
`player.visited_districts`. The player's district has a small figure marker labelled
"You are here" (`data-id="you-are-here"`), at his place when he is in one, ringed by a
slow pulse; where the guide leads (`view.guide.primary`) is ringed and pulsing too, with its
title (`data-id="guide-target"`; no pulse with reduced motion). The plan is shown whole at
once; the cloth only flicks away over it (about 160 ms) and is removed when its animation
ends (or at once with reduced motion or in a shot), so nothing ever covers the plan; each
entry in an open commission's `markers` has a small knotted-cord marker on its
district (and its place when given). Plan tablets are known from later
Babylonia (the Nippur map is centuries later), so the form is inferred; labels are
in English, not cuneiform.

### 5.9 Codex and "what I have learned"

**People** (`P`, panel `people`): everyone the player has met, grouped by the district he
was last seen in, in name order; each row his name (a link to his card), his record mark
and title, where and when he was last seen, and the last words he said to the player. The dead and
departed stay in the list, their row saying "Dead, a neighbour told you." or "Gone from
the city, a neighbour told you." With nobody met, it says that everyone in the town can
be spoken with: walk up and press E. Each row carries `data-id="person-{id}"`.

`C` opens the codex as a right-hand sheet with tabs: **Learned** ("What I have learned":
the one-line reminders from lessons, newest first), then one tab per codex `topic` in content
order: people, places, law, money, trade, writing, food, houses, gods, calendar,
history, record ("About this game"). Spoiler entries never reach the client before
the ending (engine §3.17); after the epilogue they appear under "What the record
says". Each entry: title with its record mark, text, and the **source line** written out
in small italic ("From the record: Woolley and Mallowan 1976, Ur Excavations VII: The Old
Babylonian Period p. 25; published studies of Ur in 1740, summarised for the game"). At the
head of the codex's first page, **About the record** explains the three marks once, each
drawn: "Every person, place, custom and thing in the game carries a small clay tablet. A
solid tablet: it is in the record, the tablets and excavations of Ur or of its age. A half
tablet: it is inferred, reasoned from evidence elsewhere or from another date. An outline:
it is made for the game, to fill a gap. Point at a mark to read where it comes from."
Entries the player has just been told of (added quietly by talk, §5.0 rule 5) carry a small
"new" mark until opened; the Codex button carries a mark while there are such entries.

**The originals** (tab `ctab-originals`, after the topics and before "What the record says"):
every artifact of the bundle (engine §3.22), grouped under the kind headings of world
`artifacts.md` (Tablets, Letters, Laws, Inscriptions, Objects, Excavation records, Sign
forms), in content order. Each row (`data-id="original-row"`) is one button: a 40 px
thumbnail (or a small outline tablet when there is no picture), the title, and the first
sentence of what it is. A law collection's paragraphs are listed under it, indented, title
only. Activating a row opens the artifact view (§5.14). The codex search box also finds
originals by title and description. After the ending the spoiler originals join the list.

**The record mark** (component `recordMark`, §5.0 rule 4; used on the conversation's name
plate, info cards, People rows, codex entries, the here view's place name, trade rows on
hover, the tablet viewer's title, sign gloss cards, the title screen's names and the
epilogue record; never on the drawn city, operator ruling):

| Mark | Drawing (12 px clay tablet, pillow-shaped) | Colour | Popover meaning |
|---|---|---|---|
| attested | Solid: filled `clay-tablet`, two wedge lines in `clay-tablet-shadow`, `ink` edge | `clay-tablet` | "In the record: found in the tablets and excavations of Ur or of its age." |
| inferred | Half: the left half filled, the right open | `clay-tablet` | "Inferred: reasoned from evidence elsewhere or from another date." |
| invented | Outline: the edge only | `ink` | "Made for the game: invented to fill a gap." |

Shape alone distinguishes them; contrast of the edge against its ground ≥ 3:1. The mark is
a button (a Tab stop outside a choice, never a panel's first focus) whose accessible name is
"From the record: {meaning}"; hover, focus or click opens the **"From the record" popover**
(`data-id="record-popover"`, `role="tooltip"`): the meaning and, when the thing has one,
its source line. It sits beside the mark, never over what the mark describes (the name to
its left, the name's meaning and the portrait below it): to the mark's right, top aligned;
else to its left; only in a window too narrow for either, below it (above when below would
leave the window). There are no evidence words on the play surface and no one-time card.

A **source line** is plain words for the player (world `README.md`, "Source lines
shown to the player"): it names published works and topics, never a project file or
an internal report code.

### 5.10 Court and oath

A side-view tableau over a dimmed canvas, like a frieze: the temple gate (or the
judges' bench) at the centre, the parties left and right, witnesses behind, all in
the figure style at portrait scale. The case is summarised in at most three lines;
tablets in evidence are clickable. When the player is ordered to swear, the
statement from the view's `cases[].statement` is shown in full, quoted, and the
choices are one **Swear** button (`swear`), **Refuse** (`refuse_oath`) and **Settle**
(`settle`). The witnesses behind the player's side are listed by name under the tableau;
one who stands for the player by a favour (a `favour_used` of kind `witness`) is marked
"as {he} promised". There is no "swear truly" or "swear falsely" button: whether the
statement is true is for the player to know; the engine judges it.
Swearing plays the **oath scene**: the swearer raises a hand toward the gate's emblem;
a fixed 3.0 s hold; then the engine's events. The scene's timing, pose and effects
are the same whatever is sworn and in every game.

### 5.11 Combat exchange

A small side-view stage (60 % of viewport width, centred) with the two parties and
any onlookers. Each exchange the player chooses from the moves the view offers
(typically strike, guard, grapple, yield, flee, speak), with the weapon shown in hand
(copper axe, dagger, club, staff). The engine resolves; the client plays a 600 ms
motion (strike, block, stagger) and prints one line. Wounds show as posture (a hand
pressed to a side, a limp) and a single dark `madder` mark on cloth; no blood. Legal
consequences come as events after the fight. There is no timer.

### 5.12 Offering and rite

Rites, offerings, dreams and omens use **one scene each, identical in every game**:

| Scene | Fixed content |
|---|---|
| Offering | Altar close-up; the offering (from content by item id) placed; incense smoke rises in a fixed loop; 4.0 s; then the content's ritual words, then the engine's events |
| Dream | Night grade, soft-edged figures from the content description drifting at fixed speed; 5.0 s; then text |
| Omen | The omen's subject (bird flight, oil on water, a lamp flame) drawn per content id; 3.0 s; then the diviner's words |

See §8 for the rules that keep these neutral.

### 5.13 Ending and epilogue

The ending is not foreshadowed by the client. When the engine sends the ending
events: the district is seen at dawn with people moving toward the quay and the
gaps in the wall, bundles on heads, donkeys loaded, doors left ajar, smoke on the
horizon. The **carry panel** shows what the player can take (capacity from the view
pictured as his own pack and, if owned, the donkey's panniers; there is no boat in
the flight) and whom: goods, tablets, people who
will come; the player chooses and confirms; there is no timer. Townspeople the player
helped (engine §24.7) are listed with why ("you did two things for him", the entry's
`why`) and an "Ask to come" button; once asked, the row shows his answer in his own
words, quoted (the entry's `answer`), and "will come with you" or "will not come". Tablets left behind
grey out in the ledger with the view's state word "uncollectable". The epilogue
then pages, player-controlled, with no auto-advance: what the player did, in plain
past-tense prose from the engine, without judgment, never saying whether a claim the
player acted on was true; then **What the record says**: `codex.coda` (the historical
end of Ur: flight, robbed vaults, the Ningal rota) and the spoiler codex entries, with
badges and sources. The heaven is never named or hinted.

After the ending, the record marks of "What the record says" lead to the originals behind
those pages (§5.14), including the spoiler originals (engine §17.1 `originals`).

**Death.** If the view's phase is `ended` with cause `death_wound` or
`death_sentence` (engine §15.5), there is no carry panel: a single still scene (the
lane at dusk, a closed door, a lamp set down; the same for both causes) then the
epilogue as above, its first line from the engine.

### 5.14 The originals (the artifact view)

The originals are the tablets, letters, laws, inscriptions, objects and excavation records
the game cites (engine §3.22, world `artifacts.md`). They are reached only from the "From the
record" popover, the codex's "The originals" and the record pages of the ending; no other mark,
word or control is added to the play surface, a conversation or a trade row.

**The control in the popover** (`data-id="record-original"`). When the marked thing leads to
one or more originals (engine §3.22, "Reaching an artifact"; spoiler originals only after the
ending), the popover keeps its heading, meaning and source line and gains one small button
under them, in the game's button style at the small label size:

| Label | When |
|---|---|
| "See the original" (with a 40 px thumbnail of its first picture) | any original behind it has a picture |
| "The law" | all are law paragraphs or collections, none with a picture of its own |
| "Read the text" | any has a transliteration or a rendering |
| "Where to find it" | links only |

With several originals the label is plural with the number: "See the originals (3)". The
record marks of a person (conversation, card), a place (here view), a good (trade) and a
codex entry carry the thing's id (`data-thing`), by which the popover also finds the
originals the notes name for that thing (engine §3.17 `artifact_index`). The
popover with a control is a small dialog named "From the record" (it holds a button), not a
tooltip. The pointer may move from the mark into the popover without closing it. From the
keyboard: focus on the mark opens the popover; Tab moves into its control; Tab, Shift+Tab or
Escape from the control returns to the mark (the popover stays until focus leaves both).

**The artifact view** (`data-id="original"`, `ui/artifact.ts`) is the popover grown: it opens
in the popover's place over whatever view the mark is in (the only thing besides the popover
that opens over a view), dims the page behind it 40 %, holds focus inside, and stops the
game's keys. Escape, its "Close" button or a click on the dimmed ground closes it and returns
focus to the mark that opened it. It is a calm page on the panel surface, at most 64 rem wide
and 92 % of the window high, scrolling inside:

1. **Several originals**: first a list ("3 originals behind this"), each a button with its
   thumbnail, title and kind; choosing one shows it, and "All 3" returns to the list.
2. **The picture**, when there is one: the image large (the sheet's width, at most 60 % of the
   window's height), loaded lazily, with its alt text. "Look closer" (or a click on the
   picture) doubles it; arrow keys or dragging move it; again, or Escape, returns. Several
   views: a row of small buttons named by view (`data-id="original-view"`). **The credit line
   directly beneath** in small italic `ink-soft`: present, quiet. A law paragraph shows its
   collection's picture, smaller, captioned "From the {collection}". With no open picture:
   one plain line, "No open photograph of it can be shown here.", and the links.
3. **Title** (panel title size), then the kind and, when the game cites it wrongly, the note of
   world `artifacts.md` "Wrong citations", in small type.
4. **What it is**: the artifact's `about`.
5. **Facts**, a short definition list: When, Found, Now (holder and museum number), Physical.
6. **The text**, set like a small scholarly page: transliteration and rendering side by side
   (two columns over 720 px, stacked below). The transliteration in Gentium Plus italic, one
   line per line of the original with its line number in small figures; ATF is shown as
   Assyriologists write it (sz → š, s, → ṣ, t, → ṭ, h → ḫ, index digits as subscripts,
   `{d}`-type determinatives as superscripts, `_…_` Sumerian words in upright letters,
   `@obverse` as a small heading "obverse"). **Signs the player has learned** (the view's
   `literacy.known_signs`) are picked out as on a tablet (§5.6): the dotted underline, and on
   hover or focus the same sign-gloss card (glyph, reading, meaning, and the sign's source line
in words: a record mark inside the view would open a second popover over it). The
   rendering in Gentium Plus roman, with its status in one plain line under it: "Published
   translation: {source}.", "Working translation made for the game; not a scholarly
   edition." or "Summary, not a translation."; then the correction note, if any ("Note: …").
7. **Not known**: the artifact's `unknown` lines, as a short list.
8. **Rights and credits**: a closed disclosure with the rights text and each picture's full
   credit and licence.
9. **Links out**: each labelled, opening in a new tab (`target="_blank"`, `rel="noopener"`,
   the accessible name ends "(opens in a new tab)"). The game makes no request to any other
   site; pictures come from the game's own server (`web/artifacts/`), and only the player's
   own click on a link leaves it.

Type: the scale of §4; reduced motion: no zoom transition; 150 % text: the page reflows and
scrolls, nothing clips. The view is reachable and usable by keyboard alone at 1212×655,
1440×754 and 360×740.

## 6. Controls

The full key and pointer map. The menu's **Help** shows this table (and the meaning of the
need marks, the record marks, the sun-path and the date).

| Input | Action |
|---|---|
| Arrows / WASD | Walk (4 tiles per second; diagonal when both orthogonal tiles are free), only while no view is open. Inside a place the player walks only its rooms and its door; stepping from the door out onto the street leaves the place (`leave`). A press takes one step even when it is released before the next frame; a key held walks on step after step. While a view is open the arrows move between its choices and walking keys never move the player; held keys are released when a view opens |
| `E`, `Enter` or `Space` | On a person: talk. On a door: enter (or hear why not; a second `E` leaves word at a private house). On a way out: travel. Inside a place or with nothing in reach: the here view. With a button focused (a choice, "Look at it"), `Enter` and `Space` press that button instead |
| `1`–`9` | Choose in the open list (conversation, here view, any panel's numbered list) |
| `I` / `L` / `J` / `P` / `M` / `C` | Pack (what you carry) / Tablets & debts / Tasks / People / Map / Codex (each opens in place of the open view) |
| `H` | What has happened (the log) |
| `T`, `F` | Tablet: transliteration toggle, flip |
| `+` / `-` | Zoom |
| `Tab` / `Shift+Tab` | Move focus; on the canvas, cycle nearby interactables |
| `Escape` | Back one view; with only one open, close it; with none open, the menu (Settings, Help, Save and quit) |
| `?` | The menu at its Help |
| Click or tap a tile | Walk there (A* over walkable tiles); with a view open, the click closes it instead (and does not walk) |
| Click or tap a person or door | Walk next to it and interact as `E` |
| Click the food (drink) mark | Eat (drink) what is carried, or the here view (§5.2) |
| Hover, focus or click a record mark | "From the record" popover (§5.0 rule 4) |
| Interact button (narrow) | As `E`; bottom bar buttons on narrow screens for the six corner views |

Every panel is fully operable by keyboard. Focus is always visible: a 3 px `lamp`
outer ring with a 1 px `ink` inner ring, so it shows on light and dark grounds.
Nothing in the client is timed: no text auto-advances, no choice expires. Time passes
only through actions, as the engine models it.

## 7. Onboarding

The protagonist is a stranger, so people in the world teach. Lessons arrive as
engine events; the client shows each as **words of its speaker** (§5.0 rule 1): a line of
the open conversation or here view when the speaker is in it, else one line above the
speaker's head that fades by itself and never stops walking; it acknowledges the lesson at
once (`ack_lesson`) and adds its one-line reminder to "What I have learned" silently. There
is no "Understood" and nothing to dismiss.

**Rules for text.** No line above a head holds more than three lines. Lessons
never open a view. Nothing tells the player what is right or wrong.

**No first-contact cards.** The need pips, the record marks, the sun-path and the date are
explained by their tooltips and in the menu's Help, and the record marks once more at the
head of the codex (§5.9). The calendar is told once in the word of the day (§5.2).

**Lessons and speakers.** A lesson event names its `speaker` (a person id or a role,
engine §3.15). The client shows it as the words of that person if they are within 8
tiles (or in the open view), otherwise as a thought above the player — never as the words
of whoever happens to stand nearest. A lesson spoken by `self` is always a thought above
the player. A line stays where it was said (over its speaker's head or the player's at
that moment) until it fades; it is never moved onto someone else, and never talked over:
while a lesson is read above someone, a plain line of his that follows (a greeting, his news)
goes to the log only, and a second lesson of his joins the first in the same line, which is
then read for both lines' reading time. Engine
triggers that have no lesson are silent (operator ruling).

**Opening sequence, shot by shot** (total under 60 s before control; any key skips a
shot). Each step names the engine trigger and world lesson that back it.

1. **Title over the river.** Dawn, autumn rain. A skyline strip: date palms,
   suburbs, the long rampart with pale gaps, the dark ziggurat. Text: "Ur. Month
   viii, year 10 of Samsu-iluna." Buttons: New game, Continue. **New game** first
   asks the name: a list of the scenario's `player.name` (selected) and
   `player.names_allowed` from the content bundle, each with its meaning and record mark
   (world `protagonist.md`); confirming sends `POST /api/games` with `name`. The
   meaning of an allowed name is `player.names_allowed_meanings[name]`; the default
   name reads "the name you were given". Badges follow `protagonist.md`: the
   default name is **invented** (the man is invented), each allowed name is
   **attested** (attested at Ur).
2. **The boat.** Top-down: a boat with a reed cabin poled along the canal toward the
   quay in rain; the player stands in the bow with his bundles (he has no donkey).
   Ripples, rain rings, egrets lifting. 4 s.
3. **The quay.** The boat bumps the revetment by the landing steps; the view puts the
   player at `place.toll_station` at dawn (trigger `arrival` → `lesson.arrival`). Porters,
   jars, the toll officer Ipiq-Marduk walking up under a reed mat. Control is handed
   over here: his prompt is the only one lit, and the player's own thought, above him,
   says who he is and why he is here and names the toll inspector as the first thing to do.
4. **The tablet of the king.** He asks for it (two boxes). The prompt offers "Show the
   tablet of the king" (`talk`, `topic: show_pass`): trigger `royal_pass_shown` →
   `lesson.kings_tablet`. The tablet opens in the viewer: the **first tablet that
   cannot be read** (`first_unreadable_tablet`, no lesson); every sign is unglossed;
   he reads it aloud for him.
5. **The toll.** He asks for the toll on the tin (`job.errand_weigh_silver`, offered
   on `royal_pass_shown`). Paying is `give` of silver to him, shown on his scale with
   weight stones: trigger `first_silver_weighed` → `lesson.weigh_silver`.
6. **Bread and beer.** At the quay booths beside the toll, Bēltāni calls out over her
   bread and beer; buying is the **first purchase** and opens the trade panel with the
   scale: `first_purchase` → `lesson.buy_bread_beer`.
7. **First sale.** At the landing steps Sîn-rēmēni is meeting the boats and wants
   tin; selling to him is the **first sale**: `first_sale` → `lesson.first_sale`
   (prices are asked, haggled and weighed).
8. **The breach.** A porter points: "the city is that way, through the gap"; the
   walk through the breach in the wall shows the demolition gang and the old quarter
   beyond, with a district vignette.

Within five minutes of New game a player following prompts has held an unreadable
tablet, weighed silver, bought and sold.

**The opening thought** (#47). The arrival thought is a thought line above the player:
taps and clicks pass through it to the canvas; it is placed above the head clear of the
nearest person; it is hidden while any view is open; it stays until the player first acts
and then fades (it was acknowledged when shown).

### 7.1 Every action has a place in the interface

Every action type of engine §17.4 is reachable from the interface, and from the
**Nearby** list (§10) without the canvas. The view's `interactables[].actions`
decide which are offered; the client never offers an action the view does not.

| Engine actions | Where the player finds them |
|---|---|
| `wait`, `sleep`, `rest` | The here view's verbs: "Sleep until dawn" (first at home or a lodging in the evening and at night), "Rest a watch without sleeping", "Wait a watch"; the menu's "Pass time" (wait 1–5 watches) |
| `eat`, `drink`, `wear`, `remove` | Eat and Drink in the here view (each food or drink carried, and a meal bought and eaten where food is sold, `buy` with `eat`); one click on the strip's food or drink mark; Drink only where the engine offers it; Eat, Drink, Wear / Take off on the Pack view (§5.2; from `I`, the Pack corner button, the strip's silver, or the clothing mark) |
| `seek_healer`, `repair_house` | The here view's verbs at a healer's place; at home "Repair the roof yourself" / "Hire a plasterer", greyed with what is missing when it cannot be done |
| `store`, `take` | Storage panel at home, at a rented store and at a chapel deposit (Store / Take, tablets and goods) |
| `travel`, `enter`, `leave`, `approach`, `leave_word` | Walking onto an exit tile (with a confirm when it costs moments); door prompts; Leave in every here view; opening a conversation (`approach`, which greets); a second `E` at a private house's door (§5.3) |
| `hire`, `dismiss`, `rent` | Hire and Rent lists in a place's services card (services, fees and per-unit from content); Dismiss on the hired person's card |
| `work`, `study`, `tutor` | The here view's verbs ("Work here" with a watches stepper, "Study", "Take a lesson") |
| `answer_hook` | The two choices of a townsperson's request in the dialogue (§5.4); "Let it go" on a taken request in Commissions (`drop`, §5.7) |
| `talk` | Conversation topics (the greeting is sent by `approach`, not offered): And you? (`self`), News, Work, Ask about… (the topics this person can speak of, `here.person.topics`, engine §17.4, in the engine's order and its words; nothing else), Show my seal, Show the tablet of the king. With a person whose role checks passes (`toll_inspector`, `gatekeeper`, `soldier`), "Show the tablet of the king" is the first choice of the main list (not under Show…), so the opening's next step is always the first thing offered. When an open errand asks the player to give this person silver (the view's `jobs[].goal`), "Give what he asks: {sum}" comes first of all and opens Give… with that sum set |
| `buy`, `sell`, `check_weights` | Trade panel (§5.5) |
| `give` | Dialogue "Give…" (silver or a good, with a stepper) |
| `lend`, `borrow`, `collect`, `repay`, `extend`, `forgive`, `forfeit_pledge`, `set_work`, `release` | Credit panel opened from dialogue with a person (Lend, Borrow, Collect, Repay) and from a tablet in the ledger (Extend, Forgive, Forfeit the pledge, Set the pledge to work, Release); loan type, amount, term and pledge are form fields; interest and penalty are shown as the engine quotes them |
| `read`, `ask_reading`, `open_envelope`, `break_tablet`, `hide_tablet`, `retrieve_tablet` | Tablet viewer toolbar (Read, Ask someone to read it, Open the envelope, Break, Hide here); Retrieve in the storage panel |
| `request_certificate`, `commission_forgery` | Dialogue with elders ("Declare a lost tablet void"); dialogue with a forger, offered only when the view offers it |
| `accept_job`, `decline_job`, `investigate`, `demand`, `seize`, `request_order`, `search`, `return_job`, `denounce` | Commission card (§5.7) buttons: Accept, Decline, Investigate (the methods the view offers, each with its target picker), Demand, Seize, Ask the judges for an order, Search, Report back (sound / void / false as the player judges), Denounce (with a person picker) |
| `sue`, `appear`, `swear`, `refuse_oath`, `settle`, `accept_offer`, `pay_fine` | Court panel (§5.10); Sue at the elders' or judges' place; summons cards with Appear |
| `rite` | Offering scene (§5.12), from prompts at temples, chapels and the house vault, listing the place's remedies and costs |
| `attack`, `stance`, `after_combat` | Attack… in dialogue (with a confirm); combat stage moves (§5.11); after-combat choices |
| `flight_take`, `flight_leave`, `flight_hide`, `flight_ask`, `flight_depart` | Carry panel in the ending (§5.13) |
| `ack_lesson` | Sent by the client as soon as a lesson is shown (§7) |

### 7.2 Event types and their presenters

Each event type of engine §17.3 has one presenter. Non-modal presenters return at
once; modal ones hold the queue until dismissed. There are no notice cards (§5.0 rule 1):
what is not shown in an open view goes to **the log** ("What has happened"), and the few
lines the player should see at once are the word of the day or a line above a head.

| Event types | Presenter |
|---|---|
| `time_passed`, `day_began`, `month_began`, `year_began` | Frame update; month and year change show the black fade with the new date (§11) |
| `weather`, `festival`, `scheduled`, `ambient` | Canvas change (weather, procession); folded into the word of the day at dawn; `ambient` at a watch's turn is the word line (kept once per watch); all to the log |
| `arrived`, `entered`, `met` | District vignette (`arrived`); the here view (`entered`, §5.0 rule 3); `met` is silent (the conversation shows him) |
| `said`, `rumour`, `lesson` | A line of the open conversation or here view with that person, else a line above his head; and the log |
| `bought`, `sold`, `haggle_refused`, `cheated_noticed`, `weights_checked`, `false_weights_detected`, `spoiled` | Trade result line in the trade panel, else a line of the open view, else the log |
| `loan_written`, `payment`, `default`, `extended`, `forgiven`, `pledge_taken`, `pledge_forfeited`, `pledge_ran` | The open view's result line, else the log (with a link to the tablet) |
| `tablet_received`, `tablet_broken`, `tablet_lost`, `tablet_found`, `envelope_opened`, `reading_heard` | Tablet viewer for received and opened when no view is open (inline in the transcript when it comes in a conversation, §5.4); while another view is open (the court, Tasks) the player's thought and the log ("You now hold a tablet of no further claim."), never a second view over the one he is reading; others the log |
| `sign_learned`, `tier_reached`, `codex_unlocked` | Learned list entry or codex entry marked new, the codex button's mark, and the log |
| `job_offered`, `job_accepted`, `clue`, `job_closed` | A line of the open view, else the log, and the Tasks button's mark |
| `hook_taken`, `hook_done`, `hook_refused`, `hook_lapsed` | A line of the open conversation with that person, else the log (§5.4); a `hook_done` that the open conversation itself carried out (the word given to the one it was for) is a line of that conversation |
| `favour_used` | The trade panel's result line (price), the court tableau's witness mark (witness), a line of the open conversation, else the log (§5.5, §5.10) |
| `summons`, `hearing`, `oath_ordered`, `oath_sworn`, `settled`, `verdict`, `fine`, `detained`, `released` | Court panel (§5.10) |
| `standing_band` | One line above a person present, else the log |
| `dream`, `divination`, `rite_done` | Dream, omen or offering scene (§5.12) |
| `misfortune`, `windfall`, `illness`, `recovered`, `need_low`, `ate`, `fainted`, `roof_leak`, `house_collapsed`, `donkey` | The player's own thought above his head (one line, its text only, no special effect, §8) and the log; `need_low` also makes its mark pulse (§5.2); identical lines in one watch are shown once |
| `combat_began`, `combat_round`, `combat_ended` | Combat stage (§5.11) |
| `death`, `city_empties`, `flight_choice`, `departed`, `game_over` | Ending and epilogue (§5.13) |
| any other | Ignored (never displayed) |

## 8. The hidden heavens in presentation

- The client never receives the heaven and never derives anything from the seed.
- Rite, dream, omen and oath scenes have fixed durations, poses, effects and layout.
  Their only inputs are content ids and event text.
- The client gives no special presentation to good or bad outcomes beyond what the
  event's text says: no glow on a recovery, no shake on a misfortune, no special
  sound or icon for "luck".
- Event fields the client does not recognise are ignored, never displayed.
- The epilogue and ending show no statistic about rites, oaths or omens.
- Check: the screenshot run captures the offering scene in two games whose heavens
  differ (`28-rite-a`, `29-rite-b`); `report.json` must show
  `same_pixels_as.identical: true` and `heavens_differ: true` (engine §2.1).

## 9. Language display

- Names are shown exactly as content spells them, with diacritics (Sîn-muštal,
  Ṣilli-Amurrum, Ibbi-Ilabrat). A font-coverage test guarantees every character in
  content exists in the face that draws it.
- Every Akkadian or Sumerian term is shown in italic with a plain-English gloss in
  parentheses on its first use in a game, e.g. "*kārum* (the merchants' harbour)".
  The gloss is the bundle's `glossary[term]` (engine §3, rendered from the world
  spec); a term the glossary lacks is shown in italic without a gloss.
  Afterwards it keeps a dotted underline with the gloss on hover and focus. First use
  is remembered per game in `localStorage`; if storage is unavailable, every use is
  glossed.
- Cuneiform is always accompanied, when the character can read it, by
  transliteration and translation (§5.6).
- Anything historical shown in a panel carries its record mark once (§5.0 rule 4):
  name plates, codex entries, tablets, info cards and the here view's place name, with
  its source one gesture away (operator ruling). The drawn city never carries marks; the
  evidence words and source lines are written out only in the codex, on cards and in the
  popover.

## 10. Accessibility and robustness

| Topic | Requirement |
|---|---|
| Contrast | Body text ≥ 7:1 against its ground (`ink` on `wool-cream` is about 13:1); any text ≥ 4.5:1; icons, badges, focus rings and cuneiform signs (drawn marks read through their transliteration) ≥ 3:1 |
| Text scaling | Settings text size 100 / 125 / 150 %; browser zoom to 200 % works; no text in canvas except the floating prompt, which scales too |
| Colour independence | Needs, badges, standing, tablet states and prompts are distinguishable in greyscale by shape, word or pattern |
| Reduced motion | §2.10 |
| Screen readers | Panels are labelled dialogs; the canvas has `role="img"` with a label naming district, watch and weather; a visually hidden **Nearby** list (also a panel, `N`) lists interactables as buttons, so the game is playable without the canvas; events are announced through a polite live region |
| 360 px window | No horizontal scroll; all panels full-screen sheets; bottom bar with 48 px targets; tablet viewer pans and pinch-zooms; trade scale scales to width |
| Slow machine | Budget 16.7 ms per frame. A moving average over 60 frames above 20 ms drops one quality step, in this order: weather particle density halved → birds off → water shimmer static → smoke reduced to one puff → lamp glows flat → canvas resolution to 1× device pixels. Never dropped: player, people with prompts, interactables, panels. Steps return one at a time after 10 s under 12 ms |
| Server errors | Action failure: the panel stays and state is unchanged. A refusal by the engine (any 4xx with a message, except `stale`) is said plainly, in the engine's own words (which say what stands in the way and, where there is one, what would make it possible, engine §17.2), with no prefix and no Retry: the inline line of the view that asked, or the player's own thought above his head when no view is open (§5.0 rule 7). Where the engine's words would not tell the player what to do, the client's plain line says it (`ui/errors.ts`). Never "The scribe could not record that" for a refusal. A server fault (5xx) or a `stale` view reads "The scribe could not record that (error N). Try again." with a Retry button. Server unreachable: a top banner "Connection lost; retrying" with backoff 1, 2, 4, 8 s; walking still works; actions are disabled |
| Reload | The URL carries `#g={gameId}`; on load the client fetches the view and resumes at the player's place in the current district, reopening a fight (`combat`), an oath the player is ordered to swear (a case whose `options` include `swear`: the court panel), the carry panel (`phase` flight) or the record (`phase` ended); the last walked tile is kept in `sessionStorage` when valid. Continue on the title screen opens the last game id from `localStorage`. Changing `#g=` in an open tab (pasting another game's address) loads that game: the page reloads on `hashchange` |

## 11. Module layout

`src/back-to-ur/web/` (TypeScript sources under `src/`, bundled to `dist/` by
`npm run build:web`; the pure modules import nothing from the DOM so vitest can run
them directly):

| Path | Responsibility |
|---|---|
| `index.html` | Shell: canvas, panel root, top strip, live region, font preloads; loads `dist/main.js` |
| `styles/base.css`, `styles/panels.css` | Tokens as custom properties, type scale, panels, focus, narrow layout |
| `fonts/` | WOFF2 files and OFL texts |
| `shots.json` | Screenshot manifest (§12; format in engine §2.1) |
| `src/main.ts` | Boot, title screen and name choice, routing by hash, resume |
| `src/api.ts` | Fetch wrapper, retries, error states; types of the view, events and content (mirroring engine §17) |
| `src/store.ts` | Content, current view, UI state; emits changes |
| `src/events.ts` | Event queue; maps event types to presenters (§7.2); unknown types are ignored |
| `src/loop.ts` | `requestAnimationFrame` loop, frame budget, quality steps, shot-mode frozen clock |
| `src/rng.ts` | FNV-1a hash, mulberry32 (pure; visual variation only, unrelated to the engine's generator) |
| `src/palette.ts` | Colour tokens and mixing (pure) |
| `src/light.ts` | Watch and season grades, shadow offsets, mist rule (pure) |
| `src/map/grid.ts` | Parse ASCII grid with legend, walkability, neighbours (pure) |
| `src/map/path.ts` | A* for click-to-walk (pure) |
| `src/map/camera.ts` | Zoom choice, follow, clamping (pure) |
| `src/tiles/variation.ts` | Variant choice and signatures (pure) |
| `src/tiles/draw.ts` | One renderer per tile id; cached ground layer per district, month and weathering stage |
| `src/figures/spec.ts` | Person → figure spec (pure); `people.ts`, `animals.ts`, `portrait.ts` draw |
| `src/ambient/` | Water, sway, smoke, birds, washing, quarrying, boats, procession, weather |
| `src/text/format.ts` | Silver, barley, dates (written days), watches (pure) |
| `src/text/terms.ts` | Term markup and first-use gloss (pure apart from storage adapter) |
| `src/text/signs.ts` | Sign-gloss logic: which glyphs get glosses, transliteration with `x`, `[...]` and unlisted tokens (pure) |
| `src/ui/` | `frame.ts`, `prompt.ts`, `dialogue.ts`, `trade.ts`, `scale.ts`, `tablet.ts`, `ledger.ts`, `credit.ts`, `storage.ts`, `commissions.ts`, `map.ts`, `codex.ts`, `record.ts` (the record mark and popover), `artifact.ts` and `artifact-model.ts` (the originals: the popover's control, the artifact view, the codex's list, §5.14), `log.ts` (the log and the word line), `court.ts`, `combat.ts`, `rite.ts`, `ending.ts`, `nearby.ts`, `settings.ts`, `focus.ts` |
| `src/shots.ts` | Shot mode for screenshots |
| `src/journal.ts` | What the player has seen of people and requests, per game (§5.4), from views and events (pure but for its storage) |
| `src/panels/people.ts` | The info card, the People view and the requests of Commissions (§5.4, §5.7, §5.9) |
| `src/ui/requests.ts` | A request's two choices and their words (§5.4), pure |
| `src/cast.ts` | The cast sheet (below) |
| `src/trace.ts` | Session trace (below): the record builders (pure) and the batcher that posts them |
| `src/film.ts` | Session film (below): when to take a frame and what it holds (pure), the capture and the batcher that posts them |

**Session trace** (engine §21.5). Unless `/api/health` says `trace: false`, and never in
shot mode, the client records the session and posts the records in batches (every 5 s, at
200 records, and on `pagehide`, by `navigator.sendBeacon` when the page goes away) to
`POST /api/games/{id}/trace`. Every record is `{"k": kind, "t": ms since page load
(monotonic, `performance.now`), "at": wall-clock ms, "gt": {"day", "watch"} | null (the
game time of the current view), ...fields}`. Kinds and their fields:

| `k` | When | Fields |
|---|---|---|
| `start` | game started or resumed | `mode` (`new`/`resume`), `w`, `h` (window), `reduced`, `text_size`, `touch` |
| `pos` | the player's tile changes (at most one record per 500 ms while walking, and always on a district or place change) | `district`, `place`, `x`, `y` |
| `blocked` | a step refused by collision (at most one a second for the same tile) | `x`, `y`, `dx`, `dy` |
| `prompt` | the interaction prompt shown, changed or hidden | `label` (its words, or null when hidden), `target`, `kind` |
| `key` | a key pressed, by function | `fn`: `walk`, `interact`, `panel:<id>`, `escape`, `tab`, `choice:<n>`, `flip`, `toggle`, `zoom` (other keys are not recorded; walk keys only when a held run starts) |
| `click` | a click or tap | `id` (`data-id`), `act` (`data-act`), `label` (a button's own words, else its `aria-label` — an icon-only button such as a panel's close ✕ is named by it — 60 characters at most) or `tile` `[x, y]` on the canvas |
| `panel` | a panel or the dialogue opened or closed | `id`, `open` (bool), `dwell_ms` (on close) |
| `dialogue` | the dialogue band shows words and choices | `person`, `text`, `choices` (`[{id, label}]`) |
| `choice` | a dialogue choice taken | `person`, `id`, `label` |
| `tablet` | the tablet viewer used | `tablet`, `what` (`sign`, `toggle`, `flip`, `zoom`), `sign` (its id, when known) |
| `codex` | a codex entry opened | `entry` |
| `action` | an action sent | `type`, `params` |
| `reply` | the server answered | `type`, `ok`; accepted: `seq`, `events` (`[{type, text}]`); refused: `code`, `message` (the engine's), `shown` (the words the player saw) and `where` (`inline:<panel>`, `line`, `door`) |
| `door` | a closed or private place answered at its door without an action (§5.3) | `place`, `text` |
| `lesson`, `card` | a lesson spoken (shown, and acknowledged at once) | `id`, `shown` (bool) |
| `notice` | a line put in the log, the word of the day, or a line above a head | `text` (and `where`: `log`, `word`, `line`) |
| `idle` | input resumes after more than 10 s without any | `ms` |
| `resize`, `settings` | the window or a setting changed | `w`, `h` / `reduced`, `text_size` |
| `input` | text typed into a field | `field`, `length` (never the text) |
| `error` | a client error (uncaught error or rejected promise) | `message` |
| `person` | a person approached, asked "And you?", a request seen (once per request), taken or refused, an info card opened | `what` (`approached`, `self`, `request_seen`, `request_taken`, `request_refused`, `info_card`), `person`, and `hook`, `kind`, `via` where they apply |

The trace never holds hidden state (the page has none), never changes what is sent to the
game, and a failed post is dropped without a word to the player.

**Session film** (engine §21.7). Unless `/api/health` says `film: false`, and never in shot
mode, the client films the session as well: a frame after every screen-changing trace record
(`start`, `prompt`, `key`, `click`, `panel`, `dialogue`, `choice`, `tablet`, `codex`,
`reply`, `door`, `lesson`, `card`, `notice`, `resize`, `settings`, `error`, `person`,
`blocked`; those within 250 ms make one frame) and one a second while anything moves (the
player walking or a step within the last 1.5 s). A frame is the canvas drawn at half size as
a JPEG, the overlay's HTML (only when it changed) and its words by kind, the window size,
scroll offsets, focus and pointer. Raw input (keys by `code`, pointer, wheel, scroll,
resize, focus) is timestamped; moves, wheel and scroll at most ten a second; a key in a text
field is recorded without its code or key. A capture runs after a frame is drawn, in idle
time; one is under way at most, and one asked for meanwhile is dropped. Each capture's cost
is measured: above 12 ms on average the intervals double, up to eight times. Frames and
input go in batches to `POST /api/games/{id}/film` (on each frame, at least every 5 s for
input alone, and by `sendBeacon` on `pagehide`). `window.__urFilm` gives `stats()` (frames,
dropped, mean and max cost, bytes) and `flush()` to playtests. Filming never changes what is
sent to the game, and a failed post is dropped without a word to the player.

Tests are in `tests/back-to-ur/web/`: `*.test.ts` files for the pure modules run in
vitest (Node); `browser/*.test.ts` drive the built page in headless Chromium through
Playwright for the DOM and canvas checks.

**Render loop.** One loop: update walk and ambient state with a fixed 1/60 s step;
draw the cached ground layer, then the y-sorted object and figure layer, ambient,
weather, the grade, lamp glows, the prompt. Panels are DOM and do not redraw the
canvas. When a modal panel is open the loop drops to 10 fps.

**Views and events to scenes.** A new view replaces the store's view and redraws
the frame; district change triggers the vignette and a new ground cache. Events are
presented in order, each by its registered presenter (speech, lesson, trade result,
tablet received, court, combat, rite, sleep, month change, ending). A presenter
either is non-modal (speech, lesson) and returns at once, or holds the queue until
the player dismisses it. Sleep and month change show a black fade with the new date
in the frame (1 s) and then the new season. A month change also shows, under the
date, the new month's weather in words: the bundle's `months[].weather_text`
(1.6 s instead of 1 s, so it can be read).

**Shot mode.** `/#g={id}&shot={name}` opens the panel the shot names, freezes the
animation clock at t = 10.0 s, hides the cursor and caret, disables quality stepping
(full quality), and sets `document.body.dataset.shotReady = "1"` when fonts (every
face the page uses, loaded explicitly), view and first frame are done. A shot name
may carry one content id after a colon: `dialogue:{person}` opens the dialogue with
that person (without it, the person in `player.with_person`, else the nearest);
`trade:{good}` opens the trade panel with that good chosen (on the selling side when
the player carries it and they buy it); `tablet` opens the newest tablet held (highest
id) with the reading toggle on and the gloss card of its first known sign;
`envelope` opens that tablet as it is (toggle off, no card); `rite:{remedy}` opens
that remedy's offering scene without performing it (the content's ritual words, no
events, so it is the same in every game); `dream` opens the dream scene;
`ending:record` opens the epilogue at its last page, "What the record says"; any
other name opens the panel of that id (`place`, `ledger`, `map`, ...). Shot mode never shows a
lesson line the shot does not ask for: a shot that is not about a lesson
acknowledges pending lessons in its manifest actions (`ack_lesson`), and the
`lesson` shot name shows the newest pending lesson as its line above the speaker; `log` opens the log;
`dialogue-record:{person}` opens the conversation and then the record popover on its first record mark.

**Cast sheet.** `/#cast` (or `/#cast=district.karum`) is a dev page with no game: every
person of the bundle drawn side by side at 2×, by district (principals by their home's
district), each with his name and title, from the same specs and renderer as the map. In
shot mode the shot names `cast:{district}`, `cast:sample` (a child, an old person, a
soldier, a slave woman and a priest, at 4× with their looks tokens) and `cast:{id},{id},…`
draw it from the title screen. It is how likeness and difference are checked by eye.

**Playtests.** `bin/ur playtest` (engine §2) plays the JSON scripts in
`src/back-to-ur/web/playtests/` (`NN-name.json`: `{name, description?, viewport?,
expect_refusals?, covers?, max_ms?, steps}`; `covers` lists the validation steps the
script plays as `client:N` / `world:N`, and `max_ms` bounds the whole script's time) in Chromium as a player does: keys, pointer and the page's own
controls. The page exposes one read-only hook for it, installed after the title screen:
`window.__ur` with `view()`, `state()` (game id, seq, district, place, inside, tile,
whether the game is idle, open panels, the prompt and the targets in reach, lines above heads (`bubbles`), the
drawn `figures` `[{id, x, y, visible, room, act, prop}]`, and `frames`, the canvas's draw
time over its last 120 frames `{frames, mean_ms, p95_ms, max_ms}`, measured even in shot mode;
`calm`, the counters the calm-interface checks read: `scroll_max` (the largest `window.scrollY`
and `document.scrollingElement.scrollTop` seen since the game opened, sampled every frame and on
every scroll event), `dismissals` (clicks on a close control and clicks on the ground that only
closed a view), `reopens` (a view closed and opened again with the same id within 300 ms, as a
conversation that closed and reopened at a sub-choice), `talk_moves` (tile changes while a
conversation was open) and `log_lines`),
`route(target, onto?)` (the tiles a player would walk to reach a target) and
`screenOf(x, y)` (a tile's screen point). It never acts. Steps: `open`, `new_game`,
`game` (seed, setup, actions, as the screenshot manifest), `simulated` (a bot game made by
`simulate --save-to`), `skip_opening`, `walk_to` (to a `target`, or with `name` to the target in this district whose prompt words
match, as a player who reads the place names walks to one; one tap of an arrow key per tile along the route, waiting until each step is done, then `Tab`
until the target is the prompt; a tap's key-down and key-up are dispatched together in the page, so a loaded machine cannot stretch it into a held run that walks on, for example out through a door), `follow_guide` (click the guide label, as a player who follows it does, until it has led to
its target and the target has answered: an optional `title` pattern names the errand it must
lead to; a card over the label is dismissed first), `walk` (taps, in one direction), `hold`, `interact`, `press`, `click` (a control
by its stable attribute, `id` for `data-id` or `act` for `data-act`, or else by its name;
optionally within a selector; `times` with `until` presses it again until a text
appears), `click_tile` (a tile, a target's tile, or `street_near` a target),
`check`, `fill`, `choose`, `tab_to`, `wait_idle`, `wait`, `ack_lessons` (the client acknowledges a
lesson as it is spoken, §7: the step waits until none is pending, `min` the lessons spoken so far;
with `until`, until the line whose words match is shown), `close_panels`,
`expect` (text, no_text, prompt, panel, no_panel, a view path that equals / matches / min /
max / differs, a hook `state` path, bubble, `aria` (role:name in the accessibility tree,
with `count`), `still` / `moving` (the share of canvas pixels that change over a time,
against a `tolerance`), no_overflow, focus, `el` (a visible element by selector, with
`el_text` to match its text), `no_el`, `in_view` (an element by selector wholly inside
the window and inside every scrolled box that holds it), `lesson` (a lesson line by its
content id)),
`shot`, `reload`, `viewport`, `note`,
`server_stop`, `server_start`, `converse` (walk up to a named or nearest person, `E`, then each of `asks`: "And you?" and
"Ask about…" topics by position, failing when the conversation closes, reopens or moves the
player, when an answer is empty, a stub ("Listen, then", "Ask a scribe", "I only know what
everybody knows") or carries an evidence word, and recording the moments it took), `speak_around` (speak with everyone within `radius` tiles,
nearest first, at most `max`, never one person twice in a script: walk up, `E`, read on
to the choices, "And you?", read the answer, close; it fails on an empty answer, an id in
the words or two people with the same words, and when fewer than `min` were spoken with;
one gone before he is reached is not counted) and `advance` (`days` days lived off-screen
as a player would live them where he stands: eat a lot of `food`, drink `drink`, wait four
watches, eat and drink again, sleep, sent as the player's own actions; then the page is
opened again). `expect` also takes `calm` (each named counter of the hook's `calm` at most its number,
e.g. `{"calm": {"scroll_max": 0, "dismissals": 0, "reopens": 0, "talk_moves": 0}}`), `talk_moments_max` (the script's `converse` steps together took at most this many moments), `all_in_view` (every element matching the selector is wholly inside the window), `in_reach_only` (the only target in reach is this one)
and `frames_max_ms` (after `over_ms`, the mean draw time of the last frames is at most
this). Any step may carry `min_ms` / `max_ms`, and fails when it
took less or more. A script fails on any failed step and on any console error or refused
request, except refusals it names in `expect_refusals` and checks on screen, and the
browser's own connection errors in a script that stops the server. The shipped scripts cover sections C–G of
`client.validation.md`. Three play the first day by what the screen shows alone (the
opening thought, the prompts, dialogue choices, the guide label and the Commissions goal
lines; never a target id or the map): `first-day` (the toll to the father's house within
five minutes), `whole-first-day` (on to the ward overseer, where signs are taught, the
place card of home, eating, sleep, and day 2 with a commission or a loan to make) and
`operator-route` (the operator's first session in his order and on his seed, where every
stop must say something useful; it walks by the names the prompts show). `said-on-screen`
plays day 1 at the operator's small window (1212×655) by the conversation lines and the
guide alone — never Tasks, the log or the map: the pass shown first and read aloud, the
toll, the errands heard with their "New task" sub-lines, the tin sold where the guide leads
with its result line, the homecoming conversation, bread and beer bought (the trade view
opening on them) and handed to Amat-Ninsun, the evening at home with Sleep first, and a new
dawn at home. The first-day scripts follow the guide as the engine ranks it (engine §16):
with the food need at its best the bread is not led to, so they sell the tin first. A fourth,
`session-shape` (at 1440×685, a new game), replays the operator's second session: arrive, the
toll (shown the tablet, paid by the scale), the quay booths, the fish steps, the House of the
Quay, the old quarter, six conversations (each "And you?" and two "Ask about…" topics), home,
eat, sleep and wake; it expects the calm counters all at 0 (no dismissal, the page never
scrolled, no view reopened, the player never moved in a conversation), no evidence word or
source line and no stub answer on the play surface, that he ate (food need back to its best)
and slept (a new day at home), and that the six conversations together took less than one
watch (6 moments); it also holds the arrow keys under an open conversation, opens the map
("You are here", nothing over the plan) and finds the guide label. A fifth, `calm-viewports`,
opens a conversation (and its Ask about list) and the here view at home in the evening at
1440×685, 1280×720, 1024×640 and 360×740 and expects every choice inside the window
(`all_in_view`), the page never scrolled and the player never moved. Scripts match stable attributes rather than prose wherever the
page has them: every action button carries `data-act` (its action type), dialogue
choices `data-id` (`talk-trade`, `talk-credit`, `talk-show_pass`, …), the game buttons
`data-id` `open-{panel}`, trade rows their good id and the buy/sell tabs `mode-buy` /
`mode-sell`, the here view's verbs `data-verb` (`eat`, `sleep`, `rest`, …), the transcript
`transcript`, the word line `word-line`, the log `open-log`, and lines above heads
`data-lesson` (the lesson id) when they speak a lesson. Prose is matched only where no attribute exists, and for
checks that are about the words themselves.

**Unit-testable without a browser's eyes** (run by `npm test`; the pure modules in
vitest directly, the DOM and canvas checks through Playwright against the built
page): hash and PRNG determinism; variant signatures and C1/C2 over every district
from `/api/content`; legend coverage (every legend id has a renderer); ambient
emitter counts (C3); camera zoom choice for 1280 and 360 widths; A* paths; silver,
barley and date formatting; weight-set layout for quotes; sign-gloss logic and
transliteration masking; first-use gloss; season-tag lookup; palette-only drawing
(the drawing API rejects colours not built from tokens); an affordance test that
every engine action type appears in §7.1's mapping (`src/ui/` registers one control
per action type) and every event type in §7.2's. A vitest font-coverage test reads
the vendored fonts' character maps with `fontkit` and checks that every character in
content strings (and every resolved sign glyph) is covered by the face that draws
it.

**Checked by the screenshot run** (judged by a reviewer): composition, palette,
light, season, legibility, panel layout, overflow, the rite pair.

## 12. Screenshots

`bin/ur screenshots` starts a server, creates each game below from a seed, an
optional `setup` and an action script (the engine's determinism makes this exact),
opens `/#g={id}&shot={name}` in headless Chromium at the given viewport with device
pixel ratio 1, waits for `shotReady`, and saves `{name}.png`. It writes `report.json`
and `index.html` (a contact sheet). The manifest is
`src/back-to-ur/web/shots.json`; its format and the `report.json` format are defined
once, in engine §2.1, and this spec uses them unchanged. Each run creates fresh games
in `<out>/data` and keeps them so a reviewer can open and play them with
`bin/ur serve --data-dir <out>/data`.

The **Setup** column says what the entry's `setup` object (engine §2.1) sets; "—"
means none (the game is reached by actions alone from the start). The action script
is whatever reaches the named panel from that state through the API.

Viewport D = 1280 × 800; N = 360 × 740; S = 1280 × 1400 (the tall cast sheets); W = 1440 × 685 (the operator's window).

| Name | Vp | Game state needed | Setup |
|---|---|---|---|
| `01-title` | D | Title screen, no game | — (`title_screen: true`) |
| `02-arrival-quay-dawn` | D | New game, opening shot 3: viii/Si 10 day 1, dawn, rain, boat at quay, inspector prompt lit | — |
| `03-toll-inspector` | D | Dialogue with the inspector asking for the tablet of the king | — |
| `04-tablet-unread` | D | Tablet of the king in the viewer, no signs known, transliteration toggle on ("You cannot read this yet") | — |
| `05-first-purchase` | D | Trade panel buying bread and beer from Bēltāni at the quay booths | — |
| `06-first-lesson` | D | A lesson spoken as one line above its speaker's head (no button), the codex button's mark | — |
| `07-breach-walk` | D | Player in the breach of the wall, morning, viii, demolition gang working | `watch: morning`, `place: place.south_tower_rubble` |
| `08-old-quarter-midday` | D | Old quarter, midday, ix, people at schedules | `start_day: 4`, `watch: midday`, `place: place.lane_of_booths` |
| `09-south-quarter-afternoon` | D | Planned southern quarter (in the fields district) with wide street and compounds, afternoon | `watch: afternoon`, `place: place.villa_of_balmunamhe` (the planned southern quarter lies in `district.fields`) |
| `10-precinct-evening` | D | Precinct, evening: the ziggurat filling the frame on its terrace, low sun on the stage faces | `watch: evening`, `place: place.ziggurat_terrace` |
| `11-fields-sowing` | D | Fields, morning, viii: ploughing ox team | `watch: morning`, `place: place.sesame_field` |
| `12-night-lamps` | D | Old quarter at night with lamps and a person carrying a lamp | `start_day: 1`, `watch: night`, `place: place.lane_of_booths` |
| `13-month-end-evening` | D | Day 4 of viii, evening, player at home, its here view open with "Sleep until dawn" first | `start_day: 3`, `watch: evening`, `place: place.family_house` |
| `14-rains` | D | Old quarter, x, rain, mud lanes | `start_day: 9`, `weather: {"rain": true}`, `place: place.lane_of_booths` |
| `15-flood` | D | Fields and canal, i, flood water over the low plots beside standing gold barley | `start_day: 20` (i of Si 11), `place: place.canal_sluice` |
| `16-harvest` | D | Fields, ii, barley cut: sheaves and threshing | `start_day: 25` (ii of Si 11), `watch: morning`, `place: place.threshing_floor` |
| `17-summer-dust` | D | Quay, v, midday, dust and glare | `start_day: 36`, `watch: midday`, `place: place.quay_market` |
| `18-festival` | D | A festival day morning with the procession | `start_day: 6` (IX, game day 3: ŠU.EŠ.SA, world `calendar.md`), `watch: morning`, `place: place.nanna_great_court` |
| `19-trade-panel` | D | Selling cloth at the merchants' quarter, weight stones in the pan | `grant` 4 textiles, `place: place.house_of_sin_remeni_rival`, `watch: morning` (the assembly keeps no market); shot `trade:good.textile` |
| `20-tablet-read` | D | A loan tablet with most signs known, toggle on, gloss card on one known sign | `known_signs: "tier:4"`, `grant` a loan tablet |
| `21-tablet-envelope` | D | An enveloped tablet with seal impressions and a broken corner | `grant` an enveloped tablet with a damaged corner (a damaged tablet's intact envelope shows the chipped corner); shot `envelope` |
| `22-ledger` | D | Ledger with at least six tablets in several states | `grant` six tablets in several states |
| `23-commissions` | D | Two open commissions (one sound claim, one void) | `offer_jobs` two debt jobs, `job_truths` one `sound`, one `void` |
| `24-map` | D | Map after visiting four districts | — (actions visit four districts) |
| `25-codex` | D | Codex: "About the record" with the three record marks drawn, and the History page, each entry with its record mark | — (the greeting unlocks the first entries); shot `codex-tab:history` |
| `26-court-oath` | D | Oath scene at the temple gate, choices shown | `cases`: one case at `stage: oath_ordered`, `swearer: player`, `statement_true: true` |
| `27-combat` | D | Combat exchange in progress, player wounded once | `grant` a club; actions provoke a fight |
| `28-rite-a` | D | Offering scene, seed A, fixed state | `heaven: silent`, `place: place.hendursag_chapel`, `watch: morning`, `start_day: 0`; shot `rite:remedy.chapel_offering` |
| `29-rite-b` | D | Same scripted state on seed B whose heaven differs from A's | as 28 but `heaven: oath_nanna`; `same_pixels_as: 28-rite-a`, `heaven_differs_from: 28-rite-a` |
| `30-dream` | D | Dream scene | `start_day: 2`, `watch: evening`, `place: place.family_house`; actions sleep until a dream (fixed seed) |
| `31-ending-carry` | D | Ending carry panel | `start_day = end_day = 70` |
| `32-epilogue-record` | D | Epilogue page "What the record says" | `start_day = end_day = 70`; actions depart; shot `ending:record` |
| `33-narrow-street` | N | Old quarter, morning, bottom bar | `watch: morning`, `place: place.lane_of_booths` |
| `34-narrow-trade` | N | Trade panel at 360 px | `place: place.quay_market` |
| `35-narrow-tablet` | N | Tablet viewer at 360 px, toggle on | `known_signs: "tier:3"`, `grant` a loan tablet |
| `26b-court-oath-false` | — | Game only (`capture: false`): the same oath as 26, but the statement is false; used by the client validation to compare the oath scene's timing | `cases`: as 26 with `statement_true: false` |
| `36-large-text-dialogue` | D | Dialogue at 150 % text size | — (settings text size 150 % applied by shot mode) |
| `37-codex-entry` | D | The codex open on an entry page: the ziggurat entry, its record mark, body and "From the record" source line | `watch: morning`, `place: place.gate_of_nanna`; actions enter the ziggurat terrace (which unlocks the entry); shot `codex:codex.ziggurat` |
| `38-place-card-evening` | D | The here view of the Reed Boat tavern at evening: who is here, "Eat a meal here", Sleep (the mat it lets), Rest, Trade, each with its cost, and no Rent of anything it does not let | `watch: evening`, `place: place.tavern_reed_boat`; shot `place` |
| `39-gipar-court` | D | The Stela Court of the Gipar at midday: brick paving set in bitumen, the stela bases along the north wall, the bitumen-coated bench, Hammurabi's stela on its platform | `watch: midday`, `place: place.gipar_court_c7`; shot `street` |
| `40-first-errands` | D | The Commissions after the toll is paid: the inspector's three errands, each with its goal line and where it can be done now | — (actions show the pass and pay the toll); shot `commissions` |
| `41-guide` | D | The quay after the toll: the guide label leading where the engine ranks first (engine §16 "The guide": fed off the boat, "Sell some of your tin"), the other errands' smaller labels where they are on screen | — (as 40); shot `street` |
| `42-quay-crowd-dawn` | D | The quay at dawn with its townspeople at their spots and places, each doing something of his trade, one to a tile, none anonymous | `place: place.boat_landing`, `watch: dawn`; shot `street` |
| `43-old-quarter-crowd-morning` | D | The old quarter's lanes in the morning with its townspeople | `start_day: 4`, `watch: morning`, `place: place.lane_of_booths`; shot `street` |
| `44-procession-gate` | D | A festival morning at the Gate of Nanna: the procession of the precinct's named priests and officials with the standard, drum, lyre and the shrine between two bearers | `start_day: 6`, `watch: morning`, `place: place.gate_of_nanna`; shot `street` |
| `45-conversation-request` | D | A conversation with a townsperson who has asked something: his words, the request's two choices first ("Yes, …" / "Not now"), "And you?" offered | `place: place.boat_landing`, `watch: dawn`, `standing` known with every faction (a witness is asked only of a man known, engine §24.5.6); actions approach, talk `self`, talk `work` with `person.abum_waqar`; shot `dialogue:person.abum_waqar` |
| `46-info-card` | D | The info card of an attested townsperson: name with its record mark and its meaning, the source written out, title and home, appearance | as 42; shot `person:person.ilum_malik` |
| `47-cast-sample` | D | The cast sheet's sample at 4×: a child, an old person, a soldier, a slave woman, a priest, with their looks tokens | — (`title_screen: true`); shot `cast:sample` |
| `48-cast-quay` … `53-cast-fields` | S | The cast sheet of one district (the Quay, the Old Quarter, the Priests' Quarter, the Precinct, the Broken Wall, the Fields), everyone side by side | — (`title_screen: true`); shot `cast:{district}` |
| `54-here-home-evening` | W | The here view at home in the evening: Amat-Ninsun and the household present, "Sleep until dawn" first, Eat (food carried), Rest a watch without sleeping, Repair the roof greyed with what is missing, each with its cost | `start_day: 0`, `watch: evening`, `place: place.family_house`; shot `place` |
| `55-conversation-ask` | W | A conversation in its band: the greeting, "And you?" and an "Ask about…" answer in the transcript, the appearance as a caption, the Ask about list in place with "Back", one record mark | `place: place.boat_landing`, `watch: dawn`; actions approach `person.abum_waqar`, talk `self`, talk `ask_about` his first topic; shot `dialogue:person.abum_waqar` |
| `56-calm-arrival` | W | A new game at the quay: only the city, the opening thought, one prompt, the strip (date with market-day dots, sun-path, today, log, silver, needs, menu) and the six corner buttons | —; shot `street` |
| `57-record-popover` | W | The "From the record" popover open on a person's record mark in a conversation | as 55 (approach only); shot `dialogue-record:person.abum_waqar` (the conversation, then its first record mark's popover) |
| `58-log` | W | What has happened: the day's lines newest first, grouped by watch | — (actions show the pass, pay the toll, buy bread); shot `log` |
| `59-original-popover` | W | The "From the record" popover of a boatman at the quay with its one added control, "See the original" and a thumbnail (§5.14) | `place: place.boat_landing`, `watch: dawn`; actions approach `person.ipqu_ea`; shot `dialogue-record:person.ipqu_ea` |
| `60-original-tablet` | D | The artifact view of a tablet: the British Museum photograph, its credit beneath, what it is, the facts, transliteration (known signs picked out) beside a working translation | `known_signs: "tier:3"`; shot `original:artifact.uet5_411` |
| `61-original-letter` | D | A letter with many views: the view switcher of thumbnails under the picture | shot `original:artifact.uet5_81` |
| `62-original-law` | D | A law paragraph: the stele's picture smaller, "From the …", transliteration beside King's translation, the correction note | shot `original:artifact.lh_116` |
| `63-original-yearnames` | D | Year names: no open picture (one plain line), transliteration beside the published translation | shot `original:artifact.yearnames_samsu_iluna` |
| `64-original-object` | D | An object (the duck weights), three views | shot `original:artifact.duck_weights` |
| `65-original-site` | D | An excavation record with the figures of the 2023 open-access paper | shot `original:artifact.otto_2023` |
| `66-original-sign` | D | A sign list: no picture, links only | shot `original:artifact.osl` |
| `67-original-corrected` | D | A letter the game cites wrongly: the visible note of the corrected citation, a summary beside the transliteration | shot `original:artifact.abb13_21` |
| `68-original-yale` | W | A Yale tablet in the operator's window | shot `original:artifact.yos12_543` |
| `69-originals-codex` | D | The codex's "The originals": grouped by kind, thumbnails, titles and a first sentence | shot `codex-tab:originals` |
| `70-narrow-original` | N | The artifact view at 360 px: the close bar, the picture, the text stacked | as 60 |
| `71-narrow-originals` | N | "The originals" at 360 px | as 69 |
| `72-narrow-popover` | N | The popover with its control at 360 px | as 59 |
| `80-pack` | W | The Pack view after the toll: silver with its gloss, the tin with its load and "Sîn-rēmēni buys tin at the Landing Steps…", the load, who carries more, tablets carried, "At your house" | as 41; shot `carry` |
| `81-pack-narrow` | N | The Pack view at 360 px: every row inside the sheet, nothing clipped | as 80 |

The **People view** after a day of speaking with the town is shot by the playtest
`speak-with-everyone` (`--people-view.png`, `--info-card.png`), since it needs the
journal a played game builds; shot mode keeps no journal.

## 13. Visual acceptance criteria

Answer each yes or no from the screenshots. All must be yes.

**Every screenshot**
1. Is it free of placeholder or debug art (grey boxes, tile letters, coordinates, error text, missing-glyph boxes)?
2. Is all text fully visible: none clipped, overflowing its box or overlapping other text?
3. Are all colours from the palette family: earth, brick, reed, palm, water, cream, madder, lamp; no stray saturated hue (no pure blue UI, no neon)?
4. Do outlines have one consistent weight, and do figures and buildings share the same drawing style?
5. Is nothing from the never-appear list present (§2.12)?

**City scenes (02, 07–18, 33, 39, 41)**
6. Does the screen read as a place, not a grid: can you name three things in it without labels?
7. Are no two neighbouring wall tiles visibly identical, and do fields and walls avoid a stamped look?
8. Is the time of day obvious (dawn, midday, evening, night are distinguishable without the frame)?
9. Is the season obvious where the shot names one (rain and mud, flood water, gold barley, dust)?
10. Is the player easy to find within two seconds?
11. Is the slighted wall or the ziggurat visible where the district allows it (02, 07, 10)?
12. Do people look different by role: can you point to a porter, a woman, a child and an official or priest where present?

**Calm (54–58)**
C1. In 56, is nothing on screen but the city, the opening thought, one prompt, the strip and the six corner buttons?
C2. In 54 and 55, is there one view only, no card, no × to press, and are greyed verbs said with their reason?

**Panels (03–06, 13, 19–27, 30–32, 34–38, 40)**
13. Does the tablet look like clay (soft, rounded, warm, textured), and are the signs crisp and impressed?
14. In 04, is no sign glossed and no translation shown? In 20, do known signs show a gloss and unknown ones not?
15. Are record marks visible on name plates, codex entries and the epilogue record, are no evidence words (attested, inferred, invented) on the play surface, and is "About the record" visible in 25?
16. Is the balance scale with weight stones the clear centre of the trade panel?
17. Is focus visible on the focused control?
18. Are 28 and 29 identical (report says pixel-identical)?

**Narrow (33–35)**
19. Does everything fit 360 px with no horizontal cut-off, and are tap targets comfortably large?

**Learnable**
20. Shown only `01-title`, `02-arrival-quay-dawn` and `03-toll-inspector`, can a first-time viewer say what to do next (start a game; walk to and speak with the man on the quay; give him the tablet he asks for)?
21. Shown `05-first-purchase` alone, can they say how to buy the bread?

## 14. Open questions for the operator

The operator's rulings on weather, cuneiform forms, badges, sound, the ziggurat and
the townspeople (no anonymous passers) are applied above; the cross-element contracts are now fixed in engine
§§2.1, 3.17 and 17. What remains open:

1. **Month names.** The name of month viii at Ur in 1740 is unverified in the
   reports. The top strip shows the world's chosen name with the Roman numeral beside
   it (world `calendar.md` carries the same open question).
2. **Where a principal stands in his role.** A principal has no `looks`; he is drawn from
   his role, varied by his index in his district. Should the world give principals looks
   too, so that the cast sheet is all from the world's words?
3. **The journal's home.** What the player remembers of people lives in browser storage
   (§5.4) because the view does not yet carry the people met and the requests taken (the
   engine is adding `view.requests` and `view.favours`). When it does, the client should
   build the People view and Commissions requests from the view, keeping the journal only
   for last-seen and last words.
