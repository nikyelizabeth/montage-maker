# DAW-D11: multisample and velocity round-robin mapping (slice: relink, fixtures, help)

Agent: Claude (Haiku 5.5)
Result: partial
Journey status: sampler journey (add samples, zones, Export/Import patch) was already in place from DAW-D10b. Relink of a missing sample is now in the editor but NOT verified in the real app, so no new journey stage is claimed. Follow-up: queue `3433b-DAW-D11b-sampler-relink-protected-harness.md`.

## Audit (what D10 and D10b already did, not repeated)
- Key ranges (inclusive), velocity layers, deterministic round-robin, ADSR envelope, tune, gain, start offset: `src/shared/music/samplerZones.ts`, `samplerVoice.ts`, native sampler (D10).
- Editor with one undoable `setInstrument` per change; sources registered once; `sectionRefs` includes zone sources: `SamplerEditor.tsx`, `samplerEdit.ts` (D10b cp3).
- JSON patch export/import, SFZ import with unsupported-opcode report, fixture SFZ: `samplerPatch.ts` (D10b cp4).

## Gaps found and what this session did
1. Absent samples could not be relinked. Done: `relinkZone` (only to a source already registered in the section) and `missingZoneIndexes` in `src/shared/music/samplerEdit.ts`; **Relink…** button on zones marked "Missing sample" in `src/renderer/src/components/music/SamplerEditor.tsx`. The chosen file is registered as a source and linked in one undoable `setInstrument`.
2. Help page listed "pan", which the editor does not have, and omitted velocity and round-robin wording. Fixed in `docs/help/music/sampler.md`; added the missing-sample section and a licence/format note (a patch stores names, not audio; it grants no right to the audio).
3. Fixture coverage for boundaries (single-key zones, 0 and 127 edges, velocity 1/63/64/127/0), deterministic round-robin order and malformed JSON patches: `test/samplerRelink.test.ts`.

## Commits
- bdec717 `1.6.8 DAW: DAW-D11 cp1` relink logic and fixture tests
- fdeeea6 `1.6.8 DAW: DAW-D11 cp2` editor Relink button and help text

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/samplerRelink.test.ts`: tests 7, pass 7, fail 0.
- `node --import ./test/ts-hooks.mjs --test test/samplerEdit.test.ts`: tests 7, pass 7, fail 0.
- `npm run typecheck` (after cp1 and after cp2): `tsc --noEmit`, no errors.
- `npm test` (final checkpoint): tests 2505, pass 2504, fail 0, cancelled 0, skipped 1.
- `npm run build`: not run this session (renderer change is type-checked only). Carried to the follow-up.
- `npm run test:native`: not run; no native source changed.

## Not verified (explicit)
- In-app relink: the Relink button, the native file dialog, undo/redo of relink, save/reopen with a missing sample. No harness check or screenshot yet.
- Protected profile: the patch plan lives in the instrument inside the project, so it follows the normal project encryption, but no protected save/reopen run or plaintext scan was done.
- Sampler on real WASAPI: hardware unverified (same as D10b). No platform or device was tested.
- Time modification (stretch without pitch change): NOT built. Pitch is tuneCents only. Recorded here as not in 1.6.8 scope.

## Decisions made (Claude)
- Relink targets must already be registered sources, so a relink can never store a path or an unregistered id.
- Relink keeps every other zone field (range, root, velocity, round-robin, tune, envelope) and unknown keys.
- No new storage path, no format change, no migration.

## Follow-ups
- `planning/queue/3433b-DAW-D11b-sampler-relink-protected-harness.md`: in-app relink/undo/save-reopen check, protected persistence, Play/Mix peak with relinked zone, help screenshot, final full test and build.
- HANDOFF/CHECKLIST not updated: D11 is not complete, so the stage record stays as is.

Planning files were left uncommitted because the tree was dirty on entry (see CODEX-TASK.md STATE).
