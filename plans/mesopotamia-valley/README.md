# Plan: rename to Mesopotamia Valley; one name, no name choice

Operator request (2026-11-28):
1. The game is named **Mesopotamia Valley**.
2. The title screen offers one name (chosen by the agent: the scenario's default,
   Nūr-Sîn) and nothing else — New game no longer shows the list of names.
3. Prepare the repo to be made public.

## Changes
- `docs/client/README.md` §7 shot 1 and §11, `docs/client/client.validation.md` step 13:
  New game asks no name; the player is `player.name`. (Operator ruling.)
- Game name "Back to Ur" → "Mesopotamia Valley" in `docs/`, `src/`, `tests/`, `bin/ur`,
  `package.json`. Historical records (`plans/`, `research_notes/`, `reports/`, `output/`)
  are left as written. Directory names (`src/back-to-ur/…`) and the repo name are unchanged.
- `src/back-to-ur/web/src/ui/title.ts`: New game calls `newGame(player.name)` directly;
  the name list, its Escape handler and its CSS are removed.
- `src/back-to-ur/cli/playtest.ts` and playtests 01, 07, 22: no "What is your name?" / Begin.
- Public-readiness: local absolute paths in `research_notes/` made relative; a private
  repo name in `.claude/skills/add-worker/SKILL.md`'s example replaced with a placeholder.

## Validation
`docs/client/client.validation.md` steps 12–13 (and 30, keyboard only), via playtests
`01-first-minutes`, `07-keyboard-only`, `22-opening`.

## Summary
- **Outcome:** done. Typecheck clean; `npm test` 1412/1412; the three playtests pass.
- **Decisions:** the engine still accepts `names_allowed` (engine §17 unchanged); only the
  client stops offering them. The subtitle "Ur. Month viii, year 10 of Samsu-iluna." stays.
