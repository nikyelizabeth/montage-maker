# FIX-QA-1.6.17-health
Agent: Claude
Result: done

## What / why
`npm run health:check` failed with a new src/shared cycle and complexity growth. Behaviour-preserving extractions only; baseline NOT updated.

## Cycle (cp1)
Cause: `montage/audio.ts` gained imports of `generators.ts` and `clipLoudness.ts`; both import `model.ts`, which already reaches audio through `types -> exportFormats -> audio`. Cut the edge that held the big cycle together:
- new leaf `src/shared/montage/backgroundSound.ts` (structural types, no imports): `backgroundSoundOn`; `exportFormats.ts` imports it instead of `montage/audio` (audio re-exports it).
- new leaf `src/shared/montage/frameGrid.ts`: `frameLen/toFrame/onGrid` moved from `edit.ts`; `generators.ts` imports it (edit re-exports the same names).
- `MAX_NORMALIZE_BOOST` / `normalizeGain` moved into `clipLoudness.ts` (it no longer imports audio); audio re-exports them.

## Complexity (cp2)
- `segmentGraph.ts` `segmentKey`: item key parts into `itemKeyParts` (same order).
- `migrate.ts` `deriveRequires`: per-arrangement features in one table + `stampArrangement` (same order, main then sequences).
- `timelineView.ts` `parseTimelineView`: `parseHiddenRows`, `parseIdList`.
- `montage/audio.ts` per-clip callback: `generatorToneEvents`, `shiftFadesForJL`.
- `TimelineView.tsx`: `onKeyDown` split into `tabToLaneChip` + `editableKeyDown`; draw function: `drawBgGroupLabels`, `paintMeterProbe`.
- `ClipInspector.tsx`: `creditsSpecOf`, `ClipCountRow`, `PhotoLengthRow`.
- `LibraryView.tsx` `browserShellMain` (a 9th regression not in the task text, 40): `importControls`.

## Evidence
- `npm run health:check`: "Health check OK: no new serious regression" (53 high-complexity functions, baseline 56; 11 cycles, baseline 11).
- `npm run typecheck`: clean.
- Targeted tests (edit, editFrameGrid, generators, clipLoudness, loudnessPresets): 36 pass / 0 fail.
- Full `npm test`: tests 6248, pass 6238, fail 0, skipped 10.
- `npm run docs:map` regenerated docs/MAP.md.
- No in-app harness check (no visible change; UI code moved verbatim).

## Follow-ups / deviations
None. Baseline untouched.
