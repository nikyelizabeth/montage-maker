# ARCH-complexity-renderer-src-components-TimelineView-tsx

Agent: cursor  
Result: done  
Release: 1.6.11 · Lane: B

## Journey status
No creator-journey behaviour change. Behaviour-preserving complexity extraction only.

## What / why
Reduce `TimelineView.tsx::TimelineView#1` cyclomatic complexity (baseline 74) via behaviour-preserving helper extraction, matching the MediaPlayer/LibraryView ARCH pattern: pure helpers + nested `timelineShell*` render slices. No behaviour, policy, schema, or public `Props` / command-id changes.

## Helpers extracted (`timelineViewComplexityHelpers.ts`)
| Helper | Role | Invariants preserved |
|---|---|---|
| `overviewStorageFlag` | Overview localStorage value | `'1'` / `'0'` |
| `timelineHasSelection` | Selection tools chrome | `clipCount > 0 \|\| musicSelected` |
| `jumpMatchStatus` | Jump match status text | empty → No match; ≥500 → `500+`; pluralisation |
| `timelineMusicOnlyHint` | Split/Remove hints | music-only when selected music and zero clips |
| `editKeyTextDecision` | Text-band S/Delete branch | same gate: text focused, text sel, no clip keys |
| `editKeyClipDecision` | Blade/marker/split/remove/dup/select-all | add-key requires `clipKeyCount === 1` or music sel |
| `editKeyDecision` | Thin orchestrator | editable gate then text ?? clip |

## Shell slices (nested in `TimelineView`)
`timelineShellToolbar` (incl. `editItems`), `timelineShellStoryboard`, `timelineShellOverview`, `timelineShellBody`, `timelineShellDialogs`.

## Complexity
| Function | Before | After |
|---|---:|---:|
| `TimelineView.tsx::TimelineView#1` | 74 | **22** |
| `editKey#1` | 47 | **29** |
| `timelineShellToolbar#1` | — | **29** (<40) |
| `editKeyClipDecision#1` | — | **30** (<40) |
| Other new helpers / shells | — | all **&lt; 40** |

## Cursor decisions
- Sibling module `src/renderer/src/components/timelineViewComplexityHelpers.ts` (same pattern as MediaPlayer/LibraryView/App); Owns listed the hot file; helper module is the extraction deliverable.
- No independent senior-engineer review: behaviour-preserving complexity cleanup only (no IPC/security/schema). Matches App/MediaPlayer ARCH-complexity gate.
- Did **not** run `health:update` (would risk accepting unrelated debt).

## Commits
- `ac04fe9a` lane-b: 1.6.11 ARCH: lower TimelineView#1 74->22 via pure helpers and nested timelineShell slices (cursor)
- `1544857a` lane-b: 1.6.11 ARCH: split editKeyDecision helpers under complexity 40; regenerate MAP (cursor)
- `6765c268` report / STATE / CODEX-LOG-B / Status done (cursor)

## Tests (verbatim)
```
npm run typecheck
> tsc --noEmit
(exit 0)

node --import ./test/ts-hooks.mjs --test test/timelineViewComplexityHelpers.test.ts test/timelineView.test.ts test/timelineSplitMusic.test.ts test/timelineConsistency.test.ts test/uxPrefsThemeAndPanelNames.test.ts test/uxLabelsShortlabel.test.ts
ℹ tests 33
ℹ pass 33
ℹ fail 0

npm run docs:map / docs:map:check
Generated docs/MAP.md (1769 inventoried files).
docs/MAP.md is current.

npm run build
✓ built (main/preload/renderer) exit 0

npm test
ℹ tests 4003
ℹ pass 3995
ℹ fail 4
ℹ skipped 4
fail: test/models.test.ts "huge body without content-length…" (AssertionError: server was cut off early) — known flake outside Owns
fail: test/rtEngine.test.ts "native real-time core…" (stale/native multicore binary) — outside Owns
fail: test/shortcutSnapshot.test.ts "command id set changed" (music.plugin* from DAW-E4a2) — outside Owns
fail: test/studioNav.test.ts "no DAW command is registered before it works" — outside Owns (plugin commands)

npm run health:check
Health check vs baseline: 7 cycles (baseline 7), 2 boundary violations (baseline 2), 50 high-complexity functions (baseline 54), duplication 0.47% (baseline 0.46%).
FAIL NEW high-complexity function: src/renderer/src/components/music/PluginSlotsDialog.tsx::renderSlot#1 = 42 (threshold 40)
(TimelineView#1 and editKeyDecision no longer high; baseline not updated — never increase accepted baseline. PluginSlotsDialog outside Owns — DAW-E4a2.)
```

## Follow-ups
None for TimelineView#1. Pre-existing / outside-Owns: PluginSlotsDialog renderSlot health NEW, shortcutSnapshot/studioNav plugin command ids, models flake, rtEngine native.

## Re-promotion check 2026-11-20 (Agent: claude)
Task was re-promoted to CODEX-TASK.md after completion. No code change. Verified on HEAD 8a465fe62:
```
npm run health:check
Health check vs baseline: 11 cycles (baseline 11), 2 boundary violations (baseline 2), 53 high-complexity functions (baseline 56), duplication 0.78% (baseline 0.77%).
Health check OK: no new serious regression (historical debt is reported only).
```
`health:metrics --out` lists only these TimelineView.tsx functions >= 40: onContextMenu#1 = 55, onDrop#1 = 50, bgHover#1 = 42, drawBgRow#1 = 42. `TimelineView#1` is not among them (22 per the report above). These four were not in this task's scope (it named `TimelineView#1` only), so they stay deferred for a future ARCH task; I did not queue one (not requested, and baseline already accepts them).
Result: done (Agent: claude)

## Manager: delete
- `planning/_tmp_tl_shell.mjs`

## Dirty on entry (not committed)
planning/CURRENT-RULES.md, daw-e3b shots, queue deletes, RELEASE-MAP.md, index.js, test/_probe-*, test/foundations/_probe-compat.mjs, tmp-splice-act.mjs
