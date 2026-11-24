# FIX-health-complexity-project-notes

Agent: Claude
Result: done

## What and why
`npm run health:check` was red (8 regressions, see QA-project-notes). All 8 are fixed without behaviour change and without touching the baseline (`health:check --update` was never run).

Note on the metric: `scripts/health/metrics.mjs` counts a function's own branches only (nested functions are separate), threshold >= 40. So moving a nested closure out of a component does nothing; moving top-level branches or JSX conditions out does.

## Changes (touched modules)
| Item | Before | Fix |
|---|---|---|
| `DocumentsWorkspace` | 45 | new `documents/DocumentsWorkspaceParts.tsx` (`DocumentCreateButtons`, `DocumentsBarEnd`, `DocumentTabs`), `documents/useDocumentCreators.ts`, and local `DocumentList` / `NonTextEditors` components. Same testids and tooltips. |
| `library.ts::applyOp` | 70 (baseline 64) | `setTitle`/`setSource`/`setSfx` moved to `applyMetaEdit` |
| `audioPlayback.ts::sectionToGraph` | 50 (baseline 46) | `graphFollowers` and `graphClipsOf` extracted |
| `music/model.ts::runTransportOps` | 41 | `runSetInserts`, `runSetTempo` extracted |
| `PianoRoll` | 42 | `pianoOverlayNotes` helper (multi-clip and ghost notes) |
| `Arrangement` | 41 (baseline 40) | `useArrangementPps` hook |
| `App` | 51 (baseline 48) | `isSessionUnlocked`, `willAskSetup` helpers |
| NEW dependency cycle in `src/shared` | the cycle gained `music/sfxSpotting.ts` | `sfxSpotting.ts` imported `montage/credits` (type-only), and `montage/model.ts` imports `sfxSpotting`. `withSfxCredits` is now generic over the spec and `SfxCreditRow` is a local structural type, so the import is gone. Result type is unchanged for callers. |

## Evidence
- `npm run health:check`: `Health check OK: no new serious regression` (10 cycles vs baseline 11, 48 high-complexity vs 50).
- `npm run typecheck`: clean.
- Targeted: documentsWritingMode 4/4; library/library-ops/library-protect, musicModel(+ComplexityHelpers), pianoRoll, arrangementView, audioPlaybackSoloTap, musicComping, musicOutputRouting, musicUi, musicClipAnchor, libraryViewComplexityHelpers: 119/119; sectionToGraph consumers (modulationFollower, compGraph, graphTempo, surroundGraph, objectGraph, vca, stripSidechainKey, audioInsertsCompat, audioRender, audioPump, builtinFxWiring): 86/86; sfxSpotting + sfxSpottingOps 14/14.
- Full `npm test` (once, before the last commit): tests 7732, pass 7720, fail 0, skipped 12.
- `npm run build` not run: the task lists typecheck, health:check and touched tests only; no config or asset changes.

## Commits
- 37904f3f4 cp1 (DocumentsWorkspace)
- 4cd113e71 cp2 (complexity helpers)
- cp3 + report: see git log (last commit of this task)

## UI check (rule 12)
Markup, labels, testids, tooltips and component order are unchanged (pure extraction), so keyboard reach, focus, contrast and sizes are as before. Harness paused: no app screenshots.

## Notes / deviations
- `src/renderer/src/components/nodecomp/nodeEdit.ts` was already modified before this task (not mine). It got staged by an accidental `git add src`; I could not unstage it (git restore/reset refused), so cp2 and cp3 were committed with explicit pathspecs. It remains staged-but-uncommitted for its owner.
- Manager: delete nothing.

## Follow-ups
None.
