# Content data (stage-1 seed)

The engine's world, rendered from `docs/world/*.md` into the twenty JSON files the engine loads
(`docs/engine/README.md` §3). `bin/ur check-content` validates this directory against
`../schemas/<kind>.schema.json` and the cross-file checks of §3.18. `docs/` is the source of truth:
when a world document changes, re-render the affected file and run `bin/ur check-content`.

## What this seed contains

This is the stage-1 seed, enough to start and play the opening. It is complete where the map
and checks demand it and minimal elsewhere:

- **Complete:** all six districts with their real maps and exits; the shared legend; all 55
  places (name, kind, open watches, verbs, terms from `places.md` machine data); all 75 learnable
  signs; all 20 months; the 14 rites; the year names the game needs; all codex entries of
  `codex.md`; all 14 powers; the goods and services of `goods.md` machine data (single-id rows
  and the items the scenario and booths need); the fortune and dream texts of every row.
- **Minimal:** four people (`person.ipiq_marduk`, `person.beltani`, `person.sin_remeni`,
  `person.amat_ninsun`); the lessons whose speaker and trigger refer only to them; one template
  (`tablet.kings_tablet`), so the scenario carries only the tablet of the king (its letters,
  receipts and the house basket need templates of later stages); one job
  (`job.errand_weigh_silver`); one law; two remedies; one rumour.
- **Seed simplifications:** a place's `who` lists only seeded people; a `terms.goods` entry or
  `terms.remedies` entry is kept only when that good or remedy is seeded; a verb is dropped when
  the place has no term to back it (check-content rule 2). A month's `documented` row is one
  entry carrying the whole row. Year-name `signs` are unlisted tokens plus LUGAL. Codex entries
  about people who are not yet seeded unlock with `ask`.

## Extension: `scenario.player.names_allowed_signs`

