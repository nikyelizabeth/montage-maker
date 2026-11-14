# MX2b monitoring engine wiring and UI (partial)
Agent: Claude
Result: partial

## What
Checkpoint 1 (engine wiring) done: protocol 22 `monitorSource`, `monitorCue`, `monitorSend`, `monitorTalkback` (config/press/release), `monitorStatus`; `MonitorMix` runs in the device callback next to `RecEngine::mixMonitor` (main bus before the device write, cue pairs added after it; skipped when nothing monitors and while a round trip is measured). Shared validators in `src/shared/monitorProtocol.ts`, mirrored natively. Status carries latency (input/output/extra ms; extra from `monitorSource.extraFrames`) and warnings. Monitoring never touches the track graph or RtEngine.h.
Checkpoint 2 partly: status latency fields exist; feeding extraFrames from getPdc and the stub-plugin test remain.

## Commit
97985f34

## Tests (real output)
- `npm run typecheck`: clean.
- monitorProtocol, audioProtocolV2, native/audioRecordingNative, native/audioServiceV2: 55 pass / 0 fail (second run); first run of monitorProtocol + native/monitorNative + monitorMix + 5 protocol tests: native monitor test, "native monitor mix" pass; two failures were test fixes made afterwards (hard-coded `negotiateVersion(22)=21`, NaN message) and re-run green.
- Protocol version asserts bumped 21 to 22 in 5 existing tests.
- Not run: full `npm test` (stage not finished), harness checks (no UI yet).

## Not done
Checkpoints 2 (remainder), 3, 4, 5 -> queue/3586b2-MX2c-monitoring-latency-solo-feedback-ui.md (also a main-process client wrapper).

## Notes
- Untracked stray files left by someone else, not committed: native/audio-service/src/PluginHost.cpp.tail.txt, test/j2kProbe.scratch.test.ts.
- MonitorMix::process is called twice per block (main bus, then cues); the dim ramp advances only in the main-bus pass.
