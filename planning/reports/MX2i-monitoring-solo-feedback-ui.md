# MX2i-monitoring-solo-feedback-ui (Agent: Claude)
Result: partial (cp1c and cp2 done and committed; cp3 UI remains, Status stays ready)

## What / why
- cp1c AFL/PFL solo bus tap, as designed in MX2i-cp1c-design.md with the 8 senior-engineer changes:
  - `RtEngine.h`: `ParamSlot::tapMode`, per-segment `tapSnap`, `tapTrack` called inside the serial loop (right after `pushTrack`) and after the parallel join, current graph only (crossfade's outgoing graph is untapped), plain-path PFL copy into the unused `preL/preR`, double accumulators, `Engine::soloL()/soloR()` (nullptr when no track is tapped). The main mix is never written by the tap.
  - `MonitorMix::process` takes nullable `soloL/soloR`, added to the main monitor bus with the section gain + mono; cues untouched.
  - `Main.cpp`: `setTrack.tap` (0 none / 1 AFL / 2 PFL), callback passes the solo bus to `mon.process`, idle early-out also true when a solo tap is active. TS: `audioProtocol.ts` `setTrack.tap`, `monitorSection.ts` `soloTapMode`.
- cp2 feedback guard (`MonitorMix.h` `FeedbackGuard`): per 2048-frame window the monitored mic level (dBFS) must rise >= 1 dB for 8 windows, end >= -40 dBFS, and correlate (Pearson >= 0.9) with the speaker bus. A trip latches (`feedbackTripped`), auto-mutes the main monitor bus (default on, cues untouched), and shows in `monitorStatus.feedback` + a warning. `monitorSection {autoMute, clearFeedback}`. The shared-device warning already existed.

## Commits
- ca7310d8 cp1c; 6b79c744 cp2.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/monitorMix.test.ts` -> pass 1 / fail 0 (runs mm-monitor-mix-test.exe incl. the new testSoloTap, testSoloBusIntoMonitor, testFeedbackGuard).
- `test/rtEngine.test.ts` -> pass 1 / fail 0 (22.5 s). `npm run test:pdc` -> all PDC tests passed.
- `test/monitorProtocol.test.ts test/monitorSection.test.ts test/audioProtocol*.test.ts` -> pass, fail 0 (32 tests in the first run, 21 in the last).
- `npm run test:native` via hw.ps1: tests 112 / pass 110 / fail 0 (before cp2). `npm run typecheck` clean, `npm run build:native` clean, `docs:map` regenerated.
- Not run yet: full `npm test` and `npm run build` (due before the last commit of the task, i.e. with cp3).

## Decisions
- Claude decision: the solo bus is added to the main monitor bus only; a separate solo output assignment is not built (no UI for it yet).
- Claude decision: `tap` rides on `setTrack` (additive field, protocol still 22) instead of a new request.
- Test helper renamed `near` -> `nearf` (Windows macro). CMake: Threads linked for mm_monitor_mix_test (needed by RtEngine.h); not in Owns but required by the owned test.

## Not done (cp3, left in CODEX-TASK STATE)
- Mixer monitor + cue sections UI, Ctrl K commands, talkback button, hearing limiter toggle, help page, renderer sending `setTrack tap` and `graphTracks` to rec.configure, theme screenshots, ui:inventory, full npm test + build, UIREVIEW 3586b4e1-UIREVIEW-MX2i.
