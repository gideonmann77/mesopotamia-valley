# Client validation

End-to-end manual validation of Back to Ur. It is the project's end-to-end workflow
(see [`../README.md`](../README.md)). A fresh agent runs it with only the commands
that ship with the project (`npm test`, `bin/ur screenshots`, `bin/ur playtest`,
`bin/ur serve`, `bin/ur simulate`) and a browser. The flags below are exactly those of
[`../engine/README.md`](../engine/README.md) §2.

**Preconditions.** Run from the repository root with Node.js 22; `npm install` and
`npx playwright install chromium` have been run once (the setup in `src/README.md`).
`var/shots/` does not exist yet (delete it from an earlier run first), and port 8740
is free (if it is not, pass `--port` with a free port to `bin/ur serve` in step 12; the
other commands choose their own ports). Record each step as PASS or FAIL with a note in the plan's
`validation-results.md`. A step that needed any command or action not listed here
is a FAIL.

Section numbers (§) refer to [`README.md`](README.md).

## A. Automated checks

1. Run `npm test`.
   **Expected:** exit 0. The vitest output includes the client unit tests
   (hash and PRNG, variant signatures C1/C2 over every district, legend coverage,
   ambient counts C3, camera zoom, A*, formatters, weight-set layout, sign-gloss
   logic, first-use gloss, palette-only drawing, the action and event mapping of §7.1
   and §7.2), the Playwright browser tests and the font-coverage test, all passing,
   none skipped.

2. Run `bin/ur screenshots --out var/shots`.
   **Expected:** exit 0; `var/shots/` holds exactly the 58 PNGs named in §12 (every
   entry except the game-only `26b-court-oath-false`), plus `report.json`,
   `index.html` and the kept games in `var/shots/data/`.

3. Open `var/shots/report.json`.
   **Expected:** `ok` is `true` and `shots` has 59 entries. For every entry:
   `failed_actions` 0, `console_errors` 0, `overflow` empty, and a `game_id` for every
   entry except `01-title` and the cast sheets `47`–`53`; `fonts_loaded` true for every entry with a PNG; `png` and
   `fonts_loaded` are null only for `26b-court-oath-false` (game-only). The `29-rite-b` entry has `same_pixels_as.identical: true`
   and `heavens_differ: true` (engine §2.1).

## B. Visual judgment from the screenshots

Open `var/shots/index.html` (or each PNG). For each question in §13 (1–19), answer
yes or no for every screenshot it applies to, and write down any "no" with the shot
name. In addition:

4. **Palette.** Look at `08-old-quarter-midday`, `12-night-lamps` and `19-trade-panel`
   side by side. **Expected:** the same warm earth family in each; night is blue-dark
   with amber lamp pools, not a black screen; the trade panel is cream with dark ink.

5. **Variation.** Zoom to 200 % on a run of house walls in `08` and on a field in
   `11-fields-sowing`. **Expected:** neighbouring wall tiles differ in brick courses,
   streaks or cracks; field edges are irregular; no tile is repeated next to itself.

6. **Seasons.** Compare `11-fields-sowing`, `14-rains`, `15-flood`, `16-harvest`,
   `17-summer-dust`. **Expected:** a stranger can sort them into ploughing, rain and
   mud, high water, gold harvest, and dusty glare without captions.

7. **The wall and skyline.** In `02` and `07` the rampart shows pale broken faces and
   gaps; in `07` people are working on it. In `10` the ziggurat is a dark stepped mass
   with a plain, unformed top; it has no more than three stages and no blue.

8. **People.** In `08` and `33`, point to at least four kinds of person by silhouette
   (for example man in shawl, woman in long robe, child, porter, priest, soldier).
   **Expected:** possible from shape alone (headgear, dress length, size, what is
   carried), not from colour.

9. **Tablet.** In `04`, `20` and `21`: the tablet looks like baked or dried clay, not a
   flat beige rectangle; signs are sharp-edged impressions; `21` shows rolled seal
   impressions and a broken corner. In `04`, the toggle shows only "You cannot read
   this yet". In `20`, a gloss card shows sign, reading and meaning.

