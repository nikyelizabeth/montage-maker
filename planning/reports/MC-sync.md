# MC-sync report
Agent: Claude
Result: done

## What
Pure multicam sync helpers in `src/shared/oplayer/multicamSync.ts` (touched modules: new file only; reads `oplayer/multicam.ts` ops and `ingest/sync.ts`).
- `syncGroup(group, input)` aligns every angle to the reference angle (reference-audio angle, else first). Order: source timecode (`matchByStartTime`), then envelope cross-correlation (`correlateWaveforms` + `judgeWaveform`) only when timecode is plainly absent.
- `applySyncReport(groups, report)` writes offsets via `setAngleOffset`; unresolved angles keep their old offset.
- Offsets follow the MC-model convention (positive = source started earlier): TC offset = refStart - angleStart; waveform lag is already in that sign (verified by tests).

## Decisions
- Algorithm/dep: in-tree only (ingest sync helpers, already MIT-clean in-repo). No new dependency, no GPL.
- Timecode mismatch/ambiguous is reported and NOT overridden by audio (no silent wrong lock). Missing TC + missing/mismatched sample rate or audio = explicit `missing`.
- State is `ok` / `partial` / `failed`; per-angle status `reference|matched|missing|ambiguous|mismatch` with detail text.
- Pure/synchronous; caller (job/worker) decodes audio, so the RT audio thread never runs it.
- Persistence/encryption: results are only offsets stored on the existing `Arrangement.multicam` model, which is saved inside the project (protected projects already encrypt it). No separate analysis cache was added, so nothing derived from protected media touches disk. A cache layer, if wanted later, belongs to the job layer under the protected-media rules.
- Deviation: no IPC/worker/UI wiring (excluded by Must-not-touch / out of scope); the audio decode job that calls `syncGroup` is a follow-up with MC-switch-export.

## Tests
`node --import ./test/ts-hooks.mjs --test test/multicam-sync.test.ts`: tests 8, pass 8, fail 0.
`npm run typecheck`: clean (tsc --noEmit, no output).
Full `npm test` not run (only new pure files added; MC-switch-export or stage end runs it).

## Follow-ups
- Worker that decodes angle audio and calls `syncGroup` (with MC-switch-export).
- OWNER-PRESENT hardware check optional.
