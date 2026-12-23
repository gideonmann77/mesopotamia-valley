# How current browser 3D games are built with Claude: findings (2026-12-23)

Condensed from a research agent's report. V = fetched or run; I = inference.

- **Stack**: vanilla three.js + WebGL2 + TypeScript + Vite, no React. Pin `three@0.187`
  (`postprocessing@6.39` needs `<0.188`; r188 removed the WebGL GTAO/SSAO/SSR passes) (V).
  WebGLRenderer, not WebGPU (slower on CPU in a user benchmark; no headless support here).
- **Examples read**: *Claude of Duty* (mshumer; three r180, ~55k lines, no asset files):
  parallel agents on coupled visual concerns made things worse; one owner for sky, light,
  tone mapping and post made them much better; lazy shader compiles caused 0.7–1.2 s
  stalls, fixed by prewarming with real frames; procedural textures look like noise up
  close and characters like mannequins. *World of ClaudeCraft* (three 0.185, postprocessing,
  n8ao; CC0 KayKit/Quaternius/ambientCG/Poly Haven assets; sim/render split; crowd LOD by
  animation rate). *OPENWORLD "Vice Bay"*: wanted level, line-of-sight evasion, ladders,
  vaulting. Vibe Jam 2026: top four were three.js.
- **Characters**: Quaternius Universal Base Characters + Universal Animation Library 1 & 2
  (CC0; same 65-bone rig; clips play without retargeting) (V). Outfits are wrong for Ur:
  generate kilts, robes and shawls in code. Bodies are 14–15k triangles: build LODs.
- **Other CC0 assets**: Quaternius animals (donkey with walk/gallop), props, palms; Poly
  Haven textures (`dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{id}/{id}_{diff|nor_gl|arm}_1k.jpg`)
  and HDRIs. itch.io downloads need a browser click-through; Kenney pages carry a `noai` tag
  (nothing taken). No CC0 goat, birds or reed boat found: build in code.
- **Headless**: Playwright Chromium runs WebGL2 on SwiftShader on this machine (V), about
  0.2–0.6 s per 720p frame: use for correctness and screenshots, not frame rate.
- **Feel**: coyote time and jump buffer ~0.12 s; roofs as a connected route with 2–4 m gaps;
  people who react loudly to mischief.
