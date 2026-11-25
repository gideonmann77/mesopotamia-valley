# Laws

The rules of law that people in the game cite, that commissions turn on, and that
the engine may enforce. Each entry says where the rule comes from, which translation
the reports rest on, and whether it is seen **in practice** or known **only from a
law collection**.

## What the game must get right about law in 1740

- **Practice documents cite "the king's decree", not the law collections.** Royal
  edicts are cited as *kīma ṣimdat šarrim* ("according to the decree of the king") or
  *warki awāt šarrim* ("after the word of the king"); royal letters circulated as case
  law (attested — R1740, Moore 2020; Charpin 2018–19). Courts decided by tablets,
  witnesses and oaths, probably not by citing a code (RFix).
- **The stela in the Gipar is Hammurabi's but is not known to be his laws** (attested
  — R1740, UET 1 146). A separate tablet fragment of a copy of the Laws was found at
  Ur (UET 6/2 401). One Ur contract of 1745 sets a penalty "according to the content
  of the stela" (UET 5 420), but which stela and which penalty are unknown.
- In rough order of force, a person in 1740 can cite: a sealed tablet and its
  witnesses; an oath by Nanna and the king; "the king's decree"; a royal letter; and,
  rarely, "the stela" (inferred — R1740).
- **Justice** (*kittum*) "obliges the debtor to repay"; **equity** (*mīšarum*) "rights
  intolerable situations" (attested — R1740, Charpin 2019–20). These two pull against
  each other everywhere in the game.

## Conventions

- **Wording.** Only the wordings the reports quote from **Roth's** translation (via
  Doizé 2024 or Westbrook) or from **Westbrook** are quoted, in quotation marks. Where
  the reports rest on **L. W. King's 1915** translation, the rule is paraphrased and
  marked *King*; King's wordings are approximate (R1740). Laws of Ešnunna wordings the
  reports give from Yaron are paraphrased.
- **Status**: *practice* (seen in documents), *law only*, or *law only, later/elsewhere*.
- **Mark** follows the overview: a law paragraph is **attested** as a text; its
  application at Ur in 1740 is **inferred** unless a document shows it.
- Abbreviations: LH = Laws of Hammurabi; LE = Laws of Ešnunna; LU = Laws of
  Ur-Namma; AṢ = Edict of Ammi-ṣaduqa.

## Debt, edicts and tablets

| Id | Rule | Text or paraphrase | Translation basis | Status | Game use | Evidence |
|---|---|---|---|---|---|---|
| `law.edict_si8` | Samsu-iluna's year-8 edict | Issued in month III of Si 8 (1742), while Ur was still Babylonian; "applied, as proved by the traces it left in the archives of many creditors"; its clauses were not read. Interest loans and *qīptum* credits made before it are probably void; plain interest-free loans may still be payable; commercial capital survives. | Charpin (summary) | practice elsewhere; at Ur silent | The trap under every old debt (`jobs.md`) | attested — R1740 (Charpin 2018–19) |
| `law.edict_accession` | Samsu-iluna's accession edict (1749) | Remitted arrears of palace dependants and debts of soldiers and private persons; the king "cancelled the claims of private persons". Applied to sales made under Hammurabi ("ruin in place of ruin"). | Charpin; Moore | practice (Larsa) | Old sales reopened; the codex | attested — R1740 |
| `law.as_4` | AṢ §4: interest loans broken | "his tablet is broken. He shall not collect." (loans "at interest or as a melqetum-loan") | Westbrook | law only, later (Babylon, about 1646) | How an edict was worded; the codex | attested — R1740, RFix |
| `law.as_capital` | AṢ: commercial capital survives | Capital received "as a purchase-price, for a business journey, for partnership or a trading venture": "his tablet shall not be broken". | Westbrook | law only, later | Partnership claims survive (`job.partnership_dissolved`) | attested — R1740 |
| `law.as_7` | AṢ §7: disguised loans | A lender who disguised an interest loan as trade pays sixfold, or dies if he cannot pay. | Westbrook (paraphrased in the reports) | law only, later | `job.edict_disguise` | attested — R1740, RFix |
| `law.after_decree` | "After the decree of the king" | Contracts written just after an edict add this clause, which protects a sale from reversal. | Moore | practice (elsewhere) | Re-dating and re-sealing tablets | attested — R1740 |
| `law.rebel_date` | Rebel-dated tablets | No text decides whether a tablet dated by Rim-Sin II or Iluni is valid. Business ran straight through the revolt; the safe inference is that a rebel date did not by itself void a tablet; its content could be attacked. | — | silent | Never resolved by rule; see `README.md` open question 12 | inferred — R1740 |
| `law.lost_tablet` | Lost tablets are to be broken | A debt tablet not available "is destined to be broken" when found; Ur has a certificate of loss of about Si 8 (UET 5 586). | Charpin | practice (Ur, Larsa) | `tablet.lost_tablet`; `job.lost_sealed_tablet` | attested — R1740 |
| `law.sealed_verdict` | A sealed verdict stands | Verdicts under the defeated king were upheld if sealed: "If the matter was already decided by a sealed tablet, return the field to the man who won. If not, let the weapon of the god come down to the field" (AbB 4 40, as given by Moore). | Moore | practice (Larsa region) | Old verdicts hold | attested — R1740 |

