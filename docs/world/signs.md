# Signs

The cuneiform signs the player can learn. Tablets in the game are drawn in
cuneiform; each sign the player has learned is shown with its reading, and the rest
are shown as unread wedges (the client decides how). Signs are learned in **tiers**:
the first tier comes with the tutorial; later tiers are taught by the scribe-teacher,
the student at the purifiers' house and the tablets themselves.

## Conventions

- **Unicode name (exact)** is the character's name in the Unicode Cuneiform block.
  **Every name in this file resolves in the official Unicode 16.0 character name
  list** (checked for this edition). `bin/ur check-content` resolves each name
  against the `@unicode/unicode-16.0.0` package and fails on any name that does not
  resolve or whose code point differs from the Code point column; the content build
  writes the resolved glyph. A code point is never guessed or typed in without its
  name.
- **Transliteration** gives the sign's common readings in lowercase; **Logogram**
  gives the Sumerian word-sign reading in capitals and its Akkadian equivalent in
  italics. Readings and meanings are standard Old Babylonian values (**inferred** from
  general Assyriology; the reports do not list sign values). Only the facts in the
  "Where it appears" column that cite a report are attested for Ur.
- A scribe "could manage with 82 signs" (attested — R1740, BMCR 2011.06.55). The
  75 signs here are about that many: enough to read the game's tablets.
- **The font shows standardised sign shapes, not an Ur scribe's hand.** Unicode
  fonts draw a modern normalised form (usually based on Neo-Assyrian or Ur III
  shapes). An Old Babylonian scribe at Ur wrote in a cursive hand with fewer, more
  slanted wedges, and many signs look different on real tablets. The codex entry
  `codex.sign_shapes` tells the player so.
- **Numbers.** Old Babylonian scribes wrote numbers with two marks, the vertical
  (1) and the corner wedge (10), grouped; 60 is written like 1 and context decides
  (sexagesimal). Unicode has separate numeric signs, which the game uses for
  clarity (inferred — standard).

## Machine data

Rendered into `signs.json` (engine §3.7). `tier` is the section number (1–6); `order`
is the row's position within its tier (1, 2, …), so teaching follows the tables.
`unicode_names` is the one name in the "Unicode name (exact)" column. The number,
fraction and unit fields used to render amounts on tablets (engine §3.8):

| Sign | `numeral` | `fraction` | `unit` | `unit_seq` |
|---|---|---|---|---|
| `sign.n1` … `sign.n9` | 1 … 9 | — | — | — |
| `sign.n10`, `sign.n20`, `sign.n30`, `sign.n40`, `sign.n50` | 10, 20, 30, 40, 50 | — | — | — |
| `sign.n60` | 60 | — | — | — |
| `sign.third`, `sign.two_thirds`, `sign.five_sixths` | — | 1/3, 2/3, 5/6 | — | — |
| `sign.gin2` | — | — | `shekel` | `[sign.gin2]` |
| `sign.she` | — | — | `grain` (ŠE also writes the word barley, as a word, not a unit) | `[sign.she]` |
| `sign.ma` | — | — | `mina` | `[sign.ma, sign.na]` |
| `sign.sila3` | — | — | `sila` | `[sign.sila3]` |
| `sign.ban2` | — | — | `ban` (10 sila) | `[sign.ban2]` |
| `sign.gur` | — | — | `gur` (300 sila) | `[sign.gur]` |

A number is written as tens then units (e.g. 32 = `sign.n30`, `sign.n2`); 60 and
above as `sign.n60` groups and the remainder; the fractions ½ and ⅙ are not in the
list and are written as unlisted tokens. No sign outside this file, and none of the
deferred signs below, is ever given a glyph.

## Tier 1 — Numbers (taught in `lesson.read_a_number`)

