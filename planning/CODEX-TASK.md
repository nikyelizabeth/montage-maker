## STATE (updated 2026-11-08 by claude)
Last commit: see git log (REVIEW-1.6.8b CP1+CP2)
Done: CP1 (protected writers audit), CP2 (native RT audit, test:native 54/54), CP3 (dialog walk, queued 3445e)
Next action: 3445f runs CP4 (qa:ui hung), reviews, full test+build; 3445e fixes dialog fidelity.
Failing: qa:ui stalled at 169 screenshots, no results.json
Files in progress (uncommitted): planning/app/shots/qa-ui/*.png (overwritten by the qa:ui run, restore with git checkout)

# Task

Status: done
Model: sonnet
Id: REVIEW-1.6.8b
Release: 1.6.8
Lane: A
Size: large
Depends: REVIEW-1.6.8 (partial)
Owns: planning/reports, docs/FLAKY.md, src (small fixes only)
Must-not-touch: planning/SIGNOFF files, runner scripts

## Goal
Finish the REVIEW-1.6.8 audit that the first session only started (see planning/reports/REVIEW-1.6.8.md "Not done").

## Checkpoints (each: commit + short report section)
1. Protected data: grep capture/derived/diagnostics/backups writers for plaintext or shared-cache paths. Done when the report lists each writer with file:line and verdict.
2. Native RT audit of SamplerSource.h, SourceHost.h, MidiInputQueue.h: no alloc/lock/IPC wait in process callbacks. Done when `npm run test:native` output is quoted.
3. Dialog walk against designs/concept/DialogsV1.png: list mismatches as high findings. Done when the table is in the report.
4. Run `npm run qa:ui` twice (foreground, timeout); review planning/reports/qa-ui-1.6.8.md. Done when both runs show 0 visual fail, or the flake is recorded in docs/FLAKY.md.
5. Changed-file i18n and honest-UI-availability check (git diff of 1.6.8 src files, hidden unfinished controls).
6. Run senior-engineer once for the MIDI input / lock-screen IPC surface, qa-engineer once at the end. Never in parallel.
7. Full `npm test` and `npm run build`, then set REVIEW-1.6.8 done.

## Manager decisions already made
- Documents studio is out of 1.6.8 (planned 1.6.12); its SIGNOFF "MISSING" satisfies the gate (manager 08:50 PT).
- The lock-screen IPC deep dive belongs to 3445b; do a high-level check only.
- Any critical or high finding gets fixed here or queued before 3447-prep-1.6.8.
