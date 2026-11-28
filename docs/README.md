# Mesopotamia Valley

A single-player browser game set in the city of Ur from month VIII of Samsu-iluna
year 10 (about October–November 1740 BCE, Middle Chronology) until the city is
abandoned in spring 1738. The player is a merchant of Ur who has been away in the
north for years and comes home just as the city returns to Babylonian rule after
the revolt of Rim-Sin II. He knows no one and does not know how the city works.
The game is about finding out.

It is also a teaching tool. A person who plays it should come away knowing what
the record says about Old Babylonian Ur: its people, law, money, writing, food,
houses, gods and calendar.

The historical basis is in `reports/` (four research reports) and
`research_notes/`. Those are evidence, not specification. Where a spec in `docs/`
states a historical fact, it should be traceable to a report.

## Elements

| Element | Spec | What it is |
|---|---|---|
| Engine | [`engine/README.md`](engine/README.md) | The rules: time, trade, tablets, law, standing, needs, combat, the hidden heavens, the ending. |
| World | [`world/README.md`](world/README.md) | The content: districts and maps, people, goods and prices, calendar, jobs, codex, cuneiform signs. Data. |
| Client | [`client/README.md`](client/README.md) | What the player sees and touches: the drawn city, panels, tablets, tutorial. Browser. |

Reference material in `reference/` describes the organisation's conventions.
`reference/web-style-guide.md` governs da2 dashboards and does **not** govern this
game's look; the game's visual language is defined in `client/README.md`.

## Pillars

1. **Discover the world by acting in it.** There are no experience levels. The
   player's progress is what they have learned: signs they can read, customs they
   know, people they have met. Explanation comes from inside the world, because the
   protagonist is himself a stranger.
2. **A merchant's game.** The action is buying and selling goods, extending credit,
   taking pledges and getting paid. Every agreement is a clay tablet.
3. **A claim is only as good as its tablet.** The law after the revolt is unclear.
   Old debts may have been voided by the king's edict; documents may be dated by a
   rebel king. Nobody in the city is sure. Working out whether a claim is real,
   before acting on it, is the heart of the game.
4. **The world does not judge.** There is no morality score and no authorial
   comment. The city responds by its own logic: witnesses, standing, courts, oaths.
   The player decides when to obey a rule and when to break it.