| Id | Glyph | Unicode name (exact) | Code point | Transliteration | Logogram; Akkadian reading | Meaning | Where it appears |
|---|---|---|---|---|---|---|---|
| `sign.n1` | 𒁹 | `CUNEIFORM SIGN DISH` | U+12079 | diš / aš | —; *ištēn* | one (vertical wedge); also the unit mark before personal names | every number; before men's names in witness lists |
| `sign.n2` | 𒈫 | `CUNEIFORM SIGN MIN` | U+1222B | min | —; *šina* | two | numbers |
| `sign.n3` | 𒐈 | `CUNEIFORM NUMERIC SIGN THREE DISH` | U+12408 | 3(diš) | —; *šalāš* | three | numbers |
| `sign.n4` | 𒐉 | `CUNEIFORM NUMERIC SIGN FOUR DISH` | U+12409 | 4(diš) | —; *erbe* | four | numbers |
| `sign.n5` | 𒐊 | `CUNEIFORM NUMERIC SIGN FIVE DISH` | U+1240A | 5(diš) | —; *ḫamiš* | five | numbers |
| `sign.n6` | 𒐋 | `CUNEIFORM NUMERIC SIGN SIX DISH` | U+1240B | 6(diš) | —; *šešš* | six | numbers |
| `sign.n7` | 𒐌 | `CUNEIFORM NUMERIC SIGN SEVEN DISH` | U+1240C | 7(diš) | —; *sebe* | seven | numbers |
| `sign.n8` | 𒐍 | `CUNEIFORM NUMERIC SIGN EIGHT DISH` | U+1240D | 8(diš) | —; *samāne* | eight | numbers |
| `sign.n9` | 𒐎 | `CUNEIFORM NUMERIC SIGN NINE DISH` | U+1240E | 9(diš) | —; *tiše* | nine | numbers |
| `sign.n10` | 𒌋 | `CUNEIFORM SIGN U` | U+1230B | u / 10 | —; *ešer* | ten (corner wedge) | numbers; day numbers in dates |
| `sign.n20` | 𒎙 | `CUNEIFORM SIGN U U` | U+12399 | 20 (niš) | —; *ešrā* | twenty | numbers; day 20–29 of a month |
| `sign.n30` | 𒌍 | `CUNEIFORM SIGN U U U` | U+1230D | 30 (ušu) | —; *šalāšā* | thirty | numbers; day 30 |
| `sign.n40` | 𒐏 | `CUNEIFORM NUMERIC SIGN FOUR U` | U+1240F | 40 | —; *erbeā* | forty | numbers |
| `sign.n50` | 𒐐 | `CUNEIFORM NUMERIC SIGN FIVE U` | U+12410 | 50 | —; *ḫanšā* | fifty | numbers |
| `sign.n60` | 𒐕 | `CUNEIFORM NUMERIC SIGN ONE GESH2` | U+12415 | 1(geš₂) / 60 | —; *šūšum* | sixty (a large vertical, written like one; context decides) | large sums of grain; minas of silver |
| `sign.third` | 𒑚 | `CUNEIFORM NUMERIC SIGN ONE THIRD DISH` | U+1245A | ⅓ | —; *šuššān* | one third | fractions of a shekel or mina |
| `sign.two_thirds` | 𒑛 | `CUNEIFORM NUMERIC SIGN TWO THIRDS DISH` | U+1245B | ⅔ | —; *šinipu* | two thirds | fractions; the ⅔-shekel weight |
| `sign.five_sixths` | 𒑜 | `CUNEIFORM NUMERIC SIGN FIVE SIXTHS DISH` | U+1245C | ⅚ | —; *parasrab* | five sixths | fractions |

## Tier 2 — Silver, grain and measures (taught in `lesson.weigh_silver`, `lesson.buy_bread_beer`)

