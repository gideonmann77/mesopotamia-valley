# Goods, items, services and the prices of people

## How prices work here

- **All prices are Old Babylonian averages for all of Babylonia** (Farber 2021, as
  reported in R1740), not an Ur series. **No price survives from Ur for 1741–1738**
  (attested silence — R1740, R1738). The codex says so (`codex.prices_averages`).
- Prices are stored as **integer grains of silver** (180 grains = 1 shekel ≈ 8.4 g;
  see `README.md`). The shekel figure is given beside each for readability.
- **Base price** is the price in months VI–XII unless a seasonal rule says
  otherwise. Each good's **seasonal rule** gives a multiplier by month range.
- A price marked **invented estimate** has no source in the reports; it was chosen
  to sit plausibly against the attested anchors (a hired man earns about 1 shekel a
  month; a sheep costs about a shekel; a slave about two years' wages — inference,
  R1740).
- **Bulk** is how many load units one unit of the good takes. One **load** is what
  a donkey carries, about 75 kg (attested — R1740, Weszeli). The engine counts in
  **bulk** of about 5 kg, so one load is 15 bulk (engine §6): a donkey carries 15, a
  porter 6 (⅖ load, invented), the player 5, a hired boat 400. A 10-*kurru* boat
  carries about 25 loads; a 60-*kurru* boat about 150 (inferred from R1740: 10–60
  *kurru* ≈ 1.9–11.2 tonnes); the game's hired boat is smaller.
- **Perishability** is the number of playable days (four per month) after which a
  unit spoils, or "keeps".

## The anchor table (attested)

These are the reports' figures, which every other price leans on.

| Item | Price in silver | In grains | Source |
|---|---|---|---|
| Barley, "fair" (normative) value | 1 shekel per gur | 180 per gur | R1740 (Farber 2021; LE §1) |
| Barley, Si 1–11, months I–V | about 0.40 shekel per gur | 72 per gur | R1740 (Farber 2021) |
| Barley, Si 1–11, months VI–XII | about 0.66 shekel per gur | 119 per gur | R1740 (Farber 2021) |
| Sesame oil | 1.60 shekels per *sūtum* | 288 | R1740 (Farber 2021) |
| Ghee | 0.83 per *sūtum* | 149 | R1740 |
| Fine ghee | 3.33 per *sūtum* | 599 | R1740 |
| Perfumed oil | 10 per *sūtum* | 1,800 | R1740 |
| Beer | 7.53 per gur-equivalent | 1,355 per gur-equivalent | R1740 (Farber; against 2.23 for barley "on the same basis") |
| Whole house, rent | 1.17 a year (range 0.10–3) | 211 a year | R1740 (Farber, n = 18) |
| House wing, rent | 0.48 a year | 86 a year | R1740 |
| Upstairs room (*rugbum*), rent | 0.66 a year | 119 a year | R1740 (Farber p. 139) |
| Adult man (enslaved) | 24.53 | 4,415 | R1740 (Farber) |
| Adult woman (enslaved) | 17.59 | 3,166 | R1740 |
| Boy | 12.42 | 2,236 | R1740 |
| Girl | 6.97 | 1,255 | R1740 |
| Ox / cow / calf | 12.61 / 6.92 / 1.50 | 2,270 / 1,246 / 270 | R1740 |
| Sheep / pig / goat / lamb | 1.29 / 1.10 / 0.75 / 0.17 | 232 / 198 / 135 / 31 | R1740 |
| Hired labour (legal norm) | 1 shekel or 1 gur of barley a month | 180 a month | R1740 (Farber; LE §11) |
| Self-hired worker, paid in silver | 8.58 a year | 1,544 a year | R1740 (Farber) |
| 60-*kur* boat hire | ⅙ shekel a day | 30 a day | R1740 (LH §277, King; law only) |
| Donkey hire | at least 10 litres of barley a day | 4 a day at 0.66/gur | R1740 (LE §10, LH §269; Weszeli) |
| Copper (Ea-nāṣir's time) | "240 times cheaper than silver" | 45 per mina | R1740 (ARCHIBAB 4 pp. 427–439; earlier, about 1810) |
| Wall-builder's daily ration (1825) | 3 bán barley, 2 sila bread, 2 sila beer, 2 shekels (weight) of oil | — | R1740 (CDLI P448412; Warad-Sin's own claim) |

