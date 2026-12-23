# v1 content survey for the 3D v2

Everything below was read from `/home/ubuntu/mesopotamia-valley` (docs/ and src/back-to-ur/). Statements marked **[suggestion]** are mine, not v1's. "Tested" means I ran it.

## 0. What matters most
- All content is plain JSON in `src/back-to-ur/content/data/` (24 files, 2.6 MB). Import it directly; do not go through v1's client bundle, which removes schedules, storylines, requests and jobs.
- Six 40x28 ASCII tile maps, 1 tile = "about 2.5-3 m". They stitch into one non-overlapping plan using the exits (section 2).
- v1 has **no** wanted level, patrols, arrest, chases or stealth. It has witnessed deeds, gossip, four standing scores, fines and courts (section 7). The pursuit layer must be designed new.
- The default `node` on this machine is v18.19.1, too old for Vite 8 / rolldown (fails) and v1 (needs >=22). Node 22.24.0 is at `/home/ubuntu/.local/node22/bin/node`; put that directory first in PATH.
- v1's own `node_modules` is not installed, so `bin/ur` will not run until `npm install`.

## 1. Inventory of content/data
| File | Bytes | Records | Schema file |
|---|---|---|---|
| artifacts.json | 620128 | 329 | schemas/artifacts.schema.json |
| codex.json | 110770 | 144 | schemas/codex.schema.json |
| districts.json | 26925 | 6 | schemas/districts.schema.json |
| events.json | 28207 | 58 | schemas/events.schema.json |
| glossary.json | 10358 | 129 | schemas/glossary.schema.json |
| goods.json | 35537 | 48 | schemas/goods.schema.json |
| jobs.json | 78823 | 33 | schemas/jobs.schema.json |
| laws.json | 25692 | 45 | schemas/laws.schema.json |
| legend.json | 2968 | 23 keys | schemas/legend.schema.json |
| lessons.json | 17430 | 29 | schemas/lessons.schema.json |
| months.json | 28050 | 20 | schemas/months.schema.json |
| people.json | 144400 | 46 | schemas/people.schema.json |
| places.json | 70863 | 55 | schemas/places.schema.json |
| powers.json | 4693 | 14 | schemas/powers.schema.json |
| remedies.json | 10275 | 12 | schemas/remedies.schema.json |
| rites.json | 5079 | 14 | schemas/rites.schema.json |
| rumours.json | 24012 | 42 | schemas/rumours.schema.json |
| scenario.json | 4601 | 9 keys | schemas/scenario.schema.json |
| services.json | 6441 | 23 | schemas/services.schema.json |
| signs.json | 41699 | 75 | schemas/signs.schema.json |
| spots.json | 42950 | 253 | schemas/spots.schema.json |
| tablet_templates.json | 54955 | 16 | schemas/tablet_templates.schema.json |
| townspeople.json | 1179682 | 167 | schemas/townspeople.schema.json |
| year_names.json | 8643 | 13 | schemas/year_names.schema.json |

Counts: 46 principals + 167 townspeople = 213 people; 55 places; 6 districts; 253 spots; 33 jobs (20 commissions, 13 errands; docs/world/README.md still says 12); 376 hooks across 720 beats; 48 goods/items; 144 codex entries; 58 events; 75 signs; 16 tablet templates; 329 artifacts (43 with images, 77 images). Also `data/README.md` describes the data. Data is generated from docs/world; per CLAUDE.md, docs/ wins on conflict.

Common fields everywhere: `id` (`kind.slug`), `mark` (`attested`|`inferred`|`invented`), `source` (short, player-safe), `note` (long evidence; **contains spoilers/secrets, never show**).

### Record shapes (first record, trimmed; full field list first)

