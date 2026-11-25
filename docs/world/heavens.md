# Heavens

The gods, the dead and the powers as the people of Ur speak of them; the rites,
offerings, amulets, divination and dreams the player can use; and the ghosts and
monsters people report.

**Everything here is written from inside the city's belief.** Every character speaks
as if all of it acts. Nothing in this file says, implies or hints whether any of it
works. Whether one domain is real in a given game is decided secretly by the engine
(overview: [The hidden heavens](../README.md#the-hidden-heavens)), and costs and
availability never change with that decision.

## The record is thin here

The reports document temples, festivals, chapels, oaths and the dead under the floor.
They do **not** document healers (*asû*, *āšipu*), diviners' fees, amulet use, dream
practice, household offerings to the dead (*kispum*) at Ur, or demon belief at Ur
(silent — R1740, R1738). One divination tablet was found at No. 7 Quiet Street
(attested — R1738). The netherworld beliefs come from Old Babylonian copies of
Sumerian literature, some found at Ur (attested — N:moral_world, ETCSL 1.8.1.4, UET 6 58).
Material below that rests only on general Old Babylonian knowledge is marked
**inferred (general, not in the reports)**; the rest of the fill is **invented**.

## Domains

The engine's six domains are canonical (operator ruling; engine §14.1, with the full
mapping of every rite, remedy, amulet and power in engine §14.4). The last three rows
are beliefs only: people speak of them, but no game makes them real. For each: what people say, what they do about it, and
what events people read as its signs. The "signs" are ordinary events that happen at
base rates in every game (`events.md`).

| Engine domain | Power | What people say | What they do | What they read as signs |
|---|---|---|---|---|
| `oath_nanna` | Nanna at his gate; the god's weapon | "The moon sees the false oath; the perjurer's house will not stand." | Swear at `place.gate_of_nanna`, `place.dublamah`, before the weapon in `place.ningublaga_temple`; refuse to swear when lying | Illness, loss or a child's death in the house of someone who swore |
| `justice_shamash` | Šamaš, the sun, judge | "Šamaš hates the false weight and the moved boundary." | Pray at dawn; swear by Šamaš; use true weights | A cheat caught; a scale that "will not balance" |
| `dreams_ningal` | Ningal (and dreams sent by gods generally) | "Ningal sends dreams to those who sleep near her." | Sleep near the Ningal temple's outer court after an offering; ask the diviner to read a dream | A dream fulfilled; a dream ignored and regretted |
| `sickness_enki` | Enki/Ea of Eridu, through his purifiers | "Sickness is a stain; Enki's water washes it." | Purification by an Enki priest (`remedy.purification`) | Recovery or worsening after a rite |
| `personal_god` | The personal god (*ilum*) who leads a man before the great gods on his seal | "A man whose god walks with him finds silver in the street." | Offerings at a chapel; keeping the god's image on one's seal | Luck in trade, windfalls, losses |
| `family_dead` | The family dead in the vault under the main room | "The dead with no one to pour water for them eat the crumbs thrown in the street." | Offer water, bread and beer at the vault (`remedy.kispum`); never disturb a vault | Sounds in the house; sickness in a house that neglects its dead; bad luck after a vault is opened |
| none (belief: `moon_signs`) | Nanna-Sîn, the moon | "The moon's face foretells the month." | Watch the new moon; offer on day 1 | Eclipses and haloes (rumours), followed by events |
| none (belief: `house`) | Guardians at doors: the bull-man, the Humbaba face | "A house with no guardian at the door is a house open to demons." | Set a plaque by the door (`remedy.guardian_plaque`) | Thefts, fires, sickness in unguarded houses |
| none (belief: `river`) | The river and the canal (and Enki, lord of sweet water) | "The river decides who is innocent" (the ordeal, which the law collections name but Ur's documents do not use) | Offerings at the sluice before the flood | Breaches, drowning, a good flood |

## Powers

| Id | Power | Who they are to the people of Ur | Where | Evidence |
|---|---|---|---|---|
| `power.nanna` | Nanna / Sîn | The moon god, lord of Ur, owner of its greatest temple, fields, flocks and silver; the god of the oath at his gate | `place.ziggurat_terrace`, `place.nanna_great_court`, `place.gate_of_nanna` | attested — R1740, R1738 |
| `power.ningal` | Ningal | Nanna's consort; her temple stands in the Gipar, and prebend-holders keep its duties by a rota | `place.ningal_temple` | attested — R1740, R1738 |
| `power.shamash` | Šamaš / Utu | The sun, judge of truth; oaths by "Nanna, Šamaš and the king"; letters invoke him with Marduk | everywhere at dawn | attested (oaths, letters) — R1740 |
| `power.enki` | Enki / Ea | Lord of sweet water and wisdom, god of Eridu; his purifiers keep a separate tradition in Ur | `place.enki_temple` | attested — R1740, N:ur_before_the_revolt |
| `power.ningublaga` | Ningublaga | A god whose weapon stands in his court for oaths; some scholars take him for Nin-ezen or Nin-BÀD | `place.ningublaga_temple` | attested — R1740 (UET 5 254; Földi) |
| `power.inanna` | Inanna / Ištar | Goddess before whom witnesses confirm debts | `place.inanna_temple` | attested — R1740 (YOS 12 212) |
| `power.hendursag` | Hendursag | A god of the corner chapel with the red bull-man | `place.hendursag_chapel` | attested — R1740 |
| `power.ninshubur` | Ninšubur | Messenger deity; chapel at the Five Ways | `place.ninshubur_chapel` | attested — R1738 |
| `power.ningishzida` | Ningišzida | God with a temple in the defences | `place.ningishzida_temple` | attested — R1738 |
| `power.ninazu` | Ninazu | Netherworld god honoured at the festival for the dead priestesses | `place.en_cemetery` | attested — R1738 (calendar, earlier) |
| `power.amurrum` | Amurrum | God of the Amorites; "the street of Amurrum"; names like Ṣilli-Amurrum | the street of Amurrum | attested — R1738, R1740 |
| `power.marduk` | Marduk | Babylon's god; soldiers and officials swear by him; his spade was a divine emblem at the gate of Nanna near Larsa | `place.house_of_abisum` | attested (TS 58; letters) — R1740 |
| `power.personal_god` | The personal god | The god on one's seal who leads one before Nanna, or before Ningal for a woman | the seal; the main room | attested (seal designs) — R1740, UE VII pp. 169–171; the belief inferred (general) — N:moral_world |
| `power.family_dead` | The family dead | Bones in the vault, pushed into the corners; the many infants in paired bowls | `place.family_house` and every house | attested (burials) — R1740; beliefs attested in OB copies of Sumerian literature — N:moral_world |

## Remedies, rites, offerings and amulets

Costs are in grains of silver. The cost is the same in every game.

| Id | What it is | Who provides it | Where | Cost | Evidence |
|---|---|---|---|---|---|
| (the oath) | Swearing an oath by Nanna and the king is the `swear` action at an oath venue (`places.md`, `laws.md`), not a remedy | Prebend-holders who run the oath ritual | `place.dublamah`; before the weapon in `place.ningublaga_temple` | 0 | attested — R1740 |
| `remedy.chapel_offering` | Flour and oil left on a corner chapel's altar; water from the stoup | The chapel priest | `place.hendursag_chapel`, `place.ninshubur_chapel` | 2 | attested chapels — R1740; the offering invented |
| `remedy.temple_offering` | A lamb or kid for Nanna or Ningal, given to the temple | Temple priests | `place.nanna_great_court`, `place.ningal_temple` | one sheep or lamb (`goods.md`) | inferred (temple herds supplied sacrificial animals — N:city_and_people) |
| `remedy.ex_voto` | A dedicated object (a bead, a small vessel, a stone) placed in the Ganunmah's store and entered in its inventory under the donor's name | The Ganunmah clerks | `place.ganunmah` | 90 or more | attested (ex-votos inventoried by donor over 150 years) — R1740 |
| `remedy.tithe_ningal` | A tenth of the profit of a journey given to Ningal on return | Ningal temple | `place.ningal_temple` | 180 (fixed; the game does not compute "a tenth of profit") | attested for earlier Gulf traders — R1740 (ARCHIBAB 4 p. 427 n. 17) |
| `remedy.kispum` | Water poured, bread and beer set out for the family dead at the vault, on the new moon | The head of the house | `place.family_house` | 2 | inferred (general, not in the reports); *kispum* at Ur not documented; en-priestesses received regular funerary offerings (attested — N:city_and_people) |
| `remedy.purification` | Washing with water from Enki's temple, an incantation, burning of a figurine | An Enki purifier (`person.eridu_liwwir`, `person.e_igidubi_isilim`) | `place.enki_temple`, the patient's house | 60 | attested priests (*abriqqum*, *išippum*) — R1740; the rite inferred (general) |
| `remedy.extispicy` | Reading the liver of a lamb for a yes or no | The diviner (`person.silli_shamash`) | `place.diviners_house` | 90 plus a lamb | inferred (general); one divination tablet attested at Ur — R1738 |
| `remedy.oil_omen` | Dropping oil on water in a bowl and reading its shapes | The diviner | `place.diviners_house` | 20 plus a sila of oil | inferred (general, not in the reports) |
| `remedy.dream_reading` | Telling a dream to the diviner, who answers from his tablets | The diviner | `place.diviners_house` | 20 | inferred (general) |
| `remedy.temple_sleep` | Sleeping in the outer court of Ningal's temple after an offering, hoping for a dream | Ningal temple doorkeeper | `place.ningal_temple` | an offering (`remedy.temple_offering`) | invented |
| `remedy.guardian_plaque` | A clay plaque of a Humbaba-type demon face or a bull-man set by the house door | Plaque seller | `place.lane_of_booths` | 3 (`item.clay_plaque`) | attested (plaques, demon faces, the painted bull-man) — R1740; the use as protection inferred |
| `remedy.seal_god` | A seal cut with one's personal god leading one before Nanna | Seal-cutter | `place.lane_of_booths` | 360 | attested (seal designs) — R1740 |
| (the lament) | Joining the great lamentation that circles the city is attending the festival `rite.great_lamentation_i` or `rite.great_lamentation_iv` (`calendar.md`), not a remedy | — | all districts | 0 (a day) | attested (calendar, earlier) — R1738 |

**Names and words.** What the player sees: the rite's name in the list of rites, and the
words shown in its scene (what is done and said, in the city's own voice). Invented, in the
manner of Old Babylonian prayers and rites; nothing here says whether a rite works.

| Remedy | Name shown | Words |
|---|---|---|
| `remedy.chapel_offering` | An offering at the chapel | You set a pinch of flour and a few drops of oil on the altar and sprinkle water from the stoup. "My god, go before me, and speak for me to Nanna." |
| `remedy.temple_offering` | A lamb for the god | The priest takes the lamb from you at the gate of the court. "May the god accept it, and remember the name of the man who brought it." |
| `remedy.ex_voto` | A gift for the god's storehouse | The clerk of the Ganunmah weighs your gift, enters it in the god's inventory under your name and sets it on the shelf with the others. |
| `remedy.tithe_ningal` | A tenth for Ningal | You weigh out a tenth of your journey's profit for Ningal, as the merchants of the Gulf once did. "Lady, you kept me on the road; this is yours." |
| `remedy.kispum` | Water and bread for the dead | You pour water at the vault under the main room, and set out bread and a little beer. You speak the names of your dead, one by one. |
| `remedy.purification` | Purification by Enki's water | The purifier washes you with water from Enki's temple, says the incantation over you and burns a little clay figure in the brazier. "Go out, evil; the water of Eridu has touched him." |
| `remedy.extispicy` | Reading a lamb's liver | The diviner kills the lamb, opens it and bends over the liver, reading its marks one by one. "Šamaš, lord of judgment, write the answer in the flesh." |
| `remedy.oil_omen` | Oil on water | The diviner lets drops of oil fall on water in a bowl and watches the shapes they make. "Šamaš, show me." |
| `remedy.dream_reading` | Telling a dream | You tell the diviner your dream. He listens, then turns to his tablets. |
| `remedy.temple_sleep` | Sleeping in Ningal's court | You lie down in the outer court of Ningal's temple after the offering, and wait for the goddess to send a dream. |
| `remedy.guardian_plaque` | A guardian for the door | You set a clay plaque by your door: a face with coiled features, to look out at whatever comes. |
| `remedy.seal_god` | A seal with your god | The seal-cutter shows you the stone: your god takes you by the hand and leads you before Nanna. "Roll it on your tablets, and your god goes with them." |

**Machine data** (`remedies.json`, engine §3.14; the domain column must match engine
§14.4). Moments: 6 = one watch.

| Remedy | `kind` | `deity` | `domain` | `cost` | `moments` |
|---|---|---|---|---|---|
| `remedy.chapel_offering` | `personal_offering` | `power.personal_god` | `personal_god` | grains 2 | 2 |
| `remedy.temple_offering` | `offering` | `power.nanna` (`power.ningal` at her temple) | null | goods `good.lamb` ×1 | 3 |
| `remedy.ex_voto` | `other` | `power.nanna` | null | grains 90 | 3 |
| `remedy.tithe_ningal` | `other` | `power.ningal` | null | grains 180 | 2 |
| `remedy.kispum` | `kispum` | `power.family_dead` | `family_dead` | grains 2 | 2 |
| `remedy.purification` | `purification` | `power.enki` | `sickness_enki` | grains 60 | 6 |
| `remedy.extispicy` | `divination` | `power.shamash` | `dreams_ningal` | grains 90, goods `good.lamb` ×1 | 6 |
| `remedy.oil_omen` | `divination` | `power.shamash` | `dreams_ningal` | grains 20, goods `good.sesame_oil` ×1 sila | 3 |
| `remedy.dream_reading` | `dream_reading` | `power.ningal` | `dreams_ningal` | grains 20 | 3 |
| `remedy.temple_sleep` | `other` | `power.ningal` | null | goods `good.lamb` ×1 (the offering) | the night (it is a `sleep` there) |
| `remedy.guardian_plaque` | `other` | `power.hendursag` | null | grains 3 | 2 |
| `remedy.seal_god` | `other` | `power.personal_god` | null | grains 360 | 12 |

Powers' `kind`: `god` for every power except `power.family_dead` (`dead`) and
`power.personal_god` (`god`). Demons and ghosts appear only in reports (below), not
as powers.

## What people say about the dead

Lines people quote, from Old Babylonian copies of *Gilgamesh, Enkidu and the
Netherworld* (attested — N:moral_world, ETCSL 1.8.1.4; the Ur version UET 6 58):

- Of a man with one son: "He weeps bitterly at the wooden peg which was driven into his wall."
- Of a man with seven sons: "As a companion of the gods, he sits on a throne and listens to judgments."
- Of one who died in battle: "His father and mother are not there to hold his head, and his wife weeps."
- Of one with no funerary offerings: "He eats the scraps and the crumbs ... tossed out in the street."
- Of one cursed by his parents (Ur version): "He is deprived of an heir. His spirit roams about."

The game uses these in speech (Lamassāni, Amat-Ninsun, Eridu-liwwir). They explain
why a childless widow raises a foundling, why a man fears to die abroad, and why a
family's vault matters.

## Ghost and monster reports

People report these. The client shows them as what someone said, never as fact.
Each has a neutral account and at least one pious and one practical reading. Reports
touch no domain's odds (engine §14.4); the text never changes. Engine form
(`rumours.json`, engine §3.13): each report is a rumour with both readings, `true`
absent (no stored truth), `from` VIII/Si 10 (`report.priestess_ghosts` from VI/Si 11),
`about` the place it names, `heard_at` the reporter's usual places, `weight` 1.

| Id | Report | Who reports it | Pious reading | Practical reading | Evidence |
|---|---|---|---|---|---|
| `report.priestess_ghosts` | At night there are lights and singing in the walled burial ground of the en-priestesses, most of all in month VI | The Gipar's watchman | The dead priestesses are restless; no en-priestess has made their offerings for sixty years | Thieves with lamps, testing the wall; and the watchman drinks | attested (cemetery, its wall and watch; no en-priestess since 1802) — R1740; report invented |
| `report.vault_knocking` | Something knocks under the floor of the main room in a house whose family has fled | Neighbours of the shut villa | The dead of that house are hungry; no one pours water for them | Rats, or a squatter, or someone digging for the vault | attested (vaults; looters went straight to vaults in 1738) — R1740; report invented |
| `report.breach_demon` | At dusk a face with coiled features looked out of the breach by the south tower | Brick robbers | A demon came in where the wall was opened | A broken Humbaba plaque on the rubble, seen in bad light | invented (Humbaba-type faces attested — R1740) |
| `report.bull_man_eyes` | The red bull-man at Hendursag's chapel turned his eyes on a man who had sworn falsely | Ummī-ṭābat | The guardian sees perjury | Someone has painted fresh eyes on him, and the man had a guilty conscience | attested statue — R1740; report invented |
| `report.child_stealer` | A demoness is taking infants; the mothers hang charms over the cradles | Mothers in the Uruk huts | A demon takes the infants | So many infants die, and nobody can say why | demon belief inferred (general, not in the reports); infant burials attested |
| `report.marsh_lights` | Lights move in the reeds at night | Ubar-Ninazu | Spirits of the drowned | Smugglers' boats avoiding the toll | invented |
| `report.moon_halo` | There was a ring around the moon on the night it was full | Ṣilli-Šamaš | The moon god warns of a siege | A ring around the moon means rain | invented |
| `report.boat_of_light` | Nanna's boat was seen on the canal with its lamps lit, out of season | Children | The god is leaving the city | They were only moving the boat to dry storage | attested festival — R1738; report invented |
| `report.eridu_voices` | Singing comes from the Enki temple at night, toward ruined Eridu | Soldiers at the tower post | Eridu's god mourns his city | That is only Eridu-liwwir, singing at night | attested (Eridu tradition) — N:ur_before_the_revolt; report invented |
| `report.dead_soldier` | A soldier killed when the king took the city back has been seen walking at the gate | The gatekeeper | The spirit of an unburied man roams | It was a living soldier who looks like him | invented, on the attested belief about the unburied — N:moral_world |

## Divination answers and dream texts

When the player consults, the diviner gives one of these answers, chosen by the
engine. They are equally confident in every game.

| Kind | Answers (the diviner speaks in "If ... then ..." form) |
|---|---|
| Liver | "If the gall bladder is full and the path is clear: your undertaking will prosper." / "If the 'weapon' mark lies on the left: an enemy will rise against your house." / "If the station is absent: the god will not be with you in this." / "If the finger is split: your word will not be heard in the assembly." |
| Oil | "If the oil spreads to the east: you will have profit." / "If the oil divides in two: your partner will betray you." / "If the oil sinks: illness will come to your house." |
| Dreams | "If a man dreams he crosses the river: he will travel." / "If he dreams his teeth fall out: a kinsman will die." / "If he dreams he eats bread with his father: his dead are satisfied." / "If he dreams he is given a seal: he will hold office." |

**Valence** (engine `answers`): Liver — the first answer ("will prosper") is
favourable, the other three unfavourable. Oil — "profit" favourable; "betray" and
"illness" unfavourable. Dreams (as read by the diviner, `remedy.dream_reading`) —
"teeth fall out" unfavourable; the other three favourable. These answers are the
`answers` of `remedy.extispicy`, `remedy.oil_omen` and `remedy.dream_reading`.

**Dreams the player has** (events `dream_good` and `dream_bad`, engine §14.3; the
text is drawn on `dream/<d>/text`):

| Row | Texts |
|---|---|
| `dream_good` | "You dreamed your father poured you beer in the main room, and the jar did not empty." / "You dreamed the moon stood over the quay and a boat came in loaded to the gunwales." |
| `dream_bad` | "You dreamed of the house with its door open and no one inside, and the lamp out." / "You dreamed a man you did not know sealed a tablet with your seal." |

All omen wordings are **invented** in the style of Old Babylonian omen collections
(the reports quote none).