10. **Record marks.** In `03`, `25`, `32` and `55` every name plate or entry carries a
    record mark (a small clay tablet) and no evidence word (attested, inferred, invented)
    or source line is on the play surface; in `25` "About the record" explains all three
    marks; in `57` the popover gives the meaning and the source; the three marks differ in
    greyscale.

11. **Learnable.** Show only `01-title`, `02-arrival-quay-dawn` and
    `03-toll-inspector` to a reviewer who has not read the docs (a fresh agent with no
    other context will do). Ask: "What do you do next?"
    **Expected:** start a new game; go to the man on the quay and speak to him; give
    him the tablet he asks for. Then show `05-first-purchase` alone and ask how to buy
    the bread. **Expected:** pick the quantity and accept the weighed price.

## C. Live play: a new game and the first five minutes

**Played first by script.** Run `bin/ur playtest --out var/playtest` (README.md §11,
Playtests). **Expected:** exit 0; every script prints `PASS`; `var/playtest/report.json`
has `ok: true`. The scripts play, as a player does (each script's `covers` names
its steps): `first-minutes` (12–18, under five minutes), `opening` (13, the opening
watched through), `click-to-walk` (19), `reading-and-commissions` (20–21, 26),
`learning-signs` (20; world step 7), `unlawful-commission` (22), `law-and-fighting`
(23–24, 27, the oath's hold timed for a true and a false statement), `fight` (24),
`time-and-home` and `needs-and-sleep` (25), `rites` (27), `access-and-ending` (28, 31,
35), `endings` (29 and a death), `keyboard-only` (30), `narrow` (31), `motion-and-text`
(32), `accessibility` (33), `server-loss` (34), `reload` (35, every resumable state),
`districts-and-credit` (the six districts, a temple court, the credit form), `session-shape`
(45),
`lend-and-collect` (the creditor's side of credit), `world-evidence` (world steps
6 and 8) and `first-contact` (14–16: the "You" label, no card on the need pips or the record
marks (their tooltips instead), measures at the first weighing, the weights line, the
prompt hidden behind panels). A step below that a script covers passes when its script passes **and** the
judgment it asks for (look, timing, wording) holds in the script's PNGs or in the live
browser; any `FAIL` line is a FAIL of the step it covers.

12. Run `bin/ur serve --data-dir var/shots/data` (it serves the games kept by step 2)
    and open the URL it prints (`http://127.0.0.1:8740`). Start a stopwatch.
    **Expected:** the title screen of `01-title` appears with no console errors (check
    the browser console), with New game and Continue.

13. Choose **New game** with the keyboard only (`Tab` to it, `Enter`), then confirm
    the default name (Nūr-Sîn) in the name choice.
    **Expected:** the name list shows the default and the allowed names with record marks.
    The opening plays (§7 shots 1–3): rain, the boat on the canal with no donkey, the
    quay. Each shot can be skipped with a key. Control is handed over within 60 s; the
    only lit prompt is the toll inspector's.

14. Walk to the inspector with arrows or WASD and press `E`.
    **Expected:** the conversation band opens with his portrait (same style as the map
    figure), his appearance as a caption and his greeting (asking for the tablet) as the
    first line of the transcript; the player does not move and the page does not scroll;
    holding an arrow key while it is open does not walk; there is no "Greet" choice.

15. Choose "Show the tablet of the king".
    **Expected:** the tablet viewer opens; no sign is underlined or glossed; focusing a
    sign with `Tab` announces "a sign you cannot read"; `T` shows "You cannot read this
    yet". He reads it aloud. The lesson `lesson.kings_tablet` appears as his words in the
    transcript, with nothing to dismiss, and a new line appears in Codex → Learned. `Escape` closes the viewer and focus
    returns to the game. He then asks for the toll; choose to pay it.
    **Expected:** silver goes on his scale against weight stones; the top strip's
    silver falls; `lesson.weigh_silver` appears as his words.

16. Walk to Bēltāni at the quay booths beside the toll and buy bread and beer.
    **Expected:** the trade panel opens with the balance scale, the haggle control and
    the weights choice ("their weights" only, since he owns no set); the bread sits in
    one pan; the quoted price appears as weight stones in the other; after buying, the
    beam settles level, silver in the top strip falls by the quoted amount, and the
    food and drink marks change drawn state. `lesson.buy_bread_beer` appears as her
    speech (a loaf for a grain of silver, or barley).

17. Walk to Sîn-rēmēni at the landing steps and sell him tin from your bundles.
    **Expected:** the sale uses the same scale; silver rises by the quote;
    `lesson.first_sale` appears as his speech. Stop the stopwatch: **under five
    minutes** from step 12.

18. Walk to the breach in the wall and through it into the old quarter.
    **Expected:** a district vignette plays on each district change; the gap is visible as a path through a raw bank with brick heaps;
    people are quarrying or demolishing; the old quarter has at least three kinds of
    moving ambient element (smoke, birds, washing, water, palms, people).

19. Click on a distant street tile, then tap-style click a person.
    **Expected:** the player walks a sensible path around walls; clicking the person
    walks next to them and opens the interaction.

## D. Reading, commissions, law, fighting, time

Each step opens a kept game from `report.json` at `/#g={id}`.

20. **Reading after learning signs.** Open the game of `20-tablet-read`; open the
    ledger (`L`) and the loan tablet.
    **Expected:** known signs show a dotted underline; hover or focus shows sign,
    reading and meaning with a badge; unknown signs show nothing; `T` shows
    transliteration with `x` for unknown signs and translation only for readable
    segments; any unlisted signs are drawn as light wedge groups, never glossed, and
    focus on them says "signs this game does not draw"; `F` flips to the reverse.

21. **A commission resolved lawfully.** Open the game of `23-commissions`; press `J`.
    Choose the commission whose tablet the view shows as sealed and dated after the
    edict (the sound claim). Follow it to the debtor and choose the option that
    presents the tablet and asks for payment (Demand).
    **Expected:** events show payment, the tablet becomes "settled" in the ledger, and
    any standing change is shown as an event line. No client text calls the act good
    or bad.

22. **A commission resolved unlawfully.** In the same game, take the
    other commission and resolve it by an option the engine marks as taking without
    lawful right (for example seizing a pledge on a void claim).
    **Expected:** the engine's consequences appear as events (witnesses, a complaint
    or summons, standing loss) in plain words, each presented by its scene; the client
    adds no commentary.

