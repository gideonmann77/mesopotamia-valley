# Places

Every lettered place on the six maps in `districts.md`. The letter and door
coordinates are given there; this file gives what the place is, who is found there,
when it can be used, what the player can do, and the evidence.

## Conventions

**Kind** is one of: `house`, `workshop`, `shop`, `tavern`, `office`, `temple`,
`chapel`, `court` (a place of judgment or oath), `storehouse`, `market`, `landing`,
`field`, `yard`, `ruin`, `well`.

**Who** names the principal people of `people.md` usually found there (the place's
`who`: its keeper is the first), then, after "Townspeople:", the townspeople who keep
hours there (from the three district files of `townspeople.md`; listed for the reader,
their hours are in their own entries). No figure is unnamed: every person drawn in the
city is one of these.

**Open** lists the watches in which the place can be entered or used (dawn,
morning, midday, afternoon, evening, night). A house is always enterable by those
who live there; "open" is when a visitor is received. Opening hours are **invented**
throughout: the reports say only that chapel priests attended "at fixed hours on
various days" (attested — R1740, UE VII pp. 30–32), that Bazaar Alley's booths were
closed at night (attested — R1740), and that daily watches are otherwise silent.

**Actions** use the game's small set of verbs:

| Verb | Meaning |
|---|---|
| `talk` | Speak with whoever is there |
| `buy` / `sell` | Trade goods or items at the place's prices |
| `weigh` | Have silver weighed on a hand scale against the place's weights |
| `hire` | Hire a person, a donkey or a boat |
| `rent` | Rent a house, a room or storage |
| `store` | Leave goods or tablets in safe keeping |
| `lend` / `borrow` | Make or take a loan (produces a tablet) |
| `write` | Have a scribe write and witnesses seal a tablet |
| `read` | Read tablets kept or displayed at the place |
| `swear` | Swear an oath (assertory or promissory) |
| `offer` | Make an offering or a rite |
| `consult` | Ask a diviner, a priest or a healer |
| `eat` / `drink` / `sleep` | Meet needs |
| `work` | Take a day's hired labour |
| `petition` | Bring a claim or a request before an official, elders or judges |
| `search` | Look for a person, a thing or a tablet (needs a right to search; see `laws.md`) |
| `learn` | Learn signs from a teacher |

**Who** lists `person.` ids (see `people.md`). Places with no named person have
anonymous staff described in the entry.


## Machine data

Rendered into `places.json` (engine §3.2) together with the district tables. Every
value here is **invented** unless the row's evidence above says otherwise. Columns:
**Dress** (garment quality needed to be received, 0–3); **Fest.** (closed on festival
days); **Goods** (`terms.goods`: S = sells, B = buys, SB = both; the keeper is the
first person in Who unless named); **Hire / rent** (`terms.hire` service ids);
**Other terms**. Prices follow `goods.md`; a place charges `fees` only where listed.
"—" means none.

