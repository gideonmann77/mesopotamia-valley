# The static build: playing from GitHub Pages

The game can be played from a static web host with no server: GitHub Pages, at

    https://gideonmann77.github.io/mesopotamia-valley/

That address is **unlisted**. Nothing links to it: not the operator's site
(`gideonmann77.github.io`), not the repository's "Website" field, not the README. It is found
only by typing it.

The static build is the same client (`docs/client/`) and the same engine
(`docs/engine/`). What changes is where the engine runs: in the page, instead of behind
`bin/ur serve`.

## 1. What the build contains

`bin/ur build-static --out DIR` validates the content (it refuses, printing the problems, as
`serve` does) and writes a directory that any static file host can serve from any path:

| Path in `DIR` | What |
|---|---|
| `index.html` | the client's `index.html`, loading `dist/static.js` instead of `dist/main.js` |
| `dist/static.js` | the client bundled with the engine and the in-page server (§2) |
| `content-set.json` | the full content set the engine is built from, as `loadContent` returns it (engine §3), with its `digest` and `glyphs` |
| `styles/`, `fonts/`, `artifacts/` | copied from `web/` unchanged |
| `.nojekyll` | empty; the host serves the files as they are |

Every path the page loads is relative, so the directory works at `/` or under a
sub-path such as `/mesopotamia-valley/`. Nothing else from `web/` is copied (no
`playtests/`, no `shots.json`, no source maps).

It prints one line: `build-static: N files, M MB in DIR`. Exit 0 on success, 1 on a usage
error, 2 on content errors (as `serve`).

**Hidden state is not secret here.** `content-set.json` holds the whole content set,
spoilers included, so anyone who opens the files can read the heavens and the ending. This
is accepted for the static build (operator ruling). The rule of engine §17.5 still holds for
what the client *shows*: the in-page server returns the same views as `serve`.

## 2. The in-page server

`dist/static.js` first fetches `content-set.json` and builds the engine's index from it.
Then it answers the client's own requests to `/api/…` inside the page, and only then starts
the client. The client is unchanged. It still calls the routes of engine §17.1, and gets the
same bodies, status codes and error model (engine §21.2) as from `serve`:

| Route | In the page |
|---|---|
| `GET /api/health` | `{"ok": true, "engine_version", "content_digest", "trace": false, "film": false, "data_dir": null}`, so the client records no session trace and no film |
| `GET /api/content` | the content bundle (engine §3.17) plus `engine_version`, `content_digest` |
| `GET /api/games` | the games saved in this browser, newest first |
| `POST /api/games` | a new game; the seed is random (`crypto.getRandomValues`) unless given; the id is 16 hex characters |
| `GET /api/games/{id}`, `POST /api/games/{id}/actions`, `GET /api/games/{id}/originals` | as engine §17.1; actions on one game are applied in order |
| `POST /api/games/{id}/trace`, `POST /api/games/{id}/film` | 204, nothing kept |
| any other `/api/…` | 404 `not_found` |

Requests that are not to `/api/…` (fonts, styles, artifact images) go to the host as usual.

**Saves** live in the browser's `localStorage`, one key per game:
`mesopotamia-valley:save:{game_id}`. The value is the save file of engine §21.1, plus
`updated` (the time of the last write, which `GET /api/games` sorts by, since there are no
file times). It is loaded by the same rules: the snapshot is used when the content digest and engine version
match and its hash verifies; otherwise the actions are replayed from the seed; if they no
longer replay, the save is incompatible (409 `save_incompatible`). A save is written after
every accepted action. If the browser refuses the write because storage is full, the save is
written again without its snapshot (it loads by replay). If that is refused too, the game
goes on in memory, and the page logs one warning to the console (not an error).

Saves belong to one browser on one device. Clearing the site's data deletes them. A save
written without its snapshot is listed by `GET /api/games` only once it has been loaded.

## 3. Deployment

`.github/workflows/pages.yml` deploys on every push to `main` (and by hand,
`workflow_dispatch`). It checks out the repository, sets up Node 22, runs `npm ci` and
`bin/ur build-static --out _site`, and publishes `_site` with GitHub's Pages actions. The
repository's Pages source is "GitHub Actions". The operator's own site
(`gideonmann77.github.io`) is a separate repository and is not touched.

## 4. Commands

These are additions to the `bin/ur` table of engine §2:

| Subcommand | Arguments | Behaviour | Exit codes |
|---|---|---|---|
| `build-static` | `--out DIR` (required) | Builds the static site (§1). Empties `DIR` first. | 0 ok; 1 usage; 2 content errors |
| `serve-static` | `DIR` (required), `--host` (default `127.0.0.1`), `--port` (default `8741`) | Serves the files of `DIR` and nothing else (no `/api`), as a static host does, and prints its URL. For playing the static build locally. | 0 stopped; 1 usage |
| `playtest` | adds `--static DIR` (serve `DIR` with `serve-static` on a free port and play the scripts against it) and `--url URL` (play against a site already running, such as the Pages address; no server is started) | With either, there is no game server: a step that needs one (`game`, `simulated`, `server_stop`, `server_start`) fails, saying the step needs `bin/ur serve`, and no session traces or films are read. | as `playtest` |

## 5. Playtest

`web/playtests/43-saved-in-browser.json` plays the part of client validation steps 12, 13
and 35 that needs no server: the title, New game, one action, a reload that resumes the same
game at the same `seq`, then the title's Continue opening it. It passes against `serve`,
against `--static`, and against the Pages address.
