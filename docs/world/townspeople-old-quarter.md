# Townspeople of the Old Quarter

The people of the crowded lanes south of the precinct: the ward's elders and its
watchman, lenders and the men who owe them, a house of adoption, brothers dividing
their fathers' houses, the craftsmen of the Lane of the Ovens and the Smiths' Alley,
the women who run houses, grind, weave, nurse, deliver and read dreams, a beer-woman
and her regulars, scribes and their pupils, the enslaved and the pledged, the poor,
and the children who see everything. Fifty-five people. The conventions are in
[`townspeople.md`](townspeople.md); the principal people they are tied to are in
[`people.md`](people.md); the map and its coordinates are in
[`districts.md`](districts.md) under `district.old_quarter`.

## How to read this file

- Each person follows the shape of `townspeople.md`. **Hours** give the six watches;
  "home" means the person's Home. Where a day or month changes the hour, it follows
  after a semicolon.
- Homes and working places that are not lettered places are **spots**, written in
  full (`spot.old_quarter.…`) and listed with their tiles in [Spots](#spots). A spot
  at a door (`+`) is the door of an unlettered house; a spot on a lane is the lane in
  front of a house whose door the map does not draw.
- **Storyline** beats are numbered and dated from–until (day/month/year, playable days
  1, 8, 15, 22). Each beat gives the situation, three spoken lines (*greeting / "what
  news?" / "and you?"*), the change if any, and the hook if any.
- **Evidence.** Every person carries one mark at the head of the Evidence line:
  **attested** (named in the Ur tablets of about 1765–1738), **inferred** (a real case
  from another Old Babylonian city given to a person of Ur; the city and text are
  named), or **invented**. The line then says what is added. Sources: `N:attested_people_of_ur`
  and `N:ordinary_lives_and_names` (both in `research_notes/Ur townspeople and
  storylines/`), and the reports by their short forms (`README.md`).
- Name meanings are the conventional etymology of the name type (*conv.*), as the name
  stock gives them; none is claimed from the reports.
- **Cloth colours** are the client palette's: `wool-cream`, `wool-brown`, `reed-dry`,
  `madder`, `ochre`. A person drawn with the slave hair-lock (*abbuttum*) says so under
  Looks.
- Prices spoken in the lines are the values of [`goods.md`](goods.md): a loaf is a
  grain of silver, a bowl of beer five, a bowl of stew four, a day's hire six grains or
  ten sila of barley, a bundle of reed mats fifteen grains (twenty before the rains), a
  tunic two shekels, a new seal two shekels, a short letter six grains, a contract
  eighteen.

## Who is here

| Id | Name | Role | Class | Faction | Evidence |
|---|---|---|---|---|---|
| `person.nabi_shamash` | Nabi-Šamaš | collector of the lanes' barley; elder | awīlum | ward | attested |
| `person.ana_sin_emid` | Ana-Sîn-ēmid | old surveyor of plots (KA.KI); elder | awīlum | ward | attested |
| `person.ili_remanni` | Ilī-rēmanni | the ward's night watchman | muškēnum | ward | attested name (life invented) |
| `person.apil_ilisu_sin_ituram` | Apil-ilišu son of Sîn-itūram | the neighbour every sale calls as witness | awīlum | ward | attested |
| `person.imgur_sin` | Imgur-Sîn son of Sîn-ṭāb | Ili-ippalsam's old uncle | awīlum | ward | attested |
| `person.lustasim_ili` | Luštašim-ilī | witness and surety for hire | awīlum | ward | attested |
| `person.ilsu_ibni` | Ilšu-ibni | lay keeper of the Ninšubur chapel | muškēnum | temple | invented |
| `person.uri_liser` | Uri-lišer | grain lender and employer | awīlum | ward | attested |
| `person.nepeset_sin` | Nēpešet-Sîn | barley lender | awīlum | ward | attested |
| `person.nur_estar` | Nūr-Eštar | debtor of an old interest loan | muškēnum | none | attested |
| `person.handatum` | Handatum | Nūr-Eštar's wife, weaver | muškēnum | ward | attested |
| `person.lummani_ili` | Lummani-ilī | owes a shekel of Sîn's silver | muškēnum | none | attested |
| `person.kuni` | Kunî | householder who did well in the revolt | awīlum | none | attested |
| `person.sin_uselli_gimil_ilim` | Sîn-uṣelli son of Gimil-ilim | seller of the same plot, twice | awīlum | none | attested |
| `person.iddin_sin_annum_pi_ningal` | Iddin-Sîn son of Annum-pî-Ningal | sold land to the šandabakkum in the revolt | awīlum | ward | attested |
| `person.sin_ismeni` | Sîn-išmeni | adopted son; dealer in temple shares | awīlum | temple | attested |
| `person.muhaditum` | Muhaditum | his adoptive mother | awīlum | ward | attested |
| `person.ahum` | Ahum son of Waqar-abušu | his adoptive father, dying | awīlum | ward | attested |
| `person.addu_tayyar` | Addu-tayyār | worker of Ahum's house; status disputed | (disputed) | none | attested |
| `person.sep_sin_balitum` | Šēp-Sîn son of Baliṭum | eldest of three orphaned brothers | awīlum | ward | attested |
| `person.itti_sin_milki` | Itti-Sîn-milki son of Baliṭum | the youngest, who sells out | awīlum | none | attested |
| `person.nur_kabta` | Nūr-Kabta son of Nanna-imah | old brother of a divided house | awīlum | ward | attested |
| `person.inanna_dingirmu` | Inanna-dingirmu son of Nanna-imah | the other old brother | awīlum | ward | attested |
| `person.ahu_waqar` | Ahu-waqar | fuller | muškēnum | ward | attested |
| `person.uselli_ashgab` | Uṣelli | leatherworker | muškēnum | ward | attested |
| `person.elmesum` | Elmešum | barber | awīlum | ward | attested |
| `person.la_pishtum` | La-pištum | the barber's apprentice | muškēnum | none | invented |
| `person.baya` | Bāya | cook for feasts and funerals | muškēnum | ward | attested |
| `person.shamash_ili` | Šamaš-ilī son of Mār-erṣetim | seal-cutter | awīlum | merchants | attested |
| `person.ea_rim_ili` | Ea-rīm-ilī | baker | muškēnum | temple | attested |
| `person.ibni_adad` | Ibni-Adad | jeweller, burgled twice | awīlum | merchants | inferred |
| `person.rim_adad` | Rīm-Adad | the jeweller's journeyman | muškēnum | none | inferred |
| `person.nabi_ea` | Nabi-Ea | carpenter who mourns a missing son | muškēnum | ward | inferred |
| `person.ilum_nasir` | Ilum-nāṣir | potter with nothing to give his daughter | muškēnum | ward | inferred |
| `person.iltani` | Iltani | the potter's daughter | muškēnum | none | invented |
| `person.mannashu` | Mannašu | reed-worker | muškēnum | ward | attested name (life invented) |
| `person.nur_ilabrat` | Nūr-Ilabrat | the coppersmith's son | muškēnum | ward | inferred |
| `person.puzur_ishtar` | Puzur-Ištar | the coppersmith's adopted apprentice | muškēnum | none | inferred |
| `person.immertum` | Immertum | widow who grinds for hire | muškēnum | ward | attested |
| `person.mattatum` | Mattatum | weaver, tenant in your front room | muškēnum | none | inferred |
| `person.naramtani` | Narāmtani | Mattatum's daughter | muškēnum | none | invented |
| `person.ningal_ummi` | Ningal-ummī | midwife, who washes the dead | muškēnum | ward | invented |
| `person.kullupat` | Kullupat | enslaved wet nurse | wardum (f) | none | inferred |
| `person.nisi_inisu` | Nīši-īnīšu | wise woman who reads dreams | muškēnum | none | inferred |
| `person.lamassi` | Lamassī | beer-woman of the Lane of the Ovens | muškēnum | none | inferred |
| `person.ipqatum` | Ipqatum | her foundling boy | muškēnum | none | invented |
| `person.beli_iddinam` | Bēlī-iddinam son of Sîn-ēriš | householder, owner of a slave woman | awīlum | ward | attested |
| `person.ishtar_muballitat` | Ištar-muballiṭat | his slave, saving for her price | wardum (f) | none | attested |
| `person.sin_iribam_scribe` | Sîn-iribam | scribe of the lanes' contracts | awīlum | ward | attested |
| `person.iddin_nanaya` | Iddin-Nanaya son of Ipqu-Ningal | wool dealer who wants a scribe for a son | awīlum | merchants | attested |
| `person.ahatum` | Ahatum | his wife | awīlum | ward | attested |
| `person.sin_ibnisu` | Sîn-ibnišu | their son, a pupil | awīlum | none | attested |
| `person.kubbutija` | Kubbutija | the baker's son, a pupil | muškēnum | none | invented |
| `person.mutum_ilum` | Mutum-ilum | beggar at the chapel steps | muškēnum | none | invented |
| `person.halqilum` | Halqilum son of Šidula | second buyer of a plot sold twice | awīlum | ward | attested |
| `person.imguya` | Imguya | householder who paid the heralds a shekel | awīlum | ward | attested |
| `person.appa` | Appa | grain carrier for the ward | muškēnum | ward | attested |
| `person.muzuse` | Muzuše son of Annum-pî-Ištar | dealer in household slaves | awīlum | ward | attested |

Counts: 58 people. 40 attested at Ur (two of them, Ilī-rēmanni and Mannašu, attested by
name only, with invented lives), 10 built on a real case from another city (inferred),
8 invented. Ša-Nanaya, who lives in the priests' quarter, has a one-line cross-reference
here.

---

## The ward

### `person.nabi_shamash` — Nabi-Šamaš, collector of the lanes' barley

- **Name:** Nabi-Šamaš, "called by Šamaš" (*conv.*). **Sex, age, class:** man, about 55;
  awīlum. **Role:** collects the barley the lanes owe the ward and sits with its elders
  at the Five Ways. **Faction:** ward.
- **Kin and ties:** a sick wife; one unmarried daughter; works under `person.eriba_sin`;
  his helper in the count is `person.iddin_nanaya`; witness at the marriage of
  `person.sha_nanaya`.
- **Home:** `spot.old_quarter.house_of_nabi_shamash`. **Hours:** dawn: home; morning:
  `spot.old_quarter.five_ways_d`; midday: `place.cook_shop`; afternoon:
  `place.lane_of_booths` (days 1, 15) or `spot.old_quarter.five_ways_d`; evening:
  `place.hendursag_chapel`; night: home. On 22/I/Si 11: from dawn to evening at `spot.old_quarter.five_ways_d` (taking the levy).
- **Looks:** lean, grey-bearded, a measuring bowl under one arm and a clay tally on a
  cord; `wool-brown` cloak with an `ochre` fringe; a staff.
- **Voice:** careful, counts aloud, names who paid what. *"A sūtum is a sūtum, whoever's
  hand pours it."*
- **Wants:** the lanes' barley in full on the day, without a quarrel; a son-in-law
  who can keep a tally; to speak for the ward when Erība-Sîn is too old.
- **Knows:** (1) what each house pours: the fuller four sūtu, the barber, the cook and
  the leatherworker a barig each, and who will be short; (2) that from month X the
  ward's corvée list carries your father's house: a man for the wall and the canal, or
  six grains a day for a hired one; (3) which houses stand half empty: Mattû's, shut
  since his wife went back to her father, Baliṭum's middle son sleeping in the date grove.
- **Secret:** **invented** — for twenty years he has kept back one sūtu in every barig
  "for the measuring", and his own jar is fuller than the ward's.
- **Evidence:** **attested** — N:attested_people_of_ur (UET 5 485, CDLI P415360,
  29/I/Si 11; A4 reads 2/I): Nabi-Šamaš received 3 gur 1 barig 1 sūtu of barley from
  twelve men through Appa and Iddin-Nanaya, among them the fuller Ahu-waqar, the
  leatherworker Uṣelli, the barber Elmešum and the cook Bāya; he witnessed Mattû's
  marriage to Ša-Nanaya (UET 5 87). That the barley was a street's levy is the
  researcher's inference (inferred). **Added (invented):** his place among the elders,
  his family, hours and the skimmed sūtu.

**Storyline**

1. **1/VIII/Si 10 – 22/IX/Si 10.** The ward is counting who has come back and who has
   not. *Says:* "Nanna-mansum's son? Your father poured his barley full and never made
   me count twice." / "The wall comes down and the ward must send carriers. Every house
   a man, or six grains a day." / "My knees are bad and my wife is worse. Šamaš keeps
   me upright." *Hook:* register the family house with the ward (`person.eriba_sin`);
   send a man or pay `service.labour_day` for the demolition. *Form:* errand to `person.eriba_sin`; label "Register your house with Erība-Sîn".
2. **1/X/Si 10 – 22/XII/Si 10.** Winter arrears for the canal corvée; a quarrel at the
   fuller's door. *Says:* "Rain in the lane and barley in the jar: a good winter." /
   "Ahu-waqar says his vat drank his barley. Vats do not drink barley." / "My daughter
   is of an age. Who wants a collector's daughter? Everyone owes me." *Hook:* lend
   `person.ahu_waqar` the four sūtu (`good.barley`), or carry the tally to Erība-Sîn.
3. **1/I/Si 11 – 22/II/Si 11.** The levy of the last day of month I: twelve men bring
   their measures to the Five Ways. *Says:* "Bring your measure on the last day of the
   month. Not before; I cannot carry it twice." / "Three gur, a barig and a sūtu from
   twelve houses. Write it, Iddin-Nanaya, before somebody remembers it differently." /
   "Collecting is like fishing: everyone is your enemy until the basket is full."
   *Change:* the levy is taken (22/I). *Hook:* seal the receipt as witness
   (`service.witness`), or hold the measure as an honest hand and see what he keeps.
4. **1/III/Si 11 – 22/IX/Si 11.** Summer. His wife dies in month V; Bāya cooks the
   funeral meal and the lane comes. *Says:* "Sit in the shade, merchant. The sun is
   collecting from all of us." / "My wife has gone to her fate. Bāya cooked; the whole
   lane ate; nobody owed anything that day." / "I count less now. There is nobody at
   home to tell it to." *Change:* his wife dies (15/V/Si 11, `event.funeral`).
5. **1/X/Si 11 – 22/II/Si 12.** Three houses will not pour, saying they will need
   their barley on the road. *Says:* "Even the geese count their eggs twice this
   winter." / "Three houses would not pour. They say they need it for the road. What
   road? The road to Larsa is the same as last year." / "I am staying where my measures
   are." *Hook:* tell him who is selling up (`rumour.families_moving_north`), or say
   nothing.

**At the end:** he stays, buries the ward's tallies and his own full jar in the vault
under his main room, and sits at the Five Ways waiting for someone to collect from.

### `person.ana_sin_emid` — Ana-Sîn-ēmid, the old surveyor

- **Name:** Ana-Sîn-ēmid, "I leaned on Sîn" (*conv.*). **Sex, age, class:** man, about
  70; awīlum. **Role:** KA.KI, the city's measurer of plots, fields and orchards for
  forty years; an elder of the ward. **Faction:** ward.
- **Kin and ties:** sons grown and gone to Kiš; a widowed daughter-in-law keeps his
  house; her son, his grandson, carries the rope; witnessed `person.eriba_sin`'s lease
  of `person.ili_ippalsam`'s flood-land; measured land for `person.apil_ashnan`,
  `person.annum_pi_sin` and half the city; measured `person.ilum_malik`'s orchard;
  called by `person.nur_kabta` and `person.sep_sin_balitum` to measure their houses;
  friend of `person.ishtar_ilum` and `person.ea_sharrum`; colleague of the mayor
  `person.awiliya`.
- **Home:** `spot.old_quarter.surveyors_door`. **Hours:** dawn: home; morning:
  `spot.old_quarter.five_ways` (days 8, 22) or `place.gate_of_nanna` (days 1, 15);
  midday: home; afternoon: `spot.fields.field_path` (measuring in the fields and
  orchards); evening: `place.hendursag_chapel`; night: home.
- **Looks:** small and bent, burnt dark by years in the fields, with a knotted
  measuring rope of palm fibre coiled over his shoulder and pegs in a bag at his belt;
  `wool-cream` robe gone yellow; walks with a reed rod marked in cubits.
- **Voice:** precise, in rods, reeds and cubits; corrects other men's boundaries.
  *"The rope does not lie. Men lie about the rope."*
- **Wants:** his measures honoured by the Babylonians; to see his grandson sworn in as
  measurer; never again to measure a plot for a man who did not own it.
- **Knows:** (1) land is reckoned in sar, iku and bur (100 sar to the iku, 18 iku to the
  bur); bare orchard land is cheap this year and a bur of good field is not: Apil-Ašnan
  paid 9 shekels for 4 iku and more in the rebel's year; (2) the bounds of every plot
  from the street of Amurrum to the orchards of Kummum, and that the šandabakkum's land
  bought in the revolt, 6 shekels by the street of Amurrum, runs half a rod past the old
  line; (3) that Erība-Sîn's lease of Ili-ippalsam's meadow gave the ward overseer
  two-thirds of the crop and the owner one-third, and that the overseer pays the
  palace's rent on it.
- **Secret:** **invented** — (1) for a fee he measured Annum-pî-Sîn's land twice, once as
  it was and once larger, and the larger figure is the one the šandabakkum wants on his
  new tablet; (2) in month X Šumi-kum asks him to list the house plots of men who are
  away; he gives the list, and leaves off his grandson's father-in-law's.
- **Evidence:** **attested** — N:attested_people_of_ur (dossier 38, table 4; A4:63, 114):
  Ana-Sîn-ēmid, KA.KI (cadastre), witnesses in UET 5 95 (Ha 33), Grant Smith College
  274 (Ha 42), YOS 12 42 (Si 1), SVJAD 22 (Si 4) and UET 5 214 (Erība-Sîn's lease,
  20/VIII/RS II a), a span of about 1760–1741. An "Ana-[…]-ēmid" who drew a fish-flour
  ration under Rim-Sin II (UET 5 556) may be another man. **Added (invented):** his age,
  family, hours, the two measurements, the list.

**Storyline**

1. **1/VIII/Si 10 – 22/IX/Si 10.** Everybody wants a boundary checked under the new
   king. *Says:* "Mind the peg; that is a boundary. And you stand where your father's
   door-socket was set: I measured it the year he roofed the court." / "They pull down
   the wall the old king's men set out with my master's rope. Every field round Ur has
   been sold twice in two years, and I measure it both times." / "Old. Every year the
   plots get longer and my legs shorter." *Hook:* have him measure the family house
   (`service.witness`, paid in beer) to show its bounds before anyone disputes them.
   *Form:* hire `service.witness` from him; needs none; label "Have him measure your house's bounds".
2. **1/X/Si 10 – 22/XII/Si 10.** Šumi-kum, the general's scribe, wants a list of the
   plots of absent men. *Says:* "May Nanna keep you. A Babylonian asked me which houses
   have no man in them." / "I asked him what for. He wrote that down too. They say
   rebels' houses will go to soldiers." / "I gave him the list. A list is not a sword."
   *Change:* he gives the list (`rumour.houses_confiscated`). *Hook:* ask whose house he
   left off; tell `person.eriba_sin` or `person.shumi_kum`.
3. **1/I/Si 11 – 22/III/Si 11.** The flood lies in Ilum-mālik's orchard, and Apil-Ašnan
   says the boundary wall stood a rod further in. *Says:* "The orchard's boundary? I
   measured it myself, in Hammurabi's year forty." / "Apil-Ašnan wants it smaller. Ha.
   Numbers do not change for kings." / "My grandson carries the rope; I carry the
   numbers." *Hook:* bring him to the orchard to witness the boundary for
   `person.ilum_malik`.
4. **1/IV/Si 11 – 22/VI/Si 11.** He measures the fallen party wall between Nūr-Kabta and
   Inanna-dingirmu; on 15/VI his grandson is sworn as measurer at the gate of Nanna.
   *Says:* "Two old men and one wall. The wall is the only one that gave way." / "The
   wall stood a hand into Inanna-dingirmu's side. The tablet of year 7 says so. Neither
   of them reads it." / "My grandson measured his first plot today, and was out by only
   a finger." *Change:* the grandson takes the rope (15/VI/Si 11). *Hook:* witness the
   measuring; carry his finding to the elders (`place.gate_of_nanna`).
5. **1/VII/Si 11 – 22/XI/Si 11.** Land claims come to the gate; men are leaving their
   fields. *Says:* "Peace. Nobody measures land they are leaving." / "A man came with a
   tablet that says his field is bigger than it was last year. Fields do not grow; they
   are not barley." / "My sons write from Kiš: come. I write back: the fields are here."
   *Hook:* bring him before the elders to say the true size of Annum-pî-Sîn's land
   (`job.land_rebel_purchase`).
6. **1/XII/Si 11 – 22/II/Si 12.** House prices fall; families sell rooms. *Says:* "Two
   rooms sold this month in Baliṭum's lane, for barley. Barley!" / "A man came from the
   quay to measure a house before buying it. He brought his own rope." / "I have seen
   plots bought cheap before. They always come back to someone."

**At the end:** too old to walk to the boats, he stays with his daughter-in-law, rolls
his rope and his tablet of measures into a jar in the vault, and keeps his seat at the
Five Ways: the last man who knows where the fields end.

### `person.ili_remanni` — Ilī-rēmanni, the ward's night watchman

- **Name:** Ilī-rēmanni, "my god, have mercy on me" (*conv.*). **Sex, age, class:** man,
  about 40; muškēnum. **Role:** walks the lanes at night for the ward, for barley.
  **Faction:** ward.
- **Kin and ties:** wife and two small sons; paid by `person.eriba_sin`; owes
  `person.lamassi` for beer; looks away for the brick carriers (among them
  `person.ummi_tabat`'s nephew); friend of `person.mutum_ilum`.
- **Home:** `spot.old_quarter.house_of_ili_remanni`. **Hours:** dawn: home (asleep);
  morning: home (asleep); midday: home; afternoon: `spot.old_quarter.beer_house_c`;
  evening: `spot.old_quarter.five_ways`; night: walking the lanes, from
  `spot.old_quarter.five_ways_well` to `spot.old_quarter.south_lane`.
- **Looks:** thick-necked, a clay lamp in a pot and a cudgel; `wool-brown` cloak worn
  over the head at night; one eye half shut from an old blow.
- **Voice:** hoarse, slow, tells you the hour by the moon. *"The moon is over the
  ziggurat; honest men are asleep, and so am I, nearly."*
- **Wants:** a roof that does not drip on his sons; his barley paid on time; nobody to
  die in his lanes on his watch.
- **Knows:** (1) who goes out at night and where: the brick carriers to the south
  tower, a woman to the Uruk huts, a man with a spade to his own vault; (2) that the
  lane gates at the booths are shut at evening and he holds the peg; (3) that the
  beer-woman gives credit until harvest, and how much he owes her (ten bowls).
- **Secret:** **invented** — the brick carriers give him a basket of broken brick a week
  to sell, and he lets them pass.
- **Evidence:** **attested** name — N:attested_people_of_ur (UET 5 485, Si 11): Ilī-rēmanni
  paid barley to Nabi-Šamaš with eleven other townsmen. **Added (invented):** his
  office, family, hours and secret. A ward watchman is not attested at Ur (invented).

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** The demolition: bricks move at night. *Says:* "A late
   walker. Show me your face. Ah, a merchant, by the belt." / "Baskets of brick go past my lamp
   every night. I count them; I do not stop them." / "My god has mercy on me: he sends
   me sleep in the morning." *Hook:* report the carriers (`job.brick_robbers`) or pay
   for his silence.
2. **1/XI/Si 10 – 22/III/Si 11.** Winter rain; his roof leaks on his sons; he asks for
   mats. *Says:* "Mud to the ankle in every lane. The dead have drier beds than my
   boys." / "A bundle of mats is twenty grains before the rains, and the rains are
   here." / "The ward pays me in barley I have already eaten." *Hook:* give him a
   bundle of `good.reed_mats`; he will owe you a night's watching. *Form:* give 1 `good.reed_mats`; as gift; favour warning.
3. **1/IV/Si 11 – 22/VIII/Si 11.** Hot nights; the lanes sleep on the roofs and he hears
   everything. *Says:* "The whole quarter sleeps on its roofs. I hear every quarrel and
   every snore." / "On Bēlī-iddinam's roof the slave woman counts something in a cloth
   when they sleep." / "Hot. My lamp is hotter than the night."
4. **1/IX/Si 11 – 22/XII/Si 11.** Men dig in their own vaults by night. *Says:* "Three
   spades last night, all under their own floors." / "Silver goes into the ground
   faster than barley into the jar." / "I am the watchman. I watch." *Hook:* sell him
   the knowledge, or buy his (`rumour.vaults_dug`). *Form:* cite `rumour.vaults_dug`; reward 6 grains.
5. **1/I/Si 12 – 22/II/Si 12.** Strangers ask the way to the south gate at night. *Says:*
   "Two men asked me the way out by night. I showed them the way in." / "The boats
   north are full; Lamassī says so, and Lamassī knows boats." / "Where would I go? The
   ward is my field."

**At the end:** he walks his round on the night the lanes empty, sees the doors left
ajar, and does not know whom to report to; in the morning he leaves with his wife and
sons behind the last cart.

### `person.apil_ilisu_sin_ituram` — Apil-ilišu son of Sîn-itūram, the witness

- **Name:** Apil-ilišu, "heir of his god" (*conv.*); called by his father's name to tell
  him from Ku-Ningal's son of the same name. **Sex, age, class:** man, about 45;
  awīlum. **Role:** a householder whom the lanes call to witness every sale; trades a
  little in dates. **Faction:** ward.
- **Kin and ties:** his brother Sîn-mušallim (lives in the priests' quarter); witnessed
  the sales of `person.immertum` (Si 4), of `person.iddin_sin_annum_pi_ningal` to
  `person.annum_pi_sin`, and of `person.sep_sin_balitum` and his brothers to
  `person.apil_ashnan` (both in the revolt).
- **Home:** `spot.old_quarter.house_of_apil_ilisu`. **Hours:** dawn: home; morning:
  `place.lane_of_booths`; midday: `place.cook_shop`; afternoon: `place.gate_of_nanna`
  (days 1, 15) or `place.lane_of_booths`; evening: home; night: home.
- **Looks:** round-faced, careful, a seal on a cord at his neck which he touches when he
  is nervous; `wool-cream` tunic with an `ochre` border; clean sandals.
- **Voice:** scrupulous, quotes dates. *"I saw it, I heard it, I sealed it. In that
  order."*
- **Wants:** never again to be named on a tablet dated by a rebel; his name off any
  list; a quiet trade in dates.
- **Knows:** (1) the witness list of the šandabakkum's land purchase (9/XII of the rebel
  year): himself, the seal-cutter Šamaš-ilī, Iddin-Sîn son of Etel-pî-Šamaš and his
  brother Sîn-nāda, Sîn-tukultī son of Dada and others, written by Sîn-iribam;
  (2) that Baliṭum's sons sold their father's orchard plot for nine shekels two weeks
  after the widow Ālītum sold her sweeping share; (3) that a witness gets a bowl of beer
  for his seal, three grains, and that some men live on it.
- **Secret:** **invented** — Annum-pî-Sîn has asked him to witness a new tablet of the
  same land, dated by Samsu-iluna; he has not refused.
- **Evidence:** **attested** — N:attested_people_of_ur (table 1c, 4; A4:64, 74): Apil-ilišu
  son of Sîn-itūram witnessed MAH 16042 (Si 4), SVJAD 21 (9/XII/RS II a) and MAH 15899
  (10/XII/RS II a); his brother Sîn-mušallim son of Sîn-itūram sealed in Si 4–6.
  **Added (invented):** his trade, hours, fears and the request.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** The first tablets under Samsu-iluna's name; he is
   asked to witness again and hesitates. *Says:* "Peace on your house. Do you want a
   witness? Show me the date first." / "Šumi-kum has a list of men who sealed for the
   rebel. A witness does not seal for anyone; he seals what he saw." / "I count my
   seals the way other men count their debts." *Hook:* hire him as witness
   (`service.witness`) for your first tablets; he insists on reading the date line.
2. **1/XI/Si 10 – 22/II/Si 11.** Annum-pî-Sîn's man asks him to witness a new tablet of
   old land. *Says:* "May Nanna keep you, merchant. You read; tell me, is a year a
   year, or is it what the king says it is?" / "A great man wants me to see a thing a
   second time, with a different king's name on it." / "I have not said no. Saying no
   to the šandabakkum is a long word." *Hook:* advise him (`job.land_rebel_purchase`):
   refuse, accept, or report to `person.abisum`'s house.
3. **1/III/Si 11 – 22/VIII/Si 11.** His choice is known in the lanes, whichever it was;
   men either trust him more or call him for every doubtful tablet. *Says:* "The lane
   watches my seal now as if it were silver." / "Baliṭum's sons want the orchard back.
   I sealed that sale. I will say what I saw." / "Dates are cheap this month; buy
   before the price turns."
4. **1/IX/Si 11 – 22/II/Si 12.** Families leave; he is asked to witness the sales of
   rooms. *Says:* "Three sales this month, all for barley, all cheap, all true." /
   "Men sell their fathers' rooms for a boat seat." / "I have sealed my last rebel
   tablet. These are worse; these are sad."

**At the end:** he leaves with his brother's family in the first boats north, carrying
his seal and no tablets, because a witness keeps nothing.

### `person.imgur_sin` — Imgur-Sîn son of Sîn-ṭāb, the old uncle

- **Name:** Imgur-Sîn, "Sîn agreed with me" (*conv.*). **Sex, age, class:** man, about
  78; awīlum. **Role:** the oldest man in the lanes; uncle of `person.ili_ippalsam`.
  **Faction:** ward.
- **Kin and ties:** brother of the dead Enlil-issu, Ili-ippalsam's father; lives with a
  hired woman; witness to his nephew's lease to `person.shumi_kum`; old friend of
  `person.ana_sin_emid` and `person.nur_kabta`.
- **Home:** `spot.old_quarter.house_of_imgur_sin`. **Hours:** dawn: home; morning:
  `spot.old_quarter.chapel_steps_b` (in the sun); midday: home; afternoon:
  `place.house_of_ili_ippalsam`; evening: home; night: home.
- **Looks:** tiny, bald, white-bearded, wrapped in a `wool-brown` cloak in every season;
  a carved stick with a ram's head.
- **Voice:** quavering, long stories about kings dead fifty years. *"In the days of
  Warad-Sîn, when the wall went up, I carried the bricks."*
- **Wants:** to lie in the family vault at No. 1 with his brother, not in a jar outside;
  his nephew to treat him as a son would.
- **Knows:** (1) that his brother Enlil-issu bought the house at No. 1 in the third year
  of Rim-Sin, and the orchard and a ruin with it; (2) that seven witnesses once swore
  the family's field against Ili-u-Šamaš, and that the field is the one Ili-ippalsam
  let to the ward overseer; (3) that his nephew keeps a basket packed in the vault.
- **Secret:** **invented** — he believes the house at No. 1 was half his by their
  father's word, and that Enlil-issu cheated him; he has told no one in fifty years.
- **Evidence:** **attested** — N:attested_people_of_ur (table 1c, family c; A4:115):
  Imgur-Sîn son of Sîn-ṭāb witnessed Ili-ippalsam's year's lease of his house to Šumi-kum
  son of Huppum for 1⅔ shekels (UET 5 202, 10/IX/Si 10 in A4's edition, 10/X in its
  catalogue); Charpin reads him as Ili-ippalsam's uncle. Enlil-issu's purchases (RS 3–5)
  and the Ha 36 field case (UET 5 255) are attested. **Added (invented):** his age, his
  stories, his grievance, his death.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** His nephew lets the house to the general's scribe and
   asks him to witness. *Says:* "Nanna-mansum's boy. You have his ears." / "My nephew
   lets our house to a Babylonian. In my father's day the Babylonians were a rumour."
   / "I witnessed it. My seal is older than the tenant." *Change:* he witnesses the
   lease (15/X/Si 10, as the calendar dates it). *Hook:* be present at the sealing at
   `place.house_of_ili_ippalsam`. *Form:* escort to `place.house_of_ili_ippalsam`; favour witness; label "Go with him to the sealing".
2. **1/XI/Si 10 – 22/III/Si 11.** The cold hurts him; he talks of the vault. *Says:*
   "Come and sit in the sun with an old man; it is free." / "The vault at No. 1 has my
   brother in it, and room for one more. The tenant sleeps above it." / "My hired woman
   feeds me barley water and complaints."
3. **1/IV/Si 11 – 22/VIII/Si 11.** He wants his nephew to swear to bury him in the
   family vault. *Says:* "Will you witness a thing for an old man? Only a word, before
   two men." / "Ili-ippalsam says, 'Of course, uncle, of course.' He says everything
   twice when he means it half." / "I am counting my days like barley." *Hook:* stand
   as one of two witnesses to the promise; or tell him of the packed basket.
4. **1/IX/Si 11 – 8/XI/Si 11.** He fails with the winter. *Says:* "Do not stand in my
   light, it is all I have." / "They say people are digging in their vaults. Let them
   leave mine alone." / "Tell my nephew: half that house was mine. No, do not tell him."
   *Change:* he dies on 8/XI/Si 11; his burial in the vault at No. 1, under the rooms
   Šumi-kum rents, needs the tenant's leave (`event.funeral`).

**At the end:** already dead, in his brother's vault at No. 1, if the player saw to it;
otherwise in a jar under his own floor.

### `person.lustasim_ili` — Luštašim-ilī, witness and surety for hire

- **Name:** Luštašim-ilī, "may my god be considerate" (*conv.*). **Sex, age, class:** man,
  about 55; awīlum. **Role:** stands surety for other men's appearance and payments, for
  a fee; witness. **Faction:** ward.
- **Kin and ties:** a second wife younger than his daughters; witnessed
  `person.ili_ippalsam`'s lease; stood surety in the revolt for a porter of
  `person.sin_remeni`'s who has since run; neighbour of the family house.
- **Home:** `spot.old_quarter.house_of_lustasim_ili`. **Hours:** dawn: home; morning:
  `place.lane_of_booths`; midday: `place.cook_shop`; afternoon:
  `place.merchants_assembly` (days 8, 22) or `place.lane_of_booths`; evening: home;
  night: home.
- **Looks:** tall, stooped, beautifully dressed in a `madder`-fringed robe he cannot
  quite afford; rings on two fingers.
- **Voice:** reassuring, a salesman of trust. *"If he does not come, I come. That is
  what you buy."*
- **Wants:** fees without calls on them; ten shekels he does not have; to be known as
  the man whose word is a tablet.
- **Knows:** (1) the custom: a surety pays the debt or produces the man; his own
  guarantee in Hammurabi's time was ten shekels on one man's appearance; (2) that he
  charges a tenth of the sum for his surety; (3) where half the lanes' debtors drink.
- **Secret:** **invented** — the porter he guaranteed to Sîn-rēmēni ran to the marsh in
  month VI of Si 10, and Sîn-rēmēni will soon want ten shekels or the man.
- **Evidence:** **attested** — N:attested_people_of_ur (table 1c; A4:115, 464; CDLI
  P415303): Luštašim-ilī gave a guarantee to Sîn-ṭābi to produce a man or pay 10
  shekels (UET 5 425, 20/X/Ha 39) and witnessed Ili-ippalsam's lease of Si 10; that he
  is one man is the researcher's inference. **Added (invented):** his trade as a
  professional surety, family, hours and the runaway porter.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** He offers his surety to newcomers. *Says:* "Welcome
   home. You will be lending soon; lend with my name beside yours." / "Ili-ippalsam
   let his house this month; I put my seal on it with his uncle." / "Well, very well.
   Never better." *Hook:* buy his surety for a loan you make (a tenth of the sum); he
   will pay if the debtor fails, until he cannot. *Form:* talk: surety on the player's own loans is not part of credit (engine §9).
2. **1/XI/Si 10 – 22/I/Si 11.** Sîn-rēmēni demands the runaway porter or ten shekels.
   *Says:* "A small thing between friends: do you know the marsh people?" / "A porter
   ran from the quay, and I am the man who said he would not." / "I am well. My purse
   is ill." *Hook:* find the porter in the marsh camps (quay district) and bring him,
   or lend Luštašim-ilī the silver against his rings.
3. **1/II/Si 11 – 22/VIII/Si 11.** Whatever happened, the lanes now know whether his
   surety holds. *Says:* "A man's name is like a jar: you see it is cracked only when
   it leaks." / "Nūr-Eštar wants a surety against his creditors. I am not that brave." /
   "My young wife wants a new robe for the festival. Women do not take sureties."
4. **1/IX/Si 11 – 22/II/Si 12.** Nobody wants surety for men who may leave. *Says:*
   "Who will stand for a man who may be on a boat tomorrow?" / "I stood for three men
   this year. Two are still here." / "I am staying; a surety who runs is a joke for the
   tavern."

**At the end:** he stays a month longer than the rest of his lane, still promising,
then leaves with his young wife's family; his last guarantee is never called.

### `person.ilsu_ibni` — Ilšu-ibni, keeper of the Ninšubur chapel

- **Name:** Ilšu-ibni, "his god created (him)" (*conv.*). **Sex, age, class:** man, about
  60; muškēnum. **Role:** lay keeper of the chapel at the Five Ways: sweeps, fills the
  lamp, guards the snake-box and the goddess's statue between the priest's days.
  **Faction:** temple.
- **Kin and ties:** serves `person.lu_ninshubura`; a widower; feeds `person.mutum_ilum`
  from the offerings; watches `person.pirhum` play at the Five Ways.
- **Home:** `place.ninshubur_chapel` (sleeps in its court). **Hours:** dawn:
  `place.ninshubur_chapel`; morning: `place.ninshubur_chapel`; midday:
  `spot.old_quarter.five_ways_well`; afternoon: `place.ninshubur_chapel`; evening:
  `place.ninshubur_chapel` (lighting the lamp); night: `place.ninshubur_chapel`.
- **Looks:** thin, with a broom of palm fibre and a bowl of oil; shaven head (his own
  devotion); `reed-dry` tunic.
- **Voice:** whispering, as if the goddess were asleep. *"Ninšubur carries words up.
  Speak plainly; she is busy."*
- **Wants:** the chapel's lamp never to go out; a new coat of plaster on the court; to
  die before the priest, so the priest buries him.
- **Knows:** (1) that a small offering at the chapel costs a loaf or a lamp-fill of oil,
  and that people pray aloud; (2) who prays for what: the slave woman from Bēlī-iddinam's
  house for her freedom, the carpenter for a son who is dead or not; (3) that the old
  snake-box under the altar holds nothing but a lamp-wick and a broken bead.
- **Secret:** **invented** — he eats the bread offerings at night and gives half to the
  beggar, and believes the goddess approves.
- **Evidence:** **invented** person. The Ninšubur chapel at the Five Ways ("Carfax"), its
  snake-decorated clay box and its statue thrown down in the looting of year 12 are
  attested (R1738; UE VII pp. 30–32); priests attending at fixed hours are attested
  (R1740). A lay keeper is invented.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** People come back to the chapel to give thanks or to
   ask. *Says:* "Leave your sandals; the court is swept." / "The moon was full and the
   court was full. People thank the goddess they are alive." / "My knees pray before I
   do." *Hook:* make `remedy.chapel_offering`; he tells you who else prays here. *Form:* rite `remedy.chapel_offering`; favour warning.
2. **1/XII/Si 10 – 22/IV/Si 11.** Winter; the lamp oil runs short. *Says:* "The lamp
   ate more than I did this month." / "A bán of oil is more than a shekel and a half.
   The goddess's light is dear." / "I warm myself at her lamp. She does not mind."
   *Hook:* give a sila of `good.sesame_oil` for the lamp. *Form:* give 1 `good.sesame_oil`; as gift; favour door; label "Give a sila of oil for the lamp".
3. **1/V/Si 11 – 22/X/Si 11.** The beggar sleeps in the court in the heat; the priest
   objects. *Says:* "Your oil still burns in the goddess's lamp. Mutum-ilum sleeps by it; the goddess is a messenger, she likes company." (or) "Mutum-ilum sleeps here. The goddess is a messenger; she likes
   company." / "Lu-Ninšubura says a court is not a bed. He has a bed." / "I have swept
   this court for thirty years. It is the cleanest place in Ur."
4. **1/XI/Si 11 – 22/II/Si 12.** People leave tablets and silver at the chapels for
   safe keeping, and others ask for them back. *Says:* "Everyone wants the goddess to
   keep their silver, and everyone wants it back the same week." / "Ninšubur carries
   prayers. This month they are all the same prayer." / "Where would I go? She stays,
   so I stay."

**At the end:** he stays with the chapel and its lamp; when looters come for the
statue, nobody records what he does.

### `person.halqilum` — Halqilum son of Šidula, the second buyer

- **Name:** Halqilum (meaning uncertain; *conv.*); called "son of Šidula". **Sex, age,
  class:** man, about 40; awīlum. **Role:** leatherworker's son turned small
  landholder; holds a tablet for half an iku and twenty sar bought in year 7.
  **Faction:** ward.
- **Kin and ties:** father Šidula (dead); a wife and two small daughters; bought his plot
  from `person.sin_uselli_gimil_ilim`, who had sold it to `person.apil_ashnan` two years
  before; asks `person.ana_sin_emid` to measure it; drinks with `person.lummani_ili`;
  owes `person.uri_liser` barley.
- **Home:** `spot.old_quarter.house_of_halqilum`. **Hours:** dawn: home; morning:
  `spot.fields.flood_strip_c` (working the plot, when Apil-Ašnan's men are not on it) or
  `place.lane_of_booths`; midday: home; afternoon: `place.gate_of_nanna` (days 1 and
  15, while his case is open) or `place.lane_of_booths`; evening:
  `spot.old_quarter.beer_house_h`; night: home.
- **Looks:** square and red-faced, a leather apron he still wears out of habit, a tablet
  in a cloth envelope tucked into his belt; a `wool-brown` robe with an `ochre` border.
- **Voice:** loud, aggrieved, honest. *"I paid two shekels and a third. Here it is in
  clay. What is his tablet made of?"*
- **Wants:** his plot, or his two and a third shekels back with interest; Sîn-uṣelli
  before the god's emblem; to be thought a landholder, not a leatherworker's son.
- **Knows:** (1) his tablet: half an iku and twenty sar for 2⅓ shekels, sealed 8/VI/Si 7,
  and that a plot of that size by the river is worth half again as much now; (2) the
  law: a man who bought from a seller who could not sell takes his silver back from
  the seller; (3) that Apil-Ašnan's men plough the plot in the morning when he is not
  there.
- **Secret:** **invented**: he knew before he paid that Sîn-uṣelli had sold the plot
  once already; he bought cheap because of it, and hoped the first buyer would never
  come.
- **Evidence:** **attested** — N:attested_people_of_ur: Halqilum son of Šidula bought ½
  iku 20+ sar for 2⅓ shekels (YOS 12 228, 8/VI/Si 7); the same plot had been sold by
  Sîn-uṣelli son of Gimil-ilim to Apil-Ašnan in Si 5. **invented**: his trade, family,
  knowledge of the first sale, storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** He works his little plot and boasts of it. *Says:*
   "Nanna-mansum's son! Your father witnessed for my father once. Come and see my
   land; it is small but it is clay-sealed." / "Since the revolt, men plough other
   men's fields and call it a mistake." / "Half an iku and twenty sar. A landholder,
   that is what I am now."
2. **1/XII/Si 10 – 22/III/Si 11.** Apil-Ašnan's men plough his plot; he learns of the
   first sale. *Says:* "There were men on my plot this morning with Apil-Ašnan's ox.
   His ox!" / "Sîn-uṣelli says it is a scribe's mistake. Scribes do not make mistakes
   of two years." / "I will take him to the gate. And Apil-Ašnan. And the ox." *Hook:*
   bring the two tablets before the elders; ask `person.ana_sin_emid` whose bounds are
   right.
3. **1/IV/Si 11 – 22/IX/Si 11.** The elders send the matter to the oath at the god's
   emblem; Sîn-uṣelli does not come. *Says:* "He is sick, his wife says. Sick of
   oaths." / "If the plot is Apil-Ašnan's, then Sîn-uṣelli owes me two and a third
   shekels." / "I knew. Don't say it. I knew something." *Hook:* claim his silver
   from Sîn-uṣelli's house, or persuade him to share the plot with Apil-Ašnan. *Form:* persuade `person.sin_uselli_gimil_ilim`; favour price; label "Press Sîn-uṣelli for his silver".
4. **1/X/Si 11 – 22/II/Si 12.** Land is cheap and nobody buys. *Says:* "A year ago I
   would have fought for that plot. Now I would sell it to anyone for a donkey." /
   "Sîn-uṣelli is gone, they say, in the night. With my silver." / "My wife wants Kiš.
   My plot wants me. I want my silver."

**At the end:** he leaves for Kiš in the last weeks with his wife and daughters,
carrying his tablet, the only part of the plot he can take.

### `person.imguya` — Imguya, who paid the heralds

- **Name:** Imguya (hypocoristic; *conv.*). **Sex, age, class:** man, about 52;
  awīlum. **Role:** householder of the lane by Ahum's house who lives off a small date
  orchard and two rented rooms. **Faction:** ward.
- **Kin and ties:** wife; a son who marched in the rebel's levy and came home; paid a
  shekel to the heralds' house with `person.kuni` and the house of Sîn-iqīšam (now held
  by `person.ilsu_ibbisu` and `person.sin_ibbisu`), collected by `person.shamash_nasir`;
  neighbour of `person.ahum` and `person.nepeset_sin`; friend of `person.lummani_ili`.
- **Home:** `spot.old_quarter.house_of_imguya`. **Hours:** dawn: home; morning:
  `spot.fields.east_grove` (his date palms; months V–VII) or `place.hendursag_chapel`;
  midday: home; afternoon: `place.cook_shop`; evening: `place.ninshubur_chapel`; night:
  home.
- **Looks:** thin and bald, a long nose, a `wool-cream` robe and a stick of palm rib; a
  little leather bag of date-stones he counts like beads.
- **Voice:** fussy and fair, repeats figures. *"One shekel. One. I remember shekels
  better than faces."*
- **Wants:** his son left alone; Kunî not made an elder; the price of dates to rise.
- **Knows:** (1) that the heralds' house took a shekel from each of three houses in month
  III of the rebel's first year, said to be "for the messengers' bread", and that his own
  son marched in the levy anyway; (2) that Kunî's house sent nobody to the levy; (3) the date
  harvest: a palm gives about a gur in a good year, and a gur of dates sells for less
  than a gur of barley.
- **Secret:** **invented**: his son sealed nothing for the rebel, but carried the
  heralds' list from house to house in the revolt and remembers which names were
  scratched off it.
- **Evidence:** **attested** — N:attested_people_of_ur: Imguya, with Kunî and Sîn-iqīšam,
  paid 1 shekel to the heralds' house (UET 5 536, 10/III/RS II a). **invented**: his
  orchard, son, rooms and storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** He airs his grievance to anyone. *Says:* "Welcome home.
   You can count? Then count this: one shekel each, three houses, and my son still
   marched." / "Kunî's house sent nobody. Kunî paid the same as I did." / "One shekel. I remember shekels better than faces."
2. **1/XII/Si 10 – 22/III/Si 11.** The rebel list is whispered; he fears for his son.
   *Says:* "They say there's a list. My son's name is on every list in Ur." / "My son
   carried the heralds' tablet in the revolt. He knows whose names went on and came
   off." / "I want nothing. I want my son to sleep." *Hook:* bring his son's word to
   `person.eriba_sin` to expose Kunî's shekel (see `person.kuni` beat 3), or keep it
   quiet to protect the son.
3. **1/IV/Si 11 – 22/VIII/Si 11.** The date palms flower; the price is poor. *Says:* "A
   gur of dates for less than a gur of barley. Who decided that?" / "Kunî wants to be
   an elder. Elders should remember shekels." / "My son is courting. Good. A wife keeps
   a man home."
4. **1/IX/Si 11 – 22/II/Si 12.** Families leave the lane. *Says:* "Ahum's house is dark,
   Nēpešet-Sîn is coughing, the lane is quiet." / "My tenants gave notice. Both rooms
   empty." / "I'll stay for the dates. Then we'll see."

**At the end:** he stays until the date harvest is sold, then goes north with his son
and his son's wife, counting the shekels in his head.

### `person.appa` — Appa, the grain carrier

- **Name:** Appa (hypocoristic; a common name at Ur). **Sex, age, class:** man, about 38;
  muškēnum. **Role:** carries barley for the ward: brings the households' shares to the
  collector and the rations from the temple stores. **Faction:** ward.
- **Kin and ties:** wife and four children; carries with `person.iddin_nanaya` for the
  ward collector `person.nabi_shamash`; draws a temple ration at the Ganunmah from
  `person.sin_nadin_shumi`; not of the family of the chief mason, whose brother of the
  same name died long ago; neighbour of `person.baya`.
- **Home:** `spot.old_quarter.house_of_appa`. **Hours:** dawn: home; morning:
  `spot.old_quarter.five_ways_b` (days 1 and 15, collecting) or `place.ganunmah`;
  midday: `place.cook_shop`; afternoon: `place.grain_merchant`; evening: home; night:
  home.
- **Looks:** short, bandy-legged, powerful arms; a leather carrying-pad and a sūtum
  measure on a strap; a `reed-dry` kilt and a `wool-brown` shawl.
- **Voice:** cheerful, always counting aloud. *"One sūtum, two sūtum... don't talk to me
  while I count."*
- **Wants:** a fair share for carrying; his children fed; not to be blamed for the
  collector's missing sūtum.
- **Knows:** (1) what each house paid in the levy of month I: the fuller four sūtu, the
  barber, the cook and the leatherworker a barig each; (2) that a temple ration for a
  carrier is 60 sila of barley a month; (3) that the collector's measure holds a little
  less than the ward's.
- **Secret:** **invented**: he has noticed that Nabi-Šamaš keeps back a sūtum in every
  barig, and has taken a share of it in silence for three years.
- **Evidence:** **attested** — N:attested_people_of_ur: an Appa carried barley with
  Iddin-Nanaya to Nabi-Šamaš (UET 5 485, 29/I/Si 11) and an Appa drew a ration (UET 5
  869); homonyms are many, and the chief mason's brother Appa of Rim-Sin's year 12 is
  another man. **invented**: his family, the secret, the storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/XII/Si 10.** He carries the first rations after the reconquest.
   *Says:* "Out of the way, merchant: barley for the god and barley for the ward, and
   both are heavy." / "The Babylonians count my barley twice. Once in, once out. I am
   honest twice." / "One sūtum, two sūtum... don't talk to me while I count." *Hook:* carry the first rations with him for a morning. *Form:* work 2 watches; pay 3 grains; invented; label "Carry the rations with him for a morning".
2. **1/I/Si 11 – 22/II/Si 11.** The ward's barley levy of 29/I; he and Iddin-Nanaya carry
   it to Nabi-Šamaš. *Says:* "Three gur, one barig, one sūtum. From twelve houses. I
   carried half of it." / "The leatherworker paid short and swore it was full." / "My
   back is a barig older." *Hook:* check the collector's measure against the ward's. *Form:* talk: measures are not weighed against one another in the engine (only weights, §8.4).
3. **1/III/Si 11 – 22/VIII/Si 11.** The temple's rations shrink. *Says:* "Fifty sila
   this month, not sixty. The clerk says the god is saving." / "My children are not
   saving. They eat." / "If you need a carrier, six grains a day. I carry anything."
4. **1/IX/Si 11 – 22/II/Si 12.** He carries households' goods to the boats. *Says:*
   "Jars, looms, grandmothers. I carry what people can't leave." / "Nabi-Šamaš asks me
   to swear his measure was true. I'll swear what I saw." / "When the rations stop, I
   go too."

**At the end:** he carries for others until the rations stop, then carries his own
children to a barley boat north.

---

## Lenders and debtors

### `person.uri_liser` — Uri-lišer, grain lender and employer

- **Name:** Uri-lišer, "may Ur prosper" (N:attested_people_of_ur gloss). **Sex, age,
  class:** man, about 55; awīlum. **Role:** lends barley and small silver in the lanes,
  takes prebend rents, hires labourers for the harvest; a witness for half the quarter.
  **Faction:** ward.
- **Kin and ties:** wife and three grown sons; partner in hiring with
  `person.sin_imnanni` (barge-master at the quay); hires `person.addu_tayyar` from
  `person.muhaditum`; creditor of `person.ninurta_gamil` and of `person.lummani_ili`
  for barley; rival lender to `person.ili_ippalsam` and `person.nepeset_sin`; witnesses
  with `person.lipit_eshtar`; friend of `person.inbi_ilisu`.
- **Home:** `spot.old_quarter.house_of_uri_liser`. **Hours:** dawn: home; morning:
  `place.quay_market` (days 1, 15, paying hired men at the quay) or home, lending at the
  door; midday: `place.cook_shop`; afternoon: `place.little_square` (days 8, 22, in the
  priests' quarter) or `place.grain_merchant`; evening: home; night: home. 1/I/Si 11 – 22/II/Si 11: from morning to afternoon at `place.threshing_floor`.
- **Looks:** heavy, short grey beard, a seal of dark stone on a cord, a clay tally on a
  thong; a sūtum measure carried by a son behind him; `wool-cream` tunic with a
  `madder` border.
- **Voice:** brisk and friendly, the friendliness of a man who is owed. *"May Ur
  prosper, they named me. I do my share."*
- **Wants:** his barley back at the threshing floor, with its fifth; a son in a temple
  office; Ili-ippalsam's best debtors.
- **Knows:** (1) the custom: barley lent in winter comes back at the threshing floor
  with a fifth on top, and a tablet without the date of the threshing floor is worth
  less; (2) that a labourer hired for the harvest takes two sūtu of barley a day, paid
  at the quay of Ur, and that a household may hire out its man, as Muhaditum hires out
  Addu-tayyār; (3) that Ili-ippalsam's silver is "not all his own", as the lanes say.
- **Secret:** **invented** — he lent barley to the rebel garrison in the last month of
  the revolt and holds the tablet, dated by Rim-Sin, in a jar he dares neither break
  nor show.
- **Evidence:** **attested** — N:attested_people_of_ur (dossier 27): Uri-lišer lent grain
  to Hada (YOS 12 57, Si 1), received a prebend rent and witnessed (YOS 12 248, 212,
  Si 7), and with Sîn-imnanni hired Addu-tayyār "from Muhaditum" at 2 sūtu of barley a
  day, paid at the quay of Ur (YOS 12 333, CDLI P306500, 1/I/Si 11). The circle with
  Lipit-Eštar and others is the researcher's inference. **Added (invented):** his
  family, rivalries, hours, Ninurta-gāmil's share, the rebel tablet and the vault.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** Barley is short; men come to his door in the morning.
   *Says:* "May Ur prosper! That is my name and my greeting. Nanna-mansum's son, home
   with silver? Lend barley, not silver; barley comes back." / "They say the king will
   cancel debts again. A king who cancels my barley should sow it himself." / "My sons
   eat like soldiers. I lend to feed them." *Hook:* go shares on a winter barley loan
   to ward muškēnum (`good.barley`, `tablet.barley_loan`), with
   `law.lh_114`–`law.lh_117` hanging over any seizure. *Form:* give a shekel; as payment; reward 216 grains; label "Put a shekel into his winter barley loans".
2. **1/XI/Si 10 – 22/XII/Si 10.** He sounds out the merchant about the rebel tablet, "a
   friend's problem". *Says:* "May Nanna keep you. Tell me: a tablet dated by a man who
   was king and is not, is it clay or a debt?" / "A friend lent to soldiers who have
   gone." / "I sleep well. My friend does not." *Hook:* advise him under
   `law.rebel_date`; or tell `person.shumi_kum`.
3. **1/I/Si 11 – 22/II/Si 11.** The harvest: on 1/I he and Sîn-imnanni hire Addu-tayyār
   from Muhaditum, and he stands at the threshing floor with his jars. *Says:* "The
   harvest is in and the price is down. Good for bellies, bad for lenders." / "I hired
   Muhaditum's man at two sūtu a day, paid at the quay. She drove the bargain herself."
   / "I am measuring; do not make me lose count." *Change:* the hire (1/I/Si 11).
   *Hook:* witness the hire (`service.witness`); sell him barley at harvest price to
   resell in winter.
4. **1/III/Si 11 – 22/VI/Si 11.** He wants a son in a temple share, and on 15/V takes
   half of Ninurta-gāmil's Ningal turns for his barley, though Ṣilli-Amurrum holds a
   pledge on the same days. *Says:* "The best investment in Ur is a day of the god's
   bread." / "Ninurta-gāmil is a good man with a bad memory: he pledged his days twice."
   / "My son will stand in the Lady's court. I will stand at the gate to watch him."
   *Hook:* settle the double pledge (see `person.ninurta_gamil`).
5. **1/VII/Si 11 – 22/X/Si 11.** In month VII he digs his vault deeper and buries his
   tablets and three neighbours'. *Says:* "May Ur prosper. Truly, may it." / "Some men
   in the quarter are digging their floors. They say for the family dead. I say
   nothing." / "Me? I have a new share of the Lady's days and an old back." *Hook:* he
   will keep the player's tablets in his vault for a fee, if the player swears never to
   say where. *Form:* talk: the player's tablets kept in another man's vault have no place in the engine (§10).
6. **1/XI/Si 11 – 22/II/Si 12.** Debtors pay in rooms instead of barley, or leave.
   *Says:* "Three men offered me rooms for their debts this month. I have rooms; I
   wanted barley." / "Three of my debtors have gone north. Their tablets are in my
   vault. Tablets are patient." / "I lend less. A debtor on a boat is a debtor in the
   river."

**At the end:** he calls in what he can, leaves his tablets and his neighbours' in the
vault with the rebel tablet among them, and goes with his sons on a barley boat in the
last weeks.

### `person.nepeset_sin` — Nēpešet-Sîn, barley lender

- **Name:** Nēpešet-Sîn, "the work of Sîn" (*conv.*). **Sex, age, class:** man, about
  55; awīlum. **Role:** small lender of barley, witness of lane contracts. **Faction:**
  ward.
- **Kin and ties:** a widower living with his married son; creditor of
  `person.nur_estar` and `person.handatum` under the tablet of Si 7; paid barley to
  `person.nabi_shamash` with the twelve; dislikes `person.uri_liser`.
- **Home:** `spot.old_quarter.house_of_nepeset_sin`. **Hours:** dawn: home; morning:
  `spot.old_quarter.five_ways_e`; midday: home; afternoon: `place.inanna_temple` (days 8,
  22, about his tablet) or `place.lane_of_booths`; evening: `place.hendursag_chapel`;
  night: home.
- **Looks:** gaunt, hollow-cheeked, a tablet case of baked clay always under his arm;
  `wool-brown` robe, bare feet.
- **Voice:** aggrieved, legalistic. *"It was confirmed in the courtyard of Inanna.
  Confirmed. In the courtyard."*
- **Wants:** the barley Nūr-Eštar owes him, with its interest; the edict not to apply
  to him; someone to read his tablet aloud and agree.
- **Knows:** (1) that his loan to Nūr-Eštar was confirmed with three others' in the
  courtyard of Inanna on 9/I/Si 7, before the king's edict of the next year; (2) that
  Nūr-Eštar's brother Ipqu-Ea (`person.ipqu_ea`) has a boat share; (3) where the elders sit on court days.
- **Secret:** **invented** — the tablet in his case is the confirmation; the original
  loan tablet with its interest written in was broken at the edict, and he is not sure
  the confirmation will stand alone.
- **Evidence:** **attested** — N:attested_people_of_ur: Nēpešet-Sîn witnessed from Si 7
  to Si 11 and paid barley in the list of 29/I/Si 11 (UET 5 485); a creditor of Nūr-Eštar,
  Handatum and Ipqu-Ea in the confirmation of debts in Inanna's courtyard (9/I/Si 7), the
  only interest (*hubullum*) debt recorded at Ur. **Added (invented):** his family,
  the broken tablet and the doubt.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** Back to business after the revolt; he wants his debt.
   *Says:* "Do you read, merchant? Then read this. Tell me it says what I say it says." /
   "Debts confirmed in Inanna's courtyard: four of us. The others gave up. I do not
   give up." / "I am owed; that is how I am." *Hook:* read his tablet aloud
   (`service.scribe_reading`); the confirmation predates `law.edict_si8`. *Form:* read aloud, tier 5; favour reading; label "Read his tablet aloud".
2. **1/XI/Si 10 – 22/I/Si 11.** He takes Nūr-Eštar before the elders. *Says:* "The
   elders sit on the first day of the month. I will be first." / "Nūr-Eštar says the
   king cancelled his debt. The king does not know Nūr-Eštar." / "My son says, father,
   let it go. My son never lent anything." *Change:* the suit is heard
   (1/I/Si 11) at `place.gate_of_nanna`. *Hook:* testify about the edict
   (`law.edict_si8`, `law.after_decree`), or broker a settlement in barley. *Form:* vouch at the elders; label "Speak on the edict before the elders".
3. **1/II/Si 11 – 22/VIII/Si 11.** Whatever the verdict, he and Nūr-Eštar do not speak.
   *Says:* "Justice is a slow donkey." / "Nūr-Eštar's wife weaves for the merchants
   now; let her weave me my barley." / "I have a cough that does not leave."
4. **1/IX/Si 11 – 22/II/Si 12.** He is ill and gives his tablets to his son. *Says:*
   "My son keeps the tablets now; he will throw them in the canal." / "Everyone is
   selling. Nobody is paying." / "I shall be owed in the land of the dead too."
   *Change:* he falls ill with a winter cough.

**At the end:** he dies in month XII of year 11 in his son's house; the son buries the
tablet case with him and leaves with the rest of the lane.

### `person.nur_estar` — Nūr-Eštar, debtor of an old loan

- **Name:** Nūr-Eštar, "light of Eštar" (*conv.*). **Sex, age, class:** man, about 40;
  muškēnum. **Role:** carries goods for the lane-shops and does day work; owes barley
  under an interest loan of before the edict. **Faction:** none.
- **Kin and ties:** wife `person.handatum`; brother `person.ipqu_ea` (a boatman on the Larsa run); creditors
  `person.nepeset_sin` and, by the same tablet, Ea-iddinam, Lipit-Eštar and a Sîn-uṣelli;
  drinks at `person.lamassi`'s; borrowed once from the protagonist's father.
- **Home:** `spot.old_quarter.house_of_nur_estar_b`. **Hours:** dawn: home; morning:
  `place.quay_market`; midday: `spot.old_quarter.beer_house_c`; afternoon:
  `place.lane_of_booths` (carrying); evening: `spot.old_quarter.beer_house_c`; night: home.
- **Looks:** stocky, a carrying-pad on his head, rope over one shoulder; a `reed-dry`
  loincloth and a torn `wool-cream` shawl; a laugh with a missing tooth.
- **Voice:** jokey and evasive. *"The king freed me, friend. Ask the king."*
- **Wants:** the debt gone; his wife to stop looking at him like that; a share in his
  brother's boat.
- **Knows:** (1) that the king's edict of year 8 freed debts of barley lent at interest
  to men like him, and that the creditors call it a lie; (2) the price of carrying: six
  grains a day or ten sila of barley; (3) that the protagonist's father lent him a sūtum
  of seed in year 4 "and forgot it".
- **Secret:** **invented** — the father did not forget it: it is one of the four qīptum
  tablets in the protagonist's basket.
- **Evidence:** **attested** — N:attested_people_of_ur: Nūr-Eštar, his wife Handatum and
  brother Ipqu-Ea had their debts and grain advances to Ea-iddinam, Lipit-Eštar,
  Nēpešet-Sîn and Sîn-uṣelli confirmed in Inanna's courtyard (9/I/Si 7), the only
  *hubullum* debt at Ur. **Added (invented):** his trade, the beer, the debt to the
  family.

**Storyline**

1. **1/VIII/Si 10 – 22/XII/Si 10.** He greets the protagonist warmly, too warmly. *Says:*
   "Nanna-mansum's son! Your father was a prince. Never pressed a man." / "Nēpešet-Sîn
   is waving his tablet at me again. The edict ate it." / "I carry, I drink, I owe.
   The three things a man does." *Hook:* find his name in the basket of tablets; press,
   forgive, or wait. *Form:* talk: his debt is on the player's own tablets; pressing, forgiving or waiting is done through credit (§9).
2. **1/I/Si 11 – 22/II/Si 11.** Nēpešet-Sîn's suit before the elders. *Says:* "Will you
   speak for me? You read; say the king's words." / "The elders sit tomorrow. My wife
   has not slept." / "I am a free man owing nothing to anyone, by the king's mouth."
   *Hook:* testify on `law.edict_si8`; the player's own credit on him is after the edict
   and stands. *Form:* vouch at the elders; label "Speak on the edict for him".
3. **1/III/Si 11 – 22/VIII/Si 11.** Whatever the verdict, he drinks more; Handatum earns
   their bread. *Says:* "My wife works and I am grateful, and I am told so daily." /
   "My brother's boat goes to Larsa empty and comes back empty." / "Hot. The beer is
   warm. Life is warm."
4. **1/IX/Si 11 – 22/II/Si 12.** His brother offers both a place on his boat north.
   *Says:* "Ipqu-Ea says there is work on the canals near Kiš." / "Everyone has a
   brother with a boat this year." / "A man with no debts can go anywhere. I have no
   debts. Officially."

**At the end:** he leaves early, in month XII of year 11, on his brother's boat with
Handatum, owing whatever he owed.

### `person.handatum` — Handatum, Nūr-Eštar's wife

- **Name:** Handatum (meaning uncertain; an Amorite or local name, *conv.* not given).
  **Sex, age, class:** woman, about 35; muškēnum. **Role:** weaves at home for wages of
  wool; runs the house. **Faction:** ward.
- **Kin and ties:** husband `person.nur_estar`; co-debtor on the Si 7 tablet; weaves
  for `person.iddin_nanaya`; friend of `person.mattatum` and `person.sha_nanaya`.
- **Home:** `spot.old_quarter.house_of_nur_estar`. **Hours:** dawn:
  `spot.old_quarter.five_ways_well`; morning: home (weaving on the roof in summer);
  midday: home; afternoon: home; evening: `spot.old_quarter.five_ways_well`; night:
  home.
- **Looks:** tall, strong-armed, a spindle stuck in her hair; a `wool-cream` robe
  with a long fringe; usually carrying a jar.
- **Voice:** dry, unsentimental. *"My husband is a free man. I am the one who pays."*
- **Wants:** the debt settled for good, at any price; a loom of her own instead of the
  merchant's; a child.
- **Knows:** (1) what the wool merchant pays a home weaver: wool by the mina for a
  cloth, and that a finished cloth sells for three shekels; (2) that Nūr-Eštar's
  brother is planning to leave; (3) that the potter's daughter is meeting someone at
  the well before dawn.
- **Secret:** **invented** — she has saved four shekels of weaving silver in a pot under
  the oven, enough to settle with Nēpešet-Sîn, and has not told her husband.
- **Evidence:** **attested** — N:attested_people_of_ur: Handatum, wife of Nūr-Eštar,
  co-debtor in the confirmation of 9/I/Si 7. **Added (invented):** her weaving, her
  silver, her character.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "Good morning. Your mother was kind to me.
   I helped wash her." / "Your father's tenant in your front room weaves better than
   I do. I hate her for it." / "I weave. He talks." *Hook:* buy a `good.textile` from
   her direct, cheaper than the merchant. *Form:* trade sells 1 `good.textile` at market.
2. **1/XI/Si 10 – 22/I/Si 11.** Before the elders' day she comes privately. *Says:*
   "Can you take silver to Nēpešet-Sîn for me, and not say whose?" / "If the elders
   find for him, they take our door." / "Do not tell my husband. He has a pride that
   costs us." *Hook:* carry her four shekels and a tablet of quittance
   (`service.scribe_tablet`); the suit then ends quietly. *Form:* deliver 3 shekels to `person.nepeset_sin`; favour warning; label "Carry her silver and quittance to Nēpešet-Sîn".
3. **1/II/Si 11 – 22/IX/Si 11.** *Says:* "The roof is mended and the debt is dead,
   whatever my husband says in the beer house." / "Iddin-Nanaya pays a little more since
   his wife watches the scales." / "I want a child. I go to the dream-reader." *Hook:*
   `remedy.dream_reading` via `person.nisi_inisu`. *Form:* rite `remedy.dream_reading`; favour warning.
4. **1/X/Si 11 – 22/XII/Si 11.** She agrees to go north. *Says:* "Ipqu-Ea's boat. My
   loom does not fit on it." / "Sell me nothing, merchant; buy my loom." / "I go where
   the barley is."

**At the end:** leaves with Nūr-Eštar in month XII of year 11; her loom is sold to the
player or left in the house.

### `person.lummani_ili` — Lummani-ilī, debtor of Sîn's silver

- **Name:** Lummani-ilī, "my god, be gracious to me" (*conv.*). **Sex, age, class:** man,
  about 35; muškēnum. **Role:** hired labourer and porter of the lanes. **Faction:**
  none.
- **Kin and ties:** wife and four children; owes `person.ili_ippalsam` one shekel of the
  god Sîn's silver under a tablet dated by the rebel; owes `person.uri_liser` barley;
  carried in the demolition with `person.ummi_tabat`'s nephew.
- **Home:** `spot.old_quarter.house_of_lummani_ili`. **Hours:** dawn: home; morning:
  `place.south_tower_rubble` (VIII–X Si 10) or `place.quay_market`; midday: the work;
  afternoon: the work; evening: `spot.old_quarter.five_ways_b`; night: home.
- **Looks:** thin, sunburnt, a cloth around his head, a hod on his back; a `reed-dry`
  loincloth.
- **Voice:** humble, then sudden anger. *"My god, be gracious to me — and someone else,
  be gracious too."*
- **Wants:** to know whether he owes the god or a man; to keep his eldest son out of
  pledge.
- **Knows:** (1) the custom: he borrowed one shekel of Sîn's silver on 1/XII of the rebel
  year, to repay at the harvest, and the god's silver carries no interest; (2) that
  Ili-ibnanni borrowed the same at the same door; (3) that bricks from the gate fetch
  less than half the price this winter.
- **Secret:** **invented** — he has heard that Ili-ippalsam lent the god's silver for
  himself, and means to say so if pressed.
- **Evidence:** **attested** — N:attested_people_of_ur (table 1c; A4): Lummani-ilī
  borrowed 1 shekel of Sîn's silver from Ili-ippalsam on 1/XII/RS II, to repay in month
  III. **Added (invented):** his trade, family and threat.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** Carrying the demolished wall's bricks. *Says:* "Peace,
   merchant. Mind the hod." / "Ili-ippalsam's man came for the god's shekel. The god's
   silver, from a tablet with a dead king on it." / "My back carries the wall of Ur, one
   basket at a time." *Hook:* `job.temple_silver`: buy the claim, plead `law.rebel_date`,
   or take his side.
2. **1/XI/Si 10 – 22/I/Si 11.** Ili-ippalsam threatens to take his eldest son in pledge.
   *Says:* "He wants my boy at his door until the shekel comes." / "A pledged son eats
   at the creditor's table. That is the only good thing in it." / "I have not slept."
   *Hook:* pay the shekel for him; or stand by and watch `law.lh_114`–`law.lh_117`. *Form:* redeem 180 grains to `person.ili_ippalsam`; favour door; label "Pay his shekel so his son stays home".
3. **1/II/Si 11 – 22/VIII/Si 11.** The harvest and its wages; he pays or he does not.
   *Says:* "Harvest wages. For one month I am rich." / "Ili-ippalsam smiles at me now.
   That is worse." / "My boy is home." (or) "My boy is at his door."
4. **1/IX/Si 11 – 22/II/Si 12.** *Says:* "No work at the quay. Men leave and the porters
   follow." / "They say there are canals to dig in the north." / "Where my children eat,
   I live."

**At the end:** leaves with his family behind the barley boats in the last month,
looking for canal work.

### `person.kuni` — Kunî, who did well in the revolt

- **Name:** Kunî, "be firm" (*conv.*, hypocoristic). **Sex, age, class:** man, about 50;
  awīlum. **Role:** householder who bought cheap in the revolt; owner of the wet nurse
  `person.kullupat`. **Faction:** none.
- **Kin and ties:** wife and a married daughter whose baby Kullupat nursed; paid to the
  heralds' house with `person.imguya` and the house of Sîn-iqīšam; claims the foundling nursed by Kullupat
  against `person.lamassi`; rents rooms to soldiers of `person.ipiq_marduk`'s garrison.
- **Home:** `spot.old_quarter.house_of_kuni_b`. **Hours:** dawn: home; morning:
  `place.merchants_assembly` (days 8, 22) or home; midday: `place.cook_shop`; afternoon:
  home; evening: `spot.old_quarter.beer_house_j` (days 1, 15) or home; night: home.
- **Looks:** soft, well fed, new sandals, a new `madder` shawl, a gold ring he turns;
  rumour says he bought it in the revolt.
- **Voice:** smug, reasonable, always "between ourselves". *"In hard times a man with
  barley is a man with friends."*
- **Wants:** to keep everything he bought; respect; to be an elder.
- **Knows:** (1) that the heralds' house took a shekel each from him, Imguya and
  Sîn-iqīšam in the rebel year, and what for; (2) which rooms were sold in the revolt,
  and to whom; (3) the custom of a wet nurse's fee: a shekel a year, food and oil.
- **Secret:** **invented** — the shekel to the heralds bought his name off a rebel
  conscription list; he paid the rebel king's men to stay home.
- **Evidence:** **attested** — N:attested_people_of_ur (UET 5 536): Kunî, Imguya and
  Sîn-iqīšam each paid 1 shekel to the house of heralds (RS II a). **Added (invented):**
  his gains, Kullupat, the claim on the foundling.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** He offers to buy the protagonist's front room. *Says:*
   "Welcome. Your house needs a roof. I need a room. Between ourselves we can help each
   other." / "Rooms are cheap now; next year they will be dear." / "I prosper, by
   Nanna's favour." *Hook:* sell or refuse; `rumour.rebel_list` makes him nervous. *Form:* talk: selling a room of the player's house is not in the engine.
2. **1/XI/Si 10 – 22/II/Si 11.** The foundling: Kullupat nursed the child that Lamassī
   took in, and Lamassī cannot pay the fee. *Says:* "A nurse's fee is a debt like any
   other. A child nursed and unpaid for is the nurse's master's." / "The beer-woman
   says the child is hers. Hers! She found it at the well." / "I am patient." *Hook:*
   pay the fee (`good.barley`, a shekel's worth) or set Kunî's claim before the elders
   (`rumour.wet_nurse_child`).
3. **1/III/Si 11 – 22/IX/Si 11.** He wants to be named elder and courts Nabi-Šamaš.
   *Says:* "The ward needs men who can feed it." / "Nabi-Šamaš eats at my table now." /
   "Between ourselves: elders die, and need replacing." *Hook:* expose the heralds'
   shekel to `person.eriba_sin`, or let him rise. *Form:* report to the ward.
4. **1/X/Si 11 – 22/II/Si 12.** He buys rooms as others sell. *Says:* "Who sells now
   sells cheap. I buy." / "Three rooms this month. My wife says I am mad." / "The
   city will fill again; it always does."

**At the end:** he stays longest of anyone in his lane, owning half of it, and leaves
last, with nobody to sell to.

### `person.sin_uselli_gimil_ilim` — Sîn-uṣelli son of Gimil-ilim, who sold one plot twice

- **Name:** Sîn-uṣelli, "Sîn brought (him) out" (*conv.*); called by his father's name.
  **Sex, age, class:** man, about 45; awīlum. **Role:** owner of a little land and a
  small house; persuasive. **Faction:** none.
- **Kin and ties:** brother Imgur-Šamaš; sold the same plot to `person.apil_ashnan`
  (Si 5) and to `person.halqilum` (Si 7); possibly the "Sîn-uṣelli" among Nūr-Eštar's creditors
  (invented identification).
- **Home:** `spot.old_quarter.house_of_sin_uselli`. **Hours:** dawn: home; morning:
  `place.lane_of_booths`; midday: `spot.old_quarter.beer_house_d`; afternoon:
  `place.quay_market` (days 8, 22) or home; evening: `spot.old_quarter.beer_house_d`;
  night: home.
- **Looks:** handsome, grey at the temples, an `ochre`-fringed shawl worn with care, a
  date-palm walking stick; smiles before he speaks.
- **Voice:** warm, quick, flattering. *"For you, a friend's price."*
- **Wants:** to stay one step ahead of Apil-Ašnan; a buyer for a third thing he owns
  twice.
- **Knows:** (1) that a plot here goes for a third of a shekel a square rod; (2) that
  Halqilum's tablet and Apil-Ašnan's tablet name the same bounds and Ana-Sîn-ēmid
  measured neither; (3) gossip about every buyer in the lanes.
- **Secret:** **invented** — the plot was also pledged, before both sales, to his own
  brother Imgur-Šamaš.
- **Evidence:** **attested** — N:attested_people_of_ur: Sîn-uṣelli son of Gimil-ilim sold
  the same plot to Apil-Ašnan (Si 5) and to Halqilum (Si 7); brother Imgur-Šamaš.
  **Added (invented):** his manner, the pledge, his storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** He offers the protagonist a little house "for nothing".
   *Says:* "Nanna-mansum's son! I sold your father an ox once. A good ox." / "A house
   on the street of Amurrum, empty since the revolt. For you, a friend's price." /
   "I live by trust, mine in others." *Hook:* ask Ana-Sîn-ēmid to measure it before you
   buy; check the deposited tablets at `place.hendursag_chapel`. *Form:* errand to `person.ana_sin_emid`; label "Ask Ana-Sîn-ēmid to measure the plot".
2. **1/XII/Si 10 – 22/III/Si 11.** Apil-Ašnan and Halqilum learn of each other. *Says:*
   "Two men with one tablet each. One plot. That is a matter for scribes." / "Apil-Ašnan
   sends a man to my door every morning." / "I am at the beer house; that is where
   honest men meet." *Hook:* bring the two tablets before the elders
   (`law.oath_dispositive`); he will swear, and so will they.
3. **1/IV/Si 11 – 22/IX/Si 11.** The elders refer the matter to the oath at the god's
   emblem; he does not come. *Says:* "An oath is a dangerous thing for a sick man, and I
   am sick." / "My brother says the plot is his, too. Families!" / "Do not look at me
   like that."
4. **1/X/Si 11 – 22/II/Si 12.** He offers to sell rooms of families going north, on
   commission. *Says:* "Everyone is selling; somebody must arrange it." / "I take
   a tenth. A tenth of nothing is nothing, so I am honest." / "I shall leave when the
   last buyer leaves."

**At the end:** gone one night in month I of year 12, owing his brother, with one
tablet nobody else holds.

### `person.iddin_sin_annum_pi_ningal` — Iddin-Sîn son of Annum-pî-Ningal, seller in the revolt

- **Name:** Iddin-Sîn, "Sîn has given" (*conv.*); always called by his father's name,
  because Etel-pî-Šamaš's son of the same name lives in the lanes. **Sex, age, class:**
  man, about 40; awīlum. **Role:** small landholder who sold his field in the rebel year.
  **Faction:** ward.
- **Kin and ties:** sold land to `person.annum_pi_sin` on 9/XII of the rebel year for six
  shekels; the tablet was written by `person.sin_iribam_scribe` and witnessed by
  `person.apil_ilisu_sin_ituram` and `person.shamash_ili`; a widowed sister lives with
  him.
- **Home:** `spot.old_quarter.house_of_iddin_sin`. **Hours:** dawn: home; morning:
  `place.threshing_floor` (months I–II) or `place.lane_of_booths`; midday: home;
  afternoon: `place.gate_of_nanna` (days 1, 15) or home; evening:
  `place.hendursag_chapel`; night: home.
- **Looks:** tall and anxious, a farmer's hands; `wool-brown` tunic patched at the
  shoulder; a bag with a tablet in it.
- **Voice:** bitter, keeps returning to the price. *"Six shekels. For land that fed my
  father's father."*
- **Wants:** his land back under the king's justice; or at least the price made fair.
- **Knows:** (1) the price he took: six shekels, in the last month of the rebel year,
  when barley stood at three times its price; (2) that men at Nippur talk of buying
  back land sold under duress (`rumour.nippur_redemptions`); (3) that Annum-pî-Sîn's
  land by the street of Amurrum is half his old field.
- **Secret:** **invented** — he sold, he says, under the šandabakkum's pressure; in truth
  he sold to pay a debt to Kunî.
- **Evidence:** **attested** — N:attested_people_of_ur: Iddin-Sîn son of Annum-pî-Ningal
  sold land to Annum-pî-Sîn for 6 shekels (SVJAD 21, 9/XII/RS II a); he is the
  unnamed seller of `job.land_rebel_purchase`. **Added (invented):** his family, his
  grievance and the debt to Kunî.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Peace to you. Do you read? Then read this." /
   "They say the king will look at sales made in the revolt." / "I farm another man's
   land now; my own." *Hook:* `job.land_rebel_purchase`: carry his complaint, or bring
   evidence to `person.abisum`; `law.rebel_date`, `law.edict_si8`.
2. **1/XII/Si 10 – 22/II/Si 11.** Abisum's house hears complaints; he goes. *Says:*
   "The general's men listen with their eyes shut." / "Annum-pî-Sîn's man offers me two
   shekels to be quiet." / "I am not quiet." *Change:* he accepts or refuses (player's
   doing).
3. **1/III/Si 11 – 22/IX/Si 11.** The general's scribes have stopped writing; his case
   lies with the clay. *Says:* "The general's scribes have stopped writing, and my
   complaint is somewhere under their tablets." / "At Nippur they
   buy back land. Here we buy back nothing." / "My sister says, eat and be glad you
   are alive."
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "Land is cheap this winter. Even mine." / "Kunî
   has asked whether I want work." / "I will stay until the land tells me to go."

**At the end:** he stays to the last weeks working the old field for wages, then
follows his sister to her husband's kin at Larsa.

### `person.muzuse` — Muzuše son of Annum-pî-Ištar, the slave seller

- **Name:** Muzuše (hypocoristic; meaning uncertain); called "son of Annum-pî-Ištar".
  **Sex, age, class:** man, about 60; awīlum. **Role:** dealer in household slaves and
  sometimes in cattle; a seal-owner and witness. **Faction:** ward.
- **Kin and ties:** father Annum-pî-Ištar (dead); sold `person.ishtar_muballitat` to
  `person.beli_iddinam` in year 3; his sale was written by `person.sin_iribam_scribe`;
  knows `person.elmesum`, who marks and unmarks the slave's lock; rival of `person.kuni`
  in buying cheap.
- **Home:** `spot.old_quarter.house_of_muzuse`. **Hours:** dawn: home; morning:
  `place.quay_market` (days 1 and 15, when boats bring people to sell) or home;
  midday: `place.cook_shop`; afternoon: `spot.old_quarter.barbers_wall_d` (days 8 and
  22) or home; evening: `place.ninshubur_chapel`; night: home.
- **Looks:** heavy and slow, a wide `madder`-fringed robe, a cylinder seal on a cord
  ("servant of Ninšubur"); small, sharp eyes; a fly-whisk.
- **Voice:** soft, reasonable, a man who never haggles in public. *"A price is a
  promise. Mine are kept."*
- **Wants:** buyers who pay in silver; to be needed as a witness to the slave's price;
  never to be asked where a slave came from.
- **Knows:** (1) the price of a household slave: a woman of thirty, 11 shekels in year 3,
  less now; a girl born in the house, more; (2) that a slave who buys herself free pays
  her price before witnesses, and the tablet of sale is given back or broken; (3) what
  Ištar-muballiṭat cost: he sold her and can swear to it.
- **Secret:** **invented**: Ištar-muballiṭat was "born on the rooftop" of a house he
  bought out in a famine; he wrote her as house-born to raise her price.
- **Evidence:** **attested** — N:attested_people_of_ur: Muzuše son of Annum-pî-Ištar sold
  the slave woman Ištar-muballiṭat to Bēlī-iddinam son of Sîn-ēriš for 11 shekels (YOS 12
  74, Si 3), seal "servant of Ninšubur" (A4:70–71). **invented**: his trade, the famine,
  his storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** He offers the protagonist help "with the household".
   *Says:* "Nanna-mansum's son. A house like yours needs hands. I know where hands can
   be had, honestly." / "After a war there are many people and little bread. Prices
   fall." / "A price is a promise. Mine are kept."
2. **1/XII/Si 10 – 22/III/Si 11.** Ištar-muballiṭat asks what she cost. *Says:* "Bēlī-iddinam's
   woman asked me her price. Women never ask their price unless they mean to pay it." /
   "Eleven shekels, in year 3. I sealed it. I remember every seal." / "Ninšubur keeps
   messages. I keep prices." *Hook:* ask him to witness her price before the elders for
   `person.ishtar_muballitat`.
3. **1/IV/Si 11 – 22/IX/Si 11.** If she pays, he witnesses; he grumbles that freedom is
   bad for prices. *Says:* "She paid. Seven shekels of thread and four from somewhere.
   I did not ask where." / "If every slave bought herself, who would sell?" / "I
   witnessed. A witness is paid. Did you bring my fee?"
4. **1/X/Si 11 – 22/II/Si 12.** Families sell their slaves before they leave; he buys.
   *Says:* "Everyone sells hands before boats. Boats cost by the head." / "I bought two
   men this month for the price of one." / "I am old. I will not go north. Buyers will
   come back; they always do."

**At the end:** he stays, with a house full of people nobody can feed, and sells the
last of them to the barley boats going north.

---

## The house of adoption

### `person.sin_ismeni` — Sîn-išmeni, the adopted son and dealer in shares

- **Name:** Sîn-išmeni, "Sîn heard me" (*conv.*). **Sex, age, class:** man, about 42;
  awīlum. **Role:** a grown man adopted by Ahum and Muhaditum; holds and leases
  prebends of Baba, Nergal and Nin-E-igara and "the journey of Adad of the gate of
  Ninazu"; partner in a divine-emblem tour. **Faction:** temple.
- **Kin and ties:** adopted on 30/III/Si 7 by `person.ahum` and `person.muhaditum`;
  brother Tarībatum (at Larsa; not drawn); adoptive uncle `person.sin_uselli_wa`; his
  adoption witnessed by `person.sin_magir_dublamah`; rents Inbi-ilišu's share
  (`person.inbi_ilisu`); leases to `person.ba_amu`; partner of `person.lipit_eshtar`,
  `person.ba_amu` and `person.sinni` in the emblem tour; lets the upper room of a second
  house in the priests' quarter to `person.silli_amurrum`; dealer with
  `person.uri_liser`; the co-lender "Sîn-išmeanni" with the god Nanna to
  `person.ili_ippalsam` (inferred).
- **Home:** `spot.old_quarter.house_of_sin_ismeni` (his own house, brought into the
  adoption). **Hours:** dawn: home; morning: `place.nanna_great_court` (on his service
  days) or `place.inanna_temple` (with Ba'amu); midday:
  `place.cook_shop`; afternoon: `place.merchants_assembly` (days 8, 22)
  or `spot.clergy_quarter.door_sin_ismeni` (collecting his rent); evening:
  `spot.old_quarter.house_of_ahum_c`; night: home. Days 22 of month XII: all day at home (closing his prebend accounts).
- **Looks:** stout and well-fed, a trimmed brown beard, an inkstained finger, a pouch of
  small tablets at his belt; a fine `wool-cream` robe with a broad `madder` fringe; a
  small bronze emblem of Adad wrapped in a cloth.
- **Voice:** genial and precise, a man of contracts. *"Write it down, seal it, and we are
  brothers."*
- **Wants:** to hold the profitable days and never the dirty ones; to pay his adoptive
  mother exactly as little as the tablet allows; Ahum's house in the end.
- **Knows:** (1) that a year's share of Baba and Nergal rents for 3 shekels (he pays
  Inbi-ilišu that from month I of Si 11), and who else is selling days; (2) that a god's
  emblem taken round the villages brings in gifts, shared among the partners by the
  tablet; (3) the terms of his adoption: barley, six minas of wool and six sila of oil a
  year to his parents, and whoever repudiates the other pays or forfeits.
- **Secret:** **invented** — he has paid Muhaditum's oil and wool short for two years,
  telling her the temple's stores were sealed; if she went to the elders he would lose
  the house, the orchard and the prebends by the tablet's own penalty.
- **Evidence:** **attested** — N:attested_people_of_ur (dossier 10): adopted 30/III/Si 7 by
  Ahum son of Waqar-abušu and Muhaditum, bringing his own house, orchard, slaves and
  prebends; owes a yearly allowance (barley, 6 minas wool, 6 sila oil); he forfeits all
  if he repudiates them, they pay ½ mina if they repudiate him; brother Tarībatum (BIN 2
  75, CDLI P297175); leased Baba–Nergal prebends (Si 8; Inbi-ilišu's receipt, 30/XII/Si
  10, YOS 12 329); leased the journey of Adad to Ba'amu (11/XII/Si 11, YOS 12 354);
  shared the emblem tour (30/XII/Si 11, YOS 12 356). That he is the "Sîn-išmeanni" of
  UET 5 324 is **inferred**. **Added (invented):** his manner, the short payments, the
  second house, his departure.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** Ahum is failing; Sîn-išmeni courts the officials about
   the prebends. *Says:* "Brother! Have you silver idle? Days of Nanna's bread are
   cheap this year." / "They say every prebend will be looked at by Babylon." / "My
   father is dying and my mother counts oil." *Hook:* buy or lease a service day from
   him (`service.witness` for the tablet).
2. **1/XII/Si 10 – 22/I/Si 11.** Ahum dies on 8/XII; on 30/XII he rents Inbi-ilišu's
   Baba–Nergal share for the coming year for 3 shekels. *Says:* "My father went to his
   fate. I poured the water." / "Inbi-ilišu wants three shekels for a year of Baba and
   Nergal. Three! But Baba is generous, so I pay." / "I closed my accounts last night;
   my mother says one jar of oil short." *Change:* pays the funeral offerings for Ahum.
   *Hook:* witness the rent receipt; read the adoption tablet aloud for Muhaditum.
3. **1/II/Si 11 – 22/VI/Si 11.** His mother sends for her oil; he sends half and a story.
   *Says:* "May Nanna keep you, brother." / "The temple's oil is all counted and sealed
   by the Babylonians. My mother does not understand counting." / "I am the most
   dutiful son in Ur. Ask anyone. Ask my tablets." *Hook:* `person.sin_uselli_wa` asks
   the player to read Muhaditum's adoption tablet to her; its penalty clause is her
   lever. *Form:* read aloud, tier 5; favour witness; label "Read Muhaditum's adoption tablet to her".
4. **1/VII/Si 11 – 22/XI/Si 11.** If Muhaditum threatens the elders, he pays in full;
   he plans an emblem tour of Adad with Lipit-Eštar and Ba'amu. *Says:* "Peace on you. You read my mother the tablet; now she has a reader, and I have no peace." (or) "Peace on you.
   My mother has a reader now. Who gave her a reader?" / "The god Adad will go round the
   villages after the sowing, with drums. The villagers give, the god blesses, the
   partners share." / "I am paying my mother. I always pay my mother." *Change:* pays
   Muhaditum in full (if pressed).
5. **1/XII/Si 11 – 22/XII/Si 11.** On 11/XII he leases the journey of Adad to Ba'amu for
   half the proceeds; on 30/XII the partners share the tour's takings. *Says:* "Brother!
   The god came home with a full bag." / "Ba'amu has the journey of Adad for half
   shares. Lipit-Eštar has his share of the tour. I have the tablets. Everybody has
   something." / "I close my accounts on the last day, as always." *Change:* lease and
   share-out sealed. *Hook:* witness the lease to `person.ba_amu`.
6. **1/I/Si 12 – 22/I/Si 12.** With his tablets sealed and his silver in hand, he goes
   north on 22/I "to see about shares at Kiš", and promises to send a boat for his
   mother. *Says:* "Brother, I go north on business. A short business." / "There are
   shares at Kiš going cheap, they say, from the families who came down from Nippur." /
   "My mother will not leave Ahum's floor. I will send a boat, and she will curse the
   boatman." *Change:* leaves for the north (22/I/Si 12).

**At the end:** already gone north on business, with his accounts sealed into the vault
under Ahum's house; the boat he sends for Muhaditum comes in the last weeks.

### `person.muhaditum` — Muhaditum, the adoptive mother

- **Name:** Muhaditum (meaning uncertain; *conv.* "she who renews", tentative). **Sex,
  age, class:** woman, about 62; awīlum. **Role:** mistress of Ahum's house, then its
  widow; hires out its man. **Faction:** ward.
- **Kin and ties:** wife of `person.ahum`; adoptive mother of `person.sin_ismeni`;
  mistress of `person.addu_tayyar`; hires him to `person.uri_liser`; friend of
  `person.ningal_ummi`; remembers the protagonist's mother.
- **Home:** `spot.old_quarter.house_of_ahum_b`. **Hours:** dawn: home; morning:
  `place.lane_of_booths`; midday: home; afternoon: home; evening:
  `place.ninshubur_chapel`; night: home.
- **Looks:** small and upright, white hair in a net, a heavy necklace of carnelian
  beads; `wool-brown` robe with a `madder` fringe; a tally of knotted cord.
- **Voice:** sharp, exact, mocking. *"Six sila of oil. Not five and a promise."*
- **Wants:** her allowance, to the sila; to outlive her adopted son's patience; to be
  buried beside Ahum.
- **Knows:** (1) the adoption's terms and penalties; (2) the price of hiring out a man:
  two sūtu of barley a day at harvest; (3) the story of the protagonist's mother's last
  month: who brought food, who did not.
- **Secret:** **invented** — she would like a reason to repudiate Sîn-išmeni and give the
  house to her own sister's son, and would pay the half mina to do it.
- **Evidence:** **attested** — N:attested_people_of_ur: Muhaditum, wife of Ahum, adopted
  Sîn-išmeni (30/III/Si 7); on 1/I/Si 11 Uri-lišer and Sîn-imnanni hired Addu-tayyār
  "from Muhaditum" at 2 sūtu of barley a day, paid at the quay of Ur. **Added
  (invented):** her temper, her sister's son, her memories.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "You are Ummī-waqrat's boy. She asked for you
   at the end, and I said, he is making silver." / "My husband is dying slowly and
   expensively." / "I count. Somebody in this house must." *Hook:* ask her about the
   mother's last months. *Form:* talk: asking her is talk (ask about); there is nothing to do for her.
2. **1/XII/Si 10 – 22/II/Si 11.** Ahum dies; she hires out Addu-tayyār for the harvest.
   *Says:* "Ahum has gone to his fate. Bāya cooked; the oil was mine." / "I hired our
   man to Uri-lišer myself. Two sūtu a day, at the quay." / "A widow with a hired-out
   man eats." *Change:* widowed (8/XII/Si 10).
3. **1/III/Si 11 – 22/X/Si 11.** She asks the player to witness the oil, sila by sila.
   *Says:* "Sit and watch my son pour oil." / "Five sila and a promise last year." /
   "If he fails, I have a nephew." *Hook:* witness the allowance (`service.witness`);
   or tell Sîn-išmeni what she plans.
4. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "My sister's son is going north. Let him." /
   "Ahum lies under my floor. I am not leaving him." / "Old women do not travel, they
   are carried."

**At the end:** she stays as long as she can; in the last weeks the boat Sîn-išmeni sends
from Kiš carries her north, protesting, with Addu-tayyār carrying her chest.

### `person.ahum` — Ahum son of Waqar-abušu, the dying father

- **Name:** Ahum, "the brother" (*conv.*). **Sex, age, class:** man, about 70; awīlum.
  **Role:** an old landholder, bedridden. **Faction:** ward.
- **Kin and ties:** husband of `person.muhaditum`; adoptive father of
  `person.sin_ismeni`; master of `person.addu_tayyar`; bought a flood-field from the
  brothers Imgur-Ištar and Atanah-ilī; friend of the protagonist's father.
- **Home:** `spot.old_quarter.house_of_ahum`. **Hours:** dawn: home; morning: home;
  midday: home (Addu-tayyār carries him to the door to sit in the sun); afternoon:
  home; evening: home; night: home.
- **Looks:** wasted, long white beard, wrapped in `wool-cream` blankets on a bed-frame
  carried out by Addu-tayyār.
- **Voice:** slow, wandering, suddenly lucid. *"Nanna-mansum came by yesterday. No —
  years ago."*
- **Wants:** to die at home; to see the flood-field once more; for Addu-tayyār to be
  freed.
- **Knows:** (1) that Imgur-Ištar and Atanah-ilī sold him their flood-field and
  Atanah-ilī cried; (2) that the protagonist's father once stood surety for him; (3)
  that he promised Addu-tayyār freedom aloud, before no witnesses.
- **Secret:** **invented** — the promise to Addu-tayyār; he never wrote it.
- **Evidence:** **attested** — N:attested_people_of_ur: Ahum son of Waqar-abušu, adopter of
  Sîn-išmeni (30/III/Si 7); bought a flood-field from Imgur-Ištar and Atanah-ilī; last
  attested in year 1 of Iluni. **Added (invented):** his illness, death in month XII Si
  10, the promise.

**Storyline**

1. **1/VIII/Si 10 – 22/VIII/Si 10.** *Says:* "Who is it? Nanna-mansum's boy. Come closer;
   my eyes are in the vault already." / "Is the wall down? I saw it go up." / "I am
   leaving soon. Not today."
2. **1/IX/Si 10 – 22/IX/Si 10.** He asks to be carried to see the flood-field. *Says:*
   "Carry me to the field. Addu-tayyār has a back like an ox." / "Atanah-ilī cried when
   he sold it. He farms it now, for us. Men cry and then they farm." / "Muhaditum counts
   the oil. My son counts the days."
3. **1/X/Si 10 – 22/XI/Si 10.** He asks the player to witness that Addu-tayyār is to go
   free. *Says:* "Bring a scribe. Bring two men. I have a thing to say." / "My son will
   say I was wandering." / "I was not wandering." *Hook:* fetch `person.sin_iribam_scribe`
   and two witnesses before he dies (`service.scribe_tablet`, `service.witness`).
4. **1/XII/Si 10 – 8/XII/Si 10.** His last days; he dies on 8/XII. *Says:* "Is the scribe
   come? Is it day?" / "Muhaditum, do not let the boy sell the field." / "Tell
   Addu-tayyār he carried me well." *Change:* death (`event.funeral`); Muhaditum is widowed;
   Addu-tayyār is free by tablet if the scribe and witnesses came in time.

**At the end:** already dead; buried in the vault under his house.

### `person.addu_tayyar` — Addu-tayyār, the man of Ahum's house

- **Name:** Addu-tayyār, "Addu is merciful" (N:attested_people_of_ur gloss). **Sex, age,
  class:** man, about 26; his status is disputed: a slave of the house, or a free
  dependant fostered in it. The tablet of hire does not say. **Role:** carries for
  Ahum's household and for hire at the quay; from 1/I/Si 11 hired out by tablet to two
  masters for barley paid daily at the quay. **Faction:** none.
- **Kin and ties:** belongs to (or serves) `person.ahum` and `person.muhaditum`; hired to
  `person.uri_liser` and `person.sin_imnanni`; witness to his hire `person.damiq_ea`;
  works beside `person.beja` on the barges; sweet on `person.iltani`.
- **Home:** `spot.old_quarter.house_of_ahum_c`; sleeps at `place.quay_storehouse` on
  loading nights. **Hours:** dawn: `spot.old_quarter.five_ways_well_c` (water; from 1/I/Si
  11 `place.boat_landing`); morning: `place.quay_market` (carrying for hire; from
  1/I/Si 11 `place.boat_landing`); midday: home (carrying Ahum out, until XII Si 10;
  from 1/I/Si 11 `place.quay_storehouse`); afternoon: `place.boat_landing`; evening:
  `spot.karum.storehouse_steps` (pay); night:
  home.
- **Looks:** tall and broad, shaved head with no hair-lock, a gap in his front teeth; a
  short `wool-brown` tunic tucked up, a carrier's pad of `reed-dry` on his head and a
  leather tumpline over one shoulder.
- **Voice:** cheerful, polite to everyone, careful never to say whose he is. *"I belong
  to the house. The house belongs to the gods. So."*
- **Wants:** to be paid his barley into his own hand; the old man's promise written; to
  marry the potter's girl; to know for certain what he is.
- **Knows:** (1) a day's hire is 2 sūtu (20 sila) of barley at the quay, or 6 grains; a
  porter for a day the same, and Sîn-imnanni pays at the storehouse steps at evening, by
  the small measure; (2) that Muhaditum keeps the old tablet of her household in a jar
  under the stair, and would sell him to pay the half mina if it came to that; (3) that
  the potter's daughter has no dowry.
- **Secret:** **invented** — he does not know whether he is Muhaditum's slave or a free man
  fostered in her house; Ahum promised him freedom aloud, before no witnesses; and he has
  kept back a little from each day's barley for two years to pay a scribe to read the
  old tablet.
- **Evidence:** **attested** — N:attested_people_of_ur (dossier 11; table 6): Addu-tayyār
  hired "from Muhaditum" by Sîn-imnanni and Uri-lišer at 2 sūtu of barley a day, paid
  at the quay of Ur, Damiq-Ea witnessing (YOS 12 333, CDLI P306500, 1/I/Si 11); whether
  he was slave or free son is not stated. **Added (invented):** everything else.

**Storyline**

1. **1/VIII/Si 10 – 1/XII/Si 10.** He carries water and old men at home and loads for hire
   at the quay, bringing the grains to Muhaditum. *Says:* "Mind the jar, merchant. Need a
   load carried? Six grains, anywhere in the kārum." / "The old man is saying things
   about me. Good things. In front of nobody." / "I carry. My lady takes what I earn.
   That is how the house is." *Hook:* bring witnesses for Ahum's promise (see
   `person.ahum`); hire him (`service.porter_day`).
2. **8/XII/Si 10 – 22/III/Si 11.** Ahum dead; on 1/I he is hired out by a tablet to two
   masters at 2 sūtu a day for the harvest barges. *Says:* "I am on a tablet now! Two
   masters, barley every evening." / "The old man's word is in the vault with him. Damiq-Ea
   witnessed the hire; he says I am a man with a contract." / "I am the same, only
   hungrier." *Change:* hired out (1/I/Si 11). *Hook:* stand second witness to the hire
   at `place.quay_storehouse` on 1/I.
3. **1/IV/Si 11 – 22/VII/Si 11.** Muhaditum's nephew collects half his barley at the
   steps each evening; he courts Iltani and asks whether a scribe can read an old
   tablet without its owner. *Says:* "Health. Is it true a scribe reads anything you put
   in front of him?" / "The potter wants a husband with a roof. I have a mistress's
   roof." / "I have saved sixty sila. What does a scribe charge to read?" *Hook:* pay
   `service.scribe_reading` for him, or persuade Muhaditum to have the tablet read;
   argue his freedom before the elders (`law.oath_dispositive`).
4. **1/VIII/Si 11 – 22/XII/Si 11.** The barges go north full of household goods;
   Sîn-imnanni pays less often. *Says:* "Carry this, carry that, north, north. Who is
   going north?" / "Sîn-imnanni says the barley is short until the sowing is done." /
   "I asked my lady. She said: 'You are my son, why do you need a tablet?'"
5. **1/I/Si 12 – 22/II/Si 12.** The year-12 harvest comes down; families sell men before
   rooms. *Says:* "Another harvest, praise Addu." / "If they go north, I go north with
   them, on my back." / "I would like to choose my road once."

**At the end:** if a tablet freed him, he marries Iltani and poles a barge north with her
family; if not, he carries Muhaditum's chest onto the boat for Kiš as her man, and
nobody writes down which he is.

---

## Brothers and houses

### `person.sep_sin_balitum` — Šēp-Sîn son of Baliṭum, the eldest

- **Name:** Šēp-Sîn, "foot of Sîn" (*conv.*). **Sex, age, class:** man, about 32;
  awīlum. **Role:** eldest of Baliṭum's three sons, keeper of the paternal house.
  **Faction:** ward.
- **Kin and ties:** brothers `person.sin_asared` (sleeps in the date grove, where he works) and
  `person.itti_sin_milki`; their father Baliṭum died about Si 9; the three sold the
  father's four-iku orchard plot to `person.apil_ashnan`; their seals call them
  "servant of Lal"; neighbours Imgur-Zababa and Rabût-Sîn.
- **Home:** `spot.old_quarter.house_of_balitum`. **Hours:** dawn: home; morning:
  `place.lane_of_booths` (he sells dates); midday: home; afternoon:
  `place.temple_date_grove` (VI–VIII) or `place.lane_of_booths`; evening: home; night:
  home.
- **Looks:** serious, early grey, his father's seal at his neck; `wool-brown` tunic;
  a basket of dates.
- **Voice:** formal, the head of a house. *"In our father's house we do not sell to
  strangers."*
- **Wants:** to keep the house whole; to buy back the orchard; his youngest brother to
  stay.
- **Knows:** (1) that they sold the orchard for nine shekels in the rebel year, to pay
  their father's funeral and debts; (2) the house of Baliṭum is divided by the
  partition tablet: the eldest a double share; (3) that Apil-Ašnan bought the widow
  Ālītum's sweeping share two weeks before.
- **Secret:** **inferred** — he took the double share by the custom of the eldest; his
  youngest brother calls it theft.
- **Evidence:** **attested** — N:attested_people_of_ur (A4:74): Šēp-Sîn, Sîn-ašarēd and
  Itti-Sîn-milki, sons of Baliṭum, sold their father's 4-iku plot to Apil-Ašnan for 9
  shekels (MAH 15899, 10/XII/RS II a), perhaps for debts; witnesses included Šamaš-ilī
  the seal-cutter and Apil-ilišu; seals "servant of Lal". **Added (inferred** from
  Nippur House I, Stone**):** the division of the house with a double share, and a son
  selling his share cheap to an outsider. **Added (invented):** the rest.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Peace. Your father bought dates from mine." /
   "Apil-Ašnan says the orchard bears this year. Our orchard." / "I keep the house.
   That is all an eldest does." *Hook:* buy his dates (`good.dates`). *Form:* trade sells 10 `good.dates` at market.
2. **1/XII/Si 10 – 22/IV/Si 11.** Itti-Sîn-milki wants his share in silver. *Says:* "My
   brother wants to sell his rooms to a quay man." / "In our father's house we do not
   sell to strangers." / "I will buy him out if I can find the silver." *Hook:* lend
   him the silver to buy his brother's share (a tablet of sale, `service.scribe_tablet`).
3. **1/V/Si 11 – 22/X/Si 11.** The house is whole, or split with a stranger in it.
   *Says:* "A stranger's sandals are at my brother's door." (or) "My brother eats at my
   table and owes me." / "Rabût-Sîn next door has his son married." / "I sell dates."
4. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "Sîn-ašarēd says Larsa has work after the year
   turns: come, he says." / "Our father is under the floor." / "I stay with him."

**At the end:** he stays to the last, buries the partition and sale tablets in the
vault beside his father, and then goes to his brother at Larsa.

### `person.itti_sin_milki` — Itti-Sîn-milki son of Baliṭum, the youngest

- **Name:** Itti-Sîn-milki, "with Sîn is (my) counsel" (N:attested_people_of_ur gloss).
  **Sex, age, class:** man, about 22; awīlum. **Role:** youngest of Baliṭum's three
  sons; a boat hand at the quay. **Faction:** none.
- **Kin and ties:** brothers `person.sep_sin_balitum` (the eldest) and
  `person.sin_asared`; their father Baliṭum died about Si 9; the three sold the father's
  orchard plot to `person.apil_ashnan`; poles for `person.beja`; served in the rebel's
  levy with `person.imgur_ishtar`; would sell his rooms to the quay barge-master
  `person.sin_imnanni`; drinks at `person.lamassi`'s; owes `person.lustasim_ili` a
  favour.
- **Home:** `spot.old_quarter.house_of_balitum_b`. **Hours:** dawn: home; morning:
  `place.quay_market`; midday: `place.boat_landing`; afternoon: `spot.karum.towpath_b`;
  evening: `spot.old_quarter.beer_house_i`; night: home.
- **Looks:** small and lanky, sun-dark, a limp from the levy; a reed hat and a
  boatman's pole; `reed-dry` kilt; a seal of Lal on a cord that he fingers when he
  talks.
- **Voice:** restless, mocking, then suddenly quiet. *"A third of a ruin is still a
  ruin. I sealed it; it was my seal."*
- **Wants:** silver now; a boat of his own; out of his brother's house; his brother to
  stop the lawsuit.
- **Knows:** (1) the price a quay buyer offers for a room: under half what the surveyor
  would call it; (2) the boatmen's talk of the road north, and what a family pays for a
  place on a boat; (3) that men from the rebel's levy are back, cutting reeds and
  working the fields, and keep apart.
- **Secret:** **invented** — the orchard was not sold only for the funeral: five of the
  nine shekels bought him out of the rebel's levy, and nobody forced the brothers; he
  will tell it to anyone who promises not to tell Sîn-ašarēd he told. He has also taken
  earnest silver from the quay buyer for his rooms.
- **Evidence:** **attested** — N:attested_people_of_ur (table 1c; tree i; A4:68–70):
  Itti-Sîn-milki son of Baliṭum, seller with his brothers Šēp-Sîn and Sîn-ašarēd of their
  late father's 4-iku plot to Apil-Ašnan for 9 shekels (MAH 15899, 10/XII/RS II a), seal
  "servant of Lal". **Inferred** (Nippur House I, Stone, where one son sold his share
  cheap to an outsider in 1738): the cheap sale of rooms. **Added (invented):** his boat
  work, the levy, the earnest silver.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** He poles for hire and keeps out of his eldest
   brother's way. *Says:* "Merchant! Need a boat hand? I know every bar between here and
   Larsa." / "My brother keeps our father's house like a shrine, and the other one wants
   the orchard back from a sweeper of Nanna." / "I want to go somewhere where nobody knew
   my father."
2. **1/XII/Si 10 – 22/IV/Si 11.** Sîn-ašarēd takes the orchard sale to the gate of Nanna;
   Itti-Sîn-milki offers his share of the rooms to the quay buyer. *Says:* "Can I tell
   you something? Not to my brother." / "A man from the quay will give me barley for my
   rooms. Barley I can eat. My eldest brother says strangers. A stranger pays." / "We sold
   the orchard to buy me out of the rebel's army. I do not want to lie at the gate."
   *Change:* he sells his rooms, or is bought out by Šēp-Sîn. *Hook:* outbid the quay
   buyer, or tell Šēp-Sîn; the truth of the sale settles the brothers' lawsuit
   (`law.rebel_date`). *Form:* errand to `person.sep_sin_balitum`; label "Tell Šēp-Sîn how the sale was made".
3. **1/V/Si 11 – 22/X/Si 11.** The suit is dropped; the river is low. *Says:* "I have a
   boat share now, a little one." (or) "My brother bought me out. I am his debtor." /
   "The river is low; the boats sit. Old soldiers in the reeds; I keep away." / "I drink
   less. I have less."
4. **1/XI/Si 11 – 22/II/Si 12.** Families pay well for boatmen going north. *Says:* "The
   boats north carry families. Families pay well." / "I took a woman and her loom to
   Larsa last month. She cried at the bridge." / "Come with me when you go. I know the
   bars."

**At the end:** he leaves earliest of the three, in month I of Si 12, poling families
north for silver.

### `person.nur_kabta` — Nūr-Kabta son of Nanna-imah

- **Name:** Nūr-Kabta, "light of Kabta" (*conv.*). **Sex, age, class:** man, about 66;
  awīlum. **Role:** owner of half of his father's house. **Faction:** ward.
- **Kin and ties:** brother `person.inanna_dingirmu` (the other half); they sold a room
  between them (Si 1), let the house to Išgum-Addu (Si 5), and signed a party-wall
  agreement (Si 7); friend of `person.imgur_sin`; neighbour of `person.ahu_waqar`.
- **Home:** `spot.old_quarter.house_of_nur_kabta`. **Hours:** dawn: home; morning:
  `spot.old_quarter.five_ways_g`; midday: home; afternoon: `spot.old_quarter.chapel_steps_b`;
  evening: home; night: home.
- **Looks:** large and slow, a fringed `wool-brown` cloak, a clay tablet case under his
  arm (the party-wall agreement); a white beard he strokes.
- **Voice:** heavy, injured dignity. *"The tablet of year seven. Read it."*
- **Wants:** his brother to pay for the wall; the last word.
- **Knows:** (1) the rent Išgum-Addu paid: a third of a shekel and fifteen grains a
  year; (2) the party wall's terms: each brother to mend his own side; (3) that
  Inanna-dingirmu's son is at Larsa and writes that Larsa is quiet.
- **Secret:** **invented** — he dug a storage pit against the party wall in year 9;
  it is why the wall fell.
- **Evidence:** **attested** — N:attested_people_of_ur: Nūr-Kabta and Inanna-dingirmu,
  sons of Nanna-imah: a room of the paternal house sold between them (Si 1); the house
  let to Išgum-Addu (Si 5) for ⅓ shekel 15 grains a year; a party-wall agreement (Si 7).
  **Added (invented):** the wall's fall, the pit and the quarrel.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Peace. You are Nanna-mansum's boy. He
   witnessed our wall." / "My brother's roof leans on my wall." / "I am old and right."
2. **1/XII/Si 10 – 22/II/Si 11.** The rains bring the party wall down (`event.wall_collapse`,
   15/XII/Si 10). *Says:* "My wall is in my brother's court." / "He says it is his wall
   in my court." / "I have not spoken to him for eight days." *Hook:* fetch
   `person.ana_sin_emid` to measure; read the year-7 tablet aloud. *Form:* read aloud, tier 5; favour warning; label "Read the year-7 tablet aloud".
3. **1/III/Si 11 – 22/VII/Si 11.** The elders hear them. *Says:* "The surveyor says a
   hand into my brother's side. A hand!" / "Who pays the brickmaker? The wall." /
   "Brothers are a punishment from the gods for having parents." *Hook:* settle the
   quarrel; whoever is made to pay, the other sulks; reveal the pit, and Nūr-Kabta pays.
4. **1/VIII/Si 11 – 22/II/Si 12.** The new wall; the brothers reconcile, slowly. *Says:*
   "The wall is up. A good wall. Of baked brick at the foot." / "My brother sent me
   dates." / "We are two old men with one wall. We will stay with it."

**At the end:** both brothers stay as long as anyone and leave on the same day, by the
same boat, still arguing about who paid more for the wall.

### `person.inanna_dingirmu` — Inanna-dingirmu son of Nanna-imah

- **Name:** Inanna-dingirmu, "Inanna is my god" (Sumerian, *conv.*). **Sex, age, class:**
  man, about 63; awīlum. **Role:** owner of the other half of the paternal house.
  **Faction:** ward.
- **Kin and ties:** brother `person.nur_kabta`; a son at Larsa; a wife who calls
  Nūr-Kabta "the ox"; friend of `person.elmesum`.
- **Home:** `spot.old_quarter.house_of_inanna_dingirmu`. **Hours:** dawn: home; morning:
  `spot.old_quarter.barbers_wall_c`; midday: home; afternoon: `place.lane_of_booths`;
  evening: `place.ninshubur_chapel`; night: home.
- **Looks:** thin and quick where his brother is slow, a reed fan, a `wool-cream` robe
  with an `ochre` fringe, hair oiled and curled by the barber.
- **Voice:** quick, sarcastic. *"My brother remembers the tablet he wants to
  remember."*
- **Wants:** his brother to admit the pit; his son home from Larsa; the barber's
  gossip.
- **Knows:** (1) that his brother dug a pit against the wall (he suspects, does not
  know); (2) the barber's news; (3) that his son writes from Larsa that Larsa is quiet.
- **Secret:** **invented** — he let his half to a soldier of the rebel's garrison in the
  revolt, `person.yaskur_el`, and kept the rent from his brother.
- **Evidence:** **attested** — as Nūr-Kabta. **Added (invented):** the rest.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Ah, the son of Nanna-mansum. The barber
   told me first." / "My brother is building himself a grievance." / "I am perfectly
   well, thank you, which is more than the wall."
2. **1/XII/Si 10 – 22/II/Si 11.** *Says:* "The wall fell into my court. Ask my brother
   why." / "His pit, my wall." / "My wife says, sell the house and go to our son." *Hook:*
   carry messages between the brothers, who will not speak. *Form:* errand to `person.nur_kabta`; label "Carry word between the brothers".
3. **1/III/Si 11 – 22/VII/Si 11.** *Says:* "The surveyor is a friend of my brother's." /
   "The elders say we share the cost. Share!" / "I will pay my half when he pays his
   rent share from the revolt — no, forget I said that." *Hook:* the rent he kept
   during the revolt; tell Nūr-Kabta or keep it. *Form:* report to the ward.
4. **1/VIII/Si 11 – 22/II/Si 12.** *Says:* "A new wall. I put my hand on it every
   morning." / "My son says Larsa is full of people from Ur." / "We will go together;
   he cannot find the boat alone."

**At the end:** leaves with his brother, the same day, the same boat.

---

## Craftsmen of the lanes

### `person.ahu_waqar` — Ahu-waqar, the fuller

- **Name:** Ahu-waqar, "the brother is precious" (*conv.*). **Sex, age, class:** man,
  about 45; muškēnum. **Role:** fuller: washes, beats and bleaches cloth in a vat of
  lye and urine at the end of the Lane of Ninšubur. **Faction:** ward.
- **Kin and ties:** wife dead, two sons tread the vat; neighbours `person.nur_kabta` and
  `person.inanna_dingirmu` complain of the smell; paid four sūtu to
  `person.nabi_shamash`; washes cloth for `person.iddin_nanaya` and `person.handatum`.
- **Home:** `spot.old_quarter.fullers_vat`. **Hours:** dawn: `spot.old_quarter.five_ways_well_d`
  (water); morning: `spot.old_quarter.fullers_vat`; midday: `spot.old_quarter.fullers_vat`;
  afternoon: `spot.old_quarter.fullers_vat`; evening: `spot.old_quarter.beer_house_e`;
  night: home.
- **Looks:** bare-legged, legs stained grey to the knee, a wooden beater; a wet
  `wool-cream` loincloth; smells.
- **Voice:** loud, cheerful, crude. *"Everyone's dirt comes to me in the end."*
- **Wants:** a vat that does not leak; customers who pay in barley before they collect;
  one of his sons to learn letters.
- **Knows:** (1) the price of fulling: about a tenth of the cloth's value; (2) whose
  robes come to him and what is on them: wine, mud, blood; (3) that the slave woman of
  Bēlī-iddinam brings her master's wash and lingers to ask about the barber.
- **Secret:** **invented** — in month VI of year 10 he washed blood out of a rebel
  officer's fringed robe for silver, and still has the ring that came with it.
- **Evidence:** **attested** — N:attested_people_of_ur (UET 5 485, 29/I/Si 11): Ahu-waqar
  the fuller (TÚG.DU₈ / ašlākum) gave four sūtu of barley, the smallest share. **Added
  (invented):** his vat, sons, hours and the robe.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "Hold your nose and come closer, merchant." /
   "Soldiers' cloaks, soldiers' cloaks. The Babylonians are dirty." / "I tread, I beat,
   I sing. The vat does not mind my voice." *Hook:* have your travel-worn tunic fulled
   (a few grains); he tells you what he has washed. *Form:* give 3 grains; as payment; favour warning; label "Have your tunic fulled".
2. **1/XI/Si 10 – 22/XII/Si 10.** Short of barley for the ward. *Says:* "The vat drank my
   barley." / "Nabi-Šamaš counts like a jackal." / "My sons eat; the ward waits." *Hook:*
   lend him the four sūtu (see `person.nabi_shamash` beat 2). *Form:* loan 180 grains.
3. **1/I/Si 11 – 22/VI/Si 11.** Nūr-Kabta and Inanna-dingirmu take him to the elders for
   the smell. *Says:* "Two old brothers who cannot agree about a wall agree about my
   vat." / "Every fuller in Ur smells. That is how you know he is a fuller." / "I pay
   my four sūtu like a citizen." *Hook:* speak for him, or for the brothers. *Form:* vouch at the elders.
4. **1/VII/Si 11 – 22/XI/Si 11.** A Babylonian officer's man asks about a ring. *Says:*
   "A soldier asked if I had found any rings in my vat." / "I find buttons, beads,
   lice." / "I have nothing to hide but the smell." *Hook:* he asks the player to sell
   the ring far from Ur (`good.carnelian` price for the stone), or give it up. *Form:* talk: a market far from Ur is not in the game.
5. **1/XII/Si 11 – 22/II/Si 12.** *Says:* "Less cloth this month. People take their dirt
   with them." / "My vat stays. Who would steal it?" / "Wherever people wear cloth, a
   fuller eats."

**At the end:** he leaves with his sons in the last weeks, the vat left full by the
lane's end.

### `person.uselli_ashgab` — Uṣelli, the leatherworker

- **Name:** Uṣelli, short for a name like Sîn-uṣelli, "(the god) brought (him) out"
  (*conv.*); called "Uṣelli of the hides" to tell him from Sîn-uṣelli son of Gimil-ilim.
  **Sex, age, class:** man, about 38; muškēnum. **Role:** leatherworker
  (AŠGAB): sandals, water-skins, bags, shield covers. **Faction:** ward.
- **Kin and ties:** wife and a baby; sells shield-covers and sandals to the garrison of
  `person.ipiq_marduk`; buys hides from the quay butchers; supplier of
  `person.lustasim_ili`'s sandals.
- **Home:** `spot.old_quarter.house_of_uselli`. **Hours:** dawn: home; morning:
  `spot.old_quarter.leather_booth`; midday: `spot.old_quarter.leather_booth`; afternoon:
  `spot.old_quarter.leather_booth`; evening: `place.cook_shop`; night: home. Days 8 and 22: morning at `place.quay_market` (buying hides).
- **Looks:** compact and muscular, an awl and a curved knife at his belt, a bundle of
  sandals on a thong; `wool-brown` apron of leather over a `reed-dry` tunic.
- **Voice:** practical, talks about feet. *"A man is his feet. Look at a man's feet."*
- **Wants:** the garrison to pay what it owes; a bigger booth; his baby to live.
- **Knows:** (1) the price of sandals: thirty grains, and a water-skin twice that;
  (2) that the garrison owes him for forty shield covers and pays in promises;
  (3) that soldiers talk while they wait for sandals, and what they say about pay.
- **Secret:** **invented** — he sold a garrison officer's stolen hides back to the
  garrison, at full price.
- **Evidence:** **attested** — N:attested_people_of_ur (UET 5 485): Uṣelli the leatherworker
  gave one barig of barley. **Added (invented):** everything else.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Your sandals are from Larsa. I can tell from
   the knot." / "The garrison wants forty shield covers before the month ends." / "I
   cut, I stitch, I wait to be paid." *Hook:* sell him hides or buy sandals for the
   household. *Form:* trade sells 1 `item.sandals` at market.
2. **1/XII/Si 10 – 22/III/Si 11.** His baby falls ill with the winter (`event.child_fever`).
   *Says:* "My son is hot and does not drink." / "The midwife says wait; the healer says
   pay." / "I cannot cut straight." *Hook:* pay a healer (`service.healer_asu`) or bring
   `person.ningal_ummi`.
3. **1/IV/Si 11 – 22/VIII/Si 11.** The soldiers are unpaid and so is he. *Says:* "The
   soldiers have not been paid, so I have not been paid." / "They say Babylon is short
   of silver. Babylon!" / "I work for clay promises." *Hook:* buy his garrison tallies
   at a discount and collect them yourself (`rumour.soldiers_unpaid`). *Form:* talk: soldiers' tallies are not debts the credit system holds.
4. **1/IX/Si 11 – 22/II/Si 12.** *Says:* "Sandals sell well. People are walking
   somewhere." / "Water-skins: three this week, all to families." / "I follow the
   feet."

**At the end:** he leaves in month XII of year 11, his booth bare, on foot behind the
people he shod.

### `person.elmesum` — Elmešum, the barber

- **Name:** Elmešum (meaning uncertain; *conv.*). **Sex, age, class:** man, about 50;
  awīlum. **Role:** barber (ŠU.I) of the Five Ways: shaves, cuts, lets blood, and marks
  and unmarks the slave's lock. **Faction:** ward.
- **Kin and ties:** master of the apprentice `person.la_pishtum`; once hired his man
  `person.belanum` to the temple's administrator of year 7; paid one barig to `person.nabi_shamash`; friend of
  `person.inanna_dingirmu`; shaves `person.eriba_sin` and `person.kuni`.
- **Home:** `spot.old_quarter.house_of_elmesum`. **Hours:** dawn: home; morning:
  `spot.old_quarter.barbers_wall`; midday: `spot.old_quarter.barbers_wall`; afternoon:
  `spot.old_quarter.barbers_wall`; evening: `spot.old_quarter.beer_house_g`; night: home.
  Days 1 and 15: morning at `place.nanna_great_court` (shaving in the precinct).
- **Looks:** plump, clean-shaven head and oiled beard, a copper razor on a cord, a
  bowl of water and a stool carried by La-pištum; `wool-cream` robe with a `madder`
  fringe.
- **Voice:** a talker who never seems to listen and hears everything. *"Head still,
  friend. Heads that move lose ears."*
- **Wants:** a shop with a roof; precinct custom; the news before anyone else.
- **Knows:** (1) the law: a barber who shaves off a slave's mark without the owner's
  leave loses his hand, and one tricked into it swears his ignorance; (2) all the
  gossip of the lanes; (3) the price of a shave: a grain or a loaf, and of bleeding
  more.
- **Secret:** **inferred** — Bēlānum, whom he hired out in year 7, was his slave and ran
  away in the revolt; Elmešum let the šatammum believe he was free.
- **Evidence:** **attested** — N:attested_people_of_ur (UET 5 242, 10/IV/Si 7; UET 5 485,
  Si 11): Elmešum hired out Bēlānum to the šatammum Apil-Šamaš; a barber Elmešum gave
  one barig of barley (homonyms possible). **Inferred:** the slave-lock law (LH §226–227)
  and a barber as an agent of status (AbB 11 100, Sippar letter of the barber
  La-pištum; OPP 11). **Added (invented):** his shop, the runaway, his gossip.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "Sit, sit. A man home from the road needs a
   shave before his own mother would know him — may she rest." / "The general's scribe
   has his head shaved like a priest, and his beard like a soldier." / "I am busy; all
   of Ur wants its hair cut after a war." *Hook:* a shave (a loaf) buys the week's gossip. *Form:* give `item.bread`; as payment; favour warning; label "Pay a loaf for a shave".
2. **1/XI/Si 10 – 22/II/Si 11.** Bēlī-iddinam's slave woman asks La-pištum, not him, about
   her lock. *Says:* "My boy is asked questions he should not answer." / "Slave women
   ask about hair. It is never about hair." / "I have one hand per arm and I like it."
   *Hook:* warn him, or help `person.ishtar_muballitat` through him.
3. **1/III/Si 11 – 22/VIII/Si 11.** Bēlānum is seen at the quay. *Says:* "A man I knew
   is unloading boats. He has his hair grown long." / "Sîn-rēmēni's man asked about
   him." / "I know many men." *Hook:* tell the administrator `person.nidnat_sin` or
   keep silent; bring `person.belanum` in under `law.lh_16`, or let him buy himself.
4. **1/IX/Si 11 – 22/II/Si 12.** *Says:* "Fewer heads every month. People cut their own
   hair on the road." / "They say the Sealand is moving." / "A barber goes where the
   beards are."

**At the end:** he leaves in month I of year 12 with his razor and La-pištum, for
Larsa, where he has a cousin with a shop.

### `person.la_pishtum` — La-pištum, the barber's apprentice

- **Name:** La-pištum, "the impudent one" (*conv.*, nickname type). **Sex, age, class:**
  boy, about 14; muškēnum. **Role:** apprentice to the barber. **Faction:** none.
- **Kin and ties:** apprenticed by his widowed mother to `person.elmesum`; friend of
  `person.ipqatum` and `person.pirhum`; adores `person.ishtar_muballitat` from a
  distance.
- **Home:** `spot.old_quarter.house_of_elmesum_b` (sleeps on the roof). **Hours:** dawn:
  `spot.old_quarter.five_ways_well_g` (water); morning: `spot.old_quarter.barbers_wall_b`; midday: `spot.old_quarter.barbers_wall_b`; afternoon: `spot.old_quarter.barbers_wall_b`; evening: `spot.old_quarter.blind_lane_b`; night: home.
- **Looks:** skinny, cropped hair, a stool and a water-bowl, a `reed-dry` tunic too
  short for him; a scab on each knuckle.
- **Voice:** cheeky, quick. *"Master says I talk too much. Master talks more."*
- **Wants:** his own razor; to be thought a man; to do something brave.
- **Knows:** (1) which men dye their beards; (2) that the slave woman wants her lock
  cut; (3) where the street children sleep in winter.
- **Secret:** **invented** — he has practised the razor on Ipqatum and Pirhum and two
  dogs, and wants to try a slave's lock.
- **Evidence:** **invented** person; the name type is from N:ordinary_lives_and_names
  (La-pištum, a barber at Sippar, AbB 11 100). Apprenticeship terms (LH §§188–189) are
  attested in law.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "Shave? Master is free, almost." / "Soldiers'
   hair has lice the size of barley." / "I am learning. I can cut a straight line on a
   melon."
2. **1/XI/Si 10 – 22/II/Si 11.** Ištar-muballiṭat asks him to cut her lock. *Says:* "Can
   I ask you something, merchant? About what is right." / "Someone wants me to do a
   thing that the master says loses hands." / "I am brave. Mostly." *Hook:* advise him;
   if he cuts it, `person.beli_iddinam` takes the barber before the elders.
3. **1/III/Si 11 – 22/IX/Si 11.** *Says:* "I shaved a man alone today. He gave me two
   grains." / "The master's man from long ago is at the quay." / "I want a razor of my
   own. Ninety grains, the coppersmith says." *Hook:* buy him a copper razor
   (`good.copper`; the coppersmith's knife price). *Form:* bring 1 `item.copper_knife`; favour door; label "Buy him a copper razor".
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "We are going to Larsa. Master's cousin has a
   shop with a roof." / "Ipqatum wants to come with me." / "I will be a barber at Larsa, with a copper razor of my own!" (or) "I will be a barber at
   Larsa!"

**At the end:** leaves with Elmešum; begs to bring Ipqatum, and is refused, or not.

### `person.baya` — Bāya, the cook

- **Name:** Bāya, a short name (*conv.*). **Sex, age, class:** man, about 45; muškēnum.
  **Role:** cook (MUHALDIM) who cooks for feasts, funerals and weddings in the houses of
  the lanes. **Faction:** ward.
- **Kin and ties:** a widower with a married daughter; envies `person.ummi_tabat` and her
  shop; cooked the protagonist's mother's funeral meal; paid one barig to
  `person.nabi_shamash`; cooks the funerals of `person.ahum` and Nabi-Šamaš's wife.
- **Home:** `spot.old_quarter.house_of_baya`. **Hours:** dawn: `place.quay_market`;
  morning: home (cooking); midday: wherever there is a feast, or `place.cook_shop`
  (watching); afternoon: home; evening: the house of the day's feast or funeral, else
  `spot.old_quarter.beer_house_f`; night: home.
- **Looks:** big belly and burnt forearms, a ladle hung at his belt, a pot carried on a
  pad on his head; `wool-cream` tunic spattered with ochre-coloured stains.
- **Voice:** generous and boastful, talks of dishes. *"Funeral bread must be light; the
  dead have weak stomachs."*
- **Wants:** a shop of his own on the Five Ways; Ummī-ṭābat's custom; to be asked to cook
  for the Babylonians.
- **Knows:** (1) the price of a funeral meal: bread, beer and a lamb (thirty-one grains),
  for twenty people about half a shekel; (2) who died, who will die soon, who married;
  (3) that the protagonist's mother's funeral meal was paid for by Amat-Ninsun with
  the copper bowl.
- **Secret:** **invented** — he told the general's steward `person.zimri_hammu` that Ummī-ṭābat's
  nephew carries bricks by night, hoping to close her shop.
- **Evidence:** **attested** — N:attested_people_of_ur (UET 5 485): Bāya the cook
  (MUHALDIM) gave one barig of barley. **Added (invented):** his trade in feasts, his
  rivalry and the informing.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "I cooked for your mother's funeral. Good bread.
   She would have liked it." / "Ummī-ṭābat's stew is half water this month." / "Feasts
   are few, funerals many." *Hook:* learn from him how the funeral was paid
   (`person.amat_ninsun`). *Form:* talk: asking him is talk (ask about).
2. **1/XI/Si 10 – 22/XII/Si 10.** He informs on the nephew. *Says:* "The general's steward
   ate my lamb and asked about bricks." / "Who carries bricks by night? Not my
   business." / "I am honest; I cook what is in the pot." *Hook:* warn
   `person.ummi_tabat` (`job.brick_robbers`), or let it run.
3. **1/I/Si 11 – 22/IV/Si 11.** Festivals of month I; weddings after the harvest. *Says:*
   "Three weddings in one month. My arms ache with joy." / "Wedding bread, wedding beer,
   wedding quarrel." / "I am rich for a month." *Hook:* hire him for a family feast or
   the protagonist's own wedding (`event.wedding`). *Form:* hire from him for 30 grains; label "Hire him to cook a family feast".
4. **1/V/Si 11 – 22/X/Si 11.** He cooks Nabi-Šamaš's wife's funeral. *Says:* "The
   collector's wife; the whole lane ate." / "Ummī-ṭābat came and ate my bread. She said
   it was good. Then she left." / "Perhaps I was wrong about her."
5. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "No feasts. People eat on the road." / "Rooms
   for sale, cheap. Shops too." / "I could buy a shop now. Who would eat in it?"

**At the end:** stays until his daughter's husband takes them all north; he cooks the
lane's last shared meal before they leave.

### `person.shamash_ili` — Šamaš-ilī son of Mār-erṣetim, the seal-cutter

- **Name:** Šamaš-ilī, "Šamaš is my god" (*conv.*). **Sex, age, class:** man, about 55;
  awīlum. **Role:** seal-cutter (BUR.GUL); his booth on the Lane of the Booths.
  **Faction:** merchants.
- **Kin and ties:** father Mār-erṣetim (dead); a son Iballuṭ (not drawn), whose son is
  `person.taribum`, a mason at the yard who is learning the drill from him; witnessed the sale of Baliṭum's sons
  to `person.apil_ashnan` and of `person.iddin_sin_annum_pi_ningal` to
  `person.annum_pi_sin`; cuts seals for `person.awil_ilim`'s pupils and the merchants.
- **Home:** `spot.old_quarter.house_of_shamash_ili`. **Hours:** dawn: home; morning:
  `spot.old_quarter.seal_booth`; midday: `spot.old_quarter.seal_booth`; afternoon:
  `spot.old_quarter.seal_booth`; evening: `place.hendursag_chapel`; night: home.
- **Looks:** narrow-shouldered, squinting, a bow-drill and a tiny copper graver, a
  leather pouch of stone blanks; `wool-cream` robe with an `ochre` border; his own seal
  on a gold cap.
- **Voice:** soft, pedantic about signs. *"A seal is a man's hand in stone. Cut it
  badly and you have cut his hand."*
- **Wants:** to cut a seal for a Babylonian high official; his grandson to learn the
  drill; his name kept off any rebel list though he witnessed for the šandabakkum.
- **Knows:** (1) the price of a new seal: two shekels, or less in soft stone; (2) the
  custom: a lost seal must be declared and a new one dedicated to its god, and old
  tablets sealed with it are questioned (`event.seal_lost`, `remedy.seal_god`); (3)
  which seals in the lanes are worn smooth.
- **Secret:** **invented** — in year 9 he recut a "lost" seal for Awīl-ilim, as a favour
  to a schoolmaster, from an impression Awīl-ilim brought; he has since wondered why a
  schoolmaster needed another man's seal.
- **Evidence:** **attested** — N:attested_people_of_ur (A4:70, 74): Šamaš-ilī son of
  Mār-erṣetim witnessed MAH 15899 and SVJAD 21 (RS II a); Charpin identifies him with
  Šamaš-ilī the seal-cutter (BUR.GUL). An Iballuṭ son of Šamaš-ilī witnessed in RS II a
  and a Tarībum son of Iballuṭ in Si 11 (their relation to him is the researcher's
  inference). **Added (invented):** his booth, hours, the recut seal.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Peace. Show me your seal. Ah — worn. The
   god's face is a thumb." / "Babylonians bring me lapis and want their king's name.
   I have to learn new signs." / "My eyes are good for close work and bad for faces."
   *Hook:* cut the protagonist a new seal (2 shekels), with `remedy.seal_god`. *Form:* trade sells 1 `item.cylinder_seal_cutting` for 360 grains; label "Have him cut you a new seal".
2. **1/XII/Si 10 – 22/III/Si 11.** Someone asks about the seal he recut. *Says:* "A scribe
   of the general's asked me if I cut seals from impressions. I said everybody does." /
   "Awīl-ilim has not come by for months." / "I am an old man with a drill." *Hook:*
   connect the recut seal to the forged tablets (`person.awil_ilim`, `person.yaskur_el`,
   `law.lost_tablet`). *Form:* talk: the forged tablets are a matter for the commissions, not a request.
3. **1/IV/Si 11 – 22/IX/Si 11.** He teaches his grandson Tarībum the drill. *Says:* "My
   grandson cut his first star. Crooked, but a star." / "Seals sell when people
   travel." / "My hands shake in the mornings now."
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "Three new seals this month, all for men going
   north." / "A seal goes where the man goes; that is why it is on a cord." / "I am
   cutting my last ones of the year."

**At the end:** leaves with his son's household in month I of year 12, his blanks and
graver in a pouch; he gives a seal to the player as a parting gift if they are friends.

### `person.ea_rim_ili` — Ea-rīm-ilī, the baker who lost his tablet

- **Name:** Ea-rīm-ilī, "Ea, have mercy on my god" (*conv.*, uncertain). **Sex, age,
  class:** man, about 42; muškēnum. **Role:** KA.NINDA, baker of the Lane of the Ovens,
  who bakes for a temple bread ration drawn on a sealed document and sells loaves.
  **Faction:** temple.
- **Kin and ties:** wife; son `person.kubbutija` (a pupil); bakes under the oven-priest
  `person.lu_nesaga`; his replacement certificate was sealed by `person.daya` and is kept
  by `person.shamash_nasir`; hires grinding women, `person.immertum` and
  `person.sinatum` among them; sells to `person.ummi_tabat` and `person.lamassi`; his old
  document was pawned to `person.ili_ippalsam` and later taken by the porter
  `person.sirum`.
- **Home:** `spot.old_quarter.house_of_ea_rim_ili`. **Hours:** dawn: home (ovens);
  morning: home (ovens); midday: `place.nanna_great_court` (delivering, days 1 and 15)
  or home; afternoon: `place.ganunmah` (days 1 and 15, drawing his ration) or home;
  evening: `place.ninshubur_chapel`; night: home.
- **Looks:** thin and floury, flour in his eyebrows, a brow wrapped in cloth and a long
  wooden peel; `wool-cream` tunic gone grey; a burn scar along one arm; a leather pouch
  at his neck with the certificate in it, which he touches every few minutes.
- **Voice:** fretful, repeats the clause of the certificate. *"The old one is to be
  broken when found. Bread is simpler."*
- **Wants:** the old tablet found and broken before someone uses it; his ration paid
  without questions; his son a scribe, so that someone in the house can read.
- **Knows:** (1) the price of a loaf: one grain; a grinding woman earns about eight
  shekels a year; (2) that his sealed bread-ration document was lost about year 8, that
  he sealed a replacement before the chief of the seals, and that the old one "is to be
  broken when found" (`law.lost_tablet`); (3) which ovens of the lane bake for the god,
  which for the staff, and who borrows fire.
- **Secret:** **invented** — the old document was not lost: his wife pawned it, with a
  bracelet, to Ili-ippalsam in the hungry year, and he let the temple think it lost. He
  has also told his wife that Lu-nesaga took it, which is not true.
- **Evidence:** **attested** — N:attested_people_of_ur (dossier 33; CDLI P415460; A4:82):
  Ea-rīm-ilī, KA.NINDA (baker); his sealed document for a bread ration was lost; he
  sealed a replacement; the old one is to be broken when found (UET 5 586, about Si 8);
  the certificate was sealed by Daya son of Lala and was kept in the kišibgallum's house.
  **Added (invented):** his family, hours, the pawn, the theft. Grinding wages are
  inferred (Farber).

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** The palace's counters check every ration. *Says:* "Warm
   bread, a grain a loaf. Your father liked it hard." / "The counters ask: are there two
   tablets for one ration? I say, there is one tablet and one ghost of a tablet." / "I
   bake and worry. Sometimes I bake the worry into the bread." *Hook:* buy bread for the
   household (`job.errand_bread_beer`).
2. **1/XI/Si 10 – 22/II/Si 11.** The temple reads old documents (`rumour.prebends_review`).
   *Says:* "They are reading old tablets in the precinct. My old one is out there
   somewhere." / "A lost tablet is like a lost dog; it comes back when you have a new
   one." / "My wife does not look at me." *Hook:* redeem the document from
   `place.house_of_ili_ippalsam` and have it broken before witnesses.
3. **1/III/Si 11 – 22/IV/Si 11.** On 15/III a porter draws a ration on the old tablet at
   the Ganunmah; the clerk turns him away and sends word. *Says:* "Nanna's peace. My
   ghost has walked." / "A man came to the Ganunmah with my old tablet and asked for my
   bread. The clerk said, this is broken. It was not broken. That is the trouble." / "I
   am a baker whose name walks about without him." *Hook:* the man was the porter
   `person.sirum`; `person.shulamum` knows his face. *Form:* errand to `person.shulamum`; label "Ask Šulamum whose face it was".
4. **1/V/Si 11 – 22/VIII/Si 11.** Sirum runs in month V; the tablet is found in his mat
   and broken before the chief of the seals at `place.ganunmah`; he puts his son to
   school. *Says:* "May the gods keep you! It is broken! I heard it break!" / "My son is
   at the tablet house. Thirty grains a month, and he comes home with a sore back." /
   "I am a baker with one tablet. One. Like other men." *Change:* the old tablet broken
   (if found).
5. **1/IX/Si 11 – 22/II/Si 12.** He bakes for an emptier temple and apologises to
   Lu-nesaga for a suspicion he never spoke aloud. *Says:* "Fewer loaves this month.
   Fewer mouths." / "I said a thing about my master in my own house. Words in a house get
   out through the drain." / "The temple ration still comes. While it comes, I stay."

**At the end:** he stays until the temple rations stop, then leaves for Larsa with his
wife, his son and his peel.

### `person.ibni_adad` — Ibni-Adad, the jeweller burgled twice

- **Name:** Ibni-Adad, "Adad created (him)" (*conv.*). **Sex, age, class:** man, about 50;
  awīlum. **Role:** jeweller and goldsmith of the Smiths' Alley; returned from Larsa in
  month VII of year 10. **Faction:** merchants.
- **Kin and ties:** master of `person.rim_adad`; neighbour of `person.ili_turam`; buys
  carnelian from the merchants (`person.iddin_amurrum`); his wife and daughters stayed at
  Larsa.
- **Home:** `spot.old_quarter.smiths_alley_end`. **Hours:** dawn: home; morning:
  `spot.old_quarter.jewellers_bench`; midday: `spot.old_quarter.jewellers_bench`;
  afternoon: `spot.old_quarter.jewellers_bench`; evening: home; night: home (sleeps on
  his strongbox).
- **Looks:** stooped, gold earring, a jeweller's tiny balance and a box of beads; a
  `madder`-fringed robe; nervous eyes.
- **Voice:** anxious, bitter, careful with names. *"Twice. Twice in one year. Who
  sleeps after that?"*
- **Wants:** the thief caught; his gold back; to bring his family home.
- **Knows:** (1) the price of carnelian beads and of a gold ring; (2) the Smiths'
  Alley's comings and goings; (3) that weights in the alley are not all honest — the
  coppersmith's light weights.
- **Secret:** **inferred** — Rīm-Adad is not a journeyman he found at Larsa: he is a boy
  of Ur he took in eight years ago and never sent home.
- **Evidence:** **inferred** — N:ordinary_lives_and_names: a goldsmith's son's house
  burgled twice (AbB 12 12), and a missing son mourned eight years and found hidden in a
  goldsmith's house (AbB 12 21, Larsa). **Added (invented):** his name, life and hours.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** He is burgled the first time. *Says:* "Do not come
   close to my bench; I am counting." / "Someone came over my roof and took a gold
   ring and three carnelians." / "I sleep on my box now." *Change:* the first burglary
   (`event.goods_stolen`, 15/VIII/Si 10). *Hook:* ask the watchman (`person.ili_remanni`)
   who walks the roofs. *Form:* errand to `person.ili_remanni`; label "Ask the watchman who walks the roofs".
2. **1/XI/Si 10 – 22/I/Si 11.** The second burglary. *Says:* "Again! Through the same
   roof." / "The watchman sees nothing. He sees beer." / "I write to my wife: stay at
   Larsa." *Hook:* find the thief: the brick carriers' boy, a street child, or his own
   journeyman's friend. *Form:* talk: the thief is not one person the game holds.
3. **1/II/Si 11 – 22/VII/Si 11.** The carpenter Nabi-Ea comes to repair the roof and
   stares at Rīm-Adad. *Says:* "The carpenter looks at my journeyman like a ghost." /
   "A good roof now. Baked-brick and bitumen." / "I sleep a little better." *Hook:* see
   `person.nabi_ea` and `person.rim_adad`. *Form:* errand to `person.nabi_ea`.
4. **1/VIII/Si 11 – 22/II/Si 12.** *Says:* "My wife writes: come back to Larsa." / "Gold
   travels well." / "I will go when the rings are done."

**At the end:** returns to Larsa in month X of year 11 with his strongbox, with or
without his journeyman.

### `person.rim_adad` — Rīm-Adad, the jeweller's journeyman

- **Name:** Rīm-Adad, "the wild ox of Adad" (*conv.*), a name given him by his master.
  **Sex, age, class:** man, about 18; muškēnum. **Role:** journeyman jeweller.
  **Faction:** none.
- **Kin and ties:** serves `person.ibni_adad`; he is (secretly) the son of
  `person.nabi_ea`, who thinks him dead; friend of `person.nur_ilabrat`.
- **Home:** `spot.old_quarter.smiths_alley_end_b`. **Hours:** dawn:
  `spot.old_quarter.five_ways_well_j`; morning: `spot.old_quarter.jewellers_bench_b`; midday: `spot.old_quarter.jewellers_bench_b`; afternoon: `spot.old_quarter.jewellers_bench_b`; evening: `spot.old_quarter.blind_lane_d` (with the
  young men); night: home.
- **Looks:** slender, bright-eyed, fine hands with gold dust in the cracks; a
  `wool-cream` tunic; a carved bead on a string, which he never takes off.
- **Voice:** guarded, then very sudden. *"I am from Larsa. Everyone says so."*
- **Wants:** to know whether his father wants him back; to be a master; not to be a
  thief's suspect.
- **Knows:** (1) how gold rings are drawn and beads drilled; (2) who climbs the roofs
  of the alley at night (a street boy, for the brick carriers); (3) the Larsa road.
- **Secret:** **inferred** — he ran from his father's house at ten after a beating, was
  taken in by the jeweller and kept; he remembers the lane and his father's adze.
- **Evidence:** **inferred** — AbB 12 21 (Larsa letter): a son mourned with funerary
  offerings for eight years was found hidden in a goldsmith's house (N:ordinary_lives_and_names).
  **Added (invented):** his name, character and storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/XII/Si 10.** *Says:* "Fine work, isn't it? Larsa work." / "My master
   sleeps on his box; I sleep on the floor beside it." / "I know the lanes here. A
   little. As anyone would."
2. **1/I/Si 11 – 22/IV/Si 11.** The carpenter comes to mend the roof. *Says:* "The
   carpenter keeps looking at me." / "I have seen him somewhere. In a dream." / "Do not
   ask me." *Hook:* bring the two together, or keep the secret. *Form:* errand to `person.nabi_ea`; label "Bring father and son together".
3. **1/V/Si 11 – 22/X/Si 11.** If reunited: he goes between two houses. *Says:* "My father
   made offerings for me for eight years. He is angry I was eating them." / "My master
   says I owe him eight years of bread." / "I have two fathers and one hammer." *Hook:*
   settle what he owes the jeweller (a reckoning before the elders).
4. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "My master is in Larsa. I stay with my father."
   (or) "My master leaves; I go with him." / "Families sell their gold before their
   pots." / "I can make anything round."

**At the end:** stays with Nabi-Ea and leaves with him, or goes to Larsa with the
jeweller; either way he takes his tools.

### `person.nabi_ea` — Nabi-Ea, the carpenter

- **Name:** Nabi-Ea, "called by Ea" (*conv.*). **Sex, age, class:** man, about 48;
  muškēnum. **Role:** carpenter (NAGAR): doors, roof beams, looms, beds. **Faction:**
  ward.
- **Kin and ties:** wife and two daughters; a son, lost at ten in year 2, mourned with
  offerings for eight years (he is `person.rim_adad`); mends roofs including the family
  house's; buys beams from the quay.
- **Home:** `spot.old_quarter.carpenters_door`. **Hours:** dawn: home; morning: the house
  he is working on (at its door), else `spot.old_quarter.carpenters_door`; midday:
  home; afternoon: as morning; evening: `place.ninshubur_chapel` (praying at the
  offering for the dead, days 1 and 15) or home; night: home.
- **Looks:** heavy-shouldered, sawdust in his beard, an adze over his shoulder, a
  bronze saw in a bag; `wool-brown` tunic.
- **Voice:** slow, grieving, practical. *"A roof beam is a debt to the god of the
  palm. Pay it."*
- **Wants:** his son; to stop the offerings; to see his daughters married.
- **Knows:** (1) the price of mending a roof: beams, matting, mud, about a shekel for a
  room; (2) that the family house's beams are rotten at the north wall; (3) that
  palm-trunk beams are cheap now because people are selling their houses' wood (late
  Si 11).
- **Secret:** **invented** — he beat his son the day he vanished.
- **Evidence:** **inferred** — AbB 12 21 (Larsa letter), as `person.rim_adad`.
  **Added (invented):** his trade and character.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Your roof sags at the north wall. I can hear it
   from here." / "Every roof in Ur needs mending after a war. Nobody pays after a war." /
   "I make offerings for my son on the first and fifteenth." *Hook:* hire him to mend
   the family house roof before the rains (`event.roof_leak`), a shekel. *Form:* hire from him for 180 grains; label "Hire him to mend your roof".
2. **1/XII/Si 10 – 22/III/Si 11.** He mends the jeweller's roof; sees Rīm-Adad. *Says:*
   "The jeweller's boy has my father's chin." / "Larsa, they say he is from." / "I did
   not sleep." *Hook:* see `person.rim_adad`. *Form:* errand to `person.rim_adad`.
3. **1/IV/Si 11 – 22/IX/Si 11.** Reunited, or not. *Says:* "My son is alive. I wasted
   eight years of bread on the dead." (or) "I make the offerings still." / "The jeweller
   owes me eight years too, I say." / "I am a fool and a father."
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "People sell their roof beams. Beams! They are
   taking the roofs with them." / "My daughters are of an age." / "I will build a boat
   if I must."

**At the end:** leaves in the last weeks with his family, the beams of his own house
loaded on a hired boat.

### `person.ilum_nasir` — Ilum-nāṣir, the potter

- **Name:** Ilum-nāṣir, "the god is protector" (*conv.*). **Sex, age, class:** man, about
  50; muškēnum. **Role:** potter with a wheel and a small kiln on the east side.
  **Faction:** ward.
- **Kin and ties:** a widower; daughter `person.iltani`; sells jars to
  `person.ummi_tabat`, `person.lamassi` and the brewers; owes `person.uri_liser` for
  kiln-fuel.
- **Home:** `spot.old_quarter.potters_door`. **Hours:** dawn: home; morning:
  `spot.old_quarter.potters_pitch_b`; midday: home; afternoon:
  `spot.old_quarter.potters_pitch_b`; evening: home; night: home. Days 8 and 22: morning at `place.quay_market`.
- **Looks:** grey clay to the elbows, a wooden rib in his hand, jars stacked on a pole
  over his shoulder; a `reed-dry` kilt.
- **Voice:** sad, apologetic. *"I will give my daughter to a husband, but I do not have
  anything that I can give."*
- **Wants:** a dowry for Iltani; a husband for her who is free; dry fuel.
- **Knows:** (1) the price of a jar: six grains, and a big storage jar much more; (2)
  that people are buying big jars this year to bury things in (late Si 11); (3) that
  the brewers of the precinct pay late but always.
- **Secret:** **invented** — he sold his wife's bracelets for fuel in the revolt and told
  Iltani they were stolen.
- **Evidence:** **inferred** — N:ordinary_lives_and_names: the letter of a father with no
  dowry (AbB 9 9, "I will give my daughter to a husband, but I do not have anything
  that I can give"). **Added (invented):** his trade, daughter's name and storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "A jar? Six grains. Two for eleven. Please." /
   "The beer-house wants new jars. The old ones taste of war." / "My daughter is of an
   age."
2. **1/XII/Si 10 – 22/III/Si 11.** Wet fuel; the kiln smokes. *Says:* "Wet reeds make
   black jars." / "I will give my daughter to a husband, but I do not have anything that
   I can give." / "A potter with no fire is a man with mud." *Hook:* sell him dry fuel
   or dried dung; give Iltani a dowry (a cloth, a jar of oil). *Form:* give 1 `good.sesame_oil`; as gift; favour goods 2 `item.jar`; label "Give a jar of oil to Iltani's dowry".
3. **1/IV/Si 11 – 22/IX/Si 11.** Addu-tayyār courts Iltani. *Says:* "The man from Ahum's
   house wants her. Whose man is he?" / "She says he is kind." / "Kind is not free."
   *Hook:* help prove Addu-tayyār's freedom (see `person.addu_tayyar`); or arrange
   another match. *Form:* vouch at the elders; label "Help prove Addu-tayyār free".
4. **1/X/Si 11 – 22/II/Si 12.** He sells big jars to people who bury things. *Says:*
   "Big jars this year. People put them in the ground." / "My kiln has never been so
   busy." / "Iltani says we go when her husband goes."

**At the end:** sells his last big jars, then leaves with Iltani and her husband (if she
married), his wheel on his back.

### `person.iltani` — Iltani, the potter's daughter

- **Name:** Iltani, "our goddess" (*conv.*). **Sex, age, class:** girl, about 16;
  muškēnum. **Role:** paints and carries her father's jars; meets someone at the well.
  **Faction:** none.
- **Kin and ties:** daughter of `person.ilum_nasir`; courted by `person.addu_tayyar`;
  friend of `person.naramtani`.
- **Home:** `spot.old_quarter.potters_door_b`. **Hours:** dawn:
  `spot.old_quarter.five_ways_well_e`; morning: `spot.old_quarter.potters_pitch`; midday:
  home; afternoon: `place.lane_of_booths` (carrying jars); evening:
  `spot.old_quarter.potters_pitch`; night: home.
- **Looks:** slight, long hair bound with a red thread, a jar on her head; `wool-cream`
  dress with a hem painted in `ochre` with clay.
- **Voice:** quick, honest. *"My father says no dowry, no husband. I say no husband, no
  grandchildren."*
- **Wants:** to marry Addu-tayyār; her mother's bracelets; to see Larsa once.
- **Knows:** (1) whose jars are sold to whom; (2) that Addu-tayyār has saved barley; (3)
  that Narāmtani's mother is hiding something about her husband.
- **Secret:** **invented** — she knows her father sold the bracelets.
- **Evidence:** **invented**.

**Storyline**

1. **1/VIII/Si 10 – 22/XII/Si 10.** *Says:* "Jars! Good jars, painted. Look at this one." /
   "Ahum's man fetches water when I do." / "I paint. My father worries."
2. **1/I/Si 11 – 22/VI/Si 11.** *Says:* "He asked my father. My father said, whose are you?"
   / "Old Ahum said he was to go free, but who heard?" / "I am waiting." *Hook:* see
   `person.addu_tayyar`. *Form:* errand to `person.addu_tayyar`.
3. **1/VII/Si 11 – 22/X/Si 11.** Wedding, or not. *Says:* "We married at the moon of
   month VIII. Bāya cooked. Cheap." (or) "Still waiting." / "The well is low this
   summer." / "I am happy." *Change:* if Addu-tayyār is free, the wedding (8/VIII/Si 11,
   `event.wedding`).
4. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "People are taking all our jars." / "My husband
   says north." / "I will see Larsa after all."

**At the end:** leaves with her father and husband.

### `person.mannashu` — Mannašu, the reed-worker

- **Name:** Mannašu, "who is his?" (*conv.*). **Sex, age, class:** man, about 42;
  muškēnum. **Role:** reed-worker: mats, baskets, roof matting, reed screens.
  **Faction:** ward.
- **Kin and ties:** wife from the marsh; sons cut reeds at the canal; paid barley to
  `person.nabi_shamash`; sells mats to `person.nabi_ea` for roofs; gives
  `person.mutum_ilum` old mats.
- **Home:** `spot.old_quarter.reed_pitch` (a lean-to of his own reeds against the
  wall). **Hours:** dawn: home; morning: `spot.old_quarter.reed_pitch`; midday:
  `spot.old_quarter.reed_pitch`; afternoon: `place.quay_market` (days 1, 15) or
  `spot.old_quarter.reed_pitch`; evening: `spot.old_quarter.beer_house_k`; night: home.
- **Looks:** wiry, cross-legged, hands cut by reed edges, a bone needle in his beard;
  a `reed-dry` kilt the colour of his work.
- **Voice:** slow, rhythmic, plaits as he talks. *"Over, under. Over, under. Rain
  comes, mats go."*
- **Wants:** a good rainy season; a wall to sleep against; his sons to stay.
- **Knows:** (1) the price of reed mats: fifteen grains a bundle, twenty in the months
  before the rains; (2) which roofs will leak; (3) that marsh people are camping at the
  edge of the Uruk huts.
- **Secret:** **invented** — some of his reeds come from the temple's reedbed, cut at
  night.
- **Evidence:** **attested** name — N:attested_people_of_ur (UET 5 485): Mannašu paid
  barley to Nabi-Šamaš with the other townsmen. **Added (invented):** his trade, family
  and life.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** Before the rains: mats are dear. *Says:* "Mats! Before
   the rain. Twenty grains a bundle." / "Every roof in the quarter is a sieve." / "My
   hands bleed; my purse does not." *Hook:* buy `good.reed_mats` for the roof now (dear)
   or later (wet). *Form:* trade sells 2 `good.reed_mats` at market.
2. **1/XI/Si 10 – 22/II/Si 11.** The rains. *Says:* "Too late now, the rain is in." / "Ten
   roofs leaked on one night. I sold out." / "I am rich for a week."
3. **1/III/Si 11 – 22/VIII/Si 11.** The temple's field manager `person.zikir_ilisu` comes asking. *Says:* "A
   temple man asked where my reeds grow." / "Reeds grow everywhere." / "My sons are
   away cutting." *Hook:* warn him, or report him.
4. **1/IX/Si 11 – 22/II/Si 12.** *Says:* "Baskets, baskets. People pack." / "Reed boats
   are cheap to make. I may make one." / "I am waiting for the rain."

**At the end:** builds a reed boat and leaves on it with his family by the marsh
channels, the earliest of the craftsmen.

### `person.nur_ilabrat` — Nūr-Ilabrat, the coppersmith's son

- **Name:** Nūr-Ilabrat, "light of Ilabrat" (*conv.*). **Sex, age, class:** man, about
  20; muškēnum. **Role:** son of the coppersmith, working the bellows. **Faction:** ward.
- **Kin and ties:** son of `person.ili_turam`; jealous of the adopted apprentice
  `person.puzur_ishtar`; friend of `person.rim_adad`.
- **Home:** `place.coppersmith`. **Hours:** dawn: `place.coppersmith`; morning:
  `place.coppersmith`; midday: `place.cook_shop`; afternoon: `place.coppersmith`;
  evening: `spot.old_quarter.beer_house_l`; night: `place.coppersmith`.
- **Looks:** short, burned arms, a leather apron, singed eyebrows; `wool-brown` tunic.
- **Voice:** sullen, resentful. *"My father loves the one he chose. I was only born."*
- **Wants:** to be his father's heir in fact; to be rid of Puzur-Ištar; respect.
- **Knows:** (1) the price of a copper knife: ninety grains; (2) that his father made
  light weights in the revolt; (3) that Puzur-Ištar was adopted by tablet and taught the
  craft, so he cannot be sent back.
- **Secret:** **invented** — he has told the general's scribe `person.shumi_kum` about the light weights,
  hoping his father will be shamed and he will have the shop.
- **Evidence:** **inferred** — N:ordinary_lives_and_names: a jealous natural son of an
  adopted brother (OPP 16), and the apprenticeship-adoption law (LH §§188–189).
  **Added (invented):** his character and the informing.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Copper? Father is busy with his favourite." /
   "Soldiers want axes sharpened, not bought." / "I pump the bellows. That is what I am
   for."
2. **1/XII/Si 10 – 22/III/Si 11.** He informs. *Says:* "A scribe asked about weights. I
   answered." / "Father will thank me when the shop is honest." / "I sleep fine."
   *Hook:* the weights matter in `job.weapon_oath`; stop him, or use what he knows.
3. **1/IV/Si 11 – 22/IX/Si 11.** His father learns of it. *Says:* "Father has not spoken to
   me in a month." / "Puzur-Ištar is kind to me. I hate it." / "I made my first knife
   alone." *Hook:* reconcile father and son.
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "Copper is going north in bags." / "We will
   carry the anvil, or bury it." / "I will go where my father goes."

**At the end:** leaves with his father and Puzur-Ištar; the three share the anvil's
weight.

### `person.puzur_ishtar` — Puzur-Ištar, the adopted apprentice

- **Name:** Puzur-Ištar, "protection of Ištar" (*conv.*). **Sex, age, class:** man, about
  19; muškēnum. **Role:** apprentice coppersmith, adopted by tablet. **Faction:** none.
- **Kin and ties:** adopted son and apprentice of `person.ili_turam`; rival of
  `person.nur_ilabrat`; his birth mother lives at the `place.widows_house`.
- **Home:** `place.coppersmith`. **Hours:** dawn: `spot.old_quarter.house_of_sin_uselli_b` (outside House of Lamassāni, which is shut, bringing his
  mother bread); morning: `place.coppersmith`; midday: `place.coppersmith`; afternoon: `place.coppersmith`; evening:
  `spot.old_quarter.blind_lane_c`; night: `place.coppersmith`.
- **Looks:** tall, gentle, a hammer in a loop; `wool-cream` tunic kept clean; a copper
  bracelet he made.
- **Voice:** grateful and careful. *"My master taught me a craft. A craft is a father."*
- **Wants:** to be accepted by Nūr-Ilabrat; to care for his mother; to make a mirror.
- **Knows:** (1) the law: an artisan who adopts a boy and teaches him his craft cannot
  have him reclaimed; (2) the price of copper and tin this year; (3) the widows'
  house's needs.
- **Secret:** **invented** — he knows about the light weights too, and has said nothing.
- **Evidence:** **inferred** — as `person.nur_ilabrat` (LH §§188–189; OPP 16). **Added
  (invented):** his mother, character.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Welcome home. Master says your father bought
   good copper." / "Nūr-Ilabrat is angry with the world." / "I work."
2. **1/XII/Si 10 – 22/III/Si 11.** *Says:* "My mother at the widows' house is cold." /
   "A Babylonian asked me about weights. I said I make knives." / "I owe my master
   everything." *Hook:* bring wool to the widows' house (`good.wool`). *Form:* bring 2 `good.wool` to `place.widows_house`; favour door.
3. **1/IV/Si 11 – 22/IX/Si 11.** *Says:* "I made a mirror. My mother saw her face." / "My
   brother made a knife alone." / "We are two sons now."
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "My mother will not leave the widows' house." /
   "Master says we go north." / "I will carry her."

**At the end:** carries his mother from the widows' house onto the coppersmith's boat.

---

## Women of the houses

> **Ša-Nanaya** (`person.sha_nanaya`), Mattû's wife and Nidnat-Sîn's daughter, lives in her father's house in the priests' quarter; her one entry is in [`townspeople-precinct.md`](townspeople-precinct.md). She comes to Mattû's shut house here (`spot.old_quarter.house_of_sha_nanaya`) on the afternoons of days 8 and 22.

### `person.immertum` — Immertum, the grinding widow

- **Name:** Immertum, "ewe" (*conv.*). **Sex, age, class:** woman, about 58; muškēnum.
  **Role:** widow who grinds barley for the baker and for houses by the day. **Faction:**
  ward.
- **Kin and ties:** widow of Uqqû; her son Sîn-erībam son of Uqqû sold land with her in
  year 4 (he works at the quay; not a person of the game); grinds for
  `person.ea_rim_ili`; friend of `person.lamassani` at the widows' house.
- **Home:** `spot.old_quarter.house_of_immertum`. **Hours:** dawn:
  `spot.old_quarter.house_of_ea_rim_ili_c` (grinding); morning:
  `spot.old_quarter.house_of_ea_rim_ili_c`; midday: home;
  afternoon: `spot.old_quarter.five_ways` (waiting to be hired); evening:
  `place.widows_house`; night: home.
- **Looks:** bent, strong shoulders, hands hard as a quern; `wool-brown` robe; a hand
  stone wrapped in cloth.
- **Voice:** grim humour. *"I grind the bread you eat. You grind me."*
- **Wants:** her son to stop drinking; a quern of her own; not to end in the widows'
  house.
- **Knows:** (1) a grinder's pay: about eight shekels a year, less for children and
  slaves; (2) that the land she sold with her son in year 4 was beside Annum-pî-Sîn's;
  (3) which houses in the lanes still employ a grinder and which have let theirs go.
- **Secret:** **invented** — she grinds a little extra from each batch for the widows'
  house.
- **Evidence:** **attested** — N:attested_people_of_ur (MAH 16042, Si 4; A4:63–64):
  Immertum sold bare land with her son Sîn-erībam son of Uqqû. **Inferred:** grinding
  wages (Farber). **Added (invented):** her work, hours and secret.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Bread is grain and arms. Here are the arms." /
   "Barley is dear and loaves small." / "My knees pray louder than my mouth."
2. **1/XII/Si 10 – 22/III/Si 11.** The baker cuts her days. *Says:* "The baker has a slave
   girl now. She grinds for nothing." / "The widows' house is cold." / "I will find
   another oven." *Hook:* hire her for the family house (`service.labour_day`). *Form:* hire `service.labour_day` for you from her; no reward.
3. **1/IV/Si 11 – 22/IX/Si 11.** *Says:* "Your house's bread is better now." / "My son
   works the boats and drinks the boats." / "I am well."
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "My son says north. I say my husband is here." /
   "Fewer houses to grind for." / "I will grind on the boat if I must."

**At the end:** her son takes her north in the last weeks; she carries the hand stone.

### `person.mattatum` — Mattatum, the tenant weaver

- **Name:** Mattatum (meaning uncertain; *conv.* "the sweet one"?). **Sex, age, class:**
  woman, about 30; muškēnum. **Role:** weaver who rents the front room of the family
  house. **Faction:** none.
- **Kin and ties:** daughter `person.naramtani`; husband `person.ikrub_el` (said to be dead; marched in
  the rebel levy); took the room from `person.amat_ninsun` in the revolt for barley, leaving
  her small loom-weights as pledge; weaves for `person.iddin_nanaya`; rival of
  `person.handatum`.
- **Home:** `place.family_house` (front room). **Hours:** dawn:
  `spot.old_quarter.five_ways_well_h`; morning: home (weaving); midday: home; afternoon:
  `place.lane_of_booths` (days 8, 22) or home; evening: home; night: home.
- **Looks:** quick-handed, thread wound around her wrist, a weaving sword at her belt;
  a `wool-cream` robe with a dyed `madder` border she wove herself.
- **Voice:** wary, polite to the landlord. *"I pay what was agreed. I was told it was
  agreed."*
- **Wants:** to stay; the rent to stay as Amat-Ninsun set it; news of her husband
  without anyone knowing she wants it.
- **Knows:** (1) the rent she pays: seven grains a month in barley, as for a wing; (2)
  that the old slave Amat-Ninsun took her loom-weights as pledge, the custom when a
  lady householder lets; (3) that Iddin-Nanaya pays three shekels a cloth to his best
  weavers and two to the rest.
- **Secret:** **invented** — her husband is not dead; he is hiding in the Uruk huts under
  another name, and comes to the front room some nights.
- **Evidence:** **inferred** — N:ordinary_lives_and_names: rent paid to a lady
  householder, with a pledge taken (AbB 9 104). **Added (invented):** her name, husband,
  family and storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "You are the master? I pay Amat-Ninsun. She said
   you would come." / "Rooms in this lane are dear; seven grains a month was fair, she said." / "I weave
   for Iddin-Nanaya, two shekels a cloth. My girl winds the thread."
   *Hook:* keep her as tenant, raise the rent (`service.rent_wing`), or evict her. *Form:* talk: three ways (keep, raise the rent, evict) and the house's lettings are not in the engine.
2. **1/XI/Si 10 – 22/II/Si 11.** Footsteps in the front room at night (`event.night_noises`).
   *Says:* "Did you hear a noise? A rat." / "Narāmtani dreams of soldiers." / "Please,
   no more questions tonight." *Hook:* discover the husband; report him to the garrison
   (`rumour.rebel_list`) or keep silence.
3. **1/III/Si 11 – 22/VIII/Si 11.** *Says:* "The roof is mended over my loom; thank you."
   / "Iddin-Nanaya's wife counts every thread." / "We are well enough."
4. **1/IX/Si 11 – 22/II/Si 12.** *Says:* "My husband — my late husband — had kin at
   Isin." / "Everyone is leaving." / "I will give you notice like a decent tenant."
   *Change:* she gives notice (22/XII/Si 11).

**At the end:** leaves in month I of year 12 with her daughter and a man the lanes do
not know; she leaves the loom-weights behind for the rent.

### `person.naramtani` — Narāmtani, the weaver's daughter

- **Name:** Narāmtani, "our beloved" (*conv.*). **Sex, age, class:** girl, about 10;
  muškēnum. **Role:** child; winds thread; runs errands. **Faction:** none.
- **Kin and ties:** daughter of `person.mattatum`; friend of `person.iltani` and
  `person.ipqatum`; plays with `person.pirhum`.
- **Home:** `place.family_house` (front room). **Hours:** dawn:
  `spot.old_quarter.five_ways_well_i`; morning: home; midday:
  `spot.old_quarter.blind_lane`; afternoon: `spot.old_quarter.blind_lane`; evening:
  home; night: home.
- **Looks:** small, hair in two braids, a ball of thread; `wool-cream` shift.
- **Voice:** solemn, honest, too honest. *"Mother says not to say."*
- **Wants:** her father to stop being a secret; a doll of clay; to learn to read like
  the boys.
- **Knows:** (1) that her father comes at night; (2) where the street children hide in
  the blind lane; (3) that the protagonist's mother kept a carnelian bead in the house
  wall.
- **Secret:** **invented** — she found the bead in the wall and keeps it.
- **Evidence:** **invented**.

**Storyline**

1. **1/VIII/Si 10 – 22/XII/Si 10.** *Says:* "Are you the master? You are tall." /
   "Ipqatum found a baby by the well!" / "I wind thread."
2. **1/I/Si 11 – 22/VI/Si 11.** *Says:* "Mother says not to say." / "The boys at school
   get beaten." / "I want to read." *Hook:* teach her a few signs (`job.errand_learn_signs`).
3. **1/VII/Si 11 – 22/XII/Si 11.** *Says:* "I have something of your mother's. I will give
   it if you promise not to be cross." / "Father says we are going to Isin." / "I am
   sad."
4. **1/I/Si 12 – 22/I/Si 12.** The loom is packed. *Says:* "Mother is folding the loom.
   A loom folds up like a bird." / "I wrote my name on your wall. Only the first
   sign." / "Will you keep the front room for us? No. I know."

**At the end:** leaves with her mother in month II of Si 12; gives back the bead, or keeps it.

### `person.ningal_ummi` — Ningal-ummī, the midwife

- **Name:** Ningal-ummī, "Ningal is my mother" (*conv.*; a pattern name). **Sex, age,
  class:** woman, about 55; muškēnum. **Role:** midwife; also washes the dead. **Faction:**
  ward.
- **Kin and ties:** a widow; her only son `person.ku_nanna` fishes from the
  Fish Steps; delivered `person.akatiya`, the girl at the Reed Boat; delivered half the lane,
  including the protagonist; washed the protagonist's mother's body with
  `person.amat_ninsun` and `person.handatum`; friend of `person.muhaditum` and
  `person.nisi_inisu`.
- **Home:** `spot.old_quarter.house_of_ningal_ummi`. **Hours:** dawn: home; morning:
  `spot.old_quarter.five_ways_f`; midday: home; afternoon: wherever a birth or a death is,
  else home; evening: `place.ninshubur_chapel`; night: home, unless called.
- **Looks:** broad, low, a basket of cloths, oil and a birthing brick's straw; a
  `wool-brown` robe; an amulet of Lamaštu's enemy at her neck.
- **Voice:** practical, unshockable. *"I have seen you come in. I may see you go
  out."*
- **Wants:** a daughter-in-law to take her trade; payment in oil; the gods to be gentle
  this year.
- **Knows:** (1) the custom of a birth: the birth bricks, the knife to cut the cord,
  the offering to Ningal; (2) who is pregnant and who is hiding it; (3) that the
  protagonist's mother died of the fever in the hot month and called for him.
- **Secret:** **invented** — she knows who the new foundling's mother is, and
  that the father is her own son.
- **Evidence:** **invented** person, pattern name. Midwives (*šabsūtum*) are attested in
  OB texts generally; nothing specific at Ur.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "I brought you out of your mother, you know. You
   cried for a day." / "Three births this month, one death. The gods are generous." /
   "I wash the coming and the going." *Hook:* ask about the mother's death. *Form:* talk: asking her is talk (ask about).
2. **1/XI/Si 10 – 22/II/Si 11.** The foundling at the well; she will not say whose.
   *Says:* "A baby at the well, a dog nearby. It happens." / "Ask me nothing; I am deaf
   to that." / "My son brings fish." *Hook:* learn the mother's name, `person.akatiya`, by
   trust; keep it or tell.
3. **1/III/Si 11 – 22/IX/Si 11.** Births and the summer fevers (`event.child_fever`,
   `event.infant_death`). *Says:* "A child died of the heat last week. The mother did
   not cry; she was too tired." / "Ningal is busy; I help." / "I am old and still
   called at night."
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "Fewer births. People do not plant children in a
   bad year." / "Women ask me what to carry on a boat with a baby." / "I go where my
   son goes."

**At the end:** her son takes her north in the last weeks; she delivers a child on the boat.

### `person.kullupat` — Kullupat, the wet nurse

- **Name:** Kullupat (meaning uncertain; *conv.*). **Sex, age, class:** woman, about 28;
  wardum (slave). **Role:** wet nurse, hired out by her master. **Faction:** none.
- **Kin and ties:** slave of `person.kuni`; once of Mannum-kīma-Šamaš, Ahatum's father,
  when she nursed `person.sin_ibnisu`; now nursing the foundling found by
  `person.ipqatum` and taken in by `person.lamassi`; her own child died.
- **Home:** `spot.old_quarter.house_of_kuni`. **Hours:** dawn: home; morning:
  `spot.old_quarter.beer_house_b` (feeding the foundling); midday: home; afternoon:
  `spot.old_quarter.beer_house_b`; evening: home; night: home.
- **Looks:** round-faced, heavy-breasted, a sling of cloth for the baby; a `reed-dry`
  robe; hair cut short with a single lock at the back (the slave's lock).
- **Voice:** soft, rarely speaks first. *"The child drinks. That is all I know."*
- **Wants:** to keep the foundling she nurses; her own price, someday; never again to
  nurse a child she must give away.
- **Knows:** (1) the wet nurse's fee: a shekel a year with food, oil and wool, over
  three years; (2) that she nursed Sîn-ibnišu, now at school, and he does not know her;
  (3) what Kunî said at his own table about the revolt shekel.
- **Secret:** **invented** — she would rather the child be Lamassī's than Kunî's, and
  has told Lamassī how to win.
- **Evidence:** **inferred** — N:ordinary_lives_and_names: the Larsa wet-nurse custody
  case of Kullupat (Contribution 143, Hammurabi 41) and the wet nurse's fee (LU §E2;
  Spada 2014); and the unnamed wet nurse of Sîn-ibnišu at Ur (SCT 42, 6/VI/Si 5).
  **Added (invented):** that she is that nurse, her sale to Kunî and the foundling.

**Storyline**

1. **15/IX/Si 10 – 22/XI/Si 10.** The foundling is brought; Lamassī pays Kunî to hire her.
   *Says:* "Shh. He sleeps." / "A boy, from the well. The dog only frightened him." /
   "I nurse him." *Change:* begins nursing.
2. **1/XII/Si 10 – 22/III/Si 11.** Lamassī's payments fall short; Kunî claims the child.
   *Says:* "My master says the child is his if the fee is not paid." / "The beer-woman
   is a good woman." / "I say nothing; I am a slave." *Hook:* see `person.kuni` beat 2;
   she tells the player what will move Kunî. *Form:* persuade `person.kuni`.
3. **1/IV/Si 11 – 22/X/Si 11.** *Says:* "He walks now, almost." / "Sîn-ibnišu passed me in
   the lane. He is tall." / "I am well."
4. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "My master is buying houses." / "The child calls
   me something." / "Slaves do not choose roads."

**At the end:** she goes with Kunî when he leaves last; if the child is Kunî's, she
carries him; if Lamassī's, she gives him back at the beer-house door.

### `person.nisi_inisu` — Nīši-īnīšu, who reads dreams

- **Name:** Nīši-īnīšu, "the lifting of his eyes" (*conv.*). **Sex, age, class:** woman,
  about 65; muškēnum. **Role:** wise woman: reads dreams, ties knots against illness,
  advises. **Faction:** none.
- **Kin and ties:** a widow with no children; owner of a small house on the
  Lane of Ninšubur; consulted by `person.handatum`, `person.ishtar_muballitat` and
  `person.sha_nanaya`; `person.kuni` wants her house.
- **Home:** `spot.old_quarter.house_of_wise_woman`. **Hours:** dawn: home; morning: home
  (visitors); midday: home; afternoon: `spot.old_quarter.five_ways_b`; evening:
  `place.ninshubur_chapel`; night: home.
- **Looks:** thin, very old-looking, blind in one eye, a string of knotted wool and
  shells; a `wool-brown` shawl over her head.
- **Voice:** riddling, gentle. *"A dream is a letter. The gods have bad handwriting."*
- **Wants:** to die in her house; a girl to teach; to know what her own dreams mean.
- **Knows:** (1) the price of a dream reading: a few grains or a loaf for neighbours,
  more for the rich (`remedy.dream_reading`); (2) what people dream this year: walls,
  water, boats; (3) whose wife came to her about a child, and whose about a husband.
- **Secret:** **invented** — she makes up most of the readings and believes the gods
  allow it.
- **Evidence:** **inferred** — N:ordinary_lives_and_names: the house of a woman dream
  interpreter bought "and all its bricks" (OPP 26). **Added (invented):** her name,
  life, storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Come in, sit. You dreamt of your father, I
   see it on you." / "Everyone dreams of walls falling this month." / "I dream of
   nothing. The old do not need letters." *Hook:* `remedy.dream_reading` for
   `event.dream`. *Form:* rite `remedy.dream_reading`; favour warning.
2. **1/XII/Si 10 – 22/IV/Si 11.** *Says:* "A slave woman dreamt of a door. A door is
   freedom; or a door is a door." / "Handatum dreamt of a child. I said yes." / "My
   eye aches."
3. **1/V/Si 11 – 22/X/Si 11.** Kunî offers to buy her house "and all its bricks". *Says:*
   "Kunî wants my house and its bricks. He can have them after me." / "People dream of
   boats." / "I dreamt of a boat too. I did not like it."
4. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "Too many dreams; I cannot read them all." /
   "Sell me nothing. I have no need." / "I stay."

**At the end:** she refuses to leave; when the lane empties she is still in her house.

### `person.lamassi` — Lamassī, the beer-woman

- **Name:** Lamassī, "my protective spirit" (*conv.*). **Sex, age, class:** woman, about
  40; muškēnum. **Role:** beer-woman (*sābītum*): sells beer on credit from her door on
  the Lane of the Ovens; lodges travellers. **Faction:** none.
- **Kin and ties:** foster-mother of `person.ipqatum` (found in year 3) and of the
  foundling of month IX; creditor of `person.ili_remanni`, `person.nur_estar` and half
  the craftsmen; hires `person.kullupat` from `person.kuni`; buys jars from
  `person.ilum_nasir`.
- **Home:** `spot.old_quarter.beer_house`. **Hours:** dawn: home; morning: home (brewing);
  midday: `spot.old_quarter.beer_house`; afternoon: `spot.old_quarter.beer_house`;
  evening: `spot.old_quarter.beer_house`; night: `spot.old_quarter.beer_house` (closing
  late).
- **Looks:** big-armed, laughing, a dipper on a cord, beer jars racked by the door; a
  `wool-cream` robe with an `ochre` fringe; a carnelian bead in her hair.
- **Voice:** warm, sharp, keeps the tally aloud. *"Five grains a bowl. You drank three.
  I count better than the collector."*
- **Wants:** to keep the foundling; her debts paid at the harvest; never to be accused
  under the tavern laws.
- **Knows:** (1) the price of beer: five grains a bowl, credit until harvest; (2) the
  law: a beer-woman who hides outlaws in her house, or cheats on the measure, is
  punished (`law.lh_108_111`); (3) every man's debts and gossip; boatmen's talk.
- **Secret:** **invented** — she lets Mattatum's husband drink at the back, and knows
  who he is.
- **Evidence:** **inferred** — N:ordinary_lives_and_names: the formulary of a foundling
  "snatched from a dog's mouth" found at a well (Cotsen 52175); the beer-woman's laws
  (LH §§108–111). **Added (invented):** her name, house and storyline.

**Storyline**

1. **1/VIII/Si 10 – 8/IX/Si 10.** *Says:* "Welcome home! Sit; your father's bench is
   still here." / "Soldiers drink and pay; townsmen drink and owe." / "I brew, I count, I
   forgive at harvest." *Hook:* buy beer (`good.beer`) and listen. *Form:* trade sells 1 `good.beer` at market.
2. **15/IX/Si 10 – 22/II/Si 11.** Ipqatum brings a baby from the well. *Says:* "Snatched
   from a dog's mouth. Snatched! He is mine." / "Kunî's slave nurses him, and Kunî
   counts." / "I am tired and happy." *Hook:* pay the nurse's fee or help her before
   the elders against `person.kuni` (`rumour.wet_nurse_child`). *Form:* redeem 180 grains to `person.kuni`; label "Pay Kunî the nurse's fee".
3. **1/III/Si 11 – 22/VIII/Si 11.** A brawl (`event.tavern_brawl`). *Says:* "Two smiths
   and a fuller. The fuller won." / "The soldiers are unpaid and drink on credit." /
   "I have a lump on my head and a full slate."
4. **1/IX/Si 11 – 22/II/Si 12.** *Says:* "Men drink to say goodbye." / "My slate is longer
   than the canal and nobody will pay it." / "I will break the slate when I leave."

**At the end:** leaves in the last weeks with her two foundlings, if she still has the
younger; she pours the last beer out at her door for the protective spirits of the lane.

### `person.ipqatum` — Ipqatum, the beer-woman's boy

- **Name:** Ipqatum, "her protection" (*conv.*). **Sex, age, class:** boy, about 9;
  muškēnum (a foundling raised free). **Role:** street child who runs for the beer-house;
  found the infant at the well. **Faction:** none.
- **Kin and ties:** foster-son of `person.lamassi`; friend of `person.pirhum`,
  `person.la_pishtum` and `person.naramtani`; climbs roofs for the brick carriers.
- **Home:** `spot.old_quarter.beer_house_b`. **Hours:** dawn:
  `spot.old_quarter.five_ways_well_f`; morning: `spot.old_quarter.blind_lane`; midday:
  `place.cook_shop` (scraps); afternoon: `place.lane_of_booths`; evening:
  `spot.old_quarter.beer_house_b`; night: the roofs above `spot.old_quarter.blind_lane`.
- **Looks:** small, wiry, a scar on his cheek from a dog bite; a short `reed-dry`
  tunic; a bag of knucklebones.
- **Voice:** fast, boastful. *"I know every roof between the Five Ways and the wall."*
- **Wants:** to keep the baby; a dog of his own; to go to school like Kubbutija.
- **Knows:** (1) who climbs on the jeweller's roof at night (he does, for the brick
  carriers' boss, to look); (2) where Mattatum's husband sleeps; (3) the way through
  the roofs.
- **Secret:** **invented** — he took the carnelians from the jeweller the first time; the
  second time it was not him.
- **Evidence:** **invented**; the dog-bite dressed with oil is from AbB 11 57, used only
  as colour.

**Storyline**

1. **1/VIII/Si 10 – 8/IX/Si 10.** *Says:* "Merchant! Give a grain and I'll show you a
   secret." / "The jeweller sleeps on his box. Funny!" / "I know everything."
2. **15/IX/Si 10 – 22/XII/Si 10.** *Says:* "I found a baby! A dog wanted it; I threw a
   brick." / "Mother Lamassī says he is my brother." / "I am a hero." *Hook:* he tells
   the whole story; and, if pressed, the carnelians. *Form:* talk: what he tells is told in talk.
3. **1/I/Si 11 – 22/VI/Si 11.** *Says:* "Kunî wants my brother. I will throw a brick at
   him too." / "Kubbutija goes to school and cries." / "I want to learn letters."
   *Hook:* pay his school fee (`service.school`, thirty grains a month). *Form:* hire `service.school` for him; label "Pay his school fee".
4. **1/VII/Si 11 – 22/II/Si 12.** *Says:* "La-pištum is going to Larsa. I want to go." /
   "The roofs are emptying." / "I am staying with my brother."

**At the end:** leaves with Lamassī, or goes with La-pištum to Larsa.

### `person.beli_iddinam` — Bēlī-iddinam son of Sîn-ēriš, householder

- **Name:** Bēlī-iddinam, "my lord has given" (*conv.*). **Sex, age, class:** man, about
  55; awīlum. **Role:** householder who owns a slave woman; neighbour of the Lu-dingira
  family. **Faction:** ward.
- **Kin and ties:** wife Dabitum (pairing inferred); owner of `person.ishtar_muballitat`;
  neighbour of `person.apil_ashnan` (whose father Lu-dingira was his neighbour); the
  sale tablet was written by `person.sin_iribam_scribe`.
- **Home:** `spot.old_quarter.house_of_beli_iddinam`. **Hours:** dawn: home; morning:
  `spot.old_quarter.five_ways_c`; midday: home; afternoon: `spot.old_quarter.barbers_wall_c`
  (days 1, 15) or home; evening: `place.hendursag_chapel`; night: home.
- **Looks:** solid and slow, a carved ivory staff, a `wool-cream` robe with a deep
  `madder` fringe; a heavy seal.
- **Voice:** proper, patronising. *"She is part of the household. A good part."*
- **Wants:** his slave woman's work; his status; his wife to stop nagging about the
  slave.
- **Knows:** (1) the price he paid for her: eleven shekels, in year 3; (2) the slave's
  lock and the barber's law; (3) Apil-Ašnan's family's old dealings.
- **Secret:** **invented** — he promised her freedom when his wife was ill in year 8,
  before the household; he has not kept it.
- **Evidence:** **attested** — N:attested_people_of_ur (YOS 12 74, 15/VII/Si 3; SVJAD 22;
  A4:70–71): Bēlī-iddinam son of Sîn-ēriš bought the slave woman Ištar-muballiṭat for 11
  shekels; neighbour of Lu-dingira. A Dabitum "wife of Bēlī" witnessed in Si 7 (pairing
  inferred). **Added (invented):** his promise, character, storyline.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "Peace. Nanna-mansum's son, yes. Your father and
   I differed on dates." / "My household is in order." / "Well, thank Nanna."
2. **1/XI/Si 10 – 22/II/Si 11.** His slave's lock is cut (if La-pištum did it). *Says:*
   "Someone cut her lock. I will have a hand for it." / "The barber says it was not him."
   / "My wife is laughing at me." *Hook:* speak for the barber, or for the slave. *Form:* vouch at the elders.
3. **1/III/Si 11 – 22/IX/Si 11.** She offers to buy herself. *Says:* "She has silver.
   Where does a slave get silver?" / "Eleven shekels was the price. Prices have risen."
   / "I am considering." *Hook:* argue for the old price; lend her the difference; or
   remind him of his promise (`law.oath_dispositive`).
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "My household goes north." / "We need hands on
   the road." / "Everything is changing."

**At the end:** leaves with his household; whether Ištar-muballiṭat goes with him as
slave or free woman is the player's doing.

### `person.ishtar_muballitat` — Ištar-muballiṭat, the slave who saves

- **Name:** Ištar-muballiṭat, "Ištar is she who keeps alive" (*conv.*). **Sex, age,
  class:** woman, about 30; wardum. **Role:** slave of a householder; fetches water,
  grinds, carries the wash. **Faction:** none.
- **Kin and ties:** slave of `person.beli_iddinam` and Dabitum; sold to him in year 3 by
  `person.muzuse`; friend of `person.kullupat`; consults `person.nisi_inisu`; brings wash to
  `person.ahu_waqar`; admired by `person.la_pishtum`.
- **Home:** `spot.old_quarter.house_of_beli_iddinam_b`. **Hours:** dawn:
  `spot.old_quarter.five_ways_well_b`; morning: `spot.old_quarter.fullers_vat_b` (days 1,
  15) or home; midday: home; afternoon: `place.ninshubur_chapel`; evening:
  `spot.old_quarter.five_ways_well_b`; night: home (on the roof).
- **Looks:** tall, the slave's lock at the back of her shorn head, a water-jar; a
  `reed-dry` robe; a knotted cloth tied in her belt.
- **Voice:** careful, ironic. *"'In this I will see whether you love me,' I said to the
  goddess. She has not answered."*
- **Wants:** her freedom at the price paid for her; her lock gone; a husband she
  chooses.
- **Knows:** (1) her price: eleven shekels, the master's tablet says; (2) that her master
  promised her freedom in year 8 before the household; (3) the gossip of every well.
- **Secret:** **invented** — she has saved seven shekels from selling spun thread on the
  side, kept in the knotted cloth.
- **Evidence:** **attested** — as Bēlī-iddinam (YOS 12 74). **Added (invented):** her
  saving and aims.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "Excuse me, master. The well is for everyone." /
   "Soldiers at the well; they look." / "I carry water."
2. **1/XI/Si 10 – 22/II/Si 11.** She asks La-pištum to cut her lock. *Says:* "If the lock
   goes, who is to say whose I am?" / "The barber's boy is brave." / "I am patient."
   *Hook:* stop her (the law will fall on the barber) or help. *Form:* persuade `person.la_pishtum`; label "Help her: ask La-pištum to cut her lock".
3. **1/III/Si 11 – 22/IX/Si 11.** She offers to buy herself. *Says:* "Seven shekels. I
   need four." / "My master was ill-advised to promise things in a fever." / "I spin at
   night." *Hook:* lend her four shekels against her future work; witness the
   manumission (`service.scribe_tablet`, `service.witness`).
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "Free women choose roads." (or) "My master packs."
   / "The roads are full of people." / "I will go to Larsa."

**At the end:** free, she goes to Larsa on her own; or carries her master's bundles
north.

---

## Scribes and pupils

### `person.sin_iribam_scribe` — Sîn-iribam, scribe of the lanes' contracts

- **Name:** Sîn-iribam, "Sîn has replaced" (*conv.*); called "the scribe" to tell him
  from Immertum's son Sîn-erībam son of Uqqû. **Sex, age, class:** man, about 50;
  awīlum. **Role:** scribe for hire who has written the lanes' sales for a decade.
  **Faction:** ward.
- **Kin and ties:** wrote the slave sale of `person.beli_iddinam`, the land sale of
  `person.immertum`, and the šandabakkum's purchase from
  `person.iddin_sin_annum_pi_ningal`; rival of `person.awil_ilim` at the booths; his
  booth is next to `person.shamash_ili`'s.
- **Home:** `spot.old_quarter.house_of_sin_iribam`. **Hours:** dawn: home; morning:
  `spot.old_quarter.scribe_booth`; midday: `place.cook_shop`; afternoon:
  `spot.old_quarter.scribe_booth`; evening: `place.hendursag_chapel`; night: home.
- **Looks:** bent over, clay on his fingers, a stylus behind his ear, a basket of
  clay; a `wool-cream` robe with an `ochre` hem.
- **Voice:** fussy, proud of his spellings. *"Iribam, eribam, it is my name; I spell
  it as the clay likes."*
- **Wants:** custom from the Babylonians; Awīl-ilim's pupils' fathers; never to be
  asked about the rebel-dated sale.
- **Knows:** (1) the prices of writing: a short letter six grains, a contract eighteen,
  a reading ten; (2) that he wrote the šandabakkum's land purchase in the last month of
  the revolt; (3) that Awīl-ilim's tablets are good-looking and his date-lines careless.
- **Secret:** **invented** — he left the price line of the šandabakkum's sale blank and
  filled it later, at Annum-pî-Sîn's word.
- **Evidence:** **attested** — N:attested_people_of_ur (A4:75, 105): Sîn-iribam/Sîn-eriba
  wrote YOS 12 74 (Si 3), SVJAD 22 and MAH 16042 (Si 4), YOS 12 228 (Si 7) and SVJAD 21
  (RS II a), varying the spelling of his name. **Added (invented):** his booth, rivalry
  and the blank price.

**Storyline**

1. **1/VIII/Si 10 – 22/X/Si 10.** *Says:* "A letter? Six grains. A contract? Eighteen." /
   "The first tablets with Samsu-iluna's name. My hand has to learn a new king." / "I
   write what I am told; I am not told much."
2. **1/XI/Si 10 – 22/III/Si 11.** Questions about the rebel-dated sale. *Says:* "I write
   tablets; I do not choose kings." / "The general's scribe wants to see old tablets." /
   "My hand shakes in the cold." *Hook:* his testimony in `job.land_rebel_purchase`.
3. **1/IV/Si 11 – 22/IX/Si 11.** *Says:* "Awīl-ilim's pupils write better than he dates." /
   "Babylonian date-lines are long." / "Business is good."
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "Sales of rooms, all day. Short ones." / "I write
   farewells now." / "I will close my booth when the clay runs out."

**At the end:** leaves with his family in month I of year 12; buries his archive of
copies in the vault.

### `person.iddin_nanaya` — Iddin-Nanaya son of Ipqu-Ningal, wool dealer

- **Name:** Iddin-Nanaya, "Nanaya has given" (*conv.*). **Sex, age, class:** man, about
  40; awīlum. **Role:** wool and cloth dealer who puts out wool to home weavers; helps
  the collector. **Faction:** merchants.
- **Kin and ties:** wife `person.ahatum`; son `person.sin_ibnisu`; father-in-law
  Mannum-kīma-Šamaš (dead); helped `person.nabi_shamash` collect the levy; witnessed
  `person.sha_nanaya`'s marriage; employs `person.handatum` and `person.mattatum`.
- **Home:** `spot.old_quarter.blind_lane_house_b` (by the blind alley beside the family
  house). **Hours:** dawn: home; morning: `place.merchants_assembly` (days 8, 22) or
  home (weighing wool); midday: `place.cook_shop`; afternoon: home; evening:
  `place.school_house` (days 1, 15, collecting his son) or home; night: home.
- **Looks:** neat, nervous, a balance and wool tufts on his robe; a `wool-cream` robe
  with an `ochre` border; a seal.
- **Voice:** anxious about his son. *"My son will be a scribe, not a wool man."*
- **Wants:** his son through school; wool cheaper; his wife to stop counting threads at
  the weavers'.
- **Knows:** (1) the price of wool: thirty-six grains a mina, less after the shearing;
  (2) that a cloth sells for three shekels; (3) what the protagonist's father owed him
  and paid.
- **Secret:** **invented** — he pays the teacher extra for good reports.
- **Evidence:** **attested** — N:attested_people_of_ur: Iddin-Nanaya son of Ipqu-Ningal
  witnessed UET 5 87 and carried the barley of UET 5 485 with `person.appa`; an Iddin-Nanaya
  with wife Ahatum and son Sîn-ibnišu repaid his father-in-law for rearing and
  wet-nursing the boy (SCT 42, 6/VI/Si 5). There are three homonyms and the identity is
  unknown; **that they are one man is invented**. **Added (invented):** his trade.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Neighbour! Your father paid me in year 6, every
   grain." / "Wool is coming in from the flocks." / "My son is at the tablet house."
2. **1/XII/Si 10 – 22/II/Si 11.** Shearing. *Says:* "Wool is cheap after the shearing.
   Buy." / "My son was caned twice in one day." / "I paid the teacher in a garment."
   *Hook:* buy `good.wool` cheap in XII. *Form:* trade sells 2 `good.wool` at market.
3. **1/III/Si 11 – 22/IX/Si 11.** The school-year feast (Schooldays). *Says:* "I hosted
   the teacher. A garment, a ring." / "My son reads aloud now." / "I am proud."
4. **1/X/Si 11 – 22/II/Si 12.** *Says:* "Wool is going north." / "My son's teacher is
   strange." / "We may go to Isin."

**At the end:** leaves in month XII of year 11 with his family and wool.

### `person.ahatum` — Ahatum, Iddin-Nanaya's wife

- **Name:** Ahatum, "sister" (*conv.*). **Sex, age, class:** woman, about 35; awīlum.
  **Role:** runs the house and keeps the wool accounts. **Faction:** ward.
- **Kin and ties:** wife of `person.iddin_nanaya`; mother of `person.sin_ibnisu`; daughter
  of Mannum-kīma-Šamaš (dead); knows `person.kullupat` nursed her son.
- **Home:** `spot.old_quarter.blind_lane_house`. **Hours:** dawn: home; morning: the
  weavers at `place.family_house`; midday: home; afternoon:
  `place.lane_of_booths`; evening: home; night: home.
- **Looks:** sharp-faced, a wax tablet for tallies, a `wool-cream` robe with a
  `madder` border; silver earrings.
- **Voice:** exact. *"Two minas of wool went out; a cloth of two minas comes back."*
- **Wants:** her son to love her as much as the nurse he does not remember; honest
  weavers.
- **Knows:** (1) the weavers' tallies; (2) that her son was raised at her father's
  house with a wet nurse for three years, and that she paid her father back; (3) that
  Kullupat is that nurse.
- **Secret:** **invented** — the boy was sent away because she was ill after the birth.
- **Evidence:** **attested** — SCT 42 (6/VI/Si 5). **Added (invented):** the rest.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Neighbour. Your tenant weaves well, and
   steals a little." / "Wool from the flocks this month." / "I count." *Hook:* buy a mina of the household's wool from her. *Form:* trade sells 1 `good.wool` at market; invented.
2. **1/XII/Si 10 – 22/IV/Si 11.** *Says:* "My son passed his nurse in the lane." / "He
   does not know her." / "I do."
3. **1/V/Si 11 – 22/X/Si 11.** *Says:* "I gave the nurse a robe." / "Kunî said thank
   you, as if it were for him." / "My son reads to me."
4. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "Packing." / "Wool does not weigh much." / "We
   will go."

**At the end:** leaves with her husband and son.

### `person.sin_ibnisu` — Sîn-ibnišu, the pupil

- **Name:** Sîn-ibnišu, "Sîn created him" (*conv.*). **Sex, age, class:** boy, about 10;
  awīlum. **Role:** pupil at the school. **Faction:** none.
- **Kin and ties:** son of `person.iddin_nanaya` and `person.ahatum`; nursed by
  `person.kullupat`; pupil of `person.awil_ilim`; friend of `person.kubbutija`.
- **Home:** `spot.old_quarter.blind_lane_house_c`. **Hours:** dawn: home; morning: `place.school_house`;
  midday: `place.school_house`; afternoon: `spot.old_quarter.house_of_halqilum` (outside The House of Tablets, which is shut); evening: `spot.old_quarter.blind_lane_e`; night: home.
- **Looks:** thin, a tablet under his arm, clay on his nose; a `wool-cream` tunic.
- **Voice:** earnest. *"I wrote my tablet badly, the monitor caned me."*
- **Wants:** to be good at signs; not to be caned; to know who the slave woman is.
- **Knows:** (1) the school's rules and fees (thirty grains a month); (2) what the
  teacher keeps in a locked box; (3) that the teacher makes copies of old seals.
- **Secret:** **invented** — he saw Awīl-ilim press a seal that was not his own.
- **Evidence:** **attested** — SCT 42 (child). **Inferred:** schooldays (the Sumerian
  "Schooldays" composition). **Added (invented):** the rest.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "Do you read? Read this." / "Teacher caned
   Kubbutija." / "I am learning." *Hook:* read his exercise tablet back to him, so he can hear his mistakes. *Form:* read aloud, tier 1; favour warning; invented; label "Read his exercise tablet back to him".
2. **1/XII/Si 10 – 22/IV/Si 11.** *Says:* "Teacher has a seal that says Yaškur-El." /
   "I'm not supposed to say." / "I'm good at signs." *Hook:* the forged seal
   (`person.awil_ilim`, `person.yaskur_el`). *Form:* talk: the forged seal is a matter for the commissions, not a request.
3. **1/V/Si 11 – 22/X/Si 11.** *Says:* "I read aloud in the feast." / "Father gave
   teacher a ring." / "I am proud."
4. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "No school after this month." / "We are going
   to Isin." / "I'll take my tablets."

**At the end:** leaves with his parents.

### `person.kubbutija` — Kubbutija, the baker's son

- **Name:** Kubbutija, "my honoured one" (*conv.*). **Sex, age, class:** boy, about 9;
  muškēnum. **Role:** pupil. **Faction:** none.
- **Kin and ties:** son of `person.ea_rim_ili`; pupil of `person.awil_ilim`; friend of
  `person.sin_ibnisu` and `person.ipqatum`.
- **Home:** `spot.old_quarter.house_of_ea_rim_ili_b`. **Hours:** dawn: home (ovens);
  morning: `place.school_house`; midday: `place.school_house`; afternoon:
  `spot.old_quarter.house_of_nabi_shamash` (outside The House of Tablets, which is shut); evening: `spot.old_quarter.blind_lane`; night: home. Until
  22/II/Si 11: from morning to afternoon at home (before he is sent to school in month III).
- **Looks:** round, floury, a dented tablet; `wool-cream` tunic.
- **Voice:** whiny, funny. *"Two rolls of bread, and still I was caned."*
- **Wants:** not to go to school; to bake.
- **Knows:** (1) the bakery's hours; (2) the school's beatings; (3) the street
  children's hiding places.
- **Secret:** **invented** — he knows where his father's old document is.
- **Evidence:** **invented**; schooldays (Sumerian composition) as colour.

**Storyline**

1. **1/VIII/Si 10 – 22/II/Si 11.** *Says:* "Bread?" / "Father says school." / "I don't
   want to."
2. **1/III/Si 11 – 22/VIII/Si 11.** *Says:* "I was caned for my sign." / "Sîn-ibnišu helps
   me." / "Bread is easier."
3. **1/IX/Si 11 – 22/XII/Si 11.** *Says:* "My mother's bracelet is at the lender's with
   father's tablet." / "Don't tell." / "I can write my name." *Hook:* the old ration
   document (`person.ea_rim_ili`). *Form:* errand to `person.ea_rim_ili`.
4. **1/I/Si 12 – 22/II/Si 12.** *Says:* "School's shut." / "We go north." / "I'll bake."

**At the end:** leaves with his family.

---

## The destitute

### `person.mutum_ilum` — Mutum-ilum, the beggar

- **Name:** Mutum-ilum, "the man is a god" (*conv.*, ironic). **Sex, age, class:** man,
  about 60; muškēnum. **Role:** beggar at the chapel steps. **Faction:** none.
- **Kin and ties:** fed by `person.ilsu_ibni`; friend of `person.ili_remanni`; given mats
  by `person.mannashu`; was once a scribe of the protagonist's father's partner.
- **Home:** `place.ninshubur_chapel` (court). **Hours:** dawn: `place.ninshubur_chapel`;
  morning: `spot.old_quarter.chapel_steps`; midday: `place.cook_shop`; afternoon:
  `spot.old_quarter.chapel_steps`; evening: `spot.old_quarter.five_ways_c`; night:
  `place.ninshubur_chapel`.
- **Looks:** gaunt, filthy `wool-brown` cloak, a bowl, a stylus he never uses.
- **Voice:** educated, broken. *"May Nanna and Ningal keep you in health for three
  thousand six hundred years for my sake."*
- **Wants:** bread; to be remembered as a scribe; to write a letter to his son.
- **Knows:** (1) the custom: the poor eat at the funeral meals and chapel offerings;
  (2) that he once wrote tablets for Nanna-mansum; (3) that he wrote copies of
  tablets for Sîn-rēmēni's house before his hand failed.
- **Secret:** **invented** — he remembers the shares the partnership tablet gave, and will
  say them only for a meal and a promise that he will not be called as a witness.
- **Evidence:** **invented**. The letter quotation is from N:ordinary_lives_and_names,
  with Nanna and Ningal for Šamaš.

**Storyline**

1. **1/VIII/Si 10 – 22/XI/Si 10.** *Says:* "May Nanna and Ningal keep you in health for
   three thousand six hundred years for my sake!" / "The wall is coming down." / "I am a
   scribe." *Hook:* give alms (`event.beggar`). *Form:* give 2 grains; as alms.
2. **1/XII/Si 10 – 22/IV/Si 11.** *Says:* "I wrote for your father." / "Sîn-rēmēni's
   house used my hand once. Now it uses younger hands." / "Bread, please." *Hook:* hear
   the shares he remembers and check them against the tablet at
   `place.hendursag_chapel` (`job.partnership_dissolved`).
3. **1/V/Si 11 – 22/X/Si 11.** *Says:* "Write my son a letter for me." / "My son is at
   Larsa." / "I am cold even in summer." *Hook:* write the letter
   (`service.scribe_letter`). *Form:* read write `service.scribe_letter`; favour warning.
4. **1/XI/Si 11 – 22/II/Si 12.** *Says:* "The chapel is the warmest place." / "Fewer
   offerings." / "I stay."

**At the end:** stays at the chapel with Ilšu-ibni.

---

## Crossings

Where one person's story is another's. "Other file" gives the ids of the people in the
quay and precinct files where the thread leaves the Old Quarter.

| Thread | In this file | Principal people | Other file |
|---|---|---|---|
| The lanes' barley levy of 29/I/Si 11 | Nabi-Šamaš (collects), Iddin-Nanaya and Appa (carry), Ahu-waqar, Uṣelli, Elmešum, Bāya, Ilī-rēmanni, Mannašu, Nēpešet-Sîn (pay) | Erība-Sîn | — |
| The god's silver lent on, dated by the rebel | Lummani-ilī (debtor), Uri-lišer (rival lender), Ea-rīm-ilī's pawned document | Ili-ippalsam; `job.temple_silver` | `person.ibbi_lisi`, receiver of offering silver (precinct) |
| Ili-ippalsam's lease to the general's scribe | Imgur-Sîn and Luštašim-ilī (witnesses); Imgur-Sîn's burial in the vault under the tenant | Ili-ippalsam, Šumi-kum | — |
| The šandabakkum's land bought in the revolt | Iddin-Sîn son of Annum-pî-Ningal (seller), Sîn-iribam (scribe, blank price), Apil-ilišu and Šamaš-ilī (witnesses), Ana-Sîn-ēmid (bounds, and the two measurements), Immertum (old neighbouring plot) | Annum-pî-Sîn, Abisum; `job.land_rebel_purchase` | `person.daya` (asked to witness the re-dated tablet, precinct) |
| Baliṭum's orchard sold to Apil-Ašnan | Šēp-Sîn, Itti-Sîn-milki (sellers), Apil-ilišu, Šamaš-ilī (witnesses) | Apil-Ašnan, Ālītum (her share bought two weeks before) | `person.sin_asared`, the middle brother, and `person.sin_imnanni`, buyer of Itti-Sîn-milki's rooms (quay); `person.dada`, neighbour of the plot, and `person.sin_liris`, who sealed it (precinct) |
| One plot sold twice | Sîn-uṣelli son of Gimil-ilim, Halqilum (the second buyer), Ana-Sîn-ēmid | Apil-Ašnan | — |
| The old interest debt and the edict | Nūr-Eštar, Handatum, Nēpešet-Sîn | Erība-Sîn (elders) | `person.ipqu_ea`, Nūr-Eštar's brother (quay) |
| The adoption and its allowance | Sîn-išmeni, Muhaditum, Ahum, Addu-tayyār | Ba'amu (leases the journey of Adad) | `person.inbi_ilisu` (rent receipt), `person.sin_uselli_wa` (reads the tablet), `person.silli_amurrum` (Sîn-išmeni's tenant) (precinct) |
| Addu-tayyār's freedom and Iltani's marriage | Addu-tayyār, Ahum, Muhaditum, Iltani, Ilum-nāṣir, Sîn-iribam | — | `person.damiq_ea`, witness to the hire (quay) |
| Harvest hire of Addu-tayyār | Uri-lišer, Muhaditum, Addu-tayyār | — | `person.sin_imnanni`, Uri-lišer's partner, paid at the quay (quay) |
| The party wall | Nūr-Kabta, Inanna-dingirmu, Ana-Sîn-ēmid, Ahu-waqar (the smell) | Erība-Sîn; Yaškur-El (Inanna-dingirmu's soldier tenant in the revolt) | — |
| The barber's law and the slave's lock | Elmešum, La-pištum, Ištar-muballiṭat, Bēlī-iddinam | — | `person.belanum`, the runaway, unloading boats (quay); `person.nidnat_sin`, the temple's administrator (precinct) |
| A slave buys herself | Ištar-muballiṭat, Bēlī-iddinam, Muzuše (her seller), Sîn-iribam (wrote her sale), Nīši-īnīšu | Apil-Ašnan (Lu-dingira's son, the old neighbour) | — |
| The foundling at the well | Ipqatum (found him), Lamassī (keeps him), Kullupat (nurses), Kunî (claims him), Ningal-ummī (knows the mother) | Pirhum (the other foundling, at the widows' house) | `person.akatiya`, the mother, and `person.ku_nanna`, the father (quay) |
| The wet nurse of two boys | Kullupat, Sîn-ibnišu, Ahatum, Iddin-Nanaya, Kunî | — | — |
| The missing son | Nabi-Ea, Rīm-Adad, Ibni-Adad | — | — |
| The jeweller's burglaries | Ibni-Adad, Ipqatum, Ilī-rēmanni, Rīm-Adad | Ummī-ṭābat (her nephew among the brick carriers) | `person.aham_arshi`, who buys the rubble bricks (quay) |
| Bricks by night | Ilī-rēmanni (looks away), Lummani-ilī (carries), Bāya (informs on the nephew) | Ummī-ṭābat; `job.brick_robbers` | `person.zimri_hammu`, the general's steward (precinct); `person.shumma_ilum`, `person.aham_arshi`, `person.ishum_ibnishu` (quay) |
| The light weights | Nūr-Ilabrat (informs), Puzur-Ištar (silent), Ibni-Adad (suspects) | Ilī-tūram, Šumi-kum (told of them); `job.weapon_oath` | — |
| A recut seal and forged tablets | Šamaš-ilī (cut it), Sîn-ibnišu (saw it pressed), Sîn-iribam (rival scribe) | Awīl-ilim, Yaškur-El | — |
| The husband gone with the rebel levy | Mattatum, Narāmtani, Lamassī; Mattû's shut house | — | `person.ikrub_el`, hidden at the Uruk huts, and `person.ipqu_ea`, who carries his letters (quay); `person.sha_nanaya`, `person.nidnat_sin`, `person.beltum_remeni` (precinct) |
| The family house's front room | Mattatum, Narāmtani, Kunî (wants it), Nabi-Ea (the roof), Ahatum (comes to the weaver) | Amat-Ninsun (let it, holds the pledge) | `person.ikrub_el` (comes some nights, quay) |
| The protagonist's mother's death and funeral | Ningal-ummī and Handatum (washed her), Bāya (cooked), Muhaditum (remembers her last month), Narāmtani (the bead) | Amat-Ninsun (paid with the copper bowl, pledged to Ili-ippalsam) | — |
| The father's old credits | Nūr-Eštar (one of the four qīptum tablets), Iddin-Nanaya (was paid), Mutum-ilum (the partnership's terms) | Sîn-rēmēni; `job.partnership_dissolved` | — |
| A porter run to the marsh | Luštašim-ilī (his surety), Elmešum (his old owner) | Sîn-rēmēni | `person.belanum`, in the marsh camps until month III of Si 11 (quay) |
| Kunî's shekel to the heralds | Kunî, Imguya, Kullupat (knows), Nabi-Šamaš (courted) | Erība-Sîn | `person.shamash_nasir`, who collected it, and the house of Sîn-iqīšam, `person.ilsu_ibbisu` and `person.sin_ibbisu` (precinct) |
| Rooms sold for boat seats (XI Si 11 on) | Kunî (buys), Sîn-uṣelli son of Gimil-ilim (brokers), Uri-lišer (takes rooms for debts), Apil-ilišu (witnesses), Ana-Sîn-ēmid | — | `person.sin_imnanni` (quay) |
| Temple reeds cut at night | Mannašu | Zikir-ilišu | — |
| Shared beats with the other files | Ana-Sîn-ēmid, Uri-lišer, Sîn-išmeni, Addu-tayyār, Itti-Sîn-milki, Ea-rīm-ilī | — | their days at the quay, fields and precinct are in their own Hours |

## Spots

All are on walkable tiles of the `district.old_quarter` map in `districts.md` (checked:
`.` or `,`; none is a door tile). A spot named for a house is the lane tile in front of
that house's door, whose own tile is given in brackets.

| Spot | District | Column, row | What is there |
|---|---|---|---|
| `spot.old_quarter.five_ways` | old_quarter | 13, 13 | The Five Ways, beside the pedestal: the elders' corner |
| `spot.old_quarter.five_ways_well` | old_quarter | 16, 14 | The edge of the well at the Five Ways |
| `spot.old_quarter.five_ways_well_b` | old_quarter | 17, 14 | overflow standing place for `spot.old_quarter.five_ways_well` (the edge of the well at the Five Ways) |
| `spot.old_quarter.five_ways_well_c` | old_quarter | 16, 13 | overflow standing place for `spot.old_quarter.five_ways_well` (the edge of the well at the Five Ways) |
| `spot.old_quarter.five_ways_well_d` | old_quarter | 18, 14 | overflow standing place for `spot.old_quarter.five_ways_well` (the edge of the well at the Five Ways) |
| `spot.old_quarter.five_ways_well_e` | old_quarter | 17, 13 | overflow standing place for `spot.old_quarter.five_ways_well` (the edge of the well at the Five Ways) |
| `spot.old_quarter.five_ways_well_f` | old_quarter | 18, 15 | overflow standing place for `spot.old_quarter.five_ways_well` (the edge of the well at the Five Ways) |
| `spot.old_quarter.five_ways_well_g` | old_quarter | 18, 13 | overflow standing place for `spot.old_quarter.five_ways_well` (the edge of the well at the Five Ways) |
| `spot.old_quarter.five_ways_well_h` | old_quarter | 17, 12 | overflow standing place for `spot.old_quarter.five_ways_well` (the edge of the well at the Five Ways) |
| `spot.old_quarter.five_ways_well_i` | old_quarter | 18, 16 | overflow standing place for `spot.old_quarter.five_ways_well` (the edge of the well at the Five Ways) |
| `spot.old_quarter.five_ways_well_j` | old_quarter | 18, 12 | overflow standing place for `spot.old_quarter.five_ways_well` (the edge of the well at the Five Ways) |
| `spot.old_quarter.five_ways_b` | old_quarter | 12, 13 | overflow standing place for `spot.old_quarter.five_ways` (the Five Ways, beside the pedestal: the elders' corner) |
| `spot.old_quarter.five_ways_c` | old_quarter | 13, 14 | overflow standing place for `spot.old_quarter.five_ways` (the Five Ways, beside the pedestal: the elders' corner) |
| `spot.old_quarter.five_ways_d` | old_quarter | 15, 13 | overflow standing place for `spot.old_quarter.five_ways` (the Five Ways, beside the pedestal: the elders' corner) |
| `spot.old_quarter.five_ways_e` | old_quarter | 12, 12 | overflow standing place for `spot.old_quarter.five_ways` (the Five Ways, beside the pedestal: the elders' corner) |
| `spot.old_quarter.five_ways_f` | old_quarter | 11, 13 | overflow standing place for `spot.old_quarter.five_ways` (the Five Ways, beside the pedestal: the elders' corner) |
| `spot.old_quarter.five_ways_g` | old_quarter | 12, 14 | overflow standing place for `spot.old_quarter.five_ways` (the Five Ways, beside the pedestal: the elders' corner) |
| `spot.old_quarter.barbers_wall` | old_quarter | 14, 12 | Shade wall on the north side of the Five Ways: the barber's stool |
| `spot.old_quarter.barbers_wall_b` | old_quarter | 15, 12 | overflow standing place for `spot.old_quarter.barbers_wall` (shade wall on the north side of the Five Ways: the barber's stool) |
| `spot.old_quarter.barbers_wall_c` | old_quarter | 14, 13 | overflow standing place for `spot.old_quarter.barbers_wall` (shade wall on the north side of the Five Ways: the barber's stool) |
| `spot.old_quarter.barbers_wall_d` | old_quarter | 16, 12 | overflow standing place for `spot.old_quarter.barbers_wall` (shade wall on the north side of the Five Ways: the barber's stool) |
| `spot.old_quarter.chapel_steps` | old_quarter | 19, 11 | The street of Amurrum below the Hendursag chapel's steps: the beggar's place, the old men's sun |
| `spot.old_quarter.chapel_steps_b` | old_quarter | 21, 11 | overflow standing place for `spot.old_quarter.chapel_steps` (the street of Amurrum below the Hendursag chapel's steps: the beggar's place, the old men's sun) |
| `spot.old_quarter.fullers_vat` | old_quarter | 2, 13 | The fuller's vat and drying lines at the west end of the Lane of Ninšubur |
| `spot.old_quarter.fullers_vat_b` | old_quarter | 3, 13 | overflow standing place for `spot.old_quarter.fullers_vat` (the fuller's vat and drying lines at the west end of the Lane of Ninšubur) |
| `spot.old_quarter.house_of_uselli` | old_quarter | 5, 13 | Lane of Ninšubur, before the leatherworker's house |
| `spot.old_quarter.house_of_lummani_ili` | old_quarter | 7, 13 | Lane of Ninšubur, before the porter's house |
| `spot.old_quarter.house_of_wise_woman` | old_quarter | 10, 13 | Lane of Ninšubur, before Nīši-īnīšu's house |
| `spot.old_quarter.house_of_iddin_sin` | old_quarter | 2, 8 | Lane of Abisum, before Iddin-Sîn's house |
| `spot.old_quarter.house_of_apil_ilisu` | old_quarter | 8, 8 | Lane of Abisum, before Apil-ilišu's house |
| `spot.old_quarter.house_of_uri_liser` | old_quarter | 12, 8 | Lane of Abisum, before Uri-lišer's door, where he lends |
| `spot.old_quarter.house_of_balitum` | old_quarter | 4, 8 | Before the door (4, 9) of the house 1–6/10–11: Baliṭum's sons |
| `spot.old_quarter.house_of_balitum_b` | old_quarter | 5, 8 | overflow standing place for `spot.old_quarter.house_of_balitum` (before the door (4, 9) of the house 1–6/10–11: Baliṭum's sons) |
| `spot.old_quarter.house_of_beli_iddinam` | old_quarter | 9, 8 | Before the door (9, 9) of the house 9–10/10–11: Bēlī-iddinam's household |
| `spot.old_quarter.house_of_beli_iddinam_b` | old_quarter | 10, 8 | overflow standing place for `spot.old_quarter.house_of_beli_iddinam` (before the door (9, 9) of the house 9–10/10–11: Bēlī-iddinam's household) |
| `spot.old_quarter.house_of_nur_kabta` | old_quarter | 4, 13 | Before the door (4, 14) of the house 1–6/15–16: Nūr-Kabta's half |
| `spot.old_quarter.house_of_inanna_dingirmu` | old_quarter | 9, 13 | Before the door (9, 14) of the house 9–10/15–16: Inanna-dingirmu's half, across the party wall |
| `spot.old_quarter.surveyors_door` | old_quarter | 15, 8 | Before the door (15, 7) of the narrow house 15–16/1–6: Ana-Sîn-ēmid |
| `spot.old_quarter.house_of_nabi_shamash` | old_quarter | 26, 6 | Smiths' Alley, before the collector's house |
| `spot.old_quarter.house_of_sin_iribam` | old_quarter | 31, 6 | Smiths' Alley, before the scribe's house |
| `spot.old_quarter.jewellers_bench` | old_quarter | 34, 6 | Smiths' Alley: the jeweller's bench under an awning |
| `spot.old_quarter.jewellers_bench_b` | old_quarter | 33, 6 | overflow standing place for `spot.old_quarter.jewellers_bench` (smiths' Alley: the jeweller's bench under an awning) |
| `spot.old_quarter.smiths_alley_end` | old_quarter | 36, 6 | Before the door (36, 5) of rooms 34–38/1–4: the jeweller's house and strongbox |
| `spot.old_quarter.smiths_alley_end_b` | old_quarter | 37, 6 | overflow standing place for `spot.old_quarter.smiths_alley_end` (before the door (36, 5) of rooms 34–38/1–4: the jeweller's house and strongbox) |
| `spot.old_quarter.carpenters_door` | old_quarter | 35, 6 | Before the door (35, 7) of the house 33–38/8–9: the carpenter's yard |
| `spot.old_quarter.house_of_ahum` | old_quarter | 28, 11 | Before the door (28, 10) of the house 26–30/8–9: Ahum and Muhaditum |
| `spot.old_quarter.house_of_ahum_b` | old_quarter | 29, 11 | overflow standing place for `spot.old_quarter.house_of_ahum` (before the door (28, 10) of the house 26–30/8–9: Ahum and Muhaditum) |
| `spot.old_quarter.house_of_ahum_c` | old_quarter | 27, 11 | overflow standing place for `spot.old_quarter.house_of_ahum` (before the door (28, 10) of the house 26–30/8–9: Ahum and Muhaditum) |
| `spot.old_quarter.house_of_shamash_ili` | old_quarter | 22, 11 | Street of Amurrum, before the seal-cutter's house |
| `spot.old_quarter.house_of_kuni` | old_quarter | 25, 11 | Street of Amurrum, before Kunî's house |
| `spot.old_quarter.house_of_kuni_b` | old_quarter | 26, 11 | overflow standing place for `spot.old_quarter.house_of_kuni` (street of Amurrum, before Kunî's house) |
| `spot.old_quarter.house_of_nepeset_sin` | old_quarter | 30, 11 | Street of Amurrum, before Nēpešet-Sîn's son's house |
| `spot.old_quarter.house_of_imgur_sin` | old_quarter | 35, 11 | Street of Amurrum, before the old uncle's house |
| `spot.old_quarter.house_of_ili_remanni` | old_quarter | 37, 11 | Street of Amurrum, before the watchman's house |
| `spot.old_quarter.house_of_sin_ismeni` | old_quarter | 38, 11 | Before the door (38, 12) of the narrow house 38/13–16: Sîn-išmeni's own house |
| `spot.old_quarter.house_of_immertum` | old_quarter | 1, 18 | West end of the Lane of the Ovens: the widow's house |
| `spot.old_quarter.beer_house` | old_quarter | 3, 18 | Lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench |
| `spot.old_quarter.beer_house_b` | old_quarter | 4, 18 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_c` | old_quarter | 2, 18 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_d` | old_quarter | 5, 18 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_e` | old_quarter | 9, 18 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_f` | old_quarter | 10, 18 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_g` | old_quarter | 16, 18 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_h` | old_quarter | 17, 18 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_i` | old_quarter | 18, 18 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_j` | old_quarter | 19, 18 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_k` | old_quarter | 18, 19 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.beer_house_l` | old_quarter | 18, 17 | overflow standing place for `spot.old_quarter.beer_house` (lane of the Ovens before the door of the house 1–6/20–21: Lamassī's beer jars and bench) |
| `spot.old_quarter.house_of_nur_estar` | old_quarter | 6, 18 | Lane of the Ovens, before Nūr-Eštar's house |
| `spot.old_quarter.house_of_nur_estar_b` | old_quarter | 7, 18 | overflow standing place for `spot.old_quarter.house_of_nur_estar` (lane of the Ovens, before Nūr-Eštar's house) |
| `spot.old_quarter.reed_pitch` | old_quarter | 8, 18 | Lane of the Ovens: Mannašu's reed lean-to and stacked mats |
| `spot.old_quarter.house_of_baya` | old_quarter | 11, 18 | Lane of the Ovens, before the cook's house |
| `spot.old_quarter.house_of_ea_rim_ili` | old_quarter | 14, 18 | Lane of the Ovens: the bakery and its ovens |
| `spot.old_quarter.house_of_ea_rim_ili_b` | old_quarter | 15, 18 | overflow standing place for `spot.old_quarter.house_of_ea_rim_ili` (lane of the Ovens: the bakery and its ovens) |
| `spot.old_quarter.house_of_ea_rim_ili_c` | old_quarter | 13, 18 | overflow standing place for `spot.old_quarter.house_of_ea_rim_ili` (lane of the Ovens: the bakery and its ovens) |
| `spot.old_quarter.house_of_elmesum` | old_quarter | 20, 18 | Lane of the Ovens, before the barber's house |
| `spot.old_quarter.house_of_elmesum_b` | old_quarter | 21, 18 | overflow standing place for `spot.old_quarter.house_of_elmesum` (lane of the Ovens, before the barber's house) |
| `spot.old_quarter.house_of_lustasim_ili` | old_quarter | 25, 18 | Lane of the Ovens, before Luštašim-ilī's house |
| `spot.old_quarter.house_of_sha_nanaya` | old_quarter | 27, 18 | Lane of the Ovens, before Mattû's house, near the family house |
| `spot.old_quarter.house_of_ningal_ummi` | old_quarter | 31, 18 | Lane of the Ovens, before the midwife's house |
| `spot.old_quarter.house_of_ningal_ummi_b` | old_quarter | 30, 18 | overflow standing place for `spot.old_quarter.house_of_ningal_ummi` (Lane of the Ovens, before the midwife's house) |
| `spot.old_quarter.house_of_sin_uselli` | old_quarter | 34, 18 | Lane of the Ovens, before Sîn-uṣelli's house |
| `spot.old_quarter.house_of_sin_uselli_b` | old_quarter | 35, 18 | overflow standing place for `spot.old_quarter.house_of_sin_uselli` (Lane of the Ovens, before Sîn-uṣelli's house) |
| `spot.old_quarter.potters_pitch` | old_quarter | 36, 18 | Lane of the Ovens: the potter's wheel and drying jars |
| `spot.old_quarter.potters_pitch_b` | old_quarter | 37, 18 | overflow standing place for `spot.old_quarter.potters_pitch` (lane of the Ovens: the potter's wheel and drying jars) |
| `spot.old_quarter.potters_door` | old_quarter | 38, 18 | Before the door (38, 19) of the narrow house 38/20–22: the potter's house and kiln |
| `spot.old_quarter.potters_door_b` | old_quarter | 39, 18 | overflow standing place for `spot.old_quarter.potters_door` (before the door (38, 19) of the narrow house 38/20–22: the potter's house and kiln) |
| `spot.old_quarter.blind_lane` | old_quarter | 29, 21 | The blind alley beside the family house: where children and young men gather |
| `spot.old_quarter.blind_lane_house` | old_quarter | 29, 25 | Before the door (30, 25) of the house 31–38/25–26 off the blind alley: Iddin-Nanaya's household |
| `spot.old_quarter.blind_lane_house_b` | old_quarter | 29, 26 | overflow standing place for `spot.old_quarter.blind_lane_house` (before the door (30, 25) of the house 31–38/25–26 off the blind alley: Iddin-Nanaya's household) |
| `spot.old_quarter.blind_lane_house_c` | old_quarter | 29, 24 | overflow standing place for `spot.old_quarter.blind_lane_house` (before the door (30, 25) of the house 31–38/25–26 off the blind alley: Iddin-Nanaya's household) |
| `spot.old_quarter.blind_lane_b` | old_quarter | 29, 22 | overflow standing place for `spot.old_quarter.blind_lane` (the blind alley beside the family house: where children and young men gather) |
| `spot.old_quarter.blind_lane_c` | old_quarter | 29, 20 | overflow standing place for `spot.old_quarter.blind_lane` (the blind alley beside the family house: where children and young men gather) |
| `spot.old_quarter.blind_lane_d` | old_quarter | 29, 23 | overflow standing place for `spot.old_quarter.blind_lane` (the blind alley beside the family house: where children and young men gather) |
| `spot.old_quarter.blind_lane_e` | old_quarter | 29, 19 | overflow standing place for `spot.old_quarter.blind_lane` (the blind alley beside the family house: where children and young men gather) |
| `spot.old_quarter.south_lane` | old_quarter | 18, 25 | South end of the Lane of Hendursag: the watchman's turn |
| `spot.old_quarter.seal_booth` | old_quarter | 6, 24 | Lane of the Booths: the seal-cutter's booth |
| `spot.old_quarter.leather_booth` | old_quarter | 13, 24 | Lane of the Booths: the leatherworker's booth |
| `spot.old_quarter.scribe_booth` | old_quarter | 15, 24 | Lane of the Booths: Sîn-iribam's writing booth |
| `spot.old_quarter.house_of_halqilum` | old_quarter | 20, 6 | Smiths' Alley, west end: Halqilum's house |
| `spot.old_quarter.house_of_imguya` | old_quarter | 33, 11 | Beside the door (32, 12) of Imguya's house, Street of Amurrum |
| `spot.old_quarter.house_of_muzuse` | old_quarter | 24, 18 | Beside the door (23, 19) of Muzuše's house, Lane of the Ovens |
| `spot.old_quarter.house_of_appa` | old_quarter | 22, 18 | Before Appa's house, Lane of the Ovens |

## Corrections to people.md

Moved. All changes this file needs in `people.md`, `jobs.md`, `places.md`,
`heavens.md` and the client are listed once, in
[`townspeople.md`](townspeople.md#changes-required-in-other-world-files).