Door signs (`sign`, engine §3.2, client §3.1) follow the place's kind: tavern
`beer_jar`; office and shop `balance`; workshop `copper`; chapel `guardian`; temple
`crescent`; court `reed_post`; storehouse `jars`; yard `halter`; house `house`;
landing, market, ruin, well and field none. These places show their trade instead:
`place.school_house` `tablet`, `place.diviners_house` `liver`, `place.cook_shop`
`loaves`, `place.masons_yard` `bricks`, `place.gate_tower_post` `shield`, and
`place.inanna_temple`, `place.ningishzida_temple`, `place.enki_temple` `reed_post`
(their gods are not of the moon god's household).

| Place | Dress | Fest. | Goods | Hire / rent | Other terms |
|---|---|---|---|---|---|
| `place.toll_station` | 0 | no | — | — | `standard_weights`; `fees`: `read` 0 |
| `place.merchants_assembly` | 2 | yes | SB `good.tin`, `good.textile`, `good.wool` (keeper `person.sin_remeni`, who buys for the House) | `service.scribe_tablet`, `service.scribe_reading`, `service.witness` | — |
| `place.tavern_reed_boat` | 0 | no | SB `good.beer`; S `item.bread`, `item.beer_bowl`, `item.grilled_fish`; B `good.dried_fish` (keeper `person.beltani`) | `service.lodging` | — |
| `place.house_of_sin_remeni_rival` | 1 | yes | SB `good.tin`, `good.textile`, `good.wool`, `good.copper`, `good.bitumen`, `good.carnelian` | `service.scribe_tablet`, `service.witness` | — |
| `place.boat_landing` | 0 | no | SB `good.tin`, `good.textile`, `good.wool`, `good.barley`, `good.bitumen` (keeper `person.sin_remeni` at dawn and morning, else boatmen) | `service.porter_day`, `service.boat_hire`, `service.boat_passage`, `service.labour_day` | — |
| `place.quay_market` | 0 | no | S `good.salt`, `good.reed_mats`, `good.dates`, `item.onions`, `item.sleeping_mat`, `good.straw_clay`; S `item.bread`, `item.beer_bowl` at dawn (keeper `person.beltani`) | — | `standard_weights` |
| `place.house_of_sin_mustal` | 0 | no | — | — | `sealed` |
| `place.quay_storehouse` | 0 | no | — | `service.storage` | — |
| `place.donkey_yard` | 0 | no | SB `good.donkey` | `service.donkey_hire`, `service.donkey_driver` | `stall` |
| `place.fish_landing` | 0 | no | SB `good.dried_fish`; S `item.grilled_fish` | — | — |
| `place.uruk_huts` | 0 | no | S `good.reed_mats` (keeper `person.ishtar_lamassi`) | `service.labour_day` | `remedies`: `remedy.chapel_offering` |
| `place.great_gate` | 0 | no | — | — | — |
| `place.gate_tower_post` | 0 | no | — | — | — |
| `place.masons_yard` | 0 | no | S `good.baked_brick`, `good.straw_clay` (keeper `person.ibbi_ilabrat`) | `service.labour_day`, `service.plasterer` | — |
| `place.gatekeepers_house` | 0 | no | — | `service.rent_upstairs` | — |
| `place.ningishzida_temple` | 1 | no | — | — | `remedies`: `remedy.temple_offering` |
| `place.enki_temple` | 1 | no | — | — | `remedies`: `remedy.purification`; `healer`: `ashipu` |
| `place.south_tower_rubble` | 0 | no | — | — | — |
| `place.gate_well` | 0 | no | — | — | `water` |
| `place.family_house` | 0 | no | — | — | `remedies`: `remedy.kispum`; storage of the player's own goods and tablets |
| `place.house_of_ili_ippalsam` | 1 | yes | — | `service.rent_house`, `service.scribe_tablet`, `service.witness` | — |
| `place.hendursag_chapel` | 0 | no | — | — | `remedies`: `remedy.chapel_offering`; keeps deposited tablets (`store`) |
| `place.ninshubur_chapel` | 0 | no | — | — | `remedies`: `remedy.chapel_offering` |
| `place.cook_shop` | 0 | no | S `item.bread`, `item.stew`, `item.grilled_fish`, `item.beer_bowl`, `good.beer` (keeper `person.ummi_tabat`) | — | — |
| `place.lane_of_booths` | 0 | no | S `item.tunic`, `item.shawl`, `item.sandals`, `item.jar`, `item.clay_plaque`, `item.cylinder_seal_cutting`, `item.amulet_lamma`, `item.amulet_enki`, `item.amulet_dead`, `item.household_figurine`; SB `good.textile`, `good.wool`, `good.salt` | `service.scribe_letter`, `service.scribe_reading` | `standard_weights`; `remedies`: `remedy.guardian_plaque`, `remedy.seal_god` |
| `place.coppersmith` | 0 | no | S `item.copper_knife`, `item.club`, `item.axe`, `item.curved_sword`, `item.scale_weights`, `item.false_weights`; SB `good.copper`, `good.tin` | — | — |
| `place.house_of_abisum` | 2 | yes | B `good.dried_fish` | — | — |
| `place.school_house` | 0 | yes | — | `service.school`, `service.tutor`, `service.scribe_letter`, `service.scribe_tablet`, `service.scribe_reading` | `school` |
| `place.grain_merchant` | 0 | yes | SB `good.barley`, `good.sesame`; S `good.sesame_oil` (keeper `person.iddin_amurrum`) | `service.storage` | `standard_weights` |
| `place.widows_house` | 0 | no | S `good.wool`; repairs `item.tunic` (S at 120) | `service.labour_day` | — |
| `place.purification_priests_house` | 1 | yes | — | `service.tutor`, `service.scribe_reading` | `school`; `remedies`: `remedy.purification`; `healer`: `ashipu` |
| `place.house_of_shamash_nasir` | 2 | yes | S `good.ghee`, `good.dates` | — | — |
| `place.house_of_e_igidubi_isilim` | 1 | yes | — | `service.scribe_tablet`, `service.witness` | `remedies`: `remedy.purification`; `healer`: `ashipu` |
| `place.diviners_house` | 1 | yes | — | — | `remedies`: `remedy.extispicy`, `remedy.oil_omen`, `remedy.dream_reading` |
| `place.house_of_iddin_ningal` | 1 | no | — | `service.rent_upstairs` | — |
| `place.house_of_ibbi_ilabrat` | 0 | no | — | `service.labour_day` | — |
| `place.little_square` | 0 | no | — | — | `water` |
| `place.ziggurat_terrace` | 2 | no | — | — | `remedies`: `remedy.temple_offering` |
| `place.dublamah` | 1 | no | — | — | `court`: venue `oath`, days 1–4, watches `morning` |
| `place.gate_of_nanna` | 1 | yes | — | `service.scribe_tablet`, `service.witness` | `court`: venue `elders`, days 1 and 3, watches `morning` |
| `place.ningal_temple` | 1 | no | — | — | `remedies`: `remedy.temple_offering`, `remedy.tithe_ningal`, `remedy.temple_sleep` |
| `place.gipar_court_c7` | 1 | no | — | — | `remedies`: `remedy.temple_offering` |
| `place.en_cemetery` | 1 | no | — | — | entry only in month VI with a priest |
| `place.ganunmah` | 1 | yes | SB `good.dried_fish`, `good.wool`, `good.ghee`, `good.sesame_oil`, `good.dates` | — | `standard_weights`; `remedies`: `remedy.ex_voto` |
| `place.ningublaga_temple` | 1 | yes | — | `service.scribe_tablet`, `service.witness` | `court`: venue `judges`, days 2 and 4, watches `morning`, `midday`; the oath venue during a session |
| `place.inanna_temple` | 1 | no | — | — | `remedies`: `remedy.temple_offering` |
| `place.nanna_great_court` | 1 | no | SB `good.lamb`, `good.sheep` | — | `remedies`: `remedy.temple_offering` |
| `place.villa_of_balmunamhe` | 2 | yes | SB `good.sesame`, `good.sheep`, `good.carnelian` | `service.labour_day`, `service.scribe_tablet`, `service.witness` | — |
| `place.shut_villa` | 0 | no | — | `service.rent_house` (to whoever proves title) | — |
| `place.temple_date_grove` | 0 | no | S `good.dates` (months VI–VII) | `service.labour_day` | `field`: `yield_sila` 9000 |
| `place.threshing_floor` | 0 | no | S `good.barley` (months I–III) | `service.labour_day` | `field`: `yield_sila` 30000 |
| `place.canal_sluice` | 0 | no | — | — | `water` |
| `place.fishermans_hut` | 0 | no | S `good.dried_fish`, `item.grilled_fish` | `service.small_boat_hire` | — |
| `place.sesame_field` | 0 | no | — | `service.labour_day` | `field`: `yield_sila` 3000 |
| `place.sheepfold` | 0 | no | S `good.sheep`, `good.lamb`, `good.wool` | `service.labour_day` | — |

`work` pays `service.labour_day` wherever the place lists `work`. `petition` at a
place without a `court` term (the toll, the merchants, the gate post, the masons,
the general, the temple stores, the chief mason, the Ganunmah) is a complaint made
in conversation: the engine renders it as `talk` only, with no legal effect. A `healer` with `asu`
is reached through `service.healer_asu` at `place.house_of_e_igidubi_isilim` and
`place.enki_temple` (the same priests also treat as physicians).

---

## `district.karum` — The Quay

| Id | Kind | Name shown | Who | Open | Actions | Evidence |
|---|---|---|---|---|---|---|
| `place.toll_station` | office | **The King's Toll** | `person.ipiq_marduk` (toll officer). Townspeople: `person.annum_pi_shamash`, `person.ea_rabi`, `person.erra_qurrad` | dawn–afternoon | talk, petition, weigh, read (the toll register) | inferred — R1740: the *miksum* was "the only known tax on boats", collected by the royal toll officer, who checked a "tablet of the king" and turned back boats without one (AbB 2 84, at Basum; Weszeli pp. 97–98). Its presence at Ur's quay, the building and the rate are **invented**; the toll rate is silent. |
| `place.merchants_assembly` | office | **The House of the Quay** (*bīt kārim*) | `person.sin_remeni` (buys tin, textiles and wool for the House), `person.iddin_amurrum`, `person.balmunamhe` (sometimes), from midday. Townspeople: `person.abum_kima_ilim`, `person.abum_waqar`, `person.adad_tillati`, `person.ea_sharrum`, `person.gimil_nanaya`, `person.iddin_nanaya`, `person.kuni`, `person.lustasim_ili`, `person.shamash_kinam_ide`, `person.shamash_liwwir`, `person.silli_amurrum`, `person.sin_iddinam_imgurrum`, `person.sin_imnanni`, `person.sin_ismeni`, `person.watar_shamash`, `person.zimri_hammu` | morning–afternoon | talk, petition (to the merchants), write, read (posted lists of debts owed to the palace), lend, borrow | attested in part — R1740: Ur had several chiefs of merchants at once and the kārum marketed crown produce and collected tax silver (ARCHIBAB 4 pp. 450–456). A building called the House of the Quay, a meeting there, and its routines are **invented**; the assembly's sanction ("you will cease to be one of us") is attested from Old Assyrian letters (RFix, Oppenheim). No chief of merchants after the reconquest is named (silent). |
| `place.tavern_reed_boat` | tavern | **The Reed Boat** | `person.beltani` (keeper), `person.yaskur_el` (often). Townspeople: `person.abi_iddinam`, `person.abum_kima_ilim`, `person.abum_waqar`, `person.adad_tillati`, `person.beja`, `person.belanum`, `person.dada`, `person.damiq_ea`, `person.ea_rabi`, `person.erra_bani`, `person.erra_qurrad`, `person.gimil_nanaya`, `person.habil_dadu`, `person.ipqu_ea`, `person.ku_nanna`, `person.shamash_bani`, `person.shamash_kinam_ide`, `person.shumma_ilum`, `person.silli_amurrum`, `person.sin_abushu`, `person.sin_asared`, `person.sin_imgur`, `person.sirum`, `person.ubaya`, `person.warad_marduk`, `person.watar_shamash` | afternoon–night | buy (beer, bread, fish), drink, eat, talk, sleep (on a mat, for barley), sell (small goods, at a loss) | invented place. The law of the female tavern-keeper (*sābītum*) is attested: short measure, beer on credit repaid in grain at harvest, the duty to seize outlaws who gather in her house (law only — RFix, LH §§108–111, King). That taverns stood at the port and were watched or used as brothels is uncited interpretation (Pino Cano, per RFix) and is **not** used as fact; the codex says so. |
| `place.house_of_sin_remeni_rival` | house | **House of Sîn-rēmēni** | `person.sin_remeni`, `person.warad_amurrum` (some days, fetching grain). Townspeople: `person.gimil_nanaya` | morning–afternoon (visitors) | talk, buy, sell, lend, borrow, write | invented. |
| `place.boat_landing` | landing | **The Landing Steps** | `person.sin_remeni` at dawn and in the morning, meeting the boats (buys tin, textiles and wool). Townspeople: `person.abum_waqar`, `person.addu_tayyar`, `person.beja`, `person.belanum`, `person.damu_eribam`, `person.ea_rabi`, `person.erra_qurrad`, `person.ipqu_ea`, `person.itti_sin_milki`, `person.shamash_bani`, `person.shamash_liwwir`, `person.sin_imnanni` | dawn–evening | hire (boat, porters), buy and sell (bulk goods off boats), talk, work (porterage) | attested features — R1740: boats of 10–60 *kurru* worked by one to six men; boat hire about 2 *qû* per *kurru* of cargo a day; 60-*kur* boat ⅙ shekel a day (LH §277, King, law only). Landing steps and their position are **invented**. |
| `place.quay_market` | market | **The Quay Booths** | `person.beltani` at dawn with bread and beer; `person.sin_remeni` and `person.warad_amurrum` in the afternoon. Townspeople: `person.abi_iddinam`, `person.abum_kima_ilim`, `person.adad_tillati`, `person.addu_tayyar`, `person.akatiya`, `person.amat_tillati`, `person.baya`, `person.belessunu`, `person.damiq_ea`, `person.ea_rabi`, `person.gemetum`, `person.gimil_nanaya`, `person.huzalatum`, `person.iddin_ninsikila`, `person.ipqu_ea`, `person.itti_sin_milki`, `person.ku_nanna`, `person.lummani_ili`, `person.mannashu`, `person.muzuse`, `person.nur_estar`, `person.shamash_magir`, `person.shamash_muballit`, `person.sin_uselli_gimil_ilim`, `person.uri_liser` | dawn–afternoon | buy, sell, weigh, talk | inferred — R1738: loans repayable "at the quay of Ur, at the market rate" imply a market at the quay; R1740: "No market square ... is attested [silent]". The booths are **invented**. |
| `place.house_of_sin_mustal` | house | **The Sealed House** | nobody lives here. Townspeople: `person.ea_sharrum` | never (sealed); can be entered only by breaking the seal | search (unlawful without an order), read (his tablets, if entered) | attested man, invented house — R1740: Sîn-muštal son of Sîn-magir, chief of Ur's merchants, sealed as "servant of Samsu-iluna" (Si 4, 6), rented a house (Si 5), became the rebel's governor of Larsa and then "disappears from our texts" (ARCHIBAB 4 p. 456). That his house is at the quay and has been sealed by the Babylonians is **invented**. |
| `place.quay_storehouse` | storehouse | **The Storehouse of the Quay** | no principal. Townspeople: `person.abum_kima_ilim`, `person.addu_tayyar`, `person.belanum`, `person.shamash_bani`, `person.sin_imnanni` | dawn–evening | rent (storage by the month), store, talk | invented. The temples kept sealed storehouses (E-kišibba) and the Ganunmah (attested — R1738), which is the model. |
| `place.donkey_yard` | yard | **The Donkey Yard** | no principal. Townspeople: `person.ada`, `person.gimil_nanaya`, `person.habil_kinum` | dawn–afternoon | hire (donkey, donkey and driver), buy (donkey), sell (donkey), talk | attested prices — R1740: donkey hire at least 10 litres of barley a day; a donkey carried about 75 kg (Weszeli pp. 101–103); LE §10, LH §269. The yard is **invented**. Open sheds as donkey stalls are attested in the AH lanes (R1740, UE VII p. 16). |
| `place.fish_landing` | landing | **The Fish Steps** | `person.ubar_ninazu` (some days). Townspeople: `person.abum_kima_ilim`, `person.akatiya`, `person.annum_pi_shamash`, `person.belanum`, `person.damu_eribam`, `person.huzalatum`, `person.ilum_malik`, `person.ipqu_ea`, `person.ku_nanna` | dawn–morning | buy (fresh fish, dried fish), sell (fish), talk | attested in part — R1738: the Nanna temple sold fish and paid the silver into the Ganunmah; 4 litres of flour a day were issued for "the fish of the temple of Sin" (1741); soldier-fishermen worked the marshes under the generals. The landing is **invented**. |
| `place.uruk_huts` | yard | **The Uruk Huts** | `person.ishtar_lamassi`. Townspeople: `person.awilatum`, `person.ikrub_el` | all watches | talk, hire (cheap labour), buy (reed mats), offer (shared bread) | inferred — R1740: Uruk's wall was destroyed with Ur's, and Uruk was "not reoccupied" in year 11 (Charpin 2018–19). That people from Uruk camped at Ur's quay is **invented**. |

---

## `district.rampart` — The Broken Wall

| Id | Kind | Name shown | Who | Open | Actions | Evidence |
|---|---|---|---|---|---|---|
| `place.great_gate` | ruin | **The Great Gate** | `person.nergal_hazir` (gatekeeper) by day. Townspeople: `person.ada`, `person.gimil_marduk`, `person.ishum_ibnishu` | all watches | talk, work (demolition labour, months VIII–X), search (the rubble for brick) | attested — R1740: "a keeper of the great gate (*awīl abullim*) of Ur" (1760; ARCHIBAB 4 p. 460); Warad-Sin "raised the top of its main gate". Its position and its demolished state are **inferred** (R1740: demolition of "gate towers and gateways" is the physically plausible result). |
| `place.gate_tower_post` | office | **The Tower Post** | `person.marduk_lamassasu` (colonel) some days; `person.rish_shamash`. Townspeople: `person.gimil_marduk`, `person.habil_dadu`, `person.ishum_ibnishu` | all watches | talk, petition (complaints against soldiers), work (carrying for soldiers) | inferred — R1738: a "substantial military force" was stationed round Ur under Hammurabi ("90 soldiers ... in the environs of Ur"); Abisum had two colonels. The size of any garrison in 1740 is silent; this post is **invented**. |
| `place.masons_yard` | yard | **The Mason's Yard** | `person.ibbi_ilabrat` (mornings), `person.sin_liwwir`, `person.yaskur_el` (from month IV of Si 11). Townspeople: `person.abiisina`, `person.aham_arshi`, `person.erra_bani`, `person.ishum_ibnishu`, `person.shumma_ilum`, `person.taribum`, `person.ubaya` | dawn–afternoon | work (brick-carrying, a day's hire), hire (labourers), buy (baked brick, mudbrick), talk, petition (about corvée) | attested in part — R1738: the chief mason Ibbi-Ilabrat organised reconstruction after the revolt, and "demobilised soldiers were hired for the reconstruction works" (UET 5 268, Si 11). The yard and its kilns are **invented**. |
| `place.gatekeepers_house` | house | **House of the Gatekeeper** | `person.nergal_hazir` | evening | talk, rent (a room, cheaply, with a view of the gate) | invented, on the attested gatekeeper (R1740). |
| `place.ningishzida_temple` | temple | **Temple of Ningišzida** | no principal. Townspeople: `person.sin_gimlanni` | morning–midday on days 1 and 15 | offer, consult, talk | attested — R1738: "a Ningišzida temple built into the defences" (UE VII p. 9). Its priest and hours are **invented**. |
| `place.enki_temple` | temple | **Temple of Enki** | `person.eridu_liwwir`. Townspeople: `person.ishtar_ilum`, `person.sin_liris` | dawn–midday | offer, consult (purification), talk, read (Eridu hymns, if a reader) | attested — R1740: Rim-Sin I "built the temple of Enki in Ur" (year 8, 1815) on the south-east rampart, from which the Eridu ziggurat is visible; Charpin's hypothesis that he moved the last Eridu clergy into it (ARCHIBAB 4 p. 521). Plausibly standing in 1740 (inferred — R1740). |
| `place.south_tower_rubble` | ruin | **The Brick Heap** | no principal. Townspeople: `person.abiisina`, `person.aham_arshi`, `person.dumqi_ishtar`, `person.habil_dadu`, `person.lummani_ili`, `person.shumma_ilum` | all watches | search (for baked bricks), work, talk | inferred — R1740: baked brick from gates "would be carried off"; robbing baked brick from ruins was normal at Ur (UE VII p. 20; Stone 2021). Whether taking it is theft is unsettled; see `jobs.md`. |
| `place.gate_well` | well | **The Gate Well** | no principal. Townspeople: `person.abiisina`, `person.aham_arshi`, `person.annum_pi_shamash`, `person.awat_aya`, `person.dumqi_ishtar`, `person.gimil_marduk` | all watches | drink, talk, work (water-carrying) | attested type — R1740: water came "from the public wells, from the canals or the river" (UE VII p. 22). This well is **invented**. |

