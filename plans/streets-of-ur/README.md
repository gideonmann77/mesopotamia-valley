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
