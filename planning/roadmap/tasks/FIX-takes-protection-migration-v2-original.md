# Task

Status: queued
Model: sonnet
Id: FIX-takes-protection-migration-v2

## Goal
Implement the take-protection migration from planning/queue history 3391b (archived copy: planning/roadmap/tasks/FIX-takes-protection-migration-original.md or Codex's archive) with the two gaps Codex found (planning/CODEX-REPORT.md) resolved by these planner decisions (2026-11-05 20:25 PT). Everything else in the 3391b design stays (state machine pending -> encrypted -> verified -> switched -> plaintext-removed, verify by SHA-256 before deleting, resume after crash, never during recording, background job, tests).

## Decision 1 - ownership of existing takes and exported audio
- New takes: the journal records the project id (and domain) from now on.
- Existing items: ownership is derived from references, never guessed. Build the reference set from the projects in the current profile (music `sources`, take/clip references).
  - Referenced by exactly one project -> owned by that project.
  - Referenced by several projects -> shared.
  - Referenced by none, or the take is interrupted/unattached -> unowned (profile-scoped).
- Turning protection ON for a project:
  - Items owned by that project are migrated (encrypted, verified, then plaintext removed).
  - Shared items get an encrypted COPY for the protected project; the protected project is switched to the copy; the plaintext original stays for the other projects (same rule as protected Library collections). The user sees a short notice listing how many shared items keep an unencrypted original because other projects use them.
  - Unowned items are not touched.
- Profile becomes protected: everything in the profile is migrated, including unowned and shared items; no plaintext originals remain.
- Interrupted takes still go through DAW-C5 recovery first (recover/keep/discard), then the rule above.

## Decision 2 - exported WAVs and other derived audio
- The audio that music `sources` point to (WAVs exported from takes, C12 bounce/consolidate/reverse outputs) is migrated with the same state machine: encrypt to the protected store, verify, switch the music source to a protected reference that the existing protected-media reader streams in memory (the B7c path: readableFromEncrypted / mmlib: style reference), then remove the plaintext WAV. Playback and render must keep working after the switch (test it).
- Peaks/waveform caches for migrated items: remove the plaintext cache entries and let the encrypted peak store (B7c) regenerate them.
- The plaintext disk/temp scan covers take blocks, exported WAVs, derived audio and peak caches.

Commit on develop ("1.6.6 fix: FIX-takes-protection-migration-v2 ... (Codex)" when Codex runs it). Report honestly; if another real gap appears, stop with Result: blocked and describe it precisely as before.