---

## `district.old_quarter` — The Old Quarter

| Id | Kind | Name shown | Who | Open | Actions | Evidence |
|---|---|---|---|---|---|---|
| `place.family_house` | house | **Your Father's House** | the protagonist; `person.amat_ninsun` (the old slave woman who stayed). Townspeople: `person.ahatum`, `person.ikrub_el` | always (to the protagonist) | sleep, store, offer (to the family dead), read (the family's tablets), rent (out, to a tenant), write (from month X) | invented house on the attested type: baked-brick footings, mudbrick walls, porter's lobby, paved court with a central drain, a long main room with the family vault beneath (attested type — R1740, UE VII pp. 17–35). See `protagonist.md`. |
| `place.house_of_ili_ippalsam` | house | **House of Ili-ippalsam** | `person.ili_ippalsam`; from 10/X/Si 10 the front rooms are leased to `person.shumi_kum`. Townspeople: `person.imgur_sin` | morning–afternoon | talk, borrow (small sums of temple silver), lend, rent (from month X, the front rooms are taken), write | attested — R1740, R1738: No. 1 Store Street, bought by Enlil-issu in 1818, held by his son Ili-ippalsam, who leased it on 10/X/Si 10 to Šumi-kum (UET 5 202); its vault held his short-term loans and leases of 3–4 years when he fled in 1738 (ARCHIBAB 4 pp. 116–118, 463, 519). That only the front rooms were leased is **invented** to keep him in the game. |
| `place.hendursag_chapel` | chapel | **Chapel of Hendursag** | `person.lu_ninshubura` (chantry priest, days 1 and 15). Townspeople: `person.ana_sin_emid`, `person.beli_iddinam`, `person.iddin_sin_annum_pi_ningal`, `person.imguya`, `person.nabi_shamash`, `person.nepeset_sin`, `person.shamash_ili`, `person.sin_iribam_scribe` | dawn–evening (the court); the priest attends in the morning of days 1 and 15 | offer, store (tablets for safe keeping), talk | attested — R1740, R1738: a corner chapel with steps up into a paved court, a brick altar, a holy-water stoup carved with men and birds, a water-buffalo skull, the god's statue in its niche, and a 0.61 m terracotta bull-man "painted bright red with black on the beard and eyes" by the door (UE VII pp. 30–31, 173); priests paid from the shrine's house rents; families deposited inheritance documents there "in places perhaps considered safer" (ARCHIBAB 4 p. 526, earlier). Its fire belongs to the looting of year 12, not to Babylonian troops (Charpin; Woolley corrected). |
| `place.ninshubur_chapel` | chapel | **Chapel of Ninšubur at the Five Ways** | `person.lu_ninshubura` (days 8 and 22) | dawn–evening (the court); the priest attends in the morning of days 8 and 22 | offer, talk | attested — R1738: the Nin-šubur chapel at "Carfax", with a snake-decorated clay box and the statue thrown down (UE VII pp. 30–32). The brick pedestal at the Five Ways is attested and of unknown purpose (R1740). |
| `place.cook_shop` | shop | **The Cook-Shop** | `person.ummi_tabat` (keeper). Townspeople: `person.apil_ilisu_sin_ituram`, `person.appa`, `person.baya`, `person.iddin_nanaya`, `person.imguya`, `person.ipqatum`, `person.kuni`, `person.lu_nesaga`, `person.lustasim_ili`, `person.mutum_ilum`, `person.muzuse`, `person.nabi_shamash`, `person.nur_ilabrat`, `person.sin_iribam_scribe`, `person.sin_ismeni`, `person.uri_liser`, `person.uselli_ashgab` | morning–evening | buy (bread, stew, grilled fish, beer), eat, drink, talk | attested — R1740: "a cook-shop with a serving hatch about 1 m above the street" (Woolley's "restaurant", No. 14 Paternoster Row; UE VII pp. 32–33). Woolley's plan may be decades older than 1740 (R1738). Keeper and menu **invented**; the stews follow the Yale culinary tablets' ingredients (attested type, provenance unconfirmed — R1740). |
| `place.lane_of_booths` | market | **The Lane of the Booths** | no principal. Townspeople: `person.ahatum`, `person.akatiya`, `person.apil_ilisu_sin_ituram`, `person.halqilum`, `person.iddin_sin_annum_pi_ningal`, `person.iltani`, `person.inanna_dingirmu`, `person.ipqatum`, `person.lustasim_ili`, `person.mattatum`, `person.muhaditum`, `person.nabi_shamash`, `person.nepeset_sin`, `person.nur_estar`, `person.sep_sin_balitum`, `person.sin_uselli_gimil_ilim` | morning–afternoon; booths closed and lane gates shut at evening | buy, sell, weigh, write (short letters and receipts), talk | attested — R1740: "a lane of lock-up booths ('Bazaar Alley') closed at night" (UE VII pp. 15–16). Goods and keepers **invented**. |
| `place.coppersmith` | workshop | **The Coppersmith's** | `person.ili_turam`. Townspeople: `person.nur_ilabrat`, `person.puzur_ishtar` | morning–afternoon | buy (copper tools, weapons), sell (copper, tin), talk, hire (repairs) | attested — R1740: a coppersmith's workshop with furnaces (No. 1B Baker's Square; UE VII p. 32); tools were wrought copper (UE VII pp. 184–186). Smith **invented**. |
| `place.house_of_abisum` | house | **House of the General** | `person.abisum`; `person.marduk_lamassasu`; `person.shumi_kum` (his scribe, lodging here). Townspeople: `person.awiliya`, `person.munawwirum`, `person.shamash_kinam_ide`, `person.zimri_hammu` | morning (petitioners), from month X | petition, talk, lend, borrow, sell (fish, on his account), hire (soldiers for escort, rarely) | attested — R1740, R1738: Abisum, UGULA MAR.TU, in Area 3 on AH's north-west edge, 45 tablets, archive resuming in month X of Si 10 and ending in month II of Si 11; fish deliveries from the marsh under his command; a looted vault south-east of the house held a matched set of haematite weights; on abandonment "the lower parts of reed doors stand ajar, buried by dust" (Stone et al. 2021). Whether he was at home in months VIII–IX is **silent**; the game keeps the house shut until month X (invented, following the archive). |
| `place.school_house` | house | **The House of Tablets** (school) | `person.awil_ilim` (teacher). Townspeople: `person.iddin_nanaya`, `person.kubbutija`, `person.sin_ibnisu` | morning–midday | learn (signs, for silver or barley), read, write (letters, for a fee), talk | attested type — R1738: Woolley found "of sixty-eight houses dug two were schools"; No. 1 Broad Street held "nearly two thousand" school tablets (Charpin: discarded fill, not a library); Ur "was full of schools" (UE VII p. 11). This school and its teacher are **invented**; that Broad Street's school is "earlier" than 1740 is attested. |
| `place.grain_merchant` | shop | **The Grain Merchant's** | `person.iddin_amurrum`; `person.warad_amurrum` (pledged son, working) | dawn–afternoon | buy (barley, flour, sesame), sell (barley, sesame), lend (barley), borrow (barley), weigh, store | attested type — R1740: "a grain merchant's cellars of carbonised grain" (No. 5 Store Street; UE VII pp. 15–16). Merchant **invented**. |
| `place.widows_house` | house | **House of Lamassāni** | `person.lamassani`, the boy `person.pirhum` | morning–evening | talk, buy (spun wool, cheap), hire (her for spinning and mending) | invented, on the attested "linear house" of 2–4 rooms without a court (R1738, Van De Mieroop). |

---

## `district.clergy_quarter` — The Priests' Quarter

| Id | Kind | Name shown | Who | Open | Actions | Evidence |
|---|---|---|---|---|---|---|
| `place.purification_priests_house` | house | **House of the Purifiers** | `person.enamtisud` (old head of house), his grandson `person.lipit_ea_younger` (student). Townspeople: `person.apil_ilisu`, `person.shumum_libshi`, `person.sin_ma_ilum` | morning–midday | talk, learn (advanced: Sumerian, royal inscriptions), read (school copies, the Enheduanna disc copy, Rim-Sin hymns, a divination tablet), consult (purification), write | attested — R1740, R1738: No. 7 Quiet Street, house of the Nanna finance chiefs and then of the purification priest Ku-Ningal and his sons; school copies of Akkad, Ur III, Isin and Larsa royal inscriptions, Sumerian letters, mathematics, hymns of the Enki purifiers, a copy of Enheduanna's disc inscription with identical line breaks, hymns for Rim-Sin's visits; Kudur-mabuk's letter; a divination tablet (NABU 2019/20); sons attested Si 2 and Si 6; "destroyed suddenly by fire, in year 12" (Charpin 2018–19). The grandson is **invented**. |
| `place.house_of_shamash_nasir` | house | **House of the Chief of Stores** | `person.shamash_nasir`, `person.sin_mudammiq` (his man, some days) | morning | talk, petition (about temple debts), buy (temple surplus: ghee, cheese, dates, at his discretion), read (his debt list) | attested — R1738: No. 5 Quiet Street, Šamaš-naṣir, *kišibgallum* (chief of the temple stores), active to 1741 (UET 5 536, 411), pursuing a fish debt against Ubar-Ninazu through Sîn-mudammiq (UET 5 411, 15/XII/Rim-Sin II). The lot also held the certificate for a lost sealed document of a baker (UET 5 586, about Si 8). |
| `place.house_of_e_igidubi_isilim` | house | **House of E-igidubi-isilim** | `person.e_igidubi_isilim`. Townspeople: `person.shamash_muballit` | dawn, evening | talk, consult (purification, exorcism), borrow, lend, write (he seals as witness) | attested man — R1740, R1738: abriqqum, son of Nanna-addani, witness in 1769, creditor of Abisum's subordinate, seal on YOS 12 543 (29/II/Si 11). His house's location is **invented**. |
| `place.diviners_house` | house | **House of the Diviner** | `person.silli_shamash` | dawn–morning | consult (extispicy, oil omens, dreams), offer (supply of a lamb), talk | invented house and man. A divination tablet was found at No. 7 Quiet Street (attested — R1738, NABU 2019/20); diviners and healers are otherwise **silent** in the reports. |
| `place.house_of_iddin_ningal` | house | **House of Iddin-Ningal** | `person.urdu` (tenant), `person.iddin_ningal` (owner, visits on rent days) | midday, evening (when the tenant is home) | talk, rent (a room, from Urdu, without telling the owner) | attested — R1738: the gudapsûm Urdu (Urdubšenna) leased Iddin-Ningal's house in Si 10 (ARCHIBAB 4 pp. 79–83). Its location is **invented**. |
| `place.house_of_ibbi_ilabrat` | house | **House of the Chief Mason** | `person.ibbi_ilabrat` | evening | talk, petition (about corvée), read (mathematical exercises), work (be hired as his man) | attested man — R1740, R1738: chief mason (UGULA ŠITIM), child in 1811, alive and suing in 1739; mathematical exercises done in his house (UET 5 121); his vault LG/153 in the EH area. Location in this quarter **invented**. |
| `place.little_square` | well | **The Little Square** | `person.lamassani` at dawn. Townspeople: `person.ah_kalla`, `person.awiliya`, `person.daqqiya`, `person.inbi_ilisu`, `person.lipit_eshtar`, `person.shamash_magir`, `person.shumum_libshi`, `person.simat_sin`, `person.sin_ma_ilum`, `person.uri_liser` | all watches | drink, talk, work (water-carrying) | invented, on attested public wells (R1740) and Woolley's mounting-block in a lane (UE VII p. 16). |

---

## `district.precinct` — The Precinct of Nanna

Access rule (invented): the terrace, the Ningal temple and the en-cemetery are closed
to lay people except on festival days or with a priest; the Ganunmah is entered only on
business. The reports state that "limits of public access" are **silent** (R1740).

| Id | Kind | Name shown | Who | Open | Actions | Evidence |
|---|---|---|---|---|---|---|
| `place.ziggurat_terrace` | temple | **The Terrace of the Etemenniguru** | no principal; on festival days the townspeople come. Townspeople: `person.munawwirum`, `person.warad_marduk` | festival days, dawn–midday; otherwise only with a priest | offer, talk | attested — R1740: the ziggurat "essentially that of Ur-Nammu", terrace refaced and strengthened; its height, finish and summit shrine in 1740 are unknown (UE VII pp. 1, 4). Rim-Sin II's 1741 year name claims foundation work in the Ekišnugal, so unfinished rebel building is a possible detail (speculative — R1740); the game shows a stack of unused baked bricks (invented). |
| `place.dublamah` | court | **The Dublamah** | no principal; the oath ritual is run by the Dublamah's prebend-holders, among the townspeople. Townspeople: `person.sin_magir_dublamah` | dawn–afternoon; oaths are sworn here in the morning of any day (engine venue `oath`) | swear (oaths ordered by elders or judges), petition, talk | attested — R1740: oaths required by judges were sworn in the Dublamah, the old monumental gate of the terrace, walled up in the Isin-Larsa period; it still received bread offerings and hosted judicial and religious activity; a class of prebend-holders ran the ritual round every oath (Charpin 2017–18 p. 194; ARCHIBAB 4 p. 312 n. 9). Court days **invented**. No named judge of Ur 1763–1738 is known (silent). |
| `place.gate_of_nanna` | court | **The Gate of Nanna** | the elders' court sits on days 1 and 15, morning (engine venue `elders`); the emblem of Nanna. Townspeople: `person.ah_kalla`, `person.ana_sin_emid`, `person.apil_ilisu_sin_ituram`, `person.awiliya`, `person.halqilum`, `person.ibbi_lisi`, `person.iddin_sin_annum_pi_ningal`, `person.sha_nanaya`, `person.shamash_magir`, `person.shamash_mushallim`, `person.silli_amurrum`, `person.sin_tappe`, `person.sin_uselli_wa` | dawn–afternoon | petition (to the elders), talk, write (settlements and tablets of no claim) | attested elsewhere — R1740: near Larsa (TS 58, 1752) parties went before the city assembly and elders "at the gate of Nanna", where the emblem of Nanna and other divine symbols "took their stand"; parties frequently settled "at the gate of the oath" (Wells, Magdalene & Wunsch). Its identification with the new terrace gate at Ur is **inferred**. |
| `place.ningal_temple` | temple | **Temple of Ningal** | `person.sinni`, `person.ba_amu`. Townspeople: `person.apil_ilisu`, `person.daqqiya`, `person.erishti_aya`, `person.iddin_ninsikila`, `person.lu_amar_sin`, `person.munawwirum`, `person.namti`, `person.nidnat_sin`, `person.ninurta_gamil`, `person.silli_amurrum`, `person.sin_lidish`, `person.sin_ma_ilum`, `person.zinu` | morning–afternoon (outer rooms) | offer, talk, work (prebend duty, if one holds a share) | attested — R1738, R1740: the Ningal temple in the Gipar with paved court and laver, Ningal's "bed-chamber", treasury, kitchen with a well, scored butcher's table and bread oven; a diorite statue of Bau in room C20; prebend shifts; the last dated Ur text is a duty rota for porter and sweeper duty there, 3/VIII/Si 12 (UET 5 868). |
| `place.gipar_court_c7` | temple | **The Stela Court of the Gipar** | no principal. Townspeople: `person.iddin_ninsikila`, `person.namti`, `person.sin_eribam`, `person.sin_tappe`, `person.ur_dukuga` | morning–afternoon | read (the stela, the Rim-Sin calcite stela fragments, the stela bases' inscriptions), offer, talk | attested — R1740: a limestone stand for a metal basin, Hammurabi's diorite stela on a brick platform 2.20 m square and 0.90 m high (UET 1 146; content "very incompletely preserved", not known to be the law collection), an altar "thickly plastered with bitumen", rows of bitumen-coated stela bases and a bench, fragments of a white calcite stela "of Rim-Sin (?)"; Enanedu's stone tablet (UET 1 137) recording her restorations (UE VII pp. 54–55; ARCHIBAB 4 pp. 190, 203). |
| `place.en_cemetery` | temple | **The Burial Ground of the En-priestesses** | no principal. Townspeople: `person.simat_sin` | closed; entered only by priests at the kispum of month VI | offer (only in month VI, with a priest), talk (to the watchman at the door) | attested — R1740: Enanedu found the burial ground unwalled and its entrances collapsed, "no watch ... set up"; she "surrounded that collapsed place with a big wall, set there a strong watch, and ... purified that place", naming the wall "May the One Who Shows Fear of Me Be Praised" (CDLI P448444). Five or six corbelled vaults of en-priestesses lay under the residence and received *kispum* (ARCHIBAB 4 p. 202). |
| `place.ganunmah` | storehouse | **The Ganunmah** | `person.annum_pi_sin` (finance chief), `person.sin_ibbisu` (receiver), `person.sin_semi` (some days). Townspeople: `person.ah_kalla`, `person.ana_pani_ilim`, `person.appa`, `person.daya`, `person.ea_rim_ili`, `person.munawwirum`, `person.nidnat_sin`, `person.shamash_muballit`, `person.shep_sin`, `person.warad_ilishu` | morning–afternoon | talk, petition, weigh (by "the weight of the temple of Nanna"), borrow (temple silver, small sums), sell (fish, wool, to the temple), buy (surplus dairy and dates), read (receipts) | attested — R1738, R1740: a storehouse about 57 m square holding Nanna's silver and precious offerings, oil, butter, cheese, dates and honey; ex-votos inventoried by donor over 150 years (UET 5 544); silver paid "into the treasury of the Ganunmah"; loans weighed by "the weight of the temple of Nanna" (ARCHIBAB 4 p. 222). |
| `place.ningublaga_temple` | court | **Temple of Ningublaga** | the judges' court sits on days 8 and 22, morning–midday (engine venue `judges`); the god's weapon. Townspeople: `person.sin_bel_dumqi`, `person.sin_uselli_kn` | dawn–afternoon (the courtyard); the judges sit morning–midday on days 8 and 22 | petition, swear (before the weapon of the god, during a judges' session), talk | attested — R1740: in 1761 Uselli cleared himself of a theft accusation by oath "before the weapon of Ningublaga" in the temple's courtyard (UET 5 254); a hearing on lost animals in 1756 probably there, witnessed by the mayor, the chief merchant, the governor and the temple head. The god's name may read Nin-ezen or Nin-BÀD (Földi). Location **invented**. |
| `place.inanna_temple` | temple | **Temple of Inanna** | `person.ba_amu`. Townspeople: `person.lipit_eshtar`, `person.nepeset_sin`, `person.sin_ismeni`, `person.sin_uselli_wa` | morning–afternoon | offer, talk | attested — R1740: in 1743 two witnesses confirmed a debt "in the temple of Inanna" (YOS 12 212). Location **invented**. |
| `place.nanna_great_court` | temple | **The Great Court of Nanna** | no principal. Townspeople: `person.ah_kalla`, `person.apilsha`, `person.dada`, `person.ea_rim_ili`, `person.ibbi_lisi`, `person.lu_amar_sin`, `person.shamash_mushallim`, `person.sin_eribam`, `person.sin_imgur`, `person.sin_ismeni`, `person.sin_liris`, `person.sin_tappe`, `person.sin_uselli_wa`, `person.sirum` | dawn–afternoon | offer, talk, sell (animals for sacrifice), read (stela bases) | attested — N:ur_before_the_revolt (year name WS 8: "the large courtyard of the temple of Nanna was built"); R1738: flocks were inspected in the Nanna temple courtyard. Layout **invented**. |

---

## `district.fields` — The Fields and Groves

| Id | Kind | Name shown | Who | Open | Actions | Evidence |
|---|---|---|---|---|---|---|
| `place.villa_of_balmunamhe` | house | **House of Balmunamhe** | `person.balmunamhe`, `person.ishtar_ili` (his tenant farmer, days). Townspeople: `person.abum_kima_ilim` | morning–afternoon | talk, hire (oxen, ploughmen), buy (sesame, sheep), lend, borrow, write | attested name and plan type — R1738, R1740: two oxen "belonging to Balmunamhe" entrusted to Ištar-ili to grow sesame (YOS 12 334, 9/I/Si 11); a link to the great Larsa entrepreneur's family is plausible but unproven; villas with yards in the southern quarter (Otto & Einwag 2024). That he lives in this villa is **invented**. |
| `place.shut_villa` | house | **The Shut House** | nobody (its owners left in Si 9) | always (empty) | search, talk (to squatters), rent (from whoever can prove title) | invented. Models the attested pattern of houses whose owners' fate is unknown and the silent question of houses abandoned in war (R1740: "no Ur or Larsa case ... deals with ... confiscated rebel houses"). Plan follows the Sîn-nādā house (attested — R1740). |
| `place.temple_date_grove` | field | **The Grove of Nanna** | no principal. Townspeople: `person.daqqiya`, `person.ea_bel_ili`, `person.ninurta_gamil`, `person.sep_sin_balitum`, `person.sin_asared` | dawn–afternoon | work (harvest, months V–VI), buy (dates, at harvest), talk | attested type — R1740: palm-groves near the city's gates (UE VII p. 10); the Nanna temple was "a great landowner of fields, flood-meadows and orchards" (R1738). This grove is **invented**. |
| `place.threshing_floor` | field | **The Threshing Floor** | no principal. Townspeople: `person.ea_kuri`, `person.iddin_sin_annum_pi_ningal`, `person.sin_iddinam_imgurrum`, `person.sin_magir_oxen` | dawn–afternoon | work (threshing, winnowing, months I–III), buy (barley at harvest), talk | inferred — R1740: barley harvest in months I–III, about a month. Threshing floor **invented**. |
| `place.canal_sluice` | field | **The Sluice** | no principal. Townspeople: `person.amri_ilishu`, `person.enlil_bani` | all watches | talk, work (canal clearing, corvée in winter), search | attested context — R1738, N:ur_before_the_revolt: water for Ur and Larsa depended on maintenance at the canal intakes (AbB 4 80); dyke breaches were reported; Karra-Utu's canal head could send water toward Ur's marshes (inference, no deliberate diversion recorded). Sluice **invented**. |
| `place.fishermans_hut` | house | **Ubar-Ninazu's Hut** | `person.ubar_ninazu`. Townspeople: `person.huzalatum` | dawn, evening | buy (fish), hire (a reed boat into the marsh), talk | attested name and debt, invented hut — R1738: Ubar-Ninazu owed fish to the chief of the temple stores (UET 5 411, 1741). |
| `place.sesame_field` | field | **The Sesame Field** | `person.ishtar_ili` (tenant), `person.aplatum`; the owner `person.ishtar_ilum`, whose partners in the lease are `person.ilsu_ibbisu` and `person.balmunamhe` (Bal'a). Townspeople: `person.apil_adad`, `person.aplatum`, `person.ishtar_ilum` | dawn–afternoon | work (sowing month II, harvest months V–VI), talk | attested — R1738: a sesame field leased "in partnership" on 29/II/Si 11, sealed by E-igidubi-isilim (YOS 12 543); oxen entrusted for sesame on 9/I/Si 11. This field's place is **invented**. Sesame's season follows the general farming year (inferred, see `calendar.md`). |
| `place.sheepfold` | yard | **The Fold** | no principal. Townspeople: `person.dingir_mansum`, `person.gurudum` | dawn, evening | buy (sheep, lambs, wool after month XII shearing), talk, hire (shepherd's boy) | attested context — R1738: temple herds placed with herders under contract, shearing in month XII aiming at about 1 kg of wool per animal, hides delivered as proof of death (ARCHIBAB 4 pp. 522–524). Fold **invented**. |
