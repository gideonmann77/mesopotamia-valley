# Streets of Ur: play

The rules of version 2. Numbers here are the starting values; tune them by playing,
then correct this file. Evidence for the history is in
`research_notes/Ur 3D city/city_bible.md` (cited as *bible §n*) and `docs/world/`.

## 1. Controls

| Key | Pad | Action |
|---|---|---|
| W A S D / arrows | left stick | move |
| mouse | right stick | look |
| Shift | L3 | sprint |
| Space | A | jump; against a wall or ledge: climb, mantle, vault |
| C / Ctrl | B | crouch; while sprinting: slide |
| E | X | use: take, talk, accept, mount, board, open, sit, sleep |
| left mouse / F | RT | strike (fist, or what is in the hands) |
| right mouse / R | LT | throw what is held; empty-handed: shove |
| G | RB | put down / drop |
| Q | LB | whistle: calls your donkey; makes people look |
| V | Y | first person / third person |
| M | Back | map |
| Tab / J | | journal: jobs, people met, codex |
| Esc / P | Start | pause, settings |

Clicking the view captures the mouse. Nothing in play needs the mouse pointer; menus do.

## 2. Movement

The body is a capsule 0.30 m in radius and 1.75 m tall (1.1 m crouched); eye at 1.62 m.

| Thing | Value |
|---|---|
| Walk / sprint / crouch speed | 4.2 / 7.4 / 2.0 m/s |
| Ground acceleration | reaches full speed in ~0.18 s; stops in ~0.12 s |
| Air control | 30% of ground acceleration |
| Jump | rises 1.15 m; with a sprint clears a 4.2 m gap between roofs of equal height |
| Coyote time / jump buffer | 0.12 s / 0.12 s |
| Step up without jumping | 0.45 m |
| **Mantle** | a ledge whose top is ≤ 2.6 m above the feet (standing) or ≤ 3.6 m (after a jump or a sprint at the wall) is grabbed and climbed in 0.35–0.7 s, if there is room to stand on it |
| **Vault** | an obstacle ≤ 1.2 m high and ≤ 1 m deep is crossed without losing speed |
| **Wall climb** | rough mudbrick can be climbed a further 1.5 m beyond mantle reach at 1.6 m/s, costing stamina; so a one-storey roof (3.4–4.2 m with its parapet) is always reachable and a two-storey one (6.5 m+) needs a ladder, a stair, a lower roof, a palm or stacked goods |
| Ladders, palm trunks | climbed at 2.2 m/s; jump off at any point |
| Slide | crouch while sprinting: 0.8 s, starts at 8.5 m/s, passes under 1.1 m |
| Fall | no harm below 4 m; 4–9 m costs 5–60 health and a stumble; a roll (crouch on landing) halves it; water and hay, reed bundles, awnings and dung heaps break any fall |
| Stamina | 10 s of sprint or 4 s of wall climbing; refills in 4 s at rest. Running out slows to a jog, never stops the player |
| Swim | water deeper than 1.2 m: 2.4 m/s at the surface, Space to climb out at any bank or boat; currents push |
| Shallow water, mud, reeds | wading 2.6 m/s; reeds taller than the player hide him |

Feel: head bob and a little roll with the stride (can be switched off), a field-of-view
push of +8° at a sprint, a camera dip on landing, hands that reach for ledges. The
camera never clips through walls. In third person the camera is 3.2 m behind and above.

Every roof in the city is a place to stand. Roofs of adjoining houses differ by a
parapet (0.4–0.8 m) or half a storey; lanes are 2.5–3 m wide and can be jumped; streets
of 5 m or more need a run. Roofs carry ladders, bedding, drying racks and lofts.

## 3. Hands and things

- **Take** (E) any loose thing up to a storage jar. One thing in the hands at a time;
  small goods (a tablet, bread, silver, a fish) go into the bag instead.
- **Throw** it (right mouse). A thrown jar breaks; a thrown thing that hits a person
  staggers them. **Put down** (G) gently.
- **Strike** (left mouse): fist, or the stick in the hands. Three blows put an ordinary
  man down; he gets up after 20 s. Nobody dies of fists.
- **Shove** (right mouse, empty hands): people stumble; into a stall, it goes over.
- Loose things are owned or ownerless. Taking or breaking another's thing is a crime
  **if seen** (§5).
- Things break: jars and pots into shards (and spill: oil is slippery, beer draws
  flies), baskets scatter their dates, cages free their birds. Stalls can be knocked
  down. Running through a market at full tilt leaves a wake.

## 4. Mounts and boats

