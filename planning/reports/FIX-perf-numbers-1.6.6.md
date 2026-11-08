Task: FIX-perf-numbers-1.6.6
Result: done

Changes: docs/benchmarks/daw-1.6.6-soak.md and sanitized raw time series document two 610.4-second runs on the real service: eight-track/all-eight-processor WASAPI playback, then four-input encrypted RecordingSession/RecordingStore capture with eight DSP tracks on a wall-paced manual null clock. Reproduction scripts committed. No four-input hardware is available; hardware capture is untested. Native synthetic input requires manual clock; callback scheduling claims come only from the real-device run.

Commits: 9ba0601 - recoverable capture error on dropped frames and test-only streaming recording queue; c4830d1 - benchmark results and reproduction scripts. Both subjects end (Codex).

Checks: typecheck/build passed; full npm test 2169 passed, 1 skipped; native 39/39 and recording native integration 14/14. Full build:native was attempted repeatedly but CMake/JUCE MSBuild's per-user SDK scan is denied. Explicit installed-system SDK properties with MSBuild ClCompile/_Link compiled and linked the changed Main.cpp; tests ran on that new binary. Complete build restoration is queued as 3393b before release QA; no release checks waived.

Measured: WASAPI service CPU 2.37% of one core, 12.85 MiB peak private memory, +0.23 MiB after warmup, zero xruns/overruns. Four-input capture CPU 12.99% of one core in service, 3.53% in writer/runner; native peak 45.55 MiB, writer peak RSS 133.74 MiB; post-warmup growth +1.15/+48.21 MiB, below predeclared 64 MiB bound; 29,299,712 frames per input, zero sink drops or lost frames and normal completion. One run per workload; ten-second memory samples cannot establish between-sample peaks or unlimited-duration stability.

Codex decision: Keep the original hash-retaining test sink for short fixtures and add a launch option requiring test hooks for production-like stream consumption. Initial refused paced-null setup and the invalid hash-sink run are excluded and documented. The soak exposed ignored dropped counts: stop capture, drain all queued audio, preserve a recoverable journal, show the error and refuse successful completion. Kept all benchmark data isolated under TEMP. Moved intermediate raw files into planning/app/shots; committed only sanitized results.

In-app checks: none newly required; this task measures the real service and production recording classes outside Electron. The GUI insert hookup remains incomplete and must stay hidden in the next visibility task.
Manual checks needed: four-input real hardware, additional machines and longer-duration recording remain untested.

