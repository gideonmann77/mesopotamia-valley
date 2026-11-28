# Validation results

`bin/ur playtest --out <dir> 01-first-minutes 07-keyboard-only 22-opening` → 3 of 3 passed,
0 hidden-state findings.

- client:12 — title screen shows "Mesopotamia Valley", the subtitle, New game and Continue. PASS
- client:13 — New game asks no name; the game begins as Nūr-Sîn; control handed over within
  60 s with only the toll inspector's prompt lit. PASS
- client:30 — keyboard only (Tab to New game, Enter) reaches the inspector. PASS

Manual steps: none.
