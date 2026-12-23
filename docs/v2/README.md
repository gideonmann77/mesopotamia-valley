# Mesopotamia Valley II: Streets of Ur

A first-person, open-world action game set in the city of Ur in the autumn of
1740 BCE (Samsu-iluna year 10, Middle Chronology). It is the second version of
Mesopotamia Valley. Version 1 (`docs/README.md`, `src/back-to-ur/`) is kept as it is
and is not changed by anything in `docs/v2/`.

The player is the same man as in version 1 (`docs/world/protagonist.md`): a merchant
of Ur come home after years in the north, to a city that has just been retaken from
the rebel king Rim-Sin II. The people, places, goods, laws and side jobs are the same
(`docs/world/`). What changes is everything about how it is played:

| | Version 1 | Version 2 |
|---|---|---|
| View | drawn 2D city, panels | first person, real-time 3D, the whole city at 1:1 scale |
| Verbs | point, click, choose from lists | run, jump, climb, swim, ride, pole a boat, grab, throw, shove, strike, hide |
| Talk | dialogue boxes | short spoken lines over the action; the player keeps moving |
| Purpose | learn the record by trading and reading | have fun loose in an ancient city; the record is what the city is made of |

The model is the open-city action game (Grand Theft Auto) and the feeling of *The
Oregon Trail*: a real place and time that the player absorbs because they are busy
living in it. **Fun comes first.** If running through the lanes, over the roofs and
across the harbour is not a pleasure on its own, nothing else in the game matters.

## Elements

| Element | Spec | What it is |
|---|---|---|
| Design | this file | What the game is, what the player can do, what the city does back. |
| City | [`city.md`](city.md) | The physical city: plan, dimensions, districts, landmarks, buildings, props, light. |
| Play | [`play.md`](play.md) | Movement, hands, mounts and boats, mischief, heat, money, jobs, time, discoveries. |
| Architecture | [`architecture.md`](architecture.md) | How the code is laid out, the module contracts, tools, performance budgets. |
| Validation | [`v2.validation.md`](v2.validation.md) | The manual workflow that shows the game works. |

## Pillars

1. **Movement is the game.** Sprinting, vaulting, climbing onto a roof and running
   the roofline of a whole quarter must feel good with no goal at all. Every surface
   that looks climbable is. Controls answer at once.
2. **One whole city, no loading.** Ur inside its wall is about 1200 m by 700 m and is
   built at full size: harbours, the wall and its gates, the sacred precinct and the
   ziggurat, the house quarters with their lanes, and outside it the river, canals,
   fields, palm groves and marsh. The player can go anywhere they can see.
3. **The city is alive and answers back.** A few hundred people keep their hours.
   They get out of the way, stare, shout, fetch the watch, or join in. Donkeys bolt.
   Pots break. Nothing the player does is ignored.
4. **Mischief is allowed and has a price.** The player may steal, shove, trespass,
   ride off on another man's donkey and climb the god's own stair. The city responds
   by its own logic (witnesses, the ward watch, the garrison's soldiers, the judges
   and their class-scaled fines), never with an authorial lecture.
5. **Show, do not tell.** There are no dialogue boxes, no menus in the way of play
   and no lessons. What the player learns, they learn by doing it, seeing it, or
   overhearing it. The codex fills itself in behind them.
6. **Honest about evidence.** Everything the game shows about the past still carries
   one of the three marks of version 1 (*attested*, *inferred*, *invented*). The mark
   is in the codex, not in the player's face.
7. **Beautiful.** Low sun on mud plaster, dust in the lanes, the ziggurat over the
   roofs from everywhere, lamps at night, the moon of Nanna in its true phase.

## Shape of a session

The player wakes on the roof of his family's house in the old quarter at dawn. He can
see the ziggurat. Within one minute he is moving; within five he has run a street,
climbed a roof, broken or stolen something, been shouted at, and been offered work by
someone who calls out to him by name. From there the city is open.

- **Jobs** are offered by people in the street and at their doors. A job is something
  to *do*: catch a runaway before he reaches the gate, carry a jar across the quarter
  without breaking it, follow a man without being noticed, get a tablet out of a
  locked house by way of the roof, race a boat down the canal. The jobs are the
  commissions and requests of version 1 (`docs/world/jobs.md`,
  `docs/world/townspeople*.md`) turned into action.
- **The free city**: markets to trade (or rob) in, taverns, the Game of Twenty
  Squares, donkeys to ride, boats to pole, the marsh to hunt in, the precinct to
  sneak into, roofs to cross, people to follow home.
- **Time** runs without stopping. A day and night pass in about half an hour of play.
  The player sleeps at home to pass the night and save. The calendar, the moon, the
  festivals and the weather follow `docs/world/calendar.md`.
- **Discoveries** are recorded in the codex as the player comes across them: a place
  entered, a custom seen, a law met the hard way.

## Tone

As version 1: adult matter handled plainly (debt, slavery, violence, bribery), no
explicit sexual content, no lingering gore. Fighting is fists, sticks, thrown things
and the occasional knife; people fall down, yield or run. People who are owned,
pledged or pursued have names and aims of their own.

## What version 2 does not do (yet)

These parts of version 1 are out of scope until the operator asks for them: reading
cuneiform sign by sign, the full credit and tablet law, the hidden heavens, and the
abandonment of the city in 1738. Version 2 must not contradict them; it leaves room.
