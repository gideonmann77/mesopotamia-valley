# Events and rumours

Small things that happen, and things people say. Every event is described
neutrally and comes with at least one **pious** and one **practical** reading, which
characters voice (the pious reading by a priest, a diviner, an old woman; the
practical by a merchant, a soldier, a mason). The client shows the event and the
readings as speech; it never says which reading is right.

In every game these events happen at their base rates. If a domain of the heavens
is real, the engine may shift the odds of its fortune rows (engine §14.2); the text
never changes. The **Domain** column below records what people take each event to
be a sign of (belief, `heavens.md`); the engine form of each event is given in
Machine data. All events and rumours are **invented**
unless the evidence column says otherwise.

## Conventions

- **When**: months (and conditions) in which the event can happen.
- **Where**: a place id, a district, or "anywhere".
- **Effect**: a suggested consequence for the engine, in plain words.
- **Domain**: the belief people read into it (`heavens.md`), or "—". It is not an engine setting.

## Events

| Id | When | Where | What happens | Pious reading | Practical reading | Effect | Domain | Evidence |
|---|---|---|---|---|---|---|---|---|
| `event.roof_leak` | Rainy months (IX–XII), if the roof was not re-matted | the player's house | Water comes through the roof and soaks what is stored below | The guardian of the house has turned his face away | Nobody laid fresh matting on that roof before the rains | One stored good spoils; repair costs mats and a day | house | roofs of poles, matting, reeds and mud — R1740 |
| `event.dyke_breach` | Months I–II (high river) | `district.fields` | A dyke has broken in the night; water stands over a field of barley | The river has judged someone | Nobody cleared the canal when the work was called | Field crops lost; corvée called | river | dyke breaches reported under Hammurabi — R1738 |
| `event.goods_stolen` | Any | the player's storage | Silver is missing from your purse, and you cannot say when it went | The thief swore by a god, and the god will find him | A purse on a string is an open purse | Goods lost; the ward may owe compensation if the thief is not found (`law.lh_23_24`) | justice | — |
| `event.child_fever` | Months IV–VI | old quarter | Their child is down with a fever | A demon has touched the house; it needs a purifier | It is the water in the hot months | A neighbour asks for help or a loan for a purifier | purification | infant mortality "terribly high" — R1740 |
| `event.scale_off` | Any | any market | At a booth two men quarrel: the trader's scale will not balance against the buyer's stones | Šamaš hates a false weight | One of them has light stones, or both scales are a little out; no scale is perfectly true | A price dispute; Ilī-tūram's secret may surface | justice | 5% tolerance — R1740 |
| `event.donkey_lame` | Any | anywhere with a donkey | Your donkey has gone lame and will not put weight on its foot | Bad luck follows a man who forgets his god | The load was too heavy for it | A day lost; hire another | personal_god | — |
| `event.boat_aground` | Months VIII–X (low river) | `place.boat_landing` | A cargo boat has run aground on a bar below the landing, and the crew are in the water to their waists, heaving | The river is angry | The river is low, and that boatman is new | Goods delayed; cheap porterage work | river | — |
| `event.sandstorm` | Months III–VI | anywhere | A sandstorm blows in from the desert; the booths put up their shutters | The gods are angry with the city | It is the summer wind; it will pass by evening | Markets shut for the watch | — | winds and sandstorms — R1740 (UE VII p. 16) |
| `event.cold_wind` | Months X–XII | anywhere | A cold north wind cuts through every shawl in the street | — | Wear your cloak, or you will be ill by tomorrow | Health suffers without a shawl | — | "piercingly cold in winter" — R1740 |
| `event.mud_lanes` | After rain | old quarter, priests' quarter | The lanes have turned to mud, and refuse washes up against the thresholds | — | That is why we raise our thresholds | Movement slowed | — | attested — R1740 (UE VII pp. 16–17) |
| `event.oven_fire` | Any | a house | A spark from the oven catches the roof matting; neighbours beat out the fire, but the damage is done | The god of the house was neglected | The reeds were dry as tinder | Damage; neighbours help or blame | house | beehive ovens — R1740 |
| `event.snake` | Months III–VII | a house | A snake rises among the jars in the storeroom; you fall back hard against the wall | It is a sign from the snake of Ninšubur's chapel | The rats brought it in | Fear; a storeroom avoided | house | snake-decorated box at the Ninšubur chapel — R1738 |
| `event.found_ring` | Any | a street | You find a small silver ring in the mud of the lane | Your god is generous to you | Someone lost it, and someone will come asking | 1 shekel's worth; an owner may appear | personal_god | — |
| `event.bad_beer` | Any | `place.tavern_reed_boat`, `place.cook_shop` | You fall sick after a bowl of beer | Something unclean was in that house | The beer was old | A day of sickness | purification | — |
| `event.fish_glut` | Months IX–XII | `place.fish_landing` | The fishermen have had a great catch; fish is cheap at the landing today | Nanna's marshes are generous | The winter run has come | Fish price ×0.5 for the day | — | — |
| `event.date_glut` | Months VI–VII | `place.temple_date_grove` | Dates are falling in the grove faster than they can be gathered, and they are cheap today | The god's grove is blessed | Too few hands since the revolt | Date price ×0.5; harvest work | — | — |
| `event.sheep_dies` | Any | `place.sheepfold` or player's sheep | A sheep of theirs has died in the fold | — | Bad fodder, or the sheep sickness | The hide must be kept as proof of death if the sheep was entrusted | — | hides as proof of death — R1738 |
| `event.tavern_brawl` | Evenings | `place.tavern_reed_boat` | In the tavern, soldiers and porters come to blows over a jar of beer | — | Soldiers drink when they are not paid | Risk of a wound; garrison standing at stake | — | — |
| `event.requisition` | Any | anywhere | Soldiers lead off a man's donkey and two sacks of barley, "for the king" | The king's gods favour his soldiers | The garrison is not paid, so it helps itself | Goods lost unless the player objects to Abisum with witnesses | — | soldiers enforced for the state — R1740 |
| `event.herald` | Any | a square | A herald cries a runaway slave girl through the lanes, and the penalty for anyone who hides her | — | Someone's slave has run | Ahassunu or another runaway sought (`law.lh_16`) | — | herald's proclamation — R1740 (LH §16, Roth); "house of heralds" — R1740 |
| `event.funeral` | Any | old quarter | They are mourning; the body goes down into the vault under the floor | The dead are honoured; their offerings will be kept | A death in the house; now, who inherits? | A family needs silver for the funeral beer | family_dead | vaults under houses — R1740 |
| `event.wedding` | Months VII–II | any house district | A marriage feast in the lane: the bride's gifts go past in baskets | The gods bless a full house | Two families joined; a debt settled by a marriage, I would guess | Food and beer demand rise for the day | — | marriage contracts at Ur — R1740 |
| `event.birth` | Any | any house district | A child is born in the ward, and neighbours carry bread and oil to the house | The god of the house has given a child | Another mouth to feed, and another heir | Neighbours give gifts | personal_god | — |
| `event.infant_death` | Any | any house district | They have buried an infant under the floor, in two bowls | A demon took the child | The hot season and bad water | Mourning in the ward | family_dead | infant bowl-burials — R1740 |
| `event.eclipse` | Rare; at most once a game | everywhere | In the night the moon darkens, and wailing rises from the roofs | Nanna is in danger; something will befall the city | It passes; the moon does this | The diviner is busy for days; prices jumpy | moon_signs | invented |
| `event.birds_ziggurat` | Any | `district.precinct` | A great flock of birds wheels about the ziggurat | A sign for the city, good or bad | Birds come with the season | Talk | moon_signs | — |
| `event.dream` | Nights | the player's bed | You dream | A dream is a message | That comes of eating rich food late | A dream to consult about | dreams | — |
| `event.seal_lost` | Any | anywhere | A man searches the lane on his knees: his cylinder seal has slipped its cord | Ill luck: a man's seal is his name | Whoever finds it can seal tablets in his name | A new seal must be cut; old one may turn up on a tablet | personal_god | seals as personal identifiers — R1740 |
| `event.tablet_cracked` | Rainy months | the player's store | A neighbour shows you a tablet the damp has cracked across the middle and asks if it still holds | The god has broken a bad agreement | Clay keeps badly in a damp room | A tablet becomes hard to read; envelope may still hold | — | — |
| `event.rats_grain` | Any | storage | Rats have been at the stores in your house | — | Jars with no lids, and grain spilt on the floor | Barley lost | — | — |
| `event.wall_collapse` | After heavy rain | any house district | A neighbour's wall has slumped into the lane after the rain; men are digging out the bricks | That house was cursed | Mudbrick on footings too weak for it | Labour needed; a vault exposed | house | mudbrick on baked-brick footings — R1740 |
| `event.vault_dug` | Months XI of Si 11 onward | a shut house | In the night robbers dug open the vault of a shut house | The dead will haunt the robbers | Families hide silver in their vaults, and robbers know it | Fear; the ward sets a watch | family_dead | looters went straight for vaults in 1738 — R1740 |
| `event.beggar` | Any | a street | A beggar asks you for bread, in the name of the god | The blessing of the poor reaches the gods, and so does their curse | Give him a crust, or he will follow you down the lane | Talk | personal_god | — |
| `event.debtor_flees` | Si 11 onward | anywhere | A man who owed them has slipped away north in the night | He will not escape the oath he swore | He went while the roads were open | A debt becomes hard to collect | oath | "the poor members sold their land ... and left town" (Nippur) — RFix |
| `event.price_spike` | Months VI–XII | markets | Barley has gone up at the booths overnight | — | They are holding it back for the winter | Barley ×1.3 for a month | — | seasonal barley prices — R1740 |
| `event.boat_north` | Any | `place.boat_landing` | A boat comes in from upriver with news from Larsa and Babylon, and northern goods | — | Trade is coming back | A rumour arrives; northern goods for sale | — | — |
| `event.well_low` | Months IV–VI | `place.gate_well`, `place.little_square` | The well is low; the water comes up thick with mud | — | It is summer; carry water from the canal | Water carried from the canal | — | public wells — R1740 |
| `event.toothache` | Any | the player | A tooth aches until your jaw swells and you feel ill | A demon has got into the mouth; you need a purifier | A bad tooth; have it seen to | Health; a healer or purifier | purification | — |
| `event.lost_child` | Any | old quarter | A child is missing; neighbours call its name through the lanes | — | Children wander; it will be found by evening | Found by evening, or not | — | — |
| `event.adultery_accusation` | Any | `place.gate_of_nanna` | At the Gate of Nanna a man shouts that his neighbour's wife has lain with another man | The gods will show what is true | He cannot prove it, and the law says a man who cannot is flogged and half his head shaved | A trial or a retraction | oath | LH §127 — RFix |
| `event.royal_letter` | Rare | `place.merchants_assembly` | In the assembly a letter of the king is read aloud, and the merchants fall silent | The king's word is the will of the gods | Babylon wants silver or barley again | New demand; standing shifts | — | royal letters as case law — R1740 |

