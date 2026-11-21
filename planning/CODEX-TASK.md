## STATE (updated 2026-11-21 by claude)
Last commit: see git log (CAP-audio-tracks cp1-3 engine commit)
Done: cp1 (mapped captureStore/shared capture; tracks written as per-track captures + manifest), cp2 engine (planTracks, BoundedChunkQueue, measureSync, CaptureAudioSession, sealed manifest, studioLayout), cp3 help + 6 null-device/synthetic tests pass
Next action: wire studioLayout into Video/Music Studio open + real WASAPI loopback/mic source when owner present (follow-up)
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Overlap-ok: yes
Id: CAP-audio-tracks
Release: 1.6.23
Lane: A
Model: sonnet
Agents: claude,claude-opus
Size: medium
Owner-present: yes
Depends: CAP-record-core
Owns: separate synchronized capture audio tracks (system / mic / browser-app where granted) + optional mixed track; open in Video and Music Studio with tracks intact; docs/help/capture/audio-tracks.md; tests with null-device + synthetic sync fixtures
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; ASIO/AAX; purchases; DAW RT waits; hardware/driver settings; second recorder
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/capture-audio-tracks*.test.ts (create or map at checkpoint 1); full npm test + build before final; hw.ps1 only when Owner-present
Patent: Aâ€“E user-initiated only

# Goal
CP-2 separate audio tracks: system, mic and browser/app audio as separate synchronized tracks (plus optional mixed track); open in Video and Music Studio with tracks intact. CI uses null-device / synthetic sources; real mic/loopback only when Owner-present.

# Acceptance
- Track layout preserved on open; sync within documented tolerance; drop-on-full never blocks RT audio thread.
- Explicit grants per source; combinations documented; unsupported labelled honestly.
- Protected/encrypted destinations; no plaintext intermediates.
- Help + harness evidence; no brand names of third-party apps in UI chrome.

# Checkpoints
1. Map existing audio recordingStore / grants; design null-device fixtures. Done when Owns narrowed.
2. Implement separate-track writer path + Player/Video/Music open. Done when sync tests pass with quoted output.
3. Verify/docs/commit; Owner-present optional for WASAPI loopback/mic â€” never change device settings.

## Manager note (2026-11-21 06:42 UTC)
The owner is NOT present unless planning/OWNER-PRESENT exists and is dated today. Without it: dry-run/null-device only; never start a real screen/game/webcam/audio capture; never create planning/QUIET for a device soak. Record "real-device evidence deferred (owner not present)" and finish.


## Runner: parked (2026-11-20T23:29:33)
4 sessions in a row without progress (last agent claude-opus, log agent-claude-opus-20261120-232849.log). Parked for the manager; the queue continues.