23. **An oath at the gate.** Open the game of `26-court-oath` (its statement is true).
    **Expected:** the court tableau with the gate, parties and witnesses; tablets in
    evidence open in the viewer; the statement to be sworn is shown in full; the
    choices are Swear, Refuse and Settle, with no "truly" or "falsely" option. Choose
    Swear and time the hold before the events: about 3 s. Then open the game of
    `26b-court-oath-false` (its game id is in `report.json`; its statement is false),
    choose Swear and time again. **Expected:** the same scene, pose and hold; only
    the statement and the event text differ.

24. **A fight.** Open the game of `27-combat`. Use only the keyboard.
    **Expected:** move buttons are reachable with `Tab` and `1`–`9`; each exchange
    plays a short motion and one line; wounds show as posture and a dark mark on
    cloth, no blood; no timer; after the fight, legal consequences arrive as events.

25. **Sleep and month change.** Open the game of `13-month-end-evening` and note the
    look of the lanes and fields. Choose Sleep.
    **Expected:** a fade with the new date; the top strip shows day 1 of the next
    month at dawn; lanes now show the next season's state (for viii → ix: wetter,
    darker mud and puddles; young green in fields). No count of remaining months
    appears anywhere.

26. **Codex.** Press `C`.
    **Expected:** tabs Learned and the codex topics of §5.9 (including Trade); entries
    show a record mark and the source written out ("From the record: …"); no entry about
    the end of Ur is listed; "About the record" at the head explains the three marks; the whole sheet is
    usable with `Tab`, arrows and `Enter`; `Escape` closes it.

27. **Rites are the same in every game.** Open the games of `28-rite-a` and
    `29-rite-b` in two tabs and perform the offering in each.
    **Expected:** the same scene, same 4 s, same words before the events. Nothing on
    screen names or hints at which gods act.

## E. The ending

