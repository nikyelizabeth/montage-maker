# Task: 1.8.7 slice D - bounded DAW project parser (M87-daw-parse)

Status: queued
Model: sonnet
Id: M87-daw-parse
Release: 1.8.7
Lane: A
Size: small
Depends: M87-PQ8-D
Owns: src/main/ DAW import parser, src/shared/music/ import IR, test/ import fixtures, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the import parser fixture tests; npm test and npm run build once before the last commit
Output: commit sha(s), report with fixture and rejection output

Preservation: SW-5. Binding acceptance: planning/roadmap/drafts/1.8.7/508052-daw-parse.md lines 16-37 and 00-overview.md lines 31-41 and 42-46 (licence and format evidence).

## Goal and acceptance
Implement bounded, partial .als gzip and XML parsing for tracks, MIDI, audio placement, tempo and markers, into pure intermediate import data. Open or documented formats only. Done when generated fixtures assert the supported mappings, unsupported fields always produce report entries, and gzip bombs, DTDs, entities, path traversal, oversized nodes and timeouts are rejected with no network access and no source changes.

Journey: J1 (SW-5 import); preserves every passing journey.

## Numbered checkpoints
1. Audit the documented .als structure and licence evidence; record the mapping table and the caps (size, depth, node count, time). Done when recorded; if the licence or format evidence is missing, record an explicit deferral for the unsupported part.
2. Implement the bounded parser with the hostile-input fixtures. Done when rejection and mapping output is quoted.
3. Commit `1.8.7 music: M87-daw-parse ... (Claude)`. Update STATE first. Sonnet security-sensitive review at the REVIEW gate.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Untrusted input: never execute plugins or copy proprietary code; no network access.
- Partial support is reported, never claimed as full fidelity.
- Tests never read planning/ files.
