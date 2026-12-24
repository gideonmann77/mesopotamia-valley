# Plan: Streets of Ur (version 2)

Operator's brief (2026-12-23): keep version 1; build, in a separate place, a
first-person 3D open-world game of Ur in the same period with the same protagonist and
side jobs, where movement and action replace point-and-click, fun comes before
teaching, and the look is beautiful and immersive. Work through the day with Opus
agents and go as far as possible; further rounds will follow.

## What is being made

The specifications were written first, from the brief and the research:
`docs/v2/README.md` (design), `docs/v2/play.md` (rules), `docs/v2/city.md` (the city),
`docs/v2/architecture.md` (code). They were drafted by the agent, not the operator,
and are for the operator to correct.

The implementation is `src/ur-3d/` (three.js, Rapier, Vite, TypeScript; static site).
Version 1 is untouched.

## Stages

1. **Research** (done): how current browser 3D games are built; what version 1 content
   can be reused (`research_notes/Ur 3D city/v1_content_survey.md`); the physical city
   (`research_notes/Ur 3D city/city_bible.md`).
2. **Foundation** (done): loop, contract (`src/core/api.ts`), physics, tools.
3. **Wave 1**, in parallel: city plan and queries; sky, light and materials; the
   player's body; HUD; sound; content conversion; people's bodies.
4. **Wave 2**: city meshes (houses, monuments, wall, water, plants); people's daily
   round; props; animals and boats; heat and the watch; trade; jobs; the opening.
5. **Integration and play**: playtests, tuning the feel, performance, the look.

## Verification

- Unit tests (vitest) for pure logic; playtests (`tools/playtest.mjs`) for behaviour;
  screenshots judged by eye.
- **Validation workflow:** `docs/v2/v2.validation.md`, run at the end of each round and
  recorded in `plans/streets-of-ur/validation-results.md`.

## Summary at the end of the first day (2026-12-24)

**Outcome: partial.** The game exists and is playable end to end in a browser, but the
validation workflow has never passed, and the operator's two play sessions found it too slow
on their laptop and hard to get into.

**Built and on branch `streets-of-ur` (last commit smoke-tested in the browser):** the city
plan at true scale (about 2,900 houses, wall, harbours, canal, fields, marsh), houses with
courts, roofs and interiors, the monuments, scenery, sky and light, the player (run, climb,
roofs, swim, ride, boat), about 1,050 people with daily rounds, animals and boats, props and
stalls, heat, the watch, judgment and trade, the HUD, map and journal, synthesized audio,
the opening and ten jobs, pursuits (60 finds, the Game of Twenty Squares, sling, viewpoints,
taverns, footraces), traffic and 21 street happenings, talk with anyone, a prose layer of
1,123 pieces, a play recorder with a logging server and a review tool, and a quickstart
(`src/ur-3d/README.md`).

**Validation (`docs/v2/v2.validation.md`):** not passing.
- First full run (QA agent): steps 1, 2, 4, 5, 8 passed; step 3 had 7 failing tests; step 6
  passed 6 of 10 scripts; step 7 failed by eye. See `validation-results.md`.
- Fix rounds then made `mischief`, `watch`, `people` and `perf` pass when run singly.
- A second full run on the frozen tree at commit 83229c8 was stopped at the operator's
  request after step 5: steps 1, 2, 4, 5 passed; step 3 failed with 1 of 965 tests (which
  test was not identified; a city-generation time limit has failed under load before).
  Steps 6–8 were not rerun. Step 9 (a person on a GPU) has not been done as written.
- Known failing: stepping ashore from a boat in the `ride` script.

**Issues encountered**
- Eleven and more agents running headless browsers at once overloaded the shared machine;
  a low-priority, one-at-a-time rule was added to `src/ur-3d/CONTRIBUTING.md`.
- The game was tuned by counts on a machine with no GPU. The operator's laptop has
  integrated graphics and ran it at a median of 36.5 frames a second with long stalls (#79).
- The operator's sessions showed play problems no scripted test caught (#80).

**Gaps found:** spec questions are in #77 and #78; what was built beyond the spec is in #82.

**Decisions**
- Work is on branch `streets-of-ur`, not `main`, because `main` deploys v1.
- `docs/v2` was written by the agent from the operator's brief and has not been reviewed.
- Unfinished fixes are parked on branch `streets-of-ur-wip` with failing tests (#81).
- The recorded session log stays on the devbox (`/home/ubuntu/ur-play-logs`), not in the
  repository, because it describes the operator's machine.