## Distraint, pledges and persons

| Id | Rule | Text or paraphrase | Translation basis | Status | Game use | Evidence |
|---|---|---|---|---|---|---|
| `law.distraint` | Distraint needs a debt | Distraint was self-help, "lawful only when an existing debt tablet stood behind it, and never itself written down". The lawful kit: the principal's sealed tablet, witnesses at any seizure, and for entering a house or holding a free person an order from judges, mayor or governor. | Moore; inference | practice | The rules of every seizure | attested (Moore) / inferred (kit) — R1740 |
| `law.lh_114` | LH §114: seizure without a claim | A man who distrains a household member with no claim against the household pays one third of a mina. | King | law only | Wrongful seizure penalty | attested text — RFix |
| `law.lh_115` | LH §115: natural death of a pledge | If a distrained person dies naturally in the creditor's house, there is "no basis for a claim". | Reid (as quoted in RFix) | law only | Pledges who die | attested text — RFix |
| `law.lh_116` | LH §116: death of a pledge by beating | If a distrained son dies of beating, the distrainer's son is killed; for a slave the distrainer pays "20 shekels of silver". | Roth | law only | The engine's penalty for beating a pledge | attested — R1740 (Doizé quoting Roth) |
| `law.lh_117` | LH §117: three years | Family members handed over for debt serve three years and are set free in the fourth. | King | law only | `job.pledged_son` | attested text — RFix |
| `law.lh_118_119` | LH §§118–119: slaves in debt service | A slave given into debt service may be sold by the merchant; but a debtor may redeem a slave woman who has borne him children by paying what the merchant paid. | Westbrook (§119; wording not given) | law only | Redemption of a slave mother | attested — R1740 (classification), N:job_catalogue |
| `law.le_23` | LE §23: wrongful distraint of a slave woman | "If a man has no claim against another man but he nonetheless takes the man's slave woman as a distress, detains the distress in his house, and causes her death, he shall replace her with two slave women." | Roth | law only (Ešnunna) | Wrongful seizure | attested — R1740, N:law_and_disputes |
| `law.le_24` | LE §24: wrongful distraint of a commoner's wife or child | Seizing a commoner's wife or child without a claim and causing her or his death is a capital crime. | Roth (paraphrased in R1740) | law only (Ešnunna) | Wrongful seizure | attested — R1740 |
| `law.lh_14` | LH §14: kidnapping a child | Stealing another man's young child is punished by death. | King | law only | `job.pestle_boy`, `job.daughter_wet_nurse` | attested text — RFix |
| `law.lh_7` | LH §7: buying without witnesses | Buying from a man's son or slave without witnesses or contract makes the buyer a thief. | King | law only | Sales by sons; sales by slaves | attested text — RFix |

## Theft, stolen goods and runaways

