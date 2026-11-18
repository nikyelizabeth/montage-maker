## STATE (updated 2026-11-18 by claude-opus)
Last commit: (this commit) FIX-REVIEW-1.6.14-ml-b cp1-3
Done: cp1 L3 gate (flags:get testHooks, __mmNoteRepeat only with test hooks); cp2 M3 different-delta planner + tests; cp3 report/log
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: FIX-REVIEW-1.6.14-ml-b
Release: 1.6.15
Lane: A
Size: small
Depends: FIX-REVIEW-1.6.14-ml
Owns: src/preload/index.ts (one read-only test-hooks flag only), src/main/index.ts or the module that defines isTestHooks (one handler/value only), src/renderer/src/store/noteRepeat.ts, src/shared/music/automationFollow.ts, test/noteRepeat.test.ts, test/automationFollow.test.ts, planning/app/checks/r14x-note-repeat.mjs, planning/reports/
Must-not-touch: stable checkout/data; runner/release scripts; native/; project format
Tests: typecheck; test/noteRepeat.test.ts, test/automationFollow.test.ts; full npm test once before the last commit
Patent: none known (fixes to existing Labs features)

# Goal
Two low leftovers of REVIEW-1.6.14 (planning/reports/FIX-REVIEW-1.6.14-ml.md "Not done").

## Checkpoints
1. **L3 note repeat test global.** There is no renderer-side "test hooks on" signal today (the other harness globals such as
   `__mmSamplePencil` and `__mmEditIndex` are not gated either). Add ONE read-only flag the renderer can read (preload value or a
   main handler that returns `isTestHooks()`; no new power), then install `window.__mmNoteRepeat` only when it is true.
   Keep `planning/app/checks/r14x-note-repeat.mjs` working (it runs with MM_TEST_HOOKS=1). Done when the global is absent
   without test hooks and the check still sets settings with them.
2. **M3 limit: grouped moves with different deltas.** Follow now merges same-track moves that share one delta. Moves of the
   same curve by different amounts in one batch (rare: non-grouped multi-select with snapping) still plan separately. Plan them
   against the section after the previous commands ran, or document the limit in the help page. Done when tested or documented.
3. Report + log + STATE.

## Manager decisions
- No native change, no protocol bump, no new project field. If (1) needs more than one flag, document instead and stop.
