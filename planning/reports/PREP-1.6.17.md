# PREP-1.6.17
Agent: claude
Result: done

## Gate (cp1)
planning/reports/QA-1.6.17-rerun.md line 3: `Result: done (no critical/high open; two medium follow-ups queued, nightly tracked)`. Dependencies FIX-QA-1.6.17-journeys, -ui-gate, -health, -journey-flakes and -nightly-video-baselines are all `done` in CODEX-LOG.md.

## Changes (cp2)
- package.json and package-lock.json (2 places): 1.6.16 -> 1.6.17.
- docs/help/whats-new.md: "Release 1.6.17: Core editing workflow" section (lists only shipped items; entry-point redesign stated as not in this build).
- docs/HANDOFF.md, docs/CHECKLIST.md: 1.6.17 checkpoint.

## Checks
- `npm run typecheck`: clean.
- `npm test`: tests 6248, pass 6238, fail 0, skipped 10.
- `npm run build`: built OK (main, preload, renderer).

## Notes
- Entry had ~544 unrelated dirty tracked paths (planning/app shots, docs/journeys/results/1.6.16.*); left uncommitted.
- Untested: real-hardware arming (Scarlett Solo 3rd gen), packaged-build smoke.
- Exact next step: runner's R-release-1.6.17. Main checkout golden files must be LF.