| Id | Rule | Text or paraphrase | Translation basis | Status | Game use | Evidence |
|---|---|---|---|---|---|---|
| `law.lh_9_11` | LH §§9–11: tracing stolen property | The owner produces "witnesses who know my missing property"; the holder produces his seller and the witnesses to the sale. A buyer who cannot produce a seller "is a thief; he shall be killed"; an owner without witnesses "has made a false accusation, he shall be killed". | Westbrook | law only; the Ur III case of the merchant Bukānum shows the procedure in practice (a fine of 7 shekels, not death) | `job.stolen_sheep` | attested — RFix |
| `law.le_40` | LE §40: a buyer without a seller | A man who bought a slave, an ox or anything else and cannot establish the seller is himself the thief. | Yaron (paraphrased) | law only (Ešnunna) | `job.stolen_sheep`; buying brick from robbers | attested text — N:agents_and_underworld |
| `law.lh_16` | LH §16: harbouring a fugitive slave | A householder who harbours a fugitive slave and does not bring him out "at the herald's public proclamation" is killed. | Roth | law only | `job.seized_runaway`; Ahassunu | attested — R1740 |
| `law.le_50` | LE §50: officials who keep a runaway | An official who seizes a fugitive slave, a stray ox or a stray donkey and keeps it in his house more than a month is charged with theft by the palace. | Roth (classification); wording given only from Yaron, so paraphrased | law only (Ešnunna) | `job.seized_runaway` | attested — R1740, N:agents_and_underworld |
| `law.le_49_52` | LE §§49–52: slaves at the gate | Slaves in fetters, shackles or a slave-lock may not pass the city gate. | Yaron (paraphrased in RFug) | law only (Ešnunna; comparison only) | The gate's keeper; Ahassunu | attested text — RFug |
| `law.lh_23_24` | LH §§23–24: the unknown robber | If a robber is not caught, the community and its official replace the victim's loss; a life lost costs them one mina paid to the relatives. | King | law only | The ward's liability (`event.goods_stolen`) | attested text — RFix |
| `law.lh_265` | LH §265: brands are for animals | A shepherd who alters the brand on livestock and sells them repays tenfold. **The only brand in the laws is on livestock; people were not branded.** | King (as given in the notes) | law only | `codex.no_branding` | attested — RFix, N:job_catalogue |

## Merchants, agents, tavern-keepers and boats

| Id | Rule | Text or paraphrase | Translation basis | Status | Game use | Evidence |
|---|---|---|---|---|---|---|
| `law.lh_100_107` | LH §§100–107: merchant and agent | The merchant advances capital to the agent (*šamallûm*), who returns it with profit and gets sealed receipts ("he can not consider the unreceipted money as his own"); if robbed by "an enemy" he swears by the god and goes free; an agent who cheats pays threefold; a merchant who falsely denies receiving payment pays sixfold. | King | law only | `job.partnership_dissolved`; Sîn-rēmēni | attested text — R1740, RFix |
| `law.lh_112` | LH §112: the carrier | A carrier who keeps goods consigned to him pays fivefold. | King | law only | Carrying goods for others | attested text — RFix |
| `law.lh_108_111` | LH §§108–111: the tavern-keeper | A tavern-keeper who gives short measure is punished; beer given on credit is repaid in grain at harvest; a tavern-keeper who does not seize outlaws who gather in her house is put to death (wording disputed). | King | law only | Bēltāni | attested text — RFix |
| `law.lh_277` | LH §277: boat hire | A 60-*kur* boat hires for one sixth of a shekel a day. | King | law only | `service.boat_hire` | attested text — R1740 |
| `law.le_11` | LE §11: the hired man | A hired man earns 1 shekel of silver a month and his provisions (1 *pan* of barley). | Yaron (paraphrased) | law only; matches the price evidence | `service.labour_month` | attested — RFix |
| `law.le_14` | LE §14: the one-fifth "hire" | For 5 shekels of silver brought in, 1 shekel is the hire; for 10, 2 shekels. The profession named is "quite uncertain". | Yaron (paraphrased) | law only | The protagonist's commission rate on recovered silver | attested — RFix |
| `law.le_39` | LE §39: redeeming a house sold in hardship | "If a man grows weak and sells his house, the day that the buyer will sell, the owner of the house may redeem." | Westbrook | law only (Ešnunna) | `job.abandoned_house`; Ālītum's claim by analogy | attested — N:law_and_disputes |

## Absence, captives and wives

