# Codex

The in-game record of everything the player learns. Entries unlock through lessons,
places, people, tablets and events. Each entry is 60–150 words, carries one evidence
mark for the entry as a whole and names its sources; where a sentence inside an
entry has a different status, it is marked inline.

Entries are grouped by topic. The groups are for the player's browsing; ids do not
depend on them. The codex never mentions the hidden heaven, and before the ending it
never mentions the end of Ur (see Machine data).

**Groups:** [The city](#the-city) · [Houses and daily life](#houses-and-daily-life) ·
[Money and prices](#money-and-prices) · [Trade and merchants](#trade-and-merchants) ·
[Credit](#credit) · [Law and courts](#law-and-courts) · [People and society](#people-and-society) ·
[Temples and gods](#temples-and-gods) · [Writing and learning](#writing-and-learning) ·
[Kings and wars](#kings-and-wars) · [What nobody knows](#what-nobody-knows) ·
[Popular errors](#popular-errors) · [About this game](#about-this-game)

## Machine data

Rendered into `codex.json` (engine §3.10) by these rules:

- **topic** follows the group: The city → `places`; Houses and daily life → `houses`,
  except `codex.food`, `codex.beer`, `codex.fish`, `codex.water` and
  `codex.kitchens` → `food`, and `codex.seasons` → `calendar`; Money and prices →
  `money`; Trade and merchants → `trade`; Credit → `money`; Law and courts → `law`;
  People and society → `people`; Temples and gods → `gods`, except
  `codex.festivals` → `calendar`; Writing and learning → `writing`, except
  `codex.month_names` and `codex.year_names` → `calendar`; Kings and wars and What
  nobody knows → `history`; Popular errors → `history`; About this game → `record`.
- **spoiler** is true for `codex.who_ended_city`, `codex.why_abandoned`,
  `codex.ningal_rota`, `codex.burned_chapel` and `codex.coda`; their `unlock` is
  `ending`. They appear only after the epilogue, under "What the record says". No
  other entry mentions the abandonment of Ur.
- **unlock**: `start` for `codex.evidence_marks`, `codex.map_composite`,
  `codex.calendar_simplified`, `codex.sign_shapes`, `codex.standing` and
  `codex.rumours`. An entry named in a lesson's Unlocks column (`lessons.md`) unlocks
  with that lesson. An entry about a place unlocks on `first_enter:` that place:
  `codex.ziggurat` and `codex.ziggurat_top` (`place.ziggurat_terrace`),
  `codex.gipar` (`place.gipar_court_c7`), `codex.ganunmah` (`place.ganunmah`),
  `codex.dublamah` (`place.dublamah`), `codex.gate_of_nanna`
  (`place.gate_of_nanna`), `codex.ningublaga_court` (`place.ningublaga_temple`),
  `codex.karum` (`place.merchants_assembly`), `codex.enki_temple`
  (`place.enki_temple`), `codex.en_cemetery` (`place.en_cemetery`),
  `codex.five_ways_pedestal` (`place.ninshubur_chapel`), `codex.quiet_street_7`
  (`place.purification_priests_house`), `codex.schools` (`place.school_house`),
  `codex.wall_demolition` (`place.south_tower_rubble`), `codex.purifiers`
  (`place.purification_priests_house`). An entry about a person unlocks on
  `first_meet:` that person: `codex.abisum`
  (`person.abisum`); `codex.sin_mustal` and `codex.sin_mustal_fate` unlock with `ask`
  (he is absent). Every other entry that has a row in **Heard in the town** (below)
  unlocks with `ask`: the player asks someone whose role knows its topic about it (`talk`,
  `ask_about`, engine §17.4), under the row's ask words, and hears the row's line in that
  person's voice; the entry is then added to the codex quietly. Every other entry is in
  the codex from the **start** (`start`): modern questions, scholarship and popular errors
  are read, never asked of a man of 1740.
- **ask**: an entry with a row in Heard in the town carries `ask: {"label", "heard"}`: the
  ask words (lower case, in the world's terms, never a question a modern reader would put)
  and the heard line (one to three sentences, in the first person of whoever is asked,
  plain speech of 1740: no dates BCE, no scholars, no excavations, no evidence words).

### Heard in the town

| Entry | Ask words | Heard |
|---|---|---|
| `codex.wall_and_rampart` | the wall | The rampart is older than anyone's grandfather; the wall on it was Warad-Sîn's. Now the king's men are pulling it down, brick by brick, by his order. |
| `codex.precinct` | the god's precinct | The god's house stands on its terrace inside the precinct, with the Ganunmah where his goods are kept, the Dublamah where oaths are sworn, and the Gipar of Ningal. You go in clean, and you go in dressed. |
| `codex.streets` | the lanes | The lanes are as wide as two donkeys and turn as the houses please. In the rains they are mud to the shin; nobody sweeps them, so the doorsteps go up and the lanes go up with them. |
| `codex.street_of_amurrum` | the street of Amurrum | The street of Amurrum is named for the god of the Amorites. Every street here is somebody's god's street; ask for a house by its owner, not by the street. |
| `codex.main_room` | the main room of a house | The long room at the back is where the family eats and sleeps, and the dead lie under its floor. We set out bread and water for them; they are still of the house. |
| `codex.kitchens` | bread and ovens | Bread is slapped on the inside of the oven and comes off flat. A house with no oven buys its bread at the cook-shop, like half the lane does. |
| `codex.roofs` | the roof before the rains | Every man mats and plasters his roof before the rains, or he sleeps wet all winter. Straw and clay from the quay, a day's work, and it holds. |
| `codex.doors` | doors and locks | The street door is wood and turns on a stone; the inner doors are reed and take no lock. Silver goes in a sealed jar or under the floor, and tablets in a jar in the storeroom. |
| `codex.dress` | what to wear | A man goes out in a fringed tunic and a shawl. Into a temple or before the judges you go well dressed, or they look at your clothes before they listen to you. |
| `codex.food` | what people eat | Barley, dates, fish and onions; bread and beer every day, meat at a festival. The rich grill fish in their courtyards. |
| `codex.fish` | fish | Fish is everyday food here. The god's fishermen bring his share to the Ganunmah, and the temple sells what it does not eat. |
| `codex.water` | water | Water comes from the wells in the squares or from the canal, carried in jars. A house with its own well is a rich house. |
| `codex.health` | sickness and healers | When fever comes, you go to the healer for herbs, or to the purifiers to drive out what is in you. Neither comes cheap, and neither promises. |
| `codex.sealed_bags` | sealed silver | Silver goes about in little bags, weighed, tied and sealed. Nobody reweighs a bag while the seal is whole and the sealer is trusted; break it alone and nobody will believe it was light. |
| `codex.wages` | wages | A hired man gets a shekel of silver a month, or a gur of barley. A year's rent of a house is a month or two of his wage. |
| `codex.rents` | rents | A whole house lets for about a shekel a year, an upstairs room for less. Houses cost more here than in any city of the south: there is no room. |
| `codex.slave_prices` | the price of a person | A grown man sells for twenty shekels or more, a woman for less, a child for less again. Debt sells more people than war does. |
| `codex.transport_costs` | the cost of carrying | A big boat hires for a sixth of a shekel a day, crew and all. A donkey eats ten sila of barley a day and carries what two men can. |
| `codex.chiefs_of_merchants` | the chiefs of merchants | The chiefs of merchants sell the palace's barley and collect its silver, and they answer for it with their own houses. When the palace calls in arrears, their sons go hungry. |
| `codex.sin_mustal` | Sîn-muštal | Sîn-muštal was the greatest merchant in Ur. He sealed for Samsu-iluna, then for the rebel king, and governed Larsa for him. Now his house is shut. |
| `codex.sin_mustal_fate` | what became of Sîn-muštal | Nobody knows where Sîn-muštal is. Babylon took him, or he ran; either way, every man who dealt under him is looking over his shoulder. |
| `codex.miksum` | the boat toll | The king's toll officer takes his share of every boat at the quay. Show your tablet and pay on his scale; argue and you pay more. |
| `codex.road_north` | the road north | To Babylon and Sippar you go by boat, upriver, a few days. Beyond that is half a year there and back, and only where merchants keep houses. |
| `codex.dilmun_ended` | the Dilmun trade | My grandfather's ships went to Dilmun for copper. None go now; the trade looks north, to Babylon. |
| `codex.partnerships` | partnerships | Men pool their silver for a venture and write it down: who put in what, who takes what share. An agent who cheats his partners pays three times over. |
| `codex.agents` | the travelling agent | A merchant gives an agent goods and silver, and the agent comes back with profit and sealed receipts. No receipts, no share. |
| `codex.interest` | interest | Silver lent bears a fifth: five shekels lent, six come back. Barley bears a third. |
| `codex.misharum` | the king's release | Now and then the king proclaims equity: debts are wiped out and people sold for debt go home. A creditor dreads it; a debtor prays for it. |
| `codex.after_decree` | "after the decree of the king" | A buyer who is careful has "after the decree of the king" written into the tablet, so the next release cannot undo his purchase. |
| `codex.lost_tablets` | a lost tablet | A debt ends when its tablet is broken. If the tablet is lost, you go before the elders and have it declared void, "to be broken when found". |
| `codex.witnesses` | witnesses | Every tablet names its witnesses and their fathers, and they seal it. Get two who will still be in the city when you need them. |
| `codex.courts` | who judges | The judges, the mayor and the elders, the governor, the king's servants and the king himself: it depends on the matter and on who you know. Most things end in an oath at the Dublamah. |
| `codex.claim_against_house` | a claim against a house | You bring a claim against a man's house, not against the man; his house answers for him. |
| `codex.tablet_of_no_claim` | the tablet of no claim | When a case is over, the loser seals a tablet swearing by the god and the king never to sue again, and the winner keeps it. |
| `codex.sealed_verdicts` | old verdicts | A verdict sealed under the old king still stands under the new one, if the tablet is sealed and the witnesses are alive. |
| `codex.kings_decree` | the king's decree | We go by the decree of the king, and by tablets, witnesses and oaths. What the king said is justice; what the tablets say is what happened. |
| `codex.stolen_goods` | stolen goods | If you find your stolen goods in another man's hands, bring witnesses who know them, and he must bring the man who sold them to him. Somebody always pays. |
| `codex.river_ordeal` | the river | Men threaten to take each other to the river, and let the god decide. Here the elders send you to swear at the Dublamah instead. |
| `codex.no_debt_prison` | debtors | A creditor takes a debtor's people into his house to work off what is owed. There is no prison for debt; there is the creditor's grinding stone. |
| `codex.bribery` | gifts to officials | You do not go to an official empty-handed. Nobody calls it a bribe; you call it a gift, and he calls it a favour. |
| `codex.guarantor_oaths` | sureties | When a girl is sold, her brothers swear to take her place if she runs. So she does not run. |
| `codex.runaways` | runaways | A runaway is found by witnesses and informers; the man who swears he saw him gets ten shekels. Hide one and you answer for him. |
| `codex.ransom` | ransom | A merchant ransoms a captive, and the captive's house pays him back; if it cannot, the temple; if the temple cannot, the palace. |
| `codex.ward` | the ward | The city is cut into wards, each with its overseer. He keeps the lists: who lives where, who owes the corvée. |
| `codex.corvee` | the corvée | Every man owes the king labour. Those who can, hire a man to go in their place; the soldiers home from the war are cheap. |
| `codex.absent_husbands` | wives of absent men | If a man is taken captive and his house has bread, his wife waits. If there is no bread she may go to another man, and if the first comes home she goes back to him. |
| `codex.soldiers` | soldiers | The king's soldiers and the general's fisher-soldiers are in the marshes and at the wall. They witness sales, and they take people when they are told to. |
| `codex.nanna` | Nanna | Nanna is the moon and lord of Ur. We swear by him and the king, weigh by his temple's weights and name our children for him. |
| `codex.ningal` | Ningal | Ningal is Nanna's wife; her temple is in the Gipar. Her porters and sweepers keep their turns whatever the city does. |
| `codex.no_en_priestess` | the en-priestess | There has been no en-priestess in the Gipar for longer than I have been alive. Her rooms stand empty. |
| `codex.festivals` | the festivals | Every month has its rites: the harvest feast, Ningal's festival, the lamentations, the boat of light. The whole city follows the god's year. |
| `codex.humbaba_faces` | the demon faces | A clay face of Humbaba by the door keeps bad things out, or so my mother said. |
| `codex.journey_symbol` | the god's emblem on its journeys | When a god's emblem goes round the villages it brings in gifts, and the right to walk with it is bought and shared like a field. |
| `codex.literacy` | reading and writing | A scribe reads for you for a fee. Most of us sign with a seal, and a seal does not need to read. |
| `codex.month_names` | the months | The year begins with the harvest month, in spring. This is the month of the plough, the eighth. |
| `codex.samsu_iluna` | the king | Samsu-iluna is king, Hammurabi's son. He gave Nanna a golden throne once; this year he took Ur back and ordered the walls down. |
| `codex.revolt` | the revolt | Two years ago the south rose against Babylon, and for a year we dated our tablets by the rebel king. Then Samsu-iluna came back. |
| `codex.rim_sin_ii` | Rim-Sin, the rebel king | Rim-Sin, the rebel, called himself king of Larsa. Samsu-iluna says he killed him; I say nothing. |
| `codex.reconquest` | the return of Babylon | Larsa went back to Babylon in the spring; we only this autumn. Who held the city between, ask someone braver than me. |
| `codex.uruk` | Uruk | Uruk rose with us and fell with us; its wall is coming down like ours. Some of its people are here, in the huts by the wall. |


---

## The city

### `codex.city_oval` — Ur in 1740

**attested** — R1740 (Einwag, Otto & Fassbinder 2023; Otto 2023; Van De Mieroop 1992; UE VII pp. 9–10)

Magnetometry of the whole South Mound in 2017 and 2019 showed Ur as a densely built
oval, about 1,200 by 800 metres (some 60 hectares), "surrounded by an oval city wall"
with "a broad waterway" outside it. Beyond the wall lay suburbs: Woolley saw a
suburb beyond the eastern canal running for "the best part of 2 km", and building
traces almost all the way to al-'Ubaid, six kilometres off. Estimates for the whole
city range from 120 to 500 hectares. Texts speak of palm groves near the gates,
vegetable plots on the canal banks and wide cornfields. Over everything rose the
ziggurat of the moon god.

### `codex.ziggurat` — The Etemenniguru

**attested** — R1740 (UE VII pp. 1, 4); R1738

The ziggurat of Nanna, the Etemenniguru, was in 1740 "essentially that of Ur-Nammu",
built about three and a half centuries earlier and "restored on its old lines" under
the kings of Larsa. Its base measured about 62.5 by 43 metres, mudbrick cased in
baked brick and bitumen. Its terrace had been "refaced and greatly strengthened",
perhaps as the city's innermost defence. How high it stood in 1740, how it was
finished and what shrine crowned it are not known (see *The top of the ziggurat*). The
great staircase seen in modern photographs belongs to a 1980s restoration.

### `codex.precinct` — The precinct of Nanna

**attested** — R1738 (Charpin 2017–18; UE VII)

The sacred precinct of 1740 was smaller than the great walled "Temenos" on Woolley's
plans, which is the Neo-Babylonian enclosure of a thousand years later. It held the
ziggurat on its terrace, the Ganunmah storehouse, the Dublamah gate where oaths were
sworn, the Gipar with the temple of Ningal, and courts with stelae and altars.
Other temples known from texts — of Ningublaga, Inanna, Ningišzida — stood somewhere
in the city; the game places them, but their sites are not known.

### `codex.gipar` — The Gipar

**attested** — R1740, R1738 (UE VII pp. 54–55; Charpin 2017–18)

The Gipar, about 79 by 76 metres, held two blocks: the temple of Ningal and the
residence of the en-priestess. The Ningal block had a paved court with a laver,
Ningal's "bed-chamber", a treasury, and a kitchen with a well, a scored butcher's
table and a bread oven. In its court C7 stood Hammurabi's diorite stela, a bitumen-coated
altar and rows of stela bases. Under the residence lay the vaults of earlier
en-priestesses. In 1740 the residence had had no en-priestess for decades.

### `codex.ganunmah` — The Ganunmah

**attested** — R1738, R1740 (ARCHIBAB 4 pp. 193, 222)

The Ganunmah was Nanna's storehouse, about 57 metres square, built under Warad-Sin
(year name of 1830). It held the god's silver and precious offerings, and oil,
butter, cheese, dates and honey; grain went to a separate granary. Its clerks
inventoried dedicated objects by donor over a hundred and fifty years. Silver owed to
the temple was paid "into the treasury of the Ganunmah", and loans at Ur were weighed
"by the weight of the temple of Nanna". Receipts for its issues were sealed by
temple officers, some of whom sealed for the rebel king.

### `codex.dublamah` — The Dublamah, where oaths are sworn

**attested** — R1740 (Charpin 2017–18 p. 194; ARCHIBAB 4 p. 312 n. 9)

The Dublamah was the old monumental gate of the ziggurat terrace. In the Isin-Larsa
period it was walled up and a new gate was cut further south-east. The "old Dublamah"
still received bread offerings and hosted "judicial and religious activities": oaths
required by judges were sworn there, and a class of prebend-holders ran the ritual
around every oath. A prebend trial of about 1788 was held "in the Dublamah in the
presence of servants of the king and judges".

### `codex.gate_of_nanna` — The gate of Nanna

**inferred** — R1740 (TS 58, near Larsa, 1752; Wells, Magdalene & Wunsch)

Near Larsa in 1752, judges sent two parties to the city assembly and elders "at the
gate of Nanna", where the emblem of Nanna, the bird of Nin-mar, the spade of Marduk
and the weapon of Abnum "took their stand" while witnesses confirmed an old oath.
Parties often settled "at the gate of the oath". The game makes the new gate of
Nanna's terrace at Ur such a place, where elders sit and parties swear and settle.
That Ur used its gate this way is an inference from the Larsa case.

### `codex.ningublaga_court` — Trial in the court of Ningublaga

**attested** — R1740 (UET 5 254; ARCHIBAB 4 pp. 80, 452; Földi)

In 1761 a man named Uselli cleared himself of a charge of theft, brought by
Enamtisud of the purification priests' house, by an oath "before the weapon of
Ningublaga" in that god's temple courtyard. In 1756 a hearing over lost animals,
probably in the same court, was witnessed by the mayor, the chief merchant, the
governor and the temple head. The god's name may instead read Nin-ezen or Nin-BÀD.
Where his temple stood is not known.

### `codex.wall_and_rampart` — The wall of Ur

**attested** — R1740 (UE VII pp. 1, 4; CDLI P448412)

Ur-Nammu's rampart, a bank of mudbrick 25 to 34 metres wide, still stood in 1740.
Warad-Sin claimed to have built "the great city wall of Ur" on it in 1825, with
bricks baked in under five months; he raised its parapets and "the top of its main
gate", strengthened its levee and dug its moat, and named it "Nanna Makes Firm the
Foundations of the Land". Of the wall itself, archaeologists found "not a single
brick" in place. A keeper "of the great gate of Ur" is named in 1760; the gate's name
and site are unknown.

### `codex.wall_demolition` — Destroying the wall

**inferred** — R1740 (year-11 name; ARCHIBAB 4 p. 116)

Samsu-iluna's year-11 name says he "destroyed the city walls of Ur and Uruk", and
he "did not touch the dwellings". No slighted Old Babylonian wall has been excavated,
and whether "destroy" meant levelling or symbolic breaching is unresolved. The likely
result: parapets, gate towers and gateways pulled down and breaches cut; the earth
rampart, too big to move, left as a raw bank with heaps of broken brick; baked brick
carried off. Robbing brick from ruins was normal at Ur. The month of the work is not
recorded; the game sets it in months VIII to X (invented).

### `codex.karum` — The kārum

**attested** — R1738 (ARCHIBAB 4 pp. 388, 411–413)

The kārum was the harbour and merchants' quarter. Contracts at Ur contrast land "of
the kārum" with land "of the inside of the city", lease "a house of the kārum", and
once give land "inside the orchard of the kārum". Loans were repayable "at the quay of
Ur", four of them "at the market rate". The kārum lay outside the upper town and
beyond the wall. Some scholars think foreign traders lived there; that is
interpretation. The game's layout of the quay and its east-bank position are
invented.

### `codex.southern_quarter` — The southern quarter

**attested** — R1740 (Otto 2023; Otto & Einwag 2024)

Around 1865–1850 King Sîn-iddinam rebuilt Ur's wall and settled "the Children of Ur"
in new quarters "where they could sleep well". Excavations since 2017 have found
this southern quarter: "a fairly rectangular layout ... with large compounds", a broad
street and villas with yards. One, the house of Sîn-nādā, had 236 square metres,
sixteen rooms, two domed ovens, a grill with fish bones and a yard perhaps for
fattening sheep. The old core of the city stood metres higher; walking south meant
walking downhill into wider streets.

### `codex.streets` — Streets

**attested** — R1740 (UE VII pp. 15–17, 22)

Ur's lanes were about 2.5 to 3 metres wide, "very narrow and irregular, their
direction dictated merely by the accidents of the ownership", with blind alleys and
private passages. Corners were rounded off. The surface was trodden earth: "wet
weather transforms such into a quagmire", and refuse "simply flung into the street"
raised the lanes until thresholds had to be raised too. No drain ran into a street.
Carts kept to country roads. Open sheds served as donkey stalls. No market square,
public well-head or street lamp is attested.

### `codex.street_of_amurrum` — The street of Amurrum

**attested** — R1738, R1740 (SVJAD 21:4)

Only two ancient street names from Ur survive. One, from a tablet of 1741, is "the
street of Amurrum", named for the god of the Amorites. Where it ran is not known. The
English names on Woolley's plans — Paternoster Row, Church Lane, Store Street, Quiet
Street, Carfax — are the excavator's inventions and have no historical value. Every
other street name in the game is invented on the pattern "street of a god".

### `codex.wayside_chapels` — Corner chapels

**attested** — R1740 (UE VII pp. 30–32, 173)

Small chapels, privately founded, took corner sites in the lanes. Steps led up into
a paved court with a brick altar, a stone holy-water stoup carved with men and birds,
the god's statue in a back niche and a store for gifts; one had a water-buffalo skull
on its wall. Priests attended "at fixed hours on various days" and were paid from
rents on houses the chapel owned. At the Hendursag chapel a terracotta bull-man 61 cm
high, "painted bright red with black on the beard and eyes", guarded the door.

### `codex.five_ways_pedestal` — The pedestal at the Five Ways

**attested** — R1740 (UE VII p. 17)

Where five lanes met — Woolley's "Carfax" — stood a brick pedestal. Nobody knows
what it was for. Woolley joked that it held a street lamp; that is a joke, not
evidence. The Ninšubur chapel stood nearby, with a clay box decorated with snakes;
its statue was found thrown down. The game shows the pedestal as it was found and leaves its purpose open. Five lanes meeting made the spot a natural place to meet, gossip and hire a porter (invented).

### `codex.enki_temple` — The temple of Enki

**attested** — R1740 (UE VII p. 9; ARCHIBAB 4 p. 521); N:ur_before_the_revolt

Rim-Sin I built a temple of Enki in Ur in his eighth year (1815), on the south-east
rampart, where the ziggurat of Eridu can be seen across the plain. Priests of Enki of
Eridu kept their own tradition at Ur, with names like Eridu-liwwir, "May Eridu shine!".
Charpin thinks they came from Eridu in several waves, the last under Rim-Sin. A
temple of Ningišzida was also built into the defences.

### `codex.en_cemetery` — The burial ground of the en-priestesses

**attested** — R1740 (CDLI P448444; ARCHIBAB 4 p. 202)

The en-priestess Enanedu found the burial ground of her predecessors unwalled, its
entrances collapsed, "no watch ... set up". She "surrounded that collapsed place with a
big wall, set there a strong watch, and ... purified that place", naming the wall "May
the One Who Shows Fear of Me Be Praised". Five or six corbelled vaults of buried
priestesses lay under the residence, and each en-priestess "had to provide funerary
offerings to those who had preceded her". In month VI a festival of Ninazu honoured
the dead priestesses.

---

## Houses and daily life

### `codex.houses` — A house at Ur

**attested** — R1740 (UE VII pp. 17–25); R1738 (Van De Mieroop 1992)

A house had baked-brick footings — three courses for the poor, fifteen or twenty
for those who wished to be seen — and mudbrick walls above, plastered and often
whitewashed inside. The front was blank. An offset door led into a porter's lobby,
then a paved court sloping to a central drain, with the main room across it. There
was a kitchen with a beehive oven, and a lavatory under the stairs over a deep shaft
of clay rings. Ordinary houses had 40 to 72 square metres of floor; some poorer
"linear houses" had two to four rooms and no court.

### `codex.main_room` — The main room

**attested** — R1740 (UE VII pp. 29–30; Otto & Einwag 2024 p. 217)

The long room at the back of the court had a low brick altar, a flue or niche, a
pedestal, and the family vault beneath it. Woolley called it a "domestic chapel".
Scholars now read it as the main room of the house, the *papāhum*, "clearly not a
chapel in a private context": the family lived over its dead. By day a runner rug lay
on the floor; at night, bedding.

### `codex.family_vault` — The dead under the floor

**attested** — R1740 (UE VII pp. 33–35; Stone et al. 2021)

Families buried their dead in brick vaults under the main room. When a new burial
came, earlier bones were "unceremoniously bundled together into the corners". Adults
who did not fit went into oval clay coffins; infants into pairs of bowls set under the
pavement. The vault of the Sîn-nādā house held the bones of sixteen people "neatly
packed together", brought from a previous home.

### `codex.kitchens` — Ovens and bread

**attested** — R1740 (UE VII p. 25; Otto & Einwag 2024)

The kitchen had a brick range with troughs for charcoal and a terracotta beehive oven
about 60 cm across. Flat bread was slapped onto the oven's inner wall. Elite houses
had two domed ovens and grilled fish in the court. Woolley's "little iron braziers"
are an error: he drew them from modern parallels, and iron was not in use. A household without an oven bought its bread at a cook-shop (invented).

### `codex.roofs` — Roofs and the rains

**attested** — R1740 (UE VII pp. 21–22)

A roof was poplar poles, a layer of matting, reeds, more matting and mud, about 25 cm
in all, on palm-log posts. Roofs drained inward to the court. In the rains — about
100 mm a year, mostly November to April — an unrepaired roof leaked and the lane
outside turned to mud. Re-matting the roof before winter is a chore every
householder knows (inferred).

### `codex.doors` — Doors

**attested** — R1740 (UE VII pp. 21–22; Stone et al. 2021 p. 188)

Doorways were often arched. Street doors were solid wood turning on brick or stone
pivots; inner doors were reed panels in a wooden frame. In the general Abisum's house,
archaeologists found the lower parts of reed doors still in their frames. Reed doors could not be locked: a household kept its silver in the vault or a sealed jar, and its tablets in jars or baskets in a storeroom (inferred).

### `codex.furniture` — What was in a house

**attested** — R1740 (Otto & Einwag 2024; UE VII pp. 28, 180–186)

Reed mats, rugs or skins; storage jars; broken clay plaques in corners; children's
rattles and knucklebones; a game board; hematite weights; worn cylinder seals.
Woolley found "no trace at all" of furniture, but clay models show beds with cord or
reed mattresses and reed-seated chairs. Pottery was "almost exclusively utilitarian,
plain and dull". Tools were wrought copper. Looms, spindle whorls, grinding stones
and lamps were not reported in the pages read (silent).

### `codex.dress` — Dress

**attested** (types only) — R1740 (UE VII pp. 173–175)

What people wore is known only from Ur's clay figures and seals. Men appear in a
fringed tunic and a shawl, a tunic over the left shoulder with a pleated skirt, a
shawl belted round the waist with a turban, or a loincloth and turban. Women wear a
plain fringed garment from shoulders to ankles, a flounced garment, a spotted cloak
or a chevron-banded dress, with choker necklaces, earrings and bracelets. Colours,
garment names, footwear, soldiers' kit and priests' dress are not documented; the
game's versions are invented.

### `codex.food` — Food

**attested** — R1740 (Otto & Einwag 2024 pp. 209–210; Yale culinary tablets)

An elite house at Ur ate "a considerable amount of fish in addition to sheep, goat,
pork and beef", grilling fish in its court. Pigs belonged in the townscape. Bread
was flat; brewing waste fattened sheep. Three Old Babylonian tablets now at Yale give
stews built on water, fat, salt, onion, leek and garlic, milk and barley cakes; where
they were written is not known. The ordinary diet of barley, dates, fish and onions is
inferred.

### `codex.beer` — Beer

**attested** — R1740 (Farber 2021 p. 101; CDLI P448412)

Beer was brewed from barley (and, the game assumes, dates) and drunk daily. It cost
more than three times as much as barley by volume. Warad-Sin's wall-builders were
given two sila of beer a day with their bread. What beer types existed, and whether
drinking straws were used at Ur, the reports do not say. Beer could be had on credit at a tavern and repaid in grain at harvest (law only — LH §§108–111, King).

### `codex.fish` — Fish

**attested** — R1738, R1740

Fish was everyday food at Ur (inferred from the excavated diet). The temple of Nanna
sold fish and paid the silver into the Ganunmah; four litres of flour a day were
issued for "the fish of the temple of Sin" in 1741; soldier-fishermen worked the
marshes under the generals; and the chief of the temple stores pursued a fisherman
for a debt of fish.

### `codex.water` — Water

**attested** — R1740 (UE VII p. 22); R1738

Water came "from the public wells, from the canals or the river". The Ningal temple's
kitchen had its own well. How clean the water was, and how it was carried, the
reports do not say. The game's wells in squares are invented placements. Water was carried in jars, on the head or by donkey. A house with its own well was a rich house; most families depended on a public well or the canal, and on whoever fetched for them, often a slave or a child (inferred).

### `codex.health` — Health and healers

**attested** (in part; healers are silent) — R1740 (Stone et al. 2021 p. 186)

Skeletons from the rich Sîn-nādā household were "astonishingly healthy", with "no
signs of hard labor", some past seventy — but that is one rich family. Infant
mortality "seems to have been terribly high". Healers (*asû*), exorcists (*āšipu*) and
epidemics are not covered by the reports; the game's purifiers and their fees are
partly invented. The game's sicknesses come and go at rates the game sets; it does not claim to know what made people ill at Ur (invented).

### `codex.seasons` — The year at Ur

**inferred** — R1740 (modern proxies from Nasiriyah; UE VII p. 16)

Summer highs reach 43–47 °C; January nights fall to about 6 °C; about 100 mm of rain
falls, mostly from November to April. Woolley wrote of "violent winds which are
piercingly cold in winter and in the dry weather bring with them the sandstorms".
Barley was sown in months VIII and IX and harvested in months I to III; dates came in
just before month VIII. These are modern figures; the climate of 1740 is not known.

### `codex.storeys` — One storey or two?

**attested** (as an open question) — R1740 (UE VII pp. 25–28; Otto & Einwag 2024 p. 216)

Nobody knows whether Ur's houses had upper floors. Woolley argued for two: a solid
stair would not be built for a roof, no ground-floor room suits family sleeping, and
the walls could carry a floor. Stone and Van De Mieroop argued for one storey with
stairs to the roof. Otto and Einwag argue for two in the Sîn-nādā house. Rental
contracts do name a rentable "upstairs" (*rugbum*). The game shows a roof terrace and
leaves the question open.

---

## Money and prices

### `codex.weighing_silver` — Weighing silver

**attested** — R1740 (Hafford, Einwag & Otto 2023 pp. 178–179; MAAO 9)

Silver was weighed, not counted. A buyer put silver in one pan of a hand scale and
stone weights in the other. Most weights were ovoid or shaped like a sleeping duck,
of polished hematite. A matched set of ¼, ½, ⅔ and 1 shekel from a looted tomb near
the general Abisum's house agrees with itself within half a percent; but hand scales
were accurate to only about 5%, so every weighing could be argued over. Silver moved
in small bags sealed after weighing.

### `codex.shekel` — The shekel and the mina

**attested** — R1740 (Hafford 2023)

Weights from Old Babylonian houses at Ur fit a shekel of about 8.4 grams of silver;
across Mesopotamia shekels ranged from 8.0 to 8.8 grams. Sixty shekels made a mina,
sixty minas a talent. The smallest unit was the "grain" (ŠE), the weight of a barley
corn, 180 to the shekel (inferred: the ratio is known only from a summary). Prices in
the game are reckoned in grains: a loaf is a grain or two, a sheep about a shekel, a
mina of tin several shekels.

### `codex.sealed_bags` — Sealed silver

**attested** — R1740 (ARCHIBAB 4 p. 455 n. 43)

Silver travelled in small bags tied and sealed after weighing (*kankum*), as opposed
to loose silver (*piṭrum*). A sealed bag could pass from hand to hand without
reweighing as long as the seal was intact and trusted. Hacksilver, rings and coils as
money were not covered by the reports. A merchant who broke a bag's seal before witnesses and found it light had a claim against whoever sealed it; one who broke it alone had only his word (inferred).

### `codex.barley_money` — Barley as money

**attested** — R1740 (Farber 2021; LE §1)

Barley was the other money. Wages, rents and loans were reckoned in it as often as
in silver. The "fair" price, in the law and in mathematical exercises, was one shekel
of silver for a gur of barley (about 300 litres). A gur held three hundred sila, and a
sila was about a litre; ten sila made a bán. Small purchases — bread, beer, a day's
donkey — were paid in sila of barley. A hired man earned one shekel of silver
or one gur of barley a month.

### `codex.barley_prices` — The price of barley

**attested** — R1740 (Farber 2021 pp. 100–103)

Across Babylonia in Samsu-iluna's years 1 to 11, barley fetched about 0.40 shekel a
gur in months I to V, after the harvest, and about 0.66 shekel in months VI to XII.
So it was cheapest at harvest and dearest in winter, and a man who bought at harvest
and lent at sowing did well. These are averages for the whole land, not prices at Ur.

### `codex.prices_averages` — Where the game's prices come from

**attested** — R1740, R1738 (Farber 2021)

No price survives from Ur for these years. The game's prices come from
averages of Old Babylonian prices across all Babylonia, collected by Farber in 2021:
barley, oil, beer, rents, livestock, slaves and wages. Where even that is lacking
(dates, wool, tin, bricks, cloth), the game uses its own estimates, marked as
invented. Real prices at Ur in a year of war and demolition may have been very
different.

### `codex.wages` — Wages

**attested** — R1740 (Farber; LE §11; CDLI P448412)

The legal norm for a hired man was one shekel of silver or one gur of barley a month;
self-hired workers paid in silver averaged 8.58 shekels a year. Warad-Sin boasted that
his wall-builders each received daily 3 bán of barley, 2 sila of bread, 2 sila of beer
and 2 shekels of oil. In practice a year's house rent equalled one or two months of a
hired man's wage, and a slave cost about two years' wages (inferred).

### `codex.rents` — Rents

**attested** — R1740 (Farber 2021 p. 139)

A whole house rented for about 1.17 shekels a year (ranging from a tenth of a shekel
to three), a wing of a house for 0.48, an upstairs room for 0.66. House prices at Ur
were the highest among the southern cities: space was at a premium. The first tablet
dated by Samsu-iluna at Ur after the revolt, on 15/VIII/Si 10, is a house rental.

### `codex.slave_prices` — The price of a person

**attested** — R1740 (Farber); RFix

Across Babylonia, an enslaved man averaged 24.53 shekels, a woman 17.59, a boy 12.42,
a girl 6.97. An ox cost 12.61. Earlier sales show other figures: brothers sold their
sister for 5 shekels; a woman sold herself for 2⅓; a debtor handed over his son for
10 of the 20½ shekels he owed. These prices are part of the economy the game teaches.

### `codex.transport_costs` — What carrying cost

**attested** — R1740 (Weszeli pp. 91–103; LH §277, King)

Boats of 10 to 60 *kurru* (about 1.9 to 11 tonnes) were worked by one to six men.
Boat hire ran at about 2 *qû* of barley per *kurru* of cargo per day; the laws give
one sixth of a shekel a day for a 60-*kurru* boat. A donkey cost at least 10 litres of
barley a day and carried about 75 kg. Transport added 2 to 7.4% to the value of a
cargo. A boatman who delivered nearly a tenth short was convicted of theft on his
sealed shipping tablet.

---

## Trade and merchants

### `codex.merchants_of_ur` — Merchants of Ur

**attested** — R1740 (ARCHIBAB 4 pp. 372, 419–420)

In Ur's contracts the creditor is "generally designated by the term DAM.GÀR",
"merchant": the same word. Ur's merchants in these years were mostly local creditors,
temple agents and farm operators, not great sea traders. A common clause reads "the
creditor of PN shall not seize PN₂". A merchant who takes on the recovery of debts is
doing what the word meant.

### `codex.chiefs_of_merchants` — The chiefs of merchants

**attested** — R1740 (ARCHIBAB 4 pp. 451–456)

Ur had several chiefs of merchants at once. Hammurabi ordered fields for
"Sin-muštal, Ili-iddinam, Ili-išmeanni, three chiefs of the merchants of Ur"; a fourth,
Munawwirum, appears in another letter. They marketed the crown's produce, held palace
concessions, collected tax silver from towns and commanded "chiefs-of-five". Their
concession debts were personal: one merchant's sons were barred from their own
granary "as long as they have not paid their concession". No chief of merchants is
named after the reconquest.

### `codex.sin_mustal` — Sîn-muštal

**attested** — R1740 (ARCHIBAB 4 pp. 453–456 and nn. 49–50)

Sîn-muštal son of Sîn-magir was the foremost merchant of Ur. Hammurabi once summoned
him to Babylon with 1,800 gur of barley and seven minas of silver "old arrears"; the
merchants replied, "Since it is now harvest, we would like to go after the harvest!"
Under Samsu-iluna he sealed as the king's servant. Under the rebel Rim-Sin II he cut a
new seal as "servant of Rim-Sin" and became governor of Larsa. Then "he disappears from
our texts". What became of him is not known.

### `codex.tablet_of_the_king` — The tablet of the king

**attested** elsewhere — R1740 (AbB 2 84; Weszeli pp. 97–98)

At the toll station of Basum "an inspector steps onto merchant boats going up- and
downstream ... and checks the royal permit, i.e. a 'tablet of the king' ... If the
merchant has no royal passport, he is not allowed to pass and is sent back." Tax passes
were short sealed notes showable "at every tax station or harbour". For a man coming
home in 1740, such a tablet would also be proof that he stood with Babylon (inferred).

### `codex.miksum` — The boat toll

**attested** elsewhere — R1740 (Weszeli pp. 97–98)

The *miksum* was "the only known tax on boats", collected by a royal toll officer.
How much it was is not known; the game's toll is invented. Whether a toll station
stood at Ur's own quay is also not known: the game puts one there. Between Babylonian Larsa and rebel Ur lay a front of six months, and Karra-Utu, whose canal head could send water toward Ur's marshes, was a natural checkpoint (inferred).

### `codex.donkeys_and_boats` — Donkeys and boats

**attested** — R1740 (Weszeli; LE §10; LH §269)

Bulk goods moved by boat; overland, by donkey. A donkey hired for at least ten litres
of barley a day and carried about 75 kg. Traders travelled with their goods or sent a
trusted man, and hired guards or soldiers. Wheeled carts were known but "confined to
the country roads and perhaps to a few main avenues". Camels were not used.

### `codex.road_north` — The road north

**attested** — R1740 (Ziegler, Otto & Fink 2023 pp. 136–145)

The best-documented long journey of a southern Babylonian in these years went north:
by boat from near Larsa to Babylon and Sippar, up the Tigris to Aššur, through the
Habur, to Emar and back, in six months and fourteen days, about 1748. The party
avoided the old kingdom of Mari and stopped only where there were organised merchant
colonies. Coming home, Sippar to Larsa took six travel days. The traveller kept small
tablets of his stages and compiled them at home as "a kind of expense voucher".

### `codex.tin_and_textiles` — Tin and textiles

**attested** — R1740 (Walker 1980)

Babylonian woollen textiles went north; tin came south through Sippar. Tin was
needed to make bronze; wool was the south's great product, sheared from temple flocks
in month XII. The game's prices for tin and textiles are invented. Tin had long come down through Eshnunna; in the revolt Eshnunna was allied with the rebels and its road was closed to a loyal man. A trader coming home in 1740 with tin carried something the south could not easily get (inferred).

### `codex.dilmun_ended` — The end of the Gulf trade

**attested** — R1740 (ARCHIBAB 4 pp. 427–439; UET 5 367)

Ur is famous for its trade with Dilmun in the Gulf, which brought copper by the tonne.
But the last Ur–Dilmun venture on record is a loan of 1795 "for a commercial
expedition to Tilmun to buy copper". After Babylon conquered the south in 1763, the
palace trade through Ur looked north. A merchant of 1740 who sailed to Dilmun would be
the only one on record.

### `codex.ea_nasir` — Ea-nāṣir

**attested** — R1740, R1738 (ARCHIBAB 4 pp. 427–439, 524–527)

Ea-nāṣir, the copper trader famous for the angry letters of his customers, worked
about 1813 to 1804 — fifty to eighty years before 1740. His house at Ur (Woolley's
"No. 1 Old Street") belongs to his time. No heir of his, or of the other great trading
households of that age, can be traced after about 1787. In 1740 he is a grandfather's
memory; at most his tablets lie in somebody's house.

### `codex.partnerships` — Partnerships

**attested** — R1740, R1738; law only (LH §§100–107, King; AṢ, Westbrook)

Merchants pooled capital in partnerships (*tappûtum*) and trading ventures
(*harrānum*). The laws required the travelling agent to bring sealed receipts; an
agent who cheated paid threefold; a merchant who falsely denied receiving payment paid
sixfold. A later edict kept capital "for a business journey, for partnership or a
trading venture" safe when debts were broken. At Ur in 1739 a sesame field was leased
"in partnership"; no merchants' partnership of the 1750s or 1740s survives.

### `codex.agents` — The travelling agent

**attested** — R1740, RFix (Road to Emar; LH §§100–107)

A merchant advanced capital to a travelling agent (*šamallûm*), who carried goods,
sold, bought and came back with profit and receipts. One agent who "travelled with
Apil-Sin for five months" was paid 535 litres of barley. A merchant took commissions
for many things: ransoming captives, recovering debts, finding goods. A freelance
agent working for many unrelated clients is attested nowhere; the protagonist is
partly that (invented).

---

## Credit

### `codex.loans_at_ur` — Loans at Ur

**attested** — R1738, R1740 (ARCHIBAB 4 pp. 347–348, 375, 383)

About 127 loan tablets survive from Ur. Credit was small-scale, silver-based and
personal: some borrowed "very small sums ... simply to live", and "the lure of profit
does not seem to be at the centre". Interest loans were in silver only, at 20%.
Barley loans were interest-free. A third of loans with several debtors made them
jointly liable. Only three loans are dated by Samsu-iluna and three by the rebel
Rim-Sin II.

### `codex.qiptum` — Credit on trust

**attested** — R1738, R1740 (Jacquet, ARCHIBAB 4 p. 383)

The commonest loan at Ur was the *qīptum* (written ŠU.LÁ): silver or barley given "on
trust", without interest, but carrying a penalty if late — a fifth more for silver, a
third more for barley, "sworn by the king". It was exactly this kind of credit, with
interest-bearing loans, that the kings' debt-release edicts cancelled. Protective clauses could be added: "the creditor of PN shall not seize PN₂" (attested).

### `codex.interest` — Interest

**attested** — R1738, R1740

At Ur interest loans were in silver, at 20% — one fifth. The late penalty on barley
was a third. A merchant writing a loan says it "shall bear the interest of Šamaš"
(composed formula; invented). A 20% "hire" on silver brought in for another man
appears in the Laws of Ešnunna (law only), though for which profession is "quite
uncertain".

### `codex.year8_edict` — The king's decree of year 8

**attested** — R1740 (Charpin 2018–19 pp. 369–370)

In month III of his year 8 (1742), Samsu-iluna issued a debt-release edict while Ur
was still his. Its exact clauses are not known, but "that this edict was applied is
proved by the traces it left in the archives of many creditors". No document from Ur
shows it applied there. For anyone holding old tablets in 1740, the date on a loan —
before or after that month — may decide whether it is silver or clay.

### `codex.which_debts_survive` — Which debts survived

**inferred** — R1740 (Jacquet; Ammi-ṣaduqa via Westbrook)

Reasoning from Ur's loan types and a later edict: interest loans and *qīptum* credits
dated before the year-8 edict are probably void. Plain interest-free loans may still
be payable. Partnership and trading capital survives. Loans dated after the edict, or
by the rebel king, are covered by no known edict. A house, field or prebend sold under
hardship before the edict may be reclaimable "according to the king's decree". Inside
rebel-held Ur the edict's force is arguable either way.

### `codex.misharum` — Equity and justice

**attested** — R1740 (Charpin 2019–20 p. 293; Moore 2020)

Kings proclaimed *mīšarum*, "equity": debts cancelled, people sold for debt freed,
hardship sales reversed. Edicts came roughly every twelve years. Charpin distinguishes
*kittum*, justice as order that "obliges the debtor to repay", from *mīšarum*, "the
justice that rights intolerable situations". In 1740 both pull at every tablet. A creditor wanted *kittum*; a debtor prayed for *mīšarum*. The Babylonian kings reissued Rim-Sin I's own edict provisions for the south, which Moore calls "radical continuity".

### `codex.after_decree` — "After the decree of the king"

**attested** — R1740 (Moore 2020 pp. 188–189)

Contracts written just after an edict sometimes add the words "after the decree of
the king", which protects the sale from being reversed by that edict. A clever buyer
wants them; a cautious seller fears them. Such a clause can be abused: a new tablet of an old sale, written only to add it, or a tablet given a false date, is a forgery. No forgery case from the south in these years survives (silent); the game invents them.

### `codex.rebel_dates` — Tablets dated by the rebel

**attested** (as an open question) — R1740 (ARCHIBAB 4 pp. 79–83, 116–118; Moore 2020 p. 32)

Nobody knows whether a tablet dated by Rim-Sin II was valid after the reconquest. No
text decides it. Business at Ur ran straight through the revolt: men leased houses and
took small loans dated by the rebel, and one man still held such loans years
later. The safe inference is that a rebel date did not by itself void a tablet, though
its contents could be attacked. A seal reading "servant of Rim-Sin" was a personal
mark — and a political badge.

### `codex.lost_tablets` — Lost tablets

**attested** — R1740 (NABU 1991/102; UET 5 586)

Cancelling a debt meant breaking its tablet. If the tablet could not be found, a
declaration said it was void and "to be broken when found": a tablet of 1761 says a
4-mina loan "could not be broken because it was not available, but is destined to be
broken". Ur has a certificate for a lost sealed document of a baker, of about Si 8.
A debtor who got such a certificate left his creditor holding worthless clay.

---

## Law and courts

### `codex.envelopes` — Tablet and envelope

**attested** — R1740 (ARCHIBAB 4 pp. 129–135, 319 n. 33)

A contract was an inner tablet sealed inside a clay envelope, on which the same text
was written and the seals rolled. To read the inner tablet one broke the envelope. The
two often differ: in one loan voided by Hammurabi's edict, the inner tablet reads as a
receipt and the envelope as a loan. A claim was proved by four things: its date, its
witnesses, its seals and its safekeeping in the holder's house.

### `codex.seals` — Cylinder seals

**attested** — R1740 (UE VII pp. 169–171; ARCHIBAB 4 p. 456; Moore 2020 p. 32)

A cylinder seal rolled on clay gave its owner's name, his father, and "servant of" a
god or king. Ur's seals were "extraordinarily monotonous": most show the owner led by
his personal god before Nanna, or Ningal for a woman. A seal was a personal mark; a
Sippar seal reading "servant of Hammurabi" stayed in family use for over 150 years.
In the revolt men recut their seals: one temple receiver sealed for Iluni, then for
Rim-Sin.

### `codex.witnesses` — Witnesses

**attested** — R1740 (ARCHIBAB 4 pp. 129–135; Charpin 2019–20 p. 293)

Every contract listed its witnesses by name and father's name, ending "seal of the
witnesses". Scribes sometimes signed as the last witness. Written and witness proof
were complementary: a tablet without living witnesses was weaker, and witnesses
without a tablet could be asked to swear. Women witnessed too; once a woman headed a
witness list. A careful man wants at least two witnesses who will still be in the city when the debt falls due (invented).

### `codex.oaths` — Oaths

**attested** — R1740 (Wells, Magdalene & Wunsch pp. 15–19); N:moral_world

When tablets and witnesses ran out, the court ordered an oath, usually by the
defendant. The oath was "always dispositive": it ended the matter. Verdicts were
often made conditional on an oath, and parties frequently settled "at the gate of
the oath" rather than swear. Refusing a summoned oath was, in effect, admitting one
would be lying. Oaths were sworn by the gods and by the king.

### `codex.courts` — Who judged

**attested** — R1740 (ARCHIBAB 5 p. 61; Moore 2020; Charpin 2019–20)

Justice was done by overlapping bodies: judges, including "judges of Larsa and Ur";
the governor; the mayor (*rabiānum*) with "the city" and the elders; "servants of the
king"; and the king himself. Higher judges could order a town's mayor and elders to
hold a trial and send up hard cases. Judges came from leading families, without
training, served about fifteen years and sealed as "servant of the king". Their pay,
court costs and gifts to judges are unknown.

### `codex.no_named_judge` — Who held office in 1740

**attested** (silence) — R1740, R1738

No judge of Ur after 1763 is known by name. The mayors, governor and temple
head of the 1750s are known — Sîn-šeme and Ipquša as mayors, Dudu as governor,
Beli-iddinam as temple head — but who held those offices in 1740 is not. The game's
officials in those posts are invented or left unnamed. The judges you meet are therefore nameless men of leading families.

### `codex.claim_against_house` — A claim against the house

**attested** — R1740 (ARCHIBAB 4 pp. 97–99)

A claim was "called against the house" of the defendant. A letter found at Ur rebukes
the chief mason Ibbi-Ilabrat: "after tearing off their garments, you made them pay
silver and you brought suits against the masons ... Do not again bring suits against
the houses of the masons." The same old man appears in the game, still running the
masons.

### `codex.tablet_of_no_claim` — The tablet of no claim

**attested** — R1740 (ARCHIBAB 4 pp. 133–135)

The loser of a case sealed a "tablet of no claim", sworn by the god and the king,
promising not to sue again; the winner kept it. Ur's longest trial record, of about
1880, shows two sisters suing over a house they had sold four years earlier; they
settled for another house and 3 shekels, and their sealed renunciation was kept by
the buyer.

### `codex.sealed_verdicts` — Old verdicts stand

**attested** — R1740 (Moore 2020 pp. 173, 189–190)

Verdicts given under a defeated king were upheld if they had been sealed. Near Larsa in
1752 a man who had won an orchard under Rim-Sin I kept it under Hammurabi when the
old witnesses confirmed his oath. A royal letter says: if the matter was decided by a
sealed tablet, return the field to the man who won; if not, "let the weapon of the god
come down to the field".

### `codex.distraint` — Distraint

**attested** — R1740 (Moore 2020 pp. 268–269)

A creditor could seize a debtor's dependants or goods to force payment. "Distraint was a
right that relied upon the existence of an outstanding obligation ... the pledge could
be documented in a written agreement. This never happened for distraint ... It was
about squeezing a debtor to pay." Without a debt behind it, seizing was a crime. A
wrongly seized person's patron petitioned upward: "release (the distrainee)!" No
bailiff and no debt prison are attested in the south in these years.

### `codex.pledges` — Pledges

**attested** (practice) and law only — R1740, RFix, RFug

A debtor could hand over a son, daughter, wife or slave to serve the creditor until the
debt was paid. The pledged person was not a slave. The laws (law only) say family
members serve three years and go free in the fourth; that a creditor whose pledge dies
of beating loses his own son, or pays "20 shekels of silver" for a slave; and that a
natural death gives "no basis for a claim".

### `codex.house_search` — Searching a house

**inferred** — R1740; attested case elsewhere — RFix (Seri, OIS 7)

To enter another man's house, hold a free person or take land, a private man needed an
order from judges, the mayor or the governor, and witnesses (inferred). Near Larsa in
about 1752 a father "kept looking for his daughter and he finally found her in the
house of Dādâ"; he swore to her identity before an official, and the other household
swore not to claim her.

### `codex.gipar_stela` — Hammurabi's stela at Ur

**attested** — R1740 (UE VII pp. 54–55; UET 1 146; ARCHIBAB 4 pp. 207, 445)

In court C7 of the Gipar stood a diorite stela of Hammurabi on a brick platform 2.20
metres square. Its text is "very incompletely preserved", and it is **not known to be
his laws**: it may be a building or victory inscription. A separate tablet fragment of
a copy of the Laws of Hammurabi was found at Ur. One Ur contract of 1745 sets a penalty
"according to the content of the stela" — which stela, and what penalty, nobody knows.

### `codex.kings_decree` — "According to the decree of the king"

**attested** — R1740 (Moore 2020 pp. 178, 188–190; Charpin 2018–19 p. 378)

Documents of the time cite the king's decree, not a law code: "according to the
decree of the king", "after the word of the king". Royal letters circulated as case
law and were copied unchanged for a century. Courts decided cases by tablets,
witnesses and oaths. The laws of Hammurabi tell what the king said justice was; the
tablets tell what people did.

### `codex.stolen_goods` — Finding stolen goods

**attested** — RFix (Westbrook 2005; Reid thesis)

The laws (law only) set a procedure in which someone always lost: the owner produced
"witnesses who know my missing property", the holder produced his seller. A buyer who
could not produce a seller "is a thief; he shall be killed"; an owner without witnesses
"has made a false accusation, he shall be killed". In a real case at Nippur in 2046 BCE,
a merchant who bought three stolen sheep was "declared to be the thief" and fined 7
shekels.

### `codex.river_ordeal` — The river ordeal

**attested** (law only) — R1740

The laws of Hammurabi send certain accusations to the river: the god of the river
decides. It appears in the laws (§§2, 132) but in no practice text from Ur or Larsa.
At Ur, disputes ended with oaths at the Dublamah and in temple courts. The game never sends anyone to the river; people only threaten it. In the game, a frightened man may threaten to take a dispute to the river; elders answer that this city settles things by oath.

### `codex.uet5_9` — The letter about the wife and daughter

**attested** — R1740 (Moore 2020 pp. 264–268)

A famous letter found at Ur tells a man that a creditor has seized his wife and
daughter, and that they may die "from the work of constantly grinding barley while in
detention". It is a **school exercise**, not a real case. It belongs to a set of model
letters on the same plot — a debtor goes on a journey, "the distrainers come and take
his wife and daughter" — copied at Kiš, probably Larsa, and Sippar. It shows what
people feared, not what happened at Ur.

### `codex.no_debt_prison` — No debt prisons

**attested** (silence) — R1740 (Moore 2020; ARCHIBAB 5)

Words for a place of confinement and pleas to the king appear together "only in the
scholastic texts". Prison overseers are attested only at Sippar, a century later. No
bailiff, court officer or debt prison is attested in the south in these years.
Creditors seized people and made them work in their own houses. The famous Ur letter about women grinding barley in detention is a school exercise (see *The letter about the wife and daughter*).

### `codex.bribery` — Bribery

**attested** (as patronage) — RFix (Oppenheim; LH §5)

No Old Babylonian letter found by the research names a bribe. Corruption appears as
patronage and cover-up: "A man has been elevated who knows me; he will do for me what
I want"; "the orchardists keep breaking into the date storehouse ... and you yourselves
cover it up time and again". The laws fine a judge who alters his sealed verdict
twelvefold (law only). The game's bribes are invented on this pattern.

---

## People and society

### `codex.classes` — Three kinds of people

**inferred** — R1740 (from the law collections, King and Roth)

The laws sort people into three kinds. The *awīlum* is a free person of full standing.
The *muškēnum* is free but dependent on palace or temple, and of lower legal worth:
injuring one costs silver, not an eye. The *wardum* (man) or *amtum* (woman) is
enslaved, owned, and can be sold, pledged or freed. Ur's own documents do not sort
people this way; the game uses the laws' categories to decide penalties and address.

### `codex.how_people_became_slaves` — How people became slaves

**attested** — RFug, RFix (Culbertson, OIS 7; Reid thesis; Molina 2010)

People became slaves mainly by birth into a household, by debt and by sale by their own
families; war capture and crime mattered less. "Most enslavement-sales involve
children", and parents "most often selected their unmarried, especially female,
children". Mothers, a grandmother and brothers appear as sellers. A woman once sold
herself for 2⅓ shekels. Most slaves in earlier records bore local names. Slaves ground
grain, fetched water, cared for children, carried goods, and some had skilled trades.

### `codex.guarantor_oaths` — The brothers' oath

**attested** — RFix (Reid thesis; Culbertson)

Every sale of a person in hardship bound a second family member. A guarantor, often a
relative, "promised to personally replace the child as a slave" if anyone else claimed
her. In 2026 BCE brothers sold their sister for 5 shekels and swore to become slaves
themselves if she ran away. A woman who runs from such a sale risks her brothers'
freedom with her own.

### `codex.pestle` — Crossing the pestle

**attested** — RFix (Culbertson, OIS 7; BIN 7 41)

In sales of children a girl was made to "cross a wooden pestle", a ritual mark of the
transfer. A later letter (BIN 7 41) shows a merchant demanding "the pestle" for a boy
raised by a household to perform its funerary care — the most painful kind of claim:
the household that raised the child to bury them loses him, and with him their
peace in death.

### `codex.runaways` — Runaways

**attested** — RFug (Reid thesis); law only (LH §16, Roth; LE §§49–52)

Runaways were sought by lists, witnesses and informants, not by brands or wanted
posters. A man who "saw" a runaway and swore to his identity was paid 10 shekels at
Umma. The laws (law only) kill a householder who hides a fugitive slave "at the herald's
public proclamation", and forbid slaves in fetters or a slave-lock to pass the city
gate. Temple asylum for runaways is not attested.

### `codex.ransom` — Ransom

**attested** — R1738, RFix (LH §32, King; Oppenheim)

Merchants ransomed captives, and were repaid by the captive's own house, then the
temple of his city, then the palace (law only). Hammurabi once ordered "ten shekels of
silver" deposited "in the temple of Sin for the merchant dealing with his case". In
1742–1740 Uruk kept a "house of prisoners" for captives from the wars before sending
them on. The game's ransoms follow this order of repayment.

### `codex.women` — Women

**attested** — R1740 (ARCHIBAB 4 pp. 99, 491; ARCHIBAB 4 pp. 450, 453–454)

Women at Ur held property, lent money, witnessed contracts and, once, owned a prebend.
A widow sold a room of her house with her children; a woman headed the witness list.
Wives ran business while husbands were away: a governor's wife wrote to him about
grain shortages and rams bought from Sîn-muštal. NIN.DINGIR priestesses are attested
at Ur, but no community of cloistered *nadītum* women.

### `codex.names` — Names

**attested** — R1740 (ARCHIBAB 4 pp. 244, 352, 458–462)

Names at Ur mixed Akkadian speech ("Sîn has heard"), learned Sumerian names among the
clergy praising their temple (E-igidubi-isilim, "Temple whose sight gives health"), and
Amorite names honouring Amurrum (Ṣilli-Amurrum, Nūr-Amurrum). Officials took Babylonian
loyalty names. A man was known as "son of" his father; women as daughters or wives. A slave's name was often a prayer or a description, and a foundling might be named for where he was found (inferred, general).

### `codex.ward` — The ward

**attested** — R1738 (ARCHIBAB 4)

The city was divided into wards (*bābtum*), each under an overseer (*wakil bābtim*).
In 1741 the ward overseer Erība-Sîn leased flood-land from his neighbour. Wards were
answerable for duties such as corvée; by the laws (law only), a community whose robber
was not caught replaced the victim's loss. Whether a returning man had to re-register
with his ward is not known.

### `codex.corvee` — Corvée

**attested** — R1738 (UET 5 268)

Men owed labour to the state. In month IV of Samsu-iluna 11, the chief mason sued
because nobody was doing the corvée owed by three men at Karra-Utu, and one of them
told another to "hire a labourer among the *rēdûm* soldiers". Demobilised soldiers were
hired for the reconstruction. Whether merchants were exempt from service is not known. The ward overseer kept the lists of who owed what.

### `codex.absent_husbands` — Wives of absent men

**attested** (law only, King) — R1740

The laws say: if a captive's house has food, his wife who goes to another man is
"thrown into the water"; if it has none she is blameless, and if he comes back she
returns to him while children stay with their fathers. A man who "fled" his city loses
his wife for good. No such case from Ur or Larsa survives.

### `codex.soldiers` — Soldiers

**attested** — R1738, R1740 (ARCHIBAB 4 pp. 449–456)

Under Hammurabi, a governor of Ur recruited "90 soldiers of the army stationed in the
environs of Ur". The general Abisum commanded soldiers and fisher-soldiers in the
marshes. *Rēdûm* soldiers witnessed land sales and edict restitutions, and detained
people. What soldiers wore and carried at Ur is not documented; weapons appear only on
clay plaques: clubs, axes, curved swords. Their pay and rations at Ur are not documented.

---

## Temples and gods

### `codex.nanna` — Nanna

**attested** — R1740, R1738

Nanna, called Sîn in Akkadian, the moon god, was lord of Ur. His temple, the
Ekišnugal, owned fields, flood-meadows, orchards, herds (Charpin thinks largely marsh
water buffalo), dairies and a treasury, and lent silver. People swore by Nanna and the
king, weighed by the weight of Nanna's temple, and named their children for him.
Seals show a man led by his personal god before Nanna.

### `codex.ningal` — Ningal

**attested** — R1738, R1740

Ningal, Nanna's consort, had her temple in the Gipar. Earlier Gulf traders paid her a
tithe on their return. Her festival, the *elūnum*, fell in month II. Her prebend-holders
kept their duty rota to the very end: the last dated tablet of Ur, from month VIII of
Samsu-iluna 12, is a rota of porters and sweepers for her temple. Her block in the Gipar had a bed-chamber, a treasury and a kitchen.

### `codex.prebends` — Prebends

**attested** — R1738 (ARCHIBAB 4 pp. 79–83)

Temple offices — sweeper, anointer, gatekeeper, cook, brewer, oven-man — were divided
into days and sold, leased and inherited like fields. Their holders took a share of
the god's bread. Prebends changed hands under the rebel as under Babylon: a senior
official bought an anointer's prebend in 1742; Apil-Ašnan bought a sweeper's under
Rim-Sin II; a prebend-rent account closed year 10. Even "the journey of a divine
symbol" was a revenue right, leased and shared.

### `codex.no_en_priestess` — The empty Gipar

**attested** — R1740 (ARCHIBAB 4; CDLI P448444)

For centuries a king's daughter served as en-priestess of Nanna in the Gipar. The last
known, Enanedu, sister of Warad-Sin, was installed about 1829 and is last attested in
1802. She rebricked the Gipar, walled the burial ground of her predecessors and left a
stone tablet recording it. In 1740 nobody held her office, and her rooms stood empty. Her predecessors' offerings were now made by others, if at all.

### `codex.festivals` — The festival year

**attested** (earlier) — R1738, N:city_and_people (ARCHIBAB 4 p. 265)

Receipts of about 1880 from Ningal's storehouse give Ur's festivals: in month I the
harvest *akītu*, first fruits eaten by Nanna, lamentations "in the high grass", a
procession to Eridu and a great lamentation circling the city; in II the *elūnum* of
Ningal; in IV a great lamentation and "birds eaten by Nanna"; in VI Ninazu's festival
for the dead priestesses; in VII the sowing *akītu* and Nanna's "boat of light"; in IX
ŠU.EŠ.SA; in X the "sublime festival". Whether all were kept in 1740 is unknown.

### `codex.personal_god` — The personal god

**attested** (seals) — R1740; **inferred** (belief) — N:moral_world

Every person had a personal god (*ilum*), shown on seals leading the owner by the hand
before Nanna or Ningal. People believed the personal god interceded for them with the
great gods; a man whose god was angry suffered without knowing why, as an Old
Babylonian lament, "Man and his God", tells. Offerings at corner chapels may have been
made to such gods.

### `codex.kispum` — Offerings to the dead

**inferred** — N:moral_world, N:city_and_people

The dead depended on their descendants for water, bread and offerings. Old Babylonian
copies of a Sumerian poem, some found at Ur, say a man with seven sons "sits on a
throne and listens to judgments", while one with no offerings "eats the scraps and the
crumbs ... tossed out in the street". The en-priestesses received regular funerary
offerings. Household offerings to the dead (*kispum*) at Ur are not documented, but
the dead lay under the main room of every house.

### `codex.purifiers` — The purification priests

**attested** — R1740, R1738 (Charpin 2017–18; ARCHIBAB 4)

Priests called *abriqqum*, *išippum* and *gudapsûm* purified people, places and
offerings with water and incantation; many served Enki of Eridu. The house at No. 7
Quiet Street belonged to a family of them for three generations; its school copied
their hymns. The purifier E-igidubi-isilim was alive in 1739, lending silver and
sealing contracts. Their sons carried learned Sumerian names praising their temple.

### `codex.divination` — Divination

**attested** (one tablet) — R1738; **inferred** (practice)

A divination tablet was found in the purifiers' house at No. 7 Quiet Street. Old
Babylonian diviners read the liver of a sacrificed lamb, oil dropped on water, and
dreams, writing their answers as "If ... then ..." (inferred from the general record;
the reports describe no diviner at Ur). The game's diviner, his fees and his omens are
invented.

### `codex.humbaba_faces` — Demon faces

**attested** — R1740 (UE VII pp. 24, 172, 183–184)

Clay plaques with the coiled face of the demon Humbaba belong to this period and are
found in Old Babylonian houses. People may have set them by doors (inferred). The
painted bull-man at the Hendursag chapel guarded a door. The demon Pazuzu, whose
masks Woolley imagined at Ur's inner doors, belongs to a thousand years later. A broken plaque in a house corner is an ordinary find.

### `codex.ningal_rota` — The last tablet of Ur

**attested** — R1738, R1740 (UET 5 868; Charpin 2017–18 p. 201)

The last dated tablet from Ur, of 3/VIII/Samsu-iluna 12 (about October 1738), is a duty
rota: prebend-holders take turns as porter and sweeper in the temple of Ningal for six
months, overseen by three men. It was once described as "twelve guards" protecting the
temple's treasures; that headline is a slip. It shows temple people still organising
their duties months after the houses of the city had emptied.

### `codex.journey_symbol` — The journey of a divine symbol

**attested** — R1738 (YOS 12 354, 356)

In month XII of Samsu-iluna 11, four men — Ba'amu, Sinni, Sîn-išmeni and Lipit-Eštar —
leased and then divided among themselves "the journey of a divine symbol", with
repayment to the sons of Ṣilli-Adad. A god's touring emblem earned offerings on its
journey, and the right to accompany it was property. These are among the last
ordinary documents of Ur.

---

## Writing and learning

### `codex.numbers` — Numbers

**inferred** (standard Old Babylonian sign values of Assyriology)

Numbers were written with two marks: an upright wedge for one and a corner wedge for
ten, grouped. Sixty was written like one, and so was 3,600: context decided. Fractions
had their own signs: a third, two thirds, five sixths. Merchants needed numbers before
anything else. Measures had signs too: the bán of ten sila, the gur of three hundred. A reader who saw one wedge knew from what followed whether it meant one, sixty or a gur.

### `codex.sign_shapes` — What the signs looked like

**attested** (that scribes' hands differ from the modern sign list of Unicode 16.0)

The game draws cuneiform with a modern font that shows standardised sign shapes, often
based on later or earlier forms. An Old Babylonian scribe at Ur wrote in a cursive hand,
with fewer and more slanted wedges, and many signs on a real tablet of 1740 look quite
different from the font. The readings are the same. Learning to read means learning both.
The signs here are drawn in the standard shapes of a modern font, chosen so they can be read
(invented). A few words on these tablets are drawn as plain wedge groups instead of signs:
their signs have no agreed modern name yet, and none is guessed (invented).

### `codex.literacy` — Who could read

**attested** — R1740 (BMCR 2011.06.55)

Literacy was wider than once thought: a scribe could manage with 82 signs. But
merchant literacy is documented only for Assyrian merchants, not Babylonian ones.
A merchant of Ur may have read numbers and names and paid a scribe for the rest. The traveller on the road to Emar wrote foreign place names oddly, as a southerner would. Most people signed with a seal, and a seal does not need its owner to read.

### `codex.schools` — Schools in houses

**attested** — R1738 (UE VII p. 11; Charpin 2017–18 pp. 199–200)

Teaching went on in houses. Woolley found that of sixty-eight houses dug, two were
schools, and that Ur "was full of schools"; Charpin thinks the "nearly two thousand"
tablets of one were discarded fill, not a library. At No. 7 Quiet Street a priestly
household copied royal inscriptions, Sumerian letters, mathematics and hymns.

### `codex.quiet_street_7` — The purifiers' house

**attested** — R1740, R1738

No. 7 Quiet Street was the house of the Nanna temple's finance chiefs, then of the
purifier Ku-Ningal and his five sons, active into Samsu-iluna's year 6. It held copies
of inscriptions of the kings of Akkad, Ur, Isin and Larsa; a copy of Enheduanna's disc
inscription line for line; hymns for Rim-Sin I's visits ending "O Rim-Sin, my king!";
a letter of Kudur-mabuk; a divination tablet.

### `codex.month_names` — The names of the months

**attested** (in part) — R1740, R1738, N:city_and_people

Babylonia used the Sumerian month names of Nippur, and the year began with the harvest
month near the spring equinox. At Ur, festival receipts name month I BÁR.ZÀ.GAR and
month VII DU₆.KÙ, and a tablet of 1739 is dated in ŠU.NUMUN.A. The other names the game
uses, including APIN.DU₈.A for month VIII, are the standard series and have not been
checked for Ur in 1740 (inferred).

### `codex.year_names` — Year names

**attested** — R1740 (CDLI year names; ARCHIBAB 4 pp. 96–97)

Years were named for what the king did. From month VIII of 1740 every Ur contract was
dated "the year Samsu-iluna smote the troops of Idamaraṣ (or Eshnunna), Emutbal, Uruk
and Isin". The next year was named for destroying "the city walls of Ur and Uruk". Under
the rebel, tablets read "Rim-Sin, king" or named his work in Nanna's temple; one is
dated "Iluni year 1".

---

## Kings and wars

### `codex.larsa_dynasty` — The house of Kudur-mabuk

**attested** — R1740 (ARCHIBAB 4 pp. 189–190; CDLI Warad-Sin year names)

Kudur-mabuk, an Elamite-named chief who called himself "father of the Amorites", took
Larsa in 1835 and set his sons Warad-Sin and then Rim-Sin I on its throne. They treated
Ur as their sacred second city: the Ganunmah, thrones for Nanna, Ningal and Šamaš, the
installation of Enanedu, the great courtyard of Nanna and the city wall are theirs.
Most of what a visitor saw in 1740 was their work.

### `codex.babylonian_rule` — Babylon at Ur

**attested** — R1738 (ARCHIBAB 4 pp. 449–452, 528)

Hammurabi of Babylon conquered Larsa in 1763. The old kingdom became the province of
Yamutbalum, governed from Larsa. Two district governors of Ur are named for his reign.
Babylonian rule was "bureaucratic, not brutal": "most of the time, the same families
continued" in their roles. The chiefs of merchants marketed the crown's grain and
collected its taxes. Grain from the south was shipped north.

### `codex.samsu_iluna` — Samsu-iluna

**attested** — R1740, R1738

Samsu-iluna succeeded Hammurabi in 1749 and at once proclaimed a debt-release edict. In
his year 5 (1745) he came to Ur in person to give Nanna a gold throne. In month III of
his year 8 he issued a second edict. That year the south rose against him. In year 10
he took back Larsa and then Ur, and ordered the walls of Ur and Uruk destroyed.

### `codex.revolt` — The revolt

**attested** — R1738 (Charpin 2018–19; ARCHIBAB 4 pp. 79–81)

The revolt began in year 8 (1742), not year 9. On 28/IX of that year a ghee receipt at
Ur is sealed by a man calling himself "servant of king Iluni" of Eshnunna; a prebend
sale is dated "Iluni year 1"; then Ur recognised the rebel Rim-Sin II. Uruk rose under
Rim-Anum. For one year eighteen Ur tablets used the rebel's dates. No Ur text survives
from 13/XI/Si 8 to 15/VIII/Si 10.

### `codex.rim_sin_ii` — Rim-Sin II

**attested** — R1738, R1740 (CDLI P448502)

Rim-Sin II took the name of the old king of Larsa and led the southern revolt. Ur dated
by him for about a year. His death is told only by Samsu-iluna, who says he killed him
"when the year was not half over", heaped a burial mound over him near Kiš and killed
twenty-six rebel kings. Stories that he "burned in his palace" or "died at Larsa" have
no ancient source.

### `codex.abisum` — Abisum, the general

**attested** — R1738, N:city_and_people

Abisum, "overseer of the Amorites", was a Babylonian general who lived at Ur from
Hammurabi's later years to 1739. His house on the edge of the old quarter held 45
tablets; one may be dated by the rebel, which raises the question of what his household
did in the revolt. His tablets resume in month X of 1740, two months after the
reconquest.

### `codex.reconquest` — The reconquest

**attested** — R1740 (ARCHIBAB 4 p. 79)

Larsa dated by Samsu-iluna again from 20/II/Si 10. Ur followed only in month VIII:
the first Babylonian-dated tablet, a house rental, is of 15/VIII/Si 10. Who held Ur in
months I to VII of 1740, and how it dated its tablets, is not known; it may have stopped
recognising the rebel before it returned to Babylon. Several men at Ur had cut new
seals as "servant of Rim-Sin". No confiscation, amnesty or reward is recorded.

### `codex.uruk` — Uruk

**attested** — R1740, R1738 (Charpin 2018–19)

Uruk, Ur's neighbour upriver, rose under its own rebel king. Samsu-iluna destroyed its
walls with Ur's, and Uruk was not reoccupied in year 11. In 1742–1740 it had held a
"house of prisoners". That Uruk's people fled to Ur is invented in the game. Where its people went is not recorded. Its wall came down by the same order as Ur's.

### `codex.kassites` — The Kassites

**attested** — R1738 (year-9 name; Charpin 2018–19 p. 371)

Samsu-iluna's year-9 name records a defeat of the Kassites, "the first time their name
appears". They probably raided down from the Zagros and went home, letting both kings
claim to have repelled them. Kassite kings ruled Babylon only a century and a half
later; in 1740 they are raiders and a rumour. In the game, a rumour of Kassites on the roads is enough to raise the price of a guard (invented).

### `codex.nippur_panic` — Panic at Nippur

**attested** elsewhere — R1740, RFix (Stone 1987; Moore 2020 pp. 84–86)

At Nippur, from 1740 to 1739, "the poor members sold their land to whomsoever would buy
it and left town". A man called Attâ bought at least five prebends "taking advantage of
the panic selling". In months VIII–IX of 1739 property redemptions cluster there,
though no edict is secure. Charpin disputes how deep Nippur's collapse went. News from Nippur came south by boat.

---

## What nobody knows

### `codex.who_ended_city` — Who ended Ur

**attested** (as unknown) — R1740 (ARCHIBAB 4 pp. 99–100, 116–118; Charpin 2017–18, 2018–19)

The houses of Ur "were abandoned by their inhabitants after the end of year 11 of
Samsu-iluna, without their having time to take much. Looters then circulated, and they
were particularly interested in the contents of the funerary vaults." Charpin first
blamed "looters"; later he wrote of the city "completely pillaged and destroyed,
without the identity of the assailants being known". Candidates: renewed rebels,
Babylonian troops, raiders, or all of these. Nobody knows.

### `codex.river_course` — Where the river ran

**attested** (as disputed) — R1740, R1738

In 1740 the Euphrates ran either against Ur's western wall (Woolley, Van De Mieroop) or
in a meander to the south (Charpin). A broad waterway did surround the wall. Woolley
put two harbours inside the walls and a canal across the city, "not otherwise tested";
one contract mentions a house "on the bank of the canal". The game draws a canal
outside the wall and does not claim to know the river's course.

### `codex.ziggurat_top` — The top of the ziggurat

**attested** (as unknown) — R1740

How high the ziggurat stood in 1740, how its upper stages were finished and what shrine
crowned it are unknown. The heights of 21 to 30 metres often given are guesses, and the
familiar reconstructions draw on a rebuilding of the sixth century BCE. Rim-Sin II's year name of 1741 claims foundation work in the Ekišnugal, so unfinished rebel building there is possible but speculative. The game shows a stack of unused baked bricks on the terrace (invented).

### `codex.population` — How many people lived at Ur

**attested** (as unknown) — R1740

Woolley's figure of 34,000 inhabitants is his own guess, eight people to each house he
imagined. No modern estimate exists. Only about one hectare of the city's housing has
ever been excavated. The walled oval alone was about sixty hectares, densely built, and suburbs ran far beyond it. Estimates for the whole city range from 120 to 500 hectares; Charpin gives the lower town "no less than 440 hectares". The game shows crowds, not a number.

### `codex.sin_mustal_fate` — What happened to Sîn-muštal

**attested** (as unknown) — R1740 (ARCHIBAB 4 p. 456)

After the reconquest Sîn-muštal "disappears from our texts", which "must mean he was
removed from office by the Palace of Babylon". Nothing more is known. In the game,
everyone has a story, and no one knows. His debtors, his tax accounts and his arrears to Babylon were open questions, and every merchant who dealt under his rebel governorship was exposed (inferred). In the game his house is sealed (invented).

### `codex.why_abandoned` — Why Ur was not resettled

**attested** (as debated) — R1740 (Cole & Gasche 1998; Charpin 2018–19 pp. 374–375; Campbell et al. 2017)

Some scholars blame the loss of water in the southern branches of the Euphrates;
others political collapse, a shift in the river and the rise of the Sealand kings.
Charpin notes that one raid "does not explain why these cities were not reoccupied".
The countryside was not empty: nineteen kilometres away, a fortified building of the
later Sealand kings was fed by "the Ur channels of the Euphrates".

---

## Popular errors

### `codex.no_branding` — No branding

**attested** — RFix, RFug (LH §265)

Enslaved people in Babylonia were not branded, tattooed, collared or described on
wanted posters. The only brand in Hammurabi's laws is on livestock. Shaving and a
"slave-mark" are attested in contracts as threats; the slave hair-lock appears in the
laws. Fugitives were identified by lists, witnesses and informants. In the game no one is branded: a runaway is known by name, father and trade.

### `codex.eye_for_an_eye` — "An eye for an eye"

**attested** — N:job_catalogue (Westbrook 2005; Doizé 2024)

Hammurabi's laws do say that a man who puts out the eye of an *awīlum* loses his own —
but only between men of that class. Injuring a commoner costs 60 shekels; injuring a
slave costs half his value. Talion does not appear in laws before the Old Babylonian
period, and courts settled cases with silver and oaths. The laws were probably not cited
in court at all.

### `codex.sacred_prostitution` — "Sacred prostitution"

**attested** (as contested) — RFix (Budin 2008; Assante)

"Sacred prostitution" in Mesopotamian temples is a modern idea, largely rejected:
Budin argues the institution "did not exist", and the word often translated
"prostitute" may mean "independent woman". The cloistered *nadītum* women of Sippar and
Nippur were devotees with property, and none is attested at Ur. Taverns at the port
used as brothels is an uncited modern claim. The game has none.

### `codex.pazuzu` — Pazuzu at Ur

**attested** (as error) — R1740, R1738 (UE VII pp. 24, 172)

Woolley described "Pazuzu masks" over inner doors at Ur. The demon Pazuzu belongs to
the first millennium BCE, a thousand years later. Clay faces of the demon Humbaba
belong to this period. Woolley's house-building "omens" likewise come from a later
omen series, *Šumma ālu*. In the game, doors are guarded by Humbaba faces and painted bull-men, and no omens govern building.

### `codex.house_of_abraham` — The "House of Abraham"

**attested** (as error) — R1738 (UE VII p. 10; ARCHIBAB 4 pp. 524–527)

Woolley's excavations made Ur famous as "Ur of the Chaldees", Abraham's city, and
visitors were shown a "House of Abraham". These are modern constructions. The houses
Woolley dug belong to merchants and priests of about 1820–1740 whose names survive on
their tablets. The popular picture of Ur as a city of great Gulf merchant dynasties does not reach 1740 either: those households leave no traceable heirs after about 1787.

### `codex.camels_coins` — Camels, coins and iron

**attested** (as anachronism) — RFix, RFug, R1740

There were no coins: silver was weighed. There were no camels in use; a camel figurine
"reportedly from a Larsa house" needs dating before anyone believes it. Iron was not a
working metal; tools were copper. The Ishtar Gate and the Hanging Gardens belong to
Babylon a thousand years later. Goods went by boat and donkey; carts kept to the country roads.

### `codex.rim_sin_not_king_of_ur` — Rim-Sin II was not "king of Ur"

**attested** — R1738 (Charpin, OBO 160/4 corrected)

A rebel year name was once read "Rim-Sin, king of Ur". The grammar does not allow it,
and Charpin corrected his own earlier reading: the name records work in Ur's temple,
not a royal title. Rim-Sin II ruled from Larsa. Ur dated by him for about a year, with two formulas: "Rim-Sin, king", and a formula naming his work in the Ekišnugal. His third year name is not attested at Ur.

### `codex.burned_chapel` — Who burned the Hendursag chapel

**attested** (as error) — R1740 (UE VII p. 31; Charpin)

Woolley wrote that the Hendursag chapel "was destroyed and burnt by the Babylonian
troops". Charpin assigns the fires of Ur's houses and chapels to the flight and looting
of year 12, not to the reconquest. Likewise the "sack of Ur in year 15" in popular
summaries is too late; the city was abandoned in year 12. The game follows Charpin.

---

## About this game

### `codex.map_composite` — The map is a composite

**invented** (by design), on **attested** plans — R1738, R1740

Only about one hectare of Ur's houses has ever been dug. The game's districts are
composites: the old quarter follows the street pattern of Woolley's AH site, the
priests' quarter his EM site, the fields the new southern excavations, the precinct
his plans of the Gipar and the terrace. Woolley's plans merge two centuries of building.
Everything else — the quay, the street names, the placement of temples known only from
texts — is invented.

### `codex.evidence_marks` — Marks of evidence

**invented** (the game's convention)

Everything the game shows about the past carries a mark. **Attested**: the record shows
it, at Ur or in the Old Babylonian period generally, and the source is named.
**Inferred**: scholars reason it from evidence elsewhere or at another date. **Invented**:
made for the game to fill a gap — often boldly, with scandal and gossip, because people
had them even when the tablets do not.

### `codex.standing` — Standing

**invented** (game system), on **attested** institutions — RFix, R1738

Protection in Ur came from belonging — to a household, a patron, the merchants'
assembly — more than from arms. The merchants' sanction was shame: "you will also cease
to be one of us". The game tracks your standing with four groups: the ward,
the merchants, the temple and the garrison. They want different things. Each is gained and lost by what you do in front of them.

### `codex.rumours` — Rumours

**invented** (game system)

People in the game repeat what they hear. Some rumours are true, some false, some
unknowable even now. The game shows them as speech and never says which is which.
The codex records what the record says; what people say is yours to weigh. A
rumour heard in three places is still a rumour. Rumours travel by quay, tavern and well, and change on the way.

### `codex.calendar_simplified` — How the game keeps the calendar

**invented** (the game's simplifications), on **attested** practice — R1740, R1738

The game plays four days in each month and writes them on tablets as days 1, 8, 15
and 22. It has no intercalary month, although Babylonian scribes added one when the
year drifted from the seasons. It dates Samsu-iluna's year-8 edict to the first day
of month III, though the record gives only the month. It runs about twenty months,
from month VIII of year 10, and the year names it shows are those used at Ur. Real
contracts were dated to any day of a thirty-day month.

### `codex.coda` — What the record says

**attested** — R1738, R1740 (ARCHIBAB 4 pp. 99–100, 116–118; Charpin 2017–18 p. 201, 2018–19 p. 373; Stone et al. 2021)

After the end of year 11 of Samsu-iluna the houses of Ur were abandoned by their
people, "without their having time to take much". Looters followed and went straight
for the family vaults; the general Abisum's vault was robbed "immediately after the
house was abandoned", and his reed doors were found ajar under dust. No. 7 Quiet
Street burned suddenly in year 12. Schools stopped. The last dated tablet, of
3/VIII/Samsu-iluna 12, is a rota of Ningal's temple. Who emptied the city, and why
no one came back, is not known.
