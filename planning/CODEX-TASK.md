## STATE (updated 2026-11-16T17:30 by claude-opus)
Last commit: (this commit) cp1 section gain on playback
Done: cp1 — MonitorMix::applySection on the whole speaker signal (Main.cpp after the monitor pass, before tone/write/speaker stage); main-bus pass no longer applies section; native testSectionOnPlayback + TS applyMonitorSection parity; help Limits line removed. Targeted tests 24/24, monitorNative 2/2, test:rt ALL PASSED, typecheck clean.
Next action: cp2 RT soak in QUIET (needs planning/QUIET + hw.ps1); then full npm test + test:native once, report, log, Status done.
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: opus
Agents: claude-opus
Id: R12b-monitoring-soak
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-monitoring
Owns: native/audio-service/src/MonitorSpeakers.h, native/audio-service/src/MonitorMix.h, native/audio-service/src/Main.cpp (device write + monitorSection apply only), native/audio-service/test/monitor_mix_test.cpp, src/shared/monitorSection.ts, src/shared/monitorSpeakers.ts, src/main/audio/monitorControl.ts, test/monitor*.test.ts, docs/help/music/monitoring.md, planning/spikes/**/monitor*, planning/reports/R12b-monitoring-soak.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue*; RtEngine mix/export paths; hardware settings / Focusrite Control
Patent: none known
Tests: npm run typecheck; test/monitorSection.test.ts, test/monitorControl.test.ts, test/monitorSpeakers.test.ts, test/monitorMix.test.ts, test/native/monitorNative.test.ts; full npm test + test:native + test:rt once before the last commit; RT soak in QUIET

# Goal
Finish the monitor section from R12b-monitoring (report planning/reports/R12b-monitoring.md): make Dim / Mute speakers / Mono check act on song playback too, and soak the staged speaker path on the real device.

## Checkpoints
1. Section gain on playback. Today `MonitorMix::secGain` / mono only scale monitored inputs and the AFL/PFL solo bus; song playback (mixL/mixR) is not dimmed/muted/mono-checked. Apply the resolved section (gain = trim x dim, 0 = mute; mono) to the whole speaker signal at the device write (speaker stage or just before it), and stop applying it a second time inside MonitorMix's main-bus pass. Cues, bounce, capture and exports stay untouched; with the default section (gain 1, stereo) the output stays bit-identical. Feedback auto-mute keeps muting the speakers. Done when native fixtures show dim -20 dB / mute / mono on a playback-only signal, monitored inputs are scaled once (not twice), default is bit-identical, no allocation; TS parity test updated; help Limits line removed.
2. RT soak in QUIET (planning/QUIET, Scarlett Solo or the default WASAPI device): 300 s each of (a) default map, (b) Sub on Out 3 + bass management 80 Hz + 5 ms Left delay + -3 dB trim, (c) (b) with Dim on. Done when 0 xruns and 0 callback overruns in every run, CPU peak recorded, spike script + log committed; write FINISHED into planning/QUIET.

## Manager decisions
- Default section and default speaker map must stay bit-identical to today's output.
- No hardware or driver setting changes; measurement only through planning/hw.ps1.