"Gur-equivalent" for beer is Farber's unit, which the reports do not define. This
directory takes it to mean one gur (300 sila) of beer, so 1 sila of beer is about
4.5 grains (inferred; flagged in `README.md`).

---

## Trade goods

| Id | English | Akkadian / Sumerian | Unit | Base price | Price source | Seasonal rule | Bulk (loads per unit) | Perishability | Sold by | Bought by | What it teaches |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `good.barley` | Barley | *uṭṭatum* / ŠE (*še*) | gur (300 sila) | 119 | attested (Farber, R1740) | ×0.6 in months I–V (72); ×1.0 in VI–XII | 4 | keeps 40 days; then 2.5% a day is lost (`decay_bp` 250), wherever it is kept | farmers (I–III), `person.iddin_amurrum`, `place.ganunmah` | everyone; brewers; the garrison | Barley is money too: wages, rent and loans are reckoned in it, and its price halves at harvest. |
| `good.sesame` | Sesame seed | *šamaššammū* / ŠE.GIŠ.Ì (*še-giš-ì*) | gur | 360 (2 shekels) | invented estimate | ×0.75 in months V–VII (harvest; 270) | 4 | keeps | `person.ishtar_ili`, `person.balmunamhe` | `person.iddin_amurrum`, oil pressers | Sesame is the south's oil crop; partners lease a field for it together. |
| `good.sesame_oil` | Sesame oil | *šamnum* / Ì.GIŠ (*ì-giš*) | *sūtum* (bán, 10 sila) | 288 (1.60 shekels) | attested (Farber, R1740) | ×1.2 in months XI–XII (before the sesame harvest); otherwise ×1.0 | ⅙ | keeps 60 days | `person.iddin_amurrum`, `place.ganunmah` | everyone (cooking, lamps, anointing), temples | Oil is food, light, medicine and offering, and it costs nearly three times barley by volume. |
| `good.ghee` | Ghee | *himētum* / Ì.NUN (*ì-nun*) | *sūtum* | 149 (0.83 shekel) | attested (Farber) | ×0.8 in months I–III (spring milk) | ⅙ | keeps 30 days | `place.ganunmah` (temple dairy), herders | the rich, temples, the garrison | The temples ran herds and dairies; ghee came from the Ganunmah with a sealed receipt. |
| `good.dates` | Dates | *suluppū* / ZÚ.LUM.MA (*zú-lum-ma*) | gur | 150 (0.83 shekel) | invented estimate | ×0.5 in months VI–VII (harvest; 75); ×1.2 in months I–IV | 3 | keeps 60 days | `place.temple_date_grove`, `person.zikir_ilisu` | everyone; brewers; travellers | Dates are the cheap sweetness of the south; the date harvest comes just before the reconquest. |
| `good.wool` | Wool | *šīpātum* / SÍK (*síg*) | mina (about 0.5 kg) | 36 (0.2 shekel) | invented estimate | ×0.7 in months XII–I (after shearing in XII) | 1/150 | keeps | `place.sheepfold`, `place.ganunmah` | weavers, `person.lamassani`, merchants going north | Temple flocks were sheared in month XII, aiming at about 1 kg per animal (R1738); wool becomes textiles, and textiles go north. |
| `good.textile` | Woollen cloth | *ṣubātum* / TÚG (*túg*) | piece | 540 (3 shekels) | invented estimate | ×1.0 | 1/20 | keeps | `person.lamassani` (plain), merchants (fine) | merchants going north, the rich | Babylonian textiles went north and tin came south (attested — R1740, Walker 1980). |
| `good.tin` | Tin | *annakum* / AN.NA (*an-na*) | mina | 720 (4 shekels) | invented estimate | ×1.0; ×1.5 from month I of Si 12 (rumours of the roads closing) | 1/150 | keeps | the protagonist (opening stock), `person.sin_remeni` | `person.ili_turam` | Tin came from the north and east through Sippar; without it there is no bronze. |
| `good.copper` | Copper | *erûm* / URUDU (*urudu*) | mina | 45 (0.25 shekel) | attested ratio, earlier (R1740: "240 times cheaper than silver", about 1810) | ×1.0 | 1/150 | keeps | `person.ili_turam`, `person.sin_remeni` | `person.ili_turam`, the garrison | Ur once bought copper from Dilmun by the tonne; no Ur–Dilmun text survives after 1795. |
| `good.dried_fish` | Dried fish | *nūnū* / KU₆ (*ku₆*) | basket (about 60 fish, ⅓ load) | 30 | invented estimate | ×0.8 in months IX–XII (winter catch) | ⅓ | keeps 30 days (fresh fish: 1 day) | `person.ubar_ninazu`, `place.fish_landing`, `place.ganunmah` | everyone; the garrison | Fish was everyday protein at Ur (inferred — R1740, Otto & Einwag 2024); the temple sold fish and soldiers fished the marsh. |
| `good.salt` | Salt | *ṭābtum* / MUN (*mun*) | bán | 10 | invented estimate | ×1.0 | ⅙ | keeps | `place.quay_market` | everyone; fish-driers | invented: salt is cheap here because the marsh edge yields it. |
| `good.reed_mats` | Reed mats | *burû* / GI.KID (*gi-kid*) | bundle of 5 | 15 | invented estimate | ×1.3 in months VIII–X (before the rains, re-roofing) | ½ | keeps | `person.ishtar_lamassi`, `place.uruk_huts`, `place.quay_market` | householders, `place.family_house` | Roofs were poles, matting, reeds, matting and mud (attested — R1740); every roof needs mats before the rains. |
| `good.bitumen` | Bitumen | *kupru* / ESIR (*esir*) | talent (60 minas, ⅖ load) | 90 | invented estimate | ×1.0 | ⅖ | keeps | `person.sin_remeni`, boatmen | boatmen, `place.ningal_temple` (floors), builders | Bitumen waterproofs boats and temple courts but was almost absent from houses (attested — R1740). |
| `good.sheep` | Sheep | *immerum* / UDU (*udu*) | head | 232 (1.29 shekels) | attested (Farber) | ×0.9 in months XII–II; ×1.2 before festivals (months I, X) | 1 (walks itself) | keeps; needs fodder (1 grain a day) | `place.sheepfold`, herders | temples (offerings), diviners (lambs), the rich | A sheep costs about one month of a hired man's wages, and every offering and extispicy needs one. |
| `good.beer` | Beer | *šikarum* / KAŠ (*kaš*) | bán | 45 | attested (Farber, converted, see above) | ×1.0 | ⅙ | spoils in 2 days | `person.beltani`, `person.ummi_tabat` | everyone | Beer costs more than three times barley by volume; it is a daily ration, not a luxury. |
| `good.baked_brick` | Baked bricks | *agurrum* / SIG₄.AL.ÙR.RA | hundred | 60 | invented estimate | ×0.6 in months IX–XII of Si 10 (demolition floods the market); ×1.2 from month VI of Si 11 (rebuilding) | 2 | keeps | `place.masons_yard`, brick robbers at `place.south_tower_rubble` (no warranty) | `place.masons_yard`, `person.balmunamhe` | Baked brick is expensive to make and was routinely robbed from ruins (attested — R1740); the wall's demolition releases thousands. |

