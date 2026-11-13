## STATE (updated 2026-11-13 by Claude)
Last commit: cp2 feedback guard commit (see git log) after ca7310d8 (cp1c)
Done: cp2 (MonitorMix.h FeedbackGuard: 8 windows of 2048 frames, mic level rising >=1 dB each, >= -40 dBFS, Pearson >= 0.9 with the speaker bus; latched fbTripped + auto-mute of the main monitor bus; monitorSection {autoMute, clearFeedback}; monitorStatus.feedback + warning; shared-device warning already in warnings()); tests: simulated loop (gain 1.06) trips and mutes, noise/decay/steady tone/mic-not-to-speakers do not, no allocation. MX2b..MX2h; cp1c design + review; cp1c implemented (RtEngine tapSnap/tapTrack serial+parallel, current graph only, plain-path PFL copy, Engine::soloL/soloR, MonitorMix::process solo bus, Main.cpp setTrack `tap` 0/1/2 + callback wiring, TS setTrack `tap` + soloTapMode). Tests: mm-monitor-mix-test (memcmp main mix tap on/off serial+2 workers+crossfade, AFL==own contribution, PFL==unity-fader signal), rtEngine 22 s pass, pdc pass.
Next action: cp3 UI (mixer monitor + cue sections with shared components, Ctrl K commands, talkback button, hearing limiter toggle, help page, renderer sends setTrack tap + passes graphTracks to rec.configure, theme screenshots, ui:inventory, full npm test + build before last commit, queue UIREVIEW 3586b4e1-UIREVIEW-MX2i). Needs src/renderer mixer reading (grep first, never read big files whole). Open item: solo bus is added to the main monitor bus only (no separate solo output assignment yet) and the TS renderer does not yet send setTrack tap (cp3 wires it).
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: MX2i-monitoring-solo-feedback-ui
Release: 1.6.11
Lane: A
Size: large
Depends: MX2h cp1b-wire (04145437)
Owns: native/audio-service/src/Main.cpp, native/audio-service/src/MonitorMix.h, native/audio-service/test/monitor_mix_test.cpp, src/main/audio/*, src/main/audioService.ts, src/shared/monitorProtocol.ts, src/shared/monitorSection.ts, src/shared/audioProtocol.ts, src/main/audioIpc.ts, src/preload/index.ts, src/renderer/ mixer monitor section, docs/help/ (mixer monitoring page), test/monitor*.test.ts, test/native/monitorNative.test.ts
Must-not-touch: stable 1.2.0 data, RtEngine.h render path (monitoring never enters the track graph)

## Done already
- MX2b..MX2g; MX2h cp1b-wire: MonitorMix::setMonitorSection + `monitorSection` request (gain, mono) in Main.cpp and monitorProtocol.ts; TS-vs-C++ parity cases.

## Checkpoints (done when ...)
1. cp1c: AFL/PFL solo bus feed. Design a read-only tap of post-/pre-fader track signals into the monitor bus (no change to the RtEngine render path or its output; if a tap needs RtEngine edits, write the design and get senior-engineer review first). Done when: C++ test shows AFL/PFL feed the solo bus while the main mix is bit-identical with and without solo; resolveMonitorOutput(soloActive) source 'solo' reaches the engine.
2. cp2: Feedback detection (ME-3): level growth + correlation between a monitored mic and the speakers warns / auto-mutes; shared-device warning before enabling. Done when: simulated loop triggers it, normal signal does not.
3. cp3: UI: mixer monitor + cue sections with shared components, registered commands (Ctrl K), talkback button, hearing limiter toggle, help page, renderer passes graphTracks to rec.configure, harness screenshots in every theme (MM_TEST_WINDOW_MODE=desktop), in-app check of monitoring on/off and a cue mix, ui:inventory updated. Full npm test + build before the last commit. Queue UIREVIEW 3586b4e1-UIREVIEW-MX2i after.

## Manager decisions already made
- Same as MX2f/MX2g/MX2h (monitoring bypasses the track graph; default Off; cue with no output pair silent; ME-5 stays 3586c).
- Claude decision (MX2h): the speaker section is sent as one resolved `monitorSection {gain, mono}` request (TS resolves trim/dim/mute; engine only applies gain + mono with a 5 ms ramp). No protocol bump (still 22, additive).

## Manager 00:20
The AFL/PFL solo tap is native audio-engine work: from the next session this task runs on claude-opus (owner rule: Opus for native/audio). Do as many checkpoints per session as fit; do not split into new follow-up tasks for every checkpoint.
