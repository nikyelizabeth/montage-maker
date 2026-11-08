# Task

Status: queued
Model: haiku
Id: FIX-library-nav-inapp-check
Release: 1.6.9
Lane: A
Size: small
Depends: FIX-library-page-selector-and-remember-folder
Owns: planning/app/checks/*, planning/reports/FIX-library-nav-inapp-check.md, planning/app/shots/*, tests (no src changes unless a check fails)
Must-not-touch: library catalog format, protected-area encryption, import pipeline, src/main security

# Goal
Run the in-app checks the parent task skipped (see planning/reports/FIX-library-page-selector-and-remember-folder.md).

## Checkpoints
1. Harness check (planning/hw.ps1 check): from Library, Browser, Player, Split, Convert, Jobs and Home click Video / Music (only with musicStudio) / Combined; the editor shows and the page is no longer the old one. Done when the check prints PASS for each page.
2. Choose a library folder with isolated MONTAGE_USER_DATA, quit, start again: the same folder opens. Done when the second start shows the same root in the Library.
3. Page selector open on Library and Home, mirage theme: screenshots in planning/app/shots/, committed with `git add -f`.
4. If any check fails, fix the root cause and add a test; typecheck + the touched tests.

## Manager decisions
- Home/Player menu rows are plain rows (never checked). Music studio tab stays hidden unless the flag is on.
