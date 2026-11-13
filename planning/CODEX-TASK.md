## STATE (updated 2026-11-13 by Claude)
Last commit: (this commit) 1.6.11 mixer: MX2g cp1b MonitorMix::setMonitorSection (gain/mono/mute on main bus, ramped)
Done: cp1a (TS monitorSection.ts, 5 pass); cp1b-engine (MonitorMix.h setMonitorSection + monitor_mix_test testMonitorSection; test/monitorMix.test.ts 1 pass)
Next action: cp1c protocol "monitorSection" request in Main.cpp + monitorProtocol.ts/audioIpc (apply resolveMonitorOutput gain/mono; AFL/PFL solo bus stays TS-only routing, track graph untouched), then cp2 feedback detection, cp3 UI.
Failing: none
Files in progress (uncommitted): none of mine (tree had pre-existing dirty planning/ files)

# Task

Status: ready
Model: sonnet
Id: MX2g-monitoring-solo-feedback-ui
Release: 1.6.11
Lane: A
Size: large
Depends: MX2f cp0 (6427d863)
Owns: native/audio-service/src/Main.cpp, native/audio-service/src/MonitorMix.h, native/audio-service/test/monitor_mix_test.cpp, src/main/audio/*, src/main/audioService.ts, src/shared/monitorProtocol.ts, src/shared/audioProtocol.ts, src/main/audioIpc.ts, src/preload/index.ts, src/renderer/ mixer monitor section, docs/help/ (mixer monitoring page), test/monitor*.test.ts, test/native/monitorNative.test.ts
Must-not-touch: stable 1.2.0 data, RtEngine.h render path (monitoring never enters the track graph)

## Done already
- MX2b..MX2e cp1 and MX2f cp0 (audio:rec:configure takes optional graphTracks -> setMonitorPathTracks; the renderer does not pass them yet).

## Checkpoints (done when ...)
1. Solo modes + monitor section (ADDENDUM-MIXER-UX): solo-in-place, AFL/PFL to cue/monitor bus, solo-safe, exclusive solo, momentary/latch; main/alt speaker sets + trim, dim, mono check, mute, source select, reference-level mark. Done when: deterministic routing tests (C++ and TS).
2. Feedback detection (ME-3): level growth + correlation between a monitored mic and the speakers warns / auto-mutes; shared-device warning before enabling. Done when: simulated loop triggers it, normal signal does not.
3. UI: mixer monitor + cue sections with shared components, registered commands (Ctrl K), talkback button, hearing limiter toggle, help page, renderer passes graphTracks to rec.configure, harness screenshots in every theme (MM_TEST_WINDOW_MODE=desktop), in-app check of monitoring on/off and a cue mix, ui:inventory updated. Full npm test + build before the last commit.

## Manager decisions already made
- Same as MX2f (monitoring bypasses the track graph; default Off; cue with no output pair silent; ME-5 stays 3586c; UI followed by UIREVIEW <prefix>1-UIREVIEW-MX2g).
- Claude decision (MX2f): the recording-track -> graph-track link is an optional `graphTracks` array on audio:rec:configure (string ids, null/absent = unmapped), validated in main by pathTracksFromRecording.
