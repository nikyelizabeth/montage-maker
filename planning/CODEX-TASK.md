## STATE (updated 2026-11-21 by claude)
Last commit: see git log (MX2f close)
Done: cp0 (audioIpc.ts:412), cp1 (MX2g/MX2h/MX2j), cp2 (6b79c7441), cp3 (1bb6bec06/1d3b59592/e8d47a22a)
Next action: none, task closed as a stale re-promotion.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: MX2f-monitoring-solo-feedback-ui
Release: 1.6.11
Lane: A
Size: large
Depends: MX2e cp1 (c54afb1a, PDC notices -> MonitorClient via src/main/audio/monitorBridge.ts)
Owns: native/audio-service/src/Main.cpp, native/audio-service/src/MonitorMix.h, native/audio-service/test/monitor_mix_test.cpp, src/main/audio/*, src/main/audioService.ts, src/shared/monitorProtocol.ts, src/shared/audioProtocol.ts, src/renderer/ mixer monitor section, docs/help/ (mixer monitoring page), test/monitor*.test.ts, test/native/monitorNative.test.ts
Must-not-touch: stable 1.2.0 data, RtEngine.h render path (monitoring never enters the track graph)

## Done already
- MX2b cp1, MX2c cp1, MX2d cp1, MX2e cp1 (PDC wiring; `setMonitorPathTracks` in monitorBridge.ts exists but has no caller yet).

## Checkpoints (done when ...)
0. Call `setMonitorPathTracks` where recording tracks are linked to graph tracks. Done when: a TS test shows the map reaches MonitorClient and extraFrames follow.
1. Solo modes + monitor section (ADDENDUM-MIXER-UX): solo-in-place, AFL/PFL to cue/monitor bus, solo-safe, exclusive solo, momentary/latch; main/alt speaker sets + trim, dim, mono check, mute, source select, reference-level mark. Done when: deterministic routing tests (C++ and TS).
2. Feedback detection (ME-3): level growth + correlation between a monitored mic and the speakers warns / auto-mutes; shared-device warning before enabling. Done when: simulated loop triggers it, normal signal does not.
3. UI: mixer monitor + cue sections with shared components, registered commands (Ctrl K), talkback button, hearing limiter toggle, help page, harness screenshots in every theme (MM_TEST_WINDOW_MODE=desktop), in-app check of monitoring on/off and a cue mix, ui:inventory updated. Full npm test + build before the last commit.

## Manager decisions already made
- Monitoring bypasses the track graph; pre-fader = raw input, post-fader = input x monitor fader.
- Default mode Off; a cue with no output pair is silent; nothing routed by default.
- ME-5 clock-drift correction stays task 3586c.
- monitorSend sets a whole send (level required); monitorTalkback config sets the whole talkback; monitorSource/monitorCue are partial updates.
- UI follows with a UIREVIEW task <prefix>1-UIREVIEW-MX2f.
- extraFrames = the PDC latencySamples of the graph track a source is mapped to (0 when unmapped).
- Claude decision (MX2e): the PdcPoller (playback session) and MonitorClient (recording session) are joined by a small module-level bridge that keeps the latest PDC figures and path map, so either side can start first.
