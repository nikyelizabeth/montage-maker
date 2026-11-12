# UX-estimate-chip-combined-shot report

Agent: claude
Result: done
Lane: A (montage-maker-dev, develop)
Release: 1.6.9

## What and why
The export estimate chip help page had no Music Video studio shots: the stored shots still said "Combined studio". The app label is now "Music Video" (owner decision 2026-11-08 15:41 PT; internal id stays "combined").

## Checkpoints
1. Retook the shots with `planning/hw.ps1 check planning/app/checks/ux-estimate-ai-shots.mjs` (manager-fixed check: clicks "Music Video", fails if the tab is not found).
   Output (verbatim, PASS lines):
   ```
   PASS Video advanced: estimate chip in the studio bar, before Export {...}
   PASS Video advanced: AI button shown when the assistant is available {"ai":true}
   PASS Music Video tab found and clicked (studio label renamed from Combined) {"found":true}
   PASS Music Video studio label visible {"mvLabel":true}
   PASS Music Video: estimate chip in the studio bar, before Export {"bar":true,"chip":true,"chipText":"Est. export: up to 3 s...","chipBeforeExport":true,"ai":true,...}
   PASS Music bar rendered {"est":false,"ai":false}
   {"pass":true}
   ```
   Note: the chip check line reads "Music Video: estimate chip ..." (not "Combined: ..." as the task text expected); the manager's rewritten check produces that label. The mirage PNG was opened and its studio label reads "Music Video studio" (top bar, left of the estimate chip).
2. Copied the three themes with `npm run help:shot` into `docs/help/video/images/`:
   - `estimate-chip-music-video-mirage.png` (121272 bytes)
   - `estimate-chip-music-video-light.png` (139310 bytes)
   - `estimate-chip-music-video-hc.png` (52609 bytes)
   `docs/help/video/export-estimate-and-assistant.md`: the "stored screenshot still shows the old label" sentence is replaced by a Music Video chip section with the three images.
3. Commit (see below). Status set to done in CODEX-TASK.md.

## Commits
See CODEX-LOG.md line. Commit contains: docs/help/video/export-estimate-and-assistant.md, the three new images, and the nine re-taken `planning/app/shots/estimate-ai-*-1440x900.png` files (committed with `git add -f`).

## Tests
Typecheck and unit tests not run: the change is docs and screenshots only (no src/ change, per the task's Must-not-touch).

## Left uncommitted (dirty at entry, not mine)
- `planning/app/checks/ux-estimate-ai-shots.mjs`: manager's fix, already modified at entry. Needed to reproduce the shots; manager should commit it.
- Other modified planning files at entry (CODEX-LOG.md, CODEX-TASK.md, CURRENT-RULES.md, dlgfid-*, daw-*, fixtures/*, etc.). Not committed.

## Follow-ups
- Manager: commit `planning/app/checks/ux-estimate-ai-shots.mjs` (manager fix) so the shot set is reproducible from the repo.
- No Music Video shot for the AI button (the task scope is the chip only).

## Deviations
- Check label reads "Music Video:" rather than "Combined:" (see checkpoint 1 note).
