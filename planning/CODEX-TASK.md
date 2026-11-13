## STATE (updated 2026-11-13 by Claude)
Last commit: (see git log) 1.6.11 mixer: MX2e cp1 PDC notices reach MonitorClient via main/audio/monitorBridge.ts
Done: MX2e cp1 (applyPdc wired: PdcPoller emit -> monitorPdcNotice; audioIpc registers the client; test/monitorBridge.test.ts 3 pass, monitorClient 6 pass, typecheck clean)
Next action: cp2 solo modes + monitor section (C++ MonitorMix + TS routing tests); note setMonitorPathTracks (recording track -> graph track map) has no caller yet, wire it where the recording tracks are linked to graph tracks.
Failing: none
Files in progress (uncommitted): none (untracked scratch files native/audio-service/src/PluginHost.cpp.tail.txt and test/j2kProbe.scratch.test.ts are not mine)

# Task

Status: ready
Model: sonnet
Id: MX2e-monitoring-solo-feedback-ui
Release: 1.6.11
Lane: A
Size: large
Depends: MX2d cp1 (PDC latency feed, see planning/reports/MX2d-monitoring-latency-solo-feedback-ui.md)
Owns: native/audio-service/src/Main.cpp, native/audio-service/src/MonitorMix.h, native/audio-service/test/monitor_mix_test.cpp, src/main/audio/*, src/main/audioService.ts, src/shared/monitorProtocol.ts, src/shared/audioProtocol.ts, src/renderer/ mixer monitor section, docs/help/ (mixer monitoring page), test/monitor*.test.ts, test/native/monitorNative.test.ts
Must-not-touch: stable 1.2.0 data, RtEngine.h render path (monitoring never enters the track graph)

## Done already
- MX2b cp1 (97985f34), MX2c cp1 (7eb02e20), MX2d cp1: MonitorClient.setPathTracks/applyPdc send extraFrames from getPdc per mapped source; native test with MirageStubLatency passes (extraMs equals the reported latency). Not yet wired: main must call setPathTracks (recording track -> graph track mapping) and applyPdc from the PdcPoller notices (audioPlaybackIpc.ts / audioIpc.ts); do this first in cp1 of this task.

## Checkpoints (done when ...)
1. Wire applyPdc to the PdcPoller emit in main. Done when: a TS test shows a pdc notice reaching MonitorClient.applyPdc.
2. Solo modes + monitor section (owner ADDENDUM-MIXER-UX): solo-in-place, AFL/PFL to a cue/monitor bus, solo-safe, exclusive solo, momentary/latch; main/alt speaker sets + trim, dim, mono check, mute, source select, reference-level mark. Done when: deterministic routing tests (C++ and TS).
3. Feedback detection (ME-3): level growth with correlation between a monitored mic and the speakers warns / auto-mutes; shared-device warning before enabling. Done when: simulated loop triggers it, normal signal does not.
4. UI: mixer monitor + cue sections with shared components, registered commands (Ctrl K), talkback button, hearing limiter toggle, help page, real harness screenshots in every theme (MM_TEST_WINDOW_MODE=desktop), in-app check of monitoring on/off and a cue mix, ui:inventory updated. Full npm test + build before the last commit.

## Manager decisions already made
- Monitoring bypasses the track graph; pre-fader = raw input, post-fader = input x monitor fader.
- Default mode Off; a cue with no output pair is silent; nothing routed by default.
- ME-5 clock-drift correction stays task 3586c.
- monitorSend sets a whole send (level required); monitorTalkback config sets the whole talkback; monitorSource/monitorCue are partial updates.
- UI follows with a UIREVIEW task <prefix>1-UIREVIEW-MX2e.
- Claude decision (MX2d): extraFrames = the PDC latencySamples of the graph track a source is mapped to (0 when unmapped or the plugin is removed).
