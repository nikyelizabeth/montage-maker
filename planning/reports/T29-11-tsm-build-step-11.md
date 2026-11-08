Task: T29-11-tsm-build-step-11 (plan task 11 = C1, clock rate + shared transport state) · Result: done

Changes:
- `src/shared/transport.ts` (new): `PLAY_RATES` (0.25, 0.5, 1, 1.5, 2, 4), `isPlayRate`, `nearestRate`, `stepRate`, `clockAt`, `atBoundary`, `MAX_NATIVE_RATE` (2).
- `src/renderer/src/preview/clock.ts`: `rate`/`dir`, applied inside `now()`; `setRate`/`setDir`/`seek`/`pause` re-anchor; `atBoundary`; optional injected context (tests); play restarts from the right end.
- `src/renderer/src/preview/engine.ts`: `setRate`, `stop`, `rate` getter; state carries `rate`/`dir`; frame loop uses `clock.atBoundary`; music syncs as "not playing" off rate 1.
- `src/renderer/src/preview/audio.ts`: `AudioMixer.setRateMuted` (silences on the monitor graph gain, elements not paused for it).
- `src/renderer/src/preview/decoders.ts`: `VideoPool.rate`; `playbackRate` up to 2x, seek-follow above.
- `src/shared/uiSync.ts`: `UiClock.rate?/dir?` (optional), `COMMANDS.rate` (listed rates only) and `stop`, pure `extrapolate`.
- `src/renderer/src/store/uiSync.ts`: editor sends rate/dir, runs `rate`/`stop`.
- `src/renderer/src/store/viewUi.ts`: `RemotePreview` extrapolates at rate/dir clamped to [0, duration]; `setRate`, `stop`, `rate`.
- `test/transport.test.ts` (new, 7 tests); `docs/CHECKLIST.md`, `docs/HANDOFF.md`, `docs/spec/2026-11-02-tsm-plan.md` ("Changes during build").

Commits: 2232e51 TSM: plan task 11: clock rate and shared transport state (C1)

Checks: `npm run typecheck` clean. `test/transport.test.ts` 7/7, `test/uiSync.test.ts` 4/4. Full `npm test` and build not run (task 11 is not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- Reverse exists in `Clock` only (no engine entry point until C2); the mute rule is just "silent at any rate other than 1".
- `BackgroundPainter` videos are not rate-aware (they keep playing at 1x); check at C3/C7.
- Rate list is my choice (plan names 0.25/0.5/1 and "above 2"); easy to change in `PLAY_RATES`.
- `planning/reports/` was created by writing the file (mkdir was refused in this run).

In-app checks: none (no visible control until C3; nothing to see yet).

Manual checks needed: none now. At C3/C7: play at 0.25x–4x with video and music, confirm music silent off 1x, detached clock agrees, stop resets to 0 and 1x.
