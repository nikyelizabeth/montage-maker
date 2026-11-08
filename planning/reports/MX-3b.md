# MX-3b report
Agent: Claude
Result: partial (follow-up queue 3440ab-MX-3c-protected-envelope-reopen.md: protected-profile reopen proof)

## What / why
Clip gain envelope UI on top of the finished engine (MX-3): drawn on the clip, editable (Alt+click create, click add, drag with grid/0.1 dB snap, Delete, double-click remove; one undo step per gesture), Inspector "Gain envelope" section, command `music.clipEnvelopeClear` (Command Search), journey proof, help.

## Commits
e378bc8e cp1, a1ce416b cp2, 25456122 cp3, 3b6decc8 cp4 (journey check), plus the cp5 commit (help + MAP) made after this report.

## Checks (real output)
- `npm run typecheck`: clean.
- `npm test`: tests 2720, pass 2719, fail 0, skipped 1.
- `npm run docs:map` regenerated MAP.md (it was stale), `docs:map:check` fails before regeneration, regenerated afterwards.
- Harness `planning/app/checks/mx3b-journey.mjs` (unprotected): pointsDrawn "2", playheadMoved true, savedHasEnvelope true, render1 sha256 1bde6e2b...f8817e peak 0.1256 (unity would be 0.5), pointsAfterReopen "2", render2 sha256 identical (rendersEqual true), pointsAfterRemove null, pointsAfterUndo "2", pointsAfterRedo null.
- Screenshot: planning/app/shots/mx3b-envelope.png, copied to docs/help/music/images/mx3b-envelope.png.

## Deviations
- There is no "live capture" of playback, so parity is shown as save -> reopen -> re-render giving the identical WAV hash (same native mixer for live and offline, bit-exact native test from MX-3).
- Protected-profile reopen not run here; deferred to MX-3c.