- **Donkeys** are tied at hitching posts, sheds and gates. E mounts. Ridden: 3 m/s walk,
  8.5 m/s gallop for as long as the donkey has wind (12 s), wide turns, will not go up
  stairs or onto roofs, shies at fire and soldiers. A donkey carries two loads (a load
  is one storage jar, sack or bundle). Buy one (`good.donkey`, docs/world/goods.md) and
  it answers the whistle. Riding another man's is theft of an animal (§5). Loosed
  donkeys wander home.
- Sheep, goats, pigs, geese and dogs can be driven by walking at them and scatter when
  startled. Dogs bark at runners and night-walkers.
- **Boats**: round coracles (one or two people), reed boats, and cargo boats at the
  quay. E boards at the bank. W poles forward, A/D turn; a boat keeps its way and
  drifts with the current. 4.5 m/s poled downstream, 2 m/s up. Boats carry six loads.
  The canals, both harbours, the moat and the river are all one water.

## 5. Mischief, witnesses and heat

Nothing is a crime unless someone **sees or hears** it and raises the cry. A person
sees the player within 35 m by day (10 m on a moonless night, more by the moon's phase
and near lamps), inside a 140° cone, with a clear line. Crouching halves the range;
standing in reeds, in a doorway's shadow or among five or more people halves it again.
The owner of a thing always notices it gone within a minute, but does not know who.

A witnessed crime adds **heat points**; the points decide the **level**:

| Crime | Points | Law the consequence follows (bible §9) |
|---|---|---|
| Breaking someone's goods | 6 | make good the loss |
| Shoving a person | 4 | |
| Trespass in a house court or on a private roof by night | 5 | |
| Theft of goods (stall, house) | 10 + value/36 | LH 6–8: restitution many-fold; this game: threefold |
| Striking a person | 15 | LH 202–205: fine by the victim's class; a blow to a superior: 60 lashes |
| Loosing or riding off on another's animal; taking a boat | 20 | LH 8: thirtyfold for the temple's or palace's, tenfold for a commoner's; this game: threefold / tenfold of a tenth |
| Trespass in the precinct's closed parts, the Giparu, the ziggurat stair | 25 | sacrilege |
| Stealing from a temple | 40 | LH 6: death; this game: all silver forfeit and a month's labour |
| Running from the watch when called on to stand | 8, once | |
| Striking a watchman or soldier | 30 | |

| Level | Points | Who comes |
|---|---|---|
| 0 | 0–9 | nobody; the wronged party shouts |
| 1 | 10–24 | neighbours point and call; the one robbed gives chase for a street's length |
| 2 | 25–49 | the ward's men (*bābtum*: neighbours with sticks, the overseer) come to the cry: 2–3, they chase and seize |
| 3 | 50–89 | the gate watch joins: 4–6, they cut off streets ahead; gates are barred to the player |
| 4 | 90–139 | soldiers (*rēdû*) of General Abisum's garrison: spear, axe and shield, 6–8, they strike to stun |
| 5 | 140+ | the garrison is out: patrols in every quarter, boats on the canal, the judges already sitting |

**Getting away.** While any pursuer sees the player, heat holds. Out of sight, pursuers
go to where he was last seen and search for 25 s (longer at higher levels), asking
people, who point if they saw. After the search heat falls one level every 30 s.
It falls faster when the player is **indoors at home**, **hidden** (reeds, a storage
jar big enough, a hay cart, a crowd at a festival), has **changed his cloak** (buy or
steal one; works once per chase), or is **off the ground they are searching** (roofs
count only until someone looks up: watchmen climb, soldiers do not).
A watchman within reach can be **bribed** (E, when he is not yet striking): the price
is 20 grains × level², and he takes it at levels 1–3 only.

**Caught.** Seized by two, or knocked to zero health, the player is taken before the
judges at the Dublamah. The screen fades; the judgment is read as a short banner: the
crimes, the law's price for each (restitution and fines scaled by the victim's class
as in `docs/world/laws.md`), what was taken from his purse and goods; what he cannot
pay becomes days of forced work (the clock runs forward) and, for striking a superior,
a public beating (health to 30). He is put out at the Dublamah gate. Heat is cleared.
The codex records each law the first time it is met. **The player cannot die** of the
watch; he can be put down and robbed by a man he fought, and wakes at home.

People **remember**. Each person holds a regard for the player; the wronged and their
neighbours greet him differently afterwards, refuse to sell, or raise the cry sooner.
Standing with the four groups of version 1 (ward, merchants, temple, garrison) moves
with what is seen: the ward by quarter. Paying a judgment restores half.

## 6. Silver, goods and trade

- Silver is weighed: **180 grains (še) = 1 shekel, 60 shekels = 1 mina.** Prices and
  goods are version 1's (`docs/world/goods.md`). The player starts with what the
  protagonist carries (`docs/world/protagonist.md`): 32 shekels, 10 minas of tin, a
  string of carnelian, one textile, his seal.
