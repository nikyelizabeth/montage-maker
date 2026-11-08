# Task

Status: queued
Model: sonnet
Id: FIX-takes-protection-migration

## Goal
Replace blocked task 3391 (original: planning/roadmap/tasks/FIX-takes-encryption-original.md or the archived copy Codex made; blocker: planning/reports/FIX-takes-encryption.md / CODEX-REPORT.md). Implement the planner's migration design below so no plaintext take survives when protection applies, without risking the recording. Also fix the journal rebuild (recordingStore.ts ~480) so it preserves `protected`/`domain`.

## Planner design (2026-11-05 20:20 PT) - follow it; stop with Result: blocked only if a step is impossible in this codebase
1. Protection domain of a take: the domain of the project it was recorded into (the take journal already has `protected` + `domain`; add the project id to the journal if it is not there). Triggers: (a) protection is turned on for a project -> migrate that project's takes into the project's domain; (b) the profile becomes protected -> migrate all of the profile's plaintext takes into the profile domain. Takes of other, unprotected projects are not touched.
2. Never migrate while recording: enabling protection first calls stopRecordingSafely (or refuses with a message while a take is still finishing).
3. Per take, a crash-safe migration with its own small journal `migrate.json` in the take folder, states: pending -> encrypted -> verified -> switched -> plaintext-removed:
   - encrypted: stream each `t<N>.mmrec` into `t<N>.mmrec.enc.part` in the SAME record format the protected TakeWriter writes (AES-256-GCM via the existing encryptBuffer and Protection.key() for the target domain), fsync, rename to `t<N>.mmrec.enc`.
   - verified: decrypt-stream the .enc file and compare a SHA-256 of the decrypted body with the SHA-256 of the plaintext body (and frame counts); on mismatch delete the .enc, keep the plaintext, report the failure, stop this take.
   - switched: atomic journal update (existing atomic write) making the take `protected: true, domain: <target>` and pointing at the encrypted files; music `sources` entries that reference the take keep working (same take id).
   - plaintext-removed: delete the plaintext `.mmrec` files (rm; note in the docs that SSD deletion is not a secure wipe, same as the rest of the app's protected-media handling).
   - On startup, any take with `migrate.json` not at the final state resumes from its state; plaintext is never removed before `switched`; a missing key leaves the take untouched and reports it.
4. Runs as a normal job (Jobs list, progress, cancel leaves every take in a consistent state), background priority, never on the audio thread.
5. Crash recovery (DAW-C5) keeps working on migrated and half-migrated takes.
6. Tests: migration of a multi-track take; crash injection after each state (resume correct, no data loss); verification failure path; missing key; plaintext disk/temp scan after migration finds no plaintext audio; protected recording after migration; journal rebuild keeps the protected flag.
Commit on develop ("1.6.6 fix: FIX-takes-protection-migration ... (Codex)" when Codex runs it); report honestly.
