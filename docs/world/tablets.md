# Tablets

Every agreement in the game is a clay tablet. This file gives the templates the
engine fills in and the client draws.

## How a tablet proves itself (attested)

A contract proved itself by four things: its **year-name date**, its **witness
list** (names and fathers' names, ending "seal of the witnesses"), the **seals
rolled on a clay envelope** enclosing an inner tablet, and its **safekeeping** in the
holder's house (attested — R1740, ARCHIBAB 4 pp. 129–135). Inner tablet and envelope
often differ: in DCS 103 the inner tablet reads as a receipt and the envelope as a
loan (attested — R1740). Scribes sometimes signed as the last witness (attested —
R1740). Cancelling a debt meant physically **breaking** its tablet; a missing one
was declared void and "to be broken when found" (attested — R1740, NABU 1991/102). A
sealed tablet had a "mouth"; tablets could "lie, like mouths" or be "killed"
(attested — R1740, BMCR 2011.06.55). Contracts written after an edict sometimes add
"after the decree of the king" (attested — R1740, Moore 2020).

## Conventions

- **Slots** are written `{slot}`. Common slots:

  | Slot | Content |
  |---|---|
  | `{amount}` | a sum in its units: on the tablet "20⅓ GÍN", "1 GUR 2 BÁN"; in the translation "20⅓ shekels", "1 gur 2 ban". The line writes the commodity after it: "{amount} KÙ.BABBAR" / "{amount} of silver", "{amount} ŠE" / "{amount} of barley" |
  | `{party_a}`, `{party_b}` | personal names (syllabic, drawn as wedges until learned) |
  | `{father_a}`, `{father_b}` | fathers' names, after DUMU ("son of") |
  | `{witness_n}`, `{witness_father_n}` | 2–6 witnesses |
  | `{day}`, `{month}`, `{yearname}` | the date; `{yearname}` is an id from `calendar.md` |
  | `{due_month}` | month of repayment |
  | `{scribe}` | optional last witness, "the scribe" |

- **Two readings of a slot** (engine §3.8). A tablet shows two lines for each line of clay:
  the transliteration, which holds only what the scribe wrote (names, Sumerian logograms,
  Akkadian syllables, numbers), and the translation, which holds only English. Every slot
  therefore renders twice:

  | Slot type | Transliteration | Translation |
  |---|---|---|
  | person | the name | the name |
  | sum of silver | "1 MA.NA 20⅓ GÍN 5 ŠE" | "1 mina 20⅓ shekels 5 grains" |
  | sum of barley | "1 GUR 2 BÁN 5 SILA₃" | "1 gur 2 ban 5 sila" |
  | month, `{due_month}` | the number, "11" | the month in Roman numerals, "XI" |
  | day | the number | the number |
  | year name | the year name's signs as read ("sa-am-su-i-lu-na LUGAL") | the year name in English |
  | good | its **Written** form (`goods.md`), "AN.NA" | its name, "tin" |
  | text | a name as given; or a word in its two readings | the same name; or the gloss |

  A `text` slot holds either a **name** (a father's name, written the same in both lines) or
  a **word in its two readings**, written in world data as `` `transliteration` = "gloss" ``
  (`jobs.md` Job tablets). Nothing English is ever put in a transliteration line and nothing
  Sumerian or Akkadian in a translation, apart from names. Where a text slot is left empty,
  its default below is used; every non-name text slot of a template has one.

  **Text slots.** Defaults (transliterations composed for the game from standard Old
  Babylonian words; **invented**):

  | Slot | Written | Read as |
  |---|---|---|
  | `{house}` | É 1 SAR | a house of one sar |
  | `{destination}` | ŠU.BIR₄.KI | Subartu, the north |
  | `{matter}` | É | the house |
  | `{property}` | É | the house |
  | `{amount}` (sale of goods, receipt) | 1 | one |
  | `{message}` | a-wa-tam ša a-ša-ap-pa-ra-ak-kum ši-me | hear the word I send you |
  | `{official}` | ša-pí-ir LUGAL | the king's officer |

- **Layout** gives the tablet line by line: transliteration, the learnable signs on
  that line (ids from `signs.md`; names and syllables not in the list are drawn but
  not learnable), and translation. "obv." is the front, "rev." the back, "env." the
  envelope.
- **Wording.** No full Ur contract text of 1740 is quoted in the reports. Unless a
  line is marked otherwise, **every Sumerian or Akkadian line here is composed for
  the game** from standard Old Babylonian formula types, and is therefore
  **invented**; the clauses it expresses are cited where attested.
- **Dating** always ends the inner tablet: ITI {month} U₄ {day} MU {yearname}, read
  "Month {month}, day {day}: {yearname}."
- **Seals** are rolled on the envelope. Who seals is given per template. A seal
  shows the owner's name, his father, and "servant of {god or king}" (attested type —
  R1740, UE VII pp. 169–171). The seal impression is drawn as a picture; the word
  KIŠIB ("seal of") is shown in transliteration (see `signs.md`, deferred).
- **Machine rule for lines** (engine §3.8). Each layout row becomes one line:
  `side` from the Line column (obv. → `obverse`, rev. → `reverse`, env. → `envelope`),
  `translit` and `translation` as written, and `signs` = the Learnable signs column in
  writing order ("numbers" means the `{amount}`, `{price}` or `{day}` slot rendered
  by the number rule; "(deferred)" or "—" means no sign ids), with every other word
  of the transliteration (syllables, names, and the deferred words KIŠIB, ŠÁM, KAM,
  DI.KU₅, NA₄) as an unlisted token. A deferred word is never given a sign id or a
  code point. The envelope's "KIŠIB" lines are transliteration only; the seal itself
  is drawn from the sealer's `seal` (people.md).
- **`fact`** of each line: the money or goods line → `sum`; the lines naming the
  parties (KI … / {party_b} DUMU …, the buyer, tenant, debtor) → `party`; ŠU BA.AN.TI,
  the purchase or rental verb and clause lines (interest, penalty, warranty, oath)
  → `clause`; ITI {due_month} and the repayment line → `due`; IGI lines →
  `witness`; the date line → `date`; envelope lines → `seal`; the heading of a
  letter or exercise → `kind`.
- **`kind`** per template: `silver_loan`, `barley_loan`, `qiptum_loan` → `loan`
  (`loan_type` `hubullum`, `qiptum` (see below), `qiptum`); `sale_goods`,
  `sale_person` → `sale`; `house_rental` → `lease`; `pledge_person` → `pledge`;
  `partnership` → `partnership`; `court_verdict` → `verdict`; `no_claim` →
  `no_claim`; `lost_tablet` → `lost_certificate`; `receipt` → `receipt`; `letter` →
  `letter`; `school_exercise` → `exercise`; `kings_tablet` → `royal_pass`. `tablet.barley_loan`
  is `loan_type` `qiptum` (interest-free with a one-third late penalty, the usual
  form at Ur). The barley loan at 33⅓% interest (`hubullum`, also offered) uses the
  same layout with its penalty line replaced by the silver loan's interest line
  (obv. 3, "MÁŠ ᵈUTU ú-ṣa-ab"), rendered as a second template
  `tablet.barley_loan_interest`. A plain loan with no penalty line (`simple`) uses the
  barley or silver layout without that line, as `tablet.simple_loan`.

---

## `tablet.silver_loan` — Silver loan with interest (*hubullum*)

| Field | Value |
|---|---|
| Use | A loan of silver at interest, to be weighed back in a set month |
| Interest | 20% (one fifth: 36 grains per shekel) (attested at Ur — R1738, R1740: interest loans in silver at 20%) |
| Edict status | Interest loans dated before month III of Si 8 were probably broken by the year-8 edict (inferred — R1740) |
| Seals | Debtor on the envelope; witnesses |
| Evidence | attested type and terms (R1740, R1738; ARCHIBAB 4 pp. 222, 375, 383, 388); wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | {amount} KÙ.BABBAR | numbers, `sign.ku3`, `sign.ud` | {amount} of silver |
| obv. 2 | i-na NA₄ ᵈŠEŠ.KI | `sign.an`, `sign.shesh`, `sign.ki` (NA₄ is deferred and unlisted; it is not the sign NA) | by the weight of Nanna (attested phrase: "the weight of the temple of Nanna", ARCHIBAB 4 p. 222) |
| obv. 3 | MÁŠ ᵈUTU ú-ṣa-ab | `sign.mash`, `sign.an`, `sign.ud` | it shall bear the interest of Šamaš |
| obv. 4 | KI {party_a} DAM.GÀR | `sign.ki`, `sign.dam`, `sign.gar3` | from {party_a}, the merchant |
| obv. 5 | {party_b} DUMU {father_b} | `sign.tur` | {party_b}, son of {father_b}, |
| obv. 6 | ŠU BA.AN.TI | `sign.shu`, `sign.ba`, `sign.an`, `sign.ti` | has received it. |
| rev. 1 | ITI {due_month} | `sign.iti` | In month {due_month} |
| rev. 2 | i-na KAR ŠEŠ.AB.KI KÙ.BABBAR Ì.LÁ.E | `sign.shesh`, `sign.ab`, `sign.ki`, `sign.ku3`, `sign.ud`, `sign.ni`, `sign.lal` | at the quay of Ur he shall weigh the silver. (repayment "at the quay of Ur" attested — R1738, ARCHIBAB 4 p. 388) |
| rev. 3–n | IGI {witness_n} DUMU {witness_father_n} | `sign.igi`, `sign.tur` | Before {witness_n}, son of {witness_father_n}. |
| rev. last | ITI {month} U₄ {day} MU {yearname} | `sign.iti`, `sign.ud`, numbers, `sign.mu` | Month {month}, day {day}: {yearname}. |
| env. | KIŠIB {party_b}; KIŠIB IGI.MEŠ | (deferred) | Seal of {party_b}; seal of the witnesses. |

## `tablet.barley_loan` — Barley loan, interest-free, with a late penalty

| Field | Value |
|---|---|
| Use | Barley lent before harvest, to be returned at harvest |
| Interest | None. If late, a penalty of one third (33⅓%) "sworn by the king" (attested — R1740, R1738: barley loans at Ur were interest-free; late-payment clauses added 33⅓% for barley) |
| Edict status | With its penalty clause this is a *qīptum*-type loan (engine `qiptum`) and is treated as broken by the year-8 edict if dated before month III of Si 8 (inferred — R1740, Jacquet: *qīptum* debts were cancelled). Only plain interest-free loans with no penalty clause (engine `simple`) "are not mentioned" by edicts (attested, Jacquet — R1740) |
| Seals | Debtor; witnesses |
| Evidence | attested terms; wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | {amount} ŠE | numbers, `sign.she` | {amount} of barley |
| obv. 2 | KI {party_a} | `sign.ki` | from {party_a} |
| obv. 3 | {party_b} DUMU {father_b} ŠU BA.AN.TI | `sign.tur`, `sign.shu`, `sign.ba`, `sign.an`, `sign.ti` | {party_b}, son of {father_b}, has received. |
| obv. 4 | i-na e-bu-ri-im | — | At the harvest |
| obv. 5 | i-na KAR ki-ma ma-ḫi-ri-im ŠE Ì.ÁG.E | `sign.she` | at the quay, at the market rate, he shall measure out the barley. ("at the quay, at the market rate" attested — R1738) |
| obv. 6 | šum-ma la i-ip-pa-al ŠE MÁŠ 1/3 ú-ṣa-ab MU LUGAL IN.PÀ | `sign.she`, `sign.mash`, `sign.third`, `sign.mu`, `sign.lugal`, `sign.in` | If he does not pay, the barley shall bear a third; he swore by the king. |
| rev. | IGI {witness_n} DUMU {witness_father_n}; date | as above | witnesses; date |
| env. | KIŠIB {party_b}; KIŠIB IGI.MEŠ | (deferred) | Seal of {party_b}; seal of the witnesses. |

## `tablet.qiptum_loan` — Interest-free credit (*qīptum*, ŠU.LÁ) with penalty

| Field | Value |
|---|---|
| Use | The most common Ur loan: silver given "on trust", interest-free, with 20% penalty on arrears |
| Penalty | 20% on silver after the due date, "sworn by the king" (attested — R1738, R1740) |
| Edict status | *qīptum* debts **were cancelled** by debt-release edicts (attested, Jacquet — R1740). A *qīptum* tablet dated before month III of Si 8 is probably void. |
| Special clause | Optional: "the creditor of {party_b} shall not seize {protected_person}" (attested — R1740, ARCHIBAB 4 pp. 419–420) |
| Seals | Debtor; witnesses |
| Evidence | attested type, terms and protective clause; wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | {amount} KÙ.BABBAR ŠU.LÁ | numbers, `sign.ku3`, `sign.ud`, `sign.shu`, `sign.lal` | {amount} of silver, a credit, |
| obv. 2 | KI {party_a} {party_b} ŠU BA.AN.TI | `sign.ki`, `sign.shu`, `sign.ba`, `sign.an`, `sign.ti` | from {party_a} {party_b} has received. |
| obv. 3 | ITI {due_month} KÙ.BABBAR Ì.LÁ.E | `sign.iti`, `sign.ku3`, `sign.ud`, `sign.ni`, `sign.lal` | In month {due_month} he shall weigh the silver. |
| obv. 4 | šum-ma la Ì.LÁ.E MÁŠ 1/5 ú-ṣa-ab MU LUGAL IN.PÀ | `sign.mash`, `sign.mu`, `sign.lugal`, `sign.in` | If he does not weigh it, it bears a fifth; he swore by the king. |
| obv. 5 (optional) | DAM.GÀR {party_b} {protected_person} ú-ul i-ṣa-ba-at | `sign.dam`, `sign.gar3` | The creditor of {party_b} shall not seize {protected_person}. |
| rev. | witnesses; date | as above | |
| env. | KIŠIB {party_b}; KIŠIB IGI.MEŠ | (deferred) | |

## `tablet.sale_goods` — Sale of goods

| Field | Value |
|---|---|
| Use | Sale of a quantity of goods (barley, oil, wool, a donkey) for silver |
| Seals | Seller; witnesses |
| Evidence | attested type (sales are common in Ur archives — R1740, ARCHIBAB 4); wording composed for the game. "Its full price" is the standard sale formula; ŠÁM is deferred in `signs.md`. |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | {amount} {good} | numbers, goods signs | {amount} of {good} |
| obv. 2 | KI {party_a} | `sign.ki` | from {party_a} |
| obv. 3 | {party_b} IN.ŠI.IN.ŠÁM | `sign.in` | {party_b} has bought. |
| obv. 4 | ŠÁM.TIL.LA.BI.ŠÈ {price} KÙ.BABBAR IN.NA.AN.LÁ | numbers, `sign.ku3`, `sign.ud`, `sign.in`, `sign.na`, `sign.an`, `sign.lal` | As its full price he has weighed {price} of silver. |
| rev. | witnesses; date | | |
| env. | KIŠIB {party_a}; KIŠIB IGI.MEŠ | (deferred) | |

## `tablet.sale_person` — Sale of a person, with warranty

| Field | Value |
|---|---|
| Use | Sale of an enslaved person, or of a free person sold by kin in hardship |
| Other wordings | A male slave is written 1 SAG.ÌR {person} MU.NI, "one slave, {person} by name"; this template writes the slave woman (the one sale of the game is Ahassunu's). |
| Warranty | (1) **Claim warranty**: if anyone claims the person, the seller answers (*baqrum*). (2) **Guarantor clause** (optional, for sales by kin): a named relative promises to replace the person, or to become a slave, if she runs away or is claimed (attested type, earlier — RFix: brothers who sold their sister swore to become slaves if she ran away; guarantors "promised to personally replace the child"). |
| Not included | The clause stating "house-born" or the city of origin, and any three-day trial clause. Samsu-iluna's rule requiring origin statements came **later** in his reign and is not in force in 1740 (attested — R1740, Charpin 2018–19). |
| Pestle | Optional line for sales of children: the child "crossed the pestle" (attested, Ur III — RFix, Culbertson). |
| Seals | Seller(s) and guarantor; witnesses |
| Evidence | attested clause types (earlier and elsewhere); wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | 1 SAG.GÉME {person} MU.NI | `sign.sal`, `sign.kur`, `sign.mu`, `sign.ni` | One slave woman, {person} by name, |
| obv. 2 | KI {seller} DUMU {father} | `sign.ki`, `sign.tur` | from {seller}, son of {father}, |
| obv. 3 | {buyer} IN.ŠI.IN.ŠÁM ŠÁM.TIL.LA.BI.ŠÈ {price} KÙ.BABBAR IN.NA.AN.LÁ | numbers, `sign.ku3`, `sign.ud` | {buyer} has bought; as its full price he has weighed {price} of silver. |
| obv. 4 | a-na ba-aq-ri-im {seller} i-za-az | — | Against any claim, {seller} shall answer. |
| obv. 5 (optional) | šum-ma {person} iḫ-ta-li-iq {guarantor} a-na wa-ar-du-tim i-ru-ub | — | If {person} runs away, {guarantor} shall enter slavery. |
| obv. 6 (optional) | GIŠ.GAN.NA ib-ta-ru-ú | `sign.gish` | They have made {person} cross the pestle. |
| obv. 7 | U₄.KÚR.ŠÈ LÚ LÚ.RA INIM NU.UM.GÁ.GÁ MU LUGAL IN.PÀ.DÈ.EŠ | `sign.ud`, `sign.lu2`, `sign.mu`, `sign.lugal`, `sign.in` | In future, neither shall raise a claim against the other; they swore by the king. |
| rev. | witnesses; date | | |
| env. | KIŠIB {seller}; KIŠIB {guarantor}; KIŠIB IGI.MEŠ | (deferred) | |

## `tablet.house_rental` — House rental

| Field | Value |
|---|---|
| Use | Renting a house, wing or upstairs room for a year |
| Other wordings | The rented thing may be a whole house (É … SAR, "a house of … sar"), "a wing of the house" or "the upstairs room" (*rugbum*): the `{house}` slot gives it in both readings. |
| Rent | `service.rent_house`, `service.rent_wing`, `service.rent_upstairs` (`goods.md`) |
| Seals | Tenant; witnesses |
| Examples | The first Babylonian-dated tablet at Ur, 15/VIII/Si 10, is a house rental; Ili-ippalsam leased his house to Šumi-kum on 10/X/Si 10 (attested — R1740, R1738; UET 5 202). |
| Evidence | attested type; wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | {house} | — | {house} |
| obv. 2 | KI {owner} BE.LÍ É | `sign.ki`, `sign.e2` | from {owner}, owner of the house, |
| obv. 3 | {tenant} a-na ki-iṣ-ri a-na 1 MU.1.KAM IN.ŠI.IN.ḪUN.GÁ | `sign.mu`, `sign.in` | {tenant} has rented for one year. |
| obv. 4 | KÁ.UD.1.KAM.ŠÈ {rent} KÙ.BABBAR Ì.LÁ.E | `sign.ku3`, `sign.ud` | Rent for one year: he shall weigh {rent} of silver. |
| obv. 5 | É.GAR₈ ú-ka-al ú-ru-ú-am i-ṣa-ar | — | He shall keep up the walls and see to the roof. (A repair clause; **invented**, but roofs needing work before the rains is attested — R1740.) |
| rev. | witnesses; date | | |
| env. | KIŠIB {tenant}; KIŠIB IGI.MEŠ | (deferred) | |

## `tablet.pledge_person` — Pledge of a person

| Field | Value |
|---|---|
| Use | A debtor hands over a son, daughter, wife or slave to serve the creditor until the debt is paid |
| Other wordings | DUMU covers a son or a child; a daughter may be written DUMU.MUNUS. |
| Limits | Law only: a creditor whose pledge dies by beating loses his own son, or pays 20 shekels for a slave (LH §116, Roth); natural death gives "no basis for a claim" (LH §115). Seizure without a claim is fined (LH §114, King) or capital if the person dies (LE §24, Roth) (R1740, RFix). |
| Distraint is different | Distraint (seizing a person to squeeze the debtor) was self-help, lawful only with a debt tablet behind it, and **"never itself written down"** (attested — R1740, Moore 2020). So there is a pledge tablet, but never a distraint tablet. |
| Seals | Debtor; witnesses |
| Evidence | attested practice (Ur III Umma: a son handed over for 10 of 20½ shekels — RFug); wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | {pledge} DUMU {debtor} | `sign.tur` | {pledge}, child of {debtor}, |
| obv. 2 | a-na ni-pu-tim | — | as a pledge |
| obv. 3 | a-na {amount} KÙ.BABBAR | numbers, `sign.ku3`, `sign.ud` | for {amount} of silver |
| obv. 4 | {debtor} a-na {creditor} id-di-in | — | {debtor} has given to {creditor}. |
| obv. 5 | U₄ KÙ.BABBAR Ì.LÁ.E {pledge} i-pa-ṭa-ar | `sign.ud`, `sign.ku3` | On the day he weighs the silver, he shall redeem {pledge}. |
| rev. | witnesses; date | | |
| env. | KIŠIB {debtor}; KIŠIB IGI.MEŠ | (deferred) | |

## `tablet.partnership` — Partnership (*tappûtum*)

| Field | Value |
|---|---|
| Use | Capital placed jointly for trade or for a field (sesame lease) |
| Other wordings | A partnership may be for a field instead of a journey ("for the field of …"); the game writes only journeys. |
| Edict status | Capital "for a business journey, for partnership or a trading venture" survives edicts: "his tablet shall not be broken" (law only, later — Ammi-ṣaduqa, R1740 via Westbrook) |
| Denial | A merchant who denies receiving capital pays sixfold; an agent who cheats pays threefold (law only, King — LH §§100–107) |
| Seals | All partners; witnesses |
| Examples | A sesame field leased "in partnership", sealed by E-igidubi-isilim, 29/II/Si 11; shares in "the journey of a divine symbol" (attested — R1738). No merchant partnership dated 1750–1738 at Ur was found (silent — R1740). |
| Evidence | attested type; wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | {amount} KÙ.BABBAR | numbers, `sign.ku3`, `sign.ud` | {amount} of silver |
| obv. 2 | TAB.BA {party_a} ù {party_b} | `sign.tab`, `sign.ba` | the partnership of {party_a} and {party_b}, |
| obv. 3 | a-na KASKAL {destination} | `sign.kaskal` | for a journey to {destination}. |
| obv. 4 | ne-me-lam mi-ki-is-ta-am mi-it-ḫa-ri-iš i-zu-uz-zu | — | They shall share the profit equally, |
| obv. 5 | i-na ša-la-am KASKAL KÙ.BABBAR {party_a} i-le-qé | `sign.kaskal`, `sign.ku3` | and on the safe return of the journey {party_a} takes back his silver. |
| rev. | witnesses; date | | |
| env. | KIŠIB {party_a}; KIŠIB {party_b}; KIŠIB IGI.MEŠ | (deferred) | |

## `tablet.court_verdict` — Record of a verdict

| Field | Value |
|---|---|
| Use | Record of a dispute decided by judges, the mayor and elders, or by oath |
| Other wordings | The court may be "the mayor and the elders" (*ra-bi-a-nu-um ù ši-bu-tum*) instead of the judges, and the oath may be sworn "in the court of Ningublaga, before the weapon of the god" (*i-na KISAL ᵈNin-ub-la-ga GIŠ.TUKUL ᵈ…*) instead of in the Dublamah. |
| Process | Claim against the defendant's house; proof by tablets and witnesses; when they fail, an oath, usually by the defendant, which is "always dispositive"; verdicts often conditional on the oath; settlement "at the gate of the oath" (attested — R1740, Wells, Magdalene & Wunsch) |
| Places | Oaths ordered by judges at the Dublamah; trials in the Ningublaga temple court; oaths "before the weapon of Ningublaga" (attested — R1740) |
| Seals | Judges or elders; the loser; witnesses |
| Evidence | attested procedure; wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | aš-šum {matter} | — | Concerning {matter}, |
| obv. 2 | {party_a} a-na {party_b} ib-qú-ur-ma | — | {party_a} raised a claim against {party_b}; |
| obv. 3 | DI.KU₅.MEŠ | — (DI.KU₅ is deferred: the whole word is unlisted) | the judges |
| obv. 4 | {party_b} a-na ni-iš DINGIR i-di-nu-šu | `sign.an` | gave {party_b} to the oath of the god. |
| obv. 5 | i-na É.DUB.LÁ.MAḪ | `sign.e2`, `sign.dub` | In the Dublamah |
| obv. 6 | {party_b} it-ma | — | {party_b} swore. |
| obv. 7 | {property} a-na {party_b} ú-te-ru | — | They returned {property} to {party_b}. |
| rev. | IGI (judges, elders, witnesses); date | `sign.igi` | |
| env. | KIŠIB DI.KU₅.MEŠ; KIŠIB {party_a} | (deferred) | |

## `tablet.no_claim` — Tablet of no claim (renunciation)

| Field | Value |
|---|---|
| Use | Sealed by the losing party after a verdict or settlement: he will not sue again |
| Kept by | The winner (attested: two sisters' sealed renunciation was kept by the buyer — R1740, ARCHIBAB 4 pp. 133–135) |
| Oath | "by Nanna, Šamaš and the king" (cf. TS 58: "by Nanna, Šamaš, Marduk and Hammurabi" — attested elsewhere, R1740) |
| Seals | The loser; witnesses |
| Evidence | attested type; wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | aš-šum {property} | — | Concerning {property}, |
| obv. 2 | {party_a} a-na {party_b} | — | {party_a} against {party_b} |
| obv. 3 | ú-ul i-tu-ur-ma ú-ul i-ra-ag-ga-am | — | shall not return and shall not raise a claim. |
| obv. 4 | MU ᵈŠEŠ.KI ᵈUTU ù Sa-am-su-i-lu-na LUGAL IN.PÀ | `sign.mu`, `sign.an`, `sign.shesh`, `sign.ki`, `sign.ud`, `sign.lugal`, `sign.in` | He swore by Nanna, Šamaš and Samsu-iluna the king. |
| rev. | witnesses; date | | |
| env. | KIŠIB {party_a}; KIŠIB IGI.MEŠ | (deferred) | |

## `tablet.lost_tablet` — Certificate of a lost sealed tablet

| Field | Value |
|---|---|
| Use | Declares a sealed tablet (usually a debt) void because it cannot be produced; when found it is to be broken |
| Example | Ur has a certificate for a lost sealed document of a baker (KA.NINDA), about Si 8 (UET 5 586; text not read — R1740). A 1761 tablet declares a 4-mina loan "could not be broken because it was not available, but is destined to be broken" when found (attested — R1740, NABU 1991/102). |
| Effect | A debtor who obtains one leaves the creditor holding worthless clay (inferred — R1740). |
| Seals | The creditor (who declares the loss) or the officials; witnesses |
| Evidence | attested type; wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | DUB {amount} KÙ.BABBAR | `sign.dub`, numbers, `sign.ku3`, `sign.ud` | The tablet of {amount} of silver |
| obv. 2 | ša {creditor} UGU {debtor} | — | that {creditor} holds against {debtor} |
| obv. 3 | ḫa-li-iq | — | is lost. |
| obv. 4 | U₄ DUB šu-ú in-na-am-ru ḫe-pí | `sign.ud`, `sign.dub` | On the day that tablet is found, it is broken. |
| rev. | witnesses; date | | |
| env. | KIŠIB {creditor}; KIŠIB IGI.MEŠ | (deferred) | |

## `tablet.receipt` — Receipt

| Field | Value |
|---|---|
| Use | Acknowledges goods or silver received (temple issues, rent, a repayment) |
| Other wordings | The verb may be Akkadian *ma-ḫi-ir* ("he has received") instead of ŠU BA.AN.TI. |
| Note | Agents had to get sealed receipts: "he can not consider the unreceipted money as his own" (law only, King — LH §§100–107, RFix). Ganunmah receipts were sealed by the receiver (attested — R1738: Sîn-ibbišu's ghee receipt). |
| Seals | Receiver |
| Evidence | attested type; wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | {amount} {good} | numbers, goods signs | {amount} of {good} |
| obv. 2 | KI {giver} | `sign.ki` | from {giver} |
| obv. 3 | {receiver} ŠU BA.AN.TI | `sign.shu`, `sign.ba`, `sign.an`, `sign.ti` | {receiver} has received. |
| rev. | date | | |
| env. or obv. | KIŠIB {receiver} | (deferred) | |

## `tablet.letter` — Letter

| Field | Value |
|---|---|
| Use | Messages between people; petitions to officials; orders |
| Form | "To {recipient} say: thus says {sender}" (standard Old Babylonian letter opening; attested type, R1740 quotes several letters). Letters are not dated and not witnessed; they are sealed in an envelope addressed to the recipient. |
| Model | The rebuke to the chief mason: "after tearing off their garments, you made them pay silver and you brought suits against the masons ... Do not again bring suits against the houses of the masons" (attested — R1740, ARCHIBAB 4 pp. 97–99). |
| Evidence | attested type; slots composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | a-na {recipient} | — | To {recipient} |
| obv. 2 | qí-bí-ma | — | say: |
| obv. 3 | um-ma {sender}-ma | — | thus says {sender}: |
| obv. 4 | ᵈUTU ù ᵈŠEŠ.KI li-ba-al-li-ṭú-ka | `sign.an`, `sign.ud`, `sign.shesh`, `sign.ki` | May Šamaš and Nanna keep you well. (Letters invoking Sîn and Ningal or Šamaš and Marduk are attested — R1740.) |
| obv. 5–n | {message} | any | {message} |
| env. | a-na {recipient}; KIŠIB {sender} | (deferred) | |

## `tablet.school_exercise` — School exercise

| Field | Value |
|---|---|
| Use | Tablets the player finds or copies when learning signs: sign lists, number tables, model contracts and model letters |
| Kinds | (1) **Sign list** (tiers from `signs.md`). (2) **Number and measure table** (mathematical exercises were done in Ibbi-Ilabrat's house — attested, UET 5 121). (3) **Model contract** (any template above with names like "PN"). (4) **Model letter**: UET 5 9, below. |
| UET 5 9 | **A school model letter, not a real case** (attested — R1740, Moore 2020 pp. 264–268). A debtor goes on a journey; "the distrainers come and take his wife and daughter"; the letter pleads that they will die "from the work of constantly grinding barley while in detention". It belongs to a group of school letters on distraint with parallels from Kiš, probably Larsa, and Sippar. In the game it is copied by Lipit-Ea the younger and found in the school house. The codex (`codex.uet5_9`) tells the player it is an exercise, and that it shows how people imagined such a thing, not that it happened at Ur. |
| Form | Round "lentil" tablets for short exercises; teacher's model on the left, pupil's copy on the right (invented detail; the reports do not describe school tablet shapes) |
| Evidence | attested (schools, school letters, mathematics at Ur); layout invented |

UET 5 9 is shown in the game only in translation (paraphrased above); its Akkadian
text is not in the reports and is **not** composed here.

## `tablet.kings_tablet` — "Tablet of the king" (toll pass)

| Field | Value |
|---|---|
| Use | A short sealed note that lets a merchant's boat pass toll stations; checked by the toll officer |
| Example | At Basum "an inspector steps onto merchant boats ... and checks the royal permit, i.e. a 'tablet of the king' ... If the merchant has no royal passport, he is not allowed to pass and is sent back" (AbB 2 84). Tax passes were short sealed notes showable "at every tax station or harbour" (attested elsewhere — R1740, Weszeli pp. 97–98). |
| Also | Proof of loyal standing on return (inferred — R1740). |
| Seals | A royal official |
| Evidence | attested type; wording composed for the game |

| Line | Transliteration | Learnable signs | Translation |
|---|---|---|---|
| obv. 1 | {holder} DUMU {father} DAM.GÀR | `sign.tur`, `sign.dam`, `sign.gar3` | {holder}, son of {father}, merchant, |
| obv. 2 | {cargo} | goods signs | with {cargo}, |
| obv. 3 | a-na ŠEŠ.AB.KI | `sign.shesh`, `sign.ab`, `sign.ki` | to Ur: |
| obv. 4 | ma-am-ma-an la i-ka-al-la-šu | — | let no one hold him back. |
| rev. | date | | |
| env. | KIŠIB {official} ÌR Sa-am-su-i-lu-na | `sign.arad` | Seal of {official}, servant of Samsu-iluna. |
