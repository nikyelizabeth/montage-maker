# Task

Status: ready
Model: sonnet
Id: DAW-D2a
Release: 1.6.7

## Goal
Complete DAW-D2 from planning/roadmap/tasks/DAW-D2-original.md after real JUCE discovery and pure selection policy checkpoint. Implement actual selected MIDI port open/close, bounded per-input callback capture, timestamp/clock mapping, output scheduling on a dedicated non-audio worker, selection UI using existing AudioSetupPage, device disappearance and explicit reconnect, stop/all-notes-off on lock/logout/quit/disconnect. Never auto-start recording or choose a substitute port. Missing selections stay saved. Before enabling normal midiBatch, add generation/cancel plus emergency all-notes-off that bypasses future scheduled events; output send may never execute/block on audio thread. No unbounded or multi-producer misuse of SPSC; isolate per-input producers and preserve queues on overflow, marking interrupted for D3. Reject unsupported SysEx/UMP wire types clearly. Use real native tests with deterministic test-only virtual input/output and count hardware as untested where absent. No simulated feature labelled done.

## Checks / rules
Use existing musicAudioService/editor-only guarded IPC and TEMP-isolated data, protected preferences through existing storage, no content logs or plaintext source data. Typecheck/focused tests/native build and native tests; full npm test/build before final checkpoint; in-app select/deselect/restart/lock check with screenshot when UI exists. Never touch watcher/release-auto/PAUSE. Commit each validated checkpoint with "1.6.7 MIDI: DAW-D2a ... (Codex)", report/log and split remainder before D3 if necessary. Actual capture journaling belongs to D3 and synth rendering to D8; keep unsupported actions unavailable until wired.
