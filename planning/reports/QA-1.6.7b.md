Task: QA-1.6.7 (continuation b)
Agent: Claude
Result: partial
Commits: this report, STATE and CODEX-LOG line only (no source change)

## Scope check
planning/roadmap/RELEASE-MAP.md line 7 and the task's own release split: 1.6.7 contains MIDI model/protocol/recording, piano roll, built-in synth, CARRY-1/2, PQ-1 crash diagnostics, PQ-2 versioned files and rolling backups. Not in 1.6.7, so not gated here (no implementation in src, grep for pan law / tuner / count-in / pseudo-locale finds nothing relevant): MX-1, MX-3, MX-4, MU-3, MU-7, PQ-3, PQ-5, PQ-6, PQ-7. They are "not applicable to 1.6.7", not failures.

## Run (real output)
- `node --import ./test/ts-hooks.mjs --test test/crashSetup.test.ts test/crashNotice.test.ts test/redactUrl.test.ts test/rollingBackup.test.ts test/backupPolicy.test.ts test/migration.test.ts`: tests 51, pass 51, fail 0. Covers PQ-1 (no upload, content-free logs, one crash notice, redaction) and PQ-2 (rolling backup rotation, sealed backups stay sealed, restore-as-copy, migration rollback at every crash point, bytes unchanged).
- `node --import ./test/ts-hooks.mjs --test test/audioRender.test.ts test/audioProtected.test.ts`: tests 11, pass 11, fail 0 (MIDI-only render span, protected decrypt-to-memory, WAV header).

## Still unverified (no critical/high found; no completion claimed)
- FLAC, MP3 and stems export of audio+MIDI: no test or harness check exists for them (only WAV is covered). Needs a harness check or confirmation they are out of 1.6.7 scope.
- Tempo-change recording, logout recovery, device unplug on hardware.
- Real-workload CPU/memory/xrun benchmark for 1.6.7 (bench:budgets shows "missing").
- Profile/decoy/Private/detached privacy and layout screenshots for 1.6.7; full journeys 0/D1/2/5/6/7; in-app open of a real 1.6.6 project and newer-version refusal.
- Hardware untested: physical MIDI keyboard, 4K display.

## Follow-ups
Next QA-1.6.7c should be harness checks for the list above (export formats, privacy re-run, benchmark). Runner owns queue promotion; none created.