#### artifacts.json
Fields: `id`, `kind`, `title`, `cites`, `phrases`, `about`, `date`, `findspot`, `holder`, `museum_no`, `physical`, `images`, `texts`, `links`, `rights`, `unknown`, `corrected`, `part_of`, `examples`, `used_by`, `spoiler`
```json
{"id": "artifact.uet5_868", "kind": "tablet", "title": "UET 5 868", "cites": ["UET 5 868", "IM 57604", "(+1 more)"], "phrases": [], "about": "The last dated tablet from Ur: a duty rota for the temple of Ningal, written in month VIII of Samsu-iluna's year 12.", "date": "3/VIII/Si 12", "findspot": "Ur (mod. Tell Muqayyar). Findspot: the Gipar-ku (ARCHIBAB archive 'Ur/Gipar-ku/textes divers').", "holder": "National Museum of Iraq, Baghdad, Iraq", "museum_no": "IM 057604; excavation number U 06398", "physical": "The very last dated document from Ur before the city fell si…", "images": [], "texts": {"translit": {"lines": ["@tablet", "@obverse", "(+26 more)"], "source": "CDLI P415727", "licence": "reused with credit under the CDLI terms of use"}, "rendering": {"text": "In 1 month, 10 days of month tablet-heading: Munawwirum; 10 …", "status": "published", "source": "English, CDLI line translations; CDLI does not name the tran…"}, "correction": null}, "links": [{"label": "CDLI record P415727", "url": "https://cdli.mpiwg-berlin.mpg.de/artifacts/415727"}, {"label": "ARCHIBAB edition (French)", "url": "https://archibab.fr/T6299"}], "rights": "class — (no image). No image exists online.", "unknown": ["Ur Online (ur-online.org): every Ur Online link (e.g. http:/…"], "corrected": null, "part_of": null, "examples": [], "used_by": ["codex.ningal_rota", "person.apil_ilisu", "(+9 more)"], "spoiler": true}
```
#### codex.json
Fields: `id`, `topic`, `title`, `body`, `unlock`, `spoiler`, `mark`, `source`, `ask` (60/144), `note` (3/144)
```json
{"id": "codex.city_oval", "topic": "places", "title": "Ur in 1740", "body": "Magnetometry of the whole South Mound in 2017 and 2019 showed Ur as a densely built oval, about 1,200 by 800 metres (some 60 hecta…", "unlock": "start", "spoiler": false, "mark": "attested", "source": "Einwag, Otto & Fassbinder 2023; Otto 2023; Van De Mieroop 1992, Society and Enterprise in Old Babylonian Ur; Woolley and Mallowan …"}
```
```json
{"id": "codex.coda", "topic": "record", "title": "What the record says", "body": "After the end of year 11 of Samsu-iluna the houses of Ur were abandoned by their people, \"without their having time to take much\".…", "unlock": "ending", "spoiler": true, "mark": "attested", "source": "ARCHIBAB 4 pp. 99–100, 116–118; Charpin 2017–18 p. 201, 2018–19 p. 373; Stone et al. 2021; published studies of Ur's last years, s…"}
```
#### districts.json
Fields: `id`, `name`, `outer`, `map`, `places`, `exits`, `mark`, `source`, `note`
```json
{"id": "district.karum", "name": "The Quay", "outer": true, "map": ["~~~~;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;", "~~~~;...=========== .==========,;;;;;;;;", "(+26 more)"], "places": {"A": "place.toll_station", "B": "place.merchants_assembly", "C": "place.tavern_reed_boat", "D": "place.house_of_sin_remeni_rival", "E": "place.boat_landing", "F": "place.quay_market", "G": "place.house_of_sin_mustal", "H": "place.quay_storehouse", "I": "place.donkey_yard", "J": "place.fish_landing", "K": "place.uruk_huts"}, "exits": [{"digit": "1", "at": [0, 12], "to": "district.rampart", "to_digit": "1"}, {"digit": "2", "at": [6, 27], "to": "district.fields", "to_digit": "1"}], "mark": "attested", "source": "Kārum outside the upper town: ARCHIBAB 4, pp. 388, 411–413; layout invented", "note": "The harbour and merchants' quarter outside the walls, across…"}
```
#### events.json
Fields: `id`, `kind`, `event_type` (2/58), `text`, `readings` (39/58), `effect`, `mark`, `source` (41/58), `note` (44/58), `months` (26/58), `where` (26/58), `row` (27/58), `date` (3/58)
```json
{"id": "event.roof_leak", "kind": "system", "event_type": "roof_leak", "text": "Water comes through the roof and soaks what is stored below.", "readings": {"pious": "The guardian of the house has turned his face away.", "practical": "Nobody laid fresh matting on that roof before the rains."}, "effect": "none", "mark": "inferred", "source": "events.md: roofs of poles, matting, reeds and mud — R1740", "note": "When: Rainy months (IX–XII), if the roof was not re-matted. …"}
```
```json
{"id": "event.tin_dear", "kind": "scheduled", "date": {"yearname": "yearname.si12", "month": 1, "day": 1}, "text": "They say the roads north are closing. Tin has doubled at the quay.", "effect": {"price_shock": {"good": "good.tin", "permille": 1500, "days": 12}}, "mark": "invented", "source": "events.md scheduled price shocks (the year-specific price rules of goods.md)", "note": "Effect (events.md): good.tin 1500 to the end. \"to the end\": 12 playable days, to the end of month III of Si 12, the last month of …"}
```
#### glossary.json
Fields: `term`, `gloss`, `source`
```json
{"term": "abnū", "gloss": "hand scale and weights", "source": "goods.md"}
```
#### goods.json
Fields: `id`, `name`, `written`, `unit`, `price_qty`, `base_price_grains`, `seasonal`, `lot`, `bulk_milli`, `market_depth`, `shelf_days`, `decay_bp`, `mark`, `source` (41/48), `note`, `food` (8/48), `material` (1/48), `clothing` (2/48), `weapon` (4/48), `weights` (2/48), `amulet` (3/48), `household_god` (1/48)
```json
{"id": "good.barley", "name": "Barley", "written": "ŠE", "unit": "sila", "price_qty": 300, "base_price_grains": 180, "seasonal": [400, 400, "(+10 more)"], "lot": 10, "bulk_milli": 200, "market_depth": 3000, "shelf_days": 40, "decay_bp": 250, "mark": "attested", "source": "Farber 2021, Old Babylonian prices across Babylonia; publish…", "note": "Akkadian / Sumerian: *uṭṭatum* / ŠE (*še*). Unit (goods.md):…"}
```
```json
{"id": "item.household_figurine", "name": "Clay figure of the family's god", "written": "NU DINGIR", "unit": "count", "price_qty": 1, "base_price_grains": 10, "seasonal": [1000, 1000, "(+10 more)"], "lot": 1, "bulk_milli": 200, "market_depth": 5, "shelf_days": null, "decay_bp": 0, "household_god": true, "mark": "invented", "note": "Sold at: place.lane_of_booths. the family house starts with …"}
```
#### jobs.json
Fields: `id`, `title`, `claim_text`, `giver`, `mode`, `claim` (20/33), `truth_weights` (20/33), `variants` (19/33), `clues` (19/33), `template` (20/33), `tablet_date` (11/33), `laws` (15/33), `reward`, `beats` (21/33), `available` (20/33), `deadline_days` (20/33), `mark`, `source` (26/33), `note`, `tablet` (6/33), `loan_types` (1/33), `void_reasons` (1/33), `false_kinds` (1/33), `goal` (13/33), `offer_on` (13/33), `marks` (8/33), `returns` (2/33), `call` (1/33)
```json
{"id": "job.lost_sealed_tablet", "title": "Ummī-ṭābat's lost tablet", "claim_text": "In month VI of the rebel year I repaid Sîn-rēmēni 4 shekels. He took the silver but said the tablet was mislaid and he would break…", "giver": "person.ummi_tabat", "mode": "scripted", "claim": {"kind": "document", "against": "person.sin_remeni", "subject": null}, "truth_weights": {"sound": 500, "void": 250, "false": 250}, "variants": {"sound": "she repaid before two witnesses (the nephew and Lu-Ninšubura); Sîn-rēmēni kept the tablet to collect twice.", "void": "the loan was a *qīptum* dated month X of Si 7, before the year-8 edict; it was probably void before she repaid, so neither owes th…", "false": "she never repaid; she wants the certificate to escape the debt."}, "clues": [{"method": "ask_witness", "target": "person.lu_ninshubura", "texts": {"sound": "In month VI I watched her weigh four shekels into Sîn-rēmēni…", "void": "I saw her weigh four shekels to him in month VI. An old debt…", "false": "I heard of a repayment from her own mouth. I was not there."}}, {"method": "examine", "target": "place.cook_shop", "texts": {"sound": "Her nephew, sweeping the yard: \"I counted the silver into he…", "void": "Her nephew, sweeping the yard: \"She paid him in month VI. My…", "false": "Her nephew, sweeping the yard: \"She paid in month VIII — no,…"}}, "(+2 more)"], "template": "tablet.qiptum_loan", "tablet_date": {"void": {"yearname": "yearname.si7", "month": 10, "day": 22}, "sound": {"yearname": "yearname.rimsin2_lugal", "month": 2, "day": 8}, "false": {"yearname": "yearname.rimsin2_lugal", "month": 2, "day": 8}}, "laws": ["law.lost_tablet"], "reward": {"grains": 72}, "beats": {"success": "Ummī-ṭābat weighs two fifths of a shekel into your hand. \"An…"}, "available": {"from": {"yearname": "yearname.si10", "month": 8, "day": 8}, "until": {"yearname": "yearname.si10", "month": 12, "day": 22}, "district": "district.old_quarter"}, "deadline_days": 18, "mark": "inferred", "source": "jobs.md: Ur certificate for a lost sealed document of a bake…", "note": "Tablet (machine data): Sîn-rēmēni's copy: dated X/Si 7 under…"}
```
```json
{"id": "job.errand_redeem_tablets", "title": "Your father's tablets", "claim_text": "Go to him and bring them home, little master. It was a shekel; he will want a fifth more, a shekel and a fifth. He sits in the Lan…", "giver": "person.amat_ninsun", "mode": "errand", "goal": {"action": "give", "params": {"person": "person.ili_ippalsam", "silver_grains": 216}}, "offer_on": "first_secret:person.amat_ninsun", "reward": {"grains": 0}, "mark": "inferred", "beats": {"success": "Ili-ippalsam: \"A shekel and a fifth: the beam is level. Here…"}, "returns": {"goods": [{"good": "item.copper_bowl", "qty": 1}], "tablets": [{"template": "tablet.silver_loan", "date": {"yearname": "yearname.si2", "month": 5, "day": 15}, "slots": {"party_a": "Nanna-mansum", "party_b": "person.imguya", "amount": 540}}, {"template": "tablet.qiptum_loan", "date": {"yearname": "yearname.si2", "month": 12, "day": 22}, "slots": {"party_a": "Nanna-mansum", "party_b": "person.kuni", "amount": 360}}]}, "source": "jobs.md: inferred (pledges redeemed by repayment, LE §§22–24…", "note": "Where and when: `place.family_house` → `place.house_of_ili_i…"}
```
#### laws.json
Fields: `id`, `text`, `citation`, `translation_basis`, `consequence`, `mark`, `source`, `note`
```json
{"id": "law.edict_si8", "text": "Issued in month III of Si 8 (1742), while Ur was still Babylonian; \"applied, as proved by the traces it left in the archives of ma…", "citation": "Samsu-iluna's year-8 edict (Charpin (summary))", "translation_basis": "edict", "consequence": "edict_void_interest_loans", "mark": "attested", "source": "Charpin 2018–19", "note": "Section: Debt, edicts and tablets. Status: practice elsewhere; at Ur silent. Game use: The trap under every old debt (jobs.md)"}
```
```json
{"id": "law.permanent_field", "text": "Fields given by officials to soldiers were ordered returned to the family (Kutalla, 1763–1750).", "citation": "\"Is a permanent field ever taken away?\" (Moore)", "translation_basis": "edict", "consequence": null, "mark": "attested", "source": "Published studies of Ur in 1740, summarised for the game", "note": "Section: Courts, oaths, judges and witnesses. Status: practice (elsewhere). Game use: Marduk-lamassašu's secret"}
```
#### legend.json
```json
{"#": {"tile": "wall", "walk": "no", "mark": "attested", "source": "attested wall; standing parts inferred — R1740"}, "%": {"tile": "rampart", "walk": "slow", "mark": "attested", "source": "attested — R1740 (UE VII p. 1)"}, ":": {"tile": "rubble", "walk": "slow", "mark": "inferred", "source": "inferred — R1740 (\"heaps of broken brick\")"}, ".": {"tile": "street", "walk": "yes", "mark": "attested", "source": "attested — R1740 (UE VII pp. 15–17)"}, ",": {"tile": "alley", "walk": "yes", "mark": "attested", "source": "attested — R1740 (\"blind alleys and private passages\")"}, "=": {"tile": "house_wall", "walk": "no", "mark": "attested", "source": "attested — R1740 (UE VII pp. 17–18)"}, "+": {"tile": "door", "walk": "yes", "mark": "attested", "source": "attested — R1740 (UE VII pp. 21–22)"}, "_": {"tile": "courtyard", "walk": "yes", "mark": "attested", "source": "attested — R1740"}, "-": {"tile": "roof", "walk": "inside", "mark": "attested", "source": "attested — R1740"}, "~": {"tile": "water", "walk": "no", "mark": "attested", "source": "attested waterway — R1740 (magnetometry)"}, "&": {"tile": "quay", "walk": "yes", "mark": "inferred", "source": "inferred — R1738 (kārum, \"repaid at the quay\")"}, "]": {"tile": "bridge", "walk": "yes", "mark": "inferred", "source": "inferred — R1738 (Van De Mieroop: \"a gate in the eastern wal…"}, "\"": {"tile": "field", "walk": "slow", "mark": "attested", "source": "attested — R1740 (UE VII p. 10)"}, "^": {"tile": "palm", "walk": "yes", "mark": "attested", "source": "attested — R1740 (\"palm-groves not far from the city's gates…"}, ";": {"tile": "reed", "walk": "slow", "mark": "attested", "source": "attested — R1740 (reed-cutting; marshes)"}, "*": {"tile": "shrine", "walk": "no", "mark": "attested", "source": "attested — R1740 (wayside chapels; Gipar altar)"}, "$": {"tile": "temple_wall", "walk": "no", "mark": "attested", "source": "attested — R1740 (UE VII p. 1)"}, "'": {"tile": "temple_court", "walk": "yes", "mark": "attested", "source": "attested — R1740 (UE VII pp. 54–55)"}, "!": {"tile": "stela", "walk": "no", "mark": "attested", "source": "attested — R1740 (court C7; the \"Carfax\" pedestal)"}, "0": {"tile": "well", "walk": "beside", "mark": "attested", "source": "attested — R1740 (\"public wells\"; Gipar kitchen well)"}, "@": {"tile": "oven", "walk": "no", "mark": "attested", "source": "attested — R1740 (beehive ovens; coppersmith's furnaces)"}, "[": {"tile": "stall", "walk": "beside", "mark": "attested", "source": "attested — R1740 (\"lock-up booths ... closed at night\")"}, " ": {"tile": "open", "walk": "yes", "mark": "invented"}}
```
#### lessons.json
Fields: `id`, `trigger`, `speaker`, `text`, `reminder`, `codex`, `mark`, `source`, `note`
```json
{"id": "lesson.arrival", "trigger": "arrival", "speaker": "self", "text": "Ur, after three years trading in the north, with tin to sell. The city is the king's again; Father's house is in the Old Quarter. …", "reminder": "Who you are: a merchant of Ur home from the north with tin to sell; your father's house is in the Old Quarter; first, the toll", "codex": ["codex.nanna", "codex.month_names"], "mark": "invented", "source": "Spoken lines made for the game; what each teaches carries the evidence of its codex entry", "note": "Trigger in play: the boat is at the quay on the first mornin…"}
```
#### months.json
Fields: `id`, `yearname`, `number`, `name`, `season`, `tags`, `farm_work`, `weather_text`, `weather`, `festivals`, `documented`, `mark`, `source`, `note`
```json
{"id": "month.si10_08", "yearname": "yearname.si10", "number": 8, "name": "APIN.DU₈.A", "season": "autumn", "tags": ["sowing", "first-rains"], "farm_work": "Ploughing and barley sowing; reed-cutting in the marshes; the date harvest just past", "weather_text": "Daytime heat easing; first rains turn the lanes to mud; cold north winds begin at night", "weather": {"rain_bp": 1500, "cold": false, "hot": false, "flood": false, "dust": false}, "festivals": [{"rite": "rite.new_moon", "day": 1}, {"rite": "rite.full_moon", "day": 3}], "documented": [{"day": 3, "text": "At the scribes' booths a house is let, and the tablet is dat…", "mark": "attested", "source": "ARCHIBAB 4 p. 79; published studies of Ur in 1740, summarise…", "spoiler": false}, {"day": 1, "text": "Word has come from the palace: the king has ordered the wall…", "mark": "attested", "source": "Attested via the year-11 name", "spoiler": false}], "mark": "inferred", "source": "Month names attested at Ur only for I, IV and VII, the other…", "note": "Name: APIN.DU₈.A (\"the plough is loosed\"; conventional, unve…"}
```
#### people.json
Fields: `id`, `name`, `name_signs`, `father`, `sex`, `class`, `role`, `title`, `home`, `faction`, `leader`, `schedule`, `schedule_overrides`, `traits`, `household`, `seal`, `secrets`, `weapon`, `flight`, `rebel_associate`, `aims`, `knows`, `public`, `mark`, `source` (32/46), `note`
```json
{"id": "person.abisum", "name": "Abisum", "name_signs": ["sign.n1", {"unlisted": "abisum"}], "father": null, "sex": "m", "class": "awilum", "role": "general", "title": "the general", "home": "place.house_of_abisum", "faction": "garrison", "leader": true, "schedule": {"dawn": "home", "morning": "home", "midday": "place.gate_tower_post", "afternoon": "home", "evening": "home", "night": "home"}, "schedule_overrides": [{"from": {"yearname": "yearname.si10", "month": 8, "day": 1}, "until": {"yearname": "yearname.si10", "month": 9, "day": 22}, "watch": "dawn", "place": "away"}, {"from": {"yearname": "yearname.si10", "month": 8, "day": 1}, "until": {"yearname": "yearname.si10", "month": 9, "day": 22}, "watch": "morning", "place": "away"}, "(+10 more)"], "traits": {"honesty": 60, "piety": 50, "temper": 55}, "household": {"income_grains": 2700, "expenses_grains": 2160, "savings_grains": 9000, "barley_sila": 9000, "harvest_income_grains": 0}, "seal": {"formula": "servant of Samsu-iluna", "signs": ["sign.n1", {"unlisted": "abisum"}, "(+3 more)"]}, "secrets": [{"id": "abisum_secret", "text": "Merchant, you have sharp ears. While I was away my steward s…", "discover": ["talk", "rumour"], "mark": "invented"}], "weapon": "item.curved_sword", "flight": "stay", "rebel_associate": false, "aims": "Order without expense; fish and barley delivered on time; th…", "knows": [{"fact": "fact_1", "text": "Who sealed \"servant of Rim-Sin\" (from Šumi-kum's list)"}, {"fact": "fact_2", "text": "that the king's order on rebels' property has not come and m…"}, "(+1 more)"], "public": {"appearance": "A heavy man of about fifty-five in a long fringed robe, a Ba…", "bio": "The general, *UGULA MAR.TU*, \"overseer of the Amorites\": the…"}, "mark": "attested", "source": "Published studies of Ur's last years, of Ur in 1740 and of U…", "note": "Name and meaning: Abisum; an Amorite name, meaning uncertain…"}
```
#### places.json
Fields: `id`, `name`, `district`, `letter`, `kind`, `who`, `open`, `closed_on_festivals`, `dress`, `actions`, `sign`, `terms` (50/55), `mark`, `source` (50/55), `note`, `sealed` (1/55), `field` (3/55)
```json
{"id": "place.toll_station", "name": "The King's Toll", "district": "district.karum", "letter": "A", "kind": "office", "who": ["person.ipiq_marduk"], "open": ["dawn", "morning", "(+2 more)"], "closed_on_festivals": false, "dress": 0, "actions": ["talk", "petition", "(+2 more)"], "sign": "balance", "terms": {"standard_weights": true, "fees": {"read": 0}}, "mark": "inferred", "source": "Published studies of Ur in 1740, summarised for the game", "note": "Name: The King's Toll. Who: person.ipiq_marduk (toll officer…"}
```
#### powers.json
Fields: `id`, `name`, `kind`, `spheres`, `places`, `mark`, `source`, `note` (4/14)
```json
{"id": "power.nanna", "name": "Nanna / Sîn", "kind": "god", "spheres": "The moon god, lord of Ur, owner of its greatest temple, fields, flocks and silver; the god of the oath at his gate", "places": ["place.ziggurat_terrace", "place.nanna_great_court", "(+1 more)"], "mark": "attested", "source": "Published studies of Ur in 1740 and of Ur's last years, summarised for the game"}
```
#### remedies.json
Fields: `id`, `name`, `deity`, `kind`, `places`, `cost`, `moments`, `domain`, `words`, `mark`, `source`, `note`, `answers` (3/12)
```json
{"id": "remedy.chapel_offering", "name": "An offering at the chapel", "deity": "power.personal_god", "kind": "personal_offering", "places": ["place.hendursag_chapel", "place.ninshubur_chapel"], "cost": {"grains": 2, "goods": []}, "moments": 2, "domain": "personal_god", "words": "You set a pinch of flour and a few drops of oil on the altar…", "mark": "attested", "source": "Attested chapels; the offering invented; published studies o…", "note": "What it is: Flour and oil left on a corner chapel's altar; w…"}
```
#### rites.json
Fields: `id`, `name`, `deity`, `places`, `closes`, `public`, `mark`, `source`, `note`
```json
{"id": "rite.akitu_harvest", "name": "Akītu of the harvest, for Nanna", "deity": "power.nanna", "places": ["place.ziggurat_terrace", "place.nanna_great_court"], "closes": [], "public": true, "mark": "attested", "source": "Recorded earlier, in the Sumerian festival records as Á.KI.TI ŠE.KIN.KU₅", "note": "Month: I. Day in game (invented): 8"}
```
#### rumours.json
Fields: `id`, `text`, `readings`, `about`, `true` (11/42), `foreshadow`, `from`, `weight`, `heard_at`, `mark`, `source`, `note`
```json
{"id": "rumour.sin_mustal_chains", "text": "Sîn-muštal was taken to Babylon in chains.", "readings": {"pious": "Nanna has punished the oath-breaker.", "practical": "Then his debts belong to the palace now."}, "about": "person.sin_mustal", "true": false, "foreshadow": false, "from": {"yearname": "yearname.si10", "month": 8, "day": 1}, "weight": 2, "heard_at": ["tavern", "well", "(+3 more)"], "mark": "invented", "source": "events.md: unknown — his fate is silent (R1740)", "note": "Status in the record: unknown — his fate is silent (R1740)"}
```
#### scenario.json
```json
{"mark": "invented", "source": "protagonist.md machine data", "note": "Only the tablet of the king is rendered as a tablet spec. The other starting tablets lack the slot values, days and parties a tabl…", "player": {"name": "Nūr-Sîn", "names_allowed": ["Ibni-Amurrum", "Nūr-Amurrum", "(+6 more)"], "name_signs": ["sign.n1", "sign.an", "(+3 more)"], "names_allowed_signs": {"Ibni-Amurrum": ["sign.n1", "sign.an", "(+3 more)"], "Nūr-Amurrum": ["sign.n1", "sign.an", "(+3 more)"], "Iddin-Šamaš": ["sign.n1", "sign.an", "(+2 more)"], "Ibni-Šamaš": ["sign.n1", "sign.an", "(+2 more)"], "Nūr-ilišu": ["sign.n1", {"unlisted": "nūr-ilišu"}], "Šamaš-ēriš": ["sign.n1", "sign.an", "(+2 more)"], "Puzur-Sîn": ["sign.n1", "sign.an", "(+3 more)"], "Awīl-Šamaš": ["sign.n1", "sign.an", "(+2 more)"]}, "names_allowed_meanings": {"Ibni-Amurrum": "Amurrum has created", "Nūr-Amurrum": "Light of Amurrum", "Iddin-Šamaš": "Šamaš has given", "Ibni-Šamaš": "Šamaš has created", "Nūr-ilišu": "Light of his god", "Šamaš-ēriš": "Šamaš has requested", "Puzur-Sîn": "Protection of Sîn", "Awīl-Šamaš": "Man of Šamaš"}, "father": "Nanna-mansum", "seal": {"formula": "servant of Nanna", "signs": ["sign.n1", "sign.an", "(+13 more)"]}, "home": "place.family_house"}, "start": {"district": "district.karum", "place": "place.toll_station", "watch": "dawn", "silver_grains": 5760, "goods": [{"good": "good.tin", "qty": 10}, {"good": "good.textile", "qty": 1}, "(+4 more)"], "donkey": false, "garments": ["item.tunic", "item.shawl"], "roof": 30, "house_store": [{"good": "good.barley", "qty": 60}, {"good": "item.household_figurine", "qty": 1}]}, "known_signs": ["sign.n1", "sign.n2", "(+20 more)"], "tablets": [{"template": "tablet.kings_tablet", "slots": {"holder": "player", "father": "Nanna-mansum", "cargo": "good.tin"}, "date": {"yearname": "yearname.si10", "month": 6, "day": 15}, "holder": "player", "kept": "carried", "envelope": {"present": true, "intact": true}, "condition": "intact", "sealed_by": [{"formula": "servant of Samsu-iluna"}]}], "household": ["person.amat_ninsun"], "standing": {"ward": 0, "merchants": 10, "temple": 0, "garrison": 0}}
```
#### services.json
Fields: `id`, `name`, `kind`, `per`, `price_grains` (22/23), `mark`, `source` (14/23), `note`, `price_sila` (1/23)
```json
{"id": "service.rent_house", "name": "Rent of a whole house", "kind": "house", "per": "month", "price_grains": 18, "mark": "attested", "source": "Farber 2021, Old Babylonian prices across Babylonia", "note": "Rent of a whole house, per year (charged per month: 18); evidence price: 211"}
```
```json
{"id": "service.lodging", "name": "A mat at the Reed Boat for a night", "kind": "lodging", "per": "night", "price_grains": 2, "mark": "invented", "source": "An estimate made for the game; inns are not documented after Ur III; published studies of Ur in 1740, summarised for the game", "note": "A mat at the Reed Boat for a night; evidence price: 2"}
```
#### signs.json
Fields: `id`, `unicode_names`, `translit`, `reading`, `meaning`, `tier`, `order`, `numeral` (15/75), `mark`, `source`, `note`, `fraction` (3/75), `unit` (6/75), `unit_seq` (6/75)
```json
{"id": "sign.n1", "unicode_names": ["CUNEIFORM SIGN DISH"], "translit": "diš / aš", "reading": "—; *ištēn*", "meaning": "one (vertical wedge); also the unit mark before personal names", "tier": 1, "order": 1, "numeral": 1, "mark": "inferred", "source": "Sign names from Unicode 16.0; readings and meanings are the …", "note": "Logogram: —. Where it appears: every number; before men's na…"}
```
```json
{"id": "sign.mush3", "unicode_names": ["CUNEIFORM SIGN MUSH3"], "translit": "inanna", "reading": "ᵈINANNA; *Ištar*", "meaning": "the goddess Inanna/Ištar", "tier": 6, "order": 9, "mark": "inferred", "source": "Sign names from Unicode 16.0; readings and meanings are the …", "note": "Logogram: ᵈINANNA. Where it appears: Inanna temple; names wi…"}
```
#### spots.json
Fields: `id`, `district`, `x`, `y`, `what`
```json
{"id": "spot.karum.quay_road_north", "district": "district.karum", "x": 6, "y": 2, "what": "The Quay Road by the north end; boat-owners' houses"}
```
```json
{"id": "spot.precinct.inanna_lane", "district": "district.precinct", "x": 22, "y": 25, "what": "The lane by the Inanna temple's door"}
```
#### tablet_templates.json
Fields: `id`, `kind`, `loan_type` (5/16), `slots`, `lines`, `mark`, `source`, `note`, `text_defaults` (8/16)
```json
{"id": "tablet.silver_loan", "kind": "loan", "loan_type": "hubullum", "slots": {"amount": "sum_silver", "party_a": "person", "party_b": "person", "father_b": "text", "due_month": "month", "witness_n": "person", "witness_father_n": "text"}, "lines": [{"side": "obverse", "translit": "{amount} KÙ.BABBAR", "signs": ["{amount}", "sign.ku3", "(+1 more)"], "translation": "{amount} of silver", "fact": "sum"}, {"side": "obverse", "translit": "i-na NA₄ ᵈŠEŠ.KI", "signs": [{"unlisted": "i-na"}, {"unlisted": "NA₄"}, "(+3 more)"], "translation": "by the weight of Nanna", "fact": "clause"}, "(+9 more)"], "mark": "attested", "source": "tablets.md: attested type and terms (R1740, R1738; ARCHIBAB 4 pp. 222, 375, 383, 388); wording composed for the game", "note": "Silver loan with interest (*hubullum*). Use: A loan of silver at interest, to be weighed back in a set month. Interest: 20% (one f…"}
```
#### townspeople.json
Fields: `id`, `name`, `name_signs`, `father`, `sex`, `class`, `role`, `home`, `faction`, `leader`, `schedule`, `schedule_overrides`, `traits`, `household`, `seal`, `secrets`, `weapon`, `flight`, `rebel_associate`, `aims`, `knows`, `public`, `mark`, `source` (125/167), `meaning`, `age`, `title`, `district`, `looks`, `voice`, `ties`, `drawn`, `at_end`, `beats`, `note`
```json
{"id": "person.ilum_malik", "name": "Ilum-mālik", "name_signs": ["sign.n1", {"unlisted": "ilum-mālik"}], "father": null, "sex": "m", "class": "mushkenum", "role": "fisherman", "home": "place.fishermans_hut", "faction": "temple", "leader": false, "schedule": {"dawn": "place.fish_landing", "morning": "place.fish_landing", "midday": "spot.karum.net_yard", "afternoon": "away", "evening": "spot.fields.east_grove", "night": "home"}, "schedule_overrides": [{"days": [3], "watch": "afternoon", "place": "place.ganunmah"}], "traits": {"honesty": 50, "piety": 50, "temper": 50}, "household": {"income_grains": 0, "expenses_grains": 0, "savings_grains": 540, "barley_sila": 300, "harvest_income_grains": 0}, "seal": null, "secrets": [{"id": "ilum_malik_secret", "text": "It is he who poles his father's second boat at night for men…", "discover": [], "mark": "invented"}], "weapon": null, "flight": "stay", "rebel_associate": false, "aims": "His seal taken off his father's debt; to keep the orchard; t…", "knows": [{"fact": "fact_1", "text": "The god's fishermen bring their share to the Ganunmah on day…"}, {"fact": "fact_2", "text": "Abisum's fisher-soldiers camp at the second bend of the mars…"}, "(+1 more)"], "public": {"appearance": "Lean and long-armed, a loincloth of reed-yellow and a brown …", "bio": "ŠU.HA₆, fisherman of Nanna: owes the temple a share of every…"}, "mark": "attested", "source": "Published studies of the people of Ur known from their table…", "meaning": "the god is counsellor", "age": 28}
```
#### year_names.json
Fields: `id`, `king`, `year`, `si_equivalent`, `rebel`, `text`, `signs`, `mark`, `source`, `note`
```json
{"id": "yearname.si10", "king": "samsu_iluna", "year": 10, "si_equivalent": {"year": 10, "month_from": 1}, "rebel": false, "text": "Year in which Samsu-iluna the king smote with weapons the troops of Idamaraṣ (variant: Eshnunna), Emutbal, Uruk and Isin", "signs": [{"unlisted": "sa-am-su-i-lu-na"}, "sign.lugal"], "mark": "attested", "source": "The Cuneiform Digital Library Initiative, Samsu-iluna year n…", "note": "Formula: \"Year in which Samsu-iluna the king smote with weap…"}
```

## 2. Districts and maps
Each district: `map` = 28 strings of 40 characters, `map[y][x]`, x right (east), y down (south, so north is y=0). `places` = letter -> place id; `exits` = `{digit, at:[x,y], to, to_digit}`. A place's position is where its letter stands on the map; places.json has no x/y. A building place's letter is the court/room tile just inside its door, and the `+` door is orthogonally adjacent. 253 `spots` do have explicit `x`,`y` and a `what`.

Legend (`legend.json`, char -> tile, walk):
`#` wall (no), `%` rampart (slow), `:` rubble (slow), `.` street (yes), `,` alley (yes), `=` house_wall (no), `+` door (yes), `_` courtyard (yes), `-` roof (inside), `~` water (no), `&` quay (yes), `]` bridge (yes), `"` field (slow), `^` palm (yes), `;` reed (slow), `*` shrine (no), `$` temple_wall (no), `'` temple_court (yes), `!` stela (no), `0` well (beside), `@` oven (no), `[` stall (beside), ` ` open (yes). Letters A-K are places, digits 1-4 exits.

### Adjacency (each link is two-way)
karum 1 <-> rampart 1 (bridge to the great gate); karum 2 <-> fields 1 (canal bank path); rampart 2 <-> old_quarter 1 (gate road / street of Amurrum); rampart 3 <-> fields 2 (towpath); old_quarter 2 <-> clergy_quarter 1; old_quarter 3 <-> precinct 2; old_quarter 4 <-> fields 3; clergy_quarter 2 <-> precinct 1.

