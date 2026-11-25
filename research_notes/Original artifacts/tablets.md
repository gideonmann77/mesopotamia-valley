# Original artifacts behind the game's tablet citations

Research notes for "Back to Ur": for every clay tablet that the game content (docs/world/*.md) cites, where the original is, what record, photograph, hand-copy, transliteration and translation exist online, and whether the images may be copied into the repository. Compiled 24 Nov 2026 from live fetches of CDLI (cdli.mpiwg-berlin.mpg.de / cdli.earth JSON and artifact pages), the British Museum collection online, Penn Museum online collections, the Yale Peabody (LUX) records, ARCHIBAB (archibab.fr), eBL, and ISAC (Oppenheim). Law collections, royal inscriptions, stelae, Woolley's plates, seals and other objects are covered by the companion researcher; UET 1 146 and UET 1 137 are listed below only so the table is complete.

Abbreviations: A4 = Charpin et al., *ARCHIBAB 4* (Paris, SEPOA 2020; https://sepoa.fr/wp/wp-content/uploads/2020/12/ARCHIBAB-4-complet-Lite.pdf). HEO 22 = Charpin, *Le clergé d'Ur au siècle d'Hammurabi* (1986). Si = Samsu-iluna; Ha = Hammurabi; RS = Rim-Sin. Dates are day/month/regnal year. 'Rights class': **a** = may be copied into the repository with attribution (public domain, CC0, CC BY-NC-SA, or Penn's non-commercial educational terms, marked a*); **b** = link only; **c** = unclear, treat as link only.

## 1. Summary counts

- Distinct tablet references cited in docs/world/*.md: **95** (after merging six references that name the same tablet twice, e.g. 'AbB 11 27 = CBS 12527'), plus UET 5 81, UET 5 871 and BM 106470 from the operator's list / research notes. Of these, 2 (UET 1 146, UET 1 137) are monuments for the companion researcher.
- Found in CDLI (record verified by fetching its JSON and checking the publication or museum number): **91**. Not found: **4** (section 4).
- With a photograph (on CDLI or on the holding museum's own site): **48**.
- With a hand-copy (line art) on CDLI: **71**. Nearly all are scans of the published copies (UET 5, 1953; YOS 12, 1979; BIN; CT) and carry the caption '© [see publications]'.
- With a transliteration (ATF) on CDLI: **54**.
- With a full English translation that is open: **5** (CDLI line translations for UET 5 868 and YBC 6123 = AbB 9 9; Oppenheim's CC BY-NC-ND translations for UET 5 81, UET 5 9, BIN 7 41). French translations exist on ARCHIBAB for most Ur tablets (link only).
- With an image that may be copied into the repository (class a): **46** tablets. Downloaded for the top 40: 14 tablets, 28 files, in var/artifacts-staging/tablets/ (section 3 gives each path).
- Citation errors found in the game docs and notes: the four Hammurabi letters cited as 'AbB 12 21, 12 46, 12 6, 12 65' (and 'AbB 12 4, 12 12' in the notes) are in fact **AbB 13** 21, 46, 6, 65, 4, 12 (the BM numbers the notes give, BM 93766, 23589, 93751, 79491, 93749, 93757, are AbB 13 tablets; the real AbB 12 21 etc. are unrelated letters). 'AbB 9 42 = YBC 4366' should be YBC 4566 (CDLI P305803, ARCHIBAB T15142). Several dates differ between sources (noted per entry).

## 2. Master table

Rank = importance to play (1-60 have full entries in section 3; blank = batch lookup only). Photo/copy = on CDLI or the museum's own site. ATF = number of transliterated lines on CDLI. Translation = an open English translation exists.

| Rank | Citation | CDLI | Museum no. / excavation no. | Holder | Photo | Copy | ATF | Transl. | Rights class | Game elements citing it |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | UET 5 868 | [P415727](https://cdli.mpiwg-berlin.mpg.de/artifacts/415727) | IM 057604 / U 06398 | National Museum of Iraq | — | — | 23 | Y | — (no image) | README.md, codex.ningal_rota, person.apil_ilisu, person.daqqiya, person.munawwirum, person.namti, person.nidnat_sin, person.shep_sin, person.sin_magir_dublamah, person.warad_marduk, place.ningal_temple, townspeople-precinct.md |
| 2 | UET 5 870 | [P415729](https://cdli.mpiwg-berlin.mpg.de/artifacts/415729) | UM 52-30-275 / U — | Penn Museum | Y | Y | 24 | — | a* (Penn NC-educational terms) | heavens.md, people.md, person.iddin_amurrum, person.iddin_ningal, person.namti, person.ninurta_gamil, person.silli_amurrum, person.sin_ma_ilum, townspeople-precinct.md |
| 3 | UET 5 871 | [P415730](https://cdli.mpiwg-berlin.mpg.de/artifacts/415730) | UM 52-30-276 / U — | Penn Museum | Y | Y | — | — | a* (Penn NC-educational terms) | (operator list / research notes; not in docs/world) |
| 4 | UET 5 411 | [P415289](https://cdli.mpiwg-berlin.mpg.de/artifacts/415289) | BM 131321 / U 07795g | British Museum | Y | Y | 21 | — | a (CC BY-NC-SA) | job.fish_debt, jobs.md, people.md, person.ilum_malik, person.ku_nanna, person.shamash_nasir, person.sin_mudammiq, person.ubar_ninazu, place.fishermans_hut, place.house_of_shamash_nasir |
| 5 | UET 5 202 | [P415092](https://cdli.mpiwg-berlin.mpg.de/artifacts/415092) | UM 52-30-108 / U 17206i.1 | Penn Museum | Y | Y | — | — | a* (Penn NC-educational terms) | month.si10_10, people.md, person.ili_ippalsam, person.imgur_sin, person.shumi_kum, place.house_of_ili_ippalsam, tablet.house_rental |
| 6 | UET 5 268 | [P415153](https://cdli.mpiwg-berlin.mpg.de/artifacts/415153) | BM 131283 / U 06315 | British Museum | Y | Y | 27 | — | a (CC BY-NC-SA) | calendar.md, codex.corvee, heavens.md, job.corvee_karra_utu, month.si11_04, people.md, person.etellija, person.ibbi_ilabrat, person.shumma_ilum, person.sin_liwwir, person.taribum, person.ubaya, person.yaskur_el, place.masons_yard, rumour.corvee_karra_utu |
| 7 | UET 5 26 | [P414930](https://cdli.mpiwg-berlin.mpg.de/artifacts/414930) | IM 057197 / U xxx31g  | National Museum of Iraq | — | Y | 34 | — | c (hand-copy only: link) | people.md, person.aham_arshi, person.etellija, person.ibbi_ilabrat, person.ishum_ibnishu, person.sin_semi |
| 8 | UET 5 254 | [P415141](https://cdli.mpiwg-berlin.mpg.de/artifacts/415141) | IM 057302 / U 07836nu | National Museum of Iraq | — | Y | 24 | — | c (hand-copy only: link) | codex.ningublaga_court, job.weapon_oath, people.md, person.enamtisud, person.sin_bel_dumqi, person.sin_uselli_kn, place.ningublaga_temple, power.ningublaga |
| 9 | UET 5 420 | [P415298](https://cdli.mpiwg-berlin.mpg.de/artifacts/415298) | BM 131323 / U — | British Museum | Y | Y | — | — | a (CC BY-NC-SA) | job.stela_wording, law.stela_penalty, laws.md |
| 10 | UET 5 586 | [P415460](https://cdli.mpiwg-berlin.mpg.de/artifacts/415460) | BM 131362 / U 07795h | British Museum | Y | Y | 16 | — | a (CC BY-NC-SA) | README.md, codex.lost_tablets, job.lost_sealed_tablet, law.lost_tablet, person.daya, person.ea_rim_ili, person.shamash_nasir, person.sirum, place.house_of_shamash_nasir, tablet.lost_tablet |
| 11 | UET 5 81 | [P414985](https://cdli.mpiwg-berlin.mpg.de/artifacts/414985) | BM 131236 / U 16814a | British Museum | Y | Y | 53 | Y | a (CC BY-NC-SA) | (operator list / research notes; not in docs/world) |
| 12 | UET 5 9 | [P414913](https://cdli.mpiwg-berlin.mpg.de/artifacts/414913) | IM 057181 / U 16519 | National Museum of Iraq | — | Y | 26 | Y | c (hand-copy only: link) | README.md, person.lipit_ea_younger, tablet.school_exercise |
| 13 | UET 5 191 | [P283677](https://cdli.mpiwg-berlin.mpg.de/artifacts/283677) | IM 057267 / U 07836γ | National Museum of Iraq | — | Y | 60 | — | c (hand-copy only: link) | person.amat_mamu, person.apil_ilisu, person.shep_sin, person.sin_uselli_kn, person.warad_ilishu |
| 14 | UET 5 242 | [P415129](https://cdli.mpiwg-berlin.mpg.de/artifacts/415129) | UM 52-30-119 / U 07827b | Penn Museum | Y | Y | — | — | a* (Penn NC-educational terms) | person.belanum, person.elmesum |
| 15 | UET 5 536 | [P415411](https://cdli.mpiwg-berlin.mpg.de/artifacts/415411) | IM 057449 / U 07836xi | National Museum of Iraq | — | Y | 29 | — | c (hand-copy only: link) | people.md, person.ana_pani_ilim, person.imguya, person.kuni, person.shamash_magir, person.shamash_nasir, person.sin_ibbisu, person.zikir_ilisu, place.house_of_shamash_nasir |
| 16 | YOS 12 277 | [P309823](https://cdli.mpiwg-berlin.mpg.de/artifacts/309823) | YBC 09092 / — | Yale Babylonian Collection | — | Y | 38 | — | c (hand-copy only: link) | people.md, person.atanah_ili, person.etellija, person.imgur_ishtar, person.marduk_lamassasu, person.munawwirum, person.nidnat_sin, townspeople-precinct.md |
| 17 | YOS 12 333 | [P306500](https://cdli.mpiwg-berlin.mpg.de/artifacts/306500) | YBC 05429 / — | Yale Babylonian Collection | — | Y | 15 | — | c (hand-copy only: link) | person.addu_tayyar, person.damiq_ea, person.etellija, person.sin_imnanni, person.uri_liser |
| 18 | YOS 12 334 | [P307356](https://cdli.mpiwg-berlin.mpg.de/artifacts/307356) | YBC 06322 / — | Yale Babylonian Collection | — | Y | 16 | — | c (hand-copy only: link) | heavens.md, month.si11_01, people.md, person.apil_adad, person.balmunamhe, person.etellija, person.ishtar_ili, place.villa_of_balmunamhe |
| 19 | YOS 12 543 | [P307269](https://cdli.mpiwg-berlin.mpg.de/artifacts/307269) | YBC 06233 / — | Yale Babylonian Collection | Y | Y | — | — | a (CC0) | month.si11_02, people.md, person.balmunamhe, person.e_igidubi_isilim, person.etellija, person.ilsu_ibbisu, person.ishtar_ili, person.ishtar_ilum, place.house_of_e_igidubi_isilim, place.sesame_field, places.md |
| 20 | YOS 12 212 | [P306448](https://cdli.mpiwg-berlin.mpg.de/artifacts/306448) | YBC 05367 / — | Yale Babylonian Collection | Y | Y | 20 | — | a (CC0) | person.ipqu_ea, person.lipit_eshtar, place.inanna_temple, power.inanna |
| 21 | YOS 12 282 | [P306451](https://cdli.mpiwg-berlin.mpg.de/artifacts/306451) | YBC 05371 / — | Yale Babylonian Collection | — | Y | 23 | — | c (hand-copy only: link) | people.md, person.iddin_ninsikila, person.sin_mudammiq, person.sin_uselli_wa |
| 22 | YOS 12 74 | [P307761](https://cdli.mpiwg-berlin.mpg.de/artifacts/307761) | YBC 06744 / — | Yale Babylonian Collection | — | Y | — | — | c (hand-copy only: link) | person.beli_iddinam, person.ishtar_muballitat, person.sin_iribam_scribe |
| 23 | YOS 12 67 | [P307354](https://cdli.mpiwg-berlin.mpg.de/artifacts/307354) | YBC 06320 / — | Yale Babylonian Collection | — | Y | 18 | — | c (hand-copy only: link) | heavens.md, people.md, person.balmunamhe, person.nergal_hazir |
| 24 | SVJAD 21 | [P412502](https://cdli.mpiwg-berlin.mpg.de/artifacts/412502) | Erm 15178 / — | State Hermitage Museum | — | — | — | — | — (no image) | codex.street_of_amurrum, district.old_quarter, jobs.md, people.md, person.annum_pi_sin, person.apil_ilisu_sin_ituram, person.iddin_sin_annum_pi_ningal, person.shamash_ili, person.sin_iribam_scribe |
| 25 | NBC 6764 | [P298569](https://cdli.mpiwg-berlin.mpg.de/artifacts/298569) | NBC 06764 / — | Nies Babylonian Collection | — | — | — | — | — (no image) | people.md, person.ea_sharrum, person.shamash_liwwir, person.sin_iddinam_imgurrum, person.sin_mustal, person.sin_remeni |
| 26 | MAH 15899 | [P423881](https://cdli.mpiwg-berlin.mpg.de/artifacts/423881) | MAH 15899 & MAH 16409 / — | Musée d'Art et d'Histoire | Y | — | — | — | c (photo, no licence stated) | people.md, person.apil_ashnan, person.apil_ilisu_sin_ituram, person.dada, person.etellija, person.itti_sin_milki, person.sep_sin_balitum, person.shamash_ili, person.sin_asared, person.sin_liris, person.warad_marduk |
| 27 | BM 106470 | [P200717](https://cdli.mpiwg-berlin.mpg.de/artifacts/200717) | BM 106470 / — | British Museum | Y | Y | 25 | — | a (CC BY-NC-SA) | (operator list / research notes; not in docs/world) |
| 28 | BIN 7 41 | [P292812](https://cdli.mpiwg-berlin.mpg.de/artifacts/292812) | NBC 05345 / — | Nies Babylonian Collection | — | Y | 32 | Y | c (hand-copy only: link) | codex.pestle, job.pestle_boy, person.lamassani |
| 29 | UET 5 485 | [P415360](https://cdli.mpiwg-berlin.mpg.de/artifacts/415360) | IM 057415 / — | National Museum of Iraq | — | Y | 21 | — | c (hand-copy only: link) | heavens.md, person.ahu_waqar, person.appa, person.baya, person.elmesum, person.iddin_nanaya, person.ili_remanni, person.mannashu, person.nabi_shamash, person.nepeset_sin, person.uselli_ashgab |
| 30 | YOS 12 354 | [P306454](https://cdli.mpiwg-berlin.mpg.de/artifacts/306454) | YBC 05376 / — | Yale Babylonian Collection | — | Y | 16 | — | c (hand-copy only: link) | codex.journey_symbol, month.si11_12, people.md, person.ba_amu, person.sin_ismeni, person.sinni |
| 31 | UET 5 87 | [P414989](https://cdli.mpiwg-berlin.mpg.de/artifacts/414989) | IM 057216 / U 08840 | National Museum of Iraq | — | Y | 24 | — | c (hand-copy only: link) | person.awiliya, person.beltum_remeni, person.huzalatum, person.iddin_nanaya, person.nabi_shamash, person.nidnat_sin, person.sha_nanaya |
| 32 | AbB 2 84 | [P365101](https://cdli.mpiwg-berlin.mpg.de/artifacts/365101) | BM 080175 / — | British Museum | — | Y | 35 | — | c (hand-copy only: link) | codex.tablet_of_the_king, job.errand_weigh_silver, person.ipiq_marduk, place.toll_station, protagonist.md, tablet.kings_tablet |
| 33 | SCT 42 | [P511337](https://cdli.mpiwg-berlin.mpg.de/artifacts/511337) | Smith College 252 / — | Smith College | — | — | 33 | — | — (no image) | goods.md, job.daughter_wet_nurse, person.ahatum, person.iddin_nanaya, person.kullupat, person.sin_ibnisu |
| 34 | UET 5 128 | [P415024](https://cdli.mpiwg-berlin.mpg.de/artifacts/415024) | UM 52-30-090 / U 07836λ | Penn Museum | Y | Y | 24 | — | a* (Penn NC-educational terms) | people.md, person.ea_kuri, person.enamtisud, person.etellija, person.sin_magir_oxen |
| 35 | YOS 12 297 | [P306433](https://cdli.mpiwg-berlin.mpg.de/artifacts/306433) | YBC 05349 / — | Yale Babylonian Collection | — | Y | 30 | — | c (hand-copy only: link) | people.md, person.namti, person.sin_eribam, person.sin_semi |
| 36 | AbB 12 21 (= AbB 13 21) | [P510740](https://cdli.mpiwg-berlin.mpg.de/artifacts/510740) | BM 093766 / — | British Museum | — | — | 30 | — | — (no image) | person.gemetum, person.ibni_adad, person.nabi_ea, person.rim_adad, person.shamash_mushallim |
| 37 | AbB 12 46 (= AbB 13 46) | [P510765](https://cdli.mpiwg-berlin.mpg.de/artifacts/510765) | BM 023589 / — | British Museum | — | — | 26 | — | — (no image) | person.abiisina, person.etellija |
| 38 | TS 58 | [P498213](https://cdli.mpiwg-berlin.mpg.de/artifacts/498213) | BM 033214 & BM 033214a+ / — | British Museum | — | — | 108 | — | — (no image) | codex.gate_of_nanna, district.precinct, place.gate_of_nanna, power.marduk, tablet.no_claim |
| 39 | UET 5 215 | [P283679](https://cdli.mpiwg-berlin.mpg.de/artifacts/283679) | UM 52-30-111 / U 07827d | Penn Museum | Y | Y | 16 | — | a* (Penn NC-educational terms) | people.md, person.amri_ilishu, person.enamtisud, person.etellija |
| 40 | AbB 12 6 (= AbB 13 6) | [P510728](https://cdli.mpiwg-berlin.mpg.de/artifacts/510728) | BM 093751 / — | British Museum | — | — | 40 | — | — (no image) | person.abum_waqar, person.beja |
| 41 | UET 5 324 | [P415206](https://cdli.mpiwg-berlin.mpg.de/artifacts/415206) | IM 057331 / U 16206e | National Museum of Iraq | — | Y | — | — | c (hand-copy only: link) | README.md, job.temple_silver, person.ili_ippalsam, person.sin_ismeni |
| 42 | YOS 12 161 | [P307277](https://cdli.mpiwg-berlin.mpg.de/artifacts/307277) | YBC 06242 / — | Yale Babylonian Collection | Y | Y | — | — | a (CC0) | people.md, person.ilum_malik, person.ubar_ninazu |
| 43 | BIN 2 75 | [P297175](https://cdli.mpiwg-berlin.mpg.de/artifacts/297175) | NBC 01272 / — | Nies Babylonian Collection | — | Y | 49 | — | c (hand-copy only: link) | people.md, person.ba_amu, person.sin_magir_dublamah |
| 44 | UET 5 214 | [P415103](https://cdli.mpiwg-berlin.mpg.de/artifacts/415103) | UM 52-30-110 / U — | Penn Museum | Y | Y | — | — | a* (Penn NC-educational terms) | people.md, person.ana_sin_emid, person.eriba_sin |
| 45 | UET 5 255 | [P415142](https://cdli.mpiwg-berlin.mpg.de/artifacts/415142) | IM 057303 / U 17206k | National Museum of Iraq | — | Y | — | — | c (hand-copy only: link) | heavens.md, people.md, person.imgur_sin, person.sin_remeni |
| 46 | MAH 16042 | [P423992](https://cdli.mpiwg-berlin.mpg.de/artifacts/423992) | MAH 16042 / — | Musée d'Art et d'Histoire | Y | — | — | — | c (photo, no licence stated) | person.apil_ilisu_sin_ituram, person.ea_bel_ili, person.immertum, person.sin_iribam_scribe |
| 47 | YOS 12 228 | [P306485](https://cdli.mpiwg-berlin.mpg.de/artifacts/306485) | YBC 05410 / — | Yale Babylonian Collection | — | Y | — | — | c (hand-copy only: link) | person.halqilum, person.ilum_malik, person.sin_imgur, person.sin_iribam_scribe |
| 48 | AbB 9 9 | [P307159](https://cdli.mpiwg-berlin.mpg.de/artifacts/307159) | YBC 06123 / — | Yale Babylonian Collection | Y | Y | 23 | Y | a (CC0) | person.ilum_nasir, person.shamash_magir, person.sin_eribam, person.warad_marduk |
| 49 | UET 5 121 | [P254846](https://cdli.mpiwg-berlin.mpg.de/artifacts/254846) | IM 057232 / — | National Museum of Iraq | — | Y | — | — | c (hand-copy only: link) | person.ibbi_ilabrat, place.house_of_ibbi_ilabrat, tablet.school_exercise |
| 50 | YOS 12 356 | [P306441](https://cdli.mpiwg-berlin.mpg.de/artifacts/306441) | YBC 05359 / — | Yale Babylonian Collection | Y | Y | 20 | — | a (CC0) | people.md, person.ba_amu, person.sin_ismeni |
| 51 | SVJAD 22 | [P412504](https://cdli.mpiwg-berlin.mpg.de/artifacts/412504) | GMII — / — | Pushkin State Museum of Fine Arts | — | — | — | — | — (no image) | person.ana_sin_emid, person.beli_iddinam, person.sin_iribam_scribe |
| 52 | YOS 12 329 | [P306464](https://cdli.mpiwg-berlin.mpg.de/artifacts/306464) | YBC 05388 / — | Yale Babylonian Collection | Y | Y | 24 | — | a (CC0) | person.ibbi_lisi, person.inbi_ilisu, person.sin_ismeni |
| 53 | AbB 11 27 | [P267166](https://cdli.mpiwg-berlin.mpg.de/artifacts/267166) | CBS 12527 / — | Penn Museum | Y | — | 32 | — | a* (Penn NC-educational terms) | person.sin_abushu, person.zinu, townspeople-precinct.md |
| 54 | AbB 12 65 (= AbB 13 65) | [P510783](https://cdli.mpiwg-berlin.mpg.de/artifacts/510783) | BM 079491 / — | British Museum | — | — | 21 | — | — (no image) | person.abum_kima_ilim, person.gimil_nanaya |
| 55 | AbB 9 41 | [P305745](https://cdli.mpiwg-berlin.mpg.de/artifacts/305745) | YBC 04508 / — | Yale Babylonian Collection | Y | Y | 32 | — | a (CC0) | person.amat_shamash, person.ea_bel_ili |
| 56 | YOS 12 162 | [P305591](https://cdli.mpiwg-berlin.mpg.de/artifacts/305591) | YBC 04304 / — | Yale Babylonian Collection | Y | Y | — | — | a (CC0) | people.md, person.sin_liwwir |
| 57 | UET 5 243 | [P415130](https://cdli.mpiwg-berlin.mpg.de/artifacts/415130) | BM 131276 / U 06711 | British Museum | Y | Y | — | — | a (CC BY-NC-SA) | people.md, person.iddin_ningal |
| 58 | UET 5 834 | [P415704](https://cdli.mpiwg-berlin.mpg.de/artifacts/415704) | UM 52-30-266 / U 07836Φ | Penn Museum | Y | Y | — | — | a* (Penn NC-educational terms) | person.enamtisud, person.gurudum |
| 59 | YOS 12 42 | [P307275](https://cdli.mpiwg-berlin.mpg.de/artifacts/307275) | YBC 06239 / — | Yale Babylonian Collection | Y | Y | 35 | — | a (CC0) | person.ana_sin_emid, person.eridu_liwwir |
| 60 | UET 5 556 | [P415431](https://cdli.mpiwg-berlin.mpg.de/artifacts/415431) | IM 057456 / — | National Museum of Iraq | — | Y | 9 | — | c (hand-copy only: link) | person.ana_sin_emid, person.lu_nesaga |
|  | UET 1 146 | [P227549](https://cdli.mpiwg-berlin.mpg.de/artifacts/227549) | BM 118551 + BM — / U 03263 & U 03355 & U 06965 | British Museum | — | Y | — | — | c (hand-copy only: link) | codex.gipar_stela, job.stela_wording, laws.md, place.gipar_court_c7 — Hammurabi stela fragments from the Gipar court C7 (royal inscription/object) |
|  | AbB 11 100 | not found | — | — | — | — | — | — | — | person.elmesum, person.la_pishtum |
|  | AbB 11 16 | [P260981](https://cdli.mpiwg-berlin.mpg.de/artifacts/260981) | CBS 04712 / — | Penn Museum | Y | — | — | — | a* (Penn NC-educational terms) | person.abum_kima_ilim |
|  | AbB 11 53 | [P257871](https://cdli.mpiwg-berlin.mpg.de/artifacts/257871) | CBS 00423 / — | Penn Museum | Y | — | — | — | a* (Penn NC-educational terms) | person.shamash_bani, person.shamash_muballit |
|  | AbB 12 4 (= AbB 13 4) | [P510726](https://cdli.mpiwg-berlin.mpg.de/artifacts/510726) | BM 093749 / — | British Museum | — | — | 44 | — | — (no image) | person.erra_qurrad |
|  | AbB 9 108 | [P307164](https://cdli.mpiwg-berlin.mpg.de/artifacts/307164) | YBC 06128 / — | Yale Babylonian Collection | Y | Y | — | — | a (CC0) | person.enlil_bani |
|  | AbB 9 42 | [P305803](https://cdli.mpiwg-berlin.mpg.de/artifacts/305803) | YBC 04566 / — | Yale Babylonian Collection | Y | Y | 29 | — | a (CC0) | person.gimil_marduk |
|  | AbB 9 62 | [P305809](https://cdli.mpiwg-berlin.mpg.de/artifacts/305809) | YBC 04572 / — | Yale Babylonian Collection | Y | Y | — | — | a (CC0) | person.awilatum |
|  | BIN 2 73 | [P297156](https://cdli.mpiwg-berlin.mpg.de/artifacts/297156) | NBC 01249 / — | Nies Babylonian Collection | — | Y | 21 | — | c (hand-copy only: link) | person.ibbi_lisi, person.iddin_ninsikila |
|  | UET 5 869 | [P415728](https://cdli.mpiwg-berlin.mpg.de/artifacts/415728) | IM 057605 / — | National Museum of Iraq | — | Y | 8 | — | c (hand-copy only: link) | person.apil_ilisu, person.lu_nesaga |
|  | UET 6 58 | not found | — | — | — | — | — | — | — | heavens.md |
|  | YOS 15 26 | [P299342](https://cdli.mpiwg-berlin.mpg.de/artifacts/299342) | NBC 07885 / — | Nies Babylonian Collection | — | Y | — | — | c (hand-copy only: link) | person.ishtar_ilum, person.sin_gimlanni |
|  | AbB 11 11 | [P260973](https://cdli.mpiwg-berlin.mpg.de/artifacts/260973) | CBS 04704 / — | Penn Museum | Y | — | — | — | a* (Penn NC-educational terms) | person.shamash_kinam_ide |
|  | AbB 11 13 | [P260994](https://cdli.mpiwg-berlin.mpg.de/artifacts/260994) | CBS 04725 / — | Penn Museum | Y | — | — | — | a* (Penn NC-educational terms) | person.sin_iddinam_imgurrum |
|  | AbB 11 169 | not found | — | — | — | — | — | — | — | job.sin_mustal_arrears |
|  | AbB 11 57 | [P258476](https://cdli.mpiwg-berlin.mpg.de/artifacts/258476) | CBS 01142 / — | Penn Museum | Y | — | — | — | a* (Penn NC-educational terms) | person.ipqatum |
|  | AbB 12 12 (= AbB 13 12) | [P497779](https://cdli.mpiwg-berlin.mpg.de/artifacts/497779) | BM 093757 / — | British Museum | — | — | 24 | — | — (no image) | person.ibni_adad |
|  | AbB 4 40 | [P386033](https://cdli.mpiwg-berlin.mpg.de/artifacts/386033) | AO 08582 / — | Louvre Museum | — | Y | — | — | c (hand-copy only: link) | law.sealed_verdict |
|  | AbB 4 80 | not found | — | — | — | — | — | — | — | place.canal_sluice |
|  | AbB 9 10 | [P305796](https://cdli.mpiwg-berlin.mpg.de/artifacts/305796) | YBC 04559 / — | Yale Babylonian Collection | Y | Y | 10 | — | a (CC0) | person.watar_shamash |
|  | AbB 9 104 | [P308007](https://cdli.mpiwg-berlin.mpg.de/artifacts/308007) | YBC 07008 / — | Yale Babylonian Collection | Y | Y | — | — | a (CC0) | person.mattatum |
|  | AbB 9 83 | [P308053](https://cdli.mpiwg-berlin.mpg.de/artifacts/308053) | YBC 07060 / — | Yale Babylonian Collection | Y | Y | 26 | — | a (CC0) | person.shamash_kinam_ide |
|  | UET 1 137 | [P270011](https://cdli.mpiwg-berlin.mpg.de/artifacts/270011) | CBS 16205 / U 06363 | Penn Museum | Y | Y | 245 | — | a* (Penn NC-educational terms) | place.gipar_court_c7 — Enanedu's stone tablet (royal inscription, RIME 4.02.13.15) |
|  | UET 5 149 | [P283673](https://cdli.mpiwg-berlin.mpg.de/artifacts/283673) | BM 131251 / U 06314 ? | British Museum | Y | Y | 30 | — | a (CC BY-NC-SA) | person.ibbi_ilabrat |
|  | UET 5 263 | [P415148](https://cdli.mpiwg-berlin.mpg.de/artifacts/415148) | UM 52-30-125 / U — | Penn Museum | Y | Y | — | — | a* (Penn NC-educational terms) | job.prebend_changed_sides |
|  | UET 5 367 | [P283686](https://cdli.mpiwg-berlin.mpg.de/artifacts/283686) | UM 52-30-151 / U 17212n | Penn Museum | Y | Y | 27 | — | a* (Penn NC-educational terms) | codex.dilmun_ended |
|  | UET 5 419 | [P415297](https://cdli.mpiwg-berlin.mpg.de/artifacts/415297) | UM 52-30-164 / U 16502 | Penn Museum | Y | Y | — | — | a* (Penn NC-educational terms) | person.sin_uselli_kn |
|  | UET 5 425 | [P415303](https://cdli.mpiwg-berlin.mpg.de/artifacts/415303) | UM 52-30-165 / U - | Penn Museum | Y | Y | 17 | — | a* (Penn NC-educational terms) | person.lustasim_ili |
|  | UET 5 544 | [P415419](https://cdli.mpiwg-berlin.mpg.de/artifacts/415419) | UM 52-30-194 / U — | Penn Museum | Y | Y | — | — | a* (Penn NC-educational terms) | place.ganunmah |
|  | UET 5 95 | [P414997](https://cdli.mpiwg-berlin.mpg.de/artifacts/414997) | UM 52-30-081 / U 07836epsilon | Penn Museum | Y | Y | 74 | — | a* (Penn NC-educational terms) | person.ana_sin_emid |
|  | UET 6 117 | [P346202](https://cdli.mpiwg-berlin.mpg.de/artifacts/346202) | BM — / U 07836bis ? | British Museum | Y | Y | 18 | — | a (CC BY-NC-SA) | person.e_igidubi_isilim |
|  | YOS 12 213 | [P308884](https://cdli.mpiwg-berlin.mpg.de/artifacts/308884) | YBC 07966 / — | Yale Babylonian Collection | Y | Y | — | — | a (CC0) | person.shamash_liwwir |
|  | YOS 12 225 | [P305540](https://cdli.mpiwg-berlin.mpg.de/artifacts/305540) | YBC 04246 / — | Yale Babylonian Collection | — | Y | — | — | c (hand-copy only: link) | person.sin_iddinam_imgurrum |
|  | YOS 12 248 | [P306427](https://cdli.mpiwg-berlin.mpg.de/artifacts/306427) | YBC 05342 / — | Yale Babylonian Collection | — | Y | 17 | — | c (hand-copy only: link) | person.uri_liser |
|  | YOS 12 57 | [P309826](https://cdli.mpiwg-berlin.mpg.de/artifacts/309826) | YBC 09095 / — | Yale Babylonian Collection | — | Y | — | — | c (hand-copy only: link) | person.uri_liser |

## 3. Full entries for the top 60

### 1. UET 5 868

- **Cited by:** README.md, codex.ningal_rota, person.apil_ilisu, person.daqqiya, person.munawwirum, person.namti, person.nidnat_sin, person.shep_sin, person.sin_magir_dublamah, person.warad_marduk, place.ningal_temple, townspeople-precinct.md
- **CDLI:** [P415727](https://cdli.mpiwg-berlin.mpg.de/artifacts/415727) (also https://cdli.earth/P415727) — designation UET 5, 0868; publications: UET 5 868 (history); UET 1 0246 (primary)
- **Museum no.:** IM 057604; **excavation no.:** U 06398; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Samsu-iluna.12.08.00, Samsu-iluna.12.08.03, Samsu-iluna.13.01.00
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** yes, 23 lines; **CDLI translation:** English (line by line)
- **Ur Online Project:** http://www.ur-online.org/subject/40303 — listed by CDLI; the site refused connections on 24 Nov 2026 (not verified).
- **ARCHIBAB:** https://archibab.fr/T6299 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Duty rota of the Ningal temple, dated 3/VIII/Samsu-iluna 12 (autumn 1738 BCE), the last dated tablet from Ur. For the coming months (VIII of 'the year the lands revolted' to I of the next year) three men each take one part of every month: Munawwirum the first part, Apil-ilišu son of Ku-Ningal the middle, Daqqiya son of Ilšu-gāmil the last. They answer to the palace for any absence or replacement of the sweepers (kisalluhhum) and doorkeepers (idugallum) of the temple of Ningal. Witnesses: Namti the gudu-priest of Ningal, Nidnat-Sîn the šatammum, Šēp-Sîn the brewer, Sîn-māgir gudu-priest of the Dublamah. Charpin read it as proof that a skeleton clerical guard stayed to watch the abandoned sanctuaries (Charpin 2017-18 p. 201). Charpin notes ITI DUB.SAG.GÁ here means the first part of the month (the first N days), correcting his HEO 22 reading (per research notes). ARCHIBAB lists a new edition, Charpin NABU 2023/90.

**Transliteration (CDLI ATF, copied in full):**

```
&P415727 = UET 5, 0868 
#atf: lang sux 
@tablet 
@obverse 
1. i-na _iti 1(disz)-kam_ 
2. _u4 1(u)-kam iti dub-sag-ga2_ 
3. mu-na-wi-ru-um i-za-az 
4. _u4 1(u)-kam iti murub4_ 
5. {disz}a-pil-i3-li2-szu _dumu_ ku3!-{d}nin-gal 
6. _u4 1(u)-kam iti egir_ 
7. {disz}da-aq-qi2-ia _dumu_ dingir-szu-ga-mil 
8. isz-tu _iti {gesz}apin-du8-a_ 
9. _sza3 mu kur gu2-si-a_ 
10. a-di _iti bara2-za3-gar_ 
11. _sza3 mu-bala_ 
@reverse 
1. a-na pa-ha-at 
2. u3 hi-t,i-im 
3. sza _kisal-luh_ u3 _i3-du8_ 
4. sza i-na _e2_ {d}nin-gal 
5. i-ba-asz-szu-u2 
6. _e2-gal_-lam i-pa-lu 
7. _igi nam-ti gudu4_ {d}nin-gal 
8. {disz}ni-id-na-at-{d}suen _sza3-tam_ 
9. {disz}sze20-ep-{d}suen _lu2 lunga_ 
10. {disz}{d}suen-ma-gir _gudu4 dub-la2-mah_ 
11. _iti {gesz}apin-du8-a u4 3(disz)-kam_ 
12. _mu kur gu2-si-a_ 
@seal 1 
$ illegible 
```

**Translation (English, CDLI line translations; CDLI does not name the translator on the record; CDLI terms: text may be re-used 'according to common and fair academic practice' with mention of CDLI):**

> In 1 month, 10 days of month tablet-heading: Munawwirum; 10 days of month middle: Apil-ilišu, son of Ku-Ningal; 10 days of month trailing: Daqqiya, son of Ilšu-gamil from month “Ploughs freed” in year “Lands in revolt” to month “Dais-shrine” of the term year; for replacement or absence of sweepers and doormen that in the house of Ningal exist they shall satisfy the palace; before Destiny, gudu(-priest) of Ningal, Nidnat-Sîn, šatam(-official), Šep-Sîn, brewer, Sîn-magir, gudu(-priest) of Big-pilaster; month “Ploughs freed,” 3rd day, year “Lands in revolt.”

**Rights:** class **— (no image)**. No image exists online.

**For the player:** The very last dated document from Ur before the city fell silent. Three names, three shifts, a temple with no congregation. CDLI holds no photograph or hand-copy (the tablet is in the Iraq Museum, IM 57604); there is nothing to show but the text. CDLI records an illegible seal impression. Findspot: the Gipar-ku (ARCHIBAB archive 'Ur/Gipar-ku/textes divers'). CDLI lists 'UET 1, 0246' as the primary publication, which looks like a CDLI data error (UET 5 868 is the reference publication everywhere else); flag before citing.

### 2. UET 5 870

- **Cited by:** heavens.md, people.md, person.iddin_amurrum, person.iddin_ningal, person.namti, person.ninurta_gamil, person.silli_amurrum, person.sin_ma_ilum, townspeople-precinct.md
- **CDLI:** [P415729](https://cdli.mpiwg-berlin.mpg.de/artifacts/415729) (also https://cdli.earth/P415729) — designation UET 5, 0870; publications: Charpin Clergé d'Ur p. 264-265 (history); UET 5 870 (primary)
- **Museum no.:** UM 52-30-275; **excavation no.:** U —; **holder:** Penn Museum, Philadelphia, Pennsylvania, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative (Timetable); **dates referenced (CDLI):** —
- **CDLI photo:** https://cdli.earth/dl/photo/P415729.jpg (HTTP 200) — caption: "© Penn Museum"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415729_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 24 lines; **CDLI translation:** none
- **Penn Museum:** https://www.penn.museum/collections/object.php?irn=411964 — old link, returns 403; current record https://collections.penn.museum/collections/object/411964
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/UM.52-30-275 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Penn Museum:** https://collections.penn.museum/collections/object/411964 (verified) — photograph online.
- **ARCHIBAB:** https://archibab.fr/T12932 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Timetable of Ningal-temple prebend turns for six months, undated (Charpin: Si 12, 'distribution of prebends among 5 persons by ten-day periods over 6 months'). Each month (I, II, III, IV, V, VI) is split into a first part, a middle and an end, each assigned to a man: Sîn-ma-ilum, Ṣilli-Amurrum, Namti, Iddin-Ningal, Ninurta-gāmil, Iddin-Amurrum.

**Transliteration (CDLI ATF, copied in full):**

```
&P415729 = UET 5, 0870 
#atf: lang sux 
@tablet 
@obverse 
1. iti bara2-za3-gar iti dub-sag-ga2 
2. {disz}{d}suen-ma-dingir  
3. 1(disz) iti murub4 s,il2-li2-{d}mar-tu 
4. 1(disz) iti egir nam-ti iti ku4 
$ single ruling 
5. <iti> gu4-si-sa2 iti dub-sag-ga2 
6. {disz}i-din-{d}nin-gal 
7. {disz}{d}nin-urta-ga-mil 
8. {disz}{d}suen-ma-dingir 
$ single ruling 
9. 1(disz) sig4-a iti dub-sag-ga2 
10. {disz}s,il2-li2-{d}mar-tu 
11. {disz}i-din-{d}mar-tu 
12. [{disz}nam-ti] iti ku4 
$ single ruling 
13. [iti szu-numun-a iti] dub#!-sag-ga2 
14. {disz}{d}suen-ma-dingir 
@reverse 
1. {disz}{d}nin-urta-ga-mil 
2. {disz}s,il2-li2-{d}mar-tu 
$ single ruling 
3. iti NE-NE-gar iti dub-sag-ga2 
4. {disz}nam-ti 
5. 1(disz) murub4 i-din-{d}nin-gal 
6. 1(disz) iti egir {d}suen-ma-dingir iti ku4 
$ single ruling 
7. iti kin-{d}inanna iti dub-sag-ga2 
8. {disz}s,il2-li2-{d}mar-tu 
9. 1(disz) iti murub4 nam-ti 
10. 1(disz) iti egir {d}nin-urta-ga-mil 
```

**Working translation** (made for the game from the CDLI transliteration; not a scholarly edition; uncertain readings marked): Obv. 1-4: 'Month I (Barazagar), first part: Sîn-ma-ilum; 1 month-middle: Ṣilli-Amurrum; 1 month-end: Namti; (month-entry?).' Obv. 5-8: 'Month II (Gusisa), first part: Iddin-Ningal, Ninurta-gāmil, Sîn-ma-ilum.' Obv. 9-12: 'Month III (Sig4-a), first part: Ṣilli-Amurrum, Iddin-Amurrum, [Namti].' The pattern continues for months IV (Šunumun), V (NE.NE.gar) and VI (Kin-Inanna). The phrase 'iti ku4' at line ends is not translated here (uncertain).

**Rights:** class **a* (Penn NC-educational terms)**. Photograph Penn Museum; usable for research/educational, non-commercial purposes with the credit 'Object [number]. Courtesy of the Penn Museum.' Hand-copy on CDLI: link only.

**Local images:** var/artifacts-staging/tablets/uet5-870/ — UM_52-30-275_813632_1600.jpg (sizes and licence in rights.txt)

**For the player:** A schedule written as a grid with ruled lines between months; easy to show as a calendar. The Penn photograph (all six faces) shows the museum number and '870' inked on the edge. Penn Museum, Philadelphia (UM 52-30-275), never exhibited. Findspot: Gipar-ku per ARCHIBAB.

### 3. UET 5 871

- **Cited by:** (operator list / research notes; not in docs/world)
- **CDLI:** [P415730](https://cdli.mpiwg-berlin.mpg.de/artifacts/415730) (also https://cdli.earth/P415730) — designation UET 5, 0871; publications: UET 5 871 (primary)
- **Museum no.:** UM 52-30-276; **excavation no.:** U —; **holder:** Penn Museum, Philadelphia, Pennsylvania, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative (Timetable); **dates referenced (CDLI):** —
- **CDLI photo:** https://cdli.earth/dl/photo/P415730.jpg (HTTP 200) — caption: "© Penn Museum"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415730_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Penn Museum:** https://www.penn.museum/collections/object.php?irn=411965 — old link, returns 403; current record https://collections.penn.museum/collections/object/411965
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/UM.52-30-276 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Penn Museum:** https://collections.penn.museum/collections/object/411965 (verified) — photograph online.
- **ARCHIBAB:** https://archibab.fr/T12933 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Second Ningal-temple timetable of the same kind, '5 persons by ten-day periods over 5 months' (Charpin, per research notes); ARCHIBAB classes it as personnel management ('gestion de personnel'). CDLI has no transliteration.

**Rights:** class **a* (Penn NC-educational terms)**. Photograph Penn Museum; usable for research/educational, non-commercial purposes with the credit 'Object [number]. Courtesy of the Penn Museum.' Hand-copy on CDLI: link only.

**Local images:** var/artifacts-staging/tablets/uet5-871/ — UM_52-30-276_813633_1600.jpg (sizes and licence in rights.txt)

**For the player:** Companion of UET 5 870; same scribe practice. Penn photograph available (UM 52-30-276).

### 4. UET 5 411

- **Cited by:** job.fish_debt, jobs.md, people.md, person.ilum_malik, person.ku_nanna, person.shamash_nasir, person.sin_mudammiq, person.ubar_ninazu, place.fishermans_hut, place.house_of_shamash_nasir
- **CDLI:** [P415289](https://cdli.mpiwg-berlin.mpg.de/artifacts/415289) (also https://cdli.earth/P415289) — designation UET 5, 0411; publications: Charpin Clergé d'Ur p. 119 (history); UET 5 411 (primary)
- **Museum no.:** BM 131321; **excavation no.:** U 07795g; **holder:** British Museum, London, UK
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Rim-Sin2.02.12.15
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415289_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 21 lines; **CDLI translation:** none
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/BM.131321 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1953-0411-156
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1953-0411-156 (verified in a browser; curl and WebFetch get HTTP 403) — photograph(s) online, CC BY-NC-SA 4.0
- **ARCHIBAB:** https://archibab.fr/T6264 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Fish debt, 15/XII/Rim-Sin II year a (c. 1741): Ubar-Ninazu owes the kišibgallum (keeper of the great seal / stores, i.e. Šamaš-nāṣir) 1 barig 2 ban of 'royal zubud' fish due for the first part of month XII; agent (GÌR) Sîn-mudammiq. Tablet with envelope; the envelope repeats the text and carries the seal of Ubar-Ninazu's son.

**Transliteration (CDLI ATF, copied in full):**

```
&P415289 = UET 5, 0411 
#atf: lang akk 
@tablet 
@obverse 
1. _1(barig) 2(ban2) zubud-lugal{ku6}  
2. sza _iti dub-sag-ga2_ 
3. sza _iti sze-sag11-ku5_ 
4. _ugu_ u-bar-{d}nin-a-zu 
5. _{disz}kiszib-gal2_
@reverse 
1. i-szu
2. _giri3_ {d}suen-mu-da-mi-iq 
$ blank space 
3. _iti sze-sag11-ku4 u4 1(u) 5(disz)-kam_ 
4. _mu_ ri-im-{d}suen _lugal uri2{ki}-ma e2-mud-kur-ra-ke4 ki-edin-sze3 bi2-in-gar_ 
@envelope 
@obverse 
1. _1(barig) 2(ban2) zubud-lugal{ku6}  
2. sza _kiszib-gal2_ 
3. [_ugu_ u-bar]-{d}nin-a-zu 
4. [i]-szu#
5. _giri3#_ [{d}suen]-mu#-da-mi-iq 
6. sza _iti dub-sag-ga2_ 
$ blank space 
7. _iti sze-sag11-ku4 u4 1(u) 5(disz)-kam_ 
8. _mu_ ri-im-{d}suen _lugal uri2{ki}-ma e2-mud-kur-ra-ke4 ki-edin-sze3 bi2-gar_ 
@seal 1 
1. dingir-ma-isz8-tar2 
2. _dumu_ u-bar-{d}nin-a-zu 
3. _szu-ku6-ud-da*_ {d}nanna# 
4. _ARAD_ {d}iszkur 
```

**Working translation** (made for the game from the CDLI transliteration; not a scholarly edition; uncertain readings marked): Tablet: '1 barig 2 ban of royal zubud-fish, of the first part of month XII, owed by Ubar-Ninazu to the kišibgallum. Agent: Sîn-mudammiq. Month XII, day 15, year Rim-Sin, king of Ur, set the Emudkurra into the steppe (?)'. Seal on the envelope: '[name read dingir-ma-isz8-tar2 by CDLI], son of Ubar-Ninazu, fisherman (ŠU.KU6.UD.DA) of Nanna, servant of Adad.' The year-name translation is uncertain.

**Rights:** class **a (CC BY-NC-SA)**. Photograph © The Trustees of the British Museum, shared under CC BY-NC-SA 4.0 (BM 'Use this image' page). Hand-copy on CDLI: © the UET 5 authors/publishers — link only.

**Local images:** var/artifacts-staging/tablets/uet5-411/ — BM_131321_photo.jpg (sizes and licence in rights.txt)

**For the player:** A fisherman's debt in fish, sealed by his son, a fisherman of the god Nanna, during the rebel king's reign. BM photograph shows all faces with a scale bar. Found in No. 5 Quiet Street (lot U.7795), the house of Šamaš-nāṣir; BM 131321, not on display; the envelope is registered separately as 1953,0411.156.A. Note: the research notes call the son 'Ilum-mālik'; CDLI reads the seal name dingir-ma-isz8-tar2 (Ilum-ma-Ištar?). Check before the game prints the seal.

### 5. UET 5 202

- **Cited by:** month.si10_10, people.md, person.ili_ippalsam, person.imgur_sin, person.shumi_kum, place.house_of_ili_ippalsam, tablet.house_rental
- **CDLI:** [P415092](https://cdli.mpiwg-berlin.mpg.de/artifacts/415092) (also https://cdli.earth/P415092) — designation UET 5, 0202; publications: UET 5 202 (primary)
- **Museum no.:** UM 52-30-108; **excavation no.:** U 17206i.1; **holder:** Penn Museum, Philadelphia, Pennsylvania, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal (Rent); **dates referenced (CDLI):** —
- **CDLI photo:** https://cdli.earth/dl/photo/P415092.jpg (HTTP 200) — caption: "© Penn Museum"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415092_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Penn Museum:** https://www.penn.museum/collections/object.php?irn=419881 — old link, returns 403; current record https://collections.penn.museum/collections/object/419881
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/UM.52-30-108 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Penn Museum:** https://collections.penn.museum/collections/object/419881 (verified) — photograph online.
- **ARCHIBAB:** https://archibab.fr/T13033 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** House rental of Ili-ippalsam, dated by ARCHIBAB to 10/IX/Samsu-iluna 10 (the A4 catalogue p. 83 gives 10/X; the A4 edition p. 115 reads month IX, per research notes). Witnesses include Imgur-Sîn son of Sîn-ṭāb and Luštašim-ilī. Charpin calls it one of the rare cases where life continued beyond the revolt (A4 p. 519). CDLI has no transliteration.

**Rights:** class **a* (Penn NC-educational terms)**. Photograph Penn Museum; usable for research/educational, non-commercial purposes with the credit 'Object [number]. Courtesy of the Penn Museum.' Hand-copy on CDLI: link only.

**Local images:** var/artifacts-staging/tablets/uet5-202/ — UM_52-30-108_813470_1600.jpg (sizes and licence in rights.txt)

**For the player:** The lease that shows a family still living in its house in No. 1 Store Street after the reconquest. Penn photograph (UM 52-30-108). Excavation no. U.17206 (CDLI U.17206i.1; ARCHIBAB U.17206L).

### 6. UET 5 268

- **Cited by:** calendar.md, codex.corvee, heavens.md, job.corvee_karra_utu, month.si11_04, people.md, person.etellija, person.ibbi_ilabrat, person.shumma_ilum, person.sin_liwwir, person.taribum, person.ubaya, person.yaskur_el, place.masons_yard, rumour.corvee_karra_utu
- **CDLI:** [P415153](https://cdli.mpiwg-berlin.mpg.de/artifacts/415153) (also https://cdli.earth/P415153) — designation UET 5, 0268; publications: Charpin Clergé d'Ur p. 155-156 (history); UET 5 268 (primary)
- **Museum no.:** BM 131283; **excavation no.:** U 06315; **holder:** British Museum, London, UK
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Samsu-iluna.11.04.19
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415153_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 27 lines; **CDLI translation:** none
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/BM.131283 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Ur Online Project:** http://www.ur-online.org/subject/5505 — listed by CDLI; the site refused connections on 24 Nov 2026 (not verified).
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1953-0411-118
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1953-0411-118 (verified in a browser; curl and WebFetch get HTTP 403) — photograph(s) online, CC BY-NC-SA 4.0
- **ARCHIBAB:** https://archibab.fr/T6275 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Corvée dispute, 19/IV/Samsu-iluna 11 (the year 'he destroyed the great wall of Ur and Larsa'; BM gives regnal date 11/4/19, ARCHIBAB 19/v). Sîn-nādin-aplim, Sîn-liwwir and Šumma-ilum had not done their basket-work (corvée) at Karra-Šamaš; the chief mason Ibbi-Ninšubur (Ibbi-Ilabrat) seized Sîn-liwwir, who arranged with Ubaya to hire a soldier as substitute, with a fattened sheep and silver; Ubaya stands surety. Witnesses Ṣilli-Sîn and Tarībum son of Iballuṭ.

**Transliteration (CDLI ATF, copied in full):**

```
&P415153 = UET 5, 0268 
#atf: lang akk 
@tablet 
@obverse 
1. asz-szum _lu2-hun-ga2 {gi}dusu_ 
2. sza {disz}{d}suen-na-di-in-ap-lim 
3. {disz}{d}suen-li-wi-ir 
4. u3 szum-ma-dingir 
5. i-na kar-ra-{d}utu 
6. _{gi}dusu_-szu-nu 
7. u2-ul i-ba-asz-szi-ma 
8. {disz}i-bi-{d}nin-szubur _ugula szitim_ 
9. {disz}{d}suen-li-wi-ir is,-ba-at-ma 
10. {disz}{d}suen-li-wi-ir 
11. a-na u2-ba-a iq-bi-i-ma 
@reverse 
1. um-ma szu-u2-x-ma 
2. _1(disz) lu2-hun-ga2_ i-na _aga-us2_  
3. a-gu-ur-ma 
4. _udu niga u3 ku3-babbar_ 
5. sza _lu2-hun-ga2 3(disz)!_ ne2-ti 
6. _sza3_-ka nu-t,a3-ab 
7. _inim-ta_ {d}suen-li-wi-ir 
8. a-na pi-ha-at _lu2-hun-ga2_ 
9. {disz}u2-ba-a iz-za-az 
10. _igi_ [s,il2]-li2-{d}suen 
11. {disz}[ta]-ri-bu-um _dumu_ i-ba-lu-ut, 
12. _iti szu-numun-a u4 1(u) 9(disz)-kam_ 
13. _mu_ sa-am-su-i-lu-na _lugal bad3-gal uri2{ki}-ma u3 larsa{ki} mu-un-gul_
@seal 1 
1. [...] 
2. _dumu_ li-pi2-it-isz8-tar2 
3. _ARAD_ {d}za-ba4-ba4 
```

**Working translation** (made for the game from the CDLI transliteration; not a scholarly edition; uncertain readings marked): 'Concerning the hired men (for the) basket of Sîn-nādin-aplim, Sîn-liwwir and Šumma-ilum: at Karra-Šamaš their basket(-work) was not (done), so Ibbi-Ninšubur the chief mason seized Sîn-liwwir. Sîn-liwwir spoke to Ubaya thus: "I will hire one hired man from among the soldiers; the fattened sheep and the silver for the 3 (?) hired men ... (rev. 6 unclear)". On Sîn-liwwir's word Ubaya will stand responsible for the replacement of the hired man. Before Ṣilli-Sîn and Tarībum son of Iballuṭ. Month IV, day 19, year Samsu-iluna the king destroyed the great wall of Ur and Larsa.' Seal: '[...] son of Lipit-Ištar, servant of Zababa.'

**Rights:** class **a (CC BY-NC-SA)**. Photograph © The Trustees of the British Museum, shared under CC BY-NC-SA 4.0 (BM 'Use this image' page). Hand-copy on CDLI: © the UET 5 authors/publishers — link only.

**Local images:** var/artifacts-staging/tablets/uet5-268/ — BM_131283_photo.jpg (sizes and licence in rights.txt)

**For the player:** Written in the summer after Samsu-iluna pulled down Ur's walls: the year-name itself names the destruction. BM photograph of all faces. BM 131283, findspot vault LG/153 (Ibbi-Ilabrat's house, EH site) per ARCHIBAB/notes; Ur excavation U.6315.

### 7. UET 5 26

- **Cited by:** people.md, person.aham_arshi, person.etellija, person.ibbi_ilabrat, person.ishum_ibnishu, person.sin_semi
- **CDLI:** [P414930](https://cdli.mpiwg-berlin.mpg.de/artifacts/414930) (also https://cdli.earth/P414930) — designation UET 5, 0026; publications: NABU 2016/5  (history); UET 5 26 (primary)
- **Museum no.:** IM 057197; **excavation no.:** U xxx31g ; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** —
- **CDLI lineart:** https://cdli.earth/dl/lineart/P414930_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 34 lines; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T12954 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Letter of Išum-ibnišu (northern Babylonian spelling) to 'my lord' complaining about the chief mason Ibbi-Ilabrat: that he stripped masons of their garments and extorted silver, and sent 7 masons (3 very young) instead of 22; Aham-arši and Sîn-šēmi were made responsible for gathering the masons (A4 pp. 97-98, per research notes). Undated (Samsu-iluna).

**Transliteration (CDLI ATF, copied in full):**

```
&P414930 = UET 5, 0026 
#atf: lang akk 
@tablet 
@obverse 
1. a-na i-bi-{d}nin-szubur 
2. qi2-bi2-ma 
3. um-ma {d}i-szum-ib-ni-szu-ma 
4. i-nu-ma a-na ma-har be-li2-ia u2-sze-ri-bu-ka 
5. ki-a-am ta-aq-bi um-ma at-ta-ma 
6. isz-tu u4-mi _mu 5(disz)-kam_ pi2-ha-ti 
7. kar-bi-lu-um a-na _szitim-mesz_ gu-um-mu-ri-im 
8. ma-am-ma-an u2-ul isz-si-a-an-ni 
9. ki-a-am ta-aq-bi 
10. ma-har be-li2-ia ki-a-am a-pu-ul um-ma a-na-ku-ma 
11. isz-tu-ma kar-bi-lu-um-ma 
12. pi2-ha-at-ka a-na _szitim-mesz_-ia 
13. sza-ni-a-am-ma a-sza-ak-ka#-an#-ma# 
14. i-ta-na-ap-pa-la-an-ni 
15. ki-a-am aq-bi 
@reverse 
1. i-na-an-na a-ha-am-ar-szi 
2. u3 {d}suen-sze-mi a-na pi2-ha-at _szitim-mesz_ 
3. gu-um-mu-ri-im asz-ta-ka-an 
4. la ta-ta-ar-ma a-na _e2 szitim-mesz_ 
5. la ta-sa-as2-si 
6. a-na _szitim-mesz_ t,a-ra-di-im asz-pur-ka-ma 
7. ta-al-li-ik-ma _szitim-mesz_ u2-ul ta-at,-ru-dam 
8. s,u2-ba-ti-szu-nu tu-uh-ta-am-mi-is, 
9. _ku3-babbar_ tu-usz-ta-asz-qi2-il-szu-nu-ti-ma 
10. _szitim-mesz_ tu-usz-ta-as2-si 
11. u3 ki-a-am ta-asz-pur-am um-ma at-ta-a-ma 
12. _2(u) 2(disz) szitim-mesz_ at,-t,ar-da-ak-kum 
13. _7(disz) szitim-mesz_ ta-at,-ru-dam-ma 
14. i-na li-ib-bi _3(disz) szitim-mesz_ s,e-eh-he-ru-tum 
15. lu ti-de asz-tap!-ra-ak-kum 
16. a-na _e2 szitim_ la ta-sza-as2-si 
17. pi2-ha-at _szitim-mesz_ s,a-ma-di-im 
18. {disz}a-ha-am-ar-szi u3 {d}suen-sze-mi 
19. i-na-asz-szu-u2 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** A complaint letter in the chief mason's own archive (EH, vault LG/153). Hand-copy only (Iraq Museum IM 57197). CDLI excavation no. garbled ('U xxx31g').

### 8. UET 5 254

- **Cited by:** codex.ningublaga_court, job.weapon_oath, people.md, person.enamtisud, person.sin_bel_dumqi, person.sin_uselli_kn, place.ningublaga_temple, power.ningublaga
- **CDLI:** [P415141](https://cdli.mpiwg-berlin.mpg.de/artifacts/415141) (also https://cdli.earth/P415141) — designation UET 5, 0254; publications: Charpin Clergé d'Ur p. 88 (history); WAW 43 (pp. 103-222) 62 (history); UET 5 254 (primary)
- **Museum no.:** IM 057302; **excavation no.:** U 07836nu; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** —
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415141_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 24 lines; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T6257 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Lawsuit, 26/V/Hammurabi 32 (1761). Uṣelli (Sîn-uṣelli son of Ku-Ningal) cleared himself of his brother Enamtisud's accusation of theft by swearing before the weapon of Ningublaga in [the courtyard] of Ningublaga's temple.

**Transliteration (CDLI ATF, copied in full):**

```
&P415141 = UET 5, 0254 
#atf: lang akk 
@tablet 
@obverse 
1. {disz}u2-se2#-[el]-li# 
2. u3 e2-nam-ti-su3-[ud] 
3. i-na# [_kisal?_] {d}nin-[gublaga] 
4. ub-[ta-u2 it,]-hu-u2-ma 
5. _{gesz}tukul_ [sza] {d}nin-gublaga 
6. u2-s,i-a-am-ma 
7. {disz}u2-se2-li ki-a-am iz-ku-ur 
8. um-ma szu-u2-ma 
9. sze-a-am _ku3-babbar tug2 {tug2}bar-si_ 
10. sza e2-nam-ti-su13-ud 
11. la i-du-u2 
12. la ah#-mi-du la i-szu-u2-ma 
@reverse  
1. _igi_ isz8-tar2-dingir _gudu4-abzu_ 
2. {disz}gub-ba-ni-du10 _gudu4-abzu_ 
3. {disz}ip-qu2-{d}nin-gal _dumu_ s,i-li2-{d}suen  
4. {disz}ip-qu2-{d}da-gan  
5. {disz}a-bu-ni _gudu4-abzu_ 
6. {disz}i-ri-ba-am-{d}suen _dumu_ 
7. {disz}asz-ni-e-ra _dumu_ an-pi4-szu 
8. _iti NE-NE-gar u4 2(u) 6(disz)-[kam]_ 
9. _mu ma-da_ ma-an-ki-su-[um{ki}] 
@seal 1 
1. {d}se-rum-ha-zi-ir# 
2. _dumu_ ib-ni-i*
3. [_ARAD_] {d}nin-si4-an#-[na] 
```

**Working translation** (made for the game from the CDLI transliteration; not a scholarly edition; uncertain readings marked): 'Uṣelli and Enamtisud sought (a hearing) and drew near in [the courtyard] of Nin[gublaga]; they brought out the weapon of Ningublaga, and Uṣelli declared thus: "The barley, silver, garments and bar-si cloth of Enamtisud, I do not know of them, I did not covet them, I do not hold them." Before Ištar-ilum, gudu-priest of the Abzu; Gubbani-du, gudu of the Abzu; Ipqu-Ningal son of Ṣilli-Sîn; Ipqu-Dagan; Abuni, gudu of the Abzu; Irībam-Sîn son of [...]; Ašnieru son of Anpišu. Month V, day 26, year (Hammurabi conquered) the land of Mankisum.' Seal: 'Šērum-hāzir, son of Ibni-..., servant of Ninsianna.' Restorations in square brackets are CDLI's.

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** An oath trial between brothers, sworn on a divine weapon; three of the witnesses are purification priests. Found in No. 7 Quiet Street (Ku-Ningal's house). Hand-copy only (IM 57302).

### 9. UET 5 420

- **Cited by:** job.stela_wording, law.stela_penalty, laws.md
- **CDLI:** [P415298](https://cdli.mpiwg-berlin.mpg.de/artifacts/415298) (also https://cdli.earth/P415298) — designation UET 5, 0420; publications: UET 5 420 (primary)
- **Museum no.:** BM 131323; **excavation no.:** U —; **holder:** British Museum, London, UK
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.05.01.18
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415298_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/BM.131323 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1953-0411-158
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1953-0411-158 (verified in a browser; curl and WebFetch get HTTP 403) — photograph(s) online, CC BY-NC-SA 4.0
- **ARCHIBAB:** https://archibab.fr/T12488 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Agreement, 18/I/Samsu-iluna 5 (1745): Sîn-uballissu appoints Alum as controller (ebbum) of his field, with a penalty 'according to the wording of the stela' (line 14) (A4 pp. 80, 346, per research notes). CDLI has no transliteration.

**Rights:** class **a (CC BY-NC-SA)**. Photograph © The Trustees of the British Museum, shared under CC BY-NC-SA 4.0 (BM 'Use this image' page). Hand-copy on CDLI: © the UET 5 authors/publishers — link only.

**Local images:** var/artifacts-staging/tablets/uet5-420/ — BM_131323_photo.jpg (sizes and licence in rights.txt)

**For the player:** One of the very few Ur contracts that cites 'the stela' (presumably Hammurabi's) for a penalty. BM records a tablet with an illegible seal, complete, salt-encrusted. BM photograph available (BM 131323).

### 10. UET 5 586

- **Cited by:** README.md, codex.lost_tablets, job.lost_sealed_tablet, law.lost_tablet, person.daya, person.ea_rim_ili, person.shamash_nasir, person.sirum, place.house_of_shamash_nasir, tablet.lost_tablet
- **CDLI:** [P415460](https://cdli.mpiwg-berlin.mpg.de/artifacts/415460) (also https://cdli.earth/P415460) — designation UET 5, 0586; publications: Charpin Clergé d'Ur p. 114 (history); UET 5 586 (primary)
- **Museum no.:** BM 131362; **excavation no.:** U 07795h; **holder:** British Museum, London, UK
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** —
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415460_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 16 lines; **CDLI translation:** none
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/BM.131362 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1953-0411-197
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1953-0411-197 (verified in a browser; curl and WebFetch get HTTP 403) — photograph(s) online, CC BY-NC-SA 4.0
- **ARCHIBAB:** https://archibab.fr/T6262 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Certificate of loss (Samsu-iluna 8, 1742): a sealed document (kanīkum) for 1 gur of bread due to the gudu-priests from the kišibgallum, sealed for the ration of Sîn-i[...], went missing in year Si 8; Ea-rīm-ilī the KA.NINDA sealed a replacement for the kišibgallum, and if the original turns up it will be broken.

**Transliteration (CDLI ATF, copied in full):**

```
&P415460 = UET 5, 0586 
#atf: lang akk 
@tablet 
@obverse 
1. _1(asz) gur ninda_ 
2. _sza3 esz3-ta gur-ra_ 
3. _gudu4{+ut} kiszib-gal2_  
4. sza ka-ni-ku a-na _kurum6_ {d}suen-i-[...] _dumu_ du? [...] 
5. i-na _mu {uruda}ki-lugal-gub_ 
6. ik-ka-an-ku-u2-ma ih-li-[qu2] 
7. me-he-er ka-ni-ki ha-al#-[qi2] 
8. {disz}e2-a-ri-im-i3-li2 _KA-ninda_ 
9. ka-ni-kam a-na _kiszib-gal2_
@reverse 
1. ik-nu-uk 
2. ka-ni-ik _KA#-ninda_ 
3. i-li#-[a-am-ma] 
4. i-he#-ep#-[pi2] 
$ rest broken 
@seal 1 
1. da-a-[a] 
2. _dumu_ la-la-[a?] 
3. _ARAD_ {d}nin-szubur# 
```

**Working translation** (made for the game from the CDLI transliteration; not a scholarly edition; uncertain readings marked): '1 gur of bread, in the ... (sa3 esz3-ta gur-ra), of the gudu-priests (owed by) the kišibgallum, which was sealed as a sealed document for the ration of Sîn-i[...] son of ...; in the year Ki-lugal-gub (Si 8) it was sealed and was lost. As a replacement (mehrum) of the lost sealed document, Ea-rīm-ilī the KA.NINDA sealed a sealed document for the kišibgallum. The sealed document of the KA.NINDA (that) turns up shall be broken.' Rest broken. Seal: 'Daya son of Lala, servant of Ninšubur.' Uncertain readings are kept as signs.

**Rights:** class **a (CC BY-NC-SA)**. Photograph © The Trustees of the British Museum, shared under CC BY-NC-SA 4.0 (BM 'Use this image' page). Hand-copy on CDLI: © the UET 5 authors/publishers — link only.

**Local images:** var/artifacts-staging/tablets/uet5-586/ — BM_131362_photo.jpg (sizes and licence in rights.txt)

**For the player:** The game's 'lost tablet' law in its real form: a tablet that will be smashed if the old one ever turns up. Seal of Daya son of Lala. Found with the Šamaš-nāṣir papers in No. 5 Quiet Street (U.7795h). BM photograph; lower reverse destroyed; repaired from two fragments (BM 131362).

### 11. UET 5 81

- **Cited by:** (operator list / research notes; not in docs/world)
- **CDLI:** [P414985](https://cdli.mpiwg-berlin.mpg.de/artifacts/414985) (also https://cdli.earth/P414985) — designation UET 5, 0081; publications: NABU 2016/5  (history); UET 5 81 (history); Leemans, Foreign trade p. 39-40 (primary); JAOS 74 (pp. 6-17)  (history)
- **Museum no.:** BM 131236; **excavation no.:** U 16814a; **holder:** British Museum, London, UK
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** —
- **CDLI lineart:** https://cdli.earth/dl/lineart/P414985_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 53 lines; **CDLI translation:** none
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/BM.131236 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1953-0411-71
- **Wikidata:** https://www.wikidata.org/entity/Q21585351
- **English Wikipedia:** https://en.wikipedia.org/wiki/Complaint_tablet_to_Ea-nāṣir
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1953-0411-71 (verified in a browser; curl and WebFetch get HTTP 403) — photograph(s) online, CC BY-NC-SA 4.0
- **ARCHIBAB:** https://archibab.fr/T12972 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Letter of Nanni to Ea-nāṣir complaining about poor-quality copper ingots and the mistreatment of his messengers (Ea-nāṣir's archive, Rim-Sin I era).

**Transliteration (CDLI ATF, copied in full):**

```
&P414985 = UET 5, 0081 
#atf: lang akk 
@tablet 
@obverse 
1. a-na e2-a-na-s,i-ir 
2. qi2-bi2-ma 
3. um-ma na-an-ni-ma 
4. a-nu-u2-ma ta-al-li-ku 
5. ki-a-am ta-aq#-bi#-am# 
6. um-ma at-ta-a-ma 
7. gu-ba-ri da-am-qu2-tim 
8. a-na gi-mil-{d}suen a-na-ad#-di-in 
9. ta-al-li-ik-ma ta#-aq-bi-a-am 
10. u2-la te-pu#-usz 
11. gu-ba-ri la da-am#-qu2-tim 
12. a-na ma-ar szi-ip-ri-ia 
13. ta-asz-ku-un#-ma um-ma at-ta-ma 
14. szum-ma te-le-qe2-a le-qe2-a 
15. szum-ma [la] te#-le-qe2-a at-la-ka 
16. ia-ti a-na ki-ma ma-an-ni-im 
17. tu-szi-im-ma ni-x-(x)-x-x-ma 
18. ki-a-am te-me-sza#-an#-ni 
19. ma-ri a-wi-li a-na ki-ma ka-ti 
20. a-na ki-si-ia ma-ha-ri-im 
21. asz-pu-ra-am-ma 
22. tu-me-i-sza-am-ma 
23. i-na qa2-qa2-ar na-ak-ri-im 
@reverse 
1. isz-ti-isz-szu u3 szi-ni-szu 
2. ri-qu2-su-nu tu-te-er-ra-am 
3. i-na a-li-ik te-el-mu-un 
4. ma-an-nu-um sza ki-a-am 
5. i-pu-sza-an-ni-i-ma 
6. at-ta ma-ar szi-ip-ri-ia tu-me-e-isz 
7. a-na ma-<la> ka-as-pi-im 
8. sza i-na qa2-ti-ia tu-sze-s,u2-u2 
9. ki-a-am ta-da-bu-ub 
10. u3 asz-szum-i-ka 
11. a-na _e2-gal_-li 
12. _1(u) 8(disz) gu2 uruda_ a-na-ku ad-di-in 
13. u3 szu-mi-a-bu-um 
14. _1(u) 8(disz) gu2 uruda_ i-di-in 
15. e-zi-ib sza a-na _e2_ {d}utu 
16. ku-nu-uk-ka-am ni-zi-bu 
17. a-na wa-ri-im sza-a-ti 
18. ki-i te-pu-sza-an-ni 
19. ki-si i-na qa2-qa2-ar na-ak-ri 
20. tu-uk-ti-il 
21. ki-si a-na qa2-ti-ia 
22. szu-lu-ma-am e-li-ka i-szu 
23. ki-ma an-ni-ki-a-am 
24. we-ri-a-am la du-mu-qa2-am 
25. la a-ma-ha-ru-ka ta-la-ma-ad 
26. i#-na# ki-sa-li-ia 
50. isz-ti-na-a u2-na-sa3-aq-ma 
51. e#-le-qe2 
@left 
1. u3 a-na sza tu-me-i-sza-an-ni 
2. na-si-ih-ta-am e-pu-usz-ka 
```

**Translation (English), Oppenheim, *Letters from Mesopotamia* (Chicago 1967), no. 12, pp. 82-83.** Published openly by the Institute for the Study of Ancient Cultures (ISAC), University of Chicago, under **CC BY-NC-ND 4.0** (https://isac.uchicago.edu/publications/letters-mesopotamia-official-business-and-private-letters-clay-tablets-two-millennia ; PDF https://isac-assets.s3.amazonaws.com/isac-publications/misc_letters_from_mesopotamia.pdf). Verbatim; may be quoted in full with attribution, not altered.

> Tell Ea-nāṣir: Nanni sends the following message
>
> When you came, you said to me as follows "I will give Gimil-Sin (when he comes) fine quality copper ingots." You left then but you did not do what you promised me. You put ingots which were not good before my messenger (Ṣīt-Sin) and said "If you want to take them, take them, if you do not want to take them, go away!"
>
> What do you take me for, that you treat somebody like me with such contempt? I have sent as messengers gentlemen like ourselves to collect the bag with my money (deposited with you) but you have treated me with contempt by sending them back to me empty-handed several times, and that through enemy territory. Is there anyone among the merchants who trade with Telmun who has treated me in this way? You alone treat my messenger with contempt! On account of that one (trifling) mina of silver which I owe(?) you, you feel free to speak in such a way, while I have given to the palace on your behalf 1,080 pounds of copper, and Šumi-abum has likewise given 1,080 pounds of copper, apart from what we both have had written on a sealed tablet to be kept in the temple of Šamaš.
>
> How have you treated me for that copper? You have withheld my money bag from me in enemy territory; it is now up to you to restore (my money) to me in full.
>
> Take cognizance that (from now on) I will not accept here any copper from you that is not of fine quality. I shall (from now on) select and take the ingots individually in my own yard, and I shall exercise against you my right of rejection because you have treated me with contempt.

**Rights:** class **a (CC BY-NC-SA)**. Photograph © The Trustees of the British Museum, shared under CC BY-NC-SA 4.0 (BM 'Use this image' page). Hand-copy on CDLI: © the UET 5 authors/publishers — link only.

**Local images:** var/artifacts-staging/tablets/uet5-81/ — BM_131236_00141562_001.jpg; BM_131236_00909908_001.jpg; BM_131236_00909912_001.jpg; BM_131236_WCT53297a.jpg; BM_131236_WCT53297b.jpg; BM_131236_WCT53297c.jpg; BM_131236_WCT53297d.jpg; BM_131236_WCT53297e.jpg; BM_131236_left_edge.jpg (sizes and licence in rights.txt)

**For the player:** The most famous complaint letter in history. BM shows 9 images, including the left edge. Height 11.6 cm, width 5 cm, thickness 2.6 cm (BM). Found in No. 1 Old Street (AH site), Ea-nāṣir's house (ARCHIBAB archive); U.16814a. Exhibited at Zayed National Museum, Abu Dhabi, 2025-27, and SOAS 2000 (BM).

### 12. UET 5 9

- **Cited by:** README.md, person.lipit_ea_younger, tablet.school_exercise
- **CDLI:** [P414913](https://cdli.mpiwg-berlin.mpg.de/artifacts/414913) (also https://cdli.earth/P414913) — designation UET 5, 0009; publications: NABU 2016/5  (history); UET 5 9 (primary)
- **Museum no.:** IM 057181; **excavation no.:** U 16519; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** —
- **CDLI lineart:** https://cdli.earth/dl/lineart/P414913_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 26 lines; **CDLI translation:** none
- **Ur Online Project:** http://www.ur-online.org/subject/17195 — listed by CDLI; the site refused connections on 24 Nov 2026 (not verified).
- **ARCHIBAB:** https://archibab.fr/T17091 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Letter of Awīl-Amurrim to Ahu-kīnum: Imgur-Sîn has taken Ahu-kīnum's wife and daughter as pledges for a debt of 1/3 mina of silver; come back before they die grinding barley in detention.

**Transliteration (CDLI ATF, copied in full):**

```
&P414913 = UET 5, 0009 
#atf: lang akk 
@tablet 
@obverse 
1. a-na a-hu-ki-nu-um 
2. qi2-bi2-ma 
3. um-ma lu2-{d}mar-tu-ma 
4. isz-tu u4-mi-im 
5. sza a-na ha-ra-ni-im 
6. tu-s,u2-u2 
7. wa-ar-ki-ka-a-ma 
8. {disz}im-<gur>-{d}suen 
9. il-li-ka-am-ma 
10. um-ma szu-u2-ma 
11. _1/3(disz) ma-na ku3-babbar_ 
12. e-li-szu 
13. i-szu-u2 
14. asz-sza-at-ka 
@reverse 
1. u3# ma-ra-at-ka 
2. it-te-pe-e 
3. al-ka-am-ma 
4. la!-ma asz-sza-at-ka 
5. u3 ma-ra-at-ka 
6. i-na s,i2-bi-ti-im 
7. i-na hi-ta-szu-li-im 
8. i-mu-tu 
9. asz-sza-at-ka 
10. u3 ma-ra-at-ka 
11. szu-s,i2-i 
12. a-pu-tum 
```

**Translation (English), Oppenheim, *Letters from Mesopotamia* (Chicago 1967), no. 25, p. 91.** Published openly by the Institute for the Study of Ancient Cultures (ISAC), University of Chicago, under **CC BY-NC-ND 4.0** (https://isac.uchicago.edu/publications/letters-mesopotamia-official-business-and-private-letters-clay-tablets-two-millennia ; PDF https://isac-assets.s3.amazonaws.com/isac-publications/misc_letters_from_mesopotamia.pdf). Verbatim; may be quoted in full with attribution, not altered.

> Tell Ahu-kīnum: Awīl-Amurrim sends the following message:
>
> Immediately after you left for the trip, Imgur-Sin arrived here and claimed: "He owes me one-third of a mina of silver." He took your wife and your daughter as pledges. Come back before your wife and your daughter die from the work of constantly grinding barley while in detention. Please, get your wife and your daughter out of this.

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Hand-copy only (IM 57181; U.16519).

### 13. UET 5 191

- **Cited by:** person.amat_mamu, person.apil_ilisu, person.shep_sin, person.sin_uselli_kn, person.warad_ilishu
- **CDLI:** [P283677](https://cdli.mpiwg-berlin.mpg.de/artifacts/283677) (also https://cdli.earth/P283677) — designation UET 5, 191; publications: Charpin Clergé d'Ur p. 85-86 (history); UET 5 191 (history)
- **Museum no.:** IM 057267; **excavation no.:** U 07836γ; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** —
- **CDLI lineart:** https://cdli.earth/dl/lineart/P283677_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 60 lines; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T6256 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Self-redemption of a slave, I/Rim-Sin I 54 (1769): Ea-ṣilli, 'twenty years after Ku-Ningal died', redeemed himself by giving Ku-Ningal's five sons (Ešuluhuru, Enamtisud, Apil-ilišu, Sîn-uṣelli, Lipit-Ea) another slave, Warad-Haya; the heirs guarantee against any claim (Charpin, Clergé d'Ur pp. 85-86; per research notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P283677 = UET 5, 0191 
#atf: lang sux 
@tablet 
@obverse 
1. {disz}e2-[a-s,i-li2 mu]-ni 
2. ARAD2 [ku3-{d}nin]-gal 
3. egir ku3-{d}nin-gal nam-tar# nam-lu2-ulu3-sze3 
4. i-im-gen-na 
5. mu 2(u)-kam ba-zal-ma
6. ki e2-a-ga-mil szesz ku3-{d}nin-gal 
7. {disz}e2-szu-luh-u18-ru e2-nam-ti-su13-ud 
8. {disz}a-pil-i3-li2-szu {d}suen-u2-se2-li 
9. u3 li-pi2-it-e2-a dumu-mesz ku3-{d}nin-gal 
10. 1(disz) sag-nita2 ARAD2-{d}ha-ia3 mu-ni  
11. nam-du8-a-ni-sze3 im-ma-an-szum2-mu-usz-ma 
12. ni2-te-ni in-du8 
13. u4-kur2-sze3 e2-a-ga-mil szesz ku3-{d}nin-gal 
14. {disz}e2-szu-luh-u18-ru {disz}e2-nam-ti-du3-ud 
15. {disz}a-pil-i3-li2-szu {disz}{d}suen-u2-se3-li 
16. u3 li-pi2-it-e2-a dumu-mesz ku3-{d}nin-gal 
17. ugu e2-a-s,i-li2 nig2 na-me nu-tuku-usz 
18. inim-gal2-la sag-nita2 {disz}ARAD2-{d}ha-ia3
19. {disz}e2-a-s,i-li2 nam e2-a-ga-mil 
20. {disz}e2-szu-luh-u18-ru {disz}e2-nam-ti-su3-ud 
21. {disz}a-pil-i3-li2-szu {disz}{d}suen-u2-se2-li 
22. u3 li-pi2-it-e2-a dumu-mesz ku3-{d}nin-gal 
23. in-na-an-gub-bu-usz 
24. ARAD2 e2 ad-da-me 
25. nu-mu-na-an-du8-usz 
26. mu {d}nanna {d}utu 
27. u3 {d}ri-im-{d}suen lugal 
28. in-pa3-de3-mesz 
@reverse 
1. igi ib-ni-e2-a sanga 
2. {disz}{d}utu-na-s,i-ir dub-gal2 
3. {disz}{d}suen-na-di-in esz3-a-ab-du7 
4. {disz}e2-igi-du8-bi-i3-silim abrig2 
5. {disz}e2-me-szu-du7 abrig2 
6. {disz}e2-gesz-hur-bi-nam-ti-la iszib 
7. {disz}{d}utu-esz3-abzu-nir-gal2 iszib 
8. {disz}{d}nanna-dingir gudu4-abzu 
9. {disz}lu2-{d}ensi2-mah gudu4-abzu 
10. {disz}gub-ba-ni-du10 gudu4-abzu 
11. {disz}szu-{d}na-a-a en-nam 
12. {disz}lu2-{d}mar-tu dumu {d}utu-an-dul3  
13. {disz}ib-ni-{d}suen gudu4-abzu 
14. {disz}ku3-{d}en-ki-ka dumu lugal-ma-an-szum2 
15. {disz}eridu-li-wi-ir szesz-a-ni 
16. {disz}dingir-ma-an-szum2 nam-szita4 
17. {disz}ip-qu2-{d}nin-gal lu2-bappir 
18. {disz}nu-ur2-{d}inanna gudu4 {d}inanna 
19. {disz}ip-qu2-{d}sza-la szu-i 
20. {disz}e2-ki-gal-la nam-szita4 
21. {disz}ip-qu2-{d}nin-gal ra2-gaba 
22. {disz}{d}suen-ga-mil dumu {d}suen-sze-mi nar-sa {d}en-ki 
23. kiszib lu2-inim-ma-ab-bi-mesz 
24. iti bara2-za3-gar 
25. mu ki 2(u) 5(disz) i3-si-in{ki}-na# in-dab5-ba
@seal 1 
1. {d}utu-na-s,i-ir 
2. dub-gal2#
3. dumu {d}[...] 
@seal 2 
1. e2-nam-ti-su13-ud 
2. abrig2 
3. {d}en-ki eridu{ki}-ga 
4. dumu [ku3-{d}]nin-gal 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** A long text (60 lines in CDLI) with seals of the Ku-Ningal brothers on the envelope (Enamtisud's seal as abriqqum of Enki of Eridu, per notes). From No. 7 Quiet Street (U.7836γ). Hand-copy only (IM 57267).

### 14. UET 5 242

- **Cited by:** person.belanum, person.elmesum
- **CDLI:** [P415129](https://cdli.mpiwg-berlin.mpg.de/artifacts/415129) (also https://cdli.earth/P415129) — designation UET 5, 0242; publications: UET 5 242 (primary)
- **Museum no.:** UM 52-30-119; **excavation no.:** U 07827b; **holder:** Penn Museum, Philadelphia, Pennsylvania, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal (Hire); **dates referenced (CDLI):** —
- **CDLI photo:** https://cdli.earth/dl/photo/P415129.jpg (HTTP 200) — caption: "© Penn Museum"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415129_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Penn Museum:** https://www.penn.museum/collections/object.php?irn=568200 — old link, returns 403; current record https://collections.penn.museum/collections/object/568200
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/UM.52-30-119 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Penn Museum:** https://collections.penn.museum/collections/object/568200 (verified) — photograph online.
- **ARCHIBAB:** https://archibab.fr/T13052 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Hire, 10/IV/Samsu-iluna 7 (1743): the šatammum Apil-Šamaš hires Bēlānum from Elmešum (A4 p. 80). No CDLI transliteration.

**Rights:** class **a* (Penn NC-educational terms)**. Photograph Penn Museum; usable for research/educational, non-commercial purposes with the credit 'Object [number]. Courtesy of the Penn Museum.' Hand-copy on CDLI: link only.

**Local images:** var/artifacts-staging/tablets/uet5-242/ — UM_52-30-119_813480_1600.jpg (sizes and licence in rights.txt)

**For the player:** From the No. 7 Quiet Street group (U.7827b). Penn photograph (UM 52-30-119).

### 15. UET 5 536

- **Cited by:** people.md, person.ana_pani_ilim, person.imguya, person.kuni, person.shamash_magir, person.shamash_nasir, person.sin_ibbisu, person.zikir_ilisu, place.house_of_shamash_nasir
- **CDLI:** [P415411](https://cdli.mpiwg-berlin.mpg.de/artifacts/415411) (also https://cdli.earth/P415411) — designation UET 5, 0536; publications: Charpin Clergé d'Ur p. 116 (history); UET 5 536 (primary)
- **Museum no.:** IM 057449; **excavation no.:** U 07836xi; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Rim-Sin2.02.03.10
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415411_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 29 lines; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T6263 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Account, 10/III/Rim-Sin II year a: silver collected by Šamaš-nāṣir the kišibgallum for the 'house of the heralds' (bīt nāgirī): 1 shekel each from the houses of Kunî, Imguya and Sîn-iqīšam. Envelope with three seals.

**Transliteration (CDLI ATF, copied in full):**

```
&P415411 = UET 5, 0536 
#atf: lang akk 
@tablet 
@obverse 
1. _ku3-babbar_ gi-im-ri 
2. sza _e2 nimgir-ne_ 
3. sza {d}utu-na-s,i-ir _kiszib-gal2_ 
4. ig-mu-ru 
5. _1(disz) gin2 ku3-babbar_ 
6. _e2_ ku3-ni-i 
@reverse 
1. _[1(disz)] gin2 ku3-babbar_ 
2. _e2_ im-gu-u2-a 
3. _1(disz) gin2 ku3-babbar_ 
4. _e2_ {d}suen-i-qi2-za-am 
5. sza _iti sig4-a sza3 mu_ ri-im-{d}suen _lugal_ 
6. _iti sig4-a u4 1(u)-kam_ 
7. _mu_ ri-im-{d}suen _lugal uri2{ki}-ma e2-mud-kur-ra-ke4_ 
@envelope 
1. _dub 3(disz) gin2 ku3-babbar_ 
2. sza _e2 nimgir-ne_ 
3. sza _e2_ ku3-ni-i 
4. im-gu-u2-a 
5. u3 {d}suen-i-qi2-sza-am 
@seal 1 
1. {d}suen-[i-bi]-szu! 
2. _dumu_ {d}suen-i-[qi2]-sza-am 
3. _ARAD_ {d}[ri-im-{d}suen] 
@seal 2 
1. [...]-{d}nanna 
2. _sanga e2_ {d}nin-gal  
3. [_dumu_] im-gur-{d}suen 
4. _ARAD_ {d}[x] x [x] 
@seal 3 
1. zi-ki-ir-i3-li2-szu 
2. _gudu4-abzu {d}nanna_ 
3. _dumu_ ku3#-{[d]}nin-gal 
4. _ARAD_ {d}[x x] x 
```

**Working translation** (made for the game from the CDLI transliteration; not a scholarly edition; uncertain readings marked): 'Silver, the total for the house of the heralds that Šamaš-nāṣir the kišibgallum collected: 1 shekel of silver, house of Kunî; 1 shekel, house of Imguya; 1 shekel, house of Sîn-iqīšam; of month III in the year of Rim-Sin the king. Month III, day 10, year Rim-Sin, king of Ur, (made) the Emudkurra.' Envelope: 'Tablet of 3 shekels of silver of the house of the heralds, of the houses of Kunî, Imguya and Sîn-iqīšam.' Seals: (1) 'Sîn-[ibbi]šu, son of Sîn-iqīšam, servant of [Rim-Sin]'; (2) '[...]-Nanna, sanga of the temple of Ningal, son of Imgur-Sîn'; (3) 'Zikir-ilišu, gudu of the Abzu of Nanna, son of Ku-Ningal'.

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** A seal naming a man as 'servant of [Rim-Sin]' — the rebel king — rolled at Ur in his short reign. Findspot No. 5 Quiet Street per research notes; CDLI excavation no. U 07836xi, a No. 7 Quiet Street lot number per the notes' own findspot list, so the findspot needs checking. Hand-copy only (IM 57449).

### 16. YOS 12 277

- **Cited by:** people.md, person.atanah_ili, person.etellija, person.imgur_ishtar, person.marduk_lamassasu, person.munawwirum, person.nidnat_sin, townspeople-precinct.md
- **CDLI:** [P309823](https://cdli.mpiwg-berlin.mpg.de/artifacts/309823) (also https://cdli.earth/P309823) — designation YOS 12, 277; publications: CBCY 4 p. 188, YBC 9092 (citation); BiOr 38 (pp. 517-548) p. 534 (citation); Charpin Clergé d'Ur p. 173-174 (history); YOS 12 277 (primary)
- **Museum no.:** YBC 09092; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** ; **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.07.12.14
- **CDLI lineart:** https://cdli.earth/dl/lineart/P309823_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 38 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-023147 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.9092 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T5280 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Field purchase, 14/XII/Samsu-iluna 7 (1743): Ahum son of Waqar-abušu buys a 2-iku flood-field for 4⅓ shekels; first witness Sîn-māgir the mayor (rabiānum), second the colonel (UGULA GIDRI) Munawwirum (per research notes, A4 pp. 451, 463).

**Transliteration (CDLI ATF, copied in full):**

```
&P309823 = YOS 12, 277  
#atf: lang akk 
@tablet 
@obverse 
1. _2(iku) GAN2 a-sza3 u2-sal_ 
2. _us2-sa-du_ e-tel-pi4-{d}suen 
3. u3 {d}en-lil2-ma-lik 
4. _da pa5_ mi-rum u3 _da pa5_ i3-li2-x-ar 
5. _[a-sza3] u2-sal_ im-gur-isz8-tar2 _dumu_ a-li2-wa-aq-rum 
6. [u3 a-ta]-na-ah-i3-li2 _szesz-a-ni_ 
7. [_ki_ im-gur]-isz8-tar2 u3 a-ta-na-ah-i3-li2 
8. _szesz-a-ni_ 
9. [_lugal a]-sza3 u2-sal-e-ne_
10. [{disz}]a-hu-um _dumu_ wa-qar-a-bu-szu 
11. _in-szi-sa10_ 
12. _4(disz) 1/3(disz) gin2 ku3-babbar sa10 til-la-ni-sze3_ 
13. _in-na-an-la2_ 
14. _u4-kur2-sze3 inim-gal2-la a-sza3 u2-sal_ 
15. {disz}im-gur-isz8-tar2 _dumu_ a-li-wa-aq-rum 
16. u3 a-ta-na-ah-i3-li2 _szesz-a-bi_ 
17. _in-na-an-gub-bu-e-ne_ 
@reverse 
1. _nu-ub-ta-bal-e-ne_ 
2. _mu_ {d}nanna {d}utu {d}marduk 
3. u3 sa-am-su-i-lu-na _lugal in-pa3-mesz_ 
4. _igi_ {d}suen-ma-gir ra-bi-a-nu 
5. {disz}mu-na-wi-rum _ugula gidri_ 
6. {disz}ta-ki-il-i3-li2-szu! _dumu_ {d}nin-a-zu-ga-mil 
7. {disz}dingir-ba-ni _dumu_ ni-id-na-at-{d}suen 
8. [{disz}x]-x-{d}suen _dumu_ {d}suen-mu-ba-li2-it, 
9. [{disz}... _dumu_] {d}iszkur-ra-bi  
10. [{disz}...] _dumu_ gi-mil-i3-li2  
11. [{disz}...] x x _dumu_ bi-tu-u2-a 
12. [{disz}i3-li2]-ma#-a-hi _dumu_ a-li2-a-a-am-szi 
13. [{disz}i3]-li2-ma-a-hi _dumu_ i-tu-rum 
14. [{disz}a]-pil-{d}mar-tu _dub-sar_ 
15. _kiszib-a-ni u3 kiszib lu-ki-inim-ma-ab-bi-mesz_ 
16. _ib2-ra_ 
17. _iti sze-sag11-ku5 u4 1(u) 4(disz)-kam_ 
18. _mu {gesz}tukul szu-nir ku3-sig17 ku3-babbar_ 
@seal 1 
1. im-gur-isz8-tar2 
2. _dumu_ a-li2-wa-aq-rum 
3. _ARAD_ {d}iszkur
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** A field sale witnessed by the mayor and a colonel of the Babylonian garrison. Yale (YBC 9092); hand-copy only in CDLI.

### 17. YOS 12 333

- **Cited by:** person.addu_tayyar, person.damiq_ea, person.etellija, person.sin_imnanni, person.uri_liser
- **CDLI:** [P306500](https://cdli.mpiwg-berlin.mpg.de/artifacts/306500) (also https://cdli.earth/P306500) — designation YOS 12, 333; publications: CBCY 4 p. 72, YBC 5429 (citation); BiOr 38 (pp. 517-548) p. 547 (citation); BiOr 38 (pp. 517-548) 547 (history); YOS 12 333 (primary)
- **Museum no.:** YBC 05429; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.11.01.01
- **CDLI lineart:** https://cdli.earth/dl/lineart/P306500_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 15 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-019493 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.5429 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T24616 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Hire, 1/I/Samsu-iluna 11 (1739): Sîn-imnanni and Uri-līšer hire Addu-tayyār 'from Muhaditum' at 2 sūtu (ban) of barley a day, paid at the quay of Ur (per research notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P306500 = YOS 12, 333 
#atf: lang akk 
@tablet 
@obverse 
1. {disz}{d}iszkur-ta-a-a-ar _mu-ni_ 
2. _ki_ mu-ha-di-tum 
3. {disz}{d}suen-im-na-an-ni 
4. u3 uri2{ki}-li-sze-er 
5. _in-hun{un}_ 
6. _2(ban2) sze-ta-am3_ 
7. _u4_-ma-at i-la-kum 
8. _kar-ra uri2{ki}-ma_ 
9. _sze i3-ag3-e_ 
@reverse 
1. _igi_ {d}suen-ra-bi 
2. DISZ sig-e2-a 
3. DISZ ne2-pe-esz-et-sin 
4. DISZ li-pi2-it-esz18-dar 
5. _iti bara2-za3-gar u4 1(disz)-kam_ 
6. _mu us2-sa ugnim i-da-ma-ra-as, {gesz}tukul ba-an-sag3_ 
@seal 1 
$ illegible 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Daily wages in barley, paid at Ur's quay, in the year of the revolt. Yale (YBC 5429); hand-copy only.

### 18. YOS 12 334

- **Cited by:** heavens.md, month.si11_01, people.md, person.apil_adad, person.balmunamhe, person.etellija, person.ishtar_ili, place.villa_of_balmunamhe
- **CDLI:** [P307356](https://cdli.mpiwg-berlin.mpg.de/artifacts/307356) (also https://cdli.earth/P307356) — designation YOS 12, 334; publications: CBCY 4 p. 112, YBC 6322 (citation); YOS 12 334 (primary)
- **Museum no.:** YBC 06322; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** ; **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.11.01.09
- **CDLI lineart:** https://cdli.earth/dl/lineart/P307356_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 16 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-020388 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.6322 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T24267 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** 9/I/Samsu-iluna 11 (1739): two oxen belonging to Balmunamhe entrusted to Ištar-ili to grow sesame (A4, per research notes: 'Balmunamhe keeps track of the oxen; Ištar-ili answers for them').

**Transliteration (CDLI ATF, copied in full):**

```
&P307356 = YOS 12, 334 
#atf: lang akk 
@tablet 
@obverse 
1. _1(disz) gu4 a2-ur3-ra_ 
2. _1(disz) gu4_ 4(disz) 
3.    _2(disz) gu4 hi-a_ 
4. sza bala-mu-nam-he2 
5. a-na _sze-gesz-i3_ e2-pe2-szi-im 
6. a-na esz18-dar-dingir pa-aq-du 
7. sze-pi2-it _gu4 hi-a_ 
8. {disz}bala-mu-nam-he2 er-te-ne-ed-di 
9. a-na pi2-ha-at _gu4 hi-a_ 
10. {disz}esz18-dar-dingir iz-za-az 
@reverse 
1. _igi_ e2-a 
2. _igi_ {d}utu 
3. {disz}{d}suen-uru4 _dumu_ {d}utu-mu-sze-zi-ib 
4. {disz}szu-e2-a _dumu_ {d}suen-im-gur-an-ni 
5. _iti bara2-za3-gar u4 9(disz)-kam_ 
6. _mu_ sa-am-su-i-lu-na _lugal-e du11-ga an {d}en-lil2-bi-ta bad3 unu{ki}-bi bad3 uri5{ki}_ 
@seal 1 
# no legend 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Yale (YBC 6322); hand-copy only.

### 19. YOS 12 543

- **Cited by:** month.si11_02, people.md, person.balmunamhe, person.e_igidubi_isilim, person.etellija, person.ilsu_ibbisu, person.ishtar_ili, person.ishtar_ilum, place.house_of_e_igidubi_isilim, place.sesame_field, places.md
- **CDLI:** [P307269](https://cdli.mpiwg-berlin.mpg.de/artifacts/307269) (also https://cdli.earth/P307269) — designation YOS 12, 543; publications: CBCY 4 p. 108, YBC 6233 (citation); YOS 12 543 (primary); Charpin, NABU 1987/35-35 (seals)  (history)
- **Museum no.:** YBC 06233; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Larsa (mod. Tell as-Senkereh); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.--.02.10+
- **CDLI photo:** https://cdli.earth/dl/photo/P307269.jpg (HTTP 200) — caption: "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P307269_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-020299 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.6233 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T22373 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Sesame partnership lease, Samsu-iluna 11 (1739): a 10-iku field of Ištar-ilum leased to Ilšu-ibbišu, Bala and Ištar-ilum to grow sesame in partnership (ana tappûtim). Dates disagree: research notes 29/II; ARCHIBAB 10/II. Yale lists seal impressions of Nabi-Damgalnunna son of Balmunamhe (servant of Enki), Eridu-liwwir (servant of Enki and Damgalnunna) and E-igidubi-isilim, abriqqum of Enki of Eridu, son of Nanna-addani (Charpin NABU 1987/35-36).

**Rights:** class **a (CC0)**. Photograph: Yale Babylonian Collection, labelled CC0-1.0 on CDLI. Hand-copy: link only.

**Local images:** var/artifacts-staging/tablets/yos12-543/ — CDLI_P307269_photo_YBC_6233.jpg (sizes and licence in rights.txt)

**For the player:** Three seals rolled across one small tablet (84 x 52 x 30 mm, Yale), one of them the abriqqum E-igidubi-isilim, proving he was alive in 1739. Yale photograph is CC0. No CDLI transliteration.

### 20. YOS 12 212

- **Cited by:** person.ipqu_ea, person.lipit_eshtar, place.inanna_temple, power.inanna
- **CDLI:** [P306448](https://cdli.mpiwg-berlin.mpg.de/artifacts/306448) (also https://cdli.earth/P306448) — designation YOS 12, 212; publications: CBCY 4 p. 69, YBC 5367 (citation); BiOr 38 (pp. 517-548) p. 547 (citation); BiOr 38 (pp. 517-548) 547 (history); YOS 12 212 (primary)
- **Museum no.:** YBC 05367; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.07.01.09
- **CDLI photo:** https://cdli.earth/dl/photo/P306448.jpg (HTTP 200) — caption: "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P306448_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 20 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-019431 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.5367 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T24615 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Witness statement, 9/I/Samsu-iluna 7 (1743): confirmation by two witnesses in the temple of Inanna about sums of silver or grain (A4 p. 80 no. 27).

**Transliteration (CDLI ATF, copied in full):**

```
&P306448 = YOS 12, 212 
#atf: lang akk 
@tablet 
@obverse 
1. _2(disz) 1/2(disz) gin2 ur5-ra_ nu-ur2-esz18-dar 
2. _5/6(disz) gin2 1(u) 5(disz)_ sza _ensi_ 
3. a-na e2-a-i-din-nam 
4. na-da-nam iq-bu-u2 
5. _2(asz) gur sze_ li-pi2-it-esz18-dar 
6. _3(asz) 3(barig) 3(ban2) 6(disz) sila3 sze_ 
7. {disz}ne2-pe-esz-et-{d}suen 
8. _2(asz) 1(barig) 1(ban2) gur_ sza {d}suen-u2-se2-li 
9. {disz}nu-ur2-esz18-dar i-qi2-pu 
@reverse 
1. szi-bu ip-qu2-e2-a a-hu-szu 
2. u3 ha-an-da-tum _dam_ nu-ur2-esz18-dar 
3. sza i-na _kisal {d}inanna-ke4_ 
4. u2-bi-ir-ru-u2 
5. _igi_ i-din-{d}suen 
6. DISZ e2-a-ga-mil 
7. DISZ {d}suen-e-mu-qi2 
8. DISZ uri2{ki}-li-sze-er 
9. DISZ li-pi2-it-esz18-dar 
10. _iti bara2-za3-gar u4 9(disz)-kam_ 
11. _mu_ sa-am-su-i-lu-na _lugal_ {gesz}tukul szu-nir ku3-sig17 ku3-babbar_ 
```

**Rights:** class **a (CC0)**. Photograph: Yale Babylonian Collection, labelled CC0-1.0 on CDLI. Hand-copy: link only.

**Local images:** var/artifacts-staging/tablets/yos12-212/ — CDLI_P306448_photo_YBC_5367.jpg (sizes and licence in rights.txt)

**For the player:** Testimony given in Inanna's temple. Yale photograph (CC0).

### 21. YOS 12 282

- **Cited by:** people.md, person.iddin_ninsikila, person.sin_mudammiq, person.sin_uselli_wa
- **CDLI:** [P306451](https://cdli.mpiwg-berlin.mpg.de/artifacts/306451) (also https://cdli.earth/P306451) — designation YOS 12, 282; publications: CBCY 4 p. 69, YBC 5371 (citation); BiOr 38 (pp. 517-548) p. 534 (citation); Charpin Clergé d'Ur p. 165 (history); YOS 12 282 (primary)
- **Museum no.:** YBC 05371; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.08.01.01
- **CDLI lineart:** https://cdli.earth/dl/lineart/P306451_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 23 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-019435 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.5371 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T5302 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Prebend rental, 1/I/Samsu-iluna 8 (1742): Sîn-išmeni leases two prebends; first witness Sîn-mudammiq the rider (RA2.GABA) (per research notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P306451 = YOS 12, 282  
#atf: lang akk 
@tablet 
@obverse 
1. _mar-za_ {d}ba-ba6 
2. u3 {d}nergal 
3. _mu 1(disz)-kam iti 1(disz)-kam u4 1(u) 5(disz)-kam#_ 
4. _ki_ {d}suen-u2-se-li 
5. <u3> {disz}a-hu-um 
6. a-na tu-ur-szu-mi-[im] 
7. {disz}suen-isz-me-ni 
8. u2-sze-s,i 
9. i-na _mu 1(disz)-kam#_ 
@reverse 
1. _4(barig) 1(disz)? sila3_ [...] 
2. _4(barig) sze_ x [...] 
3. a-na {d}suen-u2-se-[li u3 a-hu-um] 
4. {disz}{d}suen-isz-me-ni [i-na-ad-di-in] 
5. isz-tu _igi 4(disz)-gal2# [...] 
6. zabar {d}suen [...] x
7. _igi_ {d}suen-mu-da-[mi-iq] _ra2-gaba_ 
8. {disz}du-mu-uq!-{d}utu _dumu_ {d}utu-sze-mi 
9. [{disz}]i-din-{d}nin-sikil-la 
10. _iti bara2-za3-gar u4 1(disz)-kam_ 
11. _mu_ sa-am-su-i-lu-na _lugal-e {uruda}ki-lugal-gub i7 hur-sag [didli-bi-ta] he-nun{+un} he2-gal2_ 
@seal 1 
1. a-hu#-[um] 
2. _dumu_ wa-qar-[a-bu-szu] 
3. _ARAD_ {d}[x] 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Yale (YBC 5371); hand-copy only.

### 22. YOS 12 74

- **Cited by:** person.beli_iddinam, person.ishtar_muballitat, person.sin_iribam_scribe
- **CDLI:** [P307761](https://cdli.mpiwg-berlin.mpg.de/artifacts/307761) (also https://cdli.earth/P307761) — designation YOS 12, 074; publications: CBCY 4 p. 128, YBC 6744 (citation); BiOr 38 (pp. 517-548) p. 537-538 (citation); MVS 17 no. 78 (history); YOS 12 74 (primary)
- **Museum no.:** YBC 06744; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.03.07.15
- **CDLI lineart:** https://cdli.earth/dl/lineart/P307761_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-020810 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.6744 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T22381 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Slave sale, 15/VII/Samsu-iluna 3 (1747): Bēlī-iddinam son of Sîn-ēriš buys the slave woman Ištar-muballiṭat, 'born in the rugbum' (probably house-born), from Muzuše son of Annum-pî-Ištar for 11 shekels (A4 pp. 70-71).

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Yale (YBC 6744); hand-copy only; no CDLI transliteration.

### 23. YOS 12 67

- **Cited by:** heavens.md, people.md, person.balmunamhe, person.nergal_hazir
- **CDLI:** [P307354](https://cdli.mpiwg-berlin.mpg.de/artifacts/307354) (also https://cdli.earth/P307354) — designation YOS 12, 067; publications: CBCY 4 p. 112, YBC 6320 (citation); Charpin Clergé d'Ur p. 159-160 (history); YOS 12 67 (primary); Charpin, NABU 1987/36  (history)
- **Museum no.:** YBC 06320; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Larsa (mod. Tell as-Senkereh); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.03.03.30
- **CDLI lineart:** https://cdli.earth/dl/lineart/P307354_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 18 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-020386 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.6320 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T5277 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Receipt, 20/III/Samsu-iluna 3 (1747): Bala receives silver 'on the arrears of the zabardabbum of Ur Sîn-šēmi for the year Samsu-iluna 2' (A4 pp. 79-80). Seal of a Balmunamhe the scribe, son of Sîn-nūr-mātim (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P307354 = YOS 12, 067  
#atf: lang akk 
@tablet 
@obverse 
1. _2/3(disz) ma-na 7(disz) 1/3(disz) gin2 ku3-babbar_ 
2. _sza3-ba la2-u_ {d}suen-sze-mi _zabar-<dab5>_ uri2#{ki} 
3. _sza3 mu ama-ar-gi16? ki-en-gi ki-uri_ 
4. nam-ha-ar-ti {disz}bala-a 
5. _ki_ {d}suen-sze-mi _zabar-dab5_ uri2#{ki#} 
6. _nig2-szu_ i-di-ia?-tum 
7. sza a-na gi-mil-dingir a-na szu-ud-du-nim 
8. na-ad-nu 
9. i-na babila2{ki} 
10. _nig2#-[ka9]-ak_-szu 
11. [i]-sza#-ak-ka-an 
@reverse 
1. _iti sig4-a u4 3(u)-kam_ 
2. _mu#_ sa-am-su#-[i-lu-na] _lugal i7#_ [sa]-am#-su-i-lu-na na-qa2-ab-nu-hu-usz x 
@seal 1 
# coll. Charpin, NABU 1987/36
1. bala-mu-[nam]-he2 
2. _dub-sar_ 
3. _dumu_ {d}suen-nu-ur2-ma-[tim] 
4. _ARAD_ {d}en-ki# 
5. u3 {d}[...] 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Yale (YBC 6320); hand-copy only.

### 24. SVJAD 21

- **Cited by:** codex.street_of_amurrum, district.old_quarter, jobs.md, people.md, person.annum_pi_sin, person.apil_ilisu_sin_ituram, person.iddin_sin_annum_pi_ningal, person.shamash_ili, person.sin_iribam_scribe
- **CDLI:** [P412502](https://cdli.mpiwg-berlin.mpg.de/artifacts/412502) (also https://cdli.earth/P412502) — designation SVJAD 021; publications: SVJAD 21 (primary)
- **Museum no.:** Erm 15178; **excavation no.:** —; **holder:** State Hermitage Museum, St. Petersburg, Russian Federation
- **Provenience:** Larsa (mod. Tell as-Senkereh); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Rim-Sin2.02.12.09
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** none; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T6369 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Land purchase, 9/XII/Rim-Sin II year a: Annum-pî-Sîn, šandabakkum of Nanna, buys 1½ iku 30 SAR of bare land 'in Kummum' next to Apil-Ašnan, beside 'the street of Amurrum' (E.SÍR dMAR.TU, line 4), for 6 shekels — the only ancient street name found at Ur (A4 pp. 73-74, 404).

**Rights:** class **— (no image)**. No image exists online.

**For the player:** Names a street of Ur. Held in the State Hermitage Museum, St Petersburg (Erm 15178); CDLI has no image and no transliteration; CDLI gives provenience Larsa while ARCHIBAB and A4 treat it as Ur.

### 25. NBC 6764

- **Cited by:** people.md, person.ea_sharrum, person.shamash_liwwir, person.sin_iddinam_imgurrum, person.sin_mustal, person.sin_remeni
- **CDLI:** [P298569](https://cdli.mpiwg-berlin.mpg.de/artifacts/298569) (also https://cdli.earth/P298569) — designation Archibab 4, 468-471; publications: CBCY 2 p. 42 NBC 6764 (citation)
- **Museum no.:** NBC 06764; **excavation no.:** —; **holder:** Nies Babylonian Collection, Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal (sale); **dates referenced (CDLI):** Samsu-iluna.04.03.28
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** none; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-009748 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/NBC.6764 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T25226 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Purchase of an empty plot, 28/III/Samsu-iluna 4 (1746), in the Sîn-muštal (chief of merchants) dossier; edited in ARCHIBAB 4 pp. 468-470 (Fiette & Földi). Witnesses include Enlil-issu son of Mannum-kīma-Sîn and Sîn-iddinam son of Imgurrum (per research notes).

**Rights:** class **— (no image)**. No image exists online.

**For the player:** Yale (Nies Babylonian Collection, NBC 6764). CDLI has no image and no transliteration (primary publication is the ARCHIBAB 4 edition).

### 26. MAH 15899

- **Cited by:** people.md, person.apil_ashnan, person.apil_ilisu_sin_ituram, person.dada, person.etellija, person.itti_sin_milki, person.sep_sin_balitum, person.shamash_ili, person.sin_asared, person.sin_liris, person.warad_marduk
- **CDLI:** [P423881](https://cdli.mpiwg-berlin.mpg.de/artifacts/423881) (also https://cdli.earth/P423881) — designation MAH 15899 & MAH 16409; publications: JCS 05 (pp. 18-20) 019, no. 2.5 (citation)
- **Museum no.:** MAH 15899 & MAH 16409; **excavation no.:** —; **holder:** Musée d'Art et d'Histoire, Geneva, Switzerland
- **Provenience:** uncertain (mod. uncertain); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Rim-Sin2.A
- **CDLI photo:** https://cdli.earth/dl/photo/P423881.jpg (HTTP 200) — caption: "© Musée d'Art et d'Histoire, Geneva, Switzerland"
- **CDLI photo (envelope):** https://cdli.earth/dl/photo/P423881_e.jpg (HTTP 200) — caption: "© Musée d'Art et d'Histoire, Geneva, Switzerland"
- **CDLI transliteration:** none; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T25224 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Purchase, 10/XII/Rim-Sin II year a: during the revolt, Apil-Ašnan buys a 12-day sweeper's prebend in Nanna's great court for 2 shekels (per research notes, A4 pp. 64-76). Seal of Sîn-līriš son of Ahiya, SANGA2.MAH, servant of Ninšubur. Tablet MAH 15899 with envelope MAH 16409; published by Cavigneaux & Clevenstine (AoF 50) per ARCHIBAB.

**Rights:** class **c (photo, no licence stated)**. Photograph © the holding museum (CDLI caption); no open licence found — link only.

**For the player:** Tablet and envelope both photographed (MAH Geneva). CDLI provenience 'uncertain'; no transliteration in CDLI.

### 27. BM 106470

- **Cited by:** (operator list / research notes; not in docs/world)
- **CDLI:** [P200717](https://cdli.mpiwg-berlin.mpg.de/artifacts/200717) (also https://cdli.earth/P200717) — designation Fs Owen 203-204, 02; publications: Fs Owen p.201-217 p. 203-204, 2 (primary); Fs Sigrist (pp. 159-176) 167 (history)
- **Museum no.:** BM 106470; **excavation no.:** —; **holder:** British Museum, London, UK
- **Provenience:** Umma (mod. Tell Jokha); **period:** Ur III (ca. 2100-2000 BC); **genre:** Legal; **dates referenced (CDLI):** Amar-Suen.05.--.--
- **CDLI lineart:** https://cdli.earth/dl/lineart/P200717_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI photo (detail):** https://cdli.earth/dl/photo/P200717_d.jpg (HTTP 200) — caption: "© The Trustees of the British Museum (CC-BY-NC-SA-4.0)"
- **CDLI transliteration:** yes, 25 lines; **CDLI translation:** none
- **Database of Neo-Sumerian Texts:** http://bdtns.cesga.es/058041
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/BM.106470 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1913-0416-1302
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1913-0416-1302 (verified in a browser; curl and WebFetch get HTTP 403) — photograph(s) online, CC BY-NC-SA 4.0
- **ARCHIBAB:** no record found by publication search (Ur III text; ARCHIBAB covers the Old Babylonian period only)

**What it says (summary, not a translation):** Ur III (Umma, Amar-Suen 5 = c. 2042 BCE): Šešani owed Ur-kallamu 20½ shekels; for 10 shekels Ur-kallamu seized Šešani's son Lu-dingira in the presence of Ki'ag, leaving 10½ shekels owed; witnesses of the seizure, an oath administrator, a priest of the oath, a judge (per research notes, Reid thesis). Not from Ur and 300 years earlier than the game.

**Transliteration (CDLI ATF, copied in full):**

```
&P200717 = Fs Owen 203-204, 02 
#atf: lang sux 
@tablet 
@obverse 
1. 1/3(disz) ma-na 1/2(disz) gin2 ku3-babbar 
2. szesz-a-ni-ir 
3. ur-kal-la-mu 
4. in-da-an-tuku-am3 
5. sza3-bi 1(u) gin2 ku3-babbar-sze3 
6. szesz-a-ni lu2-dingir-ra dumu-ni 
7. ur-kal-la-mu 
8. igi ki-ag2-sze3 in-na-an-dab5 
9. 1(u) 1/2(disz) gin2 ku3 KU in-da-an-tuku-a 
10. 1(u) gin2 ku3 sa10-am3 lu2-dingir-ra-ka i3-me-a 
@reverse 
1. ur-kal-la-mu 
2. nam-erim2-e ki-ag2-e ba-an-szum2 
3. inim-ma-dingir maszkim nam-erim2-bi-im 
4. la-lu5-mu gudu4 nam-erim2 ku5-ra2-bi-im 
5. 1(disz) u3-ma-ni 
6. 1(disz) du-du-mu 
7. lu2-inim-ma sag dab5-ba-me 
8. ur-{d}li9-si4 di-ku5 
9. 1(disz) kal-la-mu dumu inim-{d}szara2 
10. 1(disz) ur-nigar{gar} egir-re2 
11. 1(disz) ur-{d}ba-ba6 dumu gu-du-du 
12. 1(disz) a-kal-la dumu lugal-iti-da 
13. 1(disz) i3-da-mu 
14. lu2 ki-ba gub-ba-me 
15. mu en-unu6-gal {d}inanna ba-hun 
```

**Rights:** class **a (CC BY-NC-SA)**. Photograph © The Trustees of the British Museum, shared under CC BY-NC-SA 4.0 (BM 'Use this image' page). Hand-copy on CDLI: © the UET 5 authors/publishers — link only.

**Local images:** var/artifacts-staging/tablets/bm-106470/ — BM_106470_00816469_001.jpg (sizes and licence in rights.txt)

**For the player:** BM photograph (reverse/detail) and CDLI detail photo; 3 inches wide (BM). Listed in the Database of Neo-Sumerian Texts (BDTNS).

### 28. BIN 7 41

- **Cited by:** codex.pestle, job.pestle_boy, person.lamassani
- **CDLI:** [P292812](https://cdli.mpiwg-berlin.mpg.de/artifacts/292812) (also https://cdli.earth/P292812) — designation BIN 07, 041; publications: BIN 7 41 (primary); CBCY 2 p. 17, NBC 5345 (citation); ZA 60 (pp. 8-53) 19 (citation); MCS 1 32 (history); LFM 92 (history); AbB 9 228 (history)
- **Museum no.:** NBC 05345; **excavation no.:** —; **holder:** Nies Babylonian Collection, Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** ; **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** —
- **CDLI lineart:** https://cdli.earth/dl/lineart/P292812_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 32 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-008325 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/NBC.5345 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T12895 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Letter of Akatija to Sinni: she is raising a boy so that someone will bury her, but the merchant demands 'the pestle' (legal title to the boy). ARCHIBAB re-numbers it AbB 9 228; Nippur.

**Transliteration (CDLI ATF, copied in full):**

```
&P292812 = BIN 07, 041 = AbB 09, 228 
#atf: lang akk 
@tablet 
@obverse 
1. a-na {d}suen-ni-i 
2. qi2-bi2-ma 
3. um-ma a-ka-ti-ia a-ha-at-ka#-ma# 
4. {d}en-lil2 {d}nin-urta u3 {d}nin-imma3# 
5. asz-szum-ia da-ri-isz _u4_-mi# 
6. li-ba-al-li-t,u3-ka# 
7. a-na i-li sza pa-ni-ka# 
8. u3-ka-la-ma-an-ni 
9. i-na qu3-ut-ri-na-tim# 
10. qa2-ta-a-a pu-lu-sza 
11. isz-<tu> _u4_-mi _mu 3(disz)-kam{am}_ 
12. _a-sza3_-lum u2-ul BI-ri 
@reverse 
1. a-na-ku-u2 ba?-al#-[t,a-a-ku] 
2. _a-sza3_-lum i-na-an-na 
3. sze-am ma-li 
4. at-ta lu sza-am-szu-ma 
5. s,e2-et-ka lu-usz-ta-ha-an 
6. at-ta lu e-re-nu#-um#-ma 
7. i-na s,i2-li-ka s,e2#-[tum (x)] 
8. a-a ih-mu-t,a-ni [x] 
9. a-mi-ni a-sza-ar [x (x x)] 
10. _a-sza3_-li a-bi-ia [x (x x)] 
11. i-ba-asz-szu e-pe-ri# [x (x x)] 
12. u3 s,u2-ha-ra-am 
13. isz-te-en u3-ra-bi#-ma 
14. um-ma a-na-ku-u2-ma 
15. a-na qe3-be2-ri-ia 
@left 
@column 1 
1. li-ir-bi-a 
2. i-na-an-na-a 
3. _dam#-gar3_-ru 
@column 2 
1. u3-ka-la-ni um-ma [szu]-ma# 
2. bu-ka-na szu-tu-KI 
```

**Translation (English), Oppenheim, *Letters from Mesopotamia* (Chicago 1967), no. 27, p. 92.** Published openly by the Institute for the Study of Ancient Cultures (ISAC), University of Chicago, under **CC BY-NC-ND 4.0** (https://isac.uchicago.edu/publications/letters-mesopotamia-official-business-and-private-letters-clay-tablets-two-millennia ; PDF https://isac-assets.s3.amazonaws.com/isac-publications/misc_letters_from_mesopotamia.pdf). Verbatim; may be quoted in full with attribution, not altered.

> Tell Sinni: Your sister Akatija sends the following message:
>
> May the gods Enlil, Ninlil, and Ninšubur keep you for my sake in good health forever.
>
> For the god who would make me see your face again, (I would gladly provide) incense with lavish hands.
>
> For three years the field has not been thirsting for water, and I myself have been in good health, and the field is now full of barley.
>
> You are the sun, let me warm myself in your rays; you are the cedar, in your shade let me not be burnt. Why (should I worry)? Where there is a field belonging to my father, there is sustenance for me!
>
> Now, I have (acquired and) am raising a boy, telling myself: Let him grow up, so that there will be somebody to bury me. But the merchant confronts me now with the demand: Hand over to me the "pestle" (to indicate that the boy legally belongs to the merchant)!

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Yale (NBC 5345); hand-copy only in CDLI.

### 29. UET 5 485

- **Cited by:** heavens.md, person.ahu_waqar, person.appa, person.baya, person.elmesum, person.iddin_nanaya, person.ili_remanni, person.mannashu, person.nabi_shamash, person.nepeset_sin, person.uselli_ashgab
- **CDLI:** [P415360](https://cdli.mpiwg-berlin.mpg.de/artifacts/415360) (also https://cdli.earth/P415360) — designation UET 5, 0485; publications: UET 5 485 (primary)
- **Museum no.:** IM 057415; **excavation no.:** —; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.11.01.29
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415360_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 21 lines; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T12551 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Grain receipt for 12 persons, Samsu-iluna 11 (A4: 2/I/Si 11; ARCHIBAB: 2/I/Si 11; research notes report the CDLI transliteration reads day 29). Includes a barber Elmešum giving 1 barig barley (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P415360 = UET 5, 0485 
#atf: lang sux 
@tablet 
@obverse 
1. 4(ban2) sze a-hu-wa-qar lu2-azlag2 
2. 1(barig) sze u2-s,e-li2 aszgab 
3. 1(barig) sze el-me-szum szu-i 
4. 4(ban2) sze dumu ur-{d}nin-[x] 
5. 1(barig) 2(ban2) sze ki 1(disz) 
6. 1(barig) sze ki 2(disz) e-t,e-ia-tum 
7. 1(barig) sze i3-li2-KA?-{d}utu 
8. 2(barig) sze ne-pe-sze-et-{d}suen 
9. szesz ensi 
10. 1(asz) x x [sze?] gur? 
@reverse 
1. 3(barig) 3(ban2) ma-an-na-szu 
2. 1(barig) 4(ban2) pu-tum 
3. 5(ban2) mu-ha-ad-du-um dumu sig-{d}suen? 
4. 1(barig) sze ba-a-a muhaldim 
5. 3(ban2) i3-li2-re-ma-an-ni 
6. szu-nigin2 3(asz) 1(barig) 1(ban2) gur sze 
7. szu-ti-a na-bi-{d}utu 
8. giri3 a-ap-pa-a 
9. u3 i-din-{d}na-na-a szu-ti-a 
10. iti bara2-za3-gar u4 2(u) 9(disz)-kam 
11. mu bad3 uri2{ki}-ma u3 unu{ki}-ga ba-an-gul-e 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Iraq Museum (IM 57415); hand-copy only.

### 30. YOS 12 354

- **Cited by:** codex.journey_symbol, month.si11_12, people.md, person.ba_amu, person.sin_ismeni, person.sinni
- **CDLI:** [P306454](https://cdli.mpiwg-berlin.mpg.de/artifacts/306454) (also https://cdli.earth/P306454) — designation YOS 12, 354; publications: CBCY 4 p. 70, YBC 5376 (citation); BiOr 38 (pp. 517-548) p. 547 (citation); Charpin Clergé d'Ur p. 167 (history); YOS 12 354 (primary); AS 16, p.217-224 p. 224 (citation); Schwemer, Wettergottgestalten (2001) 325  (history)
- **Museum no.:** YBC 05376; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.11.12.11
- **CDLI lineart:** https://cdli.earth/dl/lineart/P306454_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 16 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-019440 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.5376 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T5307 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Lease, 11/XII/Samsu-iluna 11 (1739): Ba'amu leases from Sîn-išmeni 'the journey of a divine symbol' (the touring rights of Adad of the gate of Ninazu) on half-shares; sealed by Ilum-ma-AN son of Ikūn-pî-Sîn, gudu of Ninurta, servant of Adad (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P306454 = YOS 12, 354  
#atf: lang akk 
@tablet 
@obverse 
1. _kaskal {d}iszkur ka2_ {d}nin-a-zu 
2. sza sin-isz-me-ni 
3. _ki_ sin-isz-me-ni 
4. {disz}ba-a-a-mu 
5. u2-sze-s,i2 
6. sze-a-am u3 mi-im-ma 
7. sza# [i-ba-asz]-szu# 
@reverse 
1. a-hu-um ma-la a-hi 
2. i-zu-zu-u2 
3. _igi_ a-pil-ia-tum 
# Charpin reads: a-pi2-, that is a-bi2- ? 
$ blank space 
4. _iti sze-sag11-ku5 u4 1(u) 1(disz)-kam#_ 
5. _mu_ sa-am-su-i-lu-na _lugal-e us2-sa ugnim!(|KI.SU|) i7_ <i-da>-ma-ra-[az] u3 ia-mu-ut-ba-lum#
@seal 1 
1. dingir-ma-AN 
2. _dumu_ i-ku#-un#-pi4-{d}suen 
3. _gudu4_ {d}nin#-urta 
4. _ARAD_ {d}iszkur 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Renting the right to carry a god's emblem round the countryside. Yale (YBC 5376); hand-copy only.

### 31. UET 5 87

- **Cited by:** person.awiliya, person.beltum_remeni, person.huzalatum, person.iddin_nanaya, person.nabi_shamash, person.nidnat_sin, person.sha_nanaya
- **CDLI:** [P414989](https://cdli.mpiwg-berlin.mpg.de/artifacts/414989) (also https://cdli.earth/P414989) — designation UET 5, 0087; publications: UET 5 87 (primary)
- **Museum no.:** IM 057216; **excavation no.:** U 08840; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Samsu-iluna.--.06.09
- **CDLI lineart:** https://cdli.earth/dl/lineart/P414989_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 24 lines; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T12094 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Marriage contract, 9/VI/Samsu-iluna [year lost]: Nidnat-Sîn and his wife Bēltum-rēmēni give their daughter Ša-Nanaya in marriage to Mattû before the mayor Awīliya and others; scribe Enlil-mansum (per notes; Kraus, WO 2).

**Transliteration (CDLI ATF, copied in full):**

```
&P414989 = UET 5, 0087 
#atf: lang akk 
@tablet 
@obverse 
1. [{disz}ma-at-tu]-u2# 
2. [sza-{d}]na-na-a 
3. _ki#_ ni-id-na-at-{d}suen _ad-da-ni_  
4. u3 be-el-tum-re-mi-ni _ama-a-ni_ 
5. _nam {munus}dam-a-ni_ 
6. _szu ba-an-ti_
7. {disz}ma-at-tu-u2 
8. {disz}sza-{d}na-na-a _dam-a-ni_ 
9. a-na ma-ri-er-s,e-tim _dam-a-ni_ 
10. i-di-isz-szi 
11. a-hi-is-sa i-ha-as-si 
@reverse 
1. e-zi-ib-sza i-zi-ib-szi 
2. _igi_ a-we-li-ia ra-bi-a-nu-um 
3. _igi_ s,i-li2-{d}er3-ra 
4. _igi_ na-bi-{d}utu 
5. _igi_ nu-ur2-ia _dumu_ ku-dur3-ri-im 
6. _igi_ ta-ar-i3-li2 _dumu_ za-ni-qum 
7. _igi_ i-din-{d}na-na-a _dumu_ ip-qu2-{d}nin-gal 
8. _igi_ {d}en-lil2-ma-an-szum2 _dub-sar_ 
9. _iti kin-{d}inanna u4 9(disz)-kam_ 
10. _mu#_ sa#-am#-su-i-lu-na _lugal_ [...] x [...] 
@seal 1 
# reading with Spada:
1. [...] 
2. _dumu_ i-da-[...] 
3. _ARAD_ {d}nansze 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Iraq Museum (IM 57216; U.8840); hand-copy only.

### 32. AbB 2 84

- **Cited by:** codex.tablet_of_the_king, job.errand_weigh_silver, person.ipiq_marduk, place.toll_station, protagonist.md, tablet.kings_tablet
- **CDLI:** [P365101](https://cdli.mpiwg-berlin.mpg.de/artifacts/365101) (also https://cdli.earth/P365101) — designation CT 02, pl. 20, Bu 1891-05-09, 294; publications: AbB 2 84 (history); CT 2 20 (primary)
- **Museum no.:** BM 080175; **excavation no.:** —; **holder:** British Museum, London, UK
- **Provenience:** Sippar-Yahrurum (mod. Tell Abu Habbah); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** 00.00.00.00
- **CDLI lineart:** https://cdli.earth/dl/lineart/P365101_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 35 lines; **CDLI translation:** none
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/BM.80175 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1891-0509-294
- **ARCHIBAB:** https://archibab.fr/T16514 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Old Babylonian letter describing an inspector who boards merchant boats and checks for a royal permit, a 'tablet of the king' (ṭuppi šarrim); without it a merchant is sent back (per research notes). Not from Ur.

**Transliteration (CDLI ATF, copied in full):**

```
&P365101 = CT 02, pl. 20, Bu 1891-05-09, 294 
#atf: lang akk 
@tablet 
@obverse 
1. a-na be-li2-ia 
2. qi2-bi2-ma 
3. um-ma {d}utu-ra-bi-ma 
4. ki-ma be-li2 i-du-u2 isz-tu ha-am-mu-ra-pi2 
5. li-bi-it-tim sza _iri_ ba-s,u in-na-du-u2 
6. i-na pi2-ha-at sza _iri_ ba-s,u wa-asz-ba-a-nu 
7. _{gesz}ma2_ me-he-er-tam u3 mu-qe2-el-pi2-tam 
8. _dam-gar3_ sza tup-pi2 _lugal_ na-szu-u2 nu-ba-ah-a-ma 
9. nu-sze-et-te-eq 
10. _dam-gar3_ sza tup-pi2 _lugal_ la na-szu-u2 
11. a-na babila2{ki} nu-ta-ar-ra-asz-zu 
12. i-na-an-na isz-tu _e2_ a-na-tum u3 ri-isz-{d}utu 
13. i-na babila2{ki} wa-asz-bu-u2 
14. mi-im-mu-u2 e-ma-ri-i u3 ha-la#-ba-ia 
15. u2-sze-et-te-qu2-ni-in-ni-ma 
16. i-na qa2-ti-szu-nu _{gesz}ma2_ bu-uh-a-am 
17. u2-ul e-le-i 
18. i-na-an-na a-na _1(u) sze gur_ sza be-li2 u2-te-er-ra-am 
19. [a]-na# sze-e szu-a-ti a-na zimbir{ki} al-li-kam-ma 
20. [{disz}]dumu#-{d}utu sza pi2-ha-ti i-na-s,a-ru 
21. ki#-a-am isz-pu-ra-am um-ma szu-[ma] 
@reverse 
1. ki#-i ri-isz-{d}utu u3 _lu2-mesz_ 
2. sza it-ti-szu u2-ul i-de-e 
3. _{gesz}ma2_ u2-sza-as2-ni-qu2-nim-ma 
4. a-na _sza3 {gesz}ma2_ u2-ri-id-ma 
5. _1(u) gu2 nagga_ na-szu-u2 
6. _iri{ki}_ u2-sza-at,-t,i-il 
7. u3 1(disz) {kusz}tu-ka-nu sza _na4_ 
8. asz-szum i-na mu-uh2-hi-ia ne-me-et-tam 
9. la ra-sze-e 
10. a-na sze-me-e-ka <<PI>> asz-pu-ra-am 
11. an-ni-tam isz-pu-ra-am 
12. tup-pi2 a-na a-wi-lim usz-ta-bi-lam 
13. be-li2 li-iz-zi-iz-ma 
14. t,e4-ma-am li-isz-pu-ra-am 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** British Museum (BM 80175; CT 2 pl. 20). CDLI hand-copy only.

### 33. SCT 42

- **Cited by:** goods.md, job.daughter_wet_nurse, person.ahatum, person.iddin_nanaya, person.kullupat, person.sin_ibnisu
- **CDLI:** [P511337](https://cdli.mpiwg-berlin.mpg.de/artifacts/511337) (also https://cdli.earth/P511337) — designation SCT 042; publications: SCT 42 (primary); SCT 42 (history); Grant, Elihu, AJSL 34 (1918) 135-137  (history)
- **Museum no.:** Smith College 252; **excavation no.:** —; **holder:** Smith College, Northampton, Massachusetts, USA
- **Provenience:** ; **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Samsu-iluna.05.06.26
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** yes, 33 lines; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T23250 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Receipt, 6/VI/Samsu-iluna 5 (1745): Iddin-Nanaya and Ahatum repay her father Mannum-kīma-Šamaš the cost of rearing (tarbītum) and wet-nursing their son Sîn-ibnišu (A4 p. 80).

**Transliteration (CDLI ATF, copied in full):**

```
&P511337 = SCT 042 
#atf: lang akk 
@tablet 
@obverse 
1. asz-szum {d}suen-ib-ni-szu 
2. _dumu_ i-din-{d}na-na-a 
3. u3 a-ha-tum 
4. sza ma-an-nu-um-ki-ma-{d}utu 
5. _ad-da_ a-ha-tum 
6. a-na mu-sze-ni-iq-tim 
7. id-di-nu-szu 
8. u3 u2-ra-ab-bu-u2-szu 
9. a-na tar-bi-ti-i-szu 
10. u3 mu-sze-ni-iq-tim 
11. {disz}a-ha-tum u3 i-din-{d}na-na-a 
12. a-na ma-an-nu-um-ki-ma-{d}utu 
13. _1(u) 2(asz) gur_ sze-a-am id-di-nu-szum 
14. le-e-qu2 li-ib-ba-szu t,a-a-ab 
15. _u4 kur2-sze3 u4 na-me-a-ak_ 
16. {disz}ma-an-nu-um-ki-ma-{d}utu 
17. u3 _dumu-mesz_-szu 
@reverse 
1. a-na [{d}suen-ib]-ni#-szu 
2. _inim nu-[um-ga2]-ga2#-a_ 
3. _mu_ {d}nanna# [{d}utu] {d}marduk 
4. u3 sa-am-su-i#-lu-na _lugal-e_ 
5. _in-pa3-de3-esz_ 
6. _igi_ sze-ep-{d}suen _ugula {munus}usz-bar_ 
7. {disz}ba-a-ku#-um _dumu_ im-ta-gar3-{d}utu 
8. {disz}du-mu-uq#-{d}utu _ugula dag-gi4-a_ 
9. {disz}li-tur2-a-li _dumu_ za-ar-ri-qum 
10. {disz}nu-ra-am-lu#-mur _dumu_ {d}utu-pa-t,e4-er 
11. {disz}wa-ra-a#-a# _dumu_ lu2-{d}mar-tu 
12. {disz}na-bi-{d#}utu _dub-sar_ 
13. _kiszib3# lu2#-ki#-inim#-ma-ab-bi-mesz_ 
14. _ib2-ra_ 
15. _iti kin-{d}inanna u4 2(u) 6(disz)-kam_ 
16. _mu_ sa-am-su-i-lu-na _lugal-e gu-za nisag-ga2 [...] {d}nanna sza3 mu x [...] mu-un#-dim2#-ma#_ 
```

**Rights:** class **— (no image)**. No image exists online.

**For the player:** Smith College, Northampton, MA (Smith College 252). CDLI has transliteration, no image.

### 34. UET 5 128

- **Cited by:** people.md, person.ea_kuri, person.enamtisud, person.etellija, person.sin_magir_oxen
- **CDLI:** [P415024](https://cdli.mpiwg-berlin.mpg.de/artifacts/415024) (also https://cdli.earth/P415024) — designation UET 5, 0128; publications: Charpin Clergé d'Ur p. 139 (history); UET 5 128 (primary)
- **Museum no.:** UM 52-30-090; **excavation no.:** U 07836λ; **holder:** Penn Museum, Philadelphia, Pennsylvania, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal (Other); **dates referenced (CDLI):** Rim-Sin2.02.08.20
- **CDLI photo:** https://cdli.earth/dl/photo/P415024.jpg (HTTP 200) — caption: "© Penn Museum"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415024_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 24 lines; **CDLI translation:** none
- **Penn Museum:** https://www.penn.museum/collections/object.php?irn=419877 — old link, returns 403; current record https://collections.penn.museum/collections/object/419877
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/UM.52-30-90 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Penn Museum:** https://collections.penn.museum/collections/object/419877 (verified) — photograph online.
- **ARCHIBAB:** https://archibab.fr/T6273 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Crop-sharing partnership, 26/VIII/Rim-Sin II year a: Sîn-māgir brings the oxen, Ea-kurî is his partner; first witness Enamtisud; witness Ṣilli-Sîn son of Ipqu-Ningal (seal 'servant of Lugalbanda') (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P415024 = UET 5, 0128 
#atf: lang akk 
@tablet 
@obverse 
1. _[x] a-gar3 us2 gid2-da_ 
2. _ki-gar_ {d}suen-ma-gir 
3. ma-la qa2-as-su2-nu i-sza-ka-nu 
4. {disz}{d}suen-ma-gir  
5. u3 e2-a-kur-i 
6. i-na# [...] 
7. x x [x] e2#-a-kur-i 
8. _gu4-hi-a_ {disz}suen-ma-gir ub-ba-lam 
9.  _sze-numun# gu4#-hi-a_ it-ta-t,a-lu 
10. szi*-it*-ti er-re-szu 
11. sza*-lu*-usz*-ta# be-el _a-sza3{+lim}_ 
12. a-hu-um ma-la a-hi 
13. mu-na-ha-a-tim 
14. i-sza-ka-nu 
@reverse 
1. _[mu] lugal-bi in-pa3_ 
2. _igi_ e2-nam-ti-su13-ud
3. {disz}s,i-li2-{d}suen [_dumu_ ip]-qu2-{d}nin-gal 
4. {disz}li-ib-lu-ut,-dingir _dumu_ {d}suen-i-din-nam 
5. _kiszib lu2-ki-inim-ma-bi-mesz ib2-ra_ 
6. _iti apin-du8-a u4 2(u) 6(disz)-kam_ 
7. _mu_ {d}ri-im-{d}suen _lugal uri2{ki}-ma e2-mud-kur-ra-ke4 ki-edin-sze3 bi2-in-gar-ra_ 
@seal 1 
1. s,i-li2-{d}suen 
2. _dumu_ ip-qu2-{d}nin-gal 
3. _ARAD_ {d}lugal-banda3{da} 
```

**Rights:** class **a* (Penn NC-educational terms)**. Photograph Penn Museum; usable for research/educational, non-commercial purposes with the credit 'Object [number]. Courtesy of the Penn Museum.' Hand-copy on CDLI: link only.

**Local images:** var/artifacts-staging/tablets/uet5-128/ — UM_52-30-90_813451_1600.jpg (sizes and licence in rights.txt)

**For the player:** Tablet with envelope (Penn description 'Legal text, tablet and envelope'). Penn photograph (UM 52-30-90; U.7836λ).

### 35. YOS 12 297

- **Cited by:** people.md, person.namti, person.sin_eribam, person.sin_semi
- **CDLI:** [P306433](https://cdli.mpiwg-berlin.mpg.de/artifacts/306433) (also https://cdli.earth/P306433) — designation YOS 12, 297; publications: CBCY 4 p. 68, YBC 5349 (citation); BiOr 38 (pp. 517-548) p. 534 (citation); Charpin Clergé d'Ur p. 160-161, 511 (collation); MVS 17 no. 74 (history); YOS 12 297 (primary)
- **Museum no.:** YBC 05349; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.08.04.16
- **CDLI lineart:** https://cdli.earth/dl/lineart/P306433_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 30 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-019413 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.5349 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T5303 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Prebend purchase, 16/IV/Samsu-iluna 8 (1742): the zabardabbum Sîn-šēmi buys a two-month anointer (pašīšum) prebend of Nin-eniga from Sîn-uṣelli and Ahum; first witness Lu-Dumuzida the ababdûm (sealed); witness Namti (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P306433 = YOS 12, 297  
#atf: lang akk 
@tablet 
@obverse 
1. _gudu4_ {d}nin-e2-i3-gara2# 
2. _mu 1(disz)-e iti 2(disz)-kam iti sig4-a u3 iti szu-numun-a_  
3. _mar-za_ {d}suen-u2-se-li 
4. u3 a-hu-um _szesz-a-ni_ 
5. _dumu-mesz_ wa-qar-a-bu-szu 
6. _ki_ {d}suen-u2-se-li 
7. u3 a-hu-um _szesz-a-ni_ 
8. {disz}{d}suen-sze-mi _zabar-dab5#_ 
9. _in-szi-sa10_ 
10. _3(disz) 1/3(disz) gin2 ku3-babbar_ 
11. _sa10 til-la-ni-sze3_ 
12. _in#-na-an-la2_ 
@reverse 
1. _[inim-gal2] mar-za-[bi-sze3]_ 
2. [{disz}{d}suen]-u2-se-li 
3. _[in]-na#-an-gub-[bu]_ 
4. _[u4]-kur3#-sze3# inim-ma# nu-[ga2]-ga2 
5. _igi_ lu2-{d}dumu-zi-da _esz3-a-ab-du_ 
6. {disz}nam-ti _gudu4_ {d}nin-gal 
7. {disz}gi-mil-lum _gudu4_ dub-la2-mah 
8. {disz}{d}suen-na-bi-i3-li2 _gudu4_ dub-la2-mah  
9. {disz}{d}suen-e-ri-ba-am _gala-mah_ 
10. _iti szu-numun-a u4 1(u) 6(disz)-kam_ 
11. _mu_ sa-am-su-i-lu-na _lugal-e {uruda}ki-lugal-gub-ba i7 hur-sag he2-nun he2-gal2 tum3-tum3
@seal 1 
1. lu2-{d}dumu-zi-da 
2. _esz3-a-ab-du_ 
3. [...] 
@seal 2 
1. {d}suen-na#-bi-i3-li2 
2. _gudu4_ dub-la2-mah 
3. _dumu_ e2-ra-bi 
4. [...] 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Yale (YBC 5349); hand-copy only.

### 36. AbB 12 21 (correctly AbB 13 21)

- **Cited by:** person.gemetum, person.ibni_adad, person.nabi_ea, person.rim_adad, person.shamash_mushallim
- **CDLI:** [P510740](https://cdli.mpiwg-berlin.mpg.de/artifacts/510740) (also https://cdli.earth/P510740) — designation AbB 13, 021; publications: AbB 13 21 (primary)
- **Museum no.:** BM 093766; **excavation no.:** —; **holder:** British Museum, London, UK
- **Provenience:** Larsa (mod. Tell as-Senkereh); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** Hammurapi.00.00.00
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** yes, 30 lines; **CDLI translation:** none
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1901-0511-21
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1901-0511-21 (verified in a browser; curl and WebFetch get HTTP 403) — no image online
- **ARCHIBAB:** no record found by publication search

**What it says (summary, not a translation):** Letter of Hammurabi to Sîn-iddinam. Sîn-uṣelli reports that his son disappeared eight years ago; he made funerary offerings for him as if he were dead; now he has learned the son is in the house of Ibni-Ea, rider and goldsmith, son of Ṣilli-Šamaš, at Ik-bari, where they hid him and denied him (per research notes; CDLI ATF confirms the names and the kispum line).

**Transliteration (CDLI ATF, copied in full):**

```
&P510740 = AbB 13, 021 
#atf: lang akk 
@tablet 
@obverse 
1. a-na {d}suen-i-din#-[nam qi2-bi2-ma] 
2. um-ma ha-am#-[mu-ra-pi2-ma] 
3. {disz}{d}suen-u2-se-li# [x x (x)] 
4. ki-a-am u2-lam-mi-da-an#-ni# um#-ma# szu#-ma 
5. {disz}gesztu2-la2 ma-ri 
6. isz-tu _mu 8(disz)-kam_ ih-li-qa3-an-ni-ma 
7. ba-al-t,u2-us-su2 u2-ul i-de-e-ma 
8. ki-ma mi-tim ki-is-pa-am 
9. ak-ta-as-si2-ip-szum 
10. i-na-an-na i-na _iri_ e-ba-ri-i{ki} 
11. i-na _e2_ ib-ni-e2-a _ra2-gaba ku3-dim2_ 
12. _dumu_ s,il2-li2-{d}utu 
13. wa-asz-bu-us-su2 iq-bu-nim 
14. a-na _iri_ i-ik-ba-ri-i{ki} 
15. al#-li-ik-ma 
@reverse 
1. i-na pa-ni-ia usz-ta-ar-qu2-u2-szu#-[(ma)] 
2. it-ta-ak-ru-ni-in-ni 
3. ki-a-am u2-lam-mi-da-an-ni 
4. a-nu-um-ma 1(disz) _aga-us2-sag_ 
5. u3 {d}suen-u2-se-li szu-a-ti 
6. a-na s,e-ri-ka# at,-t,ar-dam 
7. ki-ma is-[sa3-an]-qu2-ni-ik#-kum# 
8. isz-te-en ta-ak#-lam 
9. [it-ti]-szu-nu# t,u2-ru-ud 
10. [a]-na# _iri#_ e-ba-ri-i{ki} li-il-li-ku-ma 
11. {disz}gesztu2-la2 _dumu_ {d}suen-u2-se-li 
12. u3 ib#-ni-e2-a sza gesztu2-la2 
13. [isz-tu] _mu# 8(disz)-kam#_ i-na _e2_-szu ik-lu-szu# 
14. [a-na ma-ah-ri]-ka# li-it-ru-ni-ik#-kum#-[ma] 
15. [a-na] babila2#{ki} szu-ri-[a-am] 
$ single ruling 
```

**Rights:** class **— (no image)**. No image exists online.

**For the player:** CITATION ERROR IN THE GAME DOCS: the docs and notes cite this as 'AbB 12 21 = BM 93766'. BM 93766 is AbB 13 21 (CDLI P510740). AbB 12 21 is a different letter (BM 97072, P510546, Marduk-mušallim to Nabium-atpalam). BM record: 2 x 3.25 inches, no image online.

### 37. AbB 12 46 (correctly AbB 13 46)

- **Cited by:** person.abiisina, person.etellija
- **CDLI:** [P510765](https://cdli.mpiwg-berlin.mpg.de/artifacts/510765) (also https://cdli.earth/P510765) — designation AbB 13, 046; publications: AbB 13 46 (primary)
- **Museum no.:** BM 023589; **excavation no.:** —; **holder:** British Museum, London, UK
- **Provenience:** Larsa (mod. Tell as-Senkereh); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** Hammurapi.00.00.00
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** yes, 26 lines; **CDLI translation:** none
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1898-0214-9
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1898-0214-9 (verified in a browser; curl and WebFetch get HTTP 403) — no image online
- **ARCHIBAB:** https://archibab.fr/T833 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Letter of Hammurabi to Sîn-iddinam: Etellija complains that his son Abiisina, a substitute for a palace guard, was wrongly drafted into a work unit; the register shows he is a substitute (per research notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P510765 = AbB 13, 046 
#atf: lang akk 
@tablet 
@obverse 
1. a-na {d}suen-i-din-nam# 
2. qi2-bi2-ma 
3. um-ma ha-am-mu-ra-pi2-ma 
4. {disz}e-tel-li-ia _lu2_ pu-ru-us2-sa{ki} 
5. ki-a-am u2-lam-mi-da-an-ni um-ma szu-ma 
6. _{disz}dumu_ dumu-{d}mar-tu _lu2_ ha-szu-ur2{ki} 
7. {disz}a-hu-szi-na ma-ri 
8. tah-hu sza szum-ma-an-la-{d}utu _en-nu e2-gal_ 
9. a-na _{kusz}usan3_ is,-ba-at-ma ip-ta-a-ad 
10. ki#-a-am u2-lam-mi-da-an-ni-ma 
11. [tup]-pu#-um sza _e2-gal_ 
12. in#-na-me-er-ma 
13. {disz}a-hu-szi-na [(x) (x)] 
14. _dumu_ e-tel-li#-[ia] 
@reverse 
1. a-na _{kusz#}[usan3]_ u2-ul sza-[t,e-er] 
2. a-na tah#-hi# szum-ma-an#-[la]-{d}utu#-ma# 
3. sza-t,e-er 
4. a-na mi#-nim# ma-ri dumu-{d}mar-tu 
5. a-wi#-lam# sza# la na-ad-nu-szum 
6. is,-ba-at 
7. wa-ar-ka-tam pu-ru-us2-ma 
8. {disz}a-hu-szi-na 
9. _dumu_ e-tel-li-ia 
10. sza _dumu_ dumu-{d}mar-tu 
11. a-na _{kusz}usan3_ is,-ba-tu 
12. wu-usz-sze-er 
$ single ruling 
```

**Rights:** class **— (no image)**. No image exists online.

**For the player:** CITATION ERROR: docs cite 'AbB 12 46 = BM 23589'. BM 23589 is AbB 13 46 (CDLI P510765; ARCHIBAB T833). AbB 12 46 is BM 97317, a different letter. No image.

### 38. TS 58

- **Cited by:** codex.gate_of_nanna, district.precinct, place.gate_of_nanna, power.marduk, tablet.no_claim
- **CDLI:** [P498213](https://cdli.mpiwg-berlin.mpg.de/artifacts/498213) (also https://cdli.earth/P498213) — designation TS 058; publications: Archives familiales 58 (primary); WAW 43 (pp. 103-222) 36 (history); Tell Sifr 58 (history); BAP 43 (history); Strassmaier Warka 030 (history)
- **Museum no.:** BM 033214 & BM 033214a+; **excavation no.:** —; **holder:** British Museum, London, UK
- **Provenience:** Kutalla (mod. Tell Sifr); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Hammurapi.41.07.04
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** yes, 108 lines; **CDLI translation:** none
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/BM.33214 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_B-57
- **British Museum:** https://www.britishmuseum.org/collection/object/W_B-57 (verified in a browser; curl and WebFetch get HTTP 403) — no image online
- **ARCHIBAB:** no record found by publication search

**What it says (summary, not a translation):** Lawsuit, 4/VII/Hammurabi 41 (1752), Kutalla (Tell Sifr): a verdict from Rim-Sin's reign upheld; Ilum-bāni claimed 'on the basis of the edict of the king'; the emblems of the gods (šurinnum of Nanna, bird of Nin-mar, spade of Marduk, weapon of Abnum) 'took their stand' at the gate of Nanna; the oath 'my sealed tablet is not broken' (Moore 2020 pp. 173, 189, per notes). BM: 'Lawsuit about ownership of an orchard after a mīšarum-decree of Rim-Sin.'

**Transliteration (CDLI ATF, copied in full):**

```
&P498213 = TS 058 
#atf: lang akk 
@tablet 
@obverse 
1. asz-szum _{gesz}kiri6_ sza {d}suen-ma-gir 
2. sza dumu-{d}mar-tu a-na _ku3-babbar_ i-sza-mu 
3. {disz}dingir-ba-ni a-na s,i-im-da-at szar-ri 
4. ib-qu2-[ru]-ur-ma a-na _di-ku5-mesz_ 
5. il-li-ku-ma _di-ku5-mesz_ 
6. a-na _ka2_ {d}nin-mar{ki} it,-ru-du-szu-nu-ti-ma 
7. _di-ku5-mesz_ sza _ka5_ {d}nin-mar{ki}  
8. {disz}dingir-ba-ni i-na _ka2_ {d}nin-mar{ki} 
9. ki-a-am iz-kur um-ma szu-u2-ma 
10. lu-u2 _dumu_ {d}suen-ma-gir a-na-ku 
11. a-na ma-ru-tim lu* il-qe-a-an*-ni* 
12. ku-nu-uk-ki la ih-he-pu-ma 
13. ki-a-am iz-kur-ma isz-tu {d}ri-im-{d}suen 
14. _{gesz}kiri6 u3 e2_ a-na dingir-ba-ni 
15. u2-bi-ir-ru i-tu-ur 
16. {disz}{d}suen-mu-ba-li2-it, 
17. {gesz}kiri6 dingir-ba-ni ib-qu-ur-ma 
18. a-na _di-ku5-mesz_ il-li-ku-ma 
19. _di-ku5-mesz_ a-na <<a-na>> a-lim 
20. u3 szi-bu-tim it,-ru-du-szu-nu-ti-ma 
@reverse 
1. i*-na _ka2_ {d}nanna {d}szu-nir_ sza {d}nanna 
2. _{d}muszen_ sza {d}nin-mar{ki} 
3. _{d}mar_ sza {d}marduk
4. _{gesz}tukul_ sza ab-nu-um iz-zi-zu-ma 
5. szi-bu-tum pa-nu-tum sza dumu-{d}mar-tu 
6. i-na _ka2_ {d}nin-mar{ki} 
7. {disz}dingir-ba-ni lu-u2 ma-ru a-na-ku 
8. u3-ta-mu iq-bu-u2-ma 
9. _{gesz}kiri6 u3 e2_ a-na dingir-ba-ni u2-bi-ru 
10. {disz}{d}suen-mu-ba-li2-it, la i-tu-ru 
11. la i-ba-qa2-ru-ma 
12. _mu {d}nanna {d}utu {d}marduk_ 
13. u3 ha-am-mu-ra-pi2 _lugal-e in-pa3_ 
14. _igi_ {d}suen-im-gur-an-ni ra-bi-a-nu 
15. _igi_ e-tel-pi4-{d}suen 
16. _igi_ a-pil-er-s,e-tim 
17. _igi_ u-bar-rum 
18. _igi_ sa3-an-qum {disz}ARAD-{d}suen 
19. _igi_ a-hi-ia-a 
20. _igi_ {d}suen-du-gu-ul 
21. _igi_ {d}utu-ba-ni _dumu_ a-bi-ma-ra-as,  
22. _igi_ sa3-ni-iq-pi4-szu 
23. _igi_ iz-kur-e2-a _aga-us2_ 
24. _igi_ ba-u2-i-la 
25. _kiszib lu2-inim-ma-bi-mesz_ 
26. _iti du6-ku3 u4 4(disz)-kam_ 
27. _mu_ ha-am-mu-ra-pi2 _lugal-e_ {d}tasz-me-tum _inim sa6-sa5-ga-ni_ 
@envelope
@obverse 
1. asz-szum# [...] 
2. sza dumu-[{d}mar-tu ...] 
3. {disz}dingir-[ba-ni ...] 
4. a-na _di-ku5-mesz_ [...] 
5. _di-ku5-mesz#_ [di-nam] u2-sza-hi-zu#-szu#-nu#-ti#-[ma] 
6. a-na _ka2#_ [{d}nin-mar]{ki} it,-ru-du-szu-[nu-ti-ma] 
7. _di-ku5-mesz#_ sza# _ka5_ {d}nin-mar{ki}  
8. {disz}dingir-ba-ni a-na ni-szi i-li id-[di-nu-szu] 
9. {disz}dingir-ba-ni i-na _ka2_ {d}nin-mar{ki} 
10. ki-a-am iz-kur um-ma szu-u2-ma 
11. a-na ma-ru-ti lu#-u2 il-qi2-an#-[ni] 
12. ku-nu-uk-ki la [ih]-he-pu-ma# 
13. ki-a-am iz-kur-ma isz-tu {d}[ri-im-{d}suen] 
14. _{gesz}kiri6 u3 e2_ a-na dingir-ba#-ni# [u2-bi-ir-ru] 
15. i-tu-ur2 {disz}{d}suen-mu-ba-li2-it,# 
16. dingir-ba-ni {gesz}kiri6 ib#-qu-ur-ma# 
17. a-na _di-ku5-mesz_ il-li-ku-ma 
18. _di-ku5-mesz_ di-nam u2-sza-hi-zu-szu#-[nu-ti-ma] 
19. a-na a-lim# u3 szi-bu-<tim> it,-ru-du-szu-[nu-ti-ma] 
20. i-na [_ka2_] {d}nanna {d}szu-nir_ sza {d}nanna 
21. _{d}muszen_ sza {d}nin-mar{ki} 
22. _{d}mar_ sza {d}marduk
23. _{gesz}tukul_ sza {d}ab#-nu-um iz-zi-zu#-ma# 
24. szi-bu-tum pa-nu-tum# sza dumu-{d}mar-tu 
25. i-na _ka2#_ [{d}nin-mar]{ki#} {disz}dingir-ba-ni 
26. lu-u2 [ma-ru a-na]-ku u2-ta-mu 
@reverse 
1. [iq-bu-u2-ma] _{gesz}kiri6 u3 e2_ 
2. [a-na dingir-ba]-ni u2-bi-ir-ru 
3. [{disz}{d}suen-mu-ba]-li2-it, la i-tu-ru 
4. [la i-ba-qa2-ru]-u2-ma 
5. [_mu {d}nanna {d}utu] {d}marduk_ 
6. [u3 ha-am-mu-ra-pi2] _lugal-e 
7. [in]-pa3_ 
8. [_igi_ {d}suen-im-gur]-ra#-an#-ni# ra#-[bi-a-nu] 
9. _igi#_ a#-pil#-er-s,e-tim [...] 
10. _igi_ e-tel-pi4-{d}suen [...] 
11. _igi_ u-bar-rum _dumu_ WA-ra#-[...] 
12. _igi_ sa3-an-qum _dumu_ a-na-{d}suen# [...] 
13. _igi_ a-hi-ia-a _dumu_ i3-li2#-[...] 
14. _igi_ {d}suen-du-gu-ul _dumu_ [...] 
15. _igi_ {d}utu-ba-ni _dumu_ a-bi-[ma-ra-as,]  
16. _igi_ ARAD-{d}suen _engar_ 
17. _igi_ iz-kur-e2-a _aga-us2_ 
18. _igi_ ba-u2-i-la [...] 
19. _igi_ sa3-ni-iq-pi4-[szu ...] 
20. _igi_ qi2-isz-ti-{d}mar-tu# [...] 
21. _kiszib lu2-inim-ma-bi-mesz_ 
22. _iti du6-ku3 u4 4(disz)-kam ba#-[zal]_ 
23. _mu_ ha-am-mu-ra-pi2 _lugal-e_ {d}tasz-me-tum _inim sa6-sa5-ga-ni_ 
@seal 1 
1. {d}suen-im-gur-ra-an-ni 
2. _dumu_ ARAD2-{d}a-hu-u2-a 
3. _ARAD_ {d}nergal 
@seal 2 
1. e-tel!-pi4!-{d}suen 
2. _dumu_ sze20!-le-bu-um 
3. _ARAD_ {d}nin-si4-an-na 
@seal 3 
1. sa3-ni-iq-pi4-szu 
2. _dumu_ a-pil-ku-bi 
3. _ARAD_ {d}nergal 
@seal 4 
1. iz-kur-e2-a 
2. _dumu_ pi-ir-hu-um 
3. _ARAD_ {d}[...] 
```

**Rights:** class **— (no image)**. No image exists online.

**For the player:** Excavated by W. K. Loftus at Tell Sifr; BM 33214. CDLI has a 108-line transliteration; no image. Primary publication Charpin, Archives familiales 58.

### 39. UET 5 215

- **Cited by:** people.md, person.amri_ilishu, person.enamtisud, person.etellija
- **CDLI:** [P283679](https://cdli.mpiwg-berlin.mpg.de/artifacts/283679) (also https://cdli.earth/P283679) — designation UET 5, 0215; publications: Charpin Clergé d'Ur p. 83 (history); MVS 17 no. 77 (history); UET 5 215 (primary)
- **Museum no.:** UM 52-30-111; **excavation no.:** U 07827d; **holder:** Penn Museum, Philadelphia, Pennsylvania, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal (Rent); **dates referenced (CDLI):** Samsu-iluna.03.00.00 (us2 year)
- **CDLI photo:** https://cdli.earth/dl/photo/P283679.jpg (HTTP 200) — caption: "© Penn Museum"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P283679_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 16 lines; **CDLI translation:** none
- **Penn Museum:** https://www.penn.museum/collections/object.php?irn=568197 — old link, returns 403; current record https://collections.penn.museum/collections/object/568197
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/UM.52-30-111 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Penn Museum:** https://collections.penn.museum/collections/object/568197 (verified) — photograph online.
- **ARCHIBAB:** https://archibab.fr/T6219 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Field lease, 20/III/Samsu-iluna 2 (1748): the brothers Enamtisud and Ešuluhbiuru lease out a 2-bur field for 5 gur rent (A4 p. 79).

**Transliteration (CDLI ATF, copied in full):**

```
&P283679 = UET 5, 0215 
#atf: lang akk 
@tablet 
@obverse 
1. _2(bur3) GAN2 a-sza3_ 
2. _a-sza3_ szu-luh-bi-u18-ru 
3. u3 <e2>-nam-ti-su-ud 
4. _ki_ e2-nam-ti-su-ud 
5. {disz}am-ri-i3-li2-a 
6. a-na bi-il-ti-im 
7. a-na _5(asz) gur sze_ 
8. _ib2-ta-e3-a_ 
@reverse 
1. _igi_ e2-dim-an-ki 
2. {disz}{d}utu-da-a-an 
3. {disz}i3-li2-i-din-nam _gudu4_  
$ blank space 
4. _iti sig4-a u4 2(u)-kam_ 
5. _mu us2-sa-a-bi mu_ sa-am-su-i-lu-na _lugal_ 
$ (seal impression on all sides) 
@seal 1 
1. am-ri-i3-li2-szu 
2. _dumu_ ip-qu2-{i7}a-ra-ah-tum 
3. _ARAD_ AN {d}mar-tu 
```

**Rights:** class **a* (Penn NC-educational terms)**. Photograph Penn Museum; usable for research/educational, non-commercial purposes with the credit 'Object [number]. Courtesy of the Penn Museum.' Hand-copy on CDLI: link only.

**Local images:** var/artifacts-staging/tablets/uet5-215/ — UM_52-30-111_812836_1600.jpg (sizes and licence in rights.txt)

**For the player:** Penn photograph (UM 52-30-111; U.7827d). From No. 7 Quiet Street.

### 40. AbB 12 6 (correctly AbB 13 6)

- **Cited by:** person.abum_waqar, person.beja
- **CDLI:** [P510728](https://cdli.mpiwg-berlin.mpg.de/artifacts/510728) (also https://cdli.earth/P510728) — designation AbB 13, 006; publications: NABU 2016/093  (history); AbB 13 6 (primary)
- **Museum no.:** BM 093751; **excavation no.:** —; **holder:** British Museum, London, UK
- **Provenience:** Larsa (mod. Tell as-Senkereh); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** Hammurapi.00.00.00
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** yes, 40 lines; **CDLI translation:** none
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1901-0511-6
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1901-0511-6 (verified in a browser; curl and WebFetch get HTTP 403) — no image online
- **ARCHIBAB:** no record found by publication search

**What it says (summary, not a translation):** Letter about barley boats: officials report that a boat loaded with barley took in water and nearly sank; compensation paid; a boat sunk since last year to be replaced (per research notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P510728 = AbB 13, 006 
#atf: lang akk 
@tablet 
@obverse 
1. [a-na be-li2]-ni qi2-bi2#-[ma] 
2. [um-ma x x] x-dingir u3 {d}marduk#-x [x (x)] 
3. [{d}utu u3 {d}]marduk# li#-[ba-al-li-t,u2]-ka# 
4. [asz]-szum# _ma2#-i3-dub#_ sza [be]-el#-ni 
5. i-si2-ha-an-ni-a-szi#-im# 
6. _5(gesz2) gur_ it#-ti a-bu-wa-qar _5(gesz2) gur#_ [it-ti] sze-ep-{d}suen 
7. ki-ma be-el-ni i-du-u2 
8. a-di e-bu-ur2-ni ni-ik-mi-su2 
9. _ma2-i3-dub 1(gesz'u) gur_ qa2-du _erin2_-szu# 
10. i-na qa2-ti-szu-nu-u2-ma# 
11. _u4_-um _sze_-am nu-za-ak-ku-u2-ma# 
12. _ma2-i3-dub_ ni-ri-szu-szu-nu-ti# 
13. _6(disz) ma2 hi-a_ a-na _ma2-i3-dub 5(gesz2) gur#_ 
14. {disz}sze-ep-{d}suen id-di-na-an-ni-a-szi-im-ma 
15. _5(gesz2) gur sze_-am ni-is-ru-uq-szi-na-a-szi-im-ma 
16. _4(gesz2) 2(u) gur_-ma _sze_-am isz-szi-a 
17. u3 _ma2-i3-dub_-szu ka-lu-u2-szu 
18. me-e i-na-an-di-a 
19. i-na mu-uh2-hi-i-szu ni-isz-si 
20. li-ib-ba-a-ti-szu ni-im#-la#-a-szu-ma# 
21. _1(disz) ma2_ u2-PI-ha-[...] 
22. _sze_-am ni-[...] 
$ single ruling 
@reverse 
1. [{disz}]a-bu-wa-qar _6(disz) ma2 hi-a_ 
2. _[ma2]-i3-dub 5(gesz2) gur_ na-da-an-szu-ma# 
3. _5(gesz2) gur ma2 hi-a_ id-di-na-an-ni-a-szi-im# 
4. i-na _1(disz) ma2 5(asz) gur <sze>_-am ni-it-bu-uk-ma 
5. me-e id-di-a-am-ma it,-t,e-bu-u2-ma-an 
6. _sze_-sza ni-it-ta-pa-al 
7. u3 _1(disz) ma2_ sza isz-tu sza-da-aq-di it,-bu-u2 
8. _ma2-DU-TUR_-sza be-el-ni szu-ru-ba-am 
9. iq-bi-szum# u3 {d}suen-i-din-nam ARAD be-li-ni 
10. _aga-us2_ [a]-na# _ma2_ szu-ru-bi-im 
11. isz-ku-un# u3 _ma2_ u2-ul usz-ri-ib 
12. a-wi-x [x x x] x ni#-di# a-hi-im i-szu-u2 
13. _dub_ be-li-ni# [a-na] _aga-us2_ 
14. li-il-li#-[ka-asz]-szu-nu-szi-im-ma 
15. _ma2-i3-dub#_ [(x)] li#-im#-ta-lu-ni-a-ti-ma 
16. _sze_-am# [... nu-sza-ba]-lam# 
17. x x x [...] 
18. a-na# [...] x 
$ about 3 lines broken 
```

**Rights:** class **— (no image)**. No image exists online.

**For the player:** CITATION ERROR: docs cite 'AbB 12 6 = BM 93751'. BM 93751 is AbB 13 6 (CDLI P510728). AbB 12 6 is BM 97212, a different letter. BM's description calls it 'Old Akkadian', which conflicts with CDLI (Old Babylonian). No image.

### 41. UET 5 324

- **Cited by:** README.md, job.temple_silver, person.ili_ippalsam, person.sin_ismeni
- **CDLI:** [P415206](https://cdli.mpiwg-berlin.mpg.de/artifacts/415206) (also https://cdli.earth/P415206) — designation UET 5, 0324; publications: UET 5 324 (primary)
- **Museum no.:** IM 057331; **excavation no.:** U 16206e; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Rim-Sin2.01.11.30
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415206_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T12340 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Loan, 30/XI/Rim-Sin II 1 (ARCHIBAB): Ili-ippalsam borrows 5 shekels jointly 'from the god Nanna and Sîn-išmeanni' and on-lends 1 shekel to Ili-ibnanni (A4 p. 82). No CDLI transliteration.

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Temple silver lent out in the rebel year. Iraq Museum (IM 57331; U.17206e). Hand-copy only.

### 42. YOS 12 161

- **Cited by:** people.md, person.ilum_malik, person.ubar_ninazu
- **CDLI:** [P307277](https://cdli.mpiwg-berlin.mpg.de/artifacts/307277) (also https://cdli.earth/P307277) — designation YOS 12, 161; publications: CBCY 4 p. 109, YBC 6242 (citation); YOS 12 161 (primary)
- **Museum no.:** YBC 06242; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.05.--.--
- **CDLI photo:** https://cdli.earth/dl/photo/P307277.jpg (HTTP 200) — caption: "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P307277_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-020308 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.6242 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T22382 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Purchase, Samsu-iluna 5 (1745): Apil-Ašnan buys bare orchard land from Sîn-uṣelli son of Gimil-ilim; first witness Epēš-ilī the runner (seal 'servant of Amurrum'); orchard neighbour Ilum-mālik son of Ubar-Ninazu (A4 pp. 65-66).

**Rights:** class **a (CC0)**. Photograph: Yale Babylonian Collection, labelled CC0-1.0 on CDLI. Hand-copy: link only.

**For the player:** Yale photograph (CC0, via CDLI).

### 43. BIN 2 75

- **Cited by:** people.md, person.ba_amu, person.sin_magir_dublamah
- **CDLI:** [P297175](https://cdli.mpiwg-berlin.mpg.de/artifacts/297175) (also https://cdli.earth/P297175) — designation BIN 02, 075; publications: CBCY 2 p. 12, NBC 1272 (citation); Hammurabi's Gesetz 6 no. 1425 (history); OrNS 54, 1985, 194 (seal)  (history); BIN 2 75 (primary)
- **Museum no.:** NBC 01272; **excavation no.:** —; **holder:** Nies Babylonian Collection, Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** ; **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Business / Contracts (adoption); **dates referenced (CDLI):** Samsu-iluna.07.04.30
- **CDLI lineart:** https://cdli.earth/dl/lineart/P297175_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 49 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-004244 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/NBC.1272 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T5546 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Adoption, 30/III/Samsu-iluna 7 (1743): Ahum son of Waqar-abušu and Muhaditum adopt the adult Sîn-išmeni, who brings his own house, orchard, prebends and slaves and owes them a yearly allowance; witnesses include Sîn-māgir gudu of the Dublamah and Ba'amu (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P297175 = BIN 02, 075 
#atf: lang akk 
@tablet 
@obverse 
1. {disz}{d}suen-isz-me-<a>-ni 
2. i-na mi-ig-ri-su 
3. {disz}a-hu-um _dumu_ wa-qar-a-bu-szu 
4. u3 mu-ha-di-tum _dam-a-ni_ 
5. _nam-dumu-ni-sze3 szu ba-an-ti_ 
6. _gar7-za_ {d}ba-ba6 
7. _gar7-za_ {d}nergal 
8. _gar7-za_ {d}nin-e2-i3-gara2! 
9. _e2 {gesz}kiri6_ u3 _nig2-gur11!(UL)_ u3 _ARAD2!(GUDU4)-mesz_ 
10. ma-la i-ba-asz-szu 
11. sza {d}suen-isz-me-a-ni 
12. u3 ta-ri-ba-tum _szesz-a-ni#_ 
13. _mu 1(disz)-e 1(asz)? 1(barig)? gur sze_ 
14. _6(disz) ma-na siki du_ 
15. _6(disz) sila3 i3-gesz_ 
16. [{disz}]{d}suen-isz-me-a-ni 
@reverse 
1. a-na a-hu-um _ad-a-ni_ 
2. u3 mu-ha-di-tum _ama-a-ni_ 
3. i-na-an-di-in 
4. szum-ma {d}suen-isz-me-a-ni 
5. a-na a-hu-um _ad-da-a-ni_ 
6. u3 mu-ha-di-tum _ama-a-ni_ 
7. u2-ul a-bi u-ul um-mi 
8. iq-ta-a-bi 
9. i-na _e2 {gesz}kiri6 u3 gar7-za_ i-te-li 
10. u3 szum-ma a-hu-um _ad-da-a-ni_ 
11. u3 mu-ha-di-tum _ama-a-ni_ 
12. a-na {d}suen-isz-me-a-ni _dumu-ne-ne_ 
13. u2-ul ma-ri-mi iq-ta-bu 
14. _1/2(disz) ma-na ku3-babbar_ a-na {d}suen-isz-me-<a>-ni 
15. _i3-la2-e_ 
16. _mu lugal-bi in-pa3_ 
17. _igi_ i-din-{d}na-na-a _dumu_ dingir-szu-i-bi-<szu> 
18. 1(disz) {d}suen-ma-gir _gudu4_ dub-la2-mah 
19. 1(disz) a-hi-ia-a _gudu4_ {d}inanna 
20. 1(disz)# ba-a-a-mu _gudu4_ {d}inanna 
21. 1(disz) da-bi-tum _dam_ be-li-i 
22. 1(disz) ha!-li-ia _nar_ 
23. _kiszib3-a-ni_ u3 _kiszib3 lu2 inim-ma-bi#-[mesz]_ 
@left 
1. _iti# szu-numun-a u4 3(u)-kam mu_ sa-am-su-i-lu-na _{gesz}tukul szu-nir#_ 
@seal 1 
1. a-hu-um 
2. _dumu_ wa-qar-a-bu-szu 
3. _ARAD_ {d}[...] 
@seal 2 
1. i-din-{d}na-na-a 
2. _dumu_ dingir-szu-i-bi-szu 
3. _ARAD#_ e2#-an-na-ke4# 
@seal 3 
1. {d}suen-ma-[gir] 
2. _dumu#_ {d}suen-ka-szi-id# 
3. _gudu4#_ dub-la2-mah 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Yale (Nies, NBC 1272); hand-copy only.

### 44. UET 5 214

- **Cited by:** people.md, person.ana_sin_emid, person.eriba_sin
- **CDLI:** [P415103](https://cdli.mpiwg-berlin.mpg.de/artifacts/415103) (also https://cdli.earth/P415103) — designation UET 5, 0214; publications: UET 5 214 (primary)
- **Museum no.:** UM 52-30-110; **excavation no.:** U —; **holder:** Penn Museum, Philadelphia, Pennsylvania, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal (Rent); **dates referenced (CDLI):** Rim-Sin2.02.08.20
- **CDLI photo:** https://cdli.earth/dl/photo/P415103.jpg (HTTP 200) — caption: "© Penn Museum"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415103_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Penn Museum:** https://www.penn.museum/collections/object.php?irn=419883 — old link, returns 403; current record https://collections.penn.museum/collections/object/419883
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/UM.52-30-110 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Penn Museum:** https://collections.penn.museum/collections/object/419883 (verified) — photograph online.
- **ARCHIBAB:** https://archibab.fr/T12161 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Lease, 20/VIII/Rim-Sin II year a: Erība-Sîn the ward overseer (wakil bābtim) leases Ili-ippalsam's flood-meadow and orchard: 2/3 of the crop for himself, 1/3 for the owner (A4 p. 114).

**Rights:** class **a* (Penn NC-educational terms)**. Photograph Penn Museum; usable for research/educational, non-commercial purposes with the credit 'Object [number]. Courtesy of the Penn Museum.' Hand-copy on CDLI: link only.

**For the player:** Penn photograph exists (UM 52-30-110; not downloaded: outside the top 40).

### 45. UET 5 255

- **Cited by:** heavens.md, people.md, person.imgur_sin, person.sin_remeni
- **CDLI:** [P415142](https://cdli.mpiwg-berlin.mpg.de/artifacts/415142) (also https://cdli.earth/P415142) — designation UET 5, 0255; publications: UET 5 255 (primary)
- **Museum no.:** IM 057303; **excavation no.:** U 17206k; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** —
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415142_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T13061 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Lawsuit, 11/IX/Hammurabi 36 (1757): Ili-u-Šamaš contests the boundary of a field of Enlil-issu which his late father had sold; he loses on witness testimony (A4 pp. 110-111).

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** From No. 1 Store Street (U.17206k). Iraq Museum; hand-copy only.

### 46. MAH 16042

- **Cited by:** person.apil_ilisu_sin_ituram, person.ea_bel_ili, person.immertum, person.sin_iribam_scribe
- **CDLI:** [P423992](https://cdli.mpiwg-berlin.mpg.de/artifacts/423992) (also https://cdli.earth/P423992) — designation MAH 16042; publications: JCS 05 (pp. 18-20) 019, no. 2.7.2.c (citation)
- **Museum no.:** MAH 16042; **excavation no.:** —; **holder:** Musée d'Art et d'Histoire, Geneva, Switzerland
- **Provenience:** uncertain (mod. uncertain); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** ; **dates referenced (CDLI):** —
- **CDLI photo:** https://cdli.earth/dl/photo/P423992.jpg (HTTP 200) — caption: "© Musée d'Art et d'Histoire, Geneva, Switzerland"
- **CDLI transliteration:** none; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T25225 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Purchase, Samsu-iluna 4 (1746): Lu-dingira buys land; witnesses include Annum-pî-Sîn, Lu-Dumuzida and Ṣilli-Ekišnugal (A4 pp. 62-76).

**Rights:** class **c (photo, no licence stated)**. Photograph © the holding museum (CDLI caption); no open licence found — link only.

**For the player:** MAH Geneva photograph (rights unclear). No CDLI transliteration.

### 47. YOS 12 228

- **Cited by:** person.halqilum, person.ilum_malik, person.sin_imgur, person.sin_iribam_scribe
- **CDLI:** [P306485](https://cdli.mpiwg-berlin.mpg.de/artifacts/306485) (also https://cdli.earth/P306485) — designation YOS 12, 228; publications: CBCY 4 p. 71, YBC 5410 (citation); YOS 12 228 (primary)
- **Museum no.:** YBC 05410; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.07.06.08
- **CDLI lineart:** https://cdli.earth/dl/lineart/P306485_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-019474 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.5410 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T22383 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Purchase, 8/VI/Samsu-iluna 7 (1743): Halqilum buys land from Sîn-uṣelli son of Gimil-ilim; witnesses include Apil-Ašnan and Ilum-mālik (A4 pp. 72-73).

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Yale (YBC 5410); hand-copy only.

### 48. AbB 9 9

- **Cited by:** person.ilum_nasir, person.shamash_magir, person.sin_eribam, person.warad_marduk
- **CDLI:** [P307159](https://cdli.mpiwg-berlin.mpg.de/artifacts/307159) (also https://cdli.earth/P307159) — designation YOS 02, 009; publications: CBCY 4 p. 103, YBC 6123 (citation); OECT 3 p. 37 (history); MAOG 16/1-2 8f (history); YOS 2 9 (primary); AbB 9 9 (history)
- **Museum no.:** YBC 06123; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Larsa (mod. Tell as-Senkereh); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** —
- **CDLI photo:** https://cdli.earth/dl/photo/P307159.jpg (HTTP 200) — caption: "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P307159_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 23 lines; **CDLI translation:** English (line by line)
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-020188 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.6123 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T15102 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Letter of Šamaš-māgir to Sîn-erībam: 'I will give my daughter to a husband, but I do not have anything that I can give'; he sends men to collect silver (per notes). Not from Ur.

**Transliteration (CDLI ATF, copied in full):**

```
&P307159 = YOS 02, 009
#atf: lang akk
@tablet
@obverse
1. a-na _{d}suen_-i-ri-ba-am
2. qi2-bi2-ma 
3. um-ma _{d}utu_-ma-gir-ma#
4. _{d}utu_ asz-szu-mi-ia
5. _mu 1(szar2)-kam_ li-ba-al-li-it,-ka
6. ma-ar-ti a-na mu-ti-im
7. a-na-di-im-ma
8. mi-im-ma sza a-na-di-nu#-u2
9. u2-la i-szu
10. a-nu-um-ma a-na# s,e#-ri-ka
11. _{disz}{d}utu_-ha-zi-ir
12. _{disz}{d}suen_-ma-lik
13. u3 e2-ra-bi!(RA)
@reverse
1. qa2-du-um# x x x
2. at,-t,a-ar#-da#-ku
3. szu-nu-ti i#-[na] u2-mi-im
4. sza pa-ni-szu-nu-u2
5. ta-ma-ru _ku3!(U2)-babbar_ sza qa2-ti
6. le-qe3-e-ma
7. 2(disz) _sag-ir3_
8. 3(disz) _sag-geme2_
9. sza-ma-am-ma szu-bi-la-am
10. ap-pu-tum
```

**Translation (English, CDLI line translations; CDLI does not name the translator on the record; CDLI terms: text may be re-used 'according to common and fair academic practice' with mention of CDLI):**

> To Sin-erībam speak! Thus (says) Šamaš-māgir: "May Šamaš, on behalf of me," "for 3600 years keep you alive!" "My daughter to a husband" "I will give, but" "anything I can give (as a dowry)" "I do not have." "Now, to you" "Šamaš-ḫāzir," "Sin-mālik" "and Bītum-rabi" "together with Puzur-Ištar(?)," "I have dispatched to you." "Them, on the day" "their faces" "you see, the silver which is available," "take (it)! And" "two slaves, (and)" "three slave girls" "buy for me, and send to me!" "Please!"

**Rights:** class **a (CC0)**. Photograph: Yale Babylonian Collection, labelled CC0-1.0 on CDLI. Hand-copy: link only.

**For the player:** Yale (YBC 6123 = YOS 2 9). CDLI carries an English line-by-line translation; Yale photo CC0.

### 49. UET 5 121

- **Cited by:** person.ibbi_ilabrat, place.house_of_ibbi_ilabrat, tablet.school_exercise
- **CDLI:** [P254846](https://cdli.mpiwg-berlin.mpg.de/artifacts/254846) (also https://cdli.earth/P254846) — designation UET 5, 0121; publications: UET 5 121 (primary)
- **Museum no.:** IM 057232; **excavation no.:** —; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Mathematical (problem text); **dates referenced (CDLI):** —
- **CDLI lineart:** https://cdli.earth/dl/lineart/P254846_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T12976 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Mathematical school exercise found in the chief mason Ibbi-Ilabrat's house (EH, vault LG/153) (Friberg RA 94; A4 p. 519).

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Iraq Museum (IM 57232); hand-copy only.

### 50. YOS 12 356

- **Cited by:** people.md, person.ba_amu, person.sin_ismeni
- **CDLI:** [P306441](https://cdli.mpiwg-berlin.mpg.de/artifacts/306441) (also https://cdli.earth/P306441) — designation YOS 12, 356; publications: CBCY 4 p. 69, YBC 5359 (citation); Charpin Clergé d'Ur p. 168-169 (history); YOS 12 356 (primary)
- **Museum no.:** YBC 05359; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** ; **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.11.12.30
- **CDLI photo:** https://cdli.earth/dl/photo/P306441.jpg (HTTP 200) — caption: "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P306441_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 20 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-019423 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.5359 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T5308 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Account, 30/XII/Samsu-iluna 11 (1739): repayment and division of 'the proceeds of the journey of a divine symbol' among four men (Ba'amu, Sinni, Sîn-išmeni, Lipit-Eštar), paid to the sons of Ṣilli-Adad (A4 p. 83).

**Transliteration (CDLI ATF, copied in full):**

```
&P306441 = YOS 12, 356  
#atf: lang akk 
@tablet 
@obverse 
1. [...] 
2. x x x [x x]-nu-dingir
3. u3 _e2_ {d#}nin-a-zu  
4. {disz}ba-a-a-mu 
5. {disz}{d}suen-ni-i 
6. {disz}{d}suen-isz-me-ni 
7. u3 li-pi2-it-isz8-tar2 
8. sza e*-bu-ri-im u3 li-bi ma-tim 
9. _dumu-mesz_ s,il2-li2-{d}iszkur 
10. i-pa-lu-u2-ma 
@reverse  
1. a-hu-um ma-la <a>-hi-im 
2. i-zu-zu-u2 
3. mi-im-ma i-ba-asz-szu-u2 
4. u3 a-wa!-ti pur-szu-mi 
5. a-hu-um a-na <a>-hi-i i-na-di-in 
6. _iti sze-sag11-ku5 u4 3(u)-kam_ 
7. _mu_ sa-am-su-i-lu-na _lugal-e mu# bad3 uri2[{ki}-ma] 
@seal 1 
1. {d}suen-i-qi2-sza-am 
2. _dumu_ [...] 
3. [...] 
```

**Rights:** class **a (CC0)**. Photograph: Yale Babylonian Collection, labelled CC0-1.0 on CDLI. Hand-copy: link only.

**For the player:** Yale photograph (CC0, via CDLI).

### 51. SVJAD 22

- **Cited by:** person.ana_sin_emid, person.beli_iddinam, person.sin_iribam_scribe
- **CDLI:** [P412504](https://cdli.mpiwg-berlin.mpg.de/artifacts/412504) (also https://cdli.earth/P412504) — designation SVJAD 022a; publications: SVJAD 22a (primary)
- **Museum no.:** GMII —; **excavation no.:** —; **holder:** Pushkin State Museum of Fine Arts, Moscow, Russian Federation
- **Provenience:** Sippar-Yahrurum (mod. Tell Abu Habbah); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Legal; **dates referenced (CDLI):** Samsu-iluna.05.06.01
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** none; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T6286 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Purchase, 20/V/Samsu-iluna 4 (1746): Lu-dingira buys a 2-SAR ruined plot next to his house from Apil-Šamaš son of Ubayatum for 10 shekels (A4 pp. 62-63). CDLI also has an SVJAD 22a (Pushkin Museum).

**Rights:** class **— (no image)**. No image exists online.

**For the player:** State Hermitage (Erm 15166); no image, no transliteration in CDLI.

### 52. YOS 12 329

- **Cited by:** person.ibbi_lisi, person.inbi_ilisu, person.sin_ismeni
- **CDLI:** [P306464](https://cdli.mpiwg-berlin.mpg.de/artifacts/306464) (also https://cdli.earth/P306464) — designation YOS 12, 329; publications: CBCY 4 p. 70, YBC 5388 (citation); BiOr 38 (pp. 517-548) p. 534 (citation); Charpin Clergé d'Ur p. 166 (history); MVS 17 no. 75 (history); YOS 12 329 (primary)
- **Museum no.:** YBC 05388; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.10.12.30
- **CDLI photo:** https://cdli.earth/dl/photo/P306464.jpg (HTTP 200) — caption: "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P306464_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 24 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-019452 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.5388 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T5304 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Receipt, 30/XII/Samsu-iluna 10 (1740): Inbi-ilišu son of Bītum-rabi rents his prebend (marza of Baba and Nergal) to Sîn-išmeni and seals a receipt for 3 shekels for the coming year; witness Ibbi-Lisi (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P306464 = YOS 12, 329  
#atf: lang akk 
@tablet 
@obverse 
1. _[mu 1(disz)]-kam# [iti] 1(disz)-kam [u4 1(u) 5(disz)-kam?]_ 
2. _mar-za e2_ {d}ba-ba6 u3 {d}nergal 
3. i-na _mu_ [...] 
4. sza in-bi-i3-li2-[szu] 
5. _dumu_ e2-ra*-[bi] 
6. isz-tu _nig2-ka9-ak til-la-ba_ 
7. tu-ur-szu-um-mi-szu x 
8. sza ib-ba-szu-u2 le-qu2-u2 
9. li-ib-ba-szu t,u3-ub  
10. a-di _iti sze-sag11-ku5_ 
11. _sza3 mu_ sa-am-su-i-lu-na _ugnim i-da-[ma-ra-az] u3 ma-da e-mu-ut-ba-lum {gesz}tukul ba-an-sag3_
# some text moved from following lines
@reverse 
3. _3(disz) gin2 ku3-babbar_ 
4. a-na _sza3 mu bala_ 
5. a-na tu-ur-su-um-mi-szu# 
6. _szu ti-a_ in-bi-i3-li2-[szu] 
7. _ki_ {d}suen-isz-me#-[ni] 
8. _igi_ i-bi-{d}li9-[si4] 
9. {disz}be-li2-i-din#-[nam] 
10. _kiszib#-a-ni ib2-ra_ 
11. _[iti sze-sag11]-ku5 u4 3(u)-kam_ 
12. [_mu_ sa-am]-su#-i-lu-na _lugal-[e] ugnim# i-da-[ma-ra-az u3 ma]-da e-mu-ut-ba-lum_ 
@seal 1 
1. in-bi-i3-[li2-szu] 
2. _dumu_ e2-ra-[bi] 
3. _ARAD_ {d}a-pa-kum# 
```

**Rights:** class **a (CC0)**. Photograph: Yale Babylonian Collection, labelled CC0-1.0 on CDLI. Hand-copy: link only.

**For the player:** Yale photograph (CC0, via CDLI).

### 53. AbB 11 27

- **Cited by:** person.sin_abushu, person.zinu, townspeople-precinct.md
- **CDLI:** [P267166](https://cdli.mpiwg-berlin.mpg.de/artifacts/267166) (also https://cdli.earth/P267166) — designation PBS 07, 027; publications: AbB 11 27 (history); PBS 7 27 (primary)
- **Museum no.:** CBS 12527; **excavation no.:** —; **holder:** Penn Museum, Philadelphia, Pennsylvania, USA
- **Provenience:** Nippur (mod. Nuffar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter (Private letter; (Obv)16x(LoE)2x(Rev)14 lines); **dates referenced (CDLI):** —
- **CDLI photo:** https://cdli.earth/dl/photo/P267166.jpg (HTTP 200) — caption: "© Penn Museum"
- **CDLI transliteration:** yes, 32 lines; **CDLI translation:** none
- **Penn Museum:** https://www.penn.museum/collections/object.php?irn=586247 — old link, returns 403; current record https://collections.penn.museum/collections/object/586247
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/CBS.12527 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Penn Museum:** https://collections.penn.museum/collections/object/586247 (verified) — photograph online.
- **ARCHIBAB:** https://archibab.fr/T13944 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Letter of Sallurum to his father (Nippur): 'He who does not perform service will not get anything'; seven minas of bread set aside for him; 49 of 140 cattle dead (per notes). Not from Ur.

**Transliteration (CDLI ATF, copied in full):**

```
&P267166 = PBS 07, 027
#atf: lang akk
@tablet
@obverse
1. a-na a-bi-i-a
2. qi2-bi2-ma
3. um-ma sza-lu-ru-um-<<ma>>
4. ma-ru-ka-a-ma
5. _{d}en-lil2 {d}nin-urta_ u3 _{d}en-ki_
6. da-ri-isz u4-mi-im
7. asz-szum-mi-i-a
8. li-ba-al-li-t,u3-ka
9. at-ta-ma ta-ab-na-ni
10. u3 sza pa-szi-szu-tim
11. at-ta ti-[x]-e
12. sza la i-za-zu mi-im-<ma>
13. u2-li-le-qi3
14. i-na wa-ar-hi-im sza it-ta-ti-[x]
15. _7(disz) ma-na ninda_ isz-du-du-ni-im
16. u2-la-az-za-az-ma
17. ma-nu-um li-TE?-er-szu
18. szum-ma i-na ki-tim
@reverse
1. a-bi at-ta
2. ma-ma-an t,u3-ur-da-am-ma
3. _arad2-hi-a_ la i-mu-tu#
4. ma-ha-ar _{d}en-ki#_ u3 _{d}nin-urta_
5. lu-uk-ru-ub-ku-um
6. _2(gesz2) 2(u) gu4-hi-a_ i-za-az-zu
7. _4(u) 9(disz) gu4-hi-a ri-ri-ga_
8. sze-a-am u3 _in-nu_
9. isz-tu am-sza-li
10. mi-im-ma u2-li-szu be2-ru-u2
11. _amar-hi-a_ a-na _en-lil2{ki}_
12. szu-up-ra-am-ma
13. li#-it-ta-al-ku-nim
14. _[x]-hi#-a_ la# i-mu-tu
$ single ruling
```

**Rights:** class **a* (Penn NC-educational terms)**. Photograph Penn Museum; usable for research/educational, non-commercial purposes with the credit 'Object [number]. Courtesy of the Penn Museum.' Hand-copy on CDLI: link only.

**For the player:** Penn (CBS 12527) photograph on CDLI (© Penn Museum).

### 54. AbB 12 65 (correctly AbB 13 65)

- **Cited by:** person.abum_kima_ilim, person.gimil_nanaya
- **CDLI:** [P510783](https://cdli.mpiwg-berlin.mpg.de/artifacts/510783) (also https://cdli.earth/P510783) — designation AbB 13, 065; publications: AbB 13 65 (primary)
- **Museum no.:** BM 079491; **excavation no.:** —; **holder:** British Museum, London, UK
- **Provenience:** Sippar-Amnanum (mod. Tell ed-Der); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** 00.00.00.00
- **CDLI images:** none (CDLI shows 'No image available').
- **CDLI transliteration:** yes, 21 lines; **CDLI translation:** none
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1889-1014-32
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1889-1014-32 (verified in a browser; curl and WebFetch get HTTP 403) — no image online
- **ARCHIBAB:** https://archibab.fr/T13582 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Letter about a caravan and a quarrel between partners: 'I will come and treat you as if you were not my brother'; garments woven (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P510783 = AbB 13, 065 
#atf: lang akk 
@tablet 
@obverse 
1. a-na {d}nanna-tum 
2. qi2-bi2-ma 
3. um-ma KA-{d}utu-ma 
4. {d}utu u3 il!(AL)-ka 
5. li-ba-al-li-t,u2-ka 
6. u2-ul ti-de-e 
7. ki-ma _ku3-babbar e2-gal_ 
8. u3 s,i2-ib-tam 
9. i-ka-s,a-ru 
10. ta-ah-ta-ab-la-an-ni 
@reverse 
1. gi-ir-ru-um 
2. ka-lu-szu it-ta-s,i2 
3. i-ia-ti ta-sza-la-an-ni 
4. u3 pi4-sza-da-nu tap-pe2-e 
5. i-na mu-hi-ia 
6. isz-ta-na-as2-si 
7. a-la-ka-am-ma 
8. ki-ma la a-hi at-ta 
9. e-pu-usz-ka [(x)] 
10. _tug2# hi-a_ sza# aq-ba-ku 
11. [sza]-tu-ni-kum la tu-ta#-ar 
```

**Rights:** class **— (no image)**. No image exists online.

**For the player:** CITATION ERROR: docs cite 'AbB 12 65 = BM 79491'. BM 79491 is AbB 13 65 (CDLI P510783; ARCHIBAB T13582). AbB 12 65 is BM 97071. BM: found at Tell ed-Der, round type, 2.875 x 1.6875 inches.

### 55. AbB 9 41

- **Cited by:** person.amat_shamash, person.ea_bel_ili
- **CDLI:** [P305745](https://cdli.mpiwg-berlin.mpg.de/artifacts/305745) (also https://cdli.earth/P305745) — designation YOS 02, 041; publications: CBCY 4 p. 40, YBC 4508 (citation); JESHO 10, p.161-223 p. 210-211 (history); MAOG 16/1-2 26f (history); YOS 2 41 (primary); AbB 9 41 (history)
- **Museum no.:** YBC 04508; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Larsa (mod. Tell as-Senkereh); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Letter; **dates referenced (CDLI):** —
- **CDLI photo:** https://cdli.earth/dl/photo/P305745.jpg (HTTP 200) — caption: "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P305745_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 32 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-018573 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.4508 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T15141 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Letter of the date-yield assessor Šēp-Adad: he detained a debtor's wife 'for the balance'; 'a fire had destroyed them in a moment'; 'He holds first-class beer in store for me' (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P305745 = YOS 02, 041
#atf: lang akk
@tablet
@obverse
1. a-na a-da-a
2. qi2-bi2-ma
3. um-ma szi-ip-_{d}iszkur_-ma
4. _{d}utu_ u3 _{d}iszkur_ asz-szum-mi-ia
5. a-na da-ri-a-tim
6. li-ba-li-t,u3-u2-ka
7. asz-szum _zu2-lum_ sza a-na a-pil-_{d}iszkur_
8. asz-ku-nu i-na 1(u) 2(asz) _gur zu2-lum_-szu
9. 3(asz) 4(barig) [x] _gur#_ im-du-ud
10. 3(asz) 4(barig) _gur ba-zi_ na-szi
11. a-na si-it#-ti _zu2-lum_-szu
12. usz#-ta#-ah-ri-zu-um#-ma
13. [x-x] _gur zu2-lum_
@reverse
1. [x-x]-a-am u2-sza-ar-szi-szu-nu-ma
2. i3-li2-ip-pa-al-sa3-am
3. i-ib-ri-a-am usz-te-zi-ib
4. asz-szum sza i3-li2-i-din-nam
5. i-na 4(u) 6(asz) 3(barig) 2(ban2) _gur zu2-lum_
6. 3(u) 1(asz) 2(barig) 3(ban2) _gur_ im-du-ud
7. 5(asz) 2(barig) _gur ba-zi_ na-szi
8. a-na si-it-ti 9(asz) 4(barig) _gur_
9. asz-sza-su2 ak-ta-la
10. kasz-ma-ha-am u2-ka-la-am
11. szum-ma-an ha-mu-TA?-am
12. i-sza-tum-ma-an
13. i-ta-ka-al-szu-nu-ti
14. 1(u) _gur zu2-<lum>_ a-na hu-bu-lim
15. at-ta-di-in
16. u3 szu-up-ra-am-ma
17. si#-it-tam lu-ud-di-in
18. u2-ul in-na-an-di-nu-ma
19. u2-ul ta-ka-[la]-szu-nu-ti#
```

**Rights:** class **a (CC0)**. Photograph: Yale Babylonian Collection, labelled CC0-1.0 on CDLI. Hand-copy: link only.

**For the player:** Yale photograph (CC0, via CDLI; YBC 4508 = YOS 2 41).

### 56. YOS 12 162

- **Cited by:** people.md, person.sin_liwwir
- **CDLI:** [P305591](https://cdli.mpiwg-berlin.mpg.de/artifacts/305591) (also https://cdli.earth/P305591) — designation YOS 12, 162; publications: CBCY 4 p. 31, YBC 4304 (citation); BiOr 38 (pp. 517-548) p. 532 (citation); YOS 12 162 (primary)
- **Museum no.:** YBC 04304; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Larsa (mod. Tell as-Senkereh); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.05.12.30
- **CDLI photo:** https://cdli.earth/dl/photo/P305591.jpg (HTTP 200) — caption: "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P305591_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-018369 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.4304 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T23618 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Hire, 30/XII/Samsu-iluna 5 (1745): Iddin-Ištar hires Sîn-liwwir 'from himself' (itti ramānišu), a free man hiring out his own labour (A4 p. 80).

**Rights:** class **a (CC0)**. Photograph: Yale Babylonian Collection, labelled CC0-1.0 on CDLI. Hand-copy: link only.

**For the player:** Yale photograph (CC0, via CDLI).

### 57. UET 5 243

- **Cited by:** people.md, person.iddin_ningal
- **CDLI:** [P415130](https://cdli.mpiwg-berlin.mpg.de/artifacts/415130) (also https://cdli.earth/P415130) — designation UET 5, 0243; publications: UET 5 243 (primary)
- **Museum no.:** BM 131276; **excavation no.:** U 06711; **holder:** British Museum, London, UK
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.10.08.15
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415130_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/BM.131276 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Ur Online Project:** http://www.ur-online.org/subject/5967 — listed by CDLI; the site refused connections on 24 Nov 2026 (not verified).
- **British Museum Collection:** https://www.britishmuseum.org/collection/object/W_1953-0411-111
- **British Museum:** https://www.britishmuseum.org/collection/object/W_1953-0411-111 (verified in a browser; curl and WebFetch get HTTP 403) — photograph(s) online, CC BY-NC-SA 4.0
- **ARCHIBAB:** https://archibab.fr/T23845 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** House rental, 15/VIII/Samsu-iluna 10 (1740): the gudapsûm Urdu rents Iddin-Ningal's house in the first month after the reconquest (A4 p. 83; Charpin NABU 2019/45).

**Rights:** class **a (CC BY-NC-SA)**. Photograph © The Trustees of the British Museum, shared under CC BY-NC-SA 4.0 (BM 'Use this image' page). Hand-copy on CDLI: © the UET 5 authors/publishers — link only.

**For the player:** BM photograph (BM 131276, with seal; salt deposit); not downloaded (rank 57).

### 58. UET 5 834

- **Cited by:** person.enamtisud, person.gurudum
- **CDLI:** [P415704](https://cdli.mpiwg-berlin.mpg.de/artifacts/415704) (also https://cdli.earth/P415704) — designation UET 5, 0834; publications: UET 5 834 (primary)
- **Museum no.:** UM 52-30-266; **excavation no.:** U 07836Φ; **holder:** Penn Museum, Philadelphia, Pennsylvania, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative (Other); **dates referenced (CDLI):** —
- **CDLI photo:** https://cdli.earth/dl/photo/P415704.jpg (HTTP 200) — caption: "© Penn Museum"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415704_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** none; **CDLI translation:** none
- **Penn Museum:** https://www.penn.museum/collections/object.php?irn=411933 — old link, returns 403; current record https://collections.penn.museum/collections/object/411933
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/UM.52-30-266 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **Penn Museum:** https://collections.penn.museum/collections/object/411933 (verified) — photograph online.
- **ARCHIBAB:** https://archibab.fr/T12889 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Herding contract, 30/XII/Samsu-iluna 6 (1744): a flock of 36 sheep entrusted to the shepherd Gurudum; sealed by Sîn-mušallim son of Sîn-itūram (A4 p. 80). From No. 7 Quiet Street.

**Rights:** class **a* (Penn NC-educational terms)**. Photograph Penn Museum; usable for research/educational, non-commercial purposes with the credit 'Object [number]. Courtesy of the Penn Museum.' Hand-copy on CDLI: link only.

**For the player:** Penn photograph (UM 52-30-266); not downloaded (rank 58).

### 59. YOS 12 42

- **Cited by:** person.ana_sin_emid, person.eridu_liwwir
- **CDLI:** [P307275](https://cdli.mpiwg-berlin.mpg.de/artifacts/307275) (also https://cdli.earth/P307275) — designation YOS 12, 042; publications: CBCY 4 p. 109, YBC 6239 (citation); Charpin Clergé d'Ur p. 182-183, 513 (history); MVS 17 no. 76 (history); YOS 12 42 (primary)
- **Museum no.:** YBC 06239; **excavation no.:** —; **holder:** Yale Babylonian Collection, New Haven, Connecticut, USA
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Samsu-iluna.01.--.01
- **CDLI photo:** https://cdli.earth/dl/photo/P307275.jpg (HTTP 200) — caption: "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)"
- **CDLI lineart:** https://cdli.earth/dl/lineart/P307275_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 35 lines; **CDLI translation:** none
- **Yale Babylonian Collection:** https://collections.peabody.yale.edu/search/Record/YPM-BC-020305 — redirects to the Yale Peabody/LUX record (verified for YBC 6233 only: dimensions, seal list, usage 'Under Certain Circumstances', no image).
- **Electronic Babylonian Library:** https://www.ebl.lmu.de/fragmentarium/YBC.6239 — listed by CDLI (eBL API verified for BM.131321 only: points back to CDLI images, gives traditional references).
- **ARCHIBAB:** https://archibab.fr/T5276 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Purchase, Samsu-iluna 1 (1749): sale between siblings of a room of the paternal house; witnesses include Lu-Dumuzida the ababdûm and Eridu-liwwir the išippum of Enki (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P307275 = YOS 12, 042    
#atf: lang akk 
@tablet 
@obverse 
1. _1(u) gin2 e2 du3-a e2 ad-da-na#_ 
2. qa2-du*-um* ba!-ma-at _iz-zi dal-ba-na_  
3. _da e2_ {d}inanna#-dingir-mu 
4. u3 _da e2_ nu-ur2-{d}kab-ta 
5. _ki_ {d}inanna-dingir-mu 
6. _dumu_ {d}nanna-e2-mah 
7. {disz}nu-ur2-{d}kab-ta 
8. _dumu_ {d}inanna-e2-mah 
9. _in-szi-sa10_ 
10. _3(disz) 2/3(disz) ma-na ku3-babbar_ 
11. _sa10 til-la-ni-sze3 in-[na-an-la2]_ 
12. _inim-gal2-la-bi-sze3_ [...] 
13. _in-na-an-gub#-bu_ 
14. _u4#-kur2-sze3 inim-ma# nu-ga2#-[ga2]   
@reverse 
1. _mu lugal-bi in-[pa3]_ 
2. _igi_ {d}suen-pa-t,e4-er _dumu#_ [...] 
3. {disz}ip-qu2-{d}li9-si4# [...] 
4. {disz}lu2-{d}dumu-zi-da# [...] 
5. {disz}hi-li-ma-an-szum2 _gudu4-abzu#_ 
6. {disz}eridu{ki}-li-wi-ir 
7. _dumu_ lu2-{d}en-ki-ka 
8. {disz}an-ka-e2-a _dumu_ {d}suen-uru4 
9. {disz}u-bar-rum _dumu_ mu-ha-du!-um 
10. {disz}lu-usz-ta-mar _szesz-ni_ 
11. [{disz}a]-na-{d}suen-e-mi-id
12. _KA-KI_ 
13. [_kiszib lu2]-inim-ma-bi-mesz_ 
14. [_iti ... u4 n?] 1(disz)-kam_ 
15. [_mu_ sa-am-su-i]-lu-na _lugal-e du11#-ga zi-da_ {d}marduk  
@seal 1 
1. {d}suen-pa-t,e4-er 
2. _dumu_ a-ap-pa-a 
3. _ARAD_ {d}nin-szubur 
@seal 2 
1. [u]-bar#-ru-[um] 
2. [_dumu_] mu#-ha-du-um# 
3. _ARAD_ {d}ga? ra? he2 um#? 
$ (additional illegible seal impressions) 
```

**Rights:** class **a (CC0)**. Photograph: Yale Babylonian Collection, labelled CC0-1.0 on CDLI. Hand-copy: link only.

**For the player:** Yale photograph (CC0, via CDLI).

### 60. UET 5 556

- **Cited by:** person.ana_sin_emid, person.lu_nesaga
- **CDLI:** [P415431](https://cdli.mpiwg-berlin.mpg.de/artifacts/415431) (also https://cdli.earth/P415431) — designation UET 5, 0556; publications: Charpin Clergé d'Ur p. 321 (history); UET 5 556 (primary)
- **Museum no.:** IM 057456; **excavation no.:** —; **holder:** National Museum of Iraq, Baghdad, Iraq
- **Provenience:** Ur (mod. Tell Muqayyar); **period:** Old Babylonian (ca. 1900-1600 BC); **genre:** Administrative; **dates referenced (CDLI):** Rim-Sin2.02.06.01
- **CDLI lineart:** https://cdli.earth/dl/lineart/P415431_l.jpg (HTTP 200) — caption: "© [see publications]"
- **CDLI transliteration:** yes, 9 lines; **CDLI translation:** none
- **ARCHIBAB:** https://archibab.fr/T12618 (found by ARCHIBAB's publication search on 24 Nov 2026; text pages give transliteration, French translation, notes, archive and support; reachable only with JavaScript)

**What it says (summary, not a translation):** Order (mandement), 1/VI/Rim-Sin II year a: a daily ration of 4 litres of 'fish-flour' from the temple of Sîn to Ana-[ND]-ēmid, issued by Lu-nesaga, holder of the oven prebend (per notes).

**Transliteration (CDLI ATF, copied in full):**

```
&P415431 = UET 5, 0556  
#atf: lang akk 
@tablet 
@obverse 
1. _4(disz) sila3 utu2 ku6_ 
2. sza _e2 {d}suen_ 
3. i-na _u4 1(disz)-kam_ 
4. a-na _kurum6#_ [a-na ...]-e#-mi-id  
5. [_dumu_ x x] x x 
@reverse 
1. i-di-in 
2. _nam-szita4_ lu2-nesag-ga2 
3. _iti kin-{d}inanna u4 1(disz)-kam_ 
4. _mu_ {d}ri-im-{d}suen _lugal uri2{ki}-ma e2-mud-kur-ra_ 
$ illegible seal impression 
```

**Rights:** class **c (hand-copy only: link)**. Only the published hand-copy exists online ('© [see publications]'); link only.

**For the player:** Iraq Museum (IM 57456); hand-copy only.

## 4. Not found

- **AbB 11 100:** CDLI: designation 'AbB 11, 100', 'AbB 11, 0100' and museum no. 'CBS 01357' (ARCHIBAB's museum number) return nothing relevant. ARCHIBAB has it: https://archibab.fr/T14015 (museum no. CBS 1357). No image located.
- **AbB 11 169:** CDLI: 'AbB 11, 169' and variants return nothing. ARCHIBAB: https://archibab.fr/T14081 (museum no. Lowie Museum 9-2295). The Hearst (Lowie) Museum record was not searched.
- **AbB 4 80:** CDLI: 'AbB 4, 80', 'TCL 07, 080' return nothing. ARCHIBAB: https://archibab.fr/T434 (museum no. 'A.M. 1923, 344', i.e. Ashmolean Museum; OECT 3). CDLI museum-number search 'Ashm 1923-344' returned nothing.
- **UET 6 58:** CDLI designation 'UET 6, 058', 'UET 6, 0058', 'UET 6/1, 058' return only UET 6 586-589. Cited only in heavens.md and the moral_world research note (a literary text, 'Ur version'). Not pursued further (literary, likely the companion researcher's scope).
- **TS 58:** Found in CDLI (P498213, BM 33214) but not in ARCHIBAB by publication search 'TS 58' (ARCHIBAB probably files it under 'Archives familiales 58').
- **AbB 13 21, AbB 13 6:** In CDLI and BM, but no ARCHIBAB T-number was retrieved (search not run under the corrected reference).
- **UET 6 117:** Found in CDLI (P346202, BM, photo and copy) but ARCHIBAB search returned nothing (school list, outside ARCHIBAB's archival scope).
- **Ur Online (ur-online.org):** every Ur Online link (e.g. http://www.ur-online.org/subject/40303/ for UET 5 868) failed: connection refused on port 443 and no response on port 80; the Wayback Machine was offline at the time. Findspots therefore come from ARCHIBAB archive labels and the research notes, not from Ur Online.
- **Penn object.php links** that CDLI gives (www.penn.museum/collections/object.php?irn=...) return HTTP 403; the same records are live at collections.penn.museum/collections/object/<irn>.
- **ARCHIBAB full text pages** were opened for UET 5 367 (T12373) only; the browser connection dropped before the other text pages could be read, so their French translations and support dimensions are not summarised here. Every T-number above was found by ARCHIBAB's own publication-reference search.

## 5. Rights and terms by institution

- **CDLI** (terms https://cdli.earth/terms-of-use, fetched 24 Nov 2026). Quoted: "Images presented online by the research project Cuneiform Digital Library Initiative (Oxford/Berlin/Los Angeles) are for the non-commercial use of students, scholars, and the public." "Digitized images of photographs and original cuneiform text artifacts are subject to copyright laws and, except where noted otherwise, are the property of the institutions that own the artifacts." "Digital images of hand or digital drawings of texts are the property of named primary publication or publication history authors." "Commercial use or publication of these images is prohibited without prior written permission from the project and/or the institutions/authors named in conjunction with particular texts." "Text in the pages of CDLI may be freely copied, aggregated and re-used according to common and fair academic practice; we request, in the case of re-use of considerable textual data, that mention be made of the source of such material, with reference to CDLI and its web address https://cdli.earth." **Conclusion:** CDLI transliterations and translations may be used with credit; CDLI-hosted images follow the per-image caption: Yale photos say CC0-1.0 (class a), BM photos CC-BY-NC-SA-4.0 (class a), Penn photos '© Penn Museum' (use Penn's own terms), MAH photos '© Musée d'Art et d'Histoire, Geneva' with no licence (class c), line art '© [see publications]' (class c, link only).
- **British Museum** (object pages and 'Use this image' page, e.g. https://www.britishmuseum.org/collection/image/1613118982). The page states the image is licensed CC BY-NC-SA 4.0. Required credit: "© The Trustees of the British Museum. Shared under a Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0) licence." Also quoted: "Please note that images on this database have been taken for a variety of purposes and may not be suitable for publication or any commercial use." Commercial licensing goes through sales@bmimages.com. **Conclusion:** class a for a non-commercial project; derivatives must stay CC BY-NC-SA. The BM site blocks scripted requests (HTTP 403 to curl and WebFetch); pages were read in a browser and the image files fetched from media.britishmuseum.org.
- **Penn Museum** (https://www.penn.museum/about/statements-and-policies/terms-and-conditions). Quoted: "Assets may be used only for research or educational purposes (including public presentations and research publications) or personal use."; "Media must include the credit line: \"Object [insert object number(s)]. Courtesy of the Penn Museum.\" For digital uses, please include a link to https://www.penn.museum."; "Commercial use is prohibited." Collections data is CC BY 4.0, but "Images are not included". High-resolution files are excluded from the free terms. **Conclusion:** class a* — copyable for a non-commercial educational game with the credit line; not a Creative Commons licence, so confirm the game's use counts as 'educational'.
- **Yale Babylonian Collection / Yale Peabody Museum.** CDLI captions for Yale photographs read "© Yale Babylonian Collection at the Yale Peabody Museum (CC0-1.0)". The Peabody/LUX record itself (checked for YBC 6233 = YOS 12 543, reached from collections.peabody.yale.edu/search/Record/YPM-BC-020299) showed no image and 'Usage: Under Certain Circumstances' (its rights FAQ page could not be read; the browser connection dropped). **Conclusion:** class a for the photographs as labelled CC0 on CDLI; Yale hand-copies (YOS 12, BIN) class c.
- **Musée d'Art et d'Histoire, Geneva (MAH 15899, 16042).** CDLI caption "© Musée d'Art et d'Histoire, Geneva, Switzerland"; the MAH online collection requires JavaScript and cookies and could not be searched by script. **Conclusion:** class c, link only.
- **Iraq Museum, Baghdad (most UET 5 tablets from the Iraqi share: IM 57xxx).** No online catalogue found; only the 1953 hand-copies on CDLI. **Conclusion:** no photograph exists online; hand-copies link only.
- **State Hermitage (SVJAD 21, 22), Smith College (SCT 42).** No images on CDLI; museum sites not searched.
- **ISAC (Oppenheim 1967).** "CC BY-NC-ND 4.0" on the ISAC publication page. Verbatim quotation with attribution is fine; no altered versions.
- **ARCHIBAB.** Publication search and text pages reachable in a browser (JavaScript application); terms of reuse not found. Treat its French translations as copyrighted scholarly editions: cite and link, quote at most a phrase.
- **AbB English translations (AbB 9, 11, 12, 13)** are hosted as PDFs by NYU's Ancient World Digital Library (e.g. https://mc.dlib.nyu.edu/files/books/brill_awdl000041/brill_awdl000041_lo.pdf, HTTP 200; also awdl000036 = AbB 11 and awdl000037); the licence was not checked. Treat as link only.
