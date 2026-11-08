# DAW-CARRY-1 report
Agent: Claude (Sonnet 5.5)
Result: partial

## Audit
- Latency measurement existed (`latencyIndicator().compensationSamples`) but was never applied; UI said timing was not adjusted.
- Protected takes: `recordingStore.exportTakes` refuses them; readers handle `mmaudio:` refs, not `mmrecord:`. Placement needs an encrypted re-export: security-sensitive and larger than one checkpoint.

## Done
- `recordingCommands(..., compensation)`: take moves earlier by the measured samples; if that would go below 0, clip starts at 0 and `sourceStart` skips the lead-in (no audio is shifted, nothing negative); a take shorter than the latency is refused with a message, audio stays saved. Null/absent/invalid compensation = no shift.
- Wired through `stopRecording`/`addRecordedTake` and `RecordInputs.tsx` (text updated).
- Tests: `test/musicRecordedTakes.test.ts` 7/7 pass; `test/documentRecordingLifetime.test.ts` 6/6 pass; `npm run typecheck` clean.

## Not done / follow-up
- Protected placement via opaque refs, real native protected capture end-to-end, plaintext scan, harness screenshot: queued as `planning/queue/3418-DAW-CARRY-1b-protected-take-placement.md`.
- Full npm test/build not run (not the last checkpoint of the task). No in-app harness check run.
- Count-in (negative origin) remains refused, per MU-7 not yet in scope here.
