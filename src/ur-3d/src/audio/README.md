# Sound

Everything heard in Streets of Ur is computed in code, apart from two short CC0 animal
recordings (`public/audio/`, credited in `public/CREDITS.md`) that join the synthesized takes.

## For callers

```ts
game.audio.play('pot_break', { at, volume: 1, pitch: 1 });  // without `at`: heard "in the head"
game.audio.voice(at, npc.looks, shout, { id: npc.id, text }); // babble; id and text optional
game.audio.setTension(0..1);                                  // the chase drum; 0 lets it die away
```

All are safe at any time, at any rate: before the first click, in tool mode, with unknown names.
A name sounds at most once per its gap (30 ms to a few seconds), so doubled calls in one step are heard once.
Tools: `?audio=1` turns sound on in tool mode, `?audio=0` off; `game.system('audio').status()` reports.

| Group | Names |
|---|---|
| Feet | `footstep_` + `dust mudbrick bakedbrick plaster reed wood water mud field grass stone bitumen` |
| Body | `jump` `land` `roll` `slide` `climb` `cloth` `grunt` `swim_stroke` `eat` `drink` `whistle` |
| Hands, things | `grab` `drop` `whoosh` `punch` `thud` `pot_break` `jar_smash` `crash` (a stall going over) `coins` (silver weighed) `door` `wood_creak` `ladder` |
| Water | `splash` `splash_big` `pole` `oar` |
| Animals | `donkey_bray` `sheep` `goat` `dog_bark` `goose` `ox` `jackal` `wings` `sparrow` `dove` `partridge` `frog` |
| Work | `hammer_metal` `mallet` `pick` `quern` `loom` `shaduf` |
| Signals | `horn` (from the wall) `drum` `lilissu` (temple kettledrum) `balag` |
| Voices | `cry_fish` `cry_dates` `cry_bread` `cry_beer` `cry_thief` `cry_halt` `cry_fire` `baby` `school_chant` `tow_chant` `lament` |
| Interface | `ui_tick` `ui_open` `ui_close` `discover` `job_start` `job_done` `job_fail` `heat_up` `arrest` |
| Music's own | `lyre_low` `lyre_mid` `lyre_high` `pipe` `drum_dum` `drum_tek` `drum_slap` |

Also understood: `hurt` `vault` `swing` `throw` `shove` `hit` `strike` `smash` `break` `silver` `bark` `bray` `creak` `gong` `kettledrum` `footstep`.

**Played by itself** from events, so do not call these yourself: `footstep`, `prop-broken`, `prop-taken`,
`npc-struck`, `npc-shoved`, `npc-down`, `npc-spoke` (unless `voice` was called for the same person in
the same moment), `crime-witnessed` (the thief cry), `animal-mounted`, `boat-boarded`, `discovered`,
`job-*`, `silver-changed`, `heat-changed`, `player-arrested`, `player-down`, `paused`, and any `noise`
whose `kind` is one of the names above.

**Places** come from the plan: `work` anchors by words in `what` (copper, brick, boat, loom, quern …),
`fire` and `oven` crackle when lit (house ovens at meal times), `prop_cluster` querns and looms work, `stall` anchors cry their goods while a vendor stands by, cargo `mooring`s hear the
tow gang, `school` buildings recite, water and marsh sound from their nearest edge.

## How it works

`recipes.ts` (names → pure functions giving samples; `dsp.ts`, `vocal.ts`) → `bank.ts` (buffers, made in a
worker) → `mixer.ts` (28 voices, beds, reverberation, limiter) ← `ambience.ts`, `music.ts`, `system.ts`.

- `npx vitest run tests/audio`: levels, character, tuning, scheduling.
- `node tools/audio-render.mjs`: every sound and seven 24 s scenes to `shots/audio/*.wav`, with checks.
- `node tools/audio-live.mjs`: the real game with sound on: gesture, voices, leaks, cost.

## What is known and what is not

The two scales follow the tuning tablet from Ur (UET VII 74) in the usual modern reading. The melodies,
the hauling song and the drum patterns are invented. The street cries are the composed Akkadian of the
city bible §7, not attested. *Tu-ta-ti* is the scribal school's real first exercise.
