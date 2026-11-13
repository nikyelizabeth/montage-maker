## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (MX2b cp1 engine wiring + protocol 22)
Done: MX2 cp1 (MonitorMix core, 1894f666); MX2b cp1 (protocol 22 monitorSource/Cue/Send/Talkback/Status, Main.cpp callback wiring, src/shared/monitorProtocol.ts, tests monitorProtocol + native/monitorNative); cp2 partially: status reports inputMs/outputMs/extraMs, extra comes from monitorSource.extraFrames
Next action: task closed as partial; remainder is queue/3586b2-MX2c-monitoring-latency-solo-feedback-ui.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: MX2b-monitoring-engine-wiring-and-ui
Release: 1.6.11
Lane: A
Size: large
Depends: MX2-monitoring-cue-mixes-talkback (cp1 committed 1894f666)
Owns: native/audio-service/src/Main.cpp, native/audio-service/src/MonitorMix.h, native/audio-service/test/monitor_mix_test.cpp, src/main/audio/*, src/shared/ (monitor protocol/types), src/renderer/ mixer monitor section, docs/help/ (mixer monitoring page), test/monitor*.test.ts
Must-not-touch: stable 1.2.0 data, RtEngine.h render path (monitoring never enters the track graph)

## Goal
Finish MX-2 on top of native/audio-service/src/MonitorMix.h (cp1, tested by test/monitorMix.test.ts).

## Checkpoints (done when ...)
1. Engine wiring: Main.cpp device callback calls MonitorMix::process next to RecEngine::mixMonitor (same lock-free rules); RecEngine software monitor feeds source modes (Off/Auto/Manual). Protocol commands: monitorSource, monitorCue, monitorSend, monitorTalkback (+ button press/release), monitorStatus (latency from device input/output latency, warnings). Done when: a protocol test sets a cue and reads status; 0 allocations in test:rt; video-only projects never start the service.
2. Latency/PDC: status reports inputMs/outputMs/extraMs; extra = monitored-path plugin latency from DAW-E6 PDC. Done when: latency test with the stub latency plugin.
3. Solo modes + monitor section (owner ADDENDUM-MIXER-UX): solo-in-place, AFL/PFL to a cue/monitor bus, solo-safe, exclusive solo, momentary/latch; monitor section with main/alt speaker sets + trim, dim, mono check, mute, source select, reference-level mark. Done when: deterministic routing tests.
4. Feedback detection (ME-3): detect a monitored mic feeding speakers (level growth with correlation) and warn/auto-mute; shared-device warning shown before enabling. Done when: simulated loop test triggers the warning, no false trigger on normal signal.
5. UI: mixer monitor + cue sections using shared components, registered commands (Ctrl K), talkback button, hearing limiter toggle, help page + real harness screenshots in every theme; in-app check of monitoring on/off and a cue mix. Done when: check passes, ui:inventory updated.

## Manager decisions already made
- Monitoring bypasses the track graph; pre-fader = raw input, post-fader = input x monitor fader.
- Default mode Off; a cue with no output pair is silent; nothing routed by default.
- ME-5 two-device clock-drift correction stays a separate task 3586c.