### Can it seed a 3D plan? Yes, with patches
Abutting exits gives this non-overlapping layout (tile offsets of each map's top-left; computed):
| District | offset x,y (tiles) |
|---|---|
| old_quarter | 0, 0 |
| rampart | 40, 0 |
| karum | 80, -1 |
| clergy_quarter | -40, 0 |
| precinct | -4, -28 |
| fields | 3, 28 |

Whole extent x -40..119, y -28..55 = 160 x 84 tiles = about 440 x 230 m at 2.75 m/tile. Five links meet exactly. Three do not and need a connecting path, because the maps cannot all agree in one plane:
- clergy exit 2 (world -10,0) to precinct exit 1 (world -4,-14): about 6 tiles E, 14 N.
- rampart exit 3 (world 73,27) to fields exit 2 (world 42,39): about 31 tiles W, 12 S.
- karum exit 2 (world 86,26) to fields exit 1 (world 42,48): about 44 tiles W, 22 S.

Gaps to fill **[suggestion]**: NW corner, NE of the precinct, SW and SE corners. The real city was a walled oval about 1,200 x 800 m (codex.city_oval); v1 shows only a composite of it. Fill the rest with generated housing, and keep the oval wall and moat around it.

Real dimensions in the codex, useful where tiles are too small: ziggurat base 62.5 x 43 m (map mass is 13 x 8 tiles, about 36 x 22 m, so enlarge it); its 1740 height, finish and shrine are unknown ("21 to 30 metres often given are guesses"); the great staircase in modern photos is a 1980s restoration; Gipar about 79 x 76 m; Ganunmah about 57 m square; rampart 25-34 m wide (map: 9 tiles, matches); lanes 2.5-3 m wide; ordinary houses 40-72 sq m of floor; house of Sin-nada 236 sq m; one or two storeys is debated (codex.storeys). Old core stands metres higher than the southern quarter, so south is downhill. Compass placement is itself inferred/invented (docs/world/districts.md).

### district.karum — The Quay (attested; outside the wall per `outer`)
```
~~~~;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;
~~~~;...=========== .==========,;;;;;;;;
~~~~&...=---------= .=--------=,===;===;
~~~~&...+B--____--= .=---____-=,=-=;=-=;
~~~~&...=---____--= .+G--____-=,=+=;=+=;
~~~~&...=---------= .=--------=,,,K,,,,,
~~~~&...=========== .==========,===;===;
~~~~&...            .          ,=-=;=-=;
~~~~&...============.==========,=+=;=+=;
~~~~&...=----==@---=.+D-------=,        
~~~~&...+A---==--C-=.=--------=,        
~~~~&...=========+==.==========,        
1]]]&...............................    
~~~~&...............................0   
~~~~&...[..[^^==+===^^===+=====^^^^^^^^^
~~~~&...[..[^^=-H--=^^=--I----=^^^^^^^^^
~~~~E...[..[^^=----=^^=-______=^^^^^^^^^
~~~~&...[..[^^=----=^^=-______=^^^^^^^^^
~~~~&...[F.[^^=----=^^=-______=^^^^^^^^^
~~~~&...[..[^^======^^=========^^^^^^^^^
~~~~&...[..[^^^^^^^^^^^^^^^^^^^^^^^^^^^^
~~~~&...[..[^^^^^^^^^^^^^^^^^^^^^^^^^^^^
~~~~&,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,;;;
~~~~&...^^^^"""""""""""^^^^^^^^^^^^^^;;;
~~~~J...^^^^"""""""""""^^^^^^^^^^^^^^;;;
~~~~&...^^^^"""""""""""^^^^^^^^^^^^^^;;;
~~~~;...^^^^"""""""""""^^^^^^^^^^^^^^;;;
~~~~;.2.^^^^^^^^^^^^^^^^^^^^^^^^^^^^^;;;
```
| Letter | id | Name | kind | mark | x,y | stitched x,y | open |
|---|---|---|---|---|---|---|---|
| A | place.toll_station | The King's Toll | office | inferred | 9,10 | 89,9 | dawn, morning, midday, afternoon |
| B | place.merchants_assembly | The House of the Quay | office | attested | 9,3 | 89,2 | morning, midday, afternoon |
| C | place.tavern_reed_boat | The Reed Boat | tavern | invented | 17,10 | 97,9 | afternoon, evening, night |
| D | place.house_of_sin_remeni_rival | House of Sîn-rēmēni | house | invented | 22,9 | 102,8 | morning, midday, afternoon |
| E | place.boat_landing | The Landing Steps | landing | attested | 4,16 | 84,15 | dawn, morning, midday, afternoon, evening |
| F | place.quay_market | The Quay Booths | market | inferred | 9,18 | 89,17 | dawn, morning, midday, afternoon |
| G | place.house_of_sin_mustal | The Sealed House | house | attested | 22,4 | 102,3 | never |
| H | place.quay_storehouse | The Storehouse of the Quay | storehouse | invented | 16,15 | 96,14 | dawn, morning, midday, afternoon, evening |
| I | place.donkey_yard | The Donkey Yard | yard | attested | 25,15 | 105,14 | dawn, morning, midday, afternoon |
| J | place.fish_landing | The Fish Steps | landing | attested | 4,24 | 84,23 | dawn, morning |
| K | place.uruk_huts | The Uruk Huts | yard | inferred | 34,5 | 114,4 | dawn, morning, midday, afternoon, evening, night |

### district.rampart — The Broken Wall (attested; inside the wall per `outer`)
```
===========.==         %%%%#%%%% .;;~~~~
=---------=.==$$$$$$$$$%%%%#%%%% .;;~~~~
=---------=.==$'''''*'$%%%%#%%%% .;;~~~~
=---------=.==$''E''''$%%%%:%%%% .;;~~~~
====+======.==$$$+$$$$$%%%%:%%%% .;;~~~~
,,,,,,,,,,,.,,,,,,,,,,,%%%%#%%%% .;;~~~~
===========.===========%%%%#%%%% .;;~~~~
=----=----=.=-------===%######%% .;;~~~~
=----=----=.=---D---===%#----#%% .;;~~~~
=----=----=.====+======%#-B--#%% .;;~~~~
===+===+===..........0.%##+###%% .;;~~~~
2.....................H.............]]]1
...........................A........]]]~
==+=====+==............%::::::%% .;;~~~~
=----=____=............%::::::%% .;;~~~~
=----=____=.=========::%::G:::%% .;;~~~~
=----=____=.=_____@_=::%::::::%% .;;~~~~
===========.+C______=::%::::::%% .;;~~~~
,,,,,,,,,,,.=_____@_=::%%%%#%%%% .;;~~~~
====+======.=========::%%%%#%%%% .;;~~~~
=---------=.,,,,,,,,,,,%%%%#%%%% .;;~~~~
=---------=.====+=====$$$$+$$$$$ .;;~~~~
=---------=.=--------=$'''F''''$ .;;~~~~
===========.=--------=$''''''*'$ .;;~~~~
,,,,,,,,,,,.=--------=$''''''''$ .;;~~~~
=====+=====.=--------=$$$$$$$$$$ .;;~~~~
=---------=.=--------=%%%%%:%%%% .;;~~~~
===========.==========%%%%%:%%%% 3;;~~~~
```
| Letter | id | Name | kind | mark | x,y | stitched x,y | open |
|---|---|---|---|---|---|---|---|
| A | place.great_gate | The Great Gate | ruin | attested | 27,12 | 67,12 | dawn, morning, midday, afternoon, evening, night |
| B | place.gate_tower_post | The Tower Post | office | inferred | 26,9 | 66,9 | dawn, morning, midday, afternoon, evening, night |
| C | place.masons_yard | The Mason's Yard | yard | attested | 13,17 | 53,17 | dawn, morning, midday, afternoon |
| D | place.gatekeepers_house | House of the Gatekeeper | house | invented | 16,8 | 56,8 | evening |
| E | place.ningishzida_temple | Temple of Ningišzida | temple | attested | 17,3 | 57,3 | morning, midday |
| F | place.enki_temple | Temple of Enki | temple | attested | 26,22 | 66,22 | dawn, morning, midday |
| G | place.south_tower_rubble | The Brick Heap | ruin | inferred | 26,15 | 66,15 | dawn, morning, midday, afternoon, evening, night |
| H | place.gate_well | The Gate Well | well | attested | 22,11 | 62,11 | dawn, morning, midday, afternoon, evening, night |

### district.old_quarter — The Old Quarter (attested; inside the wall per `outer`)
```
==================3=====================
===============--=.================----=
===----------==--=.==----==----@-==----=
===--______--==--=.==----==------==----=
===--______--==--=.==-I--==--G---==----=
===----------==--=.===+======+======+===
===---H------==--=.,,,,,,,,,,,,,,,,,,,==
======+========+==.================+====
2..................=----==-----==------=
====+====+========.=C-*-==-----==------=
=------==--=======.=+=======+===========
=------==--=======.....................1
============.!.....====+========+=====+=
==,,,,,,,,,,.......==--B---===--J---==-=
====+====+==...0...==-____-===------==-=
=------==--===+===.==-____-===------==-=
=------==--===D*==.==------===------==-=
==================.=====================
=,,,,...................................
===+========+=====.====+=====,===+====+=
=------===--E--===.==--A----=,=--K--==-=
=------===@----===.==-_____-=,=-----==-=
==================.==-_____-=,=-----==-=
=====[[[[[[[[[[[[=.==-_____-=,==========
=====,,,,,F,,,,,,,.==-------=,==========
=====[[[[[[[[[[[[=.==========,+--------=
==================.==========,=--------=
==================4=====================
```
| Letter | id | Name | kind | mark | x,y | stitched x,y | open |
|---|---|---|---|---|---|---|---|
| A | place.family_house | Your Father's House | house | invented | 23,20 | 23,20 | dawn, morning, midday, afternoon, evening, night |
| B | place.house_of_ili_ippalsam | House of Ili-ippalsam | house | attested | 23,13 | 23,13 | morning, midday, afternoon |
| C | place.hendursag_chapel | Chapel of Hendursag | chapel | attested | 20,9 | 20,9 | dawn, morning, midday, afternoon, evening |
| D | place.ninshubur_chapel | Chapel of Ninšubur at the Five Ways | chapel | attested | 14,16 | 14,16 | dawn, morning, midday, afternoon, evening |
| E | place.cook_shop | The Cook-Shop | shop | attested | 12,20 | 12,20 | morning, midday, afternoon, evening |
| F | place.lane_of_booths | The Lane of the Booths | market | attested | 10,24 | 10,24 | morning, midday, afternoon |
| G | place.coppersmith | The Coppersmith's | workshop | attested | 29,4 | 29,4 | morning, midday, afternoon |
| H | place.house_of_abisum | House of the General | house | attested | 6,6 | 6,6 | morning |
| I | place.school_house | The House of Tablets | house | attested | 22,4 | 22,4 | morning, midday |
| J | place.grain_merchant | The Grain Merchant's | shop | attested | 32,13 | 32,13 | dawn, morning, midday, afternoon |
| K | place.widows_house | House of Lamassāni | house | invented | 33,20 | 33,20 | morning, midday, afternoon, evening |

### district.clergy_quarter — The Priests' Quarter (attested; inside the wall per `outer`)
```
==============================2=========
=----------===================.=-------=
=-________-==---------==-----=.=-_____-=
=-________-==-_______-==-----=.=-_____-=
=-________-==-_______-==-----=.=-_____-=
=----------==---------==-----=.=-_____-=
=====+=======---A-----==--B--=.=-------=
==.......=======+=========+===.====+====
.......................................1
==..0....======+=========+====.===+=====
==.....G.====--C----==-------=.=--D--===
=====+=======-_____-==-_____-=.=-----===
=--------====-_____-==-_____-=.=-----===
=-______-====-------==-------=.=========
=-______-=====================.=========
=-______-=====================.=========
=--------====----------------=.=------==
========================+=====.+F-----==
=====,,,,,,,,,,,,,,,,,,,,,,,,,,=------==
=====+=======+=======+=====+==.=-____-==
=--------==------==--E---==--=.=-____-==
=-______-==------==------==--=.=========
=-______-==------==------==--=.=========
=-______-=====================.=-------=
=-______-=====================.+-_____-=
=-______-==------------------+.=-_____-=
=--------==------------------=.=-------=
==============================.=========
```
| Letter | id | Name | kind | mark | x,y | stitched x,y | open |
|---|---|---|---|---|---|---|---|
| A | place.purification_priests_house | House of the Purifiers | house | attested | 16,6 | -24,6 | morning, midday |
| B | place.house_of_shamash_nasir | House of the Chief of Stores | house | attested | 26,6 | -14,6 | morning |
| C | place.house_of_e_igidubi_isilim | House of E-igidubi-isilim | house | attested | 15,10 | -25,10 | dawn, evening |
| D | place.diviners_house | House of the Diviner | house | invented | 34,10 | -6,10 | dawn, morning |
| E | place.house_of_iddin_ningal | House of Iddin-Ningal | house | attested | 21,20 | -19,20 | midday, evening |
| F | place.house_of_ibbi_ilabrat | House of the Chief Mason | house | attested | 32,17 | -8,17 | evening |
| G | place.little_square | The Little Square | well | invented | 7,10 | -33,10 | dawn, morning, midday, afternoon, evening, night |

### district.precinct — The Precinct of Nanna (attested; inside the wall per `outer`)
```
''$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$$
''$'''''''''''''''''''''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$'''!''!''!''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''*'''''$
''$'''''$$$$$$$$$$$$$'''''$''''''''''''$
''$'''''$$$$$$$$$$$$$'''''$''''''J'''''$
''$'''''''''''''''''''''''$''''''''''''$
''$'''''''''''''''''''''''$''''''''''''$
''$'''''''''''''A'''''''''$''''''''''''$
''$$$$$$$$$$$$$$+$$$$$$$$$$''''''''''''$
1...............C.....B.................
'''''''''''''''''''''..$$$$+$$$$$$$$$$$$
'$$$$$$+$$$$$''''''''..$'''E''''''''''$$
'$'''''G''''$$$$+$$$$..$'''''''!''*'''$$
'$''''''''''$$''H'''$..$'''''''''0''''$$
'$''''''''''$$''''''$..$''''''''''''''$$
'$''''''''''$$''''*'$..$$$$+$$$$$$$+$$$$
'$''''''''''$$''''''$..$$''D'''$$__F__$$
'$''''''''''$$$$$$$$$..$$''''''$$_____$$
'$$$$$$$$$$$$''''''''..$$''''''$$_____$$
'''''''''''''$$$$$$$$..$$''''*'$$_____$$
'''''''''''''$'''''I+..$$''''''$$_____$$
'''''''''''''$$$$$$$$..$$$$$$$$$$$$$$$$$
'''''''''''''''''''''.2''''''''''''''''$
```
| Letter | id | Name | kind | mark | x,y | stitched x,y | open |
|---|---|---|---|---|---|---|---|
| A | place.ziggurat_terrace | The Terrace of the Etemenniguru | temple | attested | 16,12 | 12,-16 | dawn, morning, midday |
| B | place.dublamah | The Dublamah | court | attested | 22,14 | 18,-14 | dawn, morning, midday, afternoon |
| C | place.gate_of_nanna | The Gate of Nanna | court | attested | 16,14 | 12,-14 | dawn, morning, midday, afternoon |
| D | place.ningal_temple | Temple of Ningal | temple | attested | 27,21 | 23,-7 | morning, midday, afternoon |
| E | place.gipar_court_c7 | The Stela Court of the Gipar | temple | attested | 27,16 | 23,-12 | morning, midday, afternoon |
| F | place.en_cemetery | The Burial Ground of the En-priestesses | temple | attested | 35,21 | 31,-7 | never |
| G | place.ganunmah | The Ganunmah | storehouse | attested | 7,17 | 3,-11 | morning, midday, afternoon |
| H | place.ningublaga_temple | Temple of Ningublaga | court | attested | 16,18 | 12,-10 | dawn, morning, midday, afternoon |
| I | place.inanna_temple | Temple of Inanna | temple | attested | 19,25 | 15,-3 | morning, midday, afternoon |
| J | place.nanna_great_court | The Great Court of Nanna | temple | attested | 33,9 | 29,-19 | dawn, morning, midday, afternoon |

### district.fields — The Fields and Groves (attested; outside the wall per `outer`)
```
 ============  3 ============ ========= 
 =----------= .. =----------= =-------= 
 =--______--= .. =--______--= =-_____-= 
 =--______--= .. =--______--= =-_____-= 
 =----A-----= .. =----B-----= =-------= 
 =====+====== .. =====+====== ====+==== 
........................................
........................................
%%%%%%%%%%%%%%:::%%%%%%%%%%%%%%%%%%%%%%%
::::::::::::::::::::::::::::::::::::::::
%%%%%%%%%%%%%%:::%%%%%%%%%%%%%%%%%%%%%%%
.......................................2
^^^^^^^^^^^^^""","""""_______"^^^^^^^^^^
^^^^^^^^^^^^^""","""""___D___"^^^^^^^^^^
^^^^^^C^^^^^^""","""""_______"^^^^^^^^^^
^^^^^^^^^^^^^""","""""_______"^^^^^^^^^^
^^^^^^^^^^^^^""","....."""""""^^^^^^^^^^
^^^^^^^^^^^^^""","..E.."""""""^^^^^^^^^^
~~~~~~~~~~~~~~~~]~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~~~~~~~~~~]~~~~~~~~~~~~~~~~~~~~~~~
,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,1
"""""""""""""""",;;;;;;;;;;;;;===+====^^
"""""""""""""""",;;;;;;;,;;;;;=__H___=^^
"""""""G"""""""",;;;;;==+==;;;=______=^^
"""""""""""""""",;;;;;=-F-=;;;=______=^^
"""""""""""""""",;;;;;=====;;;========^^
"""""""""""""""",;;;;;;;;;;;;;^^^^^^^^^^
"""""""""""""""",;;;;;;;;;;;;;^^^^^^^^^^
```
| Letter | id | Name | kind | mark | x,y | stitched x,y | open |
|---|---|---|---|---|---|---|---|
| A | place.villa_of_balmunamhe | House of Balmunamhe | house | attested | 6,4 | 9,32 | morning, midday, afternoon |
| B | place.shut_villa | The Shut House | house | invented | 22,4 | 25,32 | dawn, morning, midday, afternoon, evening, night |
| C | place.temple_date_grove | The Grove of Nanna | field | attested | 6,14 | 9,42 | dawn, morning, midday, afternoon |
| D | place.threshing_floor | The Threshing Floor | field | inferred | 25,13 | 28,41 | dawn, morning, midday, afternoon |
| E | place.canal_sluice | The Sluice | field | attested | 20,17 | 23,45 | dawn, morning, midday, afternoon, evening, night |
| F | place.fishermans_hut | Ubar-Ninazu's Hut | house | attested | 24,24 | 27,52 | dawn, evening |
| G | place.sesame_field | The Sesame Field | field | attested | 7,23 | 10,51 | dawn, morning, midday, afternoon |
| H | place.sheepfold | The Fold | yard | attested | 33,22 | 36,50 | dawn, evening |

## 3. Protagonist (docs/world/protagonist.md, scenario.json; all invented)
**Nur-Sin** ("Light of Sin"; written Nūr-Sîn), son of Nanna-mansum; man, about 32, awilum, merchant. 8 alternative names in `scenario.player.names_allowed`. He left in month XI of Samsu-iluna 7 with the family capital (20 shekels plus textiles, placed in partnership with Sîn-rēmēni), traded to Aššur and the Habur, was cut off by the revolt, and lands by boat from Sippar at dawn on day 1, month VIII, Si 10 (Oct-Nov 1740).
- **Opening:** toll station at the quay. Ipiq-Marduk and two soldiers take a 36-grain toll on the tin. Across the canal men pull bricks off the gate tower. The old housekeeper Amat-Ninsun waits at the end of the bridge. He does not know his mother died in the revolt.
- **House:** `place.family_house`, old quarter (23,20): blank front, porter's lobby, paved court with drain, kitchen with beehive oven, stair to the roof, long main room, brick family vault beneath it (grandparents, father, mother; two infants in bowls). The roof sags (`roof: 30`).
- **Starts with:** 5,760 grains (32 shekels), 10 minas tin, 1 woollen cloth, carnelian beads, copper knife, sleeping mat, sandals, tunic, shawl; at home 60 sila barley and a household god. No donkey. Seal "servant of Nanna". Standing: merchants 10, ward/temple/garrison 0.
- **Main threads:** recover the capital from Sîn-rēmēni (`job.partnership_dissolved`; the proof tablet is at the Hendursag chapel), redeem the family tablets from Ili-ippalsam (216 grains), old debts possibly voided by the 1742 edict.

## 4. People
### Principals (46; people.json)
Shape: `id,name,name_signs,father,sex,class,role,title,home,faction,leader,schedule{dawn..night},schedule_overrides[],traits{honesty,piety,temper},household{},seal,secrets[],weapon,flight,rebel_associate,aims,knows[],public{appearance,bio},mark`. **No `looks`**; v1 derives their figure from role (below). `aims`, `secrets`, `knows` are hidden from the v1 player.
| id | Name | sex/class | Title (role) | Home | Faction | Weapon | Mark | Bio | Aim (hidden) |
|---|---|---|---|---|---|---|---|---|---|
| person.abisum | Abisum | m/awilum | the general (general) | place.house_of_abisum | garrison | item.curved_sword | attested | The general, *UGULA MAR.TU*, "overseer of the Amorites": the king's commander at Ur, with soldiers in the city and fisher-soldiers out in the marshes. | Order without expense; fish and barley delivered on time; the wall finished down before the king asks; no rebel left in an office he could be blamed f… |
| person.marduk_lamassasu | Marduk-lamassašu | m/awilum | colonel (soldier) | place.house_of_abisum | garrison | item.curved_sword | invented | One of the general's two colonels. He keeps the post in the gate tower and drives the gangs pulling down the wall. | A house and a field at Ur to retire to; specifically the shut villa in the fields |
| person.rish_shamash | Rīš-Šamaš | m/mushkenum | soldier (soldier) | place.gate_tower_post | garrison | item.axe | invented | A soldier of the garrison. Every dawn he checks the seal on Sîn-muštal's shut door, and he walks behind the toll officer. | Pay that is late; a wife; to go home to Kiš |
| person.shumi_kum | Šumi-kum | m/awilum | the Babylonian tenant (scribe) | place.house_of_ili_ippalsam | garrison | item.copper_knife | attested | A Babylonian scribe in the general's service, who keeps the general's lists. He rents Ili-ippalsam's house. | To finish his list and go home to Babylon; a quiet landlord |
| person.ipiq_marduk | Ipiq-Marduk | m/awilum | toll officer and tax collector (toll_inspector) | place.toll_station | garrison | item.club | invented | The king's toll officer at the quay. He takes the toll on every boat, checks each man's tablet of the king, and collects the palace's arrears from the merchants. | To send to Babylon what the palace expects and keep a little; to find Sîn-muštal's accounts, because the palace holds his arrears against the kārum |
| person.ili_ippalsam | Ili-ippalsam | m/awilum | the small lender (lender) | place.house_of_ili_ippalsam | ward | item.copper_knife | attested | Son of Enlil-issu. He lets houses and lends small sums, often of the temple's silver. | To be repaid the shekel loans he made in the rebel year before anyone asks whether such tablets hold; to keep on good terms with whoever rules |
| person.eriba_sin | Erība-Sîn | m/awilum | overseer of the ward (ward_overseer) | place.lane_of_booths | ward | item.club | attested | The *wakil bābtim*, overseer of the ward of the old quarter. He calls out the corvée and speaks for the ward to the mayor. | The ward's corvée quota met without trouble; to know who has come back and who has not, so the ward's obligations are shared |
| person.ibbi_ilabrat | Ibbi-Ilabrat | m/awilum | the chief mason (mason) | place.house_of_ibbi_ilabrat | ward | item.club | attested | *UGULA ŠITIM*, the chief mason. He runs the pulling-down of the wall, the city's repairs and the building corvée. | Labour he is owed; respect from younger men; that the city remember his mother sold a room so he could learn the trade |
| person.sin_liwwir | Sîn-liwwir | m/mushkenum | corvée debtor (labourer) | place.masons_yard | ward | item.copper_knife | attested | A carrier and day labourer. He and two other men owe a stretch of corvée at Karra-Utu that nobody has done. | His son back from pledge; not to be sent to Karra-Utu |
| person.iddin_ningal | Iddin-Ningal | m/awilum | the landlord (landlord) | place.lane_of_booths | ward | - | attested | Owner of a house in the priests' quarter, which he lets to the priest Urdu. | His rent; to sell the house before prices fall |
| person.ishtar_ili | Ištar-ili | m/mushkenum | tenant farmer (farmer) | place.villa_of_balmunamhe | ward | item.club | attested | A tenant farmer who works Balmunamhe's two oxen on a field of sesame. | His share of the sesame; a plough-ox of his own |
| person.ubar_ninazu | Ubar-Ninazu | m/mushkenum | marsh fisherman (fisherman) | place.fishermans_hut | none | item.copper_knife | attested | A fisherman from the edge of the marsh. He owes the temple stores fish. | To be left alone; the fish debt forgotten; his daughter married to someone in the city |
| person.alitum | Ālītum | f/awilum | mother who sold a prebend (widow) | place.little_square | ward | - | attested | Widow of a sweeper of Nanna's temple. Under the rebel, she and her son sold the family's sweeper's share of the temple's bread. | The prebend back "according to the king's decree" |
| person.e_igidubi_isilim | E-igidubi-isilim | m/awilum | purification priest (priest) | place.house_of_e_igidubi_isilim | temple | - | attested | An *abriqqum*, a purification priest. He lends a little, and is often called as a witness. | To be repaid by Abisum's man; to die with the purification rites properly done by his sons |
| person.enamtisud | Enamtisud | m/awilum | head of the purifiers' house (priest) | place.purification_priests_house | temple | - | attested | Eldest living son of the purification priest Ku-Ningal, and head of the house of priests and scribes in Quiet Street. | His grandson trained, the house's tablets kept, the house's name kept clean of the rebel |
| person.shamash_nasir | Šamaš-nāṣir | m/awilum | chief of the temple stores (temple_official) | place.house_of_shamash_nasir | temple | - | attested | The *kišibgallum*, chief of Nanna's temple stores. He gives out and takes in the god's goods, and chases the temple's small debts. | The fish Ubar-Ninazu owes; his books to look clean when the Babylonians audit them |
| person.sin_mudammiq | Sîn-mudammiq | m/mushkenum | courier and agent (collector) | place.house_of_shamash_nasir | temple | item.club | attested | Šamaš-nāṣir's man, who collects what is owed to the temple stores. | A share of what he collects; to be made a clerk |
| person.annum_pi_sin | Annum-pî-Sîn | m/awilum | finance chief of Nanna (temple_official) | place.ganunmah | temple | - | attested | The *šandabakkum*, who keeps the accounts of Nanna's temple. | To keep the land he bought on 9/XII of the rebel year; to keep his office |
| person.ilsu_ibbisu | Ilšu-ibbišu | m/awilum | steward of Nanna (temple_official) | place.purification_priests_house | temple | - | attested | Steward and *gudapsûm* priest of Nanna, holding both of his father's offices. | His brother Sîn-ibbišu kept out of trouble; the Babylonians to see the temple as loyal |
| person.sin_ibbisu | Sîn-ibbišu | m/awilum | the man of three seals (temple_official) | place.ganunmah | temple | - | attested | Receiver at Nanna's storehouse; he seals the receipts for what goes out of the Ganunmah. | A new seal reading "servant of Samsu-iluna", cut before anyone asks for his old one |
| person.zikir_ilisu | Zikir-ilišu | m/awilum | field manager (temple_official) | place.house_of_e_igidubi_isilim | temple | item.copper_knife | attested | A *gudapsûm* of Nanna who farms the temple's fields. | Hands for the date harvest and the barley harvest; oxen |
| person.sin_semi | Sîn-šēmi | m/awilum | the zabardabbum (temple_official) | place.ganunmah | temple | - | attested | The *zabardabbum*, a senior temple official, called to Babylon over the temple's arrears. | Not to go to Babylon; to keep the anointer's prebend he bought |
| person.urdu | Urdu | m/awilum | priest and tenant (priest) | place.house_of_iddin_ningal | temple | - | attested | A *gudapsûm* priest of Nanna, who rents Iddin-Ningal's house. | A lower rent; to rent the spare rooms to Uruk people for silver |
| person.apil_ashnan | Apil-Ašnan | m/awilum | buyer of a prebend (priest) | place.house_of_iddin_ningal | temple | item.copper_knife | attested | Son of Lu-dingira. Under the rebel he bought a sweeper's share of Nanna's bread, and a piece of bare orchard land soon after. | Title confirmed by a Babylonian judge; Ālītum to stop telling people he cheated her |
| person.sinni | Sinni | m/awilum | sharer in the god's journey (priest) | place.ningal_temple | temple | - | attested | Holds a porter's share of the duties in Ningal's temple. | A bigger share of the journey; a wife from a priestly family |
| person.ba_amu | Ba'amu | m/awilum | partner in the god's journey (priest) | place.inanna_temple | temple | - | attested | Holds a share in the temple's duties, and leases out the income of "the journey of a divine symbol". | Silver for his share; a merchant to finance the journey |
| person.eridu_liwwir | Eridu-liwwir | m/awilum | priest of Enki (priest) | place.enki_temple | temple | - | attested | An *išippum*, purification priest of Enki in the temple on the rampart, and keeper of the songs of Eridu. | The Enki temple spared from the demolition; the rites of Eridu kept |
| person.balmunamhe | Balmunamhe | m/awilum | ox-owner (merchant) | place.villa_of_balmunamhe | merchants | item.curved_sword | attested | Landowner, owner of oxen and sheep, and merchant: the richest man left in the southern quarter. | To be named chief of merchants by the Babylonians; Sîn-rēmēni to fail |
| person.sin_mustal | Sîn-muštal | m/awilum | the chief of merchants who is not there (merchant) | place.house_of_sin_mustal | merchants | - | attested | Once chief of the merchants of Ur, then the rebel's governor of Larsa. Now he is gone, and his house stands sealed. |  |
| person.sin_remeni | Sîn-rēmēni | m/awilum | the rival merchant (merchant) | place.house_of_sin_remeni_rival | merchants | item.copper_knife | attested | Merchant and lender at the quay; once a chief-of-five under Sîn-muštal, and your father's partner. | To be chief of merchants; Sîn-muštal's debtors as his own; the protagonist's partnership capital never repaid |
| person.iddin_amurrum | Iddin-Amurrum | m/awilum | grain merchant (merchant) | place.grain_merchant | merchants | item.club | attested | A grain merchant of the old quarter who lends barley. He holds a boy as a pledge for his father's debt. | Barley bought cheap at harvest and sold dear in winter; the pledge to keep working |
| person.beltani | Bēltāni | f/mushkenum | tavern-keeper (tavern_keeper) | place.tavern_reed_boat | none | item.copper_knife | invented | The *sābītum* who keeps the Reed Boat tavern at the quay. | Debts paid in barley at harvest; no soldiers making trouble; her cousin's boat past the toll |
| person.ummi_tabat | Ummī-ṭābat | f/mushkenum | cook-shop keeper (baker) | place.cook_shop | ward | item.copper_knife | invented | Keeps the cook-shop with the serving hatch. | Customers who pay; her nephew kept out of the soldiers' sight |
| person.ili_turam | Ilī-tūram | m/mushkenum | coppersmith (smith) | place.coppersmith | ward | item.axe | invented | Coppersmith: he makes and mends tools, pins and blades, and adjusts weights. | Tin; payment in silver, not promises |
| person.awil_ilim | Awīl-ilim | m/awilum | scribe-teacher (scribe) | place.school_house | ward | - | invented | Keeps a small school in his house, and writes letters and contracts for a fee. | Pupils who pay; to be scribe to the Babylonians |
| person.silli_shamash | Ṣilli-Šamaš | m/awilum | diviner (diviner) | place.diviners_house | temple | - | invented | A *bārûm*, diviner: he reads a lamb's liver, oil on water, and dreams. | Clients who pay in lambs; to be the general's diviner |
| person.lu_ninshubura | Lu-Ninšubura | m/awilum | chantry priest (priest) | place.hendursag_chapel | temple | - | invented | Priest of the corner chapels of Hendursag and Ninšubur, paid from the chapels' house rents. Families leave tablets with him for safe keeping. | The chapels' rents paid; the bull-man repainted |
| person.lipit_ea_younger | Lipit-Ea the younger | m/awilum | student (student) | place.purification_priests_house | temple | - | invented | Grandson of Enamtisud and the best student of the house of scribes in Quiet Street. | To go to Babylon and be a royal scribe; to read the stela |
| person.nergal_hazir | Nergal-ḫāzir | m/mushkenum | keeper of the great gate (gatekeeper) | place.gatekeepers_house | garrison | item.club | invented | Keeper of the great gate, *awīl abullim*, of a gate that is being pulled down. He calls himself the keeper of the hole. | To keep his office and ration when there is no gate |
| person.yaskur_el | Yaškur-El | m/mushkenum | demobilised soldier (labourer) | place.tavern_reed_boat | none | item.curved_sword | invented | A soldier out of pay, working as a day labourer, who swears by Amurrum and sings soldiers' songs. | Work; a field; never to be asked whose army he was in |
| person.lamassani | Lamassāni | f/mushkenum | the widow (spinner) | place.widows_house | ward | - | invented | A widow who spins and mends, raising a foundling boy as her own. | Pirhum to grow up and make her funerary offerings; nobody to take him |
| person.pirhum | Pirhum | m/mushkenum | the foundling (child) | place.widows_house | none | - | invented | Lamassāni's boy, who runs errands in the lanes. | A dog; to be a soldier; that Lamassāni stop crying at night |
| person.ishtar_lamassi | Ištar-lamassī | f/mushkenum | from Uruk (refugee) | place.uruk_huts | none | item.copper_knife | invented | A refugee from Uruk who leads the families in the reed huts at the quay and weaves mats to sell. | News of her husband, a soldier of the rebel taken prisoner; a roof before the rains; to know whether she is still married |
| person.warad_amurrum | Warad-Amurrum | m/mushkenum | the pledged son (pledge) | place.grain_merchant | none | - | invented | Serves Iddin-Amurrum as a pledge for his father's debt; he carries grain and guards the cellar. | To go home; to learn whether the king's decree freed him; to learn to write numbers |
| person.ahassunu | Ahassunu | f/wardum | enslaved woman (slave) | place.house_of_sin_remeni_rival | none | - | invented | Enslaved in Sîn-rēmēni's house: she grinds grain, fetches water and keeps the storeroom. | To reach her cousin in the Uruk huts; to get home to Uruk; to be free |
| person.amat_ninsun | Amat-Ninsun | f/wardum | your father's housekeeper (slave) | place.family_house | ward | - | invented | Has served your family since she was a girl, and kept the house alone through the revolt. | Her freedom, which the protagonist's mother promised her before witnesses; to be buried in the family's vault, not outside |

Hourly positions of the principals (schedule: dawn / morning / midday / afternoon / evening / night):
- person.abisum: home / home / gate_tower_post / home / home / home
- person.marduk_lamassasu: gate_tower_post / great_gate / gate_tower_post / house_of_abisum / home / house_of_abisum
- person.rish_shamash: house_of_sin_mustal / toll_station / toll_station / boat_landing / tavern_reed_boat / gate_tower_post
- person.shumi_kum: home / house_of_abisum / house_of_abisum / house_of_abisum / home / home
- person.ipiq_marduk: toll_station / toll_station / toll_station / merchants_assembly / tavern_reed_boat / toll_station
- person.ili_ippalsam: home / lane_of_booths / cook_shop / home / home / home
- person.eriba_sin: ninshubur_chapel / lane_of_booths / cook_shop / lane_of_booths / ninshubur_chapel / home
- person.ibbi_ilabrat: home / masons_yard / masons_yard / home / home / home
- person.sin_liwwir: gate_well / masons_yard / masons_yard / south_tower_rubble / tavern_reed_boat / masons_yard
- person.iddin_ningal: home / lane_of_booths / cook_shop / gate_of_nanna / home / home
- person.ishtar_ili: sesame_field / sesame_field / temple_date_grove / sesame_field / villa_of_balmunamhe / home
- person.ubar_ninazu: fish_landing / fish_landing / fishermans_hut / away / fishermans_hut / home
- person.alitum: little_square / gate_of_nanna / home / house_of_shamash_nasir / home / home
- person.e_igidubi_isilim: enki_temple / ningal_temple / home / home / home / home
- person.enamtisud: home / home / home / home / home / home
- person.shamash_nasir: home / home / ganunmah / ganunmah / home / home
- person.sin_mudammiq: fish_landing / fishermans_hut / ganunmah / quay_market / tavern_reed_boat / home
- person.annum_pi_sin: nanna_great_court / ganunmah / ganunmah / gate_of_nanna / ganunmah / ganunmah
- person.ilsu_ibbisu: ziggurat_terrace / ganunmah / ganunmah / ganunmah / home / home
- person.sin_ibbisu: home / ganunmah / ganunmah / ganunmah / cook_shop / home
- person.zikir_ilisu: temple_date_grove / threshing_floor / temple_date_grove / ganunmah / home / home
- person.sin_semi: nanna_great_court / ziggurat_terrace / ganunmah / ningal_temple / ganunmah / ganunmah
- person.urdu: ziggurat_terrace / nanna_great_court / home / dublamah / home / home
- person.apil_ashnan: nanna_great_court / nanna_great_court / cook_shop / gate_of_nanna / home / home
- person.sinni: ningal_temple / ningal_temple / cook_shop / ningal_temple / tavern_reed_boat / ningal_temple
- person.ba_amu: ningal_temple / gipar_court_c7 / ningal_temple / ganunmah / home / home
- person.eridu_liwwir: enki_temple / enki_temple / enki_temple / purification_priests_house / enki_temple / enki_temple
- person.balmunamhe: home / sesame_field / home / merchants_assembly / home / home
- person.sin_mustal: away / away / away / away / away / away
- person.sin_remeni: boat_landing / boat_landing / merchants_assembly / merchants_assembly / home / home
- person.iddin_amurrum: grain_merchant / grain_merchant / merchants_assembly / grain_merchant / hendursag_chapel / home
- person.beltani: quay_market / tavern_reed_boat / fish_landing / tavern_reed_boat / tavern_reed_boat / tavern_reed_boat
- person.ummi_tabat: cook_shop / cook_shop / cook_shop / cook_shop / cook_shop / home
- person.ili_turam: home / coppersmith / coppersmith / coppersmith / ninshubur_chapel / home
- person.awil_ilim: home / school_house / school_house / lane_of_booths / cook_shop / home
- person.silli_shamash: diviners_house / diviners_house / home / diviners_house / gate_well / home
- person.lu_ninshubura: hendursag_chapel / ninshubur_chapel / cook_shop / home / hendursag_chapel / home
- person.lipit_ea_younger: home / home / gipar_court_c7 / lane_of_booths / home / home
- person.nergal_hazir: great_gate / great_gate / gate_well / great_gate / home / home
- person.yaskur_el: masons_yard / masons_yard / cook_shop / south_tower_rubble / tavern_reed_boat / tavern_reed_boat
- person.lamassani: little_square / home / home / lane_of_booths / ninshubur_chapel / home
- person.pirhum: home / lane_of_booths / cook_shop / ninshubur_chapel / home / home
- person.ishtar_lamassi: uruk_huts / quay_market / uruk_huts / toll_station / uruk_huts / uruk_huts
- person.warad_amurrum: grain_merchant / grain_merchant / grain_merchant / grain_merchant / masons_yard / grain_merchant
- person.ahassunu: gate_well / house_of_sin_remeni_rival / house_of_sin_remeni_rival / quay_market / home / house_of_sin_remeni_rival
- person.amat_ninsun: gate_well / family_house / family_house / family_house / family_house / family_house

### Townspeople (167; townspeople.json)
As principals plus `meaning, age (number), district, looks, voice, ties[{relation,person}], drawn, at_end{fate,date,text}, beats[]`.
- Schedule values are `home`, `away`, a `place.*` id or a `spot.*` id. 117 of them live at a spot, not a place. `schedule_overrides` give `days`/`from`/`until` + `watch` + `place`.
- Beat: `from`, `until` (null = to the end), `situation`, `says{greet,news,self}` (ready-made barks), `changes[]` (`marriage`, `death`, `sale`, `event`...), `hook` (or null).
- District: district.old_quarter 59, district.clergy_quarter 35, district.karum 27, district.fields 20, district.precinct 14, district.rampart 12
- Class: awilum 81, mushkenum 79, wardum 7. Sex: m 138, f 29. Faction: none 51, ward 49, temple 44, merchants 14, garrison 9. Mark: attested 93, invented 43, inferred 31. No townsperson has a weapon.
- Roles: labourer 26, temple_official 23, farmer 12, priest 12, merchant 10, boatman 8, child 8, widow 8, porter 6, soldier 5, weaver 4, elder 4, lender 4, slave 4, craftsman 4, fisherman 3, gardener 3, baker 3, beggar 2, midwife 2, mason 2, barber 2, potter 2, smith 2, student 2, toll_inspector 1, shepherd 1, cook 1, scribe 1, brewer 1, diviner 1

**looks** (drives 3D appearance):
- `build`: lean 43, small 31, medium 27, stout 26, tall 18, broad 16, stooped 6
- `age`: adult 105, old 41, child 11, youth 10
- `sex`: m 138, f 29
- `garment`: robe 75, tunic 30, loincloth 23, kilt 21, cloak 16, fringed_tunic 2
- `colour`: wool-cream 65, wool-brown 49, reed-dry 36, madder 12, ochre 5
- `trim`: None 85, madder 33, ochre 24, wool-cream 10, wool-brown 8, reed-dry 7
- `head`: bare_hair 126, shaven 15, long_hair 15, cloth 4, hair_lock 4, headband 2, turban 1
- `beard`: True 114, False 53
- `carried`: none 48, tools 24, tablet 20, staff 18, seal 15, basket 13, jar 9, pole 5, rope 5, toy 5, spear 2, axe 1, net 1, bread 1

`class` and `role` add more. Skin and hair tones are not in the data; v1 seeds them from the id. `src/back-to-ur/web/src/figures/spec.ts` exports `figureFor`/`figureFromLooks`/`figureSpec`, pure functions that turn looks **or** a principal's role into a `FigureSpec` (height, girth, dress, head, beard, cloth, trim, skin, hair, carry, seal, shield, stoop, cloak, idle act, ...). It bundled and loaded in my test, so v2 can reuse it for all 213 people. Colour tokens and hex values: `web/src/palette.ts` `TOKENS`.

Three full records:
```json
{"id": "person.ilum_malik", "name": "Ilum-mālik", "name_signs": ["sign.n1", {"unlisted": "ilum-mālik"}], "father": null, "sex": "m", "class": "mushkenum", "role": "fisherman", "home": "place.fishermans_hut", "faction": "temple", "leader": false, "schedule": {"dawn": "place.fish_landing", "morning": "place.fish_landing", "midday": "spot.karum.net_yard", "afternoon": "away", "evening": "spot.fields.east_grove", "night": "home"}, "schedule_overrides": [{"days": [3], "watch": "afternoon", "place": "place.ganunmah"}], "traits": {"honesty": 50, "piety": 50, "temper": 50}, "household": {"income_grains": 0, "expenses_grains": 0, "savings_grains": 540, "barley_sila": 300, "harvest_income_grains": 0}, "seal": null, "secrets": [{"id": "ilum_malik_secret", "text": "It is he who poles his father's second boat at night for men who will not pass the toll, and the silver from it is going into the orchard, not the god's debt.", "discover": [], "mark": "invented"}], "weapon": null, "flight": "stay", "rebel_associate": false, "aims": "His seal taken off his father's debt; to keep the orchard; to be thought a man of the temple, not a marsh rat", "knows": [{"fact": "fact_1", "text": "The god's fishermen bring their share to the Ganunmah on days 15; a basket of dried fish is 30 grains at the steps, 24 in the winter months."}, {"fact": "fact_2", "text": "Abisum's fisher-soldiers camp at the second bend of the marsh channel, and they buy no fish: they take it."}, {"fact": "fact_3", "text": "Apil-Ašnan has paced the wall of the orchard twice since the harvest and asked who measured it last."}], "public": {"appearance": "Lean and long-armed, a loincloth of reed-yellow and a brown wool shawl knotted on one shoulder; a cylinder seal on a cord at his neck, which no other fisherman wears; a bundle of fish-spears.", "bio": "ŠU.HA₆, fisherman of Nanna: owes the temple a share of every catch; owns a small orchard"}, "mark": "attested", "source": "Published studies of the people of Ur known from their tablets, summarised for the game", "meaning": "the god is counsellor", "age": 28, "title": "fisherman of Nanna", "district": "district.fields", "looks": {"build": "lean", "age": "adult", "sex": "m", "garment": "loincloth", "colour": "reed-dry", "trim": "wool-brown", "head": "bare_hair", "beard": true, "carried": "spear"}, "voice": "Slow and exact, counts in baskets; ends things with \"as the god knows\"", "ties": [{"relation": "father", "person": "person.ubar_ninazu"}, {"relation": "sister", "person": "person.huzalatum"}, {"relation": "creditor of the family", "person": "person.shamash_nasir"}, {"relation": "creditor of the family", "person": "person.sin_mudammiq"}, {"relation": "orchard neighbour and would-be buyer", "person": "person.apil_ashnan"}, {"relation": "friend", "person": "person.damiq_ea"}, {"relation": "takes a lease of Ningal days of month iii from", "person": "person.silli_amurrum"}], "drawn": true, "at_end": {"fate": "stays", "date": null, "text": "He takes his father and the boats into the marsh channels he knows, and keeps fishing; the marsh people are the last to go and the first to come back."}, "beats": [{"from": {"yearname": "yearname.si10", "month": 8, "day": 1}, "until": {"yearname": "yearname.si10", "month": 9, "day": 22}, "situation": "Back at the fish steps after the revolt. The temple wants the debt his seal is on, and Sîn-mudammiq comes every dawn.", "says": {"greet": "Health to you. Fresh fish, or dried for the road?", "news": "Sîn-mudammiq was here before the sun again. My father owes the Big House a year of fish; my seal is on the tablet, so I owe it too.", "self": "I fish for Nanna. What Nanna leaves me, I sell."}, "changes": [], "hook": {"id": "hook.ilum_malik_1", "kind": "job", "job": "job.fish_debt", "raise": "asked", "text": "job.fish_debt (he will stand as witness to whatever is counted, and will say whose seal is on the tablet).", "label": "Hear him out about the work", "goal": "Ilum-mālik speaks of a commission: Fish for the temple. Take it up if you will."}}, {"from": {"yearname": "yearname.si10", "month": 10, "day": 1}, "until": {"yearname": "yearname.si10", "month": 12, "day": 22}, "situation": "The winter catch is good. Abisum's house opens in month X and buys dried fish for silver; Ilum-mālik sells there and keeps the silver from the Ganunmah's eyes.", "says": {"greet": "The fish are fat in the cold. Thank the god.", "news": "The general's steward pays silver, not promises. The Ganunmah pays in promises.", "self": "I am saving. A man with an orchard must have a wall."}, "changes": [{"kind": "sale", "date": {"yearname": "yearname.si10", "month": 10, "day": 1}, "person": "person.ilum_malik", "text": "sells to House of the General on days 8"}], "hook": {"id": "hook.ilum_malik_2", "kind": "deliver", "good": "good.dried_fish", "qty": 3, "place": "place.house_of_abisum", "reward_grains": 12, "raise": "asked", "text": "carry three baskets of good.dried_fish to the general's house for him (he cannot be seen there twice in a week).", "label": "Carry 3 dried fish to the house of the General", "goal": "Take 3 dried fish from Ilum-mālik and bring them to the house of the General before long."}}, {"from": {"yearname": "yearname.si11", "month": 1, "day": 1}, "until": {"yearname": "yearname.si11", "month": 3, "day": 22}, "situation": "The flood lies in the orchard. Apil-Ašnan offers to buy it \"before the palms drown\". Ilum-mālik will not sell, but he has no tablet for the boundary wall, only his neighbours' memory.", "says": {"greet": "Mind the mud, the flood came over the bank.", "news": "Apil-Ašnan says the water has made my orchard worth nothing, and he will be kind and buy it.", "self": "I need a man who measured the land before the revolt. Ana-Sîn-ēmid did."}, "changes": [], "hook": {"id": "hook.ilum_malik_3", "kind": "witness", "read": false, "needs": {"days": 1}, "raise": "asked", "text": "bring person.ana_sin_emid to the orchard to witness the boundary (it saves the orchard).", "label": "Stand witness for him", "goal": "Say yes, and stand witness for Ilum-mālik."}}, {"from": {"yearname": "yearname.si11", "month": 4, "day": 1}, "until": {"yearname": "yearname.si11", "month": 7, "day": 22}, "situation": "Low water shrinks the channels; the fisher-soldiers take more. On 15/VII he is given an oar in Nanna's boat for the festival of the boat of light.", "says": {"greet": "The god's boat goes out on the fifteenth, and I pull an oar in it.", "news": "The soldiers in the marsh took half my catch and called it the king's.", "self": "I am a fisherman of Nanna. This month everyone knows it."}, "changes": [{"kind": "event", "date": {"yearname": "yearname.si11", "month": 7, "day": 15}, "person": "person.ilum_malik", "text": "rows in from The Landing Steps"}], "hook": null}, {"from": {"yearname": "yearname.si11", "month": 8, "day": 1}, "until": {"yearname": "yearname.si11", "month": 12, "day": 22}, "situation": "He bargains his sister's marriage to the toll clerk Annum-pî-Šamaš; his father wants the bride-price to pay the temple.", "says": {"greet": "Come in. My sister is promised, the god be thanked.", "news": "Four shekels, the clerk offers. My father asks ten, for the Big House's fish.", "self": "I would take four and a city brother."}, "changes": [{"kind": "marriage", "date": {"yearname": "yearname.si11", "month": 8, "day": 8}, "person": "person.ilum_malik", "text": "the marriage tablet is sealed 8/VIII/Si 11"}], "hook": {"id": "hook.ilum_malik_5", "kind": "witness", "read": false, "needs": {"days": 1}, "raise": "asked", "text": "stand witness to the marriage tablet at place.toll_station.", "label": "Stand witness for him", "goal": "Say yes, and stand witness for Ilum-mālik."}}, {"from": {"yearname": "yearname.si12", "month": 1, "day": 1}, "until": null, "situation": "Men in the marsh \"who answer to no king\" want his boat by night. He fishes on and says less.", "says": {"greet": "Health. The fish do not know who is king.", "news": "There are men in the reeds who pay well and ask nothing. I have not met them.", "self": "I fish. That is all I do."}, "changes": [], "hook": null}], "note": "Evidence: attested — N:attested_people_of_ur: Ilum-mālik son of Ubar-Ninazu, ŠU.HA₆.UD.DA (fisherman) of Nanna, sealed his father's fish debt to the *kišibgallum* during the revolt with a seal \"servant of Adad\" (UET 5 411, 15/XII/Rim-Sin II), and owned an orchard next to Apil-Ašnan's land (YOS 12 161, Si 5; YOS 12 228, Si 7). invented: his age, character, hours, the boat, the rest."}
```
```json
{"id": "person.erra_qurrad", "name": "Erra-qurrād", "name_signs": ["sign.n1", {"unlisted": "erra-qurrād"}], "father": null, "sex": "m", "class": "mushkenum", "role": "soldier", "home": "place.toll_station", "faction": "garrison", "leader": false, "schedule": {"dawn": "place.toll_station", "morning": "spot.karum.toll_bench", "midday": "place.toll_station", "afternoon": "place.boat_landing", "evening": "place.tavern_reed_boat", "night": "home"}, "schedule_overrides": [], "traits": {"honesty": 50, "piety": 50, "temper": 50}, "household": {"income_grains": 0, "expenses_grains": 0, "savings_grains": 540, "barley_sila": 300, "harvest_income_grains": 0}, "seal": null, "secrets": [{"id": "erra_qurrad_secret", "text": "He took a bribe once himself, one sila of oil, to let a boat by unsearched, and it is the same boat his comrade now lets by.", "discover": [], "mark": "invented"}], "weapon": null, "flight": "kin", "rebel_associate": false, "aims": "The barley of his service field at home, which his comrades took; to go home", "knows": [{"fact": "fact_1", "text": "The toll's two soldiers search a boat only if the clerk asks; the night watch is one man, and he sleeps."}, {"fact": "fact_2", "text": "His comrade Rīš-Šamaš has silver he did not have in month VIII."}, {"fact": "fact_3", "text": "A rēdûm's field cannot be sold or taken; his was \"brought in\" by the men who were meant to guard it."}], "public": {"appearance": "Heavy-set, a soldier's kilt of brown wool with a double belt, a copper axe; a tall reed shield leaning by him; one ear torn.", "bio": "One of Ipiq-Marduk's two soldiers at the toll station"}, "mark": "inferred", "source": "Larsa/Emutbalum, Hammurabi's reign, AbB 12 4", "meaning": "Erra is a hero", "age": 30, "title": "soldier of the toll escort", "district": "district.karum", "looks": {"build": "stout", "age": "adult", "sex": "m", "garment": "kilt", "colour": "wool-brown", "trim": null, "head": "bare_hair", "beard": true, "carried": "axe"}, "voice": "Gruff, complaining, homesick; \"I am starving, and the king knows it\"", "ties": [{"relation": "officer", "person": "person.ipiq_marduk"}, {"relation": "comrade", "person": "person.rish_shamash"}, {"relation": "gambles with", "person": "person.habil_dadu"}], "drawn": true, "at_end": {"fate": "leaves", "date": null, "text": "He leaves with Ipiq-Marduk's escort north in Si 12."}, "beats": [{"from": {"yearname": "yearname.si10", "month": 8, "day": 1}, "until": {"yearname": "yearname.si10", "month": 10, "day": 22}, "situation": "Posted to the toll; his wife writes from Sippar that the harvest of their field was \"brought in\" by others.", "says": {"greet": "Halt. Your goods to the clerk.", "news": "My wife writes the harvest at home was taken. Taken! By the men who guard it.", "self": "I am starving, and the king knows it."}, "changes": [], "hook": {"id": "hook.erra_qurrad_1", "kind": "read", "mode": "write", "tier": 5, "service": "service.scribe_letter", "favour": "door", "raise": "asked", "text": "write a letter for him to his officer's officer (service.scribe_letter) asking for his field.", "label": "Write a letter for him", "goal": "Write it yourself if you can write; else pay a scribe's fee for it."}}, {"from": {"yearname": "yearname.si10", "month": 11, "day": 1}, "until": {"yearname": "yearname.si11", "month": 3, "day": 22}, "situation": "No answer; he begins to notice the other soldier's silver.", "says": {"greet": "The clerk counts the boats. I count the soldiers' purses.", "news": "Rīš-Šamaš bought a shawl. With what?", "self": "I eat fish on credit from the fisher girl."}, "changes": [], "hook": {"id": "hook.erra_qurrad_2", "kind": "work", "watches": 1, "favour": "warning", "label": "Watch the night boats with him", "raise": "asked", "text": "the player can watch the night boats with him (the night boats of the sealed-house story, person.sin_remeni).", "goal": "Say yes by day and work for Erra-qurrād."}}, {"from": {"yearname": "yearname.si11", "month": 4, "day": 1}, "until": {"yearname": "yearname.si11", "month": 7, "day": 22}, "situation": "; his rations come late.", "says": {"greet": "Health, if you have any to spare.", "news": "The soldiers at the gate have not been paid since the flood.", "self": "Starving at the king's toll. Write that in your register."}, "changes": [], "hook": null}, {"from": {"yearname": "yearname.si11", "month": 8, "day": 1}, "until": {"yearname": "yearname.si11", "month": 12, "day": 22}, "situation": "A tablet from Sippar: his field restored by an order of the king. He weeps in the tavern.", "says": {"greet": "The king heard me. The king!", "news": "A letter came. My field is mine again.", "self": "Now I only want to go home."}, "changes": [{"kind": "event", "date": {"yearname": "yearname.si11", "month": 8, "day": 1}, "person": "person.erra_qurrad", "text": "field restored"}], "hook": null}, {"from": {"yearname": "yearname.si12", "month": 1, "day": 1}, "until": null, "situation": "Asks to be relieved.", "says": {"greet": "Halt. Your goods to the clerk. As always.", "news": "They say there is trouble south, in the marsh.", "self": "Two months and I go home."}, "changes": [], "hook": null}], "note": "Evidence: inferred — Larsa/Emutbalum, Hammurabi's reign, AbB 12 4: a service-field holder writes \"I am starving. During this harvest they have not brought in even one kor of barley for our family\", his guard having taken the crop (N:ordinary_lives_and_names). invented: his name, posting and story at Ur."}
```
```json
{"id": "person.damu_eribam", "name": "Damu-ēribam", "name_signs": ["sign.n1", {"unlisted": "damu-ēribam"}], "father": null, "sex": "m", "class": "mushkenum", "role": "child", "home": "spot.karum.north_mooring_b", "faction": "none", "leader": false, "schedule": {"dawn": "spot.karum.towpath", "morning": "spot.karum.towpath", "midday": "place.boat_landing", "afternoon": "spot.karum.towpath", "evening": "spot.karum.net_yard", "night": "home"}, "schedule_overrides": [], "traits": {"honesty": 50, "piety": 50, "temper": 50}, "household": {"income_grains": 0, "expenses_grains": 0, "savings_grains": 540, "barley_sila": 300, "harvest_income_grains": 0}, "seal": null, "secrets": [{"id": "damu_eribam_secret", "text": "On a night of month VII of Si 10 he saw the soldier at the sealed house look at the canal while two men went in with a basket and came out with it full. He will tell only someone who has done him a kindness.", "discover": [], "mark": "invented"}], "weapon": null, "flight": "kin", "rebel_associate": false, "aims": "A boat of his own; to beat Ada at knucklebones; to see his mother's grave in the reeds kept", "knows": [{"fact": "fact_1", "text": "Towing a loaded boat up the canal takes four boys and a whole morning; Abum-waqar pays in bread, not barley."}, {"fact": "fact_2", "text": "Which boats come in at night without lamps."}, {"fact": "fact_3", "text": "Ubar-Ninazu has a second boat in the reeds by the fish steps."}], "public": {"appearance": "Thin, rope-burned shoulders, a reed-yellow loincloth, a head shaved but for a front lock; carries a coil of palm-fibre rope.", "bio": "Boat-tower; Bēja's son"}, "mark": "invented", "meaning": "Damu has replaced (a lost one) for me", "age": 12, "title": "the boy on the towrope", "district": "district.karum", "looks": {"build": "lean", "age": "child", "sex": "m", "garment": "loincloth", "colour": "reed-dry", "trim": null, "head": "shaven", "beard": false, "carried": "rope"}, "voice": "Boasting and fast; swears \"by the river!\"", "ties": [{"relation": "father", "person": "person.beja"}, {"relation": "held by", "person": "person.abum_waqar"}, {"relation": "friends", "person": "person.ada"}, {"relation": "friends", "person": "person.aplum"}], "drawn": true, "at_end": {"fate": "leaves", "date": null, "text": "He goes north at the bow of his father's last hired boat."}, "beats": [{"from": {"yearname": "yearname.si10", "month": 8, "day": 1}, "until": {"yearname": "yearname.si10", "month": 9, "day": 22}, "situation": "Tows for whoever pays; his father in trouble.", "says": {"greet": "Hey! Want a boat towed? Four boys, one morning.", "news": "My father sank a boat of barley. No, the boat sank. Same thing, says the owner.", "self": "I can pull more than Ada. Ask anyone."}, "changes": [], "hook": null}, {"from": {"yearname": "yearname.si10", "month": 10, "day": 1}, "until": {"yearname": "yearname.si10", "month": 12, "day": 22}, "situation": "On Abum-waqar's towrope every day for his father's debt, fed bread and not much.", "says": {"greet": "Can't stop, he counts the bends.", "news": "The rope cut my shoulder. The owner says rope is cheaper than barley.", "self": "When I have a boat I will never tow anyone's."}, "changes": [{"kind": "pledge", "date": {"yearname": "yearname.si10", "month": 10, "day": 1}, "person": "person.damu_eribam", "text": "distrained"}], "hook": {"id": "hook.damu_eribam_2", "kind": "bring", "good": "item.bread", "qty": 2, "favour": "warning", "raise": "asked", "text": "bring him bread (item.bread); if fed twice he tells what he saw at the sealed house.", "label": "Bring him 2 flat breads", "goal": "Get 2 flat breads and give them to Damu-ēribam. It is sold at The Reed Boat, The Quay Booths or The Cook-Shop."}}, {"from": {"yearname": "yearname.si11", "month": 1, "day": 1}, "until": {"yearname": "yearname.si11", "month": 6, "day": 22}, "situation": "Free again after his father's oath; poles beside his father on Sîn-imnanni's barges.", "says": {"greet": "I'm free! My father swore and the god didn't kill him.", "news": "The harvest barges sit so low the water comes to my toes.", "self": "I pole now. No rope."}, "changes": [], "hook": null}, {"from": {"yearname": "yearname.si11", "month": 7, "day": 1}, "until": {"yearname": "yearname.si11", "month": 10, "day": 22}, "situation": "Watches the boat of light go out on 15/VII; finds that he can read the marks on the toll clerk's tally sticks.", "says": {"greet": "Did you see Nanna's boat? Lamps all along it!", "news": "The clerk lets me count the boats for him. A bread for every ten.", "self": "I want to be a clerk. Or a boatman. A clerk with a boat."}, "changes": [], "hook": null}, {"from": {"yearname": "yearname.si11", "month": 11, "day": 1}, "until": null, "situation": "Counts the boats going north for the toll clerk; there are more every month.", "says": {"greet": "Eleven boats north this month. Eleven!", "news": "The Uruk boy says the marsh has men in it who answer to no king.", "self": "My father is buying a reed boat. Then I'm a captain."}, "changes": [], "hook": null}], "note": "Evidence: invented. Children hired at low wages and their wage paid to a parent are attested practice (Farber, via N:ordinary_lives_and_names). Distraint of a household member is law only (LH §§114–116)."}
```

## 5. Jobs and hooks
Commission shape: `claim_text` (spoken brief), `claim{kind,against,subject}`, `truth_weights`/`variants` (`sound`|`void`|`false`, hidden truth picked per game), `clues[{method,target,texts per variant}]`, `reward`, `beats.success`, `available`, `deadline_days`, `laws`, `template`/`tablet`. Errands have `goal{action,params}` instead. Those variants give each mission three endings. The action column is a **[suggestion]**. v1 solves all of them by talk, reading, examining and court. Unlawful alternatives (theft, blackmail, false swearing) are listed per job in docs/world/jobs.md under "Unlawful resolutions".
| id | Title | Giver | Brief | Truth variants (sound / void / false) | Reward | Action translation [suggestion] |
|---|---|---|---|---|---|---|
| job.lost_sealed_tablet | Ummī-ṭābat's lost tablet | person.ummi_tabat | In month VI of the rebel year I repaid Sîn-rēmēni 4 shekels. He took the silver but said the tablet was mislaid and he would break it when he found it. Now he says I owe him 4 shekels and a fifth. Get me a certificate that the tab… | she repaid before two witnesses (the nephew and Lu-Ninšubura); Sîn-rēmēni kept the tablet to collect twice. / the loan was a *qīptum* dated month X of Si 7, before the year-8 edict; it was probably void before she repaid… / she never repaid; she wants the certificate to escape the debt. | {"grains": 72} | search/burgle Sîn-rēmēni's house for the tablet; steal; deliver |
| job.stolen_sheep | Nanna's three ewes | person.zikir_ilisu | Three of Nanna's sheep, marked by the shepherd's notch, were taken from the fold. They are in the yard of the cook-shop. The cook says she bought them. Make her produce her seller. | the sheep are Nanna's; Ummī-ṭābat bought them from Yaškur-El without witnesses. / the sheep were Nanna's, but the shepherd sold them himself to cover a lost hide; the sale is the shepherd's th… / the sheep are Ummī-ṭābat's own, bought at the fold last month; Zikir-ilišu wants to cover his own shortfall. | {"goods": [{"good": "good.sheep", "qty": 1}]} | track and herd sheep back; chase Yaškur-El; stakeout at the fold |
| job.pestle_boy | The boy with the pestle | person.sin_remeni | The boy the widow calls Pirhum was born to my slave woman, who died in the revolt. He was carried off from my house. He wears my pestle token. Bring him to me. | the boy was born to Sîn-rēmēni's slave woman; the token is the pestle from the sale of his mother. / the boy is that woman's son, but Sîn-rēmēni sold mother and child to a man of Uruk in Si 8 and was paid; he ha… / the boy is a free foundling; Sîn-rēmēni saw the token and wants a boy for nothing. | {"grains": 360} | find, tail or protect a running child; escort or hide him from Sîn-rēmēni |
| job.daughter_wet_nurse | Urdu's daughter | person.urdu | In the revolt I gave my infant daughter to a wet-nurse from Uruk at the city gate. The nurse is gone. The girl is in the house of Balmunamhe. I want her back. | the girl is Urdu's daughter, taken by the nurse and sold to Balmunamhe's household as a foundling slave. / she is his daughter, but Balmunamhe's household has raised her for two years at its own cost and is owed reimb… / the girl is not his; his daughter died, and he wants a child to sell. | {"grains": 270} | infiltrate Balmunamhe's villa; rescue; escort |
| job.pledged_son | The pledged son | person.sin_liwwir | My son Warad-Amurrum serves Iddin-Amurrum for my debt of 6 shekels. The king's decree broke the debt. Bring him home. | the loan is dated month IV of Si 8, after the edict; it stands; the boy serves lawfully (but by LH §117 a fami… / the debt is a *qīptum* loan dated month X of Si 7, before the year-8 edict; it is probably broken, and the boy… / Sîn-liwwir did not pledge his son; he sold him outright, and the sale tablet is in the cellar. | {"grains": 0} | sneak out the pledge from the grain cellar; escort home |
| job.sister_sold | Ištar-lamassī's cousin | person.ishtar_lamassi | My cousin Ahassunu was sold to Sîn-rēmēni by her brothers in the war for 5 shekels. Buy her back for me, or help her come to us. | the sale is valid, with the brothers' oath to become slaves if she runs. / the brothers had no right to sell her: she was married in Uruk, and only her husband's household could; the sa… / there was no sale; Sîn-rēmēni took her from the road and wrote a tablet afterwards with no true witnesses. | {"goods": [{"good": "good.reed_mats", "qty": 4}]} | night escape by boat to the huts; or buy back |
| job.weapon_oath | Before the weapon of Ningublaga | person.ili_turam | Ili-ippalsam says I stole his set of hematite weights when I mended his vault door. The judges will make me swear before the weapon of Ningublaga. Find who took them before I must swear. | Ilī-tūram is innocent; the weights were taken by Ummī-ṭābat's nephew, a brick robber who got in through the ro… / the weights were never stolen: Ili-ippalsam pledged them to Šamaš-nāṣir and forgot (or "forgot"). / Ilī-tūram took them, to copy them light. | {"grains": 180} | rooftop chase of the roof burglar; race against the oath day |
| job.stela_wording | What the stela says | person.balmunamhe | My grandfather appointed a field controller with a penalty 'according to the content of the stela'. The controller's son has let the field go to weed. Read me the stela, so I know what he must pay. | the contract stands and the controller's son is liable; the penalty is whatever the elders decide, because the… / the contract was personal to the grandfather and the controller; both are dead; nothing binds the son. / there is no such contract: Balmunamhe wants the son's field and is using the word "stela" to frighten him. | {"grains": 90} | sneak into the Gipar court to read the stela (weakest fit) |
| job.seized_runaway | The young man at the tower | person.annum_pi_sin | Soldiers seized my slave at the gate in month IX and have kept him at the tower since. They say they will sell him. He is mine. Get him back. | he is Annum-pî-Sîn's slave; the soldiers have held him over a month. / he was Annum-pî-Sîn's slave, but he redeemed himself in Si 8 before witnesses; he is free. / he is a free man from Uruk; Annum-pî-Sîn saw an opportunity. | {"grains": 180} | jailbreak from the tower post; fight or bribe; escort |
| job.ransom | The nephew among the prisoners | person.ilsu_ibbisu | My nephew was taken at Larsa when the Babylonians came. He is held with other prisoners and can be ransomed through a merchant. I will repay you, or the temple will. | the nephew is alive and ransomable for 30 shekels through a Babylonian merchant; repayment follows the order h… / the nephew is already dead; the "ransom" offered by a go-between is a fraud. / the nephew fought for the rebel and is wanted; ransoming him exposes the giver; Ilšu-ibbišu wants the player t… | {"grains": 180} | carry 30 shekels under threat; ambush; boat; exposing a fraud |
| job.partnership_dissolved | Your father's capital | person.amat_ninsun | Little master, before you went north your father put his capital, twenty shekels and the textiles, into a partnership with Sîn-rēmēni. Now Sîn-rēmēni says he never had it, or that the revolt took it. Make him give back what is you… | Sîn-rēmēni received it; the family's copy of the partnership tablet is deposited at the Hendursag chapel; he o… / he received it, but the father withdrew 12 shekels in Si 8 by a sealed receipt that is in Sîn-rēmēni's house; … / there was no partnership: it was an interest loan written as a partnership to escape an edict, and the father … | {"percent": 100} | main quest: retrieve tablet, confront, burgle for the receipt |
| job.abandoned_house | The shut house | person.eriba_sin | The family of the shut house left the year before the Babylonians came. The colonel wants it, the people from Uruk will be living in it by spring, and a nephew says it is his. Find out whose it is, before the general decides for t… | the nephew is the heir; the family's tablets are in the vault under the main room. / the owner sold the house in Si 9 under hardship to Balmunamhe; the sale might be reversed by an edict (LE §39 … / the "nephew" is a stranger with a forged tablet; the owners are alive in Larsa. | {"grains": 270} | explore the shut house and its vault by lamplight; fend off looters |
| job.prebend_changed_sides | The sweeper's prebend | person.alitum | Under the rebel, Apil-Ašnan bought my husband's sweeper prebend from my son and me for half its worth. A sale in hardship can be returned by the king's decree. Get it back. | the sale was in hardship and under false pressure; the judges may return it on repayment of the price. / no edict has been issued since the sale, so "the king's decree" does not reach it; the sale stands. / there was no hardship: the silver paid for her son's schooling in Larsa. | {"grains": 90} | mostly legal; tail Apil-Ašnan (weak fit) |
| job.sin_mustal_arrears | Sîn-muštal's accounts | person.ipiq_marduk | By the word of the palace: Sîn-muštal owed the king, and the merchants of the quay answer for his arrears. Whoever owed Sîn-muštal now owes the palace. Find me his accounts, and the palace will remember you. | Sîn-muštal's accounts show debts to the palace and debts owed to him; the palace's claim is real. / the old arrears were remitted by Samsu-iluna's accession edict, and the newer ones were incurred as the rebel'… / Ipiq-Marduk wants the debtors' names to collect for himself. | {"grains": 540} | break a sealed, guarded house and take the accounts |
| job.fish_debt | Fish for the temple | person.shamash_nasir | Ubar-Ninazu owes the god's stores a barig and two sūtu of the king's fish, a year's worth from the rebel year, and my man gets nothing out of him but excuses. Collect it, and a fifth of what you bring in is yours. | the debt is real and unpaid. / Sîn-mudammiq has been taking a fish a day "for the temple" for a year: the debt is paid, but to Sîn-mudammiq. / the debt tablet is dated 15/XII of the rebel year and was for fish delivered to the rebel's heralds; Šamaš-nāṣ… | {"percent": 20} | marsh boat run; tail the collector Sîn-mudammiq; heavy lifting |
| job.temple_silver | Silver owed to Nanna | person.ili_ippalsam | {debtor} has owed me {amount} since the rebel year. Collect it, my brother, and I can pay what I owe the god. | - | {"percent": 20} | repeatable debt collection: find, chase, press or let off |
| job.corvee_karra_utu | The work at Karra-Utu | person.sin_liwwir | The chief mason is suing me because nobody has done the corvée the three of us owe at Karra-Utu. Hire a labourer among the soldiers for me. I have no silver to do it myself. | the corvée is owed and must be done. / the corvée belongs to Sîn-nādin-aplim, who has fled; the ward overseer should reassign it. / Ibbi-Ilabrat is pressing the suit to extort silver, as he was once rebuked for doing. | {"grains": 0} | recruit soldiers; timed brick-hauling work |
| job.land_rebel_purchase | A new date for old land | person.annum_pi_sin | My land purchase is dated by Rim-Sin. Arrange for the seller to seal a new tablet of the same sale, dated now, with 'after the decree of the king'. | the sale was fair; the seller is willing for a fee. / the seller sold under duress to pay a rebel's levy and will not seal again; the elders will not let a new tabl… / the land was the palace's, granted by the rebel; any new tablet is a forgery of title. | {"grains": 540} | find a hidden seller; mostly paperwork (weak fit) |
| job.brick_robbers | The king's bricks | person.marduk_lamassasu | Baked bricks walk off the south tower every night, merchant, and they are the king's bricks. Find me the thieves. | a ring of brick robbers meets at the Reed Boat and sells to the mason's yard, where the chief mason Ibbi-Ilabr… / the bricks are no one's: the king ordered the wall destroyed, not kept; taking rubble is ordinary at Ur. / the colonel himself sells the bricks and wants others blamed. | {"grains": 180} | best fit: night stakeout, tail the cart, tavern brawl, chase |
| job.edict_disguise | Before the next decree | person.iddin_amurrum | People say a new decree will come. Get my barley debtors to seal new tablets calling my loans 'partnerships'. Partnerships are not broken. | some loans really were shares in his grain trade. / no decree is coming; there is nothing to protect. / all are consumption loans, and disguising them is the fraud the edicts punish sixfold. | {"grains": 270} | round of door-to-door deliveries under time (weak fit) |
| job.errand_weigh_silver | Pay the toll | person.ipiq_marduk | Now the toll on your tin: a fifth of a shekel — thirty-six grains. Put the silver on my scale until the beam is level. | - | {"grains": 0} | intro beat at the scale |
| job.errand_bread_beer | Bread and beer for the house | person.amat_ninsun | There is nothing in the house to eat. Bring two loaves and a bowl of beer: the cook-shop down the lane sells both all day; take silver, or a little barley. | - | {"grains": 0} | run to the shop and back |
| job.errand_read_number | Read a number | person.awil_ilim | Here is a receipt. Read me the number on it: the uprights are ones and the hooks are tens. How many shekels? | - | {"grains": 6} | quick prop interaction |
| job.errand_greet | Greet people properly | person.eriba_sin | You have forgotten how we speak here. Go and greet someone in the lane, and mind whether he is a man of standing, a priest or a slave. | - | {"grains": 0} | free-roam greeting button |
| job.errand_offering | An offering at the chapel | person.lu_ninshubura | Leave a little flour and oil on Hendursag's altar. Your father did it every time he passed. | - | {"grains": 0} | visit the chapel |
| job.errand_hire_donkey | Hire a donkey | person.amat_ninsun | You cannot carry all that tin on your back. Hire a donkey at the yard for the day; ten sila of barley, and not a grain more. | - | {"grains": 0} | unlocks the donkey mount/carrier |
| job.errand_eat | Something to eat | person.ipiq_marduk | You have been on that boat since Larsa; eat something. Bēltāni sells bread and beer at the booths on the quay, but only at dawn; after that the cook-shop in the Old Quarter, and the Reed Boat opens in the afternoon. | - | {"grains": 0} | eating mechanic |
| job.errand_sell_tin | Sell some of your tin | person.ipiq_marduk | Tin like yours is wanted. Sîn-rēmēni buys for the House of the Quay: he meets the boats at the landing steps at dawn and in the morning; after that ask for him at the House of the Quay, by the canal. | - | {"grains": 0} | deliver goods; find the buyer |
| job.errand_go_home | Your father's house | person.ipiq_marduk | Nanna-mansum's son? Then your father's house is in the Old Quarter, on the Lane of the Booths: through the gate at the end of the quay and up the lane. Someone has kept it for you, they say. | - | {"grains": 0} | first navigation across the city |
| job.errand_present_to_elder | Present yourself to the ward overseer | person.amat_ninsun | Go and show yourself to Erība-Sîn, the overseer of the ward. He stands in the lane in the morning and again in the afternoon, and eats at the cook-shop at midday. He knows who lends and who cheats. | - | {"grains": 0} | find a person by schedule |
| job.errand_learn_signs | Learn your signs | person.eriba_sin | The lane shuts its doors at nightfall: eat before evening and sleep under your own roof, the mats are no worse than the Reed Boat's. If you are short of silver, Ili-ippalsam lends, at a price; go to him before you go to anyone wor… | - | {"grains": 0} | find the school |
| job.errand_find_work | Find work | person.awil_ilim | A man who can weigh and read can earn. Ask about work: at the House of the Quay, of the merchants, of anyone who seems busy; whoever has nothing will tell you who has. | - | {"grains": 0} | opens the job loop |
| job.errand_redeem_tablets | Your father's tablets | person.amat_ninsun | Go to him and bring them home, little master. It was a shekel; he will want a fifth more, a shekel and a fifth. He sits in the Lane of the Booths in the morning and eats at the cook-shop at midday; the rest of the day he is at his… | - | {"grains": 0} | pay, or steal them back |

### Hooks (376)
Kinds: errand 42, job 39, witness 35, talk 34, quarrel 21, hire 20, trade 20, read 19, give 19, report 18, loan 16, cite 16, persuade 12, vouch 12, find 10, work 10, bring 8, escort 8, deliver 6, rite 6, redeem 3, shelter 2.

Common fields `id, kind, raise (asked|first), text, label (≤60-character button text), goal (plain instruction)`; kind-specific `target, place, good, qty, grains, reward_grains, favour (price|reading|witness|warning|job|door|goods), needs, venue, risk`. Semantics: docs/engine/README.md §24.5. A hook lives only in its beat's date window. Best for action: deliver, errand, find, escort, bring, shelter, hire, work, redeem; also report, persuade, quarrel. `talk` (34) has no action.

The action-friendly ones:
| hook | kind | person | goal | reward |
|---|---|---|---|---|
| hook.ilum_malik_2 | deliver | Ilum-mālik | Take 3 dried fish from Ilum-mālik and bring them to the house of the General before long. | 12 |
| hook.huzalatum_2 | deliver | Ḫuzālatum | Take her word from Ḫuzālatum and bring it to Annum-pî-Šamaš before long. | warning |
| hook.abum_waqar_2 | redeem | Abum-waqar | Pay 3 shekels of silver to Abum-waqar. | null |
| hook.beja_1 | find | Bēja | Seek out Erra-bāni and speak with him; Bēja will hear of it. | 6 |
| hook.damu_eribam_2 | bring | Damu-ēribam | Get 2 flat breads and give them to Damu-ēribam. It is sold at The Reed Boat, The Quay Booths or The Cook-Shop. | warning |
| hook.gemetum_2 | errand | Gemetum | Find Ea-rabi and speak with him for Gemetum. | 6 |
| hook.gimil_nanaya_3 | find | Gimil-Nanaya | Seek out Abum-kīma-ilim and speak with him; Gimil-Nanaya will hear of it. | 6 |
| hook.ea_rabi_3 | errand | Ea-rabi | Find Šamaš-liwwir and speak with him for Ea-rabi. | 6 |
| hook.abum_kima_ilim_4 | escort | Abum-kīma-ilim | Go with Abum-kīma-ilim to The Gate of Nanna. | 12 |
| hook.awilatum_2 | errand | Awīlatum | Find Marduk-lamassašu and speak with him for Awīlatum. | 6 |
| hook.ipqu_ea_2 | errand | Ipqu-Ea | Find Šamaš-mušallim and speak with him for Ipqu-Ea. | 6 |
| hook.belanum_1 | escort | Bēlānum | Go with Bēlānum to The Landing Steps. | warning |
| hook.belanum_3 | errand | Bēlānum | Find Nidnat-Sîn and speak with him for Bēlānum. | warning |
| hook.akatiya_2 | errand | Akatiya | Find Ningal-ummī and speak with her for Akatiya. | 6 |
| hook.akatiya_3 | find | Akatiya | Seek out Kunî and speak with him; Akatiya will hear of it. | 6 |
| hook.ku_nanna_2 | deliver | Ku-Nanna | Take 10 dried fish from Ku-Nanna and bring them to Kunî before long. | 6 |
| hook.ikrub_el_2 | shelter | Ikrub-El | Keep Ikrub-El hidden in your house while he asks it; he may be found. | warning |
| hook.ikrub_el_3 | errand | Ikrub-El | Find Ipqu-Ea and speak with him for Ikrub-El. | 6 |
| hook.shamash_bani_2 | find | Šamaš-bāni | Seek out Sîn-gimlanni the exorcist and speak with him; Šamaš-bāni will hear of it. | 6 |
| hook.abiisina_2 | errand | Abiisina | Find Išum-ibnišu and speak with him for Abiisina. | 6 |
| hook.erra_bani_1 | find | Erra-bāni | Seek out Bēja and speak with him; Erra-bāni will hear of it. | 6 |
| hook.amri_ilishu_1 | errand | Amrī-ilišu | Find Enamtisud and speak with him for Amrī-ilišu. | 6 |
| hook.nabi_shamash_1 | errand | Nabi-Šamaš | Find Erība-Sîn and speak with him for Nabi-Šamaš. | 6 |
| hook.ana_sin_emid_2 | errand | Ana-Sîn-ēmid | Find Erība-Sîn and speak with him for Ana-Sîn-ēmid. | 6 |
| hook.imgur_sin_1 | escort | Imgur-Sîn son of Sîn-ṭāb | Go with Imgur-Sîn son of Sîn-ṭāb to the house of Ili-ippalsam. | witness |
| hook.halqilum_2 | find | Halqilum son of Šidula | Seek out Ana-Sîn-ēmid and speak with him; Halqilum son of Šidula will hear of it. | 6 |
| hook.imguya_2 | errand | Imguya | Find Erība-Sîn and speak with him for Imguya. | 6 |
| hook.uri_liser_2 | errand | Uri-lišer | Find Šumi-kum and speak with him for Uri-lišer. | 6 |
| hook.handatum_2 | deliver | Handatum | Take 3 shekels of silver from Handatum and bring it to Nēpešet-Sîn before long. | warning |
| hook.lummani_ili_2 | redeem | Lummani-ilī | Pay a shekel of silver to Ili-ippalsam. | door |
| hook.sin_uselli_gimil_ilim_1 | errand | Sîn-uṣelli son of Gimil-ilim | Find Ana-Sîn-ēmid and speak with him for Sîn-uṣelli son of Gimil-ilim. | 6 |
| hook.itti_sin_milki_2 | errand | Itti-Sîn-milki son of Baliṭum | Find Šēp-Sîn son of Baliṭum and speak with him for Itti-Sîn-milki son of Baliṭum. | 6 |
| hook.inanna_dingirmu_2 | errand | Inanna-dingirmu son of Nanna-imah | Find Nūr-Kabta son of Nanna-imah and speak with him for Inanna-dingirmu son of Nanna-imah. | 6 |
| hook.uselli_ashgab_2 | find | Uṣelli | Seek out Ningal-ummī and speak with her; Uṣelli will hear of it. | 6 |
| hook.elmesum_2 | errand | Elmešum | Find Ištar-muballiṭat and speak with her for Elmešum. | 6 |
| hook.elmesum_3 | find | Elmešum | Seek out Nidnat-Sîn and speak with him; Elmešum will hear of it. | 6 |
| hook.la_pishtum_3 | bring | La-pištum | Get a copper knife and give it to La-pištum. It is sold at The Coppersmith's. | door |
| hook.ea_rim_ili_3 | errand | Ea-rīm-ilī | Find Šulamum and speak with him for Ea-rīm-ilī. | 6 |
| hook.ibni_adad_1 | errand | Ibni-Adad | Find Ilī-rēmanni and speak with him for Ibni-Adad. | 6 |
| hook.ibni_adad_3 | errand | Ibni-Adad | Find Nabi-Ea and speak with him for Ibni-Adad. | 6 |
| hook.rim_adad_2 | errand | Rīm-Adad | Find Nabi-Ea and speak with him for Rīm-Adad. | 6 |
| hook.nabi_ea_2 | errand | Nabi-Ea | Find Rīm-Adad and speak with him for Nabi-Ea. | 6 |
| hook.iltani_2 | errand | Iltani | Find Addu-tayyār and speak with him for Iltani. | 6 |
| hook.puzur_ishtar_2 | bring | Puzur-Ištar | Get 2 minas of wool and take them to the house of Lamassāni. It is sold at House of Sîn-rēmēni, The Landing Steps, The Lane of the Booths, House of La… | door |
| hook.ningal_ummi_2 | errand | Ningal-ummī | Find Akatiya and speak with her for Ningal-ummī. | 6 |
| hook.lamassi_2 | redeem | Lamassī | Pay a shekel of silver to Kunî. | null |
| hook.kubbutija_3 | errand | Kubbutija | Find Ea-rīm-ilī and speak with him for Kubbutija. | 6 |
| hook.apil_ilisu_1 | errand | Apil-ilišu son of Ku-Ningal | Find Daqqiya son of Ilšu-gāmil and speak with him for Apil-ilišu son of Ku-Ningal. | 6 |
| hook.apil_ilisu_2 | deliver | Apil-ilišu son of Ku-Ningal | Take a flat bread from Apil-ilišu son of Ku-Ningal and bring it to Sîn-uṣelli son of Ku-Ningal before long. | door |
| hook.apil_ilisu_3 | errand | Apil-ilišu son of Ku-Ningal | Find Enamtisud and speak with him for Apil-ilišu son of Ku-Ningal. | 6 |
| hook.munawwirum_1 | deliver | Munawwirum | Take 30 sila of barley from Munawwirum and bring them to the guard's reed screen at the head of the Lane of the Oath before long. | 6 |
| hook.namti_2 | errand | Namti | Find Sîn-šēmi and speak with him for Namti. | 6 |
| hook.namti_3 | bring | Namti | Get a lamb and give it to Namti. It is sold at The Great Court of Nanna or The Fold. | door |
| hook.beltum_remeni_3 | bring | Bēltum-rēmēni | Get 3 shawls and give them to Bēltum-rēmēni. It is sold at The Lane of the Booths. | 540 |
| hook.sha_nanaya_1 | errand | Ša-Nanaya | Find Ipqu-Ea and speak with him for Ša-Nanaya. | 6 |
| hook.sin_magir_dublamah_1 | escort | Sîn-māgir son of Sîn-kāšid | Go with Sîn-māgir son of Sîn-kāšid to The Dublamah. | witness |
| hook.sin_ma_ilum_1 | bring | Sîn-ma-ilum | Get a shawl and give it to Sîn-ma-ilum. It is sold at The Lane of the Booths. | 180 |
| hook.shumum_libshi_1 | escort | Šumum-libši | Go with Šumum-libši to the house of the Purifiers. | door |
| hook.silli_amurrum_3 | errand | Ṣilli-Amurrum | Find Apil-Ašnan and speak with him for Ṣilli-Amurrum. | 6 |
| hook.ninurta_gamil_2 | errand | Ninurta-gāmil | Find Uri-lišer and speak with him for Ninurta-gāmil. | 6 |
| hook.zinu_2 | errand | Zinû | Find Iddin-Amurrum and speak with him for Zinû. | 6 |
| hook.inbi_ilisu_2 | errand | Inbi-ilišu son of Bītum-rabi | Find Namti and speak with him for Inbi-ilišu son of Bītum-rabi. | 6 |
| hook.lipit_eshtar_1 | escort | Lipit-Eštar | Go with Lipit-Eštar to The Sesame Field, and pay him 10 grains of silver. | door |
| hook.sin_uselli_kn_1 | errand | Sîn-uṣelli son of Ku-Ningal | Find Apil-ilišu son of Ku-Ningal and speak with him for Sîn-uṣelli son of Ku-Ningal. | 6 |
| hook.ah_kalla_2 | errand | Ah-kalla son of Sîn-nādin | Find Apilša and speak with him for Ah-kalla son of Sîn-nādin. | 6 |
| hook.lu_amar_sin_2 | errand | Lu-Amar-Sîn son of Nidittum | Find Zimri-hammu and speak with him for Lu-Amar-Sîn son of Nidittum. | 6 |
| hook.sin_gimlanni_2 | find | Sîn-gimlanni the exorcist | Seek out Sinatum and speak with her; Sîn-gimlanni the exorcist will hear of it. | 6 |
| hook.sin_gimlanni_3 | errand | Sîn-gimlanni the exorcist | Find Ištar-ilum son of Nanna-zišagal and speak with him for Sîn-gimlanni the exorcist. | 6 |
| hook.sinatum_3 | errand | Sinatum | Find Ea-rīm-ilī and speak with him for Sinatum. | 6 |
| hook.sirum_3 | shelter | Sirum | Keep Sirum hidden in your house while he asks it; he may be found. | warning |
| hook.ur_dukuga_1 | bring | Ur-dukuga | Get a bowl of beer and give it to Ur-dukuga. It is sold at The Reed Boat, The Quay Booths or The Cook-Shop. | warning |
| hook.ur_dukuga_3 | bring | Ur-dukuga | Get a lamb and give it to Ur-dukuga. It is sold at The Great Court of Nanna or The Fold. | door |
| hook.sin_eribam_1 | escort | Sîn-erībam | Go with Sîn-erībam to The Gate of Nanna. | witness |
| hook.sin_eribam_2 | errand | Sîn-erībam | Find Šamaš-māgir and speak with him for Sîn-erībam. | 6 |
| hook.sin_imgur_3 | errand | Sîn-imgur son of Dada | Find Dada the musician and speak with him for Sîn-imgur son of Dada. | 6 |
| hook.shamash_kinam_ide_2 | errand | Šamaš-kīnam-īde | Find Ṣilli-Šamaš and speak with him for Šamaš-kīnam-īde. | 6 |
| hook.shamash_mushallim_1 | find | Šamaš-mušallim | Seek out Ipqu-Ea and speak with him; Šamaš-mušallim will hear of it. | 6 |
| hook.shamash_mushallim_3 | escort | Šamaš-mušallim | Go with Šamaš-mušallim to The Landing Steps. | door |
| hook.warad_marduk_3 | errand | Warad-Marduk | Find Munawwirum and speak with him for Warad-Marduk. | 6 |

## 6. Goods and prices
**Money:** 1 shekel = 180 grains of silver (about 8.4 g); 1 mina = 60 shekels = 10,800 grains (about 0.5 kg). Barley: 1 gur = 300 sila; 1 sutum/ban = 10 sila; 1 barig = 60 sila (standard ratio, not stated in the v1 docs I read). All stored as integers. A labourer earns 6 grains a day, a sheep is 232, so 1 shekel is about a month's wage. Price = base x `seasonal[month-1]`/1000 x district drift, asked +5%, bid -5% (haggling removes it). Prices are Babylonia-wide averages; none survive from Ur for these years. Bulk 1 = about 5 kg (`bulk_milli`/1000 per unit); player carries 5, porter 6, donkey 15, boat 400.
| id | Name | Price (grains) per | Bulk (milli) | Mark | Extra |
|---|---|---|---|---|---|
| good.barley | Barley | 180 per 300 sila | 200 | attested |  |
| good.sesame | Sesame seed | 360 per 300 sila | 200 | invented |  |
| good.sesame_oil | Sesame oil | 288 per 10 sila | 250 | attested |  |
| good.ghee | Ghee | 149 per 10 sila | 250 | attested |  |
| good.dates | Dates | 150 per 300 sila | 150 | invented | {"food": {"satiety": 30, "thirst": 0}} |
| good.wool | Wool | 36 per 1 mina | 100 | invented |  |
| good.textile | Woollen cloth | 540 per 1 count | 750 | invented |  |
| good.tin | Tin | 720 per 1 mina | 100 | invented |  |
| good.copper | Copper | 45 per 1 mina | 100 | attested |  |
| good.dried_fish | Dried fish | 30 per 1 count | 5000 | invented | {"food": {"satiety": 60, "thirst": -10}} |
| good.salt | Salt | 10 per 10 sila | 250 | invented |  |
| good.reed_mats | Reed mats | 15 per 1 count | 7500 | invented |  |
| good.bitumen | Bitumen | 90 per 1 count | 6000 | invented |  |
| good.sheep | Sheep | 232 per 1 count | 0 | attested |  |
| good.beer | Beer | 45 per 10 sila | 250 | attested | {"food": {"satiety": 5, "thirst": 35}} |
| good.baked_brick | Baked bricks | 60 per 100 count | 300 | invented |  |
| good.straw_clay | Straw and clay for re-plastering a roof | 30 per 1 count | 3000 | invented |  |
| good.carnelian | String of carnelian beads | 360 per 1 count | 10 | invented |  |
| good.ox | Ox | 2270 per 1 count | 0 | attested |  |
| good.cow | Cow | 1246 per 1 count | 0 | attested |  |
| good.calf | Calf | 270 per 1 count | 0 | attested |  |
| good.goat | Goat | 135 per 1 count | 0 | attested |  |
| good.pig | Pig | 198 per 1 count | 0 | attested |  |
| good.lamb | Lamb | 31 per 1 count | 0 | attested |  |
| good.donkey | Donkey | 2700 per 1 count | 0 | invented |  |
| item.bread | Flat bread | 1 per 1 count | 100 | invented | {"food": {"satiety": 25, "thirst": 0}} |
| item.beer_bowl | A bowl of beer | 5 per 1 count | 200 | inferred | {"food": {"satiety": 5, "thirst": 35}} |
| item.stew | Bowl of mutton stew | 4 per 1 count | 200 | invented | {"food": {"satiety": 35, "thirst": 10}} |
| item.grilled_fish | Grilled fish | 2 per 1 count | 100 | invented | {"food": {"satiety": 20, "thirst": 0}} |
| item.onions | Onions and leeks | 1 per 1 count | 100 | invented | {"food": {"satiety": 5, "thirst": 0}} |
| item.tunic | Fringed woollen tunic | 360 per 1 count | 200 | invented | {"clothing": {"slot": "garment", "warmth": 1, "quality": 2}} |
| item.shawl | Shawl | 180 per 1 count | 200 | invented | {"clothing": {"slot": "cloak", "warmth": 2, "quality": 2}} |
| item.sandals | Sandals | 30 per 1 count | 200 | invented |  |
| item.sleeping_mat | Sleeping mat and blanket | 20 per 1 count | 200 | invented |  |
| item.jar | Storage jar | 6 per 1 count | 200 | invented |  |
| item.copper_knife | Copper knife | 90 per 1 count | 200 | invented | {"weapon": {"attack": 2, "damage": 1, "guard": 1}} |
| item.copper_bowl | Copper bowl | 120 per 1 count | 200 | invented |  |
| item.scale_weights | Hand scale and weights | 540 per 1 count | 200 | invented |  |
| item.cylinder_seal_cutting | A cylinder seal, cut to order | 360 per 1 count | 200 | invented |  |
| item.clay_plaque | Clay plaque of a god | 3 per 1 count | 200 | invented |  |
| item.club | Wooden club with a stone head | 20 per 1 count | 200 | invented | {"weapon": {"attack": 3, "damage": 2, "guard": 2}} |
| item.axe | Copper axe | 270 per 1 count | 200 | invented | {"weapon": {"attack": 5, "damage": 2, "guard": 2}} |
| item.curved_sword | Curved sword | 540 per 1 count | 200 | invented | {"weapon": {"attack": 8, "damage": 3, "guard": 4}} |
| item.false_weights | Second set of weights | 360 per 1 count | 200 | invented |  |
| item.amulet_lamma | Lamma figure | 6 per 1 count | 200 | invented |  |
| item.amulet_enki | Enki stone | 6 per 1 count | 200 | invented |  |
| item.amulet_dead | Clay bead for the dead | 6 per 1 count | 200 | invented |  |
| item.household_figurine | Clay figure of the family's god | 10 per 1 count | 200 | invented |  |

Services: rent_house 18/month, rent_wing 7/month, rent_upstairs 10/month, storage 20/month, labour_day 6/day, labour_month 180/month, porter_day 6/day, donkey_hire 10 sila barley/day, donkey_driver 10/day, boat_hire 30/day, small_boat_hire 6/day, boat_passage 30/trip, scribe_tablet 18/tablet, scribe_letter 6/use, scribe_reading 10/use, witness 3/use, school 30/use, tutor 20/use, healer_asu 30/use, purification 60/use, diviner 90/use, plasterer 6/day, lodging 2/night (grains unless noted).

## 7. Law, standing, fighting (docs/engine/README.md §11, §12, §19)
**What v1 has**
- **Deeds and witnesses (§12.3):** each standing-changing act makes a deed `{kind, actor, victim, place, t, witnesses, known_by, public_in}`. Witnesses are the people present. Each dawn for 30 days each knower has a 30% chance to tell one contact in the same district or faction. A faction reacts once two members or one `leader` know. An unwitnessed victim identifies you at 20% + 10% per person who saw you nearby (max 80%). This is a ready basis for "heat".
- **Standing (§12.1):** ward, merchants, temple, garrison, each -100..100; bands shunned <= -50, suspect -49..-20, unknown, known >= 20, trusted >= 50. Suspect with the garrison = stopped and questioned at the gate; shunned = searched at the gate and 10% a visit of a false charge; shunned merchants refuse to trade except at +25%.
- **Selected deltas (ward/merchants/temple/garrison):** wound a free person -10/-5/-3/-8; kill -30/-20/-10/-20; wrongful seizure -10/-5/-3/-5; false weights -5/-15/-3/0; forgery -20/-25/-10/-5; drive off a robber +5/0/0/+3.
- **Penalties by victim's class (§19.3, amounts invented):** wounded awilum 10 shekels, mushkenum 5, wardum 2 to the owner; killed awilum or mushkenum = capital charge (or 1 mina composition, 50% chance accepted), wardum 25 shekels to the owner. Self-defence and killing a night intruder in your house are not charged. Wrongful entry 5 shekels; wrongful seizure 20 shekels; forged tablet 10 shekels. Unpaid fines become a debt; there is no debt prison.
- **Courts:** elders at the Gate of Nanna (days 1, 3), judges at the Ningublaga temple (days 2, 4), oaths at the Dublamah. A capital suspect is held at the venue until the next session; conviction ends the game.
- **Fighting (§19):** one opponent, turn-based, 6 rounds, vigour 6. Moves: strike, guard, grapple, flee, yield, speak. Weapons (attack/damage/guard): knife 2/1/1, club 3/2/2, axe 5/2/2, curved sword 8/3/4, unarmed damage 1. NPC style depends on `traits.temper`. Afterwards spare, bind, take the purse, or kill. Wounds: bruised, wounded, grievous.

**What v1 lacks:** pursuit, patrols, guards reacting on sight, arrest, stealth, pickpocketing as a system, a heat meter, multiple opponents.

**Mapping [suggestion]:** heat per witnessed deed -> bystanders shout -> ward men (Erība-Sîn, club) at 1 star -> garrison redu soldiers (Rīš-Šamaš, axe; Marduk-lamassašu, curved sword) from `place.gate_tower_post` at 2-3 -> Abisum's troops at 4+. Caught = fine by victim's class or a scene before the elders. Cool off by breaking line of sight, paying composition, or offerings. Redu soldiers as witnesses and enforcers are attested at Ur; a police force is not, so keep the marks honest. Named garrison people are few: 6 principals (Abisum, Marduk-lamassašu, Rīš-Šamaš, the gatekeeper Nergal-ḫāzir, the toll officer and a scribe) and 5 townsperson soldiers, who have `weapon: null`; anonymous soldiers would be new.

Law texts that suit missions (law.*, all "attested" as law text, mostly not proven in use at Ur): lh_16 harbouring a runaway, lh_9_11 stolen goods and producing the seller, lh_7 / le_40 buying without witnesses, le_50 keeping a stray, lh_23_24 community compensates robbery, lh_265 rebranded livestock (tenfold), lh_112 carrier who keeps goods (fivefold), lh_14 child theft.

## 8. Time, seasons, festivals, ending
- Six watches: dawn, morning, midday, afternoon, evening, night. Four playable days a month (written as days 1, 8, 15, 22). Day 0 = 1/VIII/Si 10. 20 months, VIII Si 10 to III Si 12 (Oct-Nov 1740 to May-June 1738).
- Weather per month: `rain_bp` (chance of rain per day, out of 10,000), flags `cold, hot, flood, dust`, `tags` for scenery. Modern proxies: summer 43-47 C, January lows about 6 C, about 100 mm of rain a year. River lowest in autumn, highest in months I-II.

| Month | Name | Season | Tags | Rain bp | Flags | Festivals (rite@game day) | Work |
|---|---|---|---|---|---|---|---|
| si10_08 | APIN.DU₈.A | autumn | sowing, first-rains | 1500 | - | - | Ploughing and barley sowing; reed-cutting in the marshes; the date harvest just past |
| si10_09 | GAN.GAN.È | winter | rains, mud, cold | 3000 | cold | shuessa@3 | Sowing finishes; first irrigation of the young barley |
| si10_10 | AB.È | winter | rains, mud, cold | 3500 | cold | ezem_mah@3 | Irrigation; canal clearing by corvée |
| si10_11 | ZÍZ.A | winter | rains, green | 3000 | cold | - | Irrigation; weeding; lambing begins |
| si10_12 | ŠE.KIN.KU₅ | winter | rains, green | 2500 | - | - | Shearing of the temple flocks; barley heading |
| si11_01 | BÁR.ZÀ.GAR | spring | flood, gold | 1500 | flood | first_fruits@1, akitu_harvest@2, usag_ningal@3, procession_eridu@3, great_lamentation_i@4 | Barley harvest begins; threshing; oxen hired out |
| si11_02 | GU₄.SI.SÁ | spring | flood, harvest | 800 | flood | elunum_ningal@3 | Harvest and threshing; sesame sowing prepared |
| si11_03 | SIG₄.GA | summer | stubble, heat | 200 | hot | - | Harvest ends; brick-making season; sesame sown |
| si11_04 | ŠU.NUMUN.A | summer | dust, glare | 0 | hot, dust | great_lamentation_iv@3 | Sesame tended; fields fallow after harvest; canal maintenance |
| si11_05 | NE.NE.GAR | summer | dust, glare | 0 | hot, dust | - | Sesame harvest begins; dates ripening |
| si11_06 | KIN.ᵈINANNA | summer | dust, glare | 0 | hot, dust | ninazu_priestesses@3 | Date harvest; sesame harvest ends; oil pressing |
| si11_07 | DU₆.KÙ | autumn | date-harvest | 200 | hot | akitu_sowing@2, boat_of_light@3 | Ploughing begins |
| si11_08 | APIN.DU₈.A | autumn | sowing, first-rains | 1500 | - | - | Barley sowing; reed-cutting |
| si11_09 | GAN.GAN.È | winter | rains, mud, cold | 3000 | cold | shuessa@3 | Sowing ends; irrigation |
| si11_10 | AB.È | winter | rains, mud, cold | 3500 | cold | ezem_mah@3 | Irrigation; canal corvée |
| si11_11 | ZÍZ.A | winter | rains, green | 3000 | cold | - | Irrigation; lambing |
| si11_12 | ŠE.KIN.KU₅ | winter | rains, green | 2500 | - | - | Shearing |
| si12_01 | BÁR.ZÀ.GAR | spring | flood, gold | 1500 | flood | first_fruits@1, akitu_harvest@2, usag_ningal@3, procession_eridu@3, great_lamentation_i@4 | Barley harvest begins; threshing |
| si12_02 | GU₄.SI.SÁ | spring | flood, harvest | 800 | flood | elunum_ningal@3 | Harvest |
| si12_03 | SIG₄.GA | summer | stubble, heat | 200 | hot | - | Harvest ends; brick-making season |

New moon and full moon offerings fall on days 1 and 3 of every month. Rites and places:
- `rite.akitu_harvest` Akītu of the harvest, for Nanna: place.ziggurat_terrace, place.nanna_great_court
- `rite.first_fruits` First fruits, when Nanna eats the new barley: place.nanna_great_court
- `rite.usag_ningal` Ú.SAG of Ningal, the laments in the high grass: place.ningal_temple, place.temple_date_grove
- `rite.procession_eridu` Procession to Eridu: place.great_gate
- `rite.great_lamentation_i` Great lamentation, circling the city: all
- `rite.elunum_ningal` Elūnum of Ningal: place.ningal_temple
- `rite.great_lamentation_iv` Great lamentation, when birds are given to Nanna: all
- `rite.ninazu_priestesses` Festival of Ninazu for the dead en-priestesses: place.en_cemetery, place.sheepfold
- `rite.akitu_sowing` Akītu of the sowing, with the great lamentation: place.ziggurat_terrace
- `rite.boat_of_light` Festival of the boat of light, Nanna's boat: place.boat_landing
- `rite.shuessa` Festival of ŠU.EŠ.SA: place.nanna_great_court
- `rite.ezem_mah` EZEM MAH, the sublime festival: place.ziggurat_terrace, place.nanna_great_court
- `rite.new_moon` New-moon offerings to Nanna: place.family_house, place.hendursag_chapel, place.ninshubur_chapel
- `rite.full_moon` Full-moon offerings: place.hendursag_chapel, place.ninshubur_chapel

Ambient street events (events.json `kind: ambient`, ready-made world events): `dyke_breach` A dyke has broken in the night; water stands over a field of barley.; `scale_off` At a booth two men quarrel: the trader's scale will not balance against the buyer's stones…; `boat_aground` A cargo boat has run aground on a bar below the landing, and the crew are in the water to …; `sandstorm` A sandstorm blows in from the desert; the booths put up their shutters.; `cold_wind` A cold north wind cuts through every shawl in the street.; `mud_lanes` The lanes have turned to mud, and refuse washes up against the thresholds.; `fish_glut` The fishermen have had a great catch; fish is cheap at the landing today.; `date_glut` Dates are falling in the grove faster than they can be gathered, and they are cheap today.; `tavern_brawl` In the tavern, soldiers and porters come to blows over a jar of beer.; `requisition` Soldiers lead off a man's donkey and two sacks of barley, "for the king".; `herald` A herald cries a runaway slave girl through the lanes, and the penalty for anyone who hide…; `wedding` A marriage feast in the lane: the bride's gifts go past in baskets.; `birth` A child is born in the ward, and neighbours carry bread and oil to the house.; `eclipse` In the night the moon darkens, and wailing rises from the roofs.; `birds_ziggurat` A great flock of birds wheels about the ziggurat.; `seal_lost` A man searches the lane on his knees: his cylinder seal has slipped its cord.; `tablet_cracked` A neighbour shows you a tablet the damp has cracked across the middle and asks if it still…; `wall_collapse` A neighbour's wall has slumped into the lane after the rain; men are digging out the brick…; `vault_dug` In the night robbers dug open the vault of a shut house.; `beggar` A beggar asks you for bread, in the name of the god.; `price_spike` Barley has gone up at the booths overnight.; `boat_north` A boat comes in from upriver with news from Larsa and Babylon, and northern goods.; `well_low` The well is low; the water comes up thick with mud.; `lost_child` A child is missing; neighbours call its name through the lanes.; `adultery_accusation` At the Gate of Nanna a man shouts that his neighbour's wife has lain with another man.; `royal_letter` In the assembly a letter of the king is read aloud, and the merchants fall silent.

**The ending (§15):** hidden `end_day` = 68 + 0..7, i.e. months I-II of Si 12 (spring 1738). Foreshadowing rumours from IX Si 11. At dawn the city empties and the player chooses what and whom to take: silver, tablets, household gods, up to four helped townspeople. Then a factual epilogue and `codex.coda`. Historically attested: houses abandoned after year 11 without time to take much, vaults looted straight after, No. 7 Quiet Street burned in year 12, last tablet 3/VIII/Si 12. Who did it and why is not known, so v2 should not invent a culprit as fact.

## 9. Codex
Entry: `{id, topic, title, body, unlock, spoiler, mark, source, ask?, note?}`. `unlock` is `start`, `ask` (heard from someone; words in `ask`), `ending`, or a trigger such as `first_enter:place.ziggurat_terrace`, `first_meet:person.abisum`, `first_sale`, `first_rain`. The `first_enter`/`first_meet` ones map directly to 3D discoveries; `start` and `ask` ones would need a place or object **[suggestion]**. 5 are `spoiler: true` (ending only).
Total 144. Unlock: ask 60, start 30, first_enter 22, first_meet 5, ending 5, first_purchase 2, first_sale 2, first_loan_made 2, first_pre_edict_tablet 2, first_rebel_date 2, first_tablet_written 2, first_rain 1, first_silver_weighed 1, first_price_season_turn 1, first_payment_received 1, royal_pass_shown 1, first_overloaded 1, first_hearing 1, first_default 1, first_search_attempt 1, first_night_home 1.

**places** (18): `codex.city_oval` Ur in 1740 [start]; `codex.ziggurat` The Etemenniguru [first_enter:place.ziggurat_terrace]; `codex.precinct` The precinct of Nanna [ask]; `codex.gipar` The Gipar [first_enter:place.gipar_court_c7]; `codex.ganunmah` The Ganunmah [first_enter:place.ganunmah]; `codex.dublamah` The Dublamah, where oaths are sworn [first_enter:place.dublamah]; `codex.gate_of_nanna` The gate of Nanna [first_enter:place.gate_of_nanna]; `codex.ningublaga_court` Trial in the court of Ningublaga [first_enter:place.ningublaga_temple]; `codex.wall_and_rampart` The wall of Ur [ask]; `codex.wall_demolition` Destroying the wall [first_enter:place.south_tower_rubble]; `codex.karum` The kārum [first_enter:place.merchants_assembly]; `codex.southern_quarter` The southern quarter [start]; `codex.streets` Streets [ask]; `codex.street_of_amurrum` The street of Amurrum [ask]; `codex.wayside_chapels` Corner chapels [first_enter:place.hendursag_chapel]; `codex.five_ways_pedestal` The pedestal at the Five Ways [first_enter:place.ninshubur_chapel]; `codex.enki_temple` The temple of Enki [first_enter:place.enki_temple]; `codex.en_cemetery` The burial ground of the en-priestesses [first_enter:place.en_cemetery]

**houses** (9): `codex.houses` A house at Ur [first_enter:place.family_house]; `codex.main_room` The main room [ask]; `codex.family_vault` The dead under the floor [first_enter:place.family_house]; `codex.roofs` Roofs and the rains [ask]; `codex.doors` Doors [ask]; `codex.furniture` What was in a house [start]; `codex.dress` Dress [ask]; `codex.health` Health and healers [ask]; `codex.storeys` One storey or two? [start]

**food** (5): `codex.kitchens` Ovens and bread [ask]; `codex.food` Food [ask]; `codex.beer` Beer [first_purchase]; `codex.fish` Fish [ask]; `codex.water` Water [ask]

**calendar** (4): `codex.seasons` The year at Ur [first_rain]; `codex.festivals` The festival year [ask]; `codex.month_names` The names of the months [ask]; `codex.year_names` Year names [first_rebel_date]

**money** (19): `codex.weighing_silver` Weighing silver [first_sale]; `codex.shekel` The shekel and the mina [first_silver_weighed]; `codex.sealed_bags` Sealed silver [ask]; `codex.barley_money` Barley as money [first_purchase]; `codex.barley_prices` The price of barley [first_price_season_turn]; `codex.prices_averages` Where the game's prices come from [start]; `codex.wages` Wages [ask]; `codex.rents` Rents [ask]; `codex.slave_prices` The price of a person [ask]; `codex.transport_costs` What carrying cost [ask]; `codex.loans_at_ur` Loans at Ur [first_loan_made]; `codex.qiptum` Credit on trust [first_loan_made]; `codex.interest` Interest [ask]; `codex.year8_edict` The king's decree of year 8 [first_pre_edict_tablet]; `codex.which_debts_survive` Which debts survived [first_pre_edict_tablet]; `codex.misharum` Equity and justice [ask]; `codex.after_decree` "After the decree of the king" [ask]; `codex.rebel_dates` Tablets dated by the rebel [first_rebel_date]; `codex.lost_tablets` Lost tablets [ask]

**trade** (12): `codex.merchants_of_ur` Merchants of Ur [first_payment_received]; `codex.chiefs_of_merchants` The chiefs of merchants [ask]; `codex.sin_mustal` Sîn-muštal [ask]; `codex.tablet_of_the_king` The tablet of the king [royal_pass_shown]; `codex.miksum` The boat toll [ask]; `codex.donkeys_and_boats` Donkeys and boats [first_overloaded]; `codex.road_north` The road north [ask]; `codex.tin_and_textiles` Tin and textiles [first_sale]; `codex.dilmun_ended` The end of the Gulf trade [ask]; `codex.ea_nasir` Ea-nāṣir [start]; `codex.partnerships` Partnerships [ask]; `codex.agents` The travelling agent [ask]

**law** (19): `codex.envelopes` Tablet and envelope [first_tablet_written]; `codex.seals` Cylinder seals [first_tablet_written]; `codex.witnesses` Witnesses [ask]; `codex.oaths` Oaths [first_hearing]; `codex.courts` Who judged [ask]; `codex.no_named_judge` Who held office in 1740 [start]; `codex.claim_against_house` A claim against the house [ask]; `codex.tablet_of_no_claim` The tablet of no claim [ask]; `codex.sealed_verdicts` Old verdicts stand [ask]; `codex.distraint` Distraint [first_default]; `codex.pledges` Pledges [first_meet:person.warad_amurrum]; `codex.house_search` Searching a house [first_search_attempt]; `codex.gipar_stela` Hammurabi's stela at Ur [first_enter:place.gipar_court_c7]; `codex.kings_decree` "According to the decree of the king" [ask]; `codex.stolen_goods` Finding stolen goods [ask]; `codex.river_ordeal` The river ordeal [ask]; `codex.uet5_9` The letter about the wife and daughter [start]; `codex.no_debt_prison` No debt prisons [ask]; `codex.bribery` Bribery [ask]

**people** (12): `codex.classes` Three kinds of people [first_meet:person.eriba_sin]; `codex.how_people_became_slaves` How people became slaves [first_meet:person.ahassunu]; `codex.guarantor_oaths` The brothers' oath [ask]; `codex.pestle` Crossing the pestle [start]; `codex.runaways` Runaways [ask]; `codex.ransom` Ransom [ask]; `codex.women` Women [start]; `codex.names` Names [start]; `codex.ward` The ward [ask]; `codex.corvee` Corvée [ask]; `codex.absent_husbands` Wives of absent men [ask]; `codex.soldiers` Soldiers [ask]

**gods** (11): `codex.nanna` Nanna [ask]; `codex.ningal` Ningal [ask]; `codex.prebends` Prebends [first_enter:place.ganunmah]; `codex.no_en_priestess` The empty Gipar [ask]; `codex.personal_god` The personal god [first_enter:place.hendursag_chapel]; `codex.kispum` Offerings to the dead [first_night_home]; `codex.purifiers` The purification priests [first_enter:place.purification_priests_house]; `codex.divination` Divination [first_enter:place.diviners_house]; `codex.humbaba_faces` Demon faces [ask]; `codex.ningal_rota` The last tablet of Ur [ending, SPOILER]; `codex.journey_symbol` The journey of a divine symbol [ask]

**writing** (5): `codex.numbers` Numbers [first_meet:person.awil_ilim]; `codex.sign_shapes` What the signs looked like [start]; `codex.literacy` Who could read [ask]; `codex.schools` Schools in houses [first_enter:place.school_house]; `codex.quiet_street_7` The purifiers' house [first_enter:place.purification_priests_house]

**history** (24): `codex.larsa_dynasty` The house of Kudur-mabuk [start]; `codex.babylonian_rule` Babylon at Ur [start]; `codex.samsu_iluna` Samsu-iluna [ask]; `codex.revolt` The revolt [ask]; `codex.rim_sin_ii` Rim-Sin II [ask]; `codex.abisum` Abisum, the general [first_meet:person.abisum]; `codex.reconquest` The reconquest [ask]; `codex.uruk` Uruk [ask]; `codex.kassites` The Kassites [start]; `codex.nippur_panic` Panic at Nippur [start]; `codex.who_ended_city` Who ended Ur [ending, SPOILER]; `codex.river_course` Where the river ran [start]; `codex.ziggurat_top` The top of the ziggurat [first_enter:place.ziggurat_terrace]; `codex.population` How many people lived at Ur [start]; `codex.sin_mustal_fate` What happened to Sîn-muštal [ask]; `codex.why_abandoned` Why Ur was not resettled [ending, SPOILER]; `codex.no_branding` No branding [start]; `codex.eye_for_an_eye` "An eye for an eye" [start]; `codex.sacred_prostitution` "Sacred prostitution" [start]; `codex.pazuzu` Pazuzu at Ur [start]; `codex.house_of_abraham` The "House of Abraham" [start]; `codex.camels_coins` Camels, coins and iron [start]; `codex.rim_sin_not_king_of_ur` Rim-Sin II was not "king of Ur" [start]; `codex.burned_chapel` Who burned the Hendursag chapel [ending, SPOILER]

**record** (6): `codex.map_composite` The map is a composite [start]; `codex.evidence_marks` Marks of evidence [start]; `codex.standing` Standing [start]; `codex.rumours` Rumours [start]; `codex.calendar_simplified` How the game keeps the calendar [start]; `codex.coda` What the record says [ending, SPOILER]

## 10. Loader and reuse
- `content/loader.ts`: `loadContent(dir?) -> {content: ContentSet, problems, raw}`. The full set including hidden fields. **Node only** (`node:fs`, `node:path`, `node:url`) plus npm `@unicode/unicode-16.0.0`. Not for the browser. Types: `engine/types/content.ts` (`ContentSet`, `Place`, `Person`, `Townsperson`, `Job`, ...).
- `content/bundle.ts`: `buildBundle(content)`. Pure TS, no Node or npm imports. It is a spoiler-safe whitelist. My run over the raw files: 2.17 MB in, 0.96 MB out, of which artifacts 0.52 MB.
  - **Kept:** districts, legend, places (with fees/services/actions), people and townspeople identity + `public` + `looks`, spots, goods, services, months, rites, codex (non-spoiler, 139), laws, remedies, powers, lessons, glossary, templates, scenario basics, artifacts and index.
  - **Dropped entirely:** jobs, events, rumours, hooks/beats.
  - **Stripped:** every `note`; people's `schedule`, `aims`, `secrets`, `knows`, `traits`, `weapon`, `household`; townspeople's also `age`, `voice`, `ties`, `at_end`; `places.who`; month `documented`; law `consequence`; good `market_depth`.
- `engine/index.ts`: pure TS (no `node:` import anywhere in engine/). Exports `newGame, apply, viewOf, buildIndex, setup, stateHash, ...`. Tested: bundles for the browser (290 KB minified). `buildIndex` over the raw files gave 213 people and 376 hooks.
- v1's static build does this already: `web/src/static-main.ts` fetches a full `content-set.json`, then `buildIndex(set)`.

**Recommendation [suggestion]:** in v2, `import townspeople from "../../back-to-ur/content/data/townspeople.json"` (tested with rolldown, Vite 8's bundler), type with `import type ... from engine/types/content.ts`, and drop `note`, `secrets` and `artifacts` in a small build step to cut the payload. Glyphs: signs.json has only Unicode names; resolve them at build time with `content/unicode.ts` or take them from `buildBundle` output fed by `loadContent`.

Pure helpers worth importing: `engine/calendar.ts` (dates, watches), `engine/schedule.ts` (`scheduledPlace`, `placeOpen`; `whereIs`/`townWhere` need a GameState), `engine/town.ts` (`currentBeat(idx, person, day)`), `web/src/figures/spec.ts`, `web/src/palette.ts`. With Vite, serving files outside the v2 root in dev needs `server.fs.allow`. v1's tsconfig sets `allowImportingTsExtensions` and `resolveJsonModule`; v2's must too. The root tsconfig includes only back-to-ur.

GitHub Pages: `.github/workflows/pages.yml` publishes only the v1 static build (`bin/ur build-static --out _site`) on push to main; v2 needs its own step or subfolder.

## 11. Licensing (NOTICE.md)
- Original code, docs and writing: MIT.
- Fonts in `web/fonts/` (2.0 MB: Gentium Plus, Gentium Book Plus, Noto Sans Cuneiform): SIL OFL 1.1; ship the `OFL-*.txt` files with them.
- Images in `web/artifacts/` (30 MB, 44 entries): per-image licence, holder and credit in artifacts.json `images[]` and `web/artifacts/CREDITS.md`. By image: CC BY-SA 4.0 31, CC BY-NC-SA 4.0 14, CC0 1.0 (Met Open Access) 8, CC0 6, Public domain 5, CC BY-SA 3.0 4, CC BY 3.0 3, CC BY 4.0 2, CC0 1.0 2, CC BY-SA 3.0 fr 1, CC BY 2.5 1.
- The CC BY-NC-SA images (British Museum) cannot be used commercially. CC BY-SA images turned into textures would make those textures share-alike. **[suggestion]** for 3D textures use only CC0/public domain images or procedural ones, and show the photos only as credited codex pictures.
- CDLI transliterations in the data are reused with credit under each source's terms, recorded beside each text.
