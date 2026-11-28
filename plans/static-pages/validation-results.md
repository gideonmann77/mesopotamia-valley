# Validation results: docs/static/static.validation.md

1. `npm run typecheck`, `npm test`: PASS, 117 files and 1440 tests.
2. `bin/ur build-static --out var/static`: PASS. `build-static: 170 files, 35.4 MB`. Layout as
   specified; `index.html` loads `dist/static.js`; no `playtests/`, no `shots.json`.
3. `bin/ur playtest --static var/static … 01-first-minutes 07-keyboard-only 22-opening 43-saved-in-browser`:
   PASS, 4 of 4, no console errors. The title shot shows "Mesopotamia Valley".
4. `bin/ur serve-static var/static`: PASS. It prints its URL; `/` is 200, `content-set.json`
   is 200 (2.2 MB), `/api/health` is 404; it stops on SIGINT. Play in a browser is covered
   by step 3's Chromium playtests (new game, talk, reload, Continue).
5. Pages workflow run 46203570879: PASS, `completed` / `success`.
6. `bin/ur playtest --url https://gideonmann77.github.io/mesopotamia-valley/ … 01-first-minutes 43-saved-in-browser`:
   PASS, 2 of 2. Screenshot `first-minutes--handover.png` shows the quay from the live site.
7. Unlisted: PASS. `curl -s https://gideonmann77.github.io/ | grep -ci mesopotamia` prints 0;
   `homepageUrl` is "".

## Manual steps
- One-time: enabling Pages with source "GitHub Actions"
  (`gh api -X POST repos/gideonmann77/mesopotamia-valley/pages -f build_type=workflow`).
  It is repository configuration, done once, not part of a validation run.

## Validation improvements
- Step 4 is a human check; steps 3 and 6 automate the same play. Step 4 could be dropped,
  or reduced to the `serve-static` probe.

## Additional scenarios
- A storage-full browser: covered by unit tests only, not in a real browser.
- A long game resumed after a content change (replay path in the page): unit-tested; replaying
  a full 1500-action game takes about 3 s in Node, and probably more on a phone.

## Process improvements
- The workflow's actions run on Node 20, which GitHub now warns is deprecated (it forces
  Node 24). Bump `actions/checkout`, `actions/setup-node` and `actions/upload-pages-artifact`
  to their next majors when convenient.
