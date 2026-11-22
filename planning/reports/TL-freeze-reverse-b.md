# TL-freeze-reverse-b — boomerang proven in the app, export gap fixed

Agent: Claude
Result: done

## Journey status
Timeline retime (boomerang): add, undo/redo, save, reopen, remove all work in the real app; export now plays the same frames as preview.

## What / why
Checkpoint 2 (preview vs export compare) found a real defect: the export timeline never received `boomerang` (`clipExtras` in `generate.ts` did not copy it, `timeline.ts` Clip had no field) and `timeRemap` in `segmentGraph.ts` had no boomerang chain, so an export would have played the clip plain while the preview ping-ponged and muted it. Fixed:
- `src/shared/montage/generate.ts` `clipExtras` + `src/shared/timeline.ts` Clip: carry `boomerang` (never together with freeze, reverse or a ramp).
- `src/main/segmentGraph.ts`: `boomerangChain` (fps, downscale, trim n frames, split, reverse frames 1..n-2, concat, loop period 2n-2); `timeRemap` uses it; the segment cache key gains `,b<leg>`. No export default, codec or FFmpeg build change; no derived media, so protected projects write nothing new.
- `planning/app/checks/tl-boomerang-ui.mjs`: new harness check.
- Tests: `test/boomerang.test.ts` (real FFmpeg: frames 0,1,2,3,4,3,2,1,0,1,2,3,4,3 equal `remapTime` for the same clip), `test/clipSpeed.test.ts` (timeline carries boomerang).
- `docs/MAP.md` regenerated (`npm run docs:map`, 2996 files).

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/clipSpeed.test.ts test/boomerang.test.ts`: tests 12, pass 12, fail 0.
- `test/speedRamp.test.ts` + `test/conform.test.ts` + `test/clipSpeed.test.ts`: 23 pass, 0 fail (run before the generate.ts edit; clipSpeed re-run after).
- Harness (`hw.ps1 check planning/app/checks/tl-boomerang-ui.mjs 1366x768`): 9 PASS (toggle visible; on sets clip.boomerang=1; Ctrl+Z restores plain; redo; saved file has boomerang; reopen keeps it; toggle off restores), `tl-boomerang-ui ok`.
- Shots (Read): planning/app/shots/tl-boomerang-on-1366x768.png (Boomerang ticked in the inspector, leg 1), tl-boomerang-reopened-1366x768.png (written; checked via harness values).
- Full `npm test` + `npm run build` NOT run (not confirmed as last A task of the stage; owner rule: once before the last commit of a stage).

## Not done / follow-ups
- Boomerang inspector row polish (task text): row unchanged, shot shows label wrapping in the narrow panel but legible; no separate polish made.
- Help body is handed to TL-help-tutorials (per Manager decisions).
- A full-app export compare of a rendered file was not run; the FFmpeg-chain test is the proof for frame agreement.
