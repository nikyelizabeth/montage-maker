# FIX-AU-mix-tools-review — report

Agent: claude-opus
Result: done
Journey status: Music studio › Mixer › Tools › Mix assistant: no journey stage changed (the assistant still needs a production analysis feed, separate task); no passing stage regressed.

## What / why
Fixes for planning/reports/UIREVIEW-AU-mix-tools.md (verdict FAIL, 2 medium, 4 low). Touched modules: renderer music components (`MixAssistant.tsx`, `MixAssistantData.ts`), new DOM test, help page, in-app check script. Planner (`src/shared/music/mixTools*.ts`) untouched.

| Finding | Fix | Evidence |
|---|---|---|
| M1 empty state tells user to "analyse the clips first" (no such action) + always-disabled buttons | Empty state = heading + Target segment + one line "Suggestions need track level analysis, which this build cannot run yet."; target hint, Apply and Undo not rendered until there is analysis / a step / an undoable Apply | test `no analysis: one honest line, no instruction to analyse, no Apply / Undo buttons` |
| M2 confirmation + Undo below the fold after Apply | Status line, Apply and Undo render directly under the Target hint, above the step list / within-target line; status scrolls into view (`block: 'nearest'`) when it changes | test `held analysis: … Apply shows Ctrl+Z status and Undo above the list` (DOM order); check script `visibleAfterApply` (harness paused) |
| L1 Ctrl K scrolls to box middle | `music.mixAssistant` scrolls the box heading with `block: 'start'` | test `music.mixAssistant scrolls the box heading to the top (block: start)` |
| L2 "Ctrl Z" | "Ctrl+Z" | same test as M2 (`/Ctrl\+Z/`, not `/Ctrl Z/`) |
| L3 label format | `mixStepLabel`: "Level · Audio 1: 0.0 → −4.0 dB" (typographic minus, + for positive) | tests (DOM label + `step label formats master and positive levels with sign`) |
| L4 `__mmMixTools` always installed | `installMixToolsTestGlobal(testHooks, target)` installs only when `window.api.flags().testHooks === true` (same pattern as `__mmNoteRepeat`); `mediaIds` reads the mounted assistant through `setMixToolsMediaIds` so late flag resolution still works | test `__mmMixTools installs only when main reports test hooks on`; fresh.mjs sets MM_TEST_HOOKS=1 so the check still works |

Help: no Mix assistant page existed; added docs/help/music/mix-assistant.md (no screenshot: harness paused).
Check script planning/app/checks/mix-tools-ui.mjs: expects honest empty state with no Apply/Undo, hook present under test hooks, new label format, Ctrl+Z, status + Undo visible inside the scroll pane after Apply.

## Tests (real output)
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/mixAssistantDom.test.tsx test/mixTools.test.ts test/mixToolsMeasure.test.ts`: `ℹ tests 124 ℹ pass 124 ℹ fail 0`.
- `npm run docs:map:check` was stale → `npm run docs:map` regenerated (3150 inventoried files), committed.
- Full `npm test` / build not run (small fix task; the final-stage QA runs them).

## In-app checks
Harness paused (planning/NO-APP-HARNESS exists): mix-tools-ui.mjs not run, no app shots. Not a blocker per AGENT-PROMPT 10.

## Codex decisions
- Hid the target hint line in the empty state too (decision says "only heading, Target segment and ONE line").
- Undo is shown whenever the last music undo step is "Apply mix suggestions", even if analysis was cleared, so an Apply can always be taken back.

## Runner autocheck fix (2026-11-23)
The runner's check after b8aff63 failed `lint:boundaries`: "FAIL new layer violation src/renderer/src/components/music/MixAssistantData.ts: view calls IPC (window.api) directly". Fix: the flags lookup moved into the new store-layer helper `src/renderer/src/store/testHooksFlag.ts` (`whenTestHooks(cb)`); MixAssistantData only calls it. Behaviour is unchanged (the global still installs only when main reports testHooks). Deviation: the new store file is outside Owns, which the runner's FIX-FIRST instruction made necessary. MAP regenerated.
Evidence: `npm run lint:boundaries` -> "UI layers: 402 allowlisted-or-new hits in 85 file/rule entries; ratchet ok."; `npm run typecheck` clean; `test/mixAssistantDom.test.tsx` tests 5, pass 5, fail 0.

## Follow-ups
- planning/queue/2200a12e-UIREVIEW-AU-mix-tools-fix.md (review, last round per cap).
- docs/help/COVERAGE.md row for the Mix assistant (outside this task's Owns): proposal for the owning task.
- Production analysis feed (main-process decode API): already a separate task per the task text.