40 events.


## Machine data

Rendered into `events.json` (engine §3.12). Each event above has one engine form:

| Engine form | Events |
|---|---|
| fortune row F1 (fever or flux) | `event.bad_beer`, `event.toothache` |
| F2 (purse lost or cut) | `event.goods_stolen`, `event.purse_cut` (new, below) |
| F3 (windfall) | `event.found_ring`, `event.early_payment` (new) |
| F4 (house mishap) | `event.rats_grain`, `event.oven_fire` |
| F5 (disturbed night) | `event.night_noises` (new), `event.dog_howls` (new) |
| F6 (accident) | `event.snake`, `event.slip_in_mud` (new) |
| F7 (donkey lame) | `event.donkey_lame`, `event.donkey_colic` (new) |
| F8 (stored tablet missing) | `event.tablet_missing` (new), `event.basket_spilled` (new) |
| F9 (robbers) | `event.robbers_road` (new), `event.robbers_grove` (new) |
| N1 (an NPC's misfortune) | `event.child_fever`, `event.sheep_dies`, `event.funeral`, `event.infant_death`, `event.debtor_flees` |
| `dream_good`, `dream_bad` | the dream texts in `heavens.md` |
| system (`roof_leak`) | `event.roof_leak` |
| system (`dream`) | `event.dream` (the scene; its text is the dream row's) |
| ambient, `effect: price_shock` | `event.fish_glut` (`good.dried_fish`, 500, 1 day), `event.date_glut` (`good.dates`, 500, 1 day), `event.price_spike` (`good.barley`, 1300, 4 days) |
| ambient, `effect: close_places:{market}` | `event.sandstorm` |
| ambient, `effect: none` | every other event above |

Ambient months are the When column (Any = all months; "Si 11 onward" and "from
month XI of Si 11" are read as the months of those years); Where is the Where
column. Conditions that are not months ("if the roof was not re-matted", "after
rain", "evenings") are honoured by the system row (`event.roof_leak`) or ignored
for ambient rows (colour only).

**New fortune texts** (invented, so that every row has at least two):

| Id | Row | Text | Pious reading | Practical reading |
|---|---|---|---|---|
| `event.purse_cut` | F2 | In the press at the booths someone has cut the thong of your purse. | A man who forgets his god is easy to rob. | Keep the purse inside the shawl in a crowd. |
| `event.early_payment` | F3 | A man you hardly know pays back a small debt of your father's, early. | Your father's god still walks with the house. | He wants credit from you next. |
| `event.night_noises` | F5 | Something scrapes under the floor of the main room all night. | The dead are thirsty. | Rats in the vault. |
| `event.dog_howls` | F5 | A dog howls at your door until dawn. | The dog sees what we do not. | The neighbour's bitch is in heat. |
| `event.slip_in_mud` | F6 | You slip on the wet bricks of a court and bruise your hip. | Hendursag did not see your offering. | Nobody sweeps that court. |
| `event.donkey_colic` | F7 | The donkey will not eat and lies down groaning. | Bad luck follows a careless master. | Wet fodder. |
| `event.tablet_missing` | F8 | A tablet you stored is not where you left it. | The dead of the house do not like their tablets moved. | Someone has been in your store. |
| `event.basket_spilled` | F8 | The basket of tablets has fallen; one is nowhere to be found. | A sign: look to your old debts. | The shelf was rotten. |
| `event.robbers_road` | F9 | Two men step out from the palms with clubs. | — | — |
| `event.robbers_grove` | F9 | In the grove a man demands your bundle and your silver. | — | — |

**Scheduled price shocks** (kind `scheduled`, effect `price_shock`; these carry the
year-specific price rules of `goods.md`):

| Id | Date | Effect | Text |
|---|---|---|---|
| `event.bricks_cheap` | 1/IX/Si 10 | `good.baked_brick` 600 for 16 days | "Brick from the wall is everywhere; the masons can hardly give it away." |
| `event.bricks_dear` | 1/VI/Si 11 | `good.baked_brick` 1200 to the end | "Everyone is building again; baked brick is dear." |
| `event.tin_dear` | 1/I/Si 12 | `good.tin` 1500 to the end | "They say the roads north are closing. Tin has doubled at the quay." |

## Rumours

Rumours arrive by speech (in taverns, at wells, at the quay). Each has a neutral
text, what a pious person and a practical person make of it, and what the record
says. Some rumours are true, some false, some unknowable; the client never shows the
evidence column.

| Id | From month | What people say | Pious reading | Practical reading | Status in the record |
|---|---|---|---|---|---|
| `rumour.sin_mustal_chains` | VIII/Si 10 | "Sîn-muštal was taken to Babylon in chains." | Nanna has punished the oath-breaker | Then his debts belong to the palace now | unknown — his fate is silent (R1740) |
| `rumour.sin_mustal_eshnunna` | XI/Si 10 | "Sîn-muštal is in Eshnunna with gold." | — | Then he will never pay what he owes | unknown |
| `rumour.wall_order` | VIII/Si 10 | "The king has ordered the walls pulled down, but not the houses." | The god's city is humbled | Now no one can defend us, or no one needs to | attested (year-11 name; "did not touch the dwellings") |
| `rumour.edict_coming` | VIII/Si 10 | "A new king's decree will break all debts." | The king does justice | Borrow now, and you will never have to pay | no post-revolt edict recorded (silent — R1740) |
| `rumour.rebel_list` | VIII/Si 10 | "The general has a list of everyone who sealed for Rim-Sin." | — | Then get yourself a new seal | invented in the game (Šumi-kum); recutting seals attested |
| `rumour.uruk_empty` | IX/Si 10 | "Uruk is empty. Its wall is down and nobody lives there." | Uruk's gods have left it | Then Uruk's trade will come here | attested (not reoccupied in year 11 — R1740) |
| `rumour.gate_doors` | IX/Si 10 | "The gate's cedar doors were sold, not burned." | — | Then someone is rich | invented (Nergal-ḫāzir's secret) |
| `rumour.brick_robbers` | IX/Si 10 | "Men take the king's bricks by night." | — | That is why bricks are cheap at the Reed Boat | invented |
| `rumour.abisum_list` | X/Si 10 | "Abisum is listing houses whose owners fled." | — | Then buy now, before he does | invented |
| `rumour.houses_confiscated` | X/Si 10 | "Rebels' houses will be given to soldiers." | — | Someone will get a house for a song | silent (no confiscations recorded — R1740) |
| `rumour.nippur_selling` | X/Si 10 | "At Nippur people sell their prebends for anything." | — | Then buy prebends cheap | attested (panic selling at Nippur — R1740) |
| `rumour.arrears_babylon` | XI/Si 10 | "Babylon wants the merchants' old arrears in silver." | — | Then hide your silver | inferred (palace arrears through chiefs of merchants — R1740) |
| `rumour.kassites` | XI/Si 10 | "Kassites came down from the mountains last year." | A people sent to punish us | Then the roads are not safe | attested (year-9 name — R1738) |
| `rumour.prebends_review` | XII/Si 10 | "Prebends bought under the rebel will be taken back." | — | Sell yours now, then | inferred as the likeliest target (R1740) |
| `rumour.wet_nurse_child` | XII/Si 10 | "A priest's daughter is being raised in a merchant's house." | — | There will be a lawsuit over that | invented (`job.daughter_wet_nurse`) |
| `rumour.year_name_walls` | I/Si 11 | "The year is named for destroying our walls." | Nanna is shamed | The king wants us to remember it every time we date a tablet | attested (year-11 name) |
| `rumour.harvest_good` | I/Si 11 | "The harvest is good this year." | The akītu was well kept | Then barley will be cheap | invented |
| `rumour.abisum_recalled` | II/Si 11 | "Abisum is being called back to Babylon." | — | Then who will look after the quay? | invented; his archive ends in month II of Si 11 (attested) |
| `rumour.uruk_squatters` | II/Si 11 | "Uruk people have moved into the shut house." | — | A claim on the house will follow | invented |
| `rumour.corvee_karra_utu` | III/Si 11 | "The chief mason is suing men for the corvée at Karra-Utu." | — | Pay a man to dig in your place, if you have the silver | attested (UET 5 268) |
| `rumour.soldiers_unpaid` | IV/Si 11 | "The soldiers have not been paid since winter." | — | Then they will take what they want | invented |
| `rumour.water_failing` | V/Si 11 | "The river is moving away from the city. The canals will dry." | The god is leaving us | Buy land upriver | inferred (water loss in the southern branches as a cause of abandonment — R1740, Cole & Gasche) |
| `rumour.en_priestess_ghosts` | VI/Si 11 | "There are lights in the priestesses' burial ground." | The dead are restless; there has been no en-priestess to feed them | Thieves with lamps | invented (`report.priestess_ghosts`) |
| `rumour.nippur_redemptions` | VII/Si 11 | "At Nippur, people are buying back what they sold." | — | Then a decree must have come | attested (redemptions cluster VIII–IX/Si 11 at Nippur, no secure edict — R1740) |
| `rumour.families_moving_north` | VIII/Si 11 | "Families are sending tablets and silver north to kin." | — | Then prices will fall | inferred (exiles carried tablets north — R1740) |
| `rumour.vaults_dug` | IX/Si 11 | "People are hiding silver in their vaults." | The dead will keep it safe | Robbers know it too | inferred (looters went for vaults — R1740) |
| `rumour.kisurra` | IX/Si 11 | "There is trouble at Kisurra." | — | Then the roads will close | attested (Kisurra in the year-13/14 names — R1740; dated a little later) |
| `rumour.renewed_revolt` | X/Si 11 | "The south will rise again." | The gods are angry with the king | Leave while you can | attested (year-12: lands "again become hostile"; "a new revolt broke out" — R1740) |
| `rumour.babylon_troops` | X/Si 11 | "The king's army is coming south again." | — | Soldiers take everything | inferred (year-12 name — R1740) |
| `rumour.sell_rooms` | XI/Si 11 | "Two families in the old quarter are selling rooms for barley." | — | Buy a room cheap, then | invented |
| `rumour.sealand` | XI/Si 11 | "There are men in the marshes who answer to no king." | — | Then smuggling pays | inferred (later Sealand control; Tell Khaiber — R1740); unattested for 1738 |
| `rumour.road_north_open` | I/Si 12 | "The road north is still open, for now." | — | Then go now | invented |

32 rumours.

**Rumour machine data** (`rumours.json`, engine §3.13). `from` is the From month,
day 1. `true` (hidden, never sent) is true when the Status column says
**attested**, false when it says false or error, and false for **unknown** (the
engine never reveals it, so the value only fixes how people who "know better" react;
it is never shown or scored). `foreshadow` is true for the rumours from
`rumour.water_failing` onward (V/Si 11 and later) that speak of leaving, hiding,
trouble or a new revolt: `water_failing`, `families_moving_north`, `vaults_dug`,
`kisurra`, `renewed_revolt`, `babylon_troops`, `sell_rooms`, `sealand`,
`road_north_open`. `weight` is 3 for foreshadowing rumours, 2 for rumours about a
person of the game, 1 otherwise. `heard_at` is `tavern`, `well`, `market` and
`landing` for every rumour, and also `temple` for the rumours whose pious reading
names a god. `readings` are the Pious and Practical columns ("—" omits that
reading). `about` is the person or place the rumour names, if it names one in
`people.md` or `places.md`; otherwise null.
