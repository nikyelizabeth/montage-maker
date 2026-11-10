# CODEX-REPORT: NATIVE-rt-64frame-real-device-and-pacer

Agent: claude-opus
Result: done. Full text: planning/reports/NATIVE-rt-64frame-real-device-and-pacer.md

- Journey status: no journey stage touched (test pacer, opt-in device soak test, test guard only).
- cp1: this PC's only output (Odyssey G95SC, NVIDIA HDMI) offers no 64 frames (WASAPI exclusive 144..704, shared 480) => 64-frame real device untested. Real service, WASAPI exclusive 144 frames, 600 s: 0 xruns / 0 overruns, CPU peak 5.07 %.
- cp2 (quiet PC, 240 s @64): timer spin333 14 misses, spin667 1, spin1000 0; new `pacer=event` 4 (spin1000: 1, at start-up). 0 overruns everywhere.
- cp3: 64-frame default margin 1000 us (3/4 of periods < 2 ms); 128+ unchanged. soak:rt 0/0/0/0, 240 s @128 0, test:rt ALL PASSED.
- 1 h @64 quiet: 77 misses / 0 overruns (was 202). Bar <= 10/h not met: the remaining misses are 4+ ms gaps where the MMCSS thread did not run at all (preemption), engine <= 59 us.
- Also: polySynth stale guard now checks only mm_synth_test's own sources; FLAKY row for the device-list failure.
- npm test 3078: 3077 pass, 0 fail, 1 skipped; test:native 71/71; typecheck ok.
- Follow-up: planning/queue/3462fc-NATIVE-rt-64frame-preemption-gaps.md. Manager: delete planning/QUIET (move was refused).
