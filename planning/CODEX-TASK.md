## STATE (updated 2026-11-21 by claude)
Last commit: 31b92a63e MX2c-monitoring-latency-solo-feedback-ui: stale re-promotion closed
Done: cp1 17017ac6b + c54afb1a2 + 6427d863a (PDC extraFrames), cp2 736910cc3/f0e0ed2d9/041454371/7d2cff728/0743b6189/4f4f5e700 (solo modes + monitor section), cp3 6b79c7441 (feedback guard), cp4 1bb6bec06/1d3b59592/e8d47a22a (panel, Ctrl K, help, shots)
Next action: none, task closed as a stale re-promotion
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: MX2d-monitoring-latency-solo-feedback-ui
Release: 1.6.11
Lane: A
Size: large
Depends: MX2c cp1 (committed 7eb02e20)
Owns: native/audio-service/src/Main.cpp, native/audio-service/src/MonitorMix.h, native/audio-service/test/monitor_mix_test.cpp, src/main/audio/*, src/main/audioService.ts, src/shared/monitorProtocol.ts, src/shared/audioProtocol.ts, src/renderer/ mixer monitor section, docs/help/ (mixer monitoring page), test/monitor*.test.ts, test/native/monitorNative.test.ts
Must-not-touch: stable 1.2.0 data, RtEngine.h render path (monitoring never enters the track graph)

## Done already
- MX2b cp1 (97985f34): protocol 22 engine side + shared validators.
- MX2c cp1 (7eb02e20): src/main/audio/monitorClient.ts (MonitorClient.syncRecording mirrors RecordingSession tracks into monitorSource; only at protocol >= 22; resent on restart), RecordingSession `onSetup` option wired in audioIpc.ts; test/monitorClient.test.ts (5 pass).

## Checkpoints (done when ...)
1. Latency/PDC: extend MonitorClient (or a sibling in src/main/audio) to read getPdc for the monitored path and send extraFrames per source; native latency test with the stub latency plugin (MirageStubLatency). Done when: test reports extraMs equal to the stub's latency.
2. Solo modes + monitor section (owner ADDENDUM-MIXER-UX): solo-in-place, AFL/PFL to a cue/monitor bus, solo-safe, exclusive solo, momentary/latch; main/alt speaker sets + trim, dim, mono check, mute, source select, reference-level mark. Done when: deterministic routing tests (C++ and TS).
3. Feedback detection (ME-3): level growth with correlation between a monitored mic and the speakers warns / auto-mutes; shared-device warning before enabling. Done when: simulated loop triggers it, normal signal does not.
4. UI: mixer monitor + cue sections with shared components, registered commands (Ctrl K), talkback button, hearing limiter toggle, help page, real harness screenshots in every theme (MM_TEST_WINDOW_MODE=desktop), in-app check of monitoring on/off and a cue mix, ui:inventory updated. Full npm test + build before the last commit.

## Manager decisions already made
- Monitoring bypasses the track graph; pre-fader = raw input, post-fader = input x monitor fader.
- Default mode Off; a cue with no output pair is silent; nothing routed by default.
- ME-5 clock-drift correction stays task 3586c.
- monitorSend sets a whole send (level required); monitorTalkback config sets the whole talkback; monitorSource/monitorCue are partial updates.
- UI follows with a UIREVIEW task <prefix>1-UIREVIEW-MX2d.
- Claude decision (MX2c): new code lives in src/main/audio/ (the flat audio*.ts files stay); recording track i = monitor source i.
