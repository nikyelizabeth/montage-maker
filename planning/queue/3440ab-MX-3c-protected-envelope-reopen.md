Status: queued
Model: sonnet
Id: MX-3c
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: small
Depends: MX-3b (done; journey check planning/app/checks/mx3b-journey.mjs)
Owns: planning/app/checks/ (one new short check), docs/help/music/basics.md (only if the check changes a claim), planning/reports/MX-3c.md
Must-not-touch: native/audio-service, src/shared/music/clipEnvelope.ts, release scripts, queue/PAUSE

## Goal
Prove the gain envelope survives a PROTECTED profile: draw, save (sealed), lock/close, reopen, render, undo/redo. MX-3b proved the unprotected path (save -> reopen -> re-render sha equal, peak 0.1256 vs 0.5 unity).

## Checkpoints
1. New check `planning/app/checks/mx3c-protected-envelope.mjs`, modelled on `daw-carry-3e-protected-comp.mjs` (isolated MONTAGE_USER_DATA under %TEMP%) and `mx3b-journey.mjs`. Done when: the output shows envelope points "2" after reopen, the saved file on disk contains no plain `gainEnv`, the rendered `.mmenc` exists and a second render after reopen has the same size as the first, and Remove/Undo/Redo give null/"2"/null. Quote the output in planning/reports/MX-3c.md.
2. If a gap shows (envelope lost, plain text on disk), fix it in a focused commit with a test; never weaken any protected-media test.

## Manager decisions (already made)
- Parity for protected renders is shown by two renders of the reopened project being equal in size and the unprotected sha proof; the encrypted file itself is not compared byte by byte (nonce differs).
- No new architecture or security policy.
