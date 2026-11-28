# Static build validation

Confirms that the game plays with no server, from the static build (`README.md` in this
folder), locally and at its Pages address. Run the steps in order from the repository root.

1. Run `npm run typecheck` and `npm test`.
   **Expected:** both exit 0.

2. Run `bin/ur build-static --out var/static`.
   **Expected:** exit 0 and one line `build-static: N files, M MB in …/var/static`.
   `var/static` contains `index.html`, `dist/static.js`, `content-set.json`, `.nojekyll`,
   `styles/`, `fonts/` and `artifacts/`, and has no `playtests/` and no `shots.json`.
   `grep -c 'dist/static.js' var/static/index.html` prints `1`.

3. Run `bin/ur playtest --static var/static --out var/static-playtest 01-first-minutes 07-keyboard-only 22-opening 43-saved-in-browser`.
   **Expected:** `4 of 4 playtests passed`. No console errors are reported. The title
   screenshot (`var/static-playtest/first-minutes--title.png`) shows "Mesopotamia Valley",
   New game and Continue over the river.

4. Run `bin/ur serve-static var/static` and open the URL it prints in a browser. Choose
   New game, walk to the toll inspector and talk to him, then reload the page.
   **Expected:** the game plays as under `bin/ur serve`; after the reload it resumes where
   it was. Stop the server with Ctrl-C.

5. Push to `main` (or run the workflow by hand: `gh workflow run pages.yml`), then run
   `gh run list --workflow pages.yml --limit 1`.
   **Expected:** the latest run's status is `completed` and its conclusion `success`.

6. Run `bin/ur playtest --url https://gideonmann77.github.io/mesopotamia-valley/ --out var/pages-playtest 01-first-minutes 43-saved-in-browser`.
   **Expected:** `2 of 2 playtests passed`.

7. Check that the address is unlisted: run
   `curl -s https://gideonmann77.github.io/ | grep -ci mesopotamia` and
   `gh repo view gideonmann77/mesopotamia-valley --json homepageUrl`.
   **Expected:** `0`, and an empty `homepageUrl`.
