# REVIEW-1.6.7 (session 1)
Agent: Claude
Result: partial

## Scope done
Security-first spot review of the 1.6.7 MIDI recording, lock and backup work, taken from the git log and the CODEX-LOG. I did not review every commit.

Evidence (real output, this session):
- `npm run typecheck`: clean.
- Focused tests, 10 files: `midiLockAfterFlush, midiCaptureHost, midiRecordingStore, midiRecordingCapture, midiTakePlacement, rollingBackup, midiQueue, midiData, rtIsolation, documentRecordingLifetime`. Result: tests 73, pass 73, fail 0, skipped 0.

## Findings (no new blocker, no new critical or high)
- Lock durability (GATE-MIDI-lock, Option A):
  - The tests show flush-before-revoke, a stalled flush failing closed at the deadline, and a failing flush still locking.
  - There is no plaintext in the journal tree, and recovery works after lock.
- Capture host:
  - The lock epoch is checked between start() and the first packet.
  - A project change or a pass change mid-take fails the take closed and releases the flusher.
  - An unplaced take is recovered once on open, with a placed marker and a project token.
  - A video-only project never touches the audio service.
- RT isolation: the `rtIsolation` tests pass (no IPC, disk, lock or allocation in the callback). I did not run the native soak.
- Backups: rolling backups are sealed when a project is protected (dec5eed), and the `rollingBackup` tests pass.
- Formats: `midiData` shows unknown or newer MIDI data is preserved and read-only. Older audio-only sections stay byte-identical.

## Session 2 (Agent: Claude)
Test-level review of D1, D2, D4, D5, D8, D9 and CARRY-2 (18 files: audioMidiProtocol, audioRenderInstruments, instrumentBounce/Live/Presets/ProtectedReopen/Score/Voice, midiClock/Controllers/Devices/PassAuthority/CaptureIpc/CapturePlan, musicInstrumentPreset, musicModel, musicOutputRouting, pianoRoll).
Real output: tests 99, pass 99, fail 0, skipped 0. These cover unknown-data preservation on note edits, protected reopen of the instrument score, bounce protection, stale-snapshot refusal, and output routing. No new finding.
Not done: reading each commit's diff against its copied acceptance text; senior-engineer/qa-engineer; native tests (QA-1.6.7).

## Session 3 (Agent: Claude)
qa-engineer (sonnet) ran once. No plaintext-on-disk blocker. One correctness blocker, fixed: `flushForLock` in the `stopping` phase returned success even if the finish had failed (tail never rejects). It now throws unless the phase is `finished` (src/main/midiRecordingCapture.ts). Typecheck clean; 34/34 tests (midiRecordingCapture, midiLockAfterFlush, midiCaptureHost). No regression test added for this exact race yet.
Overflow handling read directly: capture ends as `overflow`, clip is marked interrupted, held notes closed.
Deferred test gaps from qa-engineer (queue before QA-1.6.7): (1) lock during journal fsync/close; (2) placing a journal with end reason `overflow`; (3) multi-route/multi-track and out-of-punch replay; (4) replay guard for a deleted clip with the same journalId; (5) sealPlainRollingBackups with a corrupt plain copy (keyring.create already ran in projects.ts ~149); (6) 250 ms deadline for large takes. Manual checks still open: real-device lock/kill mid-take, native soak.
Per-commit diff reading of D1/D2/D4/D5/D8/D9 was not done; test-level review only.

## Not done (remainder)
- Per-commit review against the copied acceptance for D1, D2, D4, D5, D8, D9 and CARRY-1 and CARRY-2.
- senior-engineer and qa-engineer reviews. I did not invoke them, because this session had no new architecture to design.
- Full `npm test`, `npm run build` and `npm run test:native`. These belong to QA-1.6.7.
- Changed-file i18n audit:
  - `TransportBar.tsx:187-188` has hard-coded English strings ("Record MIDI...").
  - PQ-3 (3455) is queued later, so this is a known carryover, not a regression.
- Open deferrals recorded in earlier reports:
  - PQ-2: updater rollback and last-known-good pin (release lane), and formatVersion for the library index, profile settings and journals.
  - D3: sign-out not simulable, so untested.
  - CARRY-1b: orphan sweep deferred by design.
  - PQ-9b: preview-fps measurement inconclusive under the harness.
- Plugin boundary readiness is out of scope for 1.6.7 (RH-2, 3519, is queued later).

## Session 4 (Agent: Claude)
Queued the six deferred test gaps as planning/queue/3425b-FIX-1.6.7-midi-test-gaps.md (runs before QA-1.6.7). No code changes, no tests run this session.
Result: done (review at test level; per-commit diff reading of D1/D2/D4/D5/D8/D9 was not done and is a residual risk, listed above).

## Follow-ups
FIX-1.6.7-test-gaps (3425b), then QA-1.6.7.