| Id | Rule | Text or paraphrase | Translation basis | Status | Game use | Evidence |
|---|---|---|---|---|---|---|
| `law.lh_30_31` | LH §§30–31: a soldier's abandoned holding | A man whose house, garden and field were taken over and served by another for three years cannot reclaim them; after one year he can. | King | law only; written for soldiers in royal service, never for a merchant away on business | The protagonist's position (`protagonist.md`) | attested text — R1740 |
| `law.lh_32` | LH §32: ransom | A merchant who ransoms a captured soldier is repaid from the soldier's house, then the temple of his city, then the palace. | King | law only; ransom through merchants "well attested" in practice | `job.ransom` | attested — R1740, R1738 |
| `law.lh_133_136` | LH §§133–136: wives of absent men | If a captive's house has food, his wife who goes to another man is "thrown into the water"; if it has none she is blameless, and if he returns she goes back to him while children stay with their fathers; a man who "fled" his city loses his wife for good. | King | law only; no Ur or Larsa case | Ištar-lamassī | attested text — R1740 |
| `law.lh_280_281` | LH §§280–281: slaves bought abroad | If a slave bought abroad is a native of the land, he is freed without payment; if a foreigner, the buyer declares before the god what he paid and the owner repays it. | King (R1740's classification) | law only | Buying people from the north | attested text — R1740, RFix |

## Courts, oaths, judges and witnesses

| Id | Rule | Text or paraphrase | Translation basis | Status | Game use | Evidence |
|---|---|---|---|---|---|---|
| `law.oath_dispositive` | The oath decides | When tablets and witnesses fail, the court orders an oath, usually by the defendant, and the oath is "always dispositive"; parties often settle "at the gate of the oath"; refusing a summoned oath is conceding. | Wells, Magdalene & Wunsch; Ur III practice | practice | The engine's oath step | attested — R1740, N:moral_world |
| `law.lh_5` | LH §5: the judge who changes his verdict | A judge who alters a sealed verdict pays twelvefold (and, in King's fuller text, is removed from the bench). | Roth (classification; wording not given) / King (removal) | law only | Bribing a judge | attested — R1740, RFix |
| `law.lh_127` | LH §127: the unproven accusation | A man who points a finger at a priestess or a married woman and cannot prove it is flogged and half his head is shaved. | Roth (classification; wording not given) | law only | Gossip and accusation of adultery | attested — RFix, R1740 |
| `law.lh_2` | LH §2: the river ordeal | A charge of sorcery goes to the river; the false accuser dies. Appears in LH §§2 and 132 but in no Ur or Larsa practice text. | King | law only | The codex only; the engine never uses the river ordeal | attested — R1740 |
| `law.le_48` | LE §48: capital cases | Cases of a third of a mina to a mina go to the court; a charge concerning life belongs to the king himself. | Yaron (paraphrased) | law only (Ešnunna) | Killing is a matter for the king | attested text — RFix |
| `law.lu_28_29` | LU §§28–29: false witness | Punishes a witness who swears falsely or refuses to swear. Its wording and the fine have not survived. | — | law only (Ur-Namma) | Perjury | attested reference — RFix |
| `law.stela_penalty` | "According to the content of the stela" | One Ur contract (UET 5 420, 18/I/Si 5) sets a penalty for breach "according to the content of the stela". | Charpin (French, as given) | practice (Ur, 1745) | `job.stela_wording` | attested — R1740, N:law_and_disputes |
| `law.permanent_field` | "Is a permanent field ever taken away?" | Fields given by officials to soldiers were ordered returned to the family (Kutalla, 1763–1750). | Moore | practice (elsewhere) | Marduk-lamassašu's secret | attested — R1740 |

45 entries.

## Machine data

Rendered into `laws.json` (engine §3.11). `consequence` is the engine rule key
(engine §11.7) a law entry points at; every law not listed here has `consequence:
null` (it is cited in speech, the codex and hearings, with no rule of its own).

| Law | `consequence` |
|---|---|
| `law.edict_si8`, `law.as_4` | `edict_void_interest_loans` |
| `law.as_capital` | `edict_keeps_capital` |
| `law.after_decree` | `after_decree_clause` |
| `law.lost_tablet` | `lost_tablet_certificate` |
| `law.sealed_verdict` | `tablet_of_no_claim` |
| `law.oath_dispositive` | `oath_dispositive` |
| `law.lh_114` | `wrongful_seizure_fine` |
| `law.lh_115` | `natural_death_no_claim` |
| `law.lh_116` | `distrainee_death_substitute` |
| `law.le_23` | `slave_distrainee_fine` |
| `law.le_24` | `distrainee_death_capital` |
| `law.lh_108_111` | `false_weights_restitution` |

The engine keys `capital_to_king` and `night_intruder` have no world law entry; the
engine applies them by its own rules (engine §§9, 19.3).