| Id | Glyph | Unicode name (exact) | Code point | Transliteration | Logogram; Akkadian reading | Meaning | Where it appears |
|---|---|---|---|---|---|---|---|
| `sign.ku3` | 𒆬 | `CUNEIFORM SIGN KU3` | U+121AC | kù | KÙ.BABBAR; *kaspum* | silver (with UD read BABBAR, 'white metal') | every price, loan and payment |
| `sign.ud` | 𒌓 | `CUNEIFORM SIGN UD` | U+12313 | ud / u₄ / babbar / utu | U₄; *ūmum*; BABBAR; ᵈUTU = *Šamaš* | day; white (in KÙ.BABBAR); the sun god | dates ('day 15'); 'silver'; oaths by Šamaš |
| `sign.gin2` | 𒂅 | `CUNEIFORM SIGN DUN3` | U+12085 | gín | GÍN; *šiqlum* | shekel (about 8.4 g) | every weight of silver |
| `sign.ma` | 𒈠 | `CUNEIFORM SIGN MA` | U+12220 | ma | MA.NA; *manûm* | first sign of 'mina'; syllable ma | '1 mina of silver'; syllabic writing |
| `sign.na` | 𒈾 | `CUNEIFORM SIGN NA` | U+1223E | na | — | second sign of 'mina'; syllable na; NA₄ is a different sign | 'mina'; names; verbs |
| `sign.she` | 𒊺 | `CUNEIFORM SIGN SHE` | U+122BA | še | ŠE; *uṭṭatum*, *šeʾum* | barley; also the smallest weight, the grain (1/180 shekel) | barley loans; 'grains' of silver |
| `sign.sila3` | 𒋡 | `CUNEIFORM SIGN SILA3` | U+122E1 | sila₃ | SILA₃; *qûm* | the sila, about one litre | measures of grain, oil and beer |
| `sign.ban2` | 𒑏 | `CUNEIFORM NUMERIC SIGN ONE BAN2` | U+1244F | 1(bán) | BÁN; *sūtum* | one bán (10 sila) | measures of grain and oil |
| `sign.gur` | 𒄥 | `CUNEIFORM SIGN GUR` | U+12125 | gur | GUR; *kurrum* | the gur, about 300 litres | large grain amounts |

The code point given for `sign.gin2` is still to be confirmed as GÍN (see README); the
meaning the player reads is "shekel (about 8.4 g)" alone.

## Tier 3 — Goods (learned from receipts and the scribe-teacher)

| Id | Glyph | Unicode name (exact) | Code point | Transliteration | Logogram; Akkadian reading | Meaning | Where it appears |
|---|---|---|---|---|---|---|---|
| `sign.gish` | 𒄑 | `CUNEIFORM SIGN GISH` | U+12111 | giš | GIŠ; *iṣum* | wood, tree; written before wooden things | ŠE.GIŠ.Ì (sesame); GIŠ.TUKUL (weapon); orchards |
| `sign.ni` | 𒉌 | `CUNEIFORM SIGN NI` | U+1224C | ì / ni | Ì; *šamnum* | oil, fat; syllable ni | ŠE.GIŠ.Ì; Ì.GIŠ (sesame oil); Ì.NUN (ghee) |
| `sign.nun` | 𒉣 | `CUNEIFORM SIGN NUN` | U+12263 | nun | NUN | prince, great; in Ì.NUN 'ghee' | ghee receipts from the Ganunmah |
| `sign.zu` | 𒍪 | `CUNEIFORM SIGN ZU` | U+1236A | zu / zú | ZÚ | tooth; first sign of ZÚ.LUM.MA (dates); syllable zu | dates; ᵈEN.ZU (Sîn) |
| `sign.lum` | 𒈝 | `CUNEIFORM SIGN LUM` | U+1221D | lum | — | second sign of ZÚ.LUM.MA (dates) | dates |
| `sign.sik2` | 𒋠 | `CUNEIFORM SIGN SIK2` | U+122E0 | síg | SÍG; *šīpātum* | wool | wool deliveries; textiles |
| `sign.tug2` | 𒌆 | `CUNEIFORM SIGN TUG2` | U+12306 | túg | TÚG; *ṣubātum* | garment, textile | textiles; the masons' garments |
| `sign.uruda` | 𒍏 | `CUNEIFORM SIGN URUDA` | U+1234F | urudu | URUDU; *erûm* | copper | copper; tools |
| `sign.lu` | 𒇻 | `CUNEIFORM SIGN LU` | U+121FB | lu / udu | UDU; *immerum* | sheep; syllable lu | sheep; offerings |
| `sign.gud` | 𒄞 | `CUNEIFORM SIGN GUD` | U+1211E | gu₄ | GU₄; *alpum* | ox | Balmunamhe's oxen; ox hire |
| `sign.anshe` | 𒀲 | `CUNEIFORM SIGN ANSHE` | U+12032 | anše | ANŠE; *imērum* | donkey | donkey hire; caravans |
| `sign.gar` | 𒃻 | `CUNEIFORM SIGN GAR` | U+120FB | ninda / gar | NINDA; *akalum* | bread; syllable gar | bread rations; the baker (KA.NINDA) |
| `sign.bi` | 𒁉 | `CUNEIFORM SIGN BI` | U+12049 | bi / kaš | KAŠ; *šikarum* | beer; syllable bi | beer rations; tavern debts |
| `sign.ha` | 𒄩 | `CUNEIFORM SIGN HA` | U+12129 | ha / ku₆ | KU₆; *nūnum* | fish; syllable ḫa | the fish debt; the fish of the temple |