28. With the server of step 12 still running, run
    `bin/ur simulate --seed 1740 --save-to var/shots/data` in a second terminal.
    **Expected:** exit 0; it plays to the ending and prints `saved <id>`. Open
    `/#g=<id>` in the browser (the server rescans its saves, so the game is there).
    **Expected:** the epilogue pages under player control: what the player did, in
    past-tense prose without judgment and without saying whether any claim was really
    sound, void or false, then "What the record says" with badges and sources. No
    mention of a silent or real heaven.

29. Open the game of `31-ending-carry`.
    **Expected:** the emptying city at dawn (people leaving, doors ajar), then the
    carry panel with pictured capacity (his pack and any donkey, no boat); choices work by keyboard; no timer; after
    confirming, unchosen tablets show "uncollectable" in the ledger.

## F. Access and robustness

30. **Keyboard only.** Repeat steps 13–17 without touching the mouse.
    **Expected:** every step is possible; focus is visible on every control (lamp-
    coloured ring); `Escape` closes each panel; `?` shows the controls card.

31. **Narrow window.** Resize the browser to 360 px wide (or open the kept game of
    `33-narrow-street` in a 360 px window). Walk by tapping; open trade, tablet, map,
    codex.
    **Expected:** no horizontal scroll; panels are full-screen sheets with a close
    button; the bottom bar and interact button are usable; text is not clipped.

32. **Reduced motion and text size.** In the pause menu (`Escape`), set Reduce motion
    on and Text size 150 %.
    **Expected:** water, palms, smoke and birds stop; transitions are instant; text is
    larger everywhere including the top strip and prompt; nothing overlaps.

33. **Screen reader labels.** Inspect the page's accessibility tree in the browser.
    **Expected:** the canvas has a label naming district, watch and weather; each
    open panel is a labelled dialog; the Nearby list (`N`) lists interactables as
    buttons.

34. **Server loss.** Stop `bin/ur serve` (Ctrl-C) while in a game and try an
    interaction.
    **Expected:** the "Connection lost; retrying" banner; walking still works; actions
    are disabled. Start `bin/ur serve --data-dir var/shots/data` again. **Expected:** the banner clears and the
    interaction works.

35. **Reload.** Reload the page.
    **Expected:** the same game resumes at the same district and place with the same
    date, silver and ledger. From the title screen, Continue opens it too.

## G. The first day, read back with `bin/ur session`

36. **First day by the cues.** Run `bin/ur playtest first-day --out var/playtest`. It plays
    a new game following only what the screen says: the toll, then the guide label and the
    Commissions to food, the first sale and the father's house.
    **Expected:** PASS within its 300 s limit. After the toll the Commissions list
    "Something to eat", "Sell some of your tin" and "Your father's house"; the guide label
    names the next one; entering the house shows Amat-Ninsun's homecoming lesson and adds
    "Present yourself to the ward overseer". Then run `bin/ur playtest whole-first-day
    operator-route --out var/playtest`: both PASS (the first day to sleep and day 2; the
    operator's route, every stop answered).
37. **The session reads clean.** Run `bin/ur session --list --data-dir var/playtest/data`,
    then `bin/ur session <the first-day game> --data-dir var/playtest/data`.
    **Expected:** the summary says `traded yes`, `ate`/`found home yes` (bread bought and
    the house entered) and a real duration under five minutes from the start to the first
    sale; the friction list has no `repeated refusal`, no `talk that said nothing` line and
    no `client error`. The same holds for the `whole-first-day` and `operator-route` games,
    and neither lists a place `entered and left with nothing shown`; only the
    `operator-route` lists `doors tried while closed`, for the shut doors it goes to on
    purpose.
38. **Doors and talk answer.** In a game (`bin/ur serve`), at dawn on the quay, face the
    Reed Boat and the Sealed House; ask Ipiq-Marduk for news twice and about work.
    **Expected:** the prompts read "The Reed Boat — shut until the afternoon" and "The
    Sealed House — sealed"; `E` shows who keeps it and when it opens, or the palace seal
    and a neighbour's words, and sends no action (`bin/ur session` shows no refused
    `enter`); news gives a piece of news (a rumour, or something the player has seen
    today) with his own reading of it, and asked again, a different one; work names
    someone with work and where he is. The `operator-route` playtest plays this step.

## H. Everyone is someone

