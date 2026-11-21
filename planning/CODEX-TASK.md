## STATE (updated 2026-11-21 by claude)
Last commit: a670654b1 DAW-E6-3: stale re-promotion closed
Done: cp1 7eb02e201; cp2 MX-2d; cp3 MX2g/MX2h/MX2j; cp4 6b79c7441; cp5 1d3b59592 + e8d47a22a (stale re-promotion; monitor tests 24/24 pass)
Next action: none, task closed
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: MX2c-monitoring-latency-solo-feedback-ui
Release: 1.6.11
Lane: A
Size: large
Depends: MX2b-monitoring-engine-wiring-and-ui (cp1 committed 97985f34)
Owns: native/audio-service/src/Main.cpp, native/audio-service/src/MonitorMix.h, native/audio-service/test/monitor_mix_test.cpp, src/main/audio/*, src/main/audioService.ts, src/shared/monitorProtocol.ts, src/shared/audioProtocol.ts, src/renderer/ mixer monitor section, docs/help/ (mixer monitoring page), test/monitor*.test.ts, test/native/monitorNative.test.ts
Must-not-touch: stable 1.2.0 data, RtEngine.h render path (monitoring never enters the track graph)

## Done already (MX2b cp1, 97985f34)
Protocol 22 (monitorSource / monitorCue / monitorSend / monitorTalkback press|release|config / monitorStatus) in Main.cpp + src/shared/monitorProtocol.ts; MonitorMix runs in the device callback (main bus before the device write, cue pairs after it; skipped while a round trip is measured and when nothing monitors); status returns active, sources, talkback, latency {inputMs, outputMs, extraMs, totalMs}, warnings. Tests: test/monitorProtocol.test.ts, test/native/monitorNative.test.ts.

## Checkpoints (done when ...)
1. Main-process client: src/main/audio wrapper (typed requests for the five monitor commands, only when the service is started and protocol >= 22; video-only projects never start the service) and RecEngine track arm state feeding monitorSource armed/mode. Done when: a main-side test with a fake service sees the right requests; a video-only project sends none.
2. Latency/PDC finish: main reads getPdc for the monitored path and sends extraFrames; native latency test with the stub latency plugin (MirageStubLatency). Done when: test reports extraMs equal to the stub's latency.
3. Solo modes + monitor section (owner ADDENDUM-MIXER-UX): solo-in-place, AFL/PFL to a cue/monitor bus, solo-safe, exclusive solo, momentary/latch; main/alt speaker sets + trim, dim, mono check, mute, source select, reference-level mark. Done when: deterministic routing tests (C++ and TS).
4. Feedback detection (ME-3): level growth with correlation between a monitored mic and the speakers warns / auto-mutes; shared-device warning before enabling. Done when: simulated loop triggers it, normal signal does not.
5. UI: mixer monitor + cue sections with shared components, registered commands (Ctrl K), talkback button, hearing limiter toggle, help page, real harness screenshots in every theme (MM_TEST_WINDOW_MODE=desktop), in-app check of monitoring on/off and a cue mix, ui:inventory updated. Done when: check passes. Full npm test + build before the last commit.

## Manager decisions already made
- Monitoring bypasses the track graph; pre-fader = raw input, post-fader = input x monitor fader.
- Default mode Off; a cue with no output pair is silent; nothing routed by default.
- ME-5 two-device clock-drift correction stays a separate task 3586c.
- monitorSend sets a whole send (level required); monitorTalkback config sets the whole talkback (absent fields = defaults); monitorSource/monitorCue are partial updates.
- UI follows with a UIREVIEW task <prefix>1-UIREVIEW-MX2c per the UI reviewer rule.
