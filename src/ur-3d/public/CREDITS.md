
## Sound (`audio/`)

All other sound is synthesized in code (`src/audio/`).

- `audio/donkey_bray.ogg`: "Donkey Bray" by StarNinjas, CC0. https://opengameart.org/content/donkey-bray
- `audio/sheep_baa.ogg`: "Sheep Baa", posted by AntumDeluge from a recording by mikewest, CC0. https://opengameart.org/node/132779

## Fonts (`fonts/`)

All under the SIL Open Font License 1.1; the licence texts are beside the files (`OFL-*.txt`).

- Gentium Book Plus and Gentium Plus: SIL International. https://software.sil.org/gentium/
- Noto Sans Cuneiform: The Noto Project Authors. https://github.com/notofonts/cuneiform

## Textures (`textures/`)

Photographic sources from [Poly Haven](https://polyhaven.com), licence
[CC0 1.0](https://polyhaven.com/license). Reduced, recoloured to neutral and repacked by
`tools/bake-textures.mjs`.

| File | Source |
|---|---|
| `plaster_*` | https://polyhaven.com/a/clay_plaster (colour), https://polyhaven.com/a/clay_floor_001 (relief) |
| `smear_*` | https://polyhaven.com/a/clay_floor_001 |
| `dust_*` | https://polyhaven.com/a/dirt_floor |
| `clods_*` | https://polyhaven.com/a/brown_mud_dry |
| `grass_*` | https://polyhaven.com/a/sparse_grass |
| `crackle_*` | https://polyhaven.com/a/sandstone_cracks |
| `salt_*` | https://polyhaven.com/a/dry_ground_01 |
| `rubble_*` | https://polyhaven.com/a/rubble |
| `weave_*` | https://polyhaven.com/a/hessian_230 |
| `stone_*` | https://polyhaven.com/a/withered_grass |

`bakedbrick_*`, `mudbrick_*`, `reed_*`, `mat_*`, `wood_*`, `palm_*` and `basket_*` are drawn by
the same tool and belong to this project.

## People (`models/`)

By [Quaternius](https://quaternius.com), all [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
Reproportioned, reduced to four levels of detail, neutralised in colour and repacked by
`tools/body-build.mjs`. Clothes, headgear, loads and some hair are made in code (`src/npc/body/garments.ts`).

| File | Source |
|---|---|
| `people.bin` (bodies, hair) | Universal Base Characters (standard edition). https://quaternius.com/packs/universalbasecharacters.html |
| `people.bin` (clips) | Universal Animation Library and Universal Animation Library 2 (standard editions). https://quaternius.com/packs/universalanimationlibrary.html, https://quaternius.com/packs/universalanimationlibrary2.html |
| `people-color.webp`, `people-normal.webp` | textures of Universal Base Characters |

## Animals (`models/animals/`)

By [Quaternius](https://quaternius.com), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
Rescaled, recoloured, reduced and repacked by `tools/build-animals.mjs`. All other animals, the
donkeys' blankets and packs, the plough and every boat are made in code (`src/animals/`, `src/boats/`).

| File | Source |
|---|---|
| `donkey.glb` | Donkey, Ultimate Animated Animals. https://quaternius.com/packs/ultimateanimatedanimals.html |
| `ox.glb` | Bull, same pack |
