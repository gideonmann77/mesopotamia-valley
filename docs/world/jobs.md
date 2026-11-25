# Jobs

Commissions that townspeople give the player, and the tutorial errands. Every
commission is built on something the record shows; what the giver says is the
**claim**; what is actually true is one of three hidden **variants**, drawn by the
engine from the game's seed when the job is first offered:

| Variant | Meaning |
|---|---|
| **sound** | The claim is real and lawful: the tablet, the debt or the right exists and holds. |
| **void** | The claim was real once but no longer holds: an edict broke it, a term ran out, a payment was made, or a rule the giver does not know defeats it. |
| **false** | The claim is untrue: the giver is lying, mistaken, or using the player. |

The variant weights are **invented** and are the content's suggestion; the engine
spec decides. Nothing shown to the player names the variant. The player learns it by
investigating (reading tablets, asking people, finding witnesses) and may act before
knowing.

## Conventions

- **Where and when**: the place and the earliest month (and day) the job can be
  offered, and until when.
- **Investigate**: what can be learned and where. Every fact the player can find
  is listed against the variant(s) it points to.
- **Resolutions**: *lawful* routes use tablets, witnesses, courts, oaths and
  payments; *unlawful* routes use force, forgery, bribery, false oaths or theft.
  The world does not judge; consequences follow from the city's logic
  (`laws.md`), witnesses and standing.
- **Reward** in grains of silver (180 = 1 shekel) or in kind. The protagonist may
  take a fifth of silver recovered for another as "hire" (law only — LE §14, RFix).
- **Standing** changes are written as faction and direction (+/−) with a size
  (small / medium / large); the engine sets numbers.
- **Historical basis** names the attested case and its source.

---

## Commissions

### `job.lost_sealed_tablet` — Ummī-ṭābat's lost tablet

| Field | Value |
|---|---|
| Giver | `person.ummi_tabat` |
| Where and when | `place.cook_shop`; from 8/VIII/Si 10 until 22/XII/Si 10 |
| Claim | "In month VI of the rebel year I repaid Sîn-rēmēni 4 shekels. He took the silver but said the tablet was mislaid and he would break it when he found it. Now he says I owe him 4 shekels and a fifth. Get me a certificate that the tablet is lost, so that it is broken when found." |
| Variants | **sound** (0.5): she repaid before two witnesses (the nephew and Lu-Ninšubura); Sîn-rēmēni kept the tablet to collect twice. **void** (0.25): the loan was a *qīptum* dated month X of Si 7, before the year-8 edict; it was probably void before she repaid, so neither owes the other anything except the silver she paid. **false** (0.25): she never repaid; she wants the certificate to escape the debt. |
| Investigate | Ask Lu-Ninšubura (sound: he saw the silver weighed); ask the nephew (sound: confirms; false: contradicts her about the month); read Sîn-rēmēni's tablet if obtained (void: dated Si 7 with ŠU.LÁ; sound and false: dated by Rim-Sin II); Bēltāni's gossip (false: Ummī-ṭābat boasted she "made the merchant forget"). |
| Lawful resolutions | Bring both parties and witnesses before the elders at `place.gate_of_nanna` to have a lost-tablet certificate sealed (`tablet.lost_tablet`); or bring the case to the judges, where the defendant (Sîn-rēmēni) may be ordered to swear he was not repaid; or negotiate a settlement and a tablet of no claim. |
| Unlawful resolutions | Steal the tablet from Sîn-rēmēni's house and break it; swear falsely as a witness; bribe a scribe to write a certificate without the creditor. |
| Consequences | A false oath by Sîn-rēmēni (sound) or by Ummī-ṭābat (false) falls under the heaven's oath domain if real (engine). Theft discovered: merchants −large, garrison −small; ward +small if the ward thinks the merchant deserved it. |
| Reward | 72 (0.4 shekel) and free meals for a month |
| When it is done | Ummī-ṭābat weighs two fifths of a shekel into your hand. "And you eat at my table for a month, and pay nothing." |
| Historical basis | Ur certificate for a lost sealed document of a baker, about Si 8 (UET 5 586); "to be broken when found" (NABU 1991/102); *qīptum* cancelled by edicts (Jacquet) — R1740 |

### `job.stolen_sheep` — Nanna's three ewes