## Tier 4 — People and ranks (learned from witness lists and seals)

| Id | Glyph | Unicode name (exact) | Code point | Transliteration | Logogram; Akkadian reading | Meaning | Where it appears |
|---|---|---|---|---|---|---|---|
| `sign.lu2` | 𒇽 | `CUNEIFORM SIGN LU2` | U+121FD | lú | LÚ; *awīlum* | man, person | titles; 'man of the great gate' |
| `sign.sal` | 𒊩 | `CUNEIFORM SIGN SAL` | U+122A9 | munus / sal | MUNUS; *sinništum* | woman; with KUR = GÉME 'slave woman' | sales of women; GÉME |
| `sign.kur` | 𒆳 | `CUNEIFORM SIGN KUR` | U+121B3 | kur | KUR; *mātum* | mountain, foreign land; in GÉME ('woman of the mountains') | GÉME; É.MUD.KUR.RA |
| `sign.arad` | 𒀴 | `CUNEIFORM SIGN ARAD` | U+12034 | arad / ìr | ÌR; *wardum* | slave, servant; also 'servant of (the king)' on seals | sales of people; seals ('servant of Samsu-iluna') |
| `sign.tur` | 𒌉 | `CUNEIFORM SIGN TUR` | U+12309 | dumu / tur | DUMU; *mārum* | son, child; small | 'PN son of PN' in every witness list |
| `sign.dam` | 𒁮 | `CUNEIFORM SIGN DAM` | U+1206E | dam | DAM; *aššatum* | wife; first sign of DAM.GÀR (merchant) | marriage; 'the merchant' |
| `sign.gar3` | 𒃼 | `CUNEIFORM SIGN GAR3` | U+120FC | gàr | — | second sign of DAM.GÀR, *tamkārum*, 'merchant, creditor' | every loan: 'from the merchant' |
| `sign.lugal` | 𒈗 | `CUNEIFORM SIGN LUGAL` | U+12217 | lugal | LUGAL; *šarrum* | king | year names; oaths 'by the king'; 'Rim-Sin LUGAL' |
| `sign.pa` | 𒉺 | `CUNEIFORM SIGN PA` | U+1227A | pa / ugula | UGULA; *waklum* | overseer; syllable pa | UGULA MAR.TU (general); UGULA ŠITIM (chief mason) |
| `sign.igi` | 𒅆 | `CUNEIFORM SIGN IGI` | U+12146 | igi / ši | IGI; *maḫar* | eye; 'before' (a witness) | IGI PN 'before PN' — every witness line |

## Tier 5 — Contract words (learned from loans, sales and verdicts)

