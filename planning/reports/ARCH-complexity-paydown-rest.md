# ARCH-complexity-paydown-rest

Agent: Claude
Result: done

## What / why
Dependency ARCH-complexity-paydown-1.6.9 was already on develop (ad4cf4f3). `npm run health:check` on entry failed with 11 regressions (the task listed 10; TimelineView 71 -> 78 was the extra). Each was paid down by extracting helpers; no behaviour change, no baseline raised.

## Changes (module: change)
- `src/shared/music/smf.ts` parseSmf (NEW 111): readHeader, TrackReader class (meta/sysex/channel/tempo/signature methods), pairNotes, buildTempoMap, buildSignatures, readTrack. Parameter properties avoided (strip-only TS).
- `src/shared/audioRender.ts` validateRenderRequest (NEW 50): validateRange, stemsValid, formatProblem (same checks and error order).
- `src/shared/commands.ts` commandState (NEW 43): needHidesCommand + needDisabledReason (first unmet requirement is the reason, hidden still wins).
- `src/main/audioPlaybackIpc.ts` (NEW 42 anonymous #8): audio:transport helpers (locateWithInstruments, startInstrumentHost, reseedInstrumentHost) and the stems branch of audio:render:start (chooseStemsFolder, stemJob, startStemRender). RT audio paths untouched (main-process IPC only).
- `src/main/browser.ts` act (196 -> below 191): moveTab and historyList/historyOpen moved to actMoveTab/actHistory. historyDelete/historyClear intentionally stay in `act` because test/qaFixes162 (R4, private-window refusal) pins that shape; the test was not changed.
- `src/renderer/.../JobsPanel.tsx` JobRow: JobStats, ExtractDetails components.
- `src/renderer/.../LibraryView.tsx` Browser: useSmartMembers, smartIdOf.
- `src/renderer/.../BrowserView.tsx` BrowserView: browserMenus, usePanelRequests, useBrowserState.
- `src/renderer/.../TimelineView.tsx` TimelineView: topBands, loadOverviewOn/loadToolPrefs/saveToolPrefs, useClearAfter.
- `src/renderer/.../music/MusicWorkspace.tsx` (NEW 47): MusicBody, ResizeHandle, useHiddenNotice, useStoredNumber, useEngineSync.
- `scripts/scorecard/evaluate.mjs` evaluateGates (NEW 57): one function per gate, GATES table, same order/output.
- `docs/MAP.md` regenerated.

## Evidence
- `npm run health:check`: "Health check OK: no new serious regression" (7 cycles / baseline 7, 2 boundary / 2, 48 high-complexity / 48).
- `npm run typecheck`: clean.
- Focused: smf + smfProject 10/10, audioRender + audioRenderInstruments + commands 31/31, scorecard 7/7, uxMusicAddAudioVisible 6/6, qaFixes162 6/6.
- Full `npm test`: tests 3207, pass 3206, fail 0 (1 skipped). An earlier full run had 1 failure (qaFixes162 R4, regex on browser.ts shape) which was fixed by keeping historyDelete/historyClear in `act`.
- `npm run build`: succeeded.
- No in-app harness run (no visual change intended; MusicWorkspace/Timeline/Browser/Jobs/Library are refactors only). Risk: renderer refactors are covered by typecheck + existing tests, not by a UI check.

## Deviations / notes
- MusicBody now owns the arrangement-height/dock-width state (previously in MusicWorkspace); both still persist via local storage, so values survive the body unmounting when no section exists.
- Entry worktree had ~487 unrelated dirty paths (planning/shots etc.); not touched or committed.

## Follow-ups
None required.