§3.16 says a chosen name is written with the same rule as `name_signs`, but gives the scenario
no place to put those signs. `names_allowed_signs` maps each allowed name to its signs (people.md
rule: DIŠ, the divine element's signs, the rest unlisted). It is optional; a name without an entry
is written as one unlisted token.

## Files and shapes

Every entity has `id` (`<prefix>.<lower_snake>`, at most 47 characters after the dot), `mark`
(attested | inferred | invented), `source` (required unless invented) and an optional `note`
(never sent to the client). Amounts are integers: silver in grains (180 to the shekel), barley in
sila, chances in basis points.

### `districts.json` — array of districts (engine §3.1)

`id` `district.*`; `name`; `outer` (outside the walls); `map` (array of equal-length strings, 16–96 wide, 12–64 high; characters from `legend.json`, the district's place letters and exit digits); `places` (letter → place id); `exits` (`digit`, `at` [x, y], `to` district, `to_digit`, optional `mode` walk|boat and `moments` 1–18, default 6); `mark`, `source`.

```json
{
 "id": "district.karum",
 "name": "The Quay",
 "outer": true,
 "map": [
  "~~~~;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;;",
  "~~~~;...=========== .==========,;;;;;;;;",
  "~~~~&...=---------= .=--------=,===;===;",
  "… (28 rows of 40 characters in all)"
 ],
 "places": {
  "A": "place.toll_station",
  "B": "place.merchants_assembly",
  "C": "place.tavern_reed_boat",
  "D": "place.house_of_sin_remeni_rival",
  "E": "place.boat_landing",
  "F": "place.quay_market",
  "G": "place.house_of_sin_mustal",
  "H": "place.quay_storehouse",
  "I": "place.donkey_yard",
  "J": "place.fish_landing",
  "K": "place.uruk_huts"
 },
 "exits": [
  {
   "digit": "1",
   "at": [
    0,
    12
   ],
   "to": "district.rampart",
   "to_digit": "1"
  },
  {
   "digit": "2",
   "at": [
    6,
    27
   ],
   "to": "district.fields",
   "to_digit": "1"
  }
 ],
 "mark": "inferred",
 "source": "inferred — The harbour quarter outside the walls where boats tie up, goods are landed and weighed, tolls are taken and merchants meet. Loans at Ur were made repayable \"at the quay of Ur\", four of them \"at the market rate\" (attested — R1738, ARCHIBAB 4 p. 388). Land \"of the kārum\" is contrasted with land \"of the inside of the city\", a \"house of the kārum\" is leased, and the en-priestess Enanedu once gave land \"inside the orchard of the kārum\" (attested — R1738, ARCHIBAB 4 pp. 411–413). Oppenheim and Barrele"
}
```

### `legend.json` — object: one character → tile (§3.1)

`tile` id; `walk` yes|no|slow|inside|beside; `mark`, `source`.

```json
{
 ".": {
  "tile": "street",
  "walk": "yes",
  "mark": "attested",
  "source": "attested — R1740 (UE VII pp. 15–17)"
 }
}
```

### `places.json` — array of places (§3.2)

`id`; `name`; `district`; `letter` (as on the district map); `kind`; `who` (person ids); `owner`?; `open` (watches); `closed_on_festivals`; `dress` 0–3; `actions` (place verbs); `terms`? (`goods` [{good, sells, buys}], `keeper`, `fees`, `court` {venue, days, watches}, `hire` service ids, `remedies`, `healer` asu|ashipu, `school`, `standard_weights`, `stall`, `water`); `field`? {yield_sila}; `sealed`?; `mark`, `source`.

```json
{
 "id": "place.quay_market",
 "name": "The Quay Booths",
 "district": "district.karum",
 "letter": "F",
 "kind": "market",
 "who": [
  "person.beltani",
  "person.sin_remeni"
 ],
 "open": [
  "dawn",
  "morning",
  "midday",
  "afternoon"
 ],
 "closed_on_festivals": false,
 "dress": 0,
 "actions": [
  "buy",
  "sell",
  "weigh",
  "talk"
 ],
 "terms": {
  "goods": [
   {
    "good": "good.salt",
    "sells": true,
    "buys": false
   },
   {
    "good": "good.reed_mats",
    "sells": true,
    "buys": false
   },
   {
    "good": "good.dates",
    "sells": true,
    "buys": false
   },
   {
    "good": "item.onions",
    "sells": true,
    "buys": false
   },
   {
    "good": "item.sleeping_mat",
    "sells": true,
    "buys": false
   },
   {
    "good": "good.straw_clay",
    "sells": true,
    "buys": false
   },
   {
    "good": "item.bread",
    "sells": true,
    "buys": false
   },
   {
    "good": "item.beer_bowl",
    "sells": true,
    "buys": false
   }
  ],
  "keeper": "person.beltani",
  "standard_weights": true
 },
 "mark": "inferred",
 "source": "inferred — R1738: loans repayable \"at the quay of Ur, at the market rate\" imply a market at the quay; R1740: \"No market square ... is attested [silent]\". The booths are invented."
}
```

### `people.json` — array of people (§3.3)

`id`; `name`; `name_signs` (sign ids and {"unlisted"} tokens); `father`; `sex`; `class`; `role`; `home`; `faction`; `leader`; `schedule` (all six watches → place id, `home` or `away`); `schedule_overrides`; `traits` (hidden); `household` (hidden budget); `seal` {formula, signs} or null; `secrets` (hidden); `weapon`; `flight`; `rebel_associate`; `aims`, `knows` (hidden); `public` {appearance, bio}; `mark`, `source`.

```json
{
 "id": "person.ipiq_marduk",
 "name": "Ipiq-Marduk",
 "name_signs": [
  "sign.n1",
  {
   "unlisted": "i-pi-iq"
  },
  "sign.an",
  {
   "unlisted": "amar.utu"
  }
 ],
 "father": null,
 "sex": "m",
 "class": "awilum",
 "role": "toll_inspector",
 "home": "place.toll_station",
 "faction": "garrison",
 "leader": false,
 "schedule": {
  "dawn": "place.boat_landing",
  "morning": "place.toll_station",
  "midday": "place.toll_station",
  "afternoon": "place.merchants_assembly",
  "evening": "place.tavern_reed_boat",
  "night": "place.toll_station"
 },
 "schedule_overrides": [],
 "traits": {
  "honesty": 55,
  "piety": 45,
  "temper": 50
 },
 "household": {
  "income_grains": 900,
  "expenses_grains": 700,
  "savings_grains": 2700,
  "barley_sila": 900,
  "harvest_income_grains": 0
 },
 "seal": {
  "formula": "servant of Samsu-iluna",
  "signs": [
   "sign.n1",
   {
    "unlisted": "i-pi-iq"
   },
   "sign.an",
   {
    "unlisted": "amar.utu"
   },
   "sign.arad",
   "sign.lugal",
   {
    "unlisted": "sa-am-su-i-lu-na"
   }
  ]
 },
 "secrets": [
  {
   "id": "toll_gift",
   "text": "He takes a gift of a few grains per shekel on top of the toll and records less than he collects; he owes Bēltāni for a month of beer and has promised her a toll pass for her cousin's boat.",
   "discover": [
    "talk",
    "rumour"
   ],
   "mark": "invented"
  }
 ],
 "weapon": "item.club",
 "flight": "stay",
 "rebel_associate": false,
 "aims": "To send to Babylon what the palace expects and keep a little; to find Sîn-muštal's accounts, because the palace holds his arrears against the kārum.",
 "knows": [
  {
   "fact": "boats",
   "text": "Every boat that has landed since month VIII; which merchants carry a tablet of the king."
  },
  {
   "fact": "arrears",
   "text": "The palace reckons Sîn-muštal owed old arrears in minas."
  }
 ],
 "public": {
  "appearance": "A Babylonian official at a table under a reed awning, with a hand scale and two soldiers.",
  "bio": "Royal toll officer at the quay; collects the toll on boats and checks the tablet of the king."
 },
 "mark": "invented",
 "source": "people.md; the toll officer and the tablet of the king attested elsewhere — R1740 (AbB 2 84; Weszeli pp. 97–98)"
}
```

### `goods.json` — array of goods and items (§3.4)

`id` `good.*` or `item.*`; `name`; `unit`; `price_qty`; `base_price_grains`; `seasonal` (12 permille factors, months I–XII); `lot`; `bulk_milli`; `market_depth`; `shelf_days`; `decay_bp`; optional `food`, `clothing`, `weapon`, `amulet` {domain}, `household_god`, `weights`, `material`; `mark`, `source`.

```json
{
 "id": "good.barley",
 "name": "Barley",
 "unit": "sila",
 "price_qty": 300,
 "base_price_grains": 180,
 "seasonal": [
  400,
  400,
  400,
  400,
  400,
  660,
  660,
  660,
  660,
  660,
  660,
  660
 ],
 "lot": 10,
 "bulk_milli": 200,
 "market_depth": 3000,
 "shelf_days": 40,
 "decay_bp": 250,
 "mark": "attested",
 "source": "R1740 (Farber 2021): goods.md anchor table"
}
```

### `services.json` — array of services (§3.4)

`id`; `name`; `kind`; `price_grains` or `price_sila`; `per`; `mark`.

```json
{
 "id": "service.rent_house",
 "name": "Rent house",
 "kind": "house",
 "per": "month",
 "price_grains": 18,
 "mark": "invented"
}
```

### `months.json` — array of the twenty months VIII Si 10 – III Si 12 (§3.5)

`id` `month.si<year>_<MM>`; `yearname`; `number`; `name`; `season`; `tags`; `farm_work`; `weather` {rain_bp, cold, hot, flood, dust}; `festivals` [{rite, day 1–4}]; `documented` [{day, text, mark, source, spoiler}] (never sent to the client); `note` (the month's weather prose); `mark`, `source`.

```json
{
 "id": "month.si10_08",
 "yearname": "yearname.si10",
 "number": 8,
 "name": "APIN.DU₈.A",
 "season": "autumn",
 "tags": [
  "sowing",
  "first-rains"
 ],
 "farm_work": "Ploughing and barley sowing; reed-cutting in the marshes; the date harvest just past (inferred — R1740)",
 "weather": {
  "rain_bp": 1500,
  "cold": false,
  "hot": false,
  "flood": false,
  "dust": false
 },
 "festivals": [
  {
   "rite": "rite.new_moon",
   "day": 1
  },
  {
   "rite": "rite.full_moon",
   "day": 3
  }
 ],
 "documented": [
  {
   "day": 1,
   "text": "15/VIII: first tablet at Ur dated by Samsu-iluna since 13/XI/Si 8, a house rental (attested — R1740, ARCHIBAB 4 p. 79). Month unknown in Si 10: Samsu-iluna orders the walls of Ur and Uruk destroyed, \"but did not touch the dwellings\" (attested via the year-11 name).",
   "mark": "attested",
   "source": "calendar.md documented events",
   "spoiler": false
  }
 ],
 "note": "Weather: Daytime heat easing; first rains turn the lanes to mud; cold north winds begin at night (inferred — R1740)",
 "mark": "inferred",
 "source": "calendar.md (month names conventional; weather shaped on R1740)"
}
```

### `rites.json` — array of rites (§3.5)

`id`; `name`; `deity` (power id or null); `places` (ids or "all"); `closes` (place kinds); `mark`, `source`.

```json
{
 "id": "rite.akitu_harvest",
 "name": "Akītu of the harvest for Nanna",
 "deity": "power.nanna",
 "places": [
  "place.ziggurat_terrace",
  "place.nanna_great_court"
 ],
 "closes": [],
 "mark": "attested",
 "source": "calendar.md festival table: attested, earlier"
}
```

### `year_names.json` — array of year names (§3.6)

`id`; `king`; `year`; `si_equivalent` {year, month_from}; `rebel`; `text`; `signs`; `mark`, `source`.

```json
{
 "id": "yearname.si10",
 "king": "samsu_iluna",
 "year": 10,
 "si_equivalent": {
  "year": 10,
  "month_from": 1
 },
 "rebel": false,
 "text": "Year in which Samsu-iluna the king smote the troops of Idamaraṣ, Emutbal, Uruk and Isin",
 "signs": [
  {
   "unlisted": "sa-am-su-i-lu-na"
  },
  "sign.lugal"
 ],
 "mark": "attested",
 "source": "attested — R1740 (CDLI, Samsu-iluna year names)"
}
```

### `signs.json` — array of learnable signs (§3.7)

`id`; `unicode_names` (exact Unicode 16.0 names; the glyph is resolved from them, never typed); `translit`; `reading`; `meaning`; `tier` 1–6; `order`; optional `numeral`, `fraction`, `unit`, `unit_seq`; `mark`, `source`.

```json
{
 "id": "sign.n1",
 "unicode_names": [
  "CUNEIFORM SIGN DISH"
 ],
 "translit": "diš",
 "reading": "—; ištēn",
 "meaning": "one (vertical wedge); also the unit mark before personal names",
 "tier": 1,
 "order": 1,
 "numeral": 1,
 "mark": "attested",
 "source": "signs.md (Unicode 16.0 name; readings per R1740 sign lists)"
}
```

### `tablet_templates.json` — array of tablet templates (§3.8)

`id` `tablet.*`; `kind`; `loan_type`?; `slots` (name → person|sum_silver|sum_barley|good|date|month|place|clause|text; `{day}`, `{month}`, `{yearname}` are built in and filled from the tablet's date); `lines` [{side, fact, translit, translation, signs}] where `signs` holds sign ids, `{slot}` strings and {"unlisted"} tokens; `mark`, `source`.

```json
{
 "id": "tablet.kings_tablet",
 "kind": "royal_pass",
 "slots": {
  "holder": "person",
  "father": "text",
  "cargo": "good",
  "official": "text"
 },
 "lines": [
  {
   "side": "obverse",
   "fact": "party",
   "translit": "{holder} DUMU {father} DAM.GÀR",
   "translation": "{holder}, son of {father}, merchant,",
   "signs": [
    "{holder}",
    "sign.tur",
    "{father}",
    "sign.dam",
    "sign.gar3"
   ]
  },
  {
   "side": "obverse",
   "fact": "sum",
   "translit": "{cargo}",
   "translation": "(with) {cargo},",
   "signs": [
    "{cargo}"
   ]
  },
  {
   "side": "obverse",
   "fact": "clause",
   "translit": "a-na ŠEŠ.AB.KI",
   "translation": "to Ur:",
   "signs": [
    {
     "unlisted": "a-na"
    },
    "sign.shesh",
    "sign.ab",
    "sign.ki"
   ]
  },
  {
   "side": "obverse",
   "fact": "clause",
   "translit": "ma-am-ma-an la i-ka-al-la-šu",
   "translation": "let no one hold him back.",
   "signs": [
    {
     "unlisted": "ma-am-ma-an"
    },
    {
     "unlisted": "la"
    },
    {
     "unlisted": "i-ka-al-la-šu"
    }
   ]
  },
  {
   "side": "reverse",
   "fact": "date",
   "translit": "ITI {month} U₄ {day} MU {yearname}",
   "translation": "Month {month}, day {day}, year: {yearname}.",
   "signs": [
    "sign.iti",
    "{month}",
    "sign.ud",
    "{day}",
    "sign.mu",
    "{yearname}"
   ]
  },
  {
   "side": "envelope",
   "fact": "seal",
   "translit": "KIŠIB {official} ÌR Sa-am-su-i-lu-na",
   "translation": "Seal of {official}, servant of Samsu-iluna.",
   "signs": [
    {
     "unlisted": "KIŠIB"
    },
    "{official}",
    "sign.arad",
    {
     "unlisted": "sa-am-su-i-lu-na"
    }
   ]
  }
 ],
 "mark": "attested",
 "source": "tablets.md: attested type — R1740 (AbB 2 84; Weszeli pp. 97–98); wording composed for the game"
}
```

### `jobs.json` — array of commissions (§3.9)

`id`; `title`; `claim_text`; `giver`; `mode` errand|debt|scripted; errands: `goal` {action, params}, `offer_on` (a §16 trigger), `reward`; debt and scripted jobs add `claim`, `truth_weights`, `variants`, `clues`, … (§3.9); `mark`, `source`.

```json
{
 "id": "job.errand_weigh_silver",
 "title": "Weigh silver",
 "claim_text": "Pay the toll on your tin: put silver on the scale against the king's stone weights until the beam balances.",
 "giver": "person.ipiq_marduk",
 "mode": "errand",
 "goal": {
  "action": "give",
  "params": {
   "person": "person.ipiq_marduk",
   "silver_grains": 36
  }
 },
 "offer_on": "royal_pass_shown",
 "reward": {
  "grains": 0
 },
 "mark": "inferred",
 "source": "jobs.md: R1740 (Hafford 2023; AbB 2 84)"
}
```

### `codex.json` — array of codex entries (§3.10)

`id`; `topic`; `title`; `body`; `unlock` (start | ask | ending | a §16 trigger); `spoiler` (only for `ending`); `mark`, `source`.

```json
{
 "id": "codex.city_oval",
 "topic": "places",
 "title": "Ur in 1740",
 "body": "Magnetometry of the whole South Mound in 2017 and 2019 showed Ur as a densely built oval, about 1,200 by 800 metres (some 60 hectares), \"surrounded by an oval city wall\" with \"a broad waterway\" outside it. Beyond the wall lay suburbs: Woolley saw a suburb beyond the eastern canal running for \"the best part of 2 km\", and building traces almost all the way to al-'Ubaid, six kilometres off. Estimates for the whole city range from 120 to 500 hectares. Texts speak of palm groves near the gates, vegetable plots on the canal banks and wide cornfields. Over everything rose the ziggurat of the moon god.",
 "unlock": "ask",
 "spoiler": false,
 "mark": "attested",
 "source": "attested — R1740 (Einwag, Otto & Fassbinder 2023; Otto 2023; Van De Mieroop 1992; UE VII pp. 9–10)"
}
```

### `laws.json` — array of laws (§3.11)

`id`; `text`; `citation`; `translation_basis`; `consequence` (a §11.7 key or null); `mark`, `source`.

```json
{
 "id": "law.edict_si8",
 "text": "Samsu-iluna's year-8 edict, issued in month III of Si 8: interest loans and qīptum credits made before it are probably void; plain interest-free loans may still be payable; commercial capital survives.",
 "citation": "Charpin (summary)",
 "translation_basis": "edict",
 "consequence": "edict_void_interest_loans",
 "mark": "attested",
 "source": "laws.md: attested — R1740 (Charpin)"
}
```

### `events.json` — array of events (§3.12)

`id`; `kind` fortune|ambient|system|scheduled|eve; `row` (fortune: F1–F9, N1, dream_good, dream_bad; at least two texts per row); `event_type` (system); `months`, `where`, `date` as the kind needs; `text`; `readings`? {pious, practical}; `effect` ("none", "wall_work", {close_places}, {price_shock {good, permille, days}}, {unlock_codex}); `mark`, `source`.

```json
{
 "id": "event.bad_beer",
 "kind": "fortune",
 "row": "F1",
 "text": "The player falls sick after a bowl of beer.",
 "readings": {
  "pious": "Something unclean was in the house",
  "practical": "Old beer"
 },
 "effect": "none",
 "mark": "invented"
}
```

### `rumours.json` — array of rumours (§3.13)

`id`; `text`; `readings`?; `about`; `true`? (hidden); `foreshadow`; `from` (date); `weight`; `heard_at` (place kinds); `mark`, `source`.

```json
{
 "id": "rumour.wall_order",
 "text": "The king has ordered the walls pulled down, but not the houses.",
 "readings": {
  "pious": "The god's city humbled",
  "practical": "No one can defend us now; or no one needs to"
 },
 "about": null,
 "true": true,
 "foreshadow": false,
 "from": {
  "yearname": "yearname.si10",
  "month": 8,
  "day": 1
 },
 "weight": 1,
 "heard_at": [
  "tavern",
  "market",
  "well"
 ],
 "mark": "attested",
 "source": "events.md: attested (year-11 name; \"did not touch the dwellings\")"
}
```

### `powers.json` — array of powers (§3.14)

`id`; `name`; `kind` god|demon|ghost|dead; `spheres`; `places`; `mark`, `source`.

```json
{
 "id": "power.nanna",
 "name": "Nanna / Sîn",
 "kind": "god",
 "spheres": "The moon god, lord of Ur, owner of its greatest temple, fields, flocks and silver; the god of the oath at his gate",
 "places": [
  "place.ziggurat_terrace",
  "place.nanna_great_court",
  "place.gate_of_nanna"
 ],
 "mark": "attested",
 "source": "attested — R1740, R1738"
}
```

### `remedies.json` — array of remedies (§3.14)

`id`; `name`; `deity`; `kind`; `place_kinds`? / `places`?; `cost` {grains, goods}; `moments`; `domain` (hidden; must match §14.4 for the kind); `words`; `answers`? (divination); `mark`, `source`.

```json
{
 "id": "remedy.kispum",
 "name": "Kispum for the family dead",
 "deity": "power.family_dead",
 "kind": "kispum",
 "places": [
  "place.family_house"
 ],
 "cost": {
  "grains": 2,
  "goods": []
 },
 "moments": 2,
 "domain": "family_dead",
 "words": "Water poured, bread and beer set out at the vault on the new moon.",
 "mark": "inferred",
 "source": "heavens.md: inferred (general, not in the reports); kispum at Ur not documented"
}
```

### `lessons.json` — array of lessons (§3.15)

`id`; `trigger` (one §16 trigger, at most one lesson per trigger); `speaker` (person id or role); `text`; `reminder`; `codex` (entries it unlocks); `mark`, `source`.

```json
{
 "id": "lesson.first_sale",
 "trigger": "first_sale",
 "speaker": "person.sin_remeni",
 "text": "You ask, I offer, we meet in the middle and the scale decides. Tin is dear this year; nobody came down from the north while the rebel held the river.",
 "reminder": "Prices are asked, haggled and weighed; tin's scarcity after the revolt",
 "codex": [
  "codex.tin_and_textiles",
  "codex.weighing_silver"
 ],
 "mark": "invented",
 "source": "lessons.md (spoken lines invented; facts carry the evidence of the codex entries)"
}
```

### `scenario.json` — one object (§3.16)

`player` {name, names_allowed, name_signs, names_allowed_signs?, father, seal {formula, signs}, home};
`start` {district, place, watch, silver_grains, goods, donkey, garments, roof, house_store};
`known_signs`; `tablets` (tablet specs: template, slots, date, holder, kept carried|house|chapel|person,
at?, envelope {present, intact}, condition, count?, sealed_by?, witnesses?, parties?); `household`;
`standing` {ward, merchants, temple, garrison}; `mark`, `source`.

```json
{
 "mark": "invented",
 "source": "protagonist.md machine data",
 "player": {
  "name": "Nūr-Sîn",
  "names_allowed": [
   "Ṣilli-Amurrum",
   "Nūr-Amurrum",
   "Watar-Šamaš",
   "Munawwirum",
   "Apil-ilišu",
   "Sîn-uselli",
   "Uselli",
   "Ubaya"
  ],
  "name_signs": [
   "sign.n1",
   "sign.an",
   "sign.en",
   "sign.zu",
   {
    "unlisted": "nu-ur"
   }
  ],
  "names_allowed_signs": {
   "Uselli": [
    "sign.n1",
    {
     "unlisted": "u-sel-li"
    }
   ],
   "…": "one entry per allowed name"
  },
  "father": "Nanna-mansum",
  "seal": {
   "formula": "servant of Nanna",
   "signs": [
    "sign.n1",
    "sign.an",
    "sign.en",
    "sign.zu",
    {
     "unlisted": "nu-ur"
    },
    "sign.tur",
    "sign.an",
    "sign.shesh",
    "sign.ki",
    {
     "unlisted": "ma-an-sum"
    },
    "sign.arad",
    "sign.an",
    "sign.shesh",
    "sign.ki"
   ]
  },
  "home": "place.family_house"
 },
 "start": {
  "district": "district.karum",
  "place": "place.toll_station",
  "watch": "dawn",
  "silver_grains": 5760,
  "goods": [
   {
    "good": "good.tin",
    "qty": 10
   },
   {
    "good": "good.textile",
    "qty": 1
   },
   {
    "good": "good.carnelian",
    "qty": 1
   },
   {
    "good": "item.copper_knife",
    "qty": 1
   },
   {
    "good": "item.sleeping_mat",
    "qty": 1
   },
   {
    "good": "item.sandals",
    "qty": 1
   }
  ],
  "donkey": false,
  "garments": [
   "item.tunic",
   "item.shawl"
  ],
  "roof": 30,
  "house_store": [
   {
    "good": "good.barley",
    "qty": 60
   },
   {
    "good": "item.household_figurine",
    "qty": 1
   }
  ]
 },
 "known_signs": [
  "sign.n1",
  "sign.n2",
  "sign.n3",
  "sign.n4",
  "sign.n5",
  "sign.n6",
  "sign.n7",
  "sign.n8",
  "sign.n9",
  "sign.n10",
  "sign.n20",
  "sign.n30",
  "sign.n40",
  "sign.n50",
  "sign.n60",
  "sign.third",
  "sign.two_thirds",
  "sign.five_sixths",
  "sign.ku3",
  "sign.ud",
  "sign.gin2",
  "sign.she"
 ],
 "tablets": [
  {
   "template": "tablet.kings_tablet",
   "slots": {
    "holder": "player",
    "father": "Nanna-mansum",
    "cargo": "good.tin",
    "official": "a royal official"
   },
   "date": {
    "yearname": "yearname.si10",
    "month": 6,
    "day": 15
   },
   "holder": "player",
   "kept": "carried",
   "envelope": {
    "present": true,
    "intact": true
   },
   "condition": "intact",
   "sealed_by": [
    {
     "formula": "servant of Samsu-iluna"
    }
   ]
  }
 ],
 "household": [
  "person.amat_ninsun"
 ],
 "standing": {
  "ward": 0,
  "merchants": 10,
  "temple": 0,
  "garrison": 0
 }
}
```
