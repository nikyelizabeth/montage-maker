## STATE (updated 2026-11-17 by claude-opus)
Last commit: R12b-retro-b cp3 help, harness, report [major] — task DONE
Done: cp3 help page live (no "in development"), screenshot, COVERAGE, offline help + MAP regen, harness r12b-retro-midi.mjs 9/9, full npm test 5829/0 fail, build ok, report planning/reports/R12b-retrospective-midi-record-b.md. cp2 music.captureMidi in src/shared/commands.ts (category Media = closed to automation, like recoverMidi; command map + ui inventory updated), preload `audio.midiRetro`, src/renderer/src/components/music/RetrospectiveMidiCapture.tsx placed after Record in TransportBar (disabled with reason tooltip; applies the batch as one undo step "Capture MIDI"). Dropped the "already captured" mark: help says a capture never changes the memory and may be repeated. cp1 src/main/retrospectiveMidiHost.ts (routes = selected inputs -> armed/selected MIDI tracks, 250 ms poll, transport mapping, clear on pass change/play-stop/loop wrap, disposeNow sync on lock/project change/quit, service restart re-routes by pid) + src/main/retrospectiveMidiIpc.ts (`midi:retro`, editor-only) wired in src/main/index.ts; test/retrospectiveMidiHost.test.ts 9/9.
Next action: none (task done).
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: R12b-retrospective-midi-record-b
Release: 1.6.13
Lane: A
Size: medium
Depends: R12b-retrospective-midi-record (done: native ring protocol 40 + RetroMidiFeed)
Overlap-ok: yes (manager 2026-11-17 12:18; 1.6.13 priority; additive-only, never remove lane B lines)
Owns: src/main/**/retrospectiveMidi* (new main host), src/main/index.ts or the existing music/MIDI capture host wiring only where the feed is created/disposed, src/shared/commands.ts (music.captureMidi only), src/renderer/src/**/RetrospectiveMidi* (new Capture button component), the MIDI/instrument track header or Record bar file where the button is placed (button only), src/preload (one invoke only if needed), docs/automation/exposed-commands.json (state in report if exposed), docs/help/music/retrospective-midi-record.md, docs/help COVERAGE + offline help regen, test/**/retrospectiveMidi*, planning/app/checks/r12b-retro-midi*.mjs, planning/reports/R12b-retrospective-midi-record-b.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue*; native/ (contract is done; protocol 40); RetrospectiveMidiRing/captureRetrospectiveMidi semantics; unrelated modules
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/retrospectiveMidi*.test.ts + new main host test; full npm test + npm run build before last commit; one harness check

# Goal
Turn on Capture MIDI end to end on top of the finished engine contract (src/shared/music/retrospectiveMidiWire.ts `RetroMidiFeed`, src/shared/music/retrospectiveMidi.ts `captureRetrospectiveMidi`). Parent report: planning/reports/R12b-retrospective-midi-record.md.

## Checkpoints
1. Main host. A small main-side host owns one `RetroMidiFeed` per running audio service (protocol >= RETRO_MIDI_PROTOCOL; video-only projects never start the service for it). Routes = selected MIDI inputs -> armed or selected MIDI/instrument tracks (reuse the routing the MIDI capture host uses). Poll every ~250 ms while routed. `toTimeline`: transport mapping output sample -> timeline sample (use the same source the take path uses for `outputStartSample`/`projectStartSample`); while stopped use the output sample (capture places at the playhead). Clear on locate/loop wrap/transport jump; `dispose()` on profile lock (register with midiLockFlush/beforeLock like the capture host), project close, service restart and quit. Done when a main host test with a fake service proves: routes follow arm/select, locate clears, lock disposes synchronously (rings empty before the lock completes), a service restart re-routes.
2. Command + button. Register `music.captureMidi` (RETRO_CAPTURE_COMMAND) once in src/shared/commands.ts (Ctrl K finds it); one Capture MIDI button (shared Button + token icon) on the track's record controls/transport per docs/spec/ux-guidelines.md; disabled with a reason tooltip when no routed track/notes. The command asks main for a fresh poll, runs `captureRetrospectiveMidi` (placement 'performed' if rolling, `{atSample: playhead}` if stopped) and applies the clip as ONE undo step "Capture MIDI" through the normal music command path (protected projects: ordinary project data, no temp files). Done when unit tests cover the command flow and refusals ("Nothing to capture").
3. Help, harness, report. Help page drops the "in development" status, real harness shots (mirage/light/hc 1366x768) via the test MIDI input (--test-hooks inject, null device), COVERAGE + offline help regen, UI self-review table vs ux-guidelines. Done when harness check passes and the report is written, task Status: done, `[major]` on the last commit.

## Manager decisions
- If exposing music.captureMidi to the automation allow-list, state it in the report (security-reviewed list).
- Keep the history OFF unless a track is armed or selected; never on for video-only projects.
