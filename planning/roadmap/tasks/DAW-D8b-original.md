# Task

Status: ready
Model: sonnet
Id: DAW-D8b
Release: 1.6.7

Continue full DAW-D8/D8a original acceptance in planning/roadmap/tasks/DAW-D8-original.md and DAW-D8a-original.md. D8a optional expected-generation Queue/Handoff prerequisite now has forced concurrent replacement tests. It has no production caller, DSP panic or security revocation authority. False requires host discard/mute; valid device frames advance the global clock. Serialized PolySynth renderTestBlock remains test-only and must never be wired into production. Read both precise DSP/expected-generation specs, reports, MAP and native/main/shared module contracts before changes. Obtain independent native/RT design/source review.

Bound the next checkpoint to a demonstrated existing-engine integration limitation. Integrate actual JUCE PolySynth inside EXISTING per-track graph/gain/pan/master/inserts, not a post-master parallel renderer. RtEngine stays JUCE-free. Mutable voice state must advance once across old/current graph crossfades, never be destroyed in callback or restarted for unrelated edits. Prefer thin reviewed adapter using existing ownership/reclamation; no new major architecture/engine migration inferred. Main owns track/project/domain/tempo/generation/route/sample-clock authority. Preserve working hardware output/input leases, encryption, video-only zero starts and RT no waits/alloc/dealloc/IPC/logging.

Retain exact note/CC scheduling, monotonic output clock, priority stop/locate/loop cancellation/chase and panic, FIFO note-offs/sustain/bend/reset, fixed32voice overflow/unsupported-event interruption with truthful host failure, sample-rate/device-failure handling, actual-service live/offline same-graph parity and CPU/voice-load evidence. CC121 is a documented subset; pressure/program/unmappedCC currently interrupt the leaf; do not claim native SysEx/MIDI2/MPE. Unknown project MIDI data stays lossless. Protected audio/derived data never plaintext/shared cache. D3 recording lock durability remains independent.

No instrument/UI availability until real production route works, current help/tutorial/real harness screenshots and protected save-close-reopen pass. Existing unsupported-MIDI playback/export refusal stays while incomplete. Preserve all remaining acceptance when splitting1-3h checkpoints just after this task and before3417. Run relevant full/typecheck/build/native/RT, source-independent review and MAP checks; quote actual output. Commit every checkpoint on develop with 1.6.7 MIDI: DAW-D8b ... (Codex), report/log. Do not edit release/watch/runner/PAUSE/main checkout or manually publish.