| Id | Glyph | Unicode name (exact) | Code point | Transliteration | Logogram; Akkadian reading | Meaning | Where it appears |
|---|---|---|---|---|---|---|---|
| `sign.e2` | 𒂍 | `CUNEIFORM SIGN E2` | U+1208D | é | É; *bītum* | house, temple, household | house rentals and sales; temple names |
| `sign.ki` | 𒆠 | `CUNEIFORM SIGN KI` | U+121A0 | ki | KI; *itti*, *erṣetum* | place, earth; 'from' (KI PN 'from PN'); city determinative after names | 'from PN he has borrowed'; ŠEŠ.AB.KI |
| `sign.shu` | 𒋗 | `CUNEIFORM SIGN SHU` | U+122D7 | šu | ŠU; *qātum* | hand; syllable šu | ŠU BA.AN.TI 'he has received'; ŠU.LÁ (qīptum loan) |
| `sign.ba` | 𒁀 | `CUNEIFORM SIGN BA` | U+12040 | ba | — | syllable ba; verbal prefix | ŠU BA.AN.TI 'he has received' |
| `sign.ti` | 𒋾 | `CUNEIFORM SIGN TI` | U+122FE | ti | TI; *balāṭum* | life; syllable ti | ŠU BA.AN.TI; names with 'life' |
| `sign.lal` | 𒇲 | `CUNEIFORM SIGN LAL` | U+121F2 | lá | LÁ | to weigh, to hang; in ŠU.LÁ (the *qīptum* credit) and Ì.LÁ.E (he will weigh) | loans; payments |
| `sign.mash` | 𒈦 | `CUNEIFORM SIGN MASH` | U+12226 | maš | MÁŠ; *ṣibtum* | interest; goat-kid | 'with its interest' in silver loans |
| `sign.iti` | 𒌗 | `CUNEIFORM SIGN UD TIMES U PLUS U PLUS U` | U+12317 | iti / itu | ITI; *warḫum* | month | every date |
| `sign.mu` | 𒈬 | `CUNEIFORM SIGN MU` | U+1222C | mu | MU; *šattum*, *šumum* | year; name; oath | 'year: ...' in every date; MU LUGAL 'by the king's name' |
| `sign.dub` | 𒁾 | `CUNEIFORM SIGN DUB` | U+1207E | dub | DUB; *ṭuppum* | tablet | 'his tablet is broken'; lost-tablet certificates |
| `sign.in` | 𒅔 | `CUNEIFORM SIGN IN` | U+12154 | in | — | syllable in; verbal element | verbs in contracts |
| `sign.di` | 𒁲 | `CUNEIFORM SIGN DI` | U+12072 | di | DI; *dīnum* | lawsuit, judgment | verdicts; 'tablet of no claim' |
| `sign.tab` | 𒋰 | `CUNEIFORM SIGN TAB` | U+122F0 | tab | TAB.BA; *tappûtum* | partnership; companion | partnership contracts |
| `sign.kaskal` | 𒆜 | `CUNEIFORM SIGN KASKAL` | U+1219C | kaskal | KASKAL; *ḫarrānum* | road, journey, trading venture | trading ventures; the procession to Eridu |
| `sign.ezen` | 𒂡 | `CUNEIFORM SIGN EZEN` | U+120A1 | ezen | EZEN; *isinnum* | festival | festival receipts |

The code point given for `sign.iti` is still to be confirmed (see README); the meaning the
player reads is "month" alone, since a sign's meaning is spoken in play ("You learn the
sign iti / itu: month."). Notes on the record stay out of the Meaning column.

## Tier 6 — Gods and the city (learned from oaths, names and the stela)

| Id | Glyph | Unicode name (exact) | Code point | Transliteration | Logogram; Akkadian reading | Meaning | Where it appears |
|---|---|---|---|---|---|---|---|
| `sign.an` | 𒀭 | `CUNEIFORM SIGN AN` | U+1202D | an / dingir | DINGIR; *ilum*; written before gods' names | god; sky | every god's name |
| `sign.shesh` | 𒋀 | `CUNEIFORM SIGN SHESH` | U+122C0 | šeš | ŠEŠ; *aḫum* | brother; with KI, the moon god Nanna (ᵈŠEŠ.KI) | Nanna; Ur (ŠEŠ.AB.KI) |
| `sign.ab` | 𒀊 | `CUNEIFORM SIGN AB` | U+1200A | ab | AB | second sign of Ur, ŠEŠ.AB.KI (Urim) | 'Ur' |
| `sign.en` | 𒂗 | `CUNEIFORM SIGN EN` | U+12097 | en | EN; *bēlum* | lord; with ZU, Sîn (ᵈEN.ZU) | Sîn in names: Sîn-muštal, Sîn-liwwir |
| `sign.nin` | 𒎏 | `CUNEIFORM SIGN NIN` | U+1238F | nin | NIN; *bēltum* | lady; first sign of Ningal, Ninšubur | Ningal; Ninšubur; Ninazu |
| `sign.gal` | 𒃲 | `CUNEIFORM SIGN GAL` | U+120F2 | gal | GAL; *rabûm* | great | Ningal; 'chief' in titles (KIŠIB.GAL) |
| `sign.mar` | 𒈥 | `CUNEIFORM SIGN MAR` | U+12225 | mar | — | first sign of ᵈMAR.TU, Amurrum | Amurrum; 'the street of Amurrum' |
| `sign.tu` | 𒌅 | `CUNEIFORM SIGN TU` | U+12305 | tu | — | second sign of MAR.TU | Amurrum; UGULA MAR.TU |
| `sign.mush3` | 𒈹 | `CUNEIFORM SIGN MUSH3` | U+12239 | inanna | ᵈINANNA; *Ištar* | the goddess Inanna/Ištar | Inanna temple; names with Ištar |

## Common compounds the player meets