- **Buying** is physical: goods stand on stalls and in shops. Pick a thing up and its
  price shows; E on the seller **pays** (silver is weighed out with a sound) — or
  walk off with it. **Selling**: carry goods to a buyer who wants them (a marker shows
  buyers for what is in the hands or on the donkey) and E to sell. Prices differ by
  place and season as in version 1, so carrying oil from the quay to the precinct
  kitchens is worth the walk — and the walk can be robbed, raced or smuggled.
- **Food and drink** restore health and stamina: bread, dates, fish, beer at a tavern
  (beer blurs the view a little and people like you better).
- **Home**: the family house in the old quarter. Sleep there to pass to dawn and save.
  A chest keeps goods. Amat-Ninsun, who kept the house, tells the news.
- Stolen goods can be sold only to those who buy without asking (not the tavern-keeper:
  LH 109 makes her answerable).

## 7. Jobs

A job is offered in the world: the giver stands with a marker over them, calls the
player by name when he is near, says in two or three lines what they want **while the
player is free to move**, and the player accepts by holding E, or walks off. There is
at most one active job; its objective shows under the compass and as a marker in the
world. A job ends in a banner (passed, with the pay; or failed, with the reason) and
can be tried again next day if failed. Most jobs can be done more than one way, and
several ask the player to choose a side at the end by what he does (hand the runaway
over, or let him reach the reeds).

Kinds, all built from the same small set of steps (go to, take, carry, deliver, follow
unseen, catch, escape, protect, beat, race, reach in time):

| Kind | What the player does | Drawn from (docs/world/jobs.md and townspeople hooks) |
|---|---|---|
| Chase | run someone down over lanes and roofs before they reach a place | `job.seized_runaway`, `job.stolen_sheep`, `job.weapon_oath` |
| Tail | follow unseen to learn where someone goes | `job.brick_robbers`, `job.sin_mustal_arrears` |
| Carry | get a fragile or heavy load across the city whole and in time | errands, deliveries |
| Retrieve | get a tablet or pledge out of a house: over the roof, by the door at night, or by talk | `job.partnership_dissolved`, `job.pledged_son`, `job.abandoned_house` |
| Escort | walk someone through a quarter where they are not safe | escort hooks, `job.ransom` |
| Run | smuggle goods past the gate or the toll by boat or by a breach in the wall | quay hooks |
| Race | donkey round the rampart; boats down the canal | invented, at festivals |
| Brawl | a tavern quarrel, a debtor's hired men | quarrel hooks |

The first build has the **opening** (the walk home from the quay that teaches moving,
climbing and taking by having the player do them) and at least **eight** jobs covering
every kind in the table, of which `job.partnership_dissolved` (the family capital held
by Sîn-rēmēni) is the long thread, told in three parts.

## 8. Time

A game day is 30 minutes of play (48 game seconds per second): dawn 05:30, dusk 18:40
in month VIII, moving with the season. People keep the hours of version 1's watches.
Night is dark: lamps in doorways, the moon in its true phase by the day of the month
(a month begins at first crescent, so the 14th–15th is full moon), stars. The player
may sleep at home at any hour, which passes to the next dawn. Weather by month as
`docs/world/calendar.md`: clear autumn, winter rain and mud, spring dust and flood.
Festivals fill the precinct and the great way with crowds on their days.

## 9. Discoveries

The codex (Tab) is version 1's (`docs/world/codex.md`), each entry with its evidence
mark and source. An entry is found by **being there** (entering a place, a district),
**seeing** (a custom carried on in front of the player for a few seconds: an oath at a
gate, a weighing, a school at recitation), **doing** (the first purchase by weight, the
first judgment), **meeting** a person, or **overhearing** (standing near two people
talking). A found entry shows as a small line at the side for four seconds, never a
pop-up over the view, and the game never stops for it.

## 10. The screen

Nothing is on the screen that the moment does not need.

- Always: a thin **compass** strip at the top with markers for the objective, home and
  the player's donkey; when relevant: the objective line under it.
- When raised: **heat** as one to five small marks at the top right, pulsing while he
  is seen, dimming while they search.
- **Health** and **stamina** only when not full. **Silver** only when it changes.
- A **prompt** near the centre when something is in reach: "E  Take jar (the potter
  Ilī-iddinam's) — 12 grains".
- **Subtitles** at the bottom for speech near the player, with the speaker's name once
  it is known ("a porter" before).
- A **minimap** is off by default (the ziggurat is the compass); the full **map** (M)
  is drawn like a clay plan, showing only what the player has seen.