| Field | Value |
|---|---|
| Giver | `person.zikir_ilisu` (for the temple flocks) |
| Where and when | `place.sheepfold`; from 1/IX/Si 10, recurs once in Si 11 |
| Claim | "Three of Nanna's sheep, marked by the shepherd's notch, were taken from the fold. They are in the yard of the cook-shop. The cook says she bought them. Make her produce her seller." |
| Variants | **sound** (0.4): the sheep are Nanna's; Ummī-ṭābat bought them from Yaškur-El without witnesses. **void** (0.2): the sheep were Nanna's, but the shepherd sold them himself to cover a lost hide; the sale is the shepherd's theft, not hers. **false** (0.4): the sheep are Ummī-ṭābat's own, bought at the fold last month; Zikir-ilišu wants to cover his own shortfall. |
| Investigate | The notch on the ears (sound/void: the temple's notch; false: no notch); the shepherd's boy (void: admits his master sold them); Yaškur-El (sound: denies, but had silver for the first time in months); who witnessed the sale (false: two neighbours did). |
| Lawful resolutions | Under LH §§9–11, the owner produces witnesses who know the sheep, the holder produces seller and witnesses; the case goes to the elders. A buyer without a seller is the thief. |
| Unlawful resolutions | Take the sheep back by night; frighten Yaškur-El into confessing; pay Zikir-ilišu to drop it. |
| Consequences | Ummī-ṭābat declared thief (sound, without the player finding Yaškur-El): ward −medium against the giver. Yaškur-El found: he is fined as the Ur III merchant was, and bears a grudge. |
| Reward | 1 sheep or 180 |
| When it is done | Zikir-ilišu has a ewe brought out of the fold for you. "Nanna's flock is the poorer by one, and you the richer." |
| Historical basis | LH §§9–11 (Westbrook); LE §40; Nippur 2046 BCE: the merchant Bukānum bought three sheep "declared to be stolen" and he and his guarantor "were declared to be the thieves" and fined 7 shekels — RFix |

### `job.pestle_boy` — The boy with the pestle

| Field | Value |
|---|---|
| Giver | `person.sin_remeni` |
| Where and when | `place.house_of_sin_remeni_rival`; from 15/X/Si 10 |
| Claim | "The boy the widow calls Pirhum was born to my slave woman, who died in the revolt. He was carried off from my house. He wears my pestle token. Bring him to me." |
| Variants | **sound** (0.3): the boy was born to Sîn-rēmēni's slave woman; the token is the pestle from the sale of his mother. **void** (0.3): the boy is that woman's son, but Sîn-rēmēni sold mother and child to a man of Uruk in Si 8 and was paid; he has no claim. **false** (0.4): the boy is a free foundling; Sîn-rēmēni saw the token and wants a boy for nothing. |
| Investigate | The token (all: a small clay pestle; sound/void: Sîn-rēmēni's household mark; false: a plain one sold in the booth lane); Lamassāni (all: found him at the gate in month XI of Si 8); Amat-Ninsun (void: remembers the woman leaving with a man of Uruk); Ištar-lamassī (void: knows the Uruk man; he died); Sîn-rēmēni's tablets (void: a sale tablet of mother and child, Si 8). |
| Lawful resolutions | The claimant swears to the boy's identity before an official; the holder may swear in return; the elders decide; a tablet of no claim settles it. A claimant may also be paid off. |
| Unlawful resolutions | Take the boy by force (LH §14 makes stealing a child capital if he is free); hide the boy; forge a sale tablet. |
| Consequences | Boy taken from Lamassāni: ward −large against whoever took him. Lamassāni loses the person who would make her funerary offerings: she says so. |
| Reward | 360 from Sîn-rēmēni; or nothing from Lamassāni except her blessing and mending for a year |
| When it is done | Sîn-rēmēni weighs out two shekels for you, and does not look at the boy. |
| Historical basis | BIN 7 41: a merchant demands "the pestle" for a boy raised to perform funerary care; pestle-crossing in child sales; LH §14 — RFix |

### `job.daughter_wet_nurse` — Urdu's daughter

| Field | Value |
|---|---|
| Giver | `person.urdu` |
| Where and when | `place.house_of_iddin_ningal`; from 1/XI/Si 10 |
| Claim | "In the revolt I gave my infant daughter to a wet-nurse from Uruk at the city gate. The nurse is gone. The girl is in the house of Balmunamhe. I want her back." |
| Variants | **sound** (0.4): the girl is Urdu's daughter, taken by the nurse and sold to Balmunamhe's household as a foundling slave. **void** (0.3): she is his daughter, but Balmunamhe's household has raised her for two years at its own cost and is owed reimbursement for upbringing and wet-nursing before she can be taken. **false** (0.3): the girl is not his; his daughter died, and he wants a child to sell. |
| Investigate | The nurse's kin in the Uruk huts (sound: she sold the girl; false: the infant died of fever in month X of Si 9); Balmunamhe's steward (void: they have a tablet of purchase and accounts of the nurse's barley); the girl's age and a birthmark Urdu describes (false: wrong). |
| Lawful resolutions | A house cannot be searched without an order from the judges, the mayor or the governor (inferred — R1740). Get the order; the father swears to her identity before an official; the household swears not to claim her; pay reimbursement if owed. |
| Unlawful resolutions | Enter the villa and take the child; pay the steward to bring her out. |
| Consequences | Searching without an order: merchants −large, garrison −small; Balmunamhe sues. |
| Reward | 270 |
| When it is done | Urdu weighs out a shekel and a half, holding the girl close as if someone might take her again. |
| Historical basis | Larsa about 1752: a man's son took a free girl from her wet-nurse "at the city gate of Larsa"; her father "finally found her in the house of Dādâ", swore to her identity before an official, and the other household swore by Šamaš, Marduk and Hammurabi not to claim her (RFix, Seri). Reimbursement for a child's upbringing and wet-nurse at Ur, Si 5 (SCT 42; R1740). |

### `job.pledged_son` — The pledged son

| Field | Value |
|---|---|
| Giver | `person.sin_liwwir` |
| Where and when | `place.masons_yard`; from 8/VIII/Si 10 |
| Claim | "My son Warad-Amurrum serves Iddin-Amurrum for my debt of 6 shekels. The king's decree broke the debt. Bring him home." |
| Variants | **void** (0.45): the debt is a *qīptum* loan dated month X of Si 7, before the year-8 edict; it is probably broken, and the boy is held without a debt. **sound** (0.35): the loan is dated month IV of Si 8, after the edict; it stands; the boy serves lawfully (but by LH §117 a family member serves three years, a law-only rule the creditor may ignore). **false** (0.2): Sîn-liwwir did not pledge his son; he sold him outright, and the sale tablet is in the cellar. |
| Investigate | Read the loan tablet in Iddin-Amurrum's cellar (the date and ŠU.LÁ decide sound/void); Warad-Amurrum (can read "year 7" on it: void); Bēltāni (false: Sîn-liwwir boasted of selling the boy for drink money); the scribe Awīl-ilim (wrote it; remembers the year). |
| Lawful resolutions | Petition the judges "according to the king's decree"; pay the debt (6 shekels and penalty); have the creditor swear to the date. |
| Unlawful resolutions | Steal the tablet and break it; help the boy run (Iddin-Amurrum may then seize Sîn-liwwir himself); swear falsely about the date. |
| Consequences | Warad-Amurrum freed: ward +medium, merchants −small. Boy runs: Iddin-Amurrum distrains Sîn-liwwir; the mason's corvée case worsens. |
| Reward | Sîn-liwwir has nothing; Warad-Amurrum offers to work for the player for a month |
| When it is done | Sîn-liwwir has nothing to give you. Warad-Amurrum says he will work a month for you, for nothing, if you will have him. |
| Historical basis | A son handed over for a father's debt (Ur III Umma, Lu-digira; RFug); LH §§114–117; distraint "never itself written down" (Moore); *qīptum* cancelled by edicts (Jacquet); the year-8 edict — R1740 |

### `job.sister_sold` — Ištar-lamassī's cousin

| Field | Value |
|---|---|
| Giver | `person.ishtar_lamassi` |
| Where and when | `place.uruk_huts`; from 15/IX/Si 10 |
| Claim | "My cousin Ahassunu was sold to Sîn-rēmēni by her brothers in the war for 5 shekels. Buy her back for me, or help her come to us." |
| Variants | **sound** (0.4): the sale is valid, with the brothers' oath to become slaves if she runs. **void** (0.3): the brothers had no right to sell her: she was married in Uruk, and only her husband's household could; the sale can be attacked. **false** (0.3): there was no sale; Sîn-rēmēni took her from the road and wrote a tablet afterwards with no true witnesses. |
| Investigate | The sale tablet (sound: two brothers' seals and Uruk witnesses; false: witnesses are Sîn-rēmēni's men); Ahassunu herself (all: what happened, as she saw it); Uruk people (void: she had a husband, a soldier now a prisoner). |
| Lawful resolutions | Buy her at the sale price or more (`tablet.sale_person`); challenge the sale before the judges (void/false); find the brothers. |
| Unlawful resolutions | Help her run: if the sale is sound, her brothers become slaves by their own oath when it is enforced; hide her (LH §16: harbouring a fugitive "at the herald's public proclamation" is capital, law only). |
| Consequences | Ahassunu runs: Sîn-rēmēni has the herald proclaim it; garrison asked to search the huts. Ahassunu freed by purchase: she offers to work for the player as a free woman. |
| Reward | Ištar-lamassī's reed mats for the house (`good.reed_mats` ×4) and her loyalty |
| When it is done | Ištar-lamassī brings four new reed mats for your house. "I made them myself. Ahassunu will not forget you, and neither will I." |
| Historical basis | Brothers sold their sister Ala-NE for 5 shekels (2026 BCE) and swore to become slaves if she ran away (RFix, Reid thesis); LH §16 (Roth) — R1740 |

### `job.weapon_oath` — Before the weapon of Ningublaga

| Field | Value |
|---|---|
| Giver | `person.ili_turam` |
| Where and when | `place.coppersmith`; from 1/XII/Si 10 |
| Claim | "Ili-ippalsam says I stole his set of hematite weights when I mended his vault door. The judges will make me swear before the weapon of Ningublaga. Find who took them before I must swear." |
| Variants | **sound** (0.4): Ilī-tūram is innocent; the weights were taken by Ummī-ṭābat's nephew, a brick robber who got in through the roof. **void** (0.2): the weights were never stolen: Ili-ippalsam pledged them to Šamaš-nāṣir and forgot (or "forgot"). **false** (0.4): Ilī-tūram took them, to copy them light. |
| Investigate | Ilī-tūram's workshop (false: a mould shaped like the duck weight); the nephew (sound: has one of the weights); Šamaš-nāṣir's list (void: "weights of Ili-ippalsam, as pledge"). |
| Lawful resolutions | Produce the thief or the pledge record before the court in `place.ningublaga_temple`; let Ilī-tūram swear (if he is innocent, he clears himself; if guilty, he swears falsely or refuses and loses). |
| Unlawful resolutions | Plant a weight on the nephew; persuade a witness to swear falsely. |
| Consequences | Refusal to swear is conceding (`law.oath_dispositive`). A false oath before the weapon is a matter for the oath domain if real (engine). |
| Reward | 180 or a copper knife and a set of true weights |
| When it is done | Ilī-tūram weighs out a shekel for you. "I will not have to swear. You do not know what that is worth to me." |
| Historical basis | In 1761 Uṣelli cleared himself of a theft accusation brought by Enamtisud by oath "before the weapon of Ningublaga" in the temple's courtyard (UET 5 254); a matched hematite weight set from a looted tomb near Abisum's house — R1740 |

### `job.stela_wording` — What the stela says

| Field | Value |
|---|---|
| Giver | `person.balmunamhe` |
| Where and when | `place.villa_of_balmunamhe`; from 15/I/Si 11 |
| Claim | "My grandfather appointed a field controller with a penalty 'according to the content of the stela'. The controller's son has let the field go to weed. Read me the stela, so I know what he must pay." |
| Variants | **sound** (0.3): the contract stands and the controller's son is liable; the penalty is whatever the elders decide, because the stela cannot be read for it. **void** (0.4): the contract was personal to the grandfather and the controller; both are dead; nothing binds the son. **false** (0.3): there is no such contract: Balmunamhe wants the son's field and is using the word "stela" to frighten him. |
| Investigate | Read the contract (sound/void: real; false: none in his archive); go to `place.gipar_court_c7` and try to read the stela (all: "very incompletely preserved"; nothing about field controllers can be read); Lipit-Ea the younger (all: the stela is a royal inscription, not necessarily laws; the Laws are known at Ur from a tablet copy). |
| Lawful resolutions | Take the contract to the elders; settle by payment and a tablet of no claim. A tenant has nothing before his harvest: he can pay after it, in month III. |
| Unlawful resolutions | Tell the son a penalty "from the stela" that the player made up. |
| Consequences | Teaching moment: the player learns the stela is not a law book (`codex.gipar_stela`). |
| Reward | 90 |
| When it is done | Balmunamhe weighs out half a shekel. "Now I know where I stand." |
| Historical basis | UET 5 420 (18/I/Si 5): Sîn-uballissu appoints Alum as field controller with a penalty "according to the content of the stela"; which stela and penalty were not read; Gipar stela UET 1 146 — R1740, N:law_and_disputes |

### `job.seized_runaway` — The young man at the tower

| Field | Value |
|---|---|
| Giver | `person.annum_pi_sin` |
| Where and when | `place.ganunmah`; from 8/XI/Si 10 |
| Claim | "Soldiers seized my slave at the gate in month IX and have kept him at the tower since. They say they will sell him. He is mine. Get him back." |
| Variants | **sound** (0.4): he is Annum-pî-Sîn's slave; the soldiers have held him over a month. **void** (0.3): he was Annum-pî-Sîn's slave, but he redeemed himself in Si 8 before witnesses; he is free. **false** (0.3): he is a free man from Uruk; Annum-pî-Sîn saw an opportunity. |
| Investigate | The young man (all: his story); Marduk-lamassašu (sound: kept him to sell); E-igidubi-isilim (void: witnessed the redemption); Ištar-lamassī (false: knows his family in the huts). |
| Lawful resolutions | Petition Abisum: officials who keep a seized runaway beyond a month are charged with theft (LE §50, law only); produce the owner's sale tablet or the redemption witnesses. |
| Unlawful resolutions | Bribe Rīš-Šamaš to let him out; buy him from the soldiers. |
| Consequences | Garrison −medium if the player embarrasses the colonel before Abisum; temple +medium if returned to Annum-pî-Sîn. |
| Reward | 180 |
| When it is done | Annum-pî-Sîn weighs out a shekel for you, as he promised. |
| Historical basis | LE §50 (Roth classification); slave self-redemption at Ur (1769, Ea-ṣilli; R1738); OB "agents of the king" and *rēdûm* detaining people (RFix) |

### `job.ransom` — The nephew among the prisoners

| Field | Value |
|---|---|
| Giver | `person.ilsu_ibbisu` |
| Where and when | `place.ganunmah`; from 1/X/Si 10 to 22/VI/Si 11 |
| Claim | "My nephew was taken at Larsa when the Babylonians came. He is held with other prisoners and can be ransomed through a merchant. I will repay you, or the temple will." |
| Variants | **sound** (0.5): the nephew is alive and ransomable for 30 shekels through a Babylonian merchant; repayment follows the order house, temple, palace. **void** (0.25): the nephew is already dead; the "ransom" offered by a go-between is a fraud. **false** (0.25): the nephew fought for the rebel and is wanted; ransoming him exposes the giver; Ilšu-ibbišu wants the player to carry the risk. |
| Investigate | Ipiq-Marduk (sound: a boat goes north with released men; void: knows the go-between is a cheat); Šumi-kum's list (false: the nephew is on it); letters (the player can send a letter north with a boat). |
| Lawful resolutions | Advance the silver through a merchant on a partnership-style tablet; recover it from the nephew's house, then the temple (LH §32, law only). |
| Unlawful resolutions | Pocket the silver; inflate the price "declared before the god". |
| Consequences | Nephew returned (sound): temple +large. Fraud exposed: merchants +small. |
| Reward | Repayment plus 180 |
| When it is done | Ilšu-ibbišu pays back what you laid out, and a shekel over. "The temple keeps its word, and so do I." |
| Historical basis | LH §32 (King); ransom through merchants "well attested"; Hammurabi ordered "ten shekels of silver" deposited "in the temple of Sin for the merchant dealing with his case"; Uruk's "house of prisoners" (1742–1740) — R1740, R1738, RFix |

### `job.partnership_dissolved` — Your father's capital

| Field | Value |
|---|---|
| Giver | The protagonist's own business; offered by `person.amat_ninsun` on the first day home |
| Where and when | `place.family_house`; from 1/VIII/Si 10 |
| Claim | "Little master, before you went north your father put his capital, twenty shekels and the textiles, into a partnership with Sîn-rēmēni. Now Sîn-rēmēni says he never had it, or that the revolt took it. Make him give back what is your father's." |
| Variants | **sound** (0.5): Sîn-rēmēni received it; the family's copy of the partnership tablet is deposited at the Hendursag chapel; he owes it, and denial can cost him sixfold (law only). **void** (0.2): he received it, but the father withdrew 12 shekels in Si 8 by a sealed receipt that is in Sîn-rēmēni's house; only 8 remain owed. **false** (0.3): there was no partnership: it was an interest loan written as a partnership to escape an edict, and the father knew it; the tablet is a disguise (AṢ §7, law only, later). |
| Investigate | Lu-Ninšubura's deposit (all: the family's tablet); Sîn-rēmēni's storehouse (void: the receipt); Awīl-ilim (false: wrote both "partnership" tablets for Sîn-rēmēni in Si 7, a trick he used often). |
| Lawful resolutions | Present the tablet and witnesses to the merchants at `place.merchants_assembly`, then to judges; demand an oath from Sîn-rēmēni. |
| Unlawful resolutions | Take goods from his storehouse to the value; destroy his receipt. |
| Consequences | Merchants judge the dispute among themselves first: winning there gives merchants +large; going to the Babylonians over the merchants' heads gives garrison +small, merchants −small. |
| Reward | The capital recovered (up to 3,600; sixfold if he denies and loses) |
| When it is done | Amat-Ninsun weighs the silver twice, then pushes it back to you. "Your father's capital, come home at last. It is yours." |
| Historical basis | LH §§100–107 (King); AṢ capital clause and §7 (Westbrook); no merchant partnership at Ur 1750–1738 found (silent) — R1740 |

### `job.abandoned_house` — The shut house

| Field | Value |
|---|---|
| Giver | `person.eriba_sin` |
| Where and when | `place.lane_of_booths` (the overseer's house; the shut house is `place.shut_villa`); from 15/IX/Si 10 |
| Claim | "The family of the shut house left the year before the Babylonians came. The colonel wants it, the people from Uruk will be living in it by spring, and a nephew says it is his. Find out whose it is, before the general decides for the ward." |
| Variants | **sound** (0.4): the nephew is the heir; the family's tablets are in the vault under the main room. **void** (0.3): the owner sold the house in Si 9 under hardship to Balmunamhe; the sale might be reversed by an edict (LE §39 by analogy) but no edict has come; Balmunamhe owns it now. **false** (0.3): the "nephew" is a stranger with a forged tablet; the owners are alive in Larsa. |
| Investigate | The vault (sound: tablets; entering it disturbs the family dead); Balmunamhe (void: the sale tablet, dated by Rim-Sin II); Ipiq-Marduk's boat register (false: the owners went to Larsa); the gatekeeper (all: who left and when). |
| Lawful resolutions | Bring the claimants before the mayor and elders at `place.gate_of_nanna`; the colonel's claim rests on nothing written. |
| Unlawful resolutions | Help the colonel take it; sell it to Balmunamhe with a forged tablet; strip the vault. |
| Consequences | Disturbing a vault: the family-dead domain if real (engine); the ward −medium if seen. |
| Reward | 270 from the heir, or a room in the house for the rest of the game |
| When it is done | Erība-Sîn weighs out a shekel and a half. "Now at least we know whose house it is." |
| Historical basis | No Ur or Larsa case 1763–1738 deals with confiscated rebel houses (silent); hardship sales returnable under edicts (CUSAS 10 18; Larsa practice); LH §§30–31 (King) — R1740 |

### `job.prebend_changed_sides` — The sweeper's prebend

| Field | Value |
|---|---|
| Giver | `person.alitum` |
| Where and when | `place.little_square`; from 22/IX/Si 10 |
| Claim | "Under the rebel, Apil-Ašnan bought my husband's sweeper prebend from my son and me for half its worth. A sale in hardship can be returned by the king's decree. Get it back." |
| Variants | **sound** (0.35): the sale was in hardship and under false pressure; the judges may return it on repayment of the price. **void** (0.35): no edict has been issued since the sale, so "the king's decree" does not reach it; the sale stands. **false** (0.3): there was no hardship: the silver paid for her son's schooling in Larsa. |
| Investigate | The sale tablet (all: dated 23/XI by Rim-Sin II); Apil-Ašnan's witnesses; letters from Qišti-Ea in Larsa (false: he thanks her for his school fees). |
| Lawful resolutions | Petition the judges; repay the price; or negotiate shared duty days. |
| Unlawful resolutions | Accuse Apil-Ašnan of being a rebel's man before Šumi-kum. |
| Consequences | Temple ±medium depending on the side. Using Šumi-kum's list: garrison +small, temple −large. |
| Reward | 90 and a share of the prebend's bread for a month |
| When it is done | Ālītum weighs out half a shekel. "And you shall have a share of the prebend's bread this month." |
| Historical basis | Apil-Ašnan bought the sweeper prebend from Qišti-Ea and Alitum under Rim-Sin II; prebends sold in hardship reversible under Larsa-tradition edicts; UET 5 263: an edict abused and the king deciding for the buyer — R1740, R1738 |

### `job.sin_mustal_arrears` — Sîn-muštal's accounts

| Field | Value |
|---|---|
| Giver | `person.ipiq_marduk` |
| Where and when | `place.toll_station`; from 8/XI/Si 10 |
| Claim | "By the word of the palace: Sîn-muštal owed the king, and the merchants of the quay answer for his arrears. Whoever owed Sîn-muštal now owes the palace. Find me his accounts, and the palace will remember you." |
| Variants | **sound** (0.35): Sîn-muštal's accounts show debts to the palace and debts owed to him; the palace's claim is real. **void** (0.35): the old arrears were remitted by Samsu-iluna's accession edict, and the newer ones were incurred as the rebel's governor, which the palace may not claim from the kārum. **false** (0.3): Ipiq-Marduk wants the debtors' names to collect for himself. |
| Investigate | The letter he hands over (who sealed it); the sealed house (breaking the seal needs an order); Sîn-rēmēni's basket of tablets; Rīš-Šamaš (the seal was re-rolled). |
| Lawful resolutions | Take the palace's letter to the judges for an order to open the house before witnesses (§11.5 of the engine; Abisum's men stand witness); deliver the accounts to Abisum, not the toll officer. |
| Unlawful resolutions | Break the seal; take Sîn-rēmēni's basket; use the debtors' names to collect. |
| Consequences | Merchants −large for exposing merchants to the palace; garrison +large. |
| Reward | 540 from the palace, or a debt list worth far more |
| When it is done | Ipiq-Marduk weighs out three shekels of the palace's silver. "The general will be pleased. Remember who paid you." |
| Historical basis | Sîn-muštal summoned with 1,800 gur and 7 minas "old arrears"; collected tax silver; rebel governor of Larsa; concession debts personal (AbB 11 169); accession edict remitted arrears — R1740 |

### `job.fish_debt` — Fish for the temple

| Field | Value |
|---|---|
| Giver | `person.shamash_nasir` (through `person.sin_mudammiq`) |
| Where and when | `place.house_of_shamash_nasir`; from 8/VIII/Si 10 |
| Claim | "Ubar-Ninazu owes the god's stores a barig and two sūtu of the king's fish, a year's worth from the rebel year, and my man gets nothing out of him but excuses. Collect it, and a fifth of what you bring in is yours." |
| Variants | **sound** (0.4): the debt is real and unpaid. **void** (0.3): Sîn-mudammiq has been taking a fish a day "for the temple" for a year: the debt is paid, but to Sîn-mudammiq. **false** (0.3): the debt tablet is dated 15/XII of the rebel year and was for fish delivered to the rebel's heralds; Šamaš-nāṣir wants it collected to hide the account. |
| Investigate | Ubar-Ninazu (void: his tally stick); Bēltāni (sound: buys his fish); the "house of heralds" account in Šamaš-nāṣir's house (false). |
| Lawful resolutions | Collect with witnesses; settle in silver at the fish price; have Sîn-mudammiq's takings counted. |
| Unlawful resolutions | Seize Ubar-Ninazu's boat; take his daughter (distraint, lawful only with a valid debt). |
| Consequences | Temple +medium if collected; ward +small if Sîn-mudammiq is exposed. |
| Reward | One fifth of what is collected |
| When it is done | Šamaš-nāṣir counts the baskets into the stores and gives you a fifth, as agreed. |
| Historical basis | UET 5 411 (15/XII/Rim-Sin II); the house-of-heralds account under the rebel (ARCHIBAB 4 p. 82); soldier-fishermen; temple fish sales — R1738, R1740 |

### `job.temple_silver` — Silver owed to Nanna

| Field | Value |
|---|---|
| Giver | `person.ili_ippalsam` |
| Where and when | `place.house_of_ili_ippalsam`; from 15/VIII/Si 10 |
| Claim | "Two men owe me a shekel each from the rebel year: Ili-ibnanni and Liter-ili. Collect it, and I can pay what I owe the god." |
| Variants | **sound** (0.4): both owe, and the debts stand (rebel dates did not void tablets). **void** (0.3): Ili-ibnanni died in the revolt; his house cannot pay; Liter-ili paid in barley which Ili-ippalsam did not record. **false** (0.3): the shekels were Nanna's silver, lent on without the temple's knowledge; Ili-ippalsam wants the debts collected before the Ganunmah asks. |
| Investigate | The tablets (all: dated by Rim-Sin II); Annum-pî-Sîn (false: "the god's silver" is owed directly to the temple); neighbours. |
| Lawful resolutions | Collect with witnesses; take the matter to the Ganunmah. |
| Unlawful resolutions | Threaten the debtors' families. |
| Consequences | Temple learns of the silver: Ili-ippalsam's standing falls; he leaves sooner. |
| Reward | One fifth of what is collected, and a seat at his table |
| When it is done | Ili-ippalsam takes the silver for the god and gives you a fifth of it. "Eat at my table tonight." |
| Historical basis | UET 5 324, 302: 5 shekels borrowed "jointly from the god Nanna and Sin-išmeanni", 1 shekel lent on, 1 shekel "belonging to the temple of Sin" — R1740, N:law_and_disputes |

### `job.corvee_karra_utu` — The work at Karra-Utu

| Field | Value |
|---|---|
| Giver | `person.sin_liwwir` |
| Where and when | `place.masons_yard`; from 1/IV/Si 11 |
| Claim | "The chief mason is suing me because nobody has done the corvée the three of us owe at Karra-Utu. Hire a labourer among the soldiers for me. I have no silver to do it myself." |
| Variants | **sound** (0.5): the corvée is owed and must be done. **void** (0.25): the corvée belongs to Sîn-nādin-aplim, who has fled; the ward overseer should reassign it. **false** (0.25): Ibbi-Ilabrat is pressing the suit to extort silver, as he was once rebuked for doing. |
| Investigate | Erība-Sîn (void: the ward's list); the masons (false: tell of the old letter of rebuke); Yaškur-El (all: will go for a month's barley). |
| Lawful resolutions | Hire a labourer (`service.labour_month`) and send him; or have the ward reassign the duty. |
| Unlawful resolutions | Send Yaškur-El under a false name. |
| Consequences | Ward +medium. |
| Reward | Sîn-liwwir's labour for a month |
| When it is done | Sîn-liwwir has no silver to give, but he says he will work for you for a month, whenever you call on him. |
| Historical basis | UET 5 268 (19/IV(V)/Si 11): "hire a labourer among the *rēdûm* soldiers"; the letter rebuking Ibbi-Ilabrat — R1738, R1740 |

### `job.land_rebel_purchase` — A new date for old land

| Field | Value |
|---|---|
| Giver | `person.annum_pi_sin` |
| Where and when | `place.gate_of_nanna`; from 1/XI/Si 10 |
| Claim | "My land purchase is dated by Rim-Sin. Arrange for the seller to seal a new tablet of the same sale, dated now, with 'after the decree of the king'." |
| Variants | **sound** (0.4): the sale was fair; the seller is willing for a fee. **void** (0.3): the seller sold under duress to pay a rebel's levy and will not seal again; the elders will not let a new tablet be sealed honestly. **false** (0.3): the land was the palace's, granted by the rebel; any new tablet is a forgery of title. |
| Investigate | The seller, Iddin-Sîn (`person.iddin_sin_annum_pi_ningal`); the original tablet (false: "from the palace"). |
| Lawful resolutions | A new sealed sale with the living seller and witnesses (sound). |
| Unlawful resolutions | Have Awīl-ilim write the tablet with false witnesses. |
| Consequences | Forgery discovered by Šumi-kum: garrison −large; temple +medium if it holds. |
| Reward | 540 |
| When it is done | Annum-pî-Sîn weighs out three shekels and turns the new tablet over in his hands, smiling at the date. |
| Historical basis | Annum-pî-Sîn bought land 9/XII of the rebel year; land from the rebel palace the likeliest target for review (inference); "after the decree of the king" (Moore); forgery cases silent — R1740 |

### `job.brick_robbers` — The king's bricks

| Field | Value |
|---|---|
| Giver | `person.marduk_lamassasu` |
| Where and when | `place.gate_tower_post`; from 8/IX/Si 10 to 22/I/Si 11 |
| Claim | "Baked bricks walk off the south tower every night, merchant, and they are the king's bricks. Find me the thieves." |
| Variants | **sound** (0.4): a ring of brick robbers meets at the Reed Boat and sells to the mason's yard, where the chief mason Ibbi-Ilabrat stacks the king's bricks as his own; he is the man to name. **void** (0.3): the bricks are no one's: the king ordered the wall destroyed, not kept; taking rubble is ordinary at Ur. **false** (0.3): the colonel himself sells the bricks and wants others blamed. |
| Investigate | The rubble at night; Bēltāni's back room; Ibbi-Ilabrat's stacks; Pirhum (knows the hiding place). |
| Lawful resolutions | Report to Abisum with witnesses; name the receiver before the judges (`denounce`). |
| Unlawful resolutions | Take a share; blackmail Bēltāni (LH §109 makes it capital for her, law only). |
| Consequences | Ward −large if neighbours are named. |
| Reward | 180 |
| When it is done | Marduk-lamassašu weighs out a shekel. "The king's bricks stay in the king's wall, what is left of it." |
| Historical basis | Robbing baked brick from ruins was normal at Ur (UE VII p. 20; Stone et al. 2021); the slighted wall — R1740 |

### `job.edict_disguise` — Before the next decree

| Field | Value |
|---|---|
| Giver | `person.iddin_amurrum` |
| Where and when | `place.grain_merchant`; from 1/X/Si 11 |
| Claim | "People say a new decree will come. Get my barley debtors to seal new tablets calling my loans 'partnerships'. Partnerships are not broken." |
| Variants | **sound** (0.2): some loans really were shares in his grain trade. **void** (0.4): no decree is coming; there is nothing to protect. **false** (0.4): all are consumption loans, and disguising them is the fraud the edicts punish sixfold. |
| Investigate | The debtors; the loans' wording. |
| Lawful resolutions | Rewrite only the true partnerships. |
| Unlawful resolutions | Rewrite all. |
| Consequences | Ward −medium if debtors learn the trick. |
| Reward | 270 |
| When it is done | Iddin-Amurrum weighs out a shekel and a half. "Now let the king decree what he likes." |
| Historical basis | AṢ §7 (Westbrook, law only, later); creditors racing an anticipated edict (RFix) |

---


## Machine data

Rendered into `jobs.json` (engine §3.9). Values are **invented** game values unless
the job's text cites otherwise.

**General rules for every commission above.** `giver` is the Giver's person id
(for `job.partnership_dissolved`, `person.amat_ninsun`, who tells him of it on his
first night home). `available.from` and `until` come from "Where and when" (a day
written 1, 8, 15 or 22); "recurs once in Si 11" gives `available.again`, the same
day and month a year later (a second offer, once the first is closed). The district
of the place named first in "Where and when" is `available.district`: the giver must
be met there, so that place is one where his schedule puts him (`check-content`
checks it). `truth_weights` are the Variants' weights ×1000 (listed below; the
Variants text and this table agree). `variants` are the three Variant texts.
`claim_text` is the Claim. **Clues** are the rows of the [Clues](#clues) table below,
not the Investigate column, which summarises them for the reader. `laws` are the ids
of `laws.md` whose paragraphs the job's Historical basis or Consequences cite.
`deadline_days` is 16, or the number of playable days from `available.from` to
`until` when that is more. A commission's `mark` is **inferred** (it is built on the
attested case its Historical basis names; its people's parts in it are invented) and
its `source` is "jobs.md: " and the Historical basis. The `success` beat is the "When it is
done" row: what the giver says or does as he pays, in the world's voice, so that rewards in
kind that have no engine field (meals, a seat at a table, a share of bread) are spoken, not
lost. The Reward column is the designer's note of the reward (kept in `note`). The heading's
title is the commission's name in the ledger: a plain label from the giver's side that never
presupposes which variant holds. Other
beats use the engine's stock lines. The Lawful and Unlawful resolutions and the
Consequences describe the city's response, which the engine's rules produce; they
are kept in `note`.

For a `culprit` job, `claim.against` is the person the sound variant names: under
`sound` naming him before the judges (`denounce`) is upheld; under `false` the giver
is the culprit and naming him is upheld; under `void` there was no crime, and the job
closes by reporting so (`return_job` with `void`).

| Job | `mode` | `claim` (kind; against; subject; amount in grains) | `truth_weights` s / v / f | `template` / tablet | `reward` |
|---|---|---|---|---|---|
| `job.lost_sealed_tablet` | scripted | document; `person.sin_remeni`; —; — | 500 / 250 / 250 | `tablet.qiptum_loan` (Sîn-rēmēni's copy: dated X/Si 7 under `void`, Rim-Sin II otherwise) | grains 72 |
| `job.stolen_sheep` | scripted | goods; `person.ummi_tabat`; `good.sheep`; — | 400 / 200 / 400 | — | goods `good.sheep` ×1 |
| `job.pestle_boy` | scripted | person; `person.lamassani`; `person.pirhum`; — | 300 / 300 / 400 | — | grains 360 |
| `job.daughter_wet_nurse` | scripted | person; `person.balmunamhe`; —; — | 400 / 300 / 300 | — | grains 270 |
| `job.pledged_son` | scripted | person; `person.iddin_amurrum`; `person.warad_amurrum`; — | 350 / 450 / 200 | `tablet.pledge_person` | grains 0 (Warad-Amurrum's offer of work is a beat) |
| `job.sister_sold` | scripted | person; `person.sin_remeni`; `person.ahassunu`; — | 400 / 300 / 300 | `tablet.sale_person` | goods `good.reed_mats` ×4 |
| `job.weapon_oath` | scripted | defence; `person.ili_ippalsam`; —; — | 400 / 200 / 400 | — | grains 180 |
| `job.stela_wording` | scripted | silver; role `farmer`; —; 180–360 | 300 / 400 / 300 | — | grains 90 |
| `job.seized_runaway` | scripted | person; `person.marduk_lamassasu`; —; — | 400 / 300 / 300 | — | grains 180 |
| `job.ransom` | scripted | silver; `person.ilsu_ibbisu`; —; 1800 | 500 / 250 / 250 | `tablet.silver_loan` | grains 180 plus the repayment |
| `job.partnership_dissolved` | scripted | silver; `person.sin_remeni`; —; 3600 | 500 / 200 / 300 | `tablet.partnership` | percent 100 (his own capital) |
| `job.abandoned_house` | scripted | document; —; `place.shut_villa`; — | 400 / 300 / 300 | `tablet.house_rental` | grains 270 |
| `job.prebend_changed_sides` | scripted | document; `person.apil_ashnan`; —; — | 350 / 350 / 300 | `tablet.sale_goods` (the prebend sale, 23/XI of the rebel year) | grains 90 |
| `job.sin_mustal_arrears` | scripted | document; —; `place.house_of_sin_mustal`; — | 350 / 350 / 300 | `tablet.letter` (the palace's letter about the arrears, which the giver hands over) | grains 540 |
| `job.fish_debt` | scripted | goods; `person.ubar_ninazu`; `good.dried_fish`; — | 400 / 300 / 300 | `tablet.receipt` | percent 20 |
| `job.temple_silver` | debt | silver; `{debtor}` drawn among muškēnum of the ward; —; 180–360 | 400 / 300 / 300 | `tablet.silver_loan`, dated by Rim-Sin II; `loan_types` `simple`; `void_reasons` `paid`, `rebel_doubted`; `false_kinds` `invented` | percent 20 |
| `job.corvee_karra_utu` | scripted | defence; `person.ibbi_ilabrat`; —; — | 500 / 250 / 250 | — | grains 0 (Sîn-liwwir's labour is a beat) |
| `job.land_rebel_purchase` | scripted | document; — (the seller, unnamed); —; — | 400 / 300 / 300 | `tablet.sale_goods` (the land, 9/XII of the rebel year) | grains 540 |
| `job.brick_robbers` | scripted | culprit; `person.ibbi_ilabrat`; —; — | 400 / 300 / 300 | — | grains 180 |
| `job.edict_disguise` | scripted | document; — (his barley debtors, unnamed); —; — | 200 / 400 / 400 | `tablet.qiptum_loan` | grains 270 |

`job.temple_silver` is a debt job: its claim text becomes "{debtor} has owed me {amount}
since the rebel year. Collect it, my brother, and I can pay what I owe the god." The two named
debtors of its record (Ili-ibnanni, Liter-ili) are not people of the game; its
Variants text is kept as a note.

### Clues

One row per clue (engine §3.9 `clues`): the investigate method, its target, and
what it yields under each variant. "all" applies to every variant without a text of
its own; "—" leaves that variant the target's neutral line ("he knows nothing of
it"). A `read` row is what the player makes out of the job's tablet once he holds
it; an `examine` of a place is what he finds there (people the game does not name,
such as a nephew, a steward or the masons, are found at their place). The texts
never name the variants: each one is what a person says or what a thing shows, so a
careful player who follows two or three rows can tell the variants apart and a
careless one who follows one cannot. `check-content` requires every pair of variants
with non-zero weight to differ in at least one row.

| Job | Method | Target | all | sound | void | false |
|---|---|---|---|---|---|---|
| `job.lost_sealed_tablet` | ask_witness | `person.lu_ninshubura` | — | "In month VI I watched her weigh four shekels into Sîn-rēmēni's pan. He said the tablet was at home. It was not a thing he would forget." | "I saw her weigh four shekels to him in month VI. An old debt, she said, from before the troubles; she paid it anyway, to be done with him." | "I heard of a repayment from her own mouth. I was not there." |
| `job.lost_sealed_tablet` | examine | `place.cook_shop` | — | Her nephew, sweeping the yard: "I counted the silver into her purse that morning, month VI, and walked with her to the quay." | Her nephew, sweeping the yard: "She paid him in month VI. My uncle borrowed that silver years ago, before the king's decree." | Her nephew, sweeping the yard: "She paid in month VIII — no, VI. Ask her." He goes back to his broom. |
| `job.lost_sealed_tablet` | read | — | — | The date line names Rim-Sin, king, month II of his year. | The date line names a year of Samsu-iluna, month X; the loan word is ŠU.LÁ, a loan without interest. | The date line names Rim-Sin, king, month II of his year. |
| `job.lost_sealed_tablet` | ask_witness | `person.beltani` | — | "Ummī-ṭābat? She pays her beer on the day. Always has." | "Ummī-ṭābat? She pays her beer on the day. Always has." | "She was boasting here last month that she made the merchant forget." |
| `job.stolen_sheep` | examine | `place.cook_shop` | — | Three ewes in the cook-shop yard, each with a double notch cut in the left ear. | Three ewes in the cook-shop yard, each with a double notch cut in the left ear. | Three ewes in the cook-shop yard with whole ears. Her neighbours say they saw her buy them at the fold last month, and stood as witnesses. |
| `job.stolen_sheep` | examine | `place.sheepfold` | — | The shepherd's boy: "Three ewes went in the night. The dogs did not bark." | The shepherd's boy, out of his master's hearing: "He sold three ewes himself, to cover a hide he lost. Don't say I said it." | The shepherd's boy: "The count has been short since summer, and the overseer knows it." |
| `job.stolen_sheep` | ask_witness | `person.yaskur_el` | — | "I never saw any sheep." He paid off his slate at the Reed Boat this month, with silver nobody knew he had. | "I bought nothing and sold nothing. Ask the shepherd where his new silver came from." | "The cook bought her ewes at the fold, in daylight. Everyone saw." |
| `job.pestle_boy` | examine | `person.pirhum` | — | A small clay pestle on a cord, stamped with a sign like a reed fence: the mark Sîn-rēmēni puts on his household's things. | A small clay pestle on a cord, stamped with a sign like a reed fence: the mark Sîn-rēmēni puts on his household's things. | A small clay pestle on a cord, plain, of the kind sold for a grain in the booth lane. |
| `job.pestle_boy` | ask_witness | `person.lamassani` | "I found him at the gate in month XI of year 8, alone, with that pestle round his neck." | — | — | — |
| `job.pestle_boy` | ask_witness | `person.amat_ninsun` | — | "Sîn-rēmēni's slave woman had a little boy, yes. She died in the fighting, I heard." | "I saw her go down to the quay in year 8 with the child on her hip and a man of Uruk beside her." | "His slave woman had no child that I ever saw." |
| `job.pestle_boy` | ask_witness | `person.ishtar_lamassi` | — | — | "There was a man of Uruk in the huts who had bought a woman and her boy from a merchant here. He died last winter." | — |
| `job.pestle_boy` | examine | `place.house_of_sin_remeni_rival` | — | His baskets hold sales of tin and wool, and the purchase of a slave woman, years ago. | Among his tablets: a sale of a woman and her small son to a man of Uruk, year 8, sealed and witnessed. | His baskets hold sales of tin and wool; no sale or purchase of people. |
| `job.daughter_wet_nurse` | examine | `place.uruk_huts` | — | The nurse's sister: "She sold the baby to a rich house in the south for barley, and went home to Uruk." | The nurse's sister: "She gave the baby to a rich house in the south, and they fed her barley for a year to go on suckling it." | The nurse's sister: "Urdu's baby died of fever in month X of year 9. I helped wash her." |
| `job.daughter_wet_nurse` | examine | `place.villa_of_balmunamhe` | — | The steward says the girl was bought as a foundling, but cannot find the tablet. She has the birthmark Urdu described, on the left shoulder. | The steward shows a tablet of purchase and two years of accounts: barley for the nurse, wool for the child. She has the birthmark Urdu described. | The steward shows a tablet of purchase. The girl is a year older than Urdu's daughter would be, and has no birthmark. |
| `job.pledged_son` | read | — | — | The tablet is dated month IV of year 8 of Samsu-iluna, after the king's decree. | The tablet is dated month X of year 7 of Samsu-iluna; the loan word is ŠU.LÁ, a loan without interest. | The tablet is dated month IV of year 8. Beneath it in the cellar lies a second tablet: the boy sold outright, for 6 shekels. |
| `job.pledged_son` | ask_witness | `person.warad_amurrum` | — | "It was written the summer after the decree. My father wept when he sealed it." | "I have learned a few signs down there. There is a seven on it, by the month." | "My father took the silver and did not look back. They told me I would never go home." |
| `job.pledged_son` | ask_witness | `person.beltani` | — | "Sîn-liwwir drinks, but he pays." | "Sîn-liwwir drinks, but he pays." | "He was boasting at the Reed Boat that he sold the boy for drink money." |
| `job.pledged_son` | ask_witness | `person.awil_ilim` | — | "I wrote it after the decree; I put in no interest. The edict had just been cried." | "I wrote it in the winter of year 7: a qīptum, before the decree." | "I wrote two tablets for Sîn-liwwir: a loan, and then a sale of the boy." |
| `job.sister_sold` | read | — | — | Two brothers' seals; as witnesses, three men of Uruk with their fathers' names. | Two brothers' seals; as witnesses, three men of Uruk with their fathers' names. | No brother sealed it. The witnesses are Sîn-rēmēni's porters and his boatman. |
| `job.sister_sold` | ask_witness | `person.ahassunu` | — | "My brothers sold me at the gate of Uruk for five shekels, and swore they would be slaves if I ran." | "My brothers sold me at the gate, though I had a husband. The Babylonians took him prisoner." | "I was on the road from Uruk with a water jar. His men put me in a cart. I never saw my brothers." |
| `job.sister_sold` | examine | `place.uruk_huts` | — | People from Uruk: "Her brothers sold her in the hungry year. With no husband or father living, it was theirs to do." | People from Uruk: "She was married there. Her husband is a soldier the Babylonians hold." | People from Uruk: "Her brothers are still in Uruk. They ask after her." |
| `job.weapon_oath` | examine | `place.coppersmith` | — | Tools and scrap; no moulds for weights. | Tools and scrap; no moulds for weights. | Under a mat, a clay mould shaped like a duck weight, its inside blackened. |
| `job.weapon_oath` | examine | `place.cook_shop` | — | Ummī-ṭābat's nephew has a hematite duck weight in his bundle. He says he found it. | Ummī-ṭābat's nephew has nothing but a broom and a bruise. | Ummī-ṭābat's nephew has nothing but a broom and a bruise. |
| `job.weapon_oath` | examine | `place.house_of_shamash_nasir` | — | Šamaš-nāṣir's list of pledges names no weights. | Šamaš-nāṣir's list of pledges: "a set of weights of Ili-ippalsam, hematite, as pledge." | Šamaš-nāṣir's list of pledges names no weights. |
| `job.stela_wording` | examine | `place.villa_of_balmunamhe` | — | In his archive: a field contract of year 5, sealed, naming the controller "and his heirs". | In his archive: a field contract of year 5, sealed, naming the controller alone; it says nothing of heirs. | His archive holds leases and receipts; no contract with any field controller. |
| `job.stela_wording` | examine | `place.gipar_court_c7` | Most of the stone is broken away. Nothing about field controllers can be read on what is left. | — | — | — |
| `job.stela_wording` | ask_witness | `person.lipit_ea_younger` | "That stone is the king's own words about his deeds; nobody has read laws off it. If you want Hammurabi's laws, we have them on a tablet copy, here in the school." | — | — | — |
| `job.stela_wording` | visit_debtor | — | — | "My father served the old man's family. The field is weeds; I know it." | "That was my father's bargain, and my father is dead." | "That field was never held of anyone. It is ours." |
| `job.seized_runaway` | examine | `place.gate_tower_post` | — | The young man: "I ran from Annum-pî-Sîn in the revolt. I am sorry for it." | The young man: "I bought myself free in year 8. There was a witness." | The young man: "I am a free man of Uruk. I came to sell reeds." |
| `job.seized_runaway` | ask_witness | `person.marduk_lamassasu` | — | "We have held him over a month. Nobody came for him, so he will be sold." | "We hold him until someone proves whose he is." | "We hold him until someone proves whose he is." |
| `job.seized_runaway` | ask_witness | `person.e_igidubi_isilim` | — | "I know him by sight. Annum-pî-Sîn's man." | "I watched him weigh out his own price to Annum-pî-Sîn in year 8, at the Ganunmah." | "I do not know him." |
| `job.seized_runaway` | ask_witness | `person.ishtar_lamassi` | — | "I do not know him." | "I do not know him." | "I know his mother in the huts. They are free people, from Uruk." |
| `job.ransom` | ask_witness | `person.ipiq_marduk` | — | "A boat goes north next month with released men of Larsa. His name is on its list." | "I know that go-between. He sold the same ransom to two families last month." | "Why do you want that name?" He writes something down. |
| `job.ransom` | examine | `place.house_of_abisum` | — | Šumi-kum's list of men who served the rebel does not name the nephew. | Šumi-kum's list of men who served the rebel does not name the nephew. | Šumi-kum's list of men who served the rebel names the nephew. |
| `job.partnership_dissolved` | examine | `place.hendursag_chapel` | Lu-Ninšubura brings out the family's deposit: a partnership tablet with Sîn-rēmēni, month XI of year 7, twenty shekels and textiles. | — | — | — |
| `job.partnership_dissolved` | examine | `place.house_of_sin_remeni_rival` | — | His storehouse holds tin and wool; no receipt with your father's seal. | In his storehouse basket: a receipt sealed by your father, year 8, for twelve shekels withdrawn. | His storehouse holds tin and wool; no receipt with your father's seal. |
| `job.partnership_dissolved` | ask_witness | `person.awil_ilim` | — | "A partnership like any other. I wrote it myself." | "A partnership like any other. I wrote it myself." | "I wrote that 'partnership' at Sîn-rēmēni's word. It was a loan at interest, written so a decree would pass it by. I wrote many such." |
| `job.abandoned_house` | examine | `place.shut_villa` | — | Under the main room, in the vault: the family's tablets, and a will naming the nephew among the heirs. | The vault is swept bare; the household's tablets have been taken away. | In the vault: tablets naming the owners; none names a nephew. |
| `job.abandoned_house` | ask_witness | `person.balmunamhe` | — | "I would buy it, if anyone could sell it." | He shows a sale tablet of the house, dated by Rim-Sin, year 9. | "I would buy it, if anyone could sell it." |
| `job.abandoned_house` | examine | `place.toll_station` | — | Ipiq-Marduk's register has no entry for the owners. | Ipiq-Marduk's register has no entry for the owners. | Ipiq-Marduk's register: the owners took a boat to Larsa in month II of year 9, with their goods. |
| `job.abandoned_house` | ask_witness | `person.nergal_hazir` | "They left in year 9, before the Babylonians came." | — | — | — |
| `job.prebend_changed_sides` | read | — | The sale is dated 23/XI by Rim-Sin; the price is ten shekels. | — | — | — |
| `job.prebend_changed_sides` | ask_witness | `person.apil_ashnan` | — | His witnesses admit he told her the rebel would take the prebend for nothing if she did not sell. | His witnesses say the sale was freely made, and no decree has been cried since. | His witnesses say she named her price and got it. |
| `job.prebend_changed_sides` | examine | `place.little_square` | — | Among Alitum's things, her son's letters from Larsa speak of hunger. | Among Alitum's things, her son's letters from Larsa speak of hunger. | Among Alitum's things, a letter from her son in Larsa thanks her for the silver for his school fees. |
| `job.prebend_changed_sides` | check_date | — | — | "A sale under threat can be undone by the judges, decree or no." | "No decree has been cried since that sale. The year-8 decree came before it." | "No decree has been cried since that sale." |
| `job.sin_mustal_arrears` | read | — | — | A letter sealed for the general: "Sîn-muštal's arrears are held against the kārum; open his house before witnesses." | A letter sealed for the general: "Sîn-muštal's arrears are held against the kārum; open his house before witnesses." | A letter about Sîn-muštal's arrears in the toll officer's own hand, sealed with his own seal. |
| `job.sin_mustal_arrears` | examine | `place.house_of_sin_remeni_rival` | — | In Sîn-rēmēni's basket, copies of Sîn-muštal's lists: what he owed the palace and what the kārum owed him, dated by Samsu-iluna. | In Sîn-rēmēni's basket, copies of the old arrears list, with a note that they were remitted at the king's accession; the newer debts are dated by Rim-Sin, at Larsa. | In Sîn-rēmēni's basket, copies of the old lists; on top, in a fresh hand, the debtors' names and nothing about the palace. |
| `job.sin_mustal_arrears` | ask_witness | `person.rish_shamash` | — | "The seal was re-rolled once, when the general's men took the lamps." | "The seal was re-rolled once, when the general's men took the lamps." | "The toll officer paid me to roll the seal again after he had been inside one night." |
| `job.fish_debt` | ask_witness | `person.ubar_ninazu` | — | "I owe it. The river has been poor." | He shows a tally stick: a notch for every basket Sîn-mudammiq took "for the temple", more than the eighty sila owed. | "The fish went to the rebel's heralds, by order, and nobody paid me for them." |
| `job.fish_debt` | ask_witness | `person.beltani` | — | "I buy his fish. He has sold nothing to the temple all year." | "I buy his fish when he has any." | "I buy his fish when he has any." |
| `job.fish_debt` | examine | `place.house_of_shamash_nasir` | — | Accounts of the stores; the fish is entered as owed to the temple. | Accounts of the stores; the fish is entered as owed to the temple. | An account headed "house of heralds", year of Rim-Sin: a shekel each from the houses of Kunî, Imguya and Sîn-iqīšam, and the king's fish, delivered. |
| `job.corvee_karra_utu` | ask_witness | `person.eriba_sin` | — | "The ward's list gives that corvée to your house, Sîn-liwwir's." | "The ward's list gives that corvée to Sîn-nādin-aplim's house, and he has fled." | "The ward's list gives that corvée to your house, Sîn-liwwir's." |
| `job.corvee_karra_utu` | examine | `place.masons_yard` | — | The masons: "The work at Karra-Utu is real, and three men short." | The masons: "Three men short since Sîn-nādin-aplim ran." | The masons tell of an old letter rebuking Ibbi-Ilabrat for pressing suits to squeeze silver. |
| `job.corvee_karra_utu` | ask_witness | `person.yaskur_el` | "I will go, for a month's barley." | — | — | — |
| `job.land_rebel_purchase` | read | — | — | The tablet names the seller, a man of the ward, and his father. | The tablet names the seller, a man of the ward, and his father. | The tablet says the land came "from the palace". |
| `job.land_rebel_purchase` | ask_witness | `person.eriba_sin` | — | "The seller lives by the canal. For a fee he would seal anything you like, and this one is even true." | "The seller died in the summer. His sons are children." | "That land was never his family's. The rebel gave it away." |
| `job.brick_robbers` | examine | `place.south_tower_rubble` | — | Fresh scrapes in the rubble at the foot of the tower, and the ruts of a cart. | Every house in the quarter has a few of these bricks in its wall; children carry them off by daylight. | Fresh scrapes in the rubble at the foot of the tower, and the ruts of a cart. |
| `job.brick_robbers` | examine | `place.tavern_reed_boat` | — | In Bēltāni's back room, men with brick dust on their hands talk of the mason's price. | Bēltāni's back room holds beer jars and a sleeping boy. | In Bēltāni's back room, a soldier of the tower counts silver from a sale of bricks. |
| `job.brick_robbers` | examine | `place.masons_yard` | — | Baked bricks stamped with Ur-Nammu's name, stacked behind the yard as Ibbi-Ilabrat's own. | Baked bricks from the ruins, stacked openly; the masons say the king's men never claimed them. | Baked bricks in stacks; the masons say soldiers bring them by night and take their price. |
| `job.brick_robbers` | ask_witness | `person.pirhum` | — | "I know where they hide them for the mason's cart." | "Everybody takes bricks." | "I saw soldiers loading bricks at night." |
| `job.edict_disguise` | read | — | — | The loans' wording: a share in his grain trade, profit and loss divided. | The loans' wording: barley lent for food, to come back at harvest. | The loans' wording: barley lent for food, to come back at harvest. |
| `job.edict_disguise` | ask_witness | `person.shumi_kum` | — | "There is talk at Babylon of a decree for the south." | "No decree is being drafted. The king has just given one." | "There is talk at Babylon of a decree for the south." |

### Job tablets

The tablet a commission's giver hands over, or that its clues read (engine §3.9
`tablet` and `tablet_date`): its date and its slot values under each variant ("all"
for every variant). Slots not listed are filled by the engine from the job's parties
and witnesses. A date is day/month/year name. A slot value is an id, a number, a name in
quotes, or a word in its two readings (`transliteration` = "English gloss", tablets.md
"Two readings of a slot"); the transliterations here are composed for the game.

| Job | Variant | Date | Slots |
|---|---|---|---|
| `job.lost_sealed_tablet` | void | 22/X/`yearname.si7` | — |
| `job.lost_sealed_tablet` | sound, false | 8/II/`yearname.rimsin2_lugal` | — |
| `job.pledged_son` | sound, false | 8/IV/`yearname.si8` | — |
| `job.pledged_son` | void | 22/X/`yearname.si7` | — |
| `job.sister_sold` | all | 15/VI/`yearname.si9` | — |
| `job.prebend_changed_sides` | all | 22/XI/`yearname.rimsin2_lugal` | `price` 1800; `good` `GIŠ.ŠUB.BA KISAL.LUḪ` = "the sweeper's prebend"; `amount` `1` = "one share" |
| `job.land_rebel_purchase` | all | 22/XII/`yearname.rimsin2_lugal` | `price` 1800; `good` `A.ŠÀ` = "field"; `amount` `6 IKU` = "6 iku" |
| `job.partnership_dissolved` | all | 22/XI/`yearname.si7` | `destination` `ŠU.BIR₄.KI` = "Subartu, the north" |
| `job.fish_debt` | all | 15/XII/`yearname.rimsin2_lugal` | `good` `good.dried_fish`; `amount` `60 GI.PISAN` = "60 baskets" |
| `job.sin_mustal_arrears` | all | 1/IX/`yearname.si10` | `recipient` `person.ipiq_marduk`; `message` `ri-ḫi-it Sîn-muš-tal a-na ka-ri-im ša-ak-na-at É-sú i-na IGI ši-bi pí-te` = "Sîn-muštal's arrears are charged to the kārum: open his house before witnesses." |
| `job.sin_mustal_arrears` | sound, void | — | `sender` `person.abisum` |
| `job.sin_mustal_arrears` | false | — | `sender` `person.ipiq_marduk` |
| `job.ransom` | all | 1/X/`yearname.si10` | — |
| `job.abandoned_house` | all | 22/VI/`yearname.si8` | `house` `É.DÙ.A 2 SAR` = "a built house of two sar" |
| `job.edict_disguise` | all | 22/VII/`yearname.si10` | — |

**Errands** (`mode: errand`; accepted when offered; offered on their `offer_on` trigger, so the Where and when of the Tutorial errands table describes the scene and is kept in `note`). `marks` are where the goal can be done when the goal itself names no place or person to go to: the places, or the people where their schedule has them, in the order the giver names them (engine §16 marks them on the map and the screen, those that can be done now first). `call` is what the person of the first mark calls out when the player passes him while the errand can be done with him (engine §16 "The buyer calls out"); "—" none. Goal forms: `have` counts what the player carries, and what he has eaten of it since it was asked (engine §16 "Goals that count what is carried"); `give` with goods (`item.bread` ×2, …; "a or b" accepts either) is met by handing them over (`give` with `job`), at home from the here view's verb:

| Errand | `offer_on` | `goal` | `marks` | `call` |
|---|---|---|---|---|
| `job.errand_weigh_silver` | `royal_pass_shown` | `give` to `person.ipiq_marduk`, `silver_grains` ≥ 36 (the toll on his tin, ⅕ shekel; invented) | — | — |
| `job.errand_bread_beer` | `first_enter:place.family_house` | `give` to `person.amat_ninsun`: `item.bread` ×2, `item.beer_bowl` or `good.beer` ×1 (carried, bought anywhere and in any order, before or after she asked) | `place.cook_shop` | — |
| `job.errand_read_number` | `first_meet:person.awil_ilim` | `read` (any tablet) | `person.awil_ilim` | — |
| `job.errand_greet` | `first_meet:person.eriba_sin` | `talk` with `topic: greet` | `place.lane_of_booths` | — |
| `job.errand_offering` | `first_enter:place.hendursag_chapel` | `rite` with `remedy.chapel_offering` | `place.hendursag_chapel` | — |
| `job.errand_hire_donkey` | `first_overloaded` | `hire` with `kind: donkey` | `place.donkey_yard` | — |
| `job.errand_eat` | `first_silver_weighed` | `have` `item.bread`, `qty` ≥ 1 (any bread, carried or eaten: the booths at dawn, the cook-shop, the Reed Boat) | `place.quay_market`, `place.cook_shop`, `place.tavern_reed_boat` | — |
| `job.errand_sell_tin` | `first_silver_weighed` | `sell` (any sale) | `person.sin_remeni`, `place.boat_landing` | "You there, off the boat — is that tin in your bundle? Show me; I buy for the House of the Quay." |
| `job.errand_go_home` | `first_silver_weighed` | `enter` `place.family_house` | — | — |
| `job.errand_present_to_elder` | `first_enter:place.family_house` | `talk` with `person.eriba_sin` | — | — |
| `job.errand_learn_signs` | `first_meet:person.eriba_sin` | `talk` with `person.awil_ilim` | — | — |
| `job.errand_find_work` | `first_meet:person.awil_ilim` | `accept_job` (any commission) | `place.merchants_assembly` | — |
| `job.errand_redeem_tablets` | `first_secret:person.amat_ninsun` | `give` to `person.ili_ippalsam`, `silver_grains` ≥ 216 (the shekel she borrowed and a fifth) | — | — |

**Errand returns** (`returns`): what the giver or the person paid hands back when the errand
is done, given to the player with the success beat (engine §16): goods, and tablets written
as the Job tablets table writes them (template, date, slots; a name in quotes is a person the
game does not draw, such as the player's dead father). "the player" is the holder. Goods
marked "eaten" are a meal set before him and eaten at once (the supper Amat-Ninsun makes of
the bread and beer).

| Errand | Goods | Tablet | Date | Slots |
|---|---|---|---|---|
| `job.errand_bread_beer` | `item.bread` ×1 eaten, `item.beer_bowl` ×1 eaten | — | — | — |
| `job.errand_redeem_tablets` | `item.copper_bowl` ×1 | `tablet.silver_loan` | 15/V/`yearname.si2` | `party_a` "Nanna-mansum"; `party_b` `person.imguya`; `amount` 540 |
| `job.errand_redeem_tablets` | — | `tablet.qiptum_loan` | 22/XII/`yearname.si2` | `party_a` "Nanna-mansum"; `party_b` `person.kuni`; `amount` 360 |

## Tutorial errands

Short errands in the first days. Each teaches one thing; the matching lesson in
`lessons.md` fires on its own engine trigger. They have no hidden variants.

| Id | Errand | Giver | Where and when | What the player does | What the giver says | Teaches | Reward | Basis |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `job.errand_weigh_silver` | Pay the toll | `person.ipiq_marduk` | `place.toll_station`, 1/VIII/Si 10 | Pays the toll: puts silver on the scale against stone weights until the beam balances | "Now the toll on your tin: a fifth of a shekel — thirty-six grains. Put the silver on my scale until the beam is level." | Silver is weighed, not counted; about 8.4 g a shekel; scales are true to about 5% | Passage into the city | R1740 (Hafford 2023; AbB 2 84) |
| `job.errand_bread_beer` | Bread and beer for the house | `person.amat_ninsun` | `place.family_house` → `place.cook_shop`, 1/VIII | Buys two loaves and a bowl of beer with grains of silver or a measure of barley, and hands them to her at home; she sets a loaf and the beer before him for supper | "There is nothing in the house to eat. Bring two loaves and a bowl of beer: the cook-shop down the lane sells both all day; take silver, or a little barley." | Small prices; barley as money; beer dearer than barley | Supper | R1740 (Farber) |
| `job.errand_read_number` | Read a number | `person.awil_ilim` | `place.school_house`, 8/VIII | Reads the number on a receipt (verticals and corner wedges) and says how many shekels | "Here is a receipt. Read me the number on it: the uprights are ones and the hooks are tens. How many shekels?" | Numbers 1–60 (`signs.md` tier 1) | 6 | invented |
| `job.errand_greet` | Greet people properly | `person.eriba_sin` | `place.lane_of_booths`, 8/VIII | Greets an awīlum, a priest, a soldier and an enslaved woman, choosing the right address | "You have forgotten how we speak here. Go and greet someone in the lane, and mind whether he is a man of standing, a priest or a slave." | The three legal classes and the four standings | Ward +small | inferred (classes from LH) |
| `job.errand_offering` | An offering at the chapel | `person.lu_ninshubura` | `place.hendursag_chapel`, 15/VIII | Offers flour and oil at the chapel and pours water for the family dead at home | "Leave a little flour and oil on Hendursag's altar. Your father did it every time he passed." | Chapels, the personal god, the dead under the floor | none | R1740 (chapels, vaults) |
| `job.errand_hire_donkey` | Hire a donkey | `person.amat_ninsun` (the donkey-man at the yard is the hire service) | `place.donkey_yard`, 15/VIII | Hires a donkey for a day for 10 sila of barley to carry the tin to the house | "You cannot carry all that tin on your back. Hire a donkey at the yard for the day; ten sila of barley, and not a grain more." | Hire prices; a donkey carries about 75 kg | Goods moved | R1740 (LE §10, LH §269; Weszeli) |
| `job.errand_eat` | Something to eat | `person.ipiq_marduk` | `place.toll_station`, 1/VIII, when the toll is paid | Buys bread: from Bēltāni at the quay booths at dawn, later at the cook-shop in the Old Quarter or the Reed Boat from the afternoon | "You have been on that boat since Larsa; eat something. Bēltāni sells bread and beer at the booths on the quay, but only at dawn; after that the cook-shop in the Old Quarter, and the Reed Boat opens in the afternoon." | Where food is sold, and when | none | invented |
| `job.errand_sell_tin` | Sell some of your tin | `person.ipiq_marduk` | `place.toll_station`, 1/VIII, when the toll is paid | Sells tin (or cloth) to Sîn-rēmēni at the landing steps, or at the House of the Quay later in the day | "Tin like yours is wanted. Sîn-rēmēni buys for the House of the Quay: he meets the boats at the landing steps at dawn and in the morning; after that ask for him at the House of the Quay, by the canal." | Who buys trade goods, and where | none | invented |
| `job.errand_go_home` | Your father's house | `person.ipiq_marduk` | `place.toll_station`, 1/VIII, when the toll is paid | Goes through the gate into the Old Quarter and finds the family house on the Lane of the Booths | "Nanna-mansum's son? Then your father's house is in the Old Quarter, on the Lane of the Booths: through the gate at the end of the quay and up the lane. Someone has kept it for you, they say." | Where home is | none | invented |
| `job.errand_present_to_elder` | Present yourself to the ward overseer | `person.amat_ninsun` | `place.family_house`, 1/VIII | Finds Erība-Sîn in the Lane of the Booths (morning, afternoon) or at the cook-shop at midday and talks with him | "Go and show yourself to Erība-Sîn, the overseer of the ward. He stands in the lane in the morning and again in the afternoon, and eats at the cook-shop at midday. He knows who lends and who cheats." | The ward and its overseer | Ward +small | invented |
| `job.errand_learn_signs` | Learn your signs | `person.eriba_sin` | `place.lane_of_booths`, 1/VIII | Finds Awīl-ilim at the House of Tablets (morning, midday) or in the lane in the afternoon | "The lane shuts its doors at nightfall: eat before evening and sleep under your own roof, the mats are no worse than the Reed Boat's. If you are short of silver, Ili-ippalsam lends, at a price; go to him before you go to anyone worse. And a merchant who cannot read his own tablets is a merchant who is cheated: Awīl-ilim teaches the signs at the House of Tablets, thirty grains a session." | How a day ends here, who lends, where reading is taught | none | invented |
| `job.errand_find_work` | Find work | `person.awil_ilim` | `place.school_house`, 1/VIII | Asks people about work and takes on a commission | "A man who can weigh and read can earn. Ask about work: at the House of the Quay, of the merchants, of anyone who seems busy; whoever has nothing will tell you who has." | Commissions come from asking | none | invented |
| `job.errand_redeem_tablets` | Your father's tablets | `person.amat_ninsun` | `place.family_house` → `place.house_of_ili_ippalsam`, when she confesses | Pays Ili-ippalsam the shekel she borrowed on the pledge and a fifth more, and takes back the copper bowl and two of his father's tablets | "Go to him and bring them home, little master. It was a shekel; he will want a fifth more, a shekel and a fifth. He sits in the Lane of the Booths in the morning and eats at the cook-shop at midday; the rest of the day he is at his house, by the lane." | A pledge is redeemed by paying the debt and its fifth; old tablets may be clay and nothing more after the king's decree | Ili-ippalsam: "A shekel and a fifth: the beam is level. Here is her bowl, and your father's tablets: Imguya's three shekels and Kunî's two, both from the second year of the king. Before his decree, mind you. Whether they are worth the clay they are written on, ask a judge — or ask Imguya." | inferred (pledges redeemed by repayment, LE §§22–24, LH §§114–116, King; the year-8 edict, R1740) |
