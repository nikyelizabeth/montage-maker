# Task

Status: queued
Model: sonnet
Id: DAW-D3a
Release: 1.6.7

## Goal

Finish DAW-D3 recording from the pure conversion checkpoint. Original acceptance is preserved in planning/roadmap/tasks/DAW-D3-original.md; read it and docs/spec/2026-11-06-midi-recording-conversion.md first. Do not duplicate the completed converter or mistake it for recording.

Implement crash-safe append-only encrypted MIDI journals using current keyring/storage contracts (no protected plaintext/temp/shared cache), validated recovery and retained raw captures. Real native input drain plus verified midiClock maps output samples into frozen project/tempo/pass origins; handle loop/locate/disconnect/overflow with explicit interruption, no silent loss or reconnect. Arm/routing is explicit per input/track. Overdub adds operation-backed clips; punch/loop preserve previous passes and existing data. Safe stop/flush on lock/logout/quit and stale-project checks before atomic placement; one undo, actual save/reopen and encrypted recovery.

Do not expose recording controls until production path genuinely works; MIDI sound/instrument playback remains separately gated D8+. Missing native SysEx/system support stays honestly unsupported. Preserve all note/CC/bend/pressure/program/sustain clauses; do not silently discard raw packets. Use existing service, native queues, music operations and timebase; real-time callback never waits/allocates/logs/I/O. Read touched module contracts and UX/help rules.

Typecheck/focused/full tests/build at final checkpoint; native service tests where applicable; process death/lock/overflow/tempo/punch/loop fixtures, encrypted disk/temp scans, save-close-reopen and truthful harness/help screenshots for exposed UI. No mock feature marked done, no real user data. Split a safe1–3h checkpoint further before3414 while preserving remainder. Commit validated work on develop with "1.6.7 MIDI: DAW-D3a ... (Codex)" and log/report each checkpoint. Never edit release/watch scripts, PAUSE, main checkout or publish manually.
