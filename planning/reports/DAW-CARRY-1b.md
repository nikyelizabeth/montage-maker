# DAW-CARRY-1b report (final, session 11)
Agent: Claude
Result: done (orphan sweep deferred by design, files are kept)

## What / why
Protected recorded takes are re-encrypted slice by slice into the protected audio store (`RecordingStore.exportTakes`, opaque `mmaudio:` refs). They are placed as arrangement clips. Plaintext never touches disk. Input latency compensation came with DAW-CARRY-1.

## Commits
- b0768cf: protected takes export as opaque encrypted mmaudio refs.
- 0adc307: recording help page covers protected placement.
- 57290b8: real-app check and help screenshot.

## Evidence
- Session 7: `codex-protected-take-placement.mjs` passed 10/10 via hw.ps1. It covers native protected capture, an encrypted clip placed, peaks ready, a lock/restart/unlock round trip, and no plaintext marker in 88 profile files.
- Session 10: `codex-completed-recording-recovery.mjs` passed 17/17 via hw.ps1. It covers play of the placed clip with no transport error, the clip resolving to an mmaudio ref, a Mix-as-WAV render job with status done, restart/keep, and a plaintext scan.
- Session 9: `test/recordingStore.test.ts` and `test/protectedAudioStore.test.ts` passed 14/14. The lock-during-export and retry-convergence cases live in `recordingStore.test.ts`.
- Not run this session: full `npm test`, typecheck and build. No source changes since 57290b8.

## Orphan-sweep design (deferred, not implemented)
Problem: take-slice files can become unreferenced when a take is deleted, a project is abandoned, or an export is retried. Deciding that a file is unreferenced requires knowing every saved project's mmaudio refs. Deleting a referenced file loses data.

Proposed design for a later task:
1. Slice ids are deterministic (sha256 of take:id:track:slice), and the take-slice metadata records its origin take id.
2. Sweep only while the profile is unlocked. Build a reference set by scanning every project in the profile's project index (arrangement clips plus undo history and autosave/recovery copies). If any project fails to load or parse, abort the sweep and delete nothing.
3. Candidates are files not in the reference set AND older than a grace period (e.g. 30 days) AND whose take is no longer in the RecordingStore journal.
4. First move candidates to a quarantine folder inside the protected store. Delete from quarantine only after a further grace period and an unchanged reference scan.
5. Tests: referenced file kept, an unparseable project aborts the sweep, a locked profile does nothing, a retry converges.

Decision: files are kept (safest option). Disk growth is bounded by the number of recorded protected takes.

## Follow-ups
- A new queue task for the orphan sweep (design above) once the owner wants it. It touches the protected store, so use senior-engineer review first.
- The pre-existing dirty `planning/app/checks/*.mjs` edits are not mine and were not committed.
