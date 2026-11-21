# Task: 1.8.7 slice C - sound design from video, captures and streams via Send to (M87-sound-design-sendto)

Status: queued
Model: sonnet
Id: M87-sound-design-sendto
Release: 1.8.7
Lane: A
Size: small
Depends: M87-scoring-display
Owns: src/shared/music/, src/shared/ Send to contracts, src/main/ existing media resolver/import integration, src/renderer/src/components/ Send to actions, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the Send to and protected-refusal tests; npm test and npm run build once before the last commit
Output: commit sha(s), report with metadata and hash output, screenshot paths

Preservation: MS-12. Binding acceptance: planning/roadmap/drafts/1.8.7/508043-sound-design-sendto.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Send audio from video clips, captures and stream recordings into the sampler or granular voice through the existing Send to and Library. Done when trim, offset and rate metadata and source ids and hashes survive the source to instrument to reopen to export journey, the actual output and its recipe are retained, the original is unchanged, and locked, missing or unsupported protected extraction refuses without plaintext.

Journey: J1 (MS-12); preserves every passing journey.

## Numbered checkpoints
1. Audit the Send to contracts and the existing media resolver. Record the metadata fields and the refusal paths. Done when recorded.
2. Implement the Send to actions with metadata and refusal fixtures. Done when output is quoted.
3. Protected-path check (no plaintext, no shared cache) and the journey run. Commit `1.8.7 music: M87-sound-design-sendto ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Protected extraction never writes plaintext; refuse when locked or unsupported.
- Original sources are never changed.
