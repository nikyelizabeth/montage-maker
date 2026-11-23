# MX-clip-launcher

Agent: Claude
Result: partial (model, schedule, command, Session grid done; export-through-graph and live launch moved to `planning/queue/2300a13b-MX-clip-launcher-playback.md`)
Harness: paused (no app screenshots; UI proven in jsdom)

## What changed
- `src/shared/music/clipLauncher.ts` (new, pure): `LauncherData` (scenes x track slots, quantize, follow), `launcherProblem`/`readLauncher`, `quantizeLaunchTick` (bar / tick grid / none, on the project `TempoMap`, ramps included), `scheduleLaunch`, `planSession` (quantized launches, follow `stop`/`nextScene`/`repeat`, later launch or stop cuts the run, horizon + 4096-event cap, deterministic), `launchPlacements` (plan -> sample placements on the same map), `sectionClipLengthTicks`.
- `src/shared/music/model.ts` + `musicModelComplexityHelpers.ts`: command `setLauncher` ("Change clip launcher", one undo step). Optional sibling `launcher` on the music section; `MUSIC_VERSION` stays 1; null removes; a slot's clip must be on the slot's own track; unknown keys inside are kept.
- `src/renderer/src/components/music/ClipLauncherPanel.tsx` + `clipLauncher.css`: Session grid using shared `Select`/`Button`/`Notice`; new "Session" tab in the lower panel (`lowerPanel.ts`, `LowerPanel.tsx`). Empty and unreadable states are honest; the panel says launching during playback is not available yet (no dead buttons).
- `store/musicEdits.ts`: `setSessionLauncher`. `docs/MAP.md` regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/clip-launcher-ui.test.tsx test/clip-launcher.test.ts`: tests 13, pass 13, fail 0.
- `npm run typecheck`: clean.
- UI/command gate (`test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts` + `test/musicModel*.test.ts test/lowerPanel*.test.ts`): tests 138, pass 138, fail 0.
- Full `npm test`: not run this session (not the last commit of the stage; the follow-up task is).

## Acceptance
- Same timebase, no second clock: yes (`TempoMap` only, ramp fixture).
- Undo/save/reopen, protected: additive optional field in the existing section, so the existing encrypted save path carries it; no new file.
- Quantize/follow fixture-tested; honest empty/error states: yes.
- Behind `musicStudio`, nothing in exposed-commands.json, no Link/GPL: yes.

## Not done (follow-up 2300a13b)
- Export of launched material through the offline graph (placements are computed, not yet fed into `audioGraph`).
- Live launch/stop during playback (no native hook added, so no RT surface changed).
- Record-to-arrangement: deferred as designed.
- No UIREVIEW queued by me; manager adds the review file if wanted.

## Deviations
- No senior/qa review agents run (not requested; no new process/IPC/security surface).
