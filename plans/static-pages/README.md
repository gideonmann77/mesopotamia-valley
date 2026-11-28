# Plan: play from GitHub Pages (static build)

Operator request (2026-11-28): make the game playable from GitHub Pages under
`gideonmann77.github.io`, at an unlisted address (reachable only by typing it).

Spec: `docs/static/README.md` (new). Validation: `docs/static/static.validation.md` (new).

## Approach

The engine is already browser-safe (engine §1). The static build bundles it into the page with
an in-page server. That server answers the client's `/api/…` requests by intercepting
`fetch`, so the client itself is unchanged. Saves go to `localStorage` in the §21.1 format.
The site is served as a project Pages site of this repo at `/mesopotamia-valley/`, which
GitHub places under the operator's user domain. The user site repo is not touched.

## Changes

1. `src/back-to-ur/server/save-format.ts`: the save rules without `node:fs` (format check,
   migrations, snapshot-or-replay, `replay`, `rejectionStatus`), so `saves.ts`/`app.ts` and
   the page share them. Refactor only, so the existing server tests guard it.
2. `src/back-to-ur/web/src/local/server.ts`: the in-page server (`LocalServer.handle(method,
   path, body) → {status, body}`) over a `Storage`, and `installLocalServer()` patching
   `fetch`/`sendBeacon`. `src/back-to-ur/web/src/static-main.ts`: the entry.
3. `src/back-to-ur/cli/build-static.ts` (`bin/ur build-static`), `src/back-to-ur/server/static.ts`
   (`bin/ur serve-static`), `playtest --static DIR / --url URL`.
4. `web/playtests/43-saved-in-browser.json`.
5. `.github/workflows/pages.yml`, then enable Pages with source "GitHub Actions".

## Tests (red/green)

- Hardcoded (vitest, `tests/back-to-ur/static/`): local server routes, status codes and
  errors match §17.1/§21.2. Saves round-trip through a fake Storage (snapshot path, replay
  path, incompatible save). Quota fallback: no snapshot, then memory only. `/api/games` is
  listed newest first. trace/film return 204. `build-static` output layout. The engine-purity
  scan still passes for `save-format.ts`.
- Browser (playtests): `43-saved-in-browser`, plus 01/07/22 against `--static` and `--url`.

## Validation

`docs/static/static.validation.md` steps 1–7.

## Summary

- **Outcome:** done. The game plays from https://gideonmann77.github.io/mesopotamia-valley/,
  deployed on every push to `main`, linked from nowhere.
- **Decisions:** the client is unchanged; the in-page server intercepts `fetch` for `/api/…`.
  Save rules are shared with the server through `server/save-format.ts`, and static file
  serving through `server/static.ts`. Saves carry an extra `updated` field (no file times in
  localStorage). The bundle is minified: `static.js` is 0.8 MB and `content-set.json` 2.2 MB.
- **Issues encountered:** `check-content` throws on a place with no `actions` instead of
  reporting it (#75). The static build exposes all hidden state to anyone who reads the
  files (written into docs/static as an operator ruling; #76 for confirmation).
- **Validation:** all 7 steps pass (validation-results.md).
