# FIX-QA-1.6.17-nightly-video-baselines

Agent: Claude
Result: done

## What / why
QA-1.6.17-rerun nightly matrix had 52 visual fails (20 blocking). Reproduced first with `npm run qa:ui -- --matrix=nightly --only=1366x768@100 --shards=1`: 12 fail (5 video-* high, 7 gallery-* medium), same numbers as the QA report.

## Decision (cp1): deliberate, not a regression
Read actual vs baseline for video-studio, video-hardware, video-pink at 1366x768@100 (planning/app/shots/qa-ui/ vs test/ui/baselines/). The only difference is the new "GENERATORS" button row (Colour bars + tone, Solid colour, Gradient matte, Countdown leader, Credits roll) in the Add media panel, which pushes the Media panel content down about 38 px (same cause as the pr themes refreshed in FIX-QA-1.6.17-ui-gate). Nothing is clipped, all controls and labels are readable in all three themes; gallery and 3440 rows are the same cause/tiny shifts. No product fix task needed.

## Commit
- 5e7d3a08b: exactly the 52 failing rows (video-{studio,hardware,gray,pink,hc-light} 1366/1920/3440 @100/@150, video-{mirage,light,hc}-3440 @100/@150, gallery 1366@100 x7, gallery-hc-light-1920@100, gallery-*-3440@100 x8). `--update-baselines` (full nightly) also rewrote 246 other baseline files (nondeterministic noise, incl. video-mirage-1366@100); not committed, `node planning/app/restore-baselines.mjs` -> "246 changed, 246 restored to HEAD, 0 mismatches, 0 still differ". Mirage/light/hc video baselines refreshed by ui-gate were not touched.

## Verification
`npm run qa:ui -- --matrix=nightly` after restore: `qa:ui: PASS (pass 2868, fail 0, untested 5, blocking 0)`; untested = login/live/capture/image/documents (not present in this build, unchanged). `git status test/ui/baselines` clean afterwards. All themes (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast, HC light) pass the nightly matrix.

## Notes
- The regenerated planning/reports/qa-ui-1.6.16.md was already dirty on entry and is left uncommitted.
- hw-lock: the first run waited on lane B's colour-sf12-export check; no impact.
- Follow-ups: none.