## Livestock and draught animals

| Id | Animal | Price | Source |
|---|---|---|---|
| `good.ox` | Ox | 2,270 (12.61 shekels) | attested (Farber) |
| `good.cow` | Cow | 1,246 (6.92) | attested (Farber) |
| `good.calf` | Calf | 270 (1.50) | attested (Farber) |
| `good.goat` | Goat | 135 (0.75) | attested (Farber) |
| `good.pig` | Pig | 198 (1.10) | attested (Farber); pigs belong in the townscape (inferred — R1740) |
| `good.lamb` | Lamb | 31 (0.17) | attested (Farber) |
| `good.donkey` | Donkey | 2,700 (15 shekels) | invented estimate; donkey prices are not in the reports |

Livestock count as trade goods for the engine but are listed separately here.

## Everyday items

| Id | English | Akkadian / Sumerian | Unit | Price | Price source | Perishability | Sold at | What it teaches |
|---|---|---|---|---|---|---|---|---|
| `item.bread` | Flat bread | *akalum* / NINDA (*ninda*) | loaf (about 1 sila of flour) | 1 | invented estimate (from the barley price and the cost of baking) | 2 days | `place.cook_shop`, `place.tavern_reed_boat` | Bread was flat, slapped onto the inside wall of a beehive oven (attested — R1740). |
| `item.beer_bowl` | A bowl of beer | *šikarum* / KAŠ | 1 sila | 5 | derived from the attested beer price | same day | `place.tavern_reed_boat`, `place.cook_shop` | A day's beer ration in Warad-Sin's account was 2 sila. |
| `item.stew` | Bowl of mutton stew | *mê šīrim* (composed for the game) / — | bowl | 4 | invented estimate | same day | `place.cook_shop` | The Yale culinary tablets' stews are built on water, fat, salt, alliums, milk and barley cakes (attested type; provenance unconfirmed — R1740). |
| `item.grilled_fish` | Grilled fish | *nūnum* / KU₆ | fish | 2 | invented estimate | same day | `place.cook_shop`, `place.tavern_reed_boat` | An elite house at Ur grilled fish in its courtyard (attested — R1740, Otto & Einwag 2024). |
| `item.onions` | Onions and leeks | *šamaškillum* / SUM.SIKIL | bunch | 1 | invented estimate | 8 days | `place.quay_market` | Alliums season every recorded stew. |
| `item.tunic` | Fringed woollen tunic | *ṣubātum* / TÚG | piece | 360 (2 shekels) | invented estimate | keeps; wears out (see engine) | `place.lane_of_booths`, `person.lamassani` (mended, 120) | Men wore a fringed tunic and a shawl; women a fringed garment to the ankles (attested from terracottas — R1740, UE VII pp. 173–175). Dye colours and garment names are silent. |
| `item.shawl` | Shawl | *naḫlaptum* (composed for the game) / TÚG | piece | 180 | invented estimate | keeps | `place.lane_of_booths` | Winter is cold in the wind (attested — R1740); a shawl is the difference. |
| `item.sandals` | Sandals | *šēnū* / KUŠ.E.SÍR | pair | 30 | invented estimate | keeps; wears out | `place.lane_of_booths` | Footwear is **silent** in the reports; this item is invented. |
| `item.sleeping_mat` | Sleeping mat and blanket | *burû* / GI.KID | set | 20 | invented estimate | keeps | `place.quay_market` | The main room had a runner rug by day and bedding at night (attested — R1740). |
| `item.jar` | Storage jar | *karpatum* / DUG | jar | 6 | invented estimate | keeps; may break | `place.lane_of_booths` | Pottery was "almost exclusively utilitarian, plain and dull" (attested — R1740). |
| `item.copper_knife` | Copper knife | *naglabum* (composed for the game) / URUDU | piece | 90 | invented estimate | keeps | `place.coppersmith` | Tools were wrought copper (attested — R1740). |
| `item.copper_bowl` | Copper bowl | *kāsum* / URUDU | piece | 120 | invented estimate | keeps | `place.coppersmith` | A household's copper vessels were worth pledging; Amat-Ninsun pledged the family's (people.md). |
| `item.scale_weights` | Hand scale and weights | *gišrinnum*, *abnū* / NA₄ | set | 540 (3 shekels) | invented estimate | keeps | `place.coppersmith` | Silver is weighed, not counted; weights were ovoid or duck-shaped hematite, true to about 5% (attested — R1740, Hafford 2023). |
| `item.cylinder_seal_cutting` | A cylinder seal, cut to order | *kunukkum* / KIŠIB | seal | 360 (2 shekels) | invented estimate | keeps | `place.lane_of_booths` (a seal-cutter's booth, unnamed) | A seal names its owner and his king or god; men recut seals as rulers changed (attested — R1740). |
| `item.clay_plaque` | Clay plaque of a god | — / — | plaque | 3 | invented estimate | keeps | `place.lane_of_booths` | Broken plaques lay in house corners; Humbaba-type demon faces, not Pazuzu, belong to this period (attested — R1740). |
| `item.club` | Wooden club with a stone head | *kakkum* / GIŠ.TUKUL | piece | 20 | invented estimate | keeps | `place.coppersmith` | Weapons are attested at Ur only as images on terracottas; soldiers' equipment is silent (R1740). |
| `item.axe` | Copper axe | *ḫaṣṣinnum* / URUDU.ḪA.ZI.IN | piece | 270 (1.5 shekels) | invented estimate | keeps | `place.coppersmith` | As above. |
| `item.curved_sword` | Curved sword | — / — | piece | 540 (3 shekels) | invented estimate | keeps | `place.coppersmith` (to soldiers only) | As above; a sword in a merchant's hand is noticed. |

## Services

| Id | Service | Price | Source |
|---|---|---|---|
| `service.rent_house` | Rent of a whole house, per year (charged per month: 18) | 211 | attested (Farber) |
| `service.rent_wing` | Rent of a house wing, per year (per month: 7) | 86 | attested (Farber) |
| `service.rent_upstairs` | Rent of an upstairs room, per year (per month: 10) | 119 | attested (Farber) |
| `service.labour_day` | A hired labourer for a day (1 shekel a month ÷ 30) | 6 (or 10 sila of barley) | derived from attested norm (LE §11; Farber) |
| `service.labour_month` | A hired labourer for a month | 180 (or 1 gur of barley) | attested (LE §11; Farber) |
| `service.porter_day` | A porter for a day | 6 | invented, at the labour rate |
| `service.donkey_hire` | A donkey for a day | 4 (10 sila of barley) | attested minimum (LE §10, LH §269) |
| `service.boat_hire` | A 60-*kurru* boat with crew for a day | 30 | law only (LH §277, King) |
| `service.small_boat_hire` | A reed boat into the marsh for a day | 6 | invented estimate |
| `service.scribe_tablet` | A scribe writes a contract and its envelope | 18 (0.1 shekel) | invented estimate; scribes' fees are silent (R1740) |
| `service.scribe_letter` | A scribe writes or reads a short letter | 6 | invented estimate |
| `service.diviner` | A liver reading (client also supplies the lamb) | 90 | invented estimate |
| `service.purification` | A purification rite by a priest | 60 | invented estimate |
| `service.lodging` | A mat at the Reed Boat for a night | 2 | invented estimate; inns are not documented after Ur III (R1740) |


## Written on tablets

How each good is written when a tablet names it (tablets.md, "Two readings of a slot"): its
Sumerian logogram, transliterated. The English gloss is the good's name. The logograms of
the trade goods, livestock and the everyday items with a Sumerian form are the standard Old
Babylonian ones given in the tables above (**inferred**, from general Assyriology); the forms
for the stew (TU₇, "soup"), straw and clay, the clay plaque (NU.IM, "clay figure"), the
curved sword (GÍR, "blade"), the amulets and the household figurine are **composed for the
game** from attested words.

| Id | Written |
|---|---|
| `good.barley` | ŠE |
| `good.sesame` | ŠE.GIŠ.Ì |
| `good.sesame_oil` | Ì.GIŠ |
| `good.ghee` | Ì.NUN |
| `good.dates` | ZÚ.LUM.MA |
| `good.wool` | SÍK |
| `good.textile` | TÚG |
| `good.tin` | AN.NA |
| `good.copper` | URUDU |
| `good.dried_fish` | KU₆ |
| `good.salt` | MUN |
| `good.reed_mats` | GI.KID |
| `good.bitumen` | ESIR |
| `good.sheep` | UDU |
| `good.beer` | KAŠ |
| `good.baked_brick` | SIG₄.AL.ÙR.RA |
| `good.straw_clay` | IN.NU.DA ù IM |
| `good.carnelian` | NA₄.GUG |
| `good.ox` | GU₄ |
| `good.cow` | ÁB |
| `good.calf` | AMAR |
| `good.goat` | ÙZ |
| `good.pig` | ŠAḪ |
| `good.lamb` | SILA₄ |
| `good.donkey` | ANŠE |
| `item.bread` | NINDA |
| `item.beer_bowl` | KAŠ |
| `item.stew` | TU₇ |
| `item.grilled_fish` | KU₆ |
| `item.onions` | SUM.SIKIL |
| `item.tunic` | TÚG |
| `item.shawl` | TÚG |
| `item.sandals` | KUŠ.E.SÍR |
| `item.sleeping_mat` | GI.KID |
| `item.jar` | DUG |
| `item.copper_knife` | URUDU GÍR |
| `item.copper_bowl` | URUDU |
| `item.scale_weights` | NA₄ |
| `item.cylinder_seal_cutting` | NA₄.KIŠIB |
| `item.clay_plaque` | NU.IM |
| `item.club` | GIŠ.TUKUL |
| `item.axe` | URUDU.ḪA.ZI.IN |
| `item.curved_sword` | GÍR |
| `item.false_weights` | NA₄ |
| `item.amulet_lamma` | ᵈLAMMA |
| `item.amulet_enki` | NA₄ ᵈEN.KI |
| `item.amulet_dead` | NA₄ |
| `item.household_figurine` | NU DINGIR |

## Machine data

Rendered into `goods.json` and `services.json` (engine §3.4). The tables above are
the evidence; these values are what the engine uses. Prices are integer grains.
Seasonal factors are permille by month (months not listed: 1000); year-specific
changes (tin from month I of Si 12; baked brick in Si 10 and Si 11) are scheduled
`price_shock` events in `events.md`, not seasonal factors. `bulk_milli` is per base
unit, at 1 bulk ≈ 5 kg. `market_depth` and `lot` are **invented** game values.

| Id | `unit` | `price_qty` | `base_price_grains` | `seasonal` | `lot` | `bulk_milli` | `market_depth` | `shelf_days` / `decay_bp` | `food` (satiety / thirst per lot) |
|---|---|---|---|---|---|---|---|---|---|
| `good.barley` | sila | 300 | 180 | 400 in I–V; 660 in VI–XII | 10 | 200 | 3000 | 40 / 250 | — |
| `good.sesame` | sila | 300 | 360 | 750 in V–VII | 10 | 200 | 900 | — | — |
| `good.sesame_oil` | sila | 10 | 288 | 1200 in XI–XII | 1 | 250 | 60 | 60 / 500 | — |
| `good.ghee` | sila | 10 | 149 | 800 in I–III | 1 | 250 | 40 | 30 / 500 | — |
| `good.dates` | sila | 300 | 150 | 1200 in I–IV; 500 in VI–VII | 10 | 150 | 1500 | — | 30 / 0 |
| `good.wool` | mina | 1 | 36 | 700 in XII and I | 1 | 100 | 60 | — | — |
| `good.textile` | count | 1 | 540 | — | 1 | 750 | 4 | — | — |
| `good.tin` | mina | 1 | 720 | — | 1 | 100 | 10 | — | — |
| `good.copper` | mina | 1 | 45 | — | 1 | 100 | 20 | — | — |
| `good.dried_fish` | count (basket) | 1 | 30 | 800 in IX–XII | 1 | 5000 | 20 | 30 / 500 | 60 / −10 |
| `good.salt` | sila | 10 | 10 | — | 10 | 250 | 100 | — | — |
| `good.reed_mats` | count (bundle of 5) | 1 | 15 | 1300 in VIII–X | 1 | 7500 | 20 | — | — |
| `good.bitumen` | count (talent) | 1 | 90 | — | 1 | 6000 | 4 | — | — |
| `good.sheep` | count | 1 | 232 | 900 in XII and II; 1080 in I; 1200 in X | 1 | 0 | 6 | — | — |
| `good.beer` | sila | 10 | 45 | — | 1 | 250 | 100 | 2 / 5000 | 5 / 35 |
| `good.baked_brick` | count | 100 | 60 | — | 10 | 300 | 2000 | — | — |
| `good.straw_clay` | count (basket) | 1 | 30 | — | 1 | 3000 | 20 | — | — |
| `good.carnelian` | count (string) | 1 | 360 | — | 1 | 10 | 2 | — | — |
| `good.ox`, `good.cow`, `good.calf`, `good.goat`, `good.pig`, `good.lamb`, `good.donkey` | count | 1 | as listed above | — | 1 | 0 | 2 | — | — |
| `item.bread` | count | 1 | 1 | — | 1 | 100 | 50 | 2 / 5000 | 25 / 0 |
| `item.beer_bowl` | count | 1 | 5 | — | 1 | 200 | 50 | 0 / 10000 | 5 / 35 |
| `item.stew` | count | 1 | 4 | — | 1 | 200 | 20 | 0 / 10000 | 35 / 10 |
| `item.grilled_fish` | count | 1 | 2 | — | 1 | 100 | 20 | 0 / 10000 | 20 / 0 |
| `item.onions` | count | 1 | 1 | — | 1 | 100 | 30 | 8 / 1000 | 5 / 0 |
| other `item.` entries | count | 1 | the Price column | — | 1 | 200 | 5 | — | — |

Further fields:

- **Clothing:** `item.tunic` `{"slot": "garment", "warmth": 1, "quality": 2}` (mended
  from Lamassāni: quality 1); `item.shawl` `{"slot": "cloak", "warmth": 2, "quality": 2}`.
  Sandals, mats and textiles are not clothing.
- **Weapons** (`attack` / `damage` / `guard`): `item.copper_knife` 2 / 1 / 1;
  `item.club` 3 / 2 / 2; `item.axe` 5 / 2 / 2; `item.curved_sword` 8 / 3 / 4.
- **Weights:** `item.scale_weights` is `true_set`. New item `item.false_weights`
  ("a second set of weights", 360 grains, sold quietly at `place.coppersmith` by
  `person.ili_turam`; invented) is `false_set`; it looks exactly like the true set.
- **Material:** `good.straw_clay` (straw and clay for re-plastering a roof, a basket;
  sold at `place.masons_yard` and `place.quay_market`; invented) has `material: true`.
- **Carnelian:** `good.carnelian`, a string of carnelian beads (the protagonist's
  stock; "precious stones kept in leather sacks" — R1740; price invented), sold to
  and bought by `person.sin_remeni` and `person.balmunamhe`.
- **Amulets** (goods, not remedies; heavens.md): `item.amulet_lamma` (a lamma
  figure, domain `personal_god`), `item.amulet_enki` (an Enki stone, `sickness_enki`),
  `item.amulet_dead` (a clay bead for the dead, `family_dead`); 6 grains each, sold at
  `place.lane_of_booths`; invented.
- **Household gods:** `item.household_figurine` (a clay figure of the family's god,
  10 grains, `place.lane_of_booths`) has `household_god: true`; the family house
  starts with one (scenario).

**Services** (`services.json`; `kind`, price, `per`):

| Id | `kind` | Price | `per` |
|---|---|---|---|
| `service.rent_house` | `house` | 18 | month |
| `service.rent_wing` | `house` | 7 | month |
| `service.rent_upstairs` | `room` | 10 | month |
| `service.storage` (new: storage in the quay storehouse; invented) | `storage` | 20 | month |
| `service.labour_day` | `labour` | 6 | day |
| `service.labour_month` | `labour` | 180 | month |
| `service.porter_day` | `porter` | 6 | day |
| `service.donkey_hire` | `donkey` | 10 sila of barley (`price_sila`) | day |
| `service.donkey_driver` (new: a donkey with its driver; invented) | `donkey_driver` | 10 | day |
| `service.boat_hire` | `boat` | 30 | day |
| `service.small_boat_hire` | `boat` | 6 | day |
| `service.boat_passage` (new: a place on a boat between quays; invented) | `boat_passage` | 30 | trip |
| `service.scribe_tablet` | `scribe` | 18 | tablet |
| `service.scribe_letter` | `scribe` | 6 | use |
| `service.scribe_reading` (new: a scribe reads a tablet aloud; invented) | `scribe_reading` | 10 | use |
| `service.witness` (new: a witness's beer for sealing; invented) | `witness` | 3 | use |
| `service.school` (new: a session at the school; invented) | `school` | 30 | use |
| `service.tutor` (new: a private lesson; invented) | `tutor` | 20 | use |
| `service.healer_asu` (new: a physician's visit; invented) | `healer` | 30 | use |
| `service.purification` | `healer` | 60 | use |
| `service.diviner` | `diviner` | 90 | use |
| `service.plasterer` (new: a plasterer re-mats and muds a roof; invented) | `plasterer` | 6 | day |
| `service.lodging` | `lodging` | 2 | night |

## People: prices, pledges and redemption

The sale of people is part of the economy the game teaches. These figures are used
by the engine for sales, pledges, ransoms and redemptions.

| Case | Figure | Evidence |
|---|---|---|
| Adult man, woman, boy, girl | 4,415 / 3,166 / 2,236 / 1,255 grains | attested — Farber (R1740) |
| A sister sold by her brothers (Ur III) | 5 shekels (900) | attested, earlier — RFix (2026 BCE) |
| Identifying a runaway for his owner (Ur III) | 10 shekels (1,800) | attested, earlier — RFix (Gudea case) |
| Hammurabi's order for the merchant ransoming a captive | 10 shekels "in the temple of Sin" | attested — RFix, R1738 |
| A slave freed by a mother (Umma) | 20 shekels for two | attested, earlier — RFug |
| Penalty for causing a pledged slave's death by beating | 20 shekels | law only — LH §116 (Roth) |
| A wet-nurse's and upbringing reimbursement | amount not read | attested — Si 5 (SCT 42; R1740) |