5. **The heavens are unknowable.** Whether the gods act is decided secretly, anew,
   for each game. See [The hidden heavens](#the-hidden-heavens).
6. **Easy to play, rich to look at.** Few verbs, simple controls, a city drawn with
   care. A new player should be trading within five minutes.
7. **Honest about evidence.** Everything the game shows about the past is marked
   *attested*, *inferred* or *invented*. Gaps in the record are filled boldly, with
   scandal, gossip and vice where it suits, and always marked as invented.
8. **The end is not announced.** The calendar never shows that the city will fall.
9. **Everyone is someone.** No figure is drawn unless they are a named person who can
   be spoken to and whose life moves over the game: about two hundred people, the
   principals and the townspeople (`world/townspeople.md`), each with a home, hours
   and a storyline built from the record where it can be, and marked where it is not.

## Shape

- **Closed world.** One city: the quay and merchants' quarter outside the walls,
  the slighted rampart and gate, two house quarters, the sacred precinct, and a
  ring of fields, canals and date groves. No travel beyond it once the game starts.
- **Time.** A day has five watches (dawn, morning, midday, afternoon, evening) and a
  night. A month has four playable days. The game runs about eighteen months,
  roughly seventy-five days. Months carry their festivals, farm work and weather.
- **Daily rhythm.** Everyone keeps hours, and the streets are as full as their
  hours make them. Markets, temples, courts and taverns open and close. Small jobs
  and requests arise from where the player is and whom they meet.
- **Ending.** On a day in early spring of year 12, chosen secretly per game within
  a window, the city empties. The player has one short sequence to decide what and
  whom to carry north. The tablets they hold become uncollectable. An epilogue
  records what they did, without judgment, followed by what the record says
  actually happened. The epilogue never reveals anything the player did not find
  out in play: not the heaven, and not whether a claim they acted on was true.

## Systems in one line each

- **Trade:** goods have seasonal prices in weighed silver and barley; buy low, carry, sell.
- **Credit:** lend silver at 20% interest; lend barley interest-free with a one-third penalty if repaid late (the usual form at Ur) or at 33⅓% interest; take pledges (objects, fields, people); collect or forgive.
- **Tablets:** every contract, verdict and receipt is a tablet with date, parties, witnesses and seals. Tablets can be lost, broken, forged, hidden or voided.
- **Commissions:** principal people ask the player to recover a debt, a person or goods. The client's claim may be sound, void or false.
- **Townspeople:** everyone in the streets has a name, a storyline that moves month by month (marriages, debts, deaths, departures), news of their own and of their neighbours, and small requests (a loan, an errand, a witness, a quarrel) the player may take or ignore.
- **Law:** disputes go to elders or judges and usually end in an oath at a temple gate. The player may settle, swear truly or swear falsely.
- **Standing:** separate reputation with the ward, the merchants, the temple and the garrison. They want different things.
- **Reading:** tablets are shown in cuneiform. The player learns signs and can then read what a tablet really says.
- **Needs and seasons:** food and drink, clothing, a house that must be kept up before the rains, a donkey to carry goods. These teach daily life.
- **Fighting:** short, dangerous, usually avoidable exchanges with attested weapons. Wounds cost days; hurting people has legal consequences that depend on their class. The player can die, by wound or by sentence, which ends the game early with its own epilogue.
- **Codex:** an in-game record of everything learned, each entry marked attested, inferred or invented, with its source.

## The hidden heavens

At the start of every game the engine draws, from the game's seed, one **heaven**:

- With probability **0.35**, the heavens are **silent**: no divine effect exists in this game.
- Otherwise exactly one **domain** is **real**, chosen uniformly from the domains the engine spec defines (for example: oaths sworn at Nanna's gate, justice under Šamaš, dreams sent by Ningal, sickness and purification under Enki, the luck of one's personal god, the unquiet family dead).

When a domain is real, it changes the odds of specific outcomes in that area by a
**measurable but modest** amount: large enough that a careful player who keeps
records over one game could suspect it, too small to prove from a handful of
events. In a silent game the same misfortunes and windfalls occur at their base
rates, so coincidence always offers itself as a sign.

Rules that follow:

- The heaven is **never shown**, in play, at the ending or in any player-visible data.
- Every character speaks as if all the gods act. Diviners, dreams and omens are equally confident in every game.
- Rites, offerings, amulets and oaths are available in every game and cost the same.
- Monsters and ghosts are reported, feared and sometimes glimpsed. Nothing in the game confirms them, except through the odds of a real domain.

## Evidence marks

Every codex entry, person, place, object, custom, law, text and job carries one mark:

| Mark | Meaning |
|---|---|
| **attested** | The record shows this at Ur in or near 1740, or in the Old Babylonian period generally. The entry names its source. |
| **inferred** | Scholars reason this from evidence elsewhere or from another date. The entry says from what. |
| **invented** | Made for the game to fill a gap. |

Real people known from tablets may appear as characters, marked attested for what
the record says of them and invented for everything else.

## Tone

Adult subject matter, handled plainly: debt, slavery, the sale of people, violence,
adultery, bribery. No explicit sexual content and no lingering gore. People who are
bought, pledged or recovered have names, voices and aims of their own.

## Architecture

The game is written in **TypeScript throughout**, on Node.js 22.

- **Engine** in `src/back-to-ur/engine/`. Pure and deterministic: a seed plus a
  list of actions always yields the same game. No I/O and no Node-only APIs.
- **Content** in `src/back-to-ur/content/`: JSON files generated from `docs/world/`,
  with schemas and a loader.
- **Server** in `src/back-to-ur/server/`, on Node's built-in `http` module. It runs
  the engine, exposes it as JSON over HTTP, keeps the saves, and serves the client.
- **Client** in `src/back-to-ur/web/`: TypeScript modules with no framework,
  bundled in one step. The city is drawn on canvas with HTML panels over it. The
  client holds no rules: it shows state and sends actions.
- **One executable**, `bin/ur`, a thin shell wrapper over the command-line entry
  point, with subcommands to serve the game, check the content files, play a full
  game automatically from a seed, replay a save, play from the command line, and
  capture screenshots of a running game.
- **Tests** in `tests/back-to-ur/`, run with `npm test`.
- **Saves** are files on the server side, one per game.
- The engine runs on the server, so hidden state (the heaven, the end day, another
  party's secrets, the truth of a claim) never reaches the browser.

The repository also holds an unrelated Python template (`src/email_worker/`,
`pyproject.toml`); the game does not use it.

## Validation

Each element has a validation workflow beside its spec. The end-to-end one is
[`client/client.validation.md`](client/client.validation.md).