39. **Every figure is a person.** In `42-quay-crowd-dawn`, `43-old-quarter-crowd-morning`
    and `44-procession-gate` (§2.8, §2.10).
    **Expected:** no two figures share a tile; no figure is a generic passer (every one
    is someone the view sent: open the kept game of `42` with `bin/ur serve` and hover or
    `Tab` through the people near the player, each prompt names a role or a name); most
    figures are doing something of their trade; no two neighbours look alike. In `44` the
    procession is a line of distinct priests and officials with the standard, a drum, a
    lyre and the shrine carried between two bearers, spaced so each part reads.
40. **The cast.** Look at `47-cast-sample` and the district sheets `48`–`53`.
    **Expected:** in `47` the child is small, the old person stooped or white-haired, the
    soldier armed, the slave woman's lock or plain dress visible, the priest shaven; on
    each district sheet no two people look alike at a glance (same build, dress, colour,
    head and carried thing). Any pair that does is listed as a content defect.
41. **Speak with everyone on the way home.** Run `bin/ur playtest speak-with-everyone
    --out var/playtest`. It pays the toll, then speaks with everyone near the toll, on
    the broken wall and in the old quarter on the way to the father's house, asking each
    "And you?", then opens the People view and an info card.
    **Expected:** PASS. Before the toll only the inspector's prompt is lit, and it reads
    "Speak with the toll officer and tax collector" (his title, engine §24.6, #58); after,
"Speak with Ipiq-Marduk, toll officer and tax collector". At
    least 5, 1 and 2 people are spoken with in the three districts; the answers recorded in
    `var/playtest/report.json` (`answers`) are none empty, none an id, no two the same.
    The frame time measured on the Quay at dawn is within 16.7 ms on average. Look at
    `speak-with-everyone--people-view.png` and `--info-card.png`: the People view groups
    the people met by district with where each was last seen and his last words; the card
    shows the name, its meaning, record mark and source, title, home and what was learned.
42. **One request of each kind.** Run `bin/ur playtest requests --out var/playtest`.
    **Expected:** PASS: a witness taken and done at once; a report kept silent; a person
    found on the broken wall (the guide's smaller label over him) and the finder's request
    done; word carried to a person at his door; a quarrel spoken for before the judges
    when they sit; a loan asked for another that opens the credit panel filled in. Each
    request's choice reads "Yes, …" / "Not now" (a report "Tell those who should know" /
    "Keep it to yourself") and each shows in Commissions with its goal line and state.
43. **Months on.** Run `bin/ur playtest months-on epilogue-people --out var/playtest`.
    **Expected:** PASS: three quay townspeople met in month viii, spoken with again in ix;
    in x Bēja tells that Ea-rabi has gone from the city, and the People view and Ea-rabi's
    card say "Gone from the city, a neighbour told you". The epilogue of a simulated game
    has its line "Of the people you came to know, …" naming people in words, with no ids.
44. **The sessions read clean.** Run `bin/ur session <game> --data-dir var/playtest/data`
    for the games of steps 41–43.
    **Expected:** no `client error`, no `repeated refusal`, no `talk that said nothing`.

## I. One calm screen (§5.0)

45. **The operator's session, replayed.** Run `bin/ur playtest session-shape --out
    var/playtest`. It plays a new game at 1440×685: the toll, the quay booths, the fish
    steps, the House of the Quay, the old quarter, six conversations (each "And you?" and
    two "Ask about…"), home, eat, sleep and wake.
    **Expected:** PASS: the calm counters are all 0 (no dismissal, the page never
    scrolled, no conversation closed and reopened, the player never moved while talking);
    no evidence word or source line and no stub answer ("Listen, then", "Ask a scribe")
    appears; he ate and slept; the six conversations took less than one watch. Its
    `report.json` lists the answers; read three "Ask about…" answers and judge that each
    is in the speaker's own voice and says something of use.
46. **The calm picture.** Look at `56-calm-arrival`, `54-here-home-evening`,
    `55-conversation-ask`, `57-record-popover` and `58-log` (§13 C1–C2).
    **Expected:** `56` shows only the city, the opening thought, one prompt, the strip and
    the six corner buttons; `54` lists the household by name, "Sleep until dawn" first,
    each verb with its cost and greyed verbs with their reason; `55` keeps the greeting
    and the answers in one transcript with the list in place; `58` lists the day's lines
    newest first.
47. **Talking never moves or scrolls.** In a game (`bin/ur serve`), at 1440×685, 1280×720,
    1024×640 and 360×740, walk up to a person holding an arrow key and press `E`.
    **Expected:** the conversation opens where he stands; the player and camera stay put
    while the key is still held; the page does not scroll (the browser's scroll position
    stays 0); every choice of the conversation and of the here view is inside the window
    (none below it, none to be scrolled to), and the player stays in view above the band.
    The `session-shape` and `calm-viewports` playtests play this step.
48. **Here, eat and sleep.** In the same game, press `E` with nothing in reach inside the
    father's house in the evening.
    **Expected:** the here view lists the people present and "Sleep until dawn" first,
    with "Rest a watch without sleeping" below it; with bread carried, a click on the
    food mark eats it (the mark's state rises) without opening anything; at the cook-shop
    "Eat a meal" buys and eats in one step. In the morning there is no Sleep at all; begun
    with food very low, "Rest a watch" is greyed with "too hungry to rest; eat first".
49. **Only those in reach.** In the same game, inside the father's house, stand by the
    doorway facing someone in the lane and press `E`; then stand on an open landing (the
    Fish Steps) and speak with someone in the street beside it.
    **Expected:** from the house nobody outside is lit and `E` opens the here view, whose
    "Talk with" lists only people the engine has present; from the landing the talk opens
    where the player stands (he steps out of the open place on his tile, never to a door).
    Press `M`: the plan shows "You are here" at his place, ringed, and the guide's target
    ringed with its title, and nothing covers it. The guide label names the engine's lead
    (engine §16 "The guide") without opening anything. "Show my seal" is answered by the
    person reading the player's seal aloud.
50. **Day 1 by what is said on the screen.** Run `bin/ur playtest said-on-screen
    first-day whole-first-day --out var/playtest` (at 1212×655 for the first), then
    `bin/ur session <game> --data-dir var/playtest/data` for the said-on-screen game, and
    look at its shots.
    **Expected:** all PASS. In the shots: the inspector's errands are his lines in the
    conversation, each with a "New task: …" sub-line; the trade view ends every Buy and
    Sell with a result line; the homecoming is a conversation with Amat-Ninsun naming his
    father; the here view at the cook-shop shows Trade above the people, every item
    numbered; the evening here view at home has "Sleep until dawn" first; the strip is one
    line at 1212 px; the Pack view opens by `I`, the Pack corner button and the strip's
    silver, and lists the tin with "Sîn-rēmēni buys tin at the Landing Steps…" (shots
    `80-pack`, `81-pack-narrow`: nothing clipped at 1440 and 360 px). The session summary shows the tin sold within five real minutes of the
    start, food eaten or carried, and the night slept at home.

51. **The originals.** Run `bin/ur playtest originals originals-viewports --out
    var/playtest` and `bin/ur screenshots --shots 59-original-popover,60-original-tablet,61-original-letter,62-original-law,63-original-yearnames,64-original-object,65-original-site,66-original-sign,67-original-corrected,68-original-yale,69-originals-codex,70-narrow-original,71-narrow-originals,72-narrow-popover --out var/shots`,
    and look at the shots.
    **Expected:** both playtests PASS: by keyboard alone at 1212×655 the artifact view
    opens from a person's popover, a place's, a law cited in the codex, the tablet
    viewer's real tablet of the kind, the codex's "The originals" and a record page of the
    ending (the last dated tablet, which the codex does not list before the ending), and
    Escape returns focus to the mark each time; at 1440×754, 360×740 and at 150 % text with
    reduced motion the view is whole, its close control in view, its pictures lazy and its
    links opening in a new tab. In the shots the popover keeps its three lines and gains
    one button ("See the original" with a thumbnail, "Read the text", "The law"); the view
    gives the picture room with its credit directly beneath in small italic; the
    transliteration and the translation stand side by side (stacked at 360 px) with the
    status in one plain line; signs the player knows are underlined in the
    transliteration. Nothing new is drawn on the play surface.

## Pass rule

Validation passes when steps 1–51 are all PASS and every question in §13 is yes,
with no step needing anything outside the commands above and the browser.