| Compound | Signs | Reading | Meaning | Evidence |
|---|---|---|---|---|
| KÙ.BABBAR | `sign.ku3` + `sign.ud` | *kaspum* | silver | standard |
| MA.NA | `sign.ma` + `sign.na` | *manûm* | mina (60 shekels) | standard |
| ŠE.GIŠ.Ì | `sign.she` + `sign.gish` + `sign.ni` | *šamaššammū* | sesame | standard |
| Ì.GIŠ | `sign.ni` + `sign.gish` | *šamnum* | (sesame) oil | standard |
| Ì.NUN | `sign.ni` + `sign.nun` | *ḫimētum* | ghee | standard |
| ZÚ.LUM.MA | `sign.zu` + `sign.lum` + `sign.ma` | *suluppū* | dates | standard |
| DAM.GÀR | `sign.dam` + `sign.gar3` | *tamkārum* | merchant, creditor | attested usage at Ur — R1740 (ARCHIBAB 4 pp. 419–420) |
| GÉME | `sign.sal` + `sign.kur` | *amtum* | slave woman | standard (written as a ligature on real tablets) |
| DUMU.MUNUS | `sign.tur` + `sign.sal` | *mārtum* | daughter | standard |
| ŠU BA.AN.TI | `sign.shu` + `sign.ba` + `sign.an` + `sign.ti` | *ilqe* | he has received (taken a loan) | standard formula |
| ŠU.LÁ | `sign.shu` + `sign.lal` | *qīptum* | interest-free credit, penalty on default | attested at Ur — R1738 (Jacquet) |
| MÁŠ | `sign.mash` | *ṣibtum* | interest | standard |
| ᵈŠEŠ.KI | `sign.an` + `sign.shesh` + `sign.ki` | Nanna | the moon god | standard |
| ᵈEN.ZU | `sign.an` + `sign.en` + `sign.zu` | Sîn | the moon god (Akkadian) | standard |
| ŠEŠ.AB.KI | `sign.shesh` + `sign.ab` + `sign.ki` | Urim | Ur | standard |
| ᵈNIN.GAL | `sign.an` + `sign.nin` + `sign.gal` | Ningal | Nanna's consort | standard |
| ᵈUTU | `sign.an` + `sign.ud` | Šamaš | the sun god, judge | standard |
| ᵈMAR.TU | `sign.an` + `sign.mar` + `sign.tu` | Amurrum | the god of the Amorites | attested in "the street of Amurrum" — R1738 |
| UGULA MAR.TU | `sign.pa` + `sign.mar` + `sign.tu` | *wakil amurrim* | general | attested title of Abisum — R1738 |
| IGI | `sign.igi` | *maḫar* | before (witness) | standard |
| MU LUGAL | `sign.mu` + `sign.lugal` | *nīš šarrim* | (oath) by the king's name | standard; oaths "by the god and the king" attested — R1740 |
| ITI ... U₄ ... MU ... | `sign.iti`, `sign.ud`, `sign.mu` | — | month ..., day ..., year ... | standard date formula |
| É.DUB.BA | `sign.e2` + `sign.dub` + `sign.ba` | *bīt ṭuppim* | school ("tablet house") | standard |

## Deferred: signs without a reliable glyph here

These signs matter to the game but no Unicode name could be confirmed for them in
this pass. They are not in the learnable list; tablets show them in
their words as unlisted tokens (engine §3.8): drawn as plain wedge groups, never as a
guessed glyph, with the word in transliteration. They are never used in sign-by-sign
layouts. A cuneiformist must confirm names before any of them is added.

| Sign | Reading | Meaning | Why deferred |
|---|---|---|---|
| KIŠIB | *kunukkum* | seal; "seal of PN" | No confident Unicode mapping found; tried names did not resolve |
| ŠÁM | *šīmum* | price | No confident mapping found |
| KAM | — | ordinal marker after numbers ("day 15-KAM") | Left out; dates use the number alone |
| DI.KU₅ | *dayyānum* | judge | KU₅ name not confirmed |
| NA₄ | *abnum* | stone, stone weight | Not checked |
| ITI (alternative) | — | the code point used for ITI (`UD TIMES U PLUS U PLUS U`) should be confirmed | Listed in tier 5 with a flag |
| GÍN (alternative) | — | the code point used for GÍN (`DUN3`) should be confirmed | Listed in tier 2 with a flag |
